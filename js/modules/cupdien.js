import { APP_CONFIG, ICONS } from "../config.js";
import { esc, pageBaseUrl, readJSON, writeJSON } from "../store.js";

const MODULE_CFG = APP_CONFIG.modules.find((m) => m.id === "cup-dien");
const DATA_URL = MODULE_CFG ? MODULE_CFG.dataUrl : "https://dar48305-design.github.io/Lichcupdientanan/data.json";

const SETTINGS_KEY = "cupdien.v2";
const CACHE_KEY = "cupdien.cache.v1";

const DEFAULT_SETTINGS = {
  src: "tan-an",
  ward: "Khánh Hậu",
  simple: true,
  kw: "",
  days: "5",
  done: false,
  hour: 7
};

const WD = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

const slug = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const wk = (v) => slug(String(v || "").replace(/^\s*(phường|xã|thị trấn|p\.)\s+/i, ""));
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");
const labelUpper = (n) => (n === 0 ? "HÔM NAY" : n === 1 ? "NGÀY MAI" : `CÒN ${n} NGÀY`);
const labelTitle = (n) => (n === 0 ? "Hôm nay" : n === 1 ? "Ngày mai" : `Còn ${n} ngày`);
const hhmm = (t) => {
  const x = String(t || "").match(/\d{1,2}:\d{2}/g);
  return x ? x.join(" – ") : String(t || "");
};
const isDone = (i) => /đã thực hiện/i.test(i.status || "");
const dmy = (d) => `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
const dlab = (i) => {
  const d = new Date(`${i.date}T00:00:00`);
  return `${WD[d.getDay()]} ${dmy(d)}`;
};

function getSettings() {
  return { ...DEFAULT_SETTINGS, ...(readJSON(SETTINGS_KEY, {}) || {}) };
}

function saveSettings(s) {
  writeJSON(SETTINGS_KEY, s);
}

let memoryData = readJSON(CACHE_KEY, null);
let inflightFetch = null;
let lastFetchError = null;
let usingOfflineCache = false;

export async function loadCupDienData(force = false) {
  if (!force && memoryData && memoryData._fetchedAt && Date.now() - memoryData._fetchedAt < 60_000) {
    return memoryData;
  }
  if (inflightFetch) return inflightFetch;

  inflightFetch = fetch(`${DATA_URL}?t=${Date.now()}`, { cache: "no-store" })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then((json) => {
      json._fetchedAt = Date.now();
      memoryData = json;
      usingOfflineCache = false;
      lastFetchError = null;
      writeJSON(CACHE_KEY, json);
      return json;
    })
    .catch((err) => {
      lastFetchError = err?.message || "Lỗi kết nối";
      if (memoryData) {
        usingOfflineCache = true;
        return memoryData;
      }
      throw err;
    })
    .finally(() => {
      inflightFetch = null;
    });

  return inflightFetch;
}

function ageHours(data) {
  return data && data.ts ? (Date.now() / 1000 - data.ts) / 3600 : 0;
}

export function formatRelativeAge(ts) {
  if (!ts) return "";
  const mins = Math.max(0, Math.round((Date.now() / 1000 - ts) / 60));
  if (mins < 2) return "vừa xong";
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  return `${Math.floor(hrs / 24)} ngày trước`;
}

function getSource(data, srcId) {
  if (!data || !Array.isArray(data.sources)) return null;
  return data.sources.find((s) => s.id === srcId) || null;
}

function shortSourceName(src) {
  if (!src) return "";
  return src.name.replace(/^.*[–-]\s*(Thành phố|Thị xã|Huyện)\s*/i, "");
}

function filterRows(data, s, allDays = false) {
  const src = getSource(data, s.src);
  if (!src || !Array.isArray(src.items)) return [];
  const t0 = new Date();
  t0.setHours(0, 0, 0, 0);
  const ws = wk(s.ward);
  const kw = String(s.kw || "").trim().toLowerCase();

  return src.items
    .map((i) => ({
      ...i,
      n: Math.round((new Date(`${i.date}T00:00:00`) - t0) / 864e5)
    }))
    .filter(
      (i) =>
        i.n >= 0 &&
        i.n <= (allDays ? 5 : Number(s.days)) &&
        (allDays ? !isDone(i) : s.done || !isDone(i)) &&
        (!ws || Object.keys(i.wards || {}).includes(ws) || slug(i.area).includes(ws)) &&
        (!kw ||
          String(i.area || "").toLowerCase().includes(kw) ||
          String(i.reason || "").toLowerCase().includes(kw))
    )
    .sort((a, b) => a.n - b.n || String(a.time || "").localeCompare(String(b.time || "")));
}

function groupRows(rows) {
  const map = new Map();
  rows.forEach((i) => {
    const k = `${i.date}|${hhmm(i.time)}`;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(i);
  });
  return [...map.values()].map((list) => ({
    ...list[0],
    list,
    area: list.map((x) => x.area).join("; "),
    wards: Object.assign({}, ...list.map((x) => x.wards || {}))
  }));
}

function computeTopic(data, s) {
  if (!data || !data.prefix) return "";
  return `${data.prefix}-${s.src}${wk(s.ward) ? `-${wk(s.ward)}` : ""}${Number(s.hour) === 7 ? "" : `-g${s.hour}`}${s.simple ? "" : "-ct"}`;
}

function extractFirstAreaLine(item) {
  const raw = String(item.area || "").split(/;\s*/)[0] || "";
  return raw
    .replace(/\s+tỉnh\s+tây\s+ninh\s*$/i, "")
    .replace(/[,.;:\s]+$/, "")
    .trim();
}

export function getCupDienSummary(data = memoryData) {
  const s = getSettings();
  const src = getSource(data, s.src);
  const where = s.ward || shortSourceName(src) || "Khu vực của bạn";

  if (!data || !Array.isArray(data.sources) || !data.sources.length) {
    return {
      tone: "neutral",
      badge: "Đang tải",
      headline: "Lịch cúp điện",
      timeText: "",
      detail: "Chạm để xem lịch cúp điện theo khu vực của gia đình.",
      updatedText: "",
      where
    };
  }

  const activeGroups = groupRows(filterRows(data, s, false)).filter((g) => !g.list.every(isDone));
  const next = activeGroups[0];
  const updatedText = data.updated
    ? `Cập nhật ${data.updated}${data.ts ? ` · ${formatRelativeAge(data.ts)}` : ""}`
    : "";

  if (!next) {
    return {
      tone: "ok",
      badge: `${s.days} ngày tới`,
      headline: "Không có lịch cúp điện",
      timeText: "",
      detail: `${where}${src ? ` · ${shortSourceName(src)}` : ""}`,
      updatedText,
      where
    };
  }

  const tone = next.n <= 1 ? "hot" : "warn";
  const headline =
    next.n === 0
      ? "Hôm nay có cúp điện"
      : next.n === 1
        ? "Ngày mai có cúp điện"
        : `Sắp có cúp điện (còn ${next.n} ngày)`;

  return {
    tone,
    badge: labelTitle(next.n),
    headline,
    timeText: hhmm(next.time),
    detail: extractFirstAreaLine(next) || where,
    updatedText,
    where,
    count: activeGroups.length
  };
}

function areaHtml(items, ward) {
  const mine = wk(ward);
  const seen = new Set();
  const groups = [];

  items.forEach((item) => {
    String(item.area || "")
      .split(/;\s*/)
      .filter(Boolean)
      .forEach((sg) => {
        sg = sg.replace(/[.\s]+$/, "").replace(/\s+tỉnh\s+tây\s+ninh$/i, "");
        let m = sg.match(/^(.*\S)\s+-\s+(.+)$/);
        if (m && m[2].includes(",")) m = null;
        const pl = m
          ? m[1].split(/,\s*/).map((x) => x.trim()).filter(Boolean)
          : /\s-\s/.test(sg)
            ? [sg]
            : sg.split(/,\s*/).map((x) => x.trim()).filter(Boolean);
        const key = `${m ? m[2] : ""}|${pl.join(",")}`;
        if (!seen.has(key)) {
          seen.add(key);
          groups.push({ loc: m ? m[2].trim() : "", pl });
        }
      });
  });

  const isMine = (g) => Boolean(mine && g.loc && wk(g.loc) === mine);
  groups.sort((a, b) => Number(isMine(b)) - Number(isMine(a)));

  return groups
    .map((g) => {
      const heading = g.loc
        ? `<div class="loc-title ${isMine(g) ? "mine" : ""}">${esc(cap(g.loc))}</div>`
        : groups.length > 1
          ? `<div class="loc-title">Khu vực khác</div>`
          : "";
      return `${heading}<ul>${g.pl.map((p) => `<li>${esc(cap(p))}</li>`).join("")}</ul>`;
    })
    .join("");
}

function timeHtml(t) {
  const x = String(t || "").match(/\d{1,2}:\d{2}/g);
  return x && x.length > 1 ? `<b>${x[0]}</b><span>–</span><b>${x[1]}</b>` : `<b>${esc(hhmm(t))}</b>`;
}

function cardHtml(group, ward) {
  const done = group.list.every(isDone);
  const cls = done ? "done" : group.n <= 1 ? "hot" : "warn";
  const why = [...new Set(group.list.map((x) => x.reason).filter(Boolean))].join(" · ");

  return `
    <section class="outage-card ${cls}">
      <div class="outage-head">
        <span class="outage-when">${esc(labelTitle(group.n))}</span>
        <span class="outage-tag">${esc(group.status || (done ? "Đã thực hiện" : "Đã duyệt"))}</span>
      </div>
      <div class="outage-time">${timeHtml(group.time)}</div>
      <div class="outage-date">${esc(dlab(group))}</div>
      <div class="outage-area">
        ${areaHtml(group.list, ward)}
        ${why ? `<div class="outage-why">${esc(why)}</div>` : ""}
      </div>
    </section>
  `;
}

function buildSimpleMessage(rs) {
  const seen = new Set();
  const out = [];
  for (const i of rs) {
    const line = `${dlab(i)}: ${hhmm(i.time)}`;
    if (!seen.has(line)) {
      seen.add(line);
      out.push(line);
    }
  }
  return `${out.join("\n")}\n\nBấm để xem chi tiết.`;
}

function buildMessage(rs, simple) {
  if (simple) return buildSimpleMessage(rs);
  const out = [];
  let day = "";
  for (const i of rs) {
    if (i.date !== day) {
      day = i.date;
      out.push(`${out.length ? "\n" : ""}📅 ${labelUpper(i.n)} · ${dlab(i)}\n──────────────`);
    }
    const a = i.area.length > 140 ? `${i.area.slice(0, 137)}…` : i.area;
    out.push(`🕐 ${hhmm(i.time)}\n🏘 ${Object.values(i.wards || {}).join(", ") || "—"}\n📍 ${a}\n🔧 ${i.reason}\n`);
  }
  return out.join("\n").trim();
}

export function renderCupDien(root, ctx, initialTab = "schedule") {
  let state = getSettings();
  let data = memoryData;
  let activeTab = initialTab;

  const setHeaderSubtitle = () => {
    const src = getSource(data, state.src);
    const where = `${state.ward || "Cả khu vực"}${src ? ` · ${shortSourceName(src)}` : ""}`;
    ctx.setHeader({
      title: "Lịch cúp điện",
      subtitle: where,
      showBack: false,
      actions: [
        {
          id: "btn-refresh-cupdien",
          label: "Làm mới lịch cúp điện",
          icon: ICONS.refresh,
          onClick: async (btn) => {
            btn.classList.add("spinning");
            try {
              data = await loadCupDienData(true);
              renderBody();
              ctx.toast("Đã cập nhật dữ liệu mới nhất");
            } catch {
              ctx.toast("Không tải được dữ liệu, kiểm tra mạng");
            } finally {
              btn.classList.remove("spinning");
            }
          }
        }
      ]
    });
  };

  function populateWardSelect(selectEl, inputEl) {
    const src = getSource(data, state.src);
    const names = src ? Object.values(src.wards || {}).sort((a, b) => a.localeCompare(b, "vi")) : [];
    const known = names.some((n) => wk(n) === wk(state.ward));

    selectEl.innerHTML =
      `<option value="">— Cả khu vực (không lọc) —</option>` +
      names.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("") +
      `<option value="__x">Khác… (nhập tay)</option>`;

    if (!state.ward) {
      selectEl.value = "";
    } else if (known) {
      const matched = names.find((n) => wk(n) === wk(state.ward));
      selectEl.value = matched;
      state.ward = matched;
    } else {
      selectEl.value = "__x";
    }

    inputEl.classList.toggle("hide", selectEl.value !== "__x");
    if (selectEl.value === "__x") inputEl.value = state.ward;
  }

  function renderScheduleHtml() {
    if (!data) {
      return `
        <div class="card empty-card">
          <p class="card-title">${lastFetchError ? "Chưa tải được dữ liệu" : "Đang tải lịch cúp điện…"}</p>
          <p class="card-desc">${
            lastFetchError
              ? `Không kết nối được nguồn dữ liệu (${esc(lastFetchError)}). Kiểm tra mạng rồi thử lại.`
              : "Đang lấy dữ liệu mới nhất từ hệ thống theo dõi."
          }</p>
          ${lastFetchError ? `<button class="btn btn-primary" id="btn-retry-cupdien" type="button" style="margin-top:14px">Thử lại</button>` : ""}
        </div>
      `;
    }

    if (!Array.isArray(data.sources) || !data.sources.length) {
      return `<div class="notice-bar">Nguồn dữ liệu hiện chưa có thông tin. Hãy thử lại sau ít phút.</div>`;
    }

    const src = getSource(data, state.src) || data.sources[0];
    if (src && src.id !== state.src) {
      state.src = src.id;
      saveSettings(state);
    }

    const age = ageHours(data);
    const notices = [];
    if (usingOfflineCache) {
      notices.push(`<div class="notice-bar">Đang xem dữ liệu đã lưu trên máy (mạng tạm gián đoạn).</div>`);
    } else if (age > 3) {
      notices.push(
        `<div class="notice-bar">Dữ liệu đã cập nhật cách đây ${Math.floor(age)} giờ, có thể chưa mới nhất.</div>`
      );
    }

    const groups = groupRows(filterRows(data, state, false));
    const active = groups.filter((g) => !g.list.every(isDone));
    const first = active[0];
    const whereLabel = state.ward || "Khu vực của bạn";

    let content = "";
    if (!groups.length || (!first && !state.done)) {
      content = `
        <div class="card empty-card">
          <div class="empty-icon">${ICONS.check}</div>
          <p class="empty-title">Không có cúp điện</p>
          <p class="empty-sub">${esc(whereLabel)} · trong ${esc(state.days)} ngày tới</p>
        </div>
      `;
    } else {
      const bannerText = !first
        ? ""
        : first.n === 0
          ? "Hôm nay có cúp điện"
          : first.n === 1
            ? "Ngày mai có cúp điện"
            : `Sắp có cúp điện (còn ${first.n} ngày)`;
      content =
        (first ? `<div class="alert-banner ${first.n <= 1 ? "hot" : "warn"}">${ICONS.bolt}<span>${bannerText}</span></div>` : "") +
        groups.map((g) => cardHtml(g, state.ward)).join("");
    }

    const foot = data.updated
      ? `<p class="meta-foot">Cập nhật lúc ${esc(data.updated)}${data.ts ? ` (${esc(formatRelativeAge(data.ts))})` : ""} · Nguồn: Lichcupdientanan</p>`
      : "";

    return `${notices.join("")}${content}${foot}`;
  }

  function renderSettingsHtml() {
    const sources = data?.sources || [];
    const hours = data?.hours && data.hours.length ? data.hours : [7];
    if (!hours.includes(Number(state.hour))) {
      state.hour = hours.includes(7) ? 7 : hours[0];
    }
    const tp = computeTopic(data, state);
    const watch = data?.watch || ["*"];
    const watchKey = `${state.src}${wk(state.ward) ? `-${wk(state.ward)}` : ""}`;
    const isWatched = !data || watch.includes("*") || watch.includes(watchKey);

    return `
      <div class="card">
        <h2 class="card-title">Khu vực và thời gian xem</h2>
        <div class="field">
          <label class="field-label" for="cd-src">Huyện / thành phố</label>
          <select id="cd-src">
            ${
              sources.length
                ? sources.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("")
                : `<option value="${esc(state.src)}">${esc(state.src)}</option>`
            }
          </select>
        </div>
        <div class="field">
          <label class="field-label" for="cd-ward">Phường / xã của bạn</label>
          <select id="cd-ward"></select>
          <input type="text" id="cd-wardx" class="hide" placeholder="Nhập tên phường/xã" style="margin-top:8px">
        </div>
        <div class="field">
          <label class="field-label" for="cd-days">Xem lịch trong vòng</label>
          <select id="cd-days">
            <option value="1">1 ngày</option>
            <option value="2">2 ngày</option>
            <option value="3">3 ngày</option>
            <option value="5">5 ngày</option>
            <option value="7">7 ngày</option>
          </select>
        </div>
        <label class="check-row" for="cd-done">
          <input type="checkbox" id="cd-done">
          <span>Hiện cả lịch đã thực hiện</span>
        </label>
      </div>

      <div class="card">
        <h2 class="card-title">Thông báo qua ntfy</h2>
        ${
          isWatched
            ? `<p class="card-desc">Nhận nhắc lịch tự động trên điện thoại trước khi cúp điện.</p>`
            : `<div class="notice-bar" style="margin:10px 0 0">Khu vực này chưa bật tự động gửi thông báo (vẫn xem được lịch). Cần thêm "${esc(watchKey)}" vào biến WATCH trên repo Lichcupdientanan.</div>`
        }
        <div class="field">
          <label class="field-label" for="cd-hour">Giờ nhận thông báo mỗi ngày</label>
          <select id="cd-hour">
            ${hours
              .map((h) => `<option value="${h}">${h}:00 ${h < 12 ? "sáng" : h < 18 ? "chiều" : "tối"}</option>`)
              .join("")}
          </select>
        </div>
        <label class="check-row" for="cd-simple">
          <input type="checkbox" id="cd-simple">
          <span>Tin ngắn gọn (chỉ ngày và giờ)</span>
        </label>
        <span class="hint">Khi đổi giờ hoặc kiểu tin, bấm đăng ký lại trên ntfy.</span>

        <div style="margin-top:14px">
          <a class="btn btn-primary" id="cd-sub" href="#">Đăng ký thông báo khu vực này</a>
          <button class="btn btn-success" id="cd-test" type="button">Gửi thông báo thử</button>
        </div>
        <div class="test-result" id="cd-res"></div>

        <div class="topic-box">
          <span class="topic-code" id="cd-tp">${esc(tp || "Đang tải topic…")}</span>
          <button class="copy-chip" id="cd-copy" type="button">Sao chép</button>
        </div>

        <div class="btn-row">
          <a class="btn btn-neutral btn-sm" style="min-height:44px;width:100%" href="https://play.google.com/store/apps/details?id=io.heckel.ntfy" target="_blank" rel="noopener">ntfy Android</a>
          <a class="btn btn-neutral btn-sm" style="min-height:44px;width:100%" href="https://apps.apple.com/app/ntfy/id1625396347" target="_blank" rel="noopener">ntfy iPhone</a>
        </div>
      </div>

      <div class="card">
        <details>
          <summary>Lọc nâng cao (tùy chọn)</summary>
          <div class="field" style="margin-top:10px">
            <label class="field-label" for="cd-kw">Từ khóa lọc (tên đường, ấp, khu phố…)</label>
            <input type="text" id="cd-kw" placeholder="VD: quốc lộ 62, nguyễn huỳnh đức">
          </div>
        </details>
      </div>
    `;
  }

  function renderBody() {
    setHeaderSubtitle();
    root.innerHTML = `
      <div class="view-enter">
        <div class="seg-tabs" role="tablist" aria-label="Chế độ xem lịch cúp điện">
          <button class="seg-tab ${activeTab === "schedule" ? "active" : ""}" id="tab-schedule" type="button" role="tab" aria-selected="${activeTab === "schedule"}">Lịch cúp điện</button>
          <button class="seg-tab ${activeTab === "settings" ? "active" : ""}" id="tab-settings" type="button" role="tab" aria-selected="${activeTab === "settings"}">Khu vực & thông báo</button>
        </div>
        <div id="cd-pane">
          ${activeTab === "schedule" ? renderScheduleHtml() : renderSettingsHtml()}
        </div>
      </div>
    `;

    root.querySelector("#tab-schedule").addEventListener("click", () => {
      activeTab = "schedule";
      renderBody();
    });
    root.querySelector("#tab-settings").addEventListener("click", () => {
      activeTab = "settings";
      renderBody();
    });

    const retryBtn = root.querySelector("#btn-retry-cupdien");
    if (retryBtn) {
      retryBtn.addEventListener("click", async () => {
        retryBtn.disabled = true;
        retryBtn.textContent = "Đang tải…";
        try {
          data = await loadCupDienData(true);
        } catch {
          // handled by renderScheduleHtml
        }
        renderBody();
      });
    }

    if (activeTab === "settings") bindSettingsEvents();
  }

  function bindSettingsEvents() {
    const srcSel = root.querySelector("#cd-src");
    const wardSel = root.querySelector("#cd-ward");
    const wardInp = root.querySelector("#cd-wardx");
    const daysSel = root.querySelector("#cd-days");
    const doneChk = root.querySelector("#cd-done");
    const hourSel = root.querySelector("#cd-hour");
    const simpleChk = root.querySelector("#cd-simple");
    const kwInp = root.querySelector("#cd-kw");
    const subLink = root.querySelector("#cd-sub");
    const testBtn = root.querySelector("#cd-test");
    const resEl = root.querySelector("#cd-res");
    const tpEl = root.querySelector("#cd-tp");
    const copyBtn = root.querySelector("#cd-copy");

    if (srcSel && data?.sources?.length) {
      if (!getSource(data, state.src)) state.src = data.sources[0].id;
      srcSel.value = state.src;
    }
    daysSel.value = String(state.days);
    doneChk.checked = Boolean(state.done);
    hourSel.value = String(state.hour);
    simpleChk.checked = Boolean(state.simple);
    if (kwInp) kwInp.value = state.kw || "";

    populateWardSelect(wardSel, wardInp);

    const refreshTopic = () => {
      tpEl.textContent = computeTopic(data, state) || "Chưa có dữ liệu";
      setHeaderSubtitle();
    };

    srcSel.addEventListener("change", () => {
      state.src = srcSel.value;
      state.ward = "";
      saveSettings(state);
      populateWardSelect(wardSel, wardInp);
      refreshTopic();
    });

    wardSel.addEventListener("change", () => {
      if (wardSel.value === "__x") {
        wardInp.classList.remove("hide");
        wardInp.focus();
        state.ward = wardInp.value;
      } else {
        wardInp.classList.add("hide");
        state.ward = wardSel.value;
      }
      saveSettings(state);
      refreshTopic();
    });

    wardInp.addEventListener("input", () => {
      state.ward = wardInp.value;
      saveSettings(state);
      refreshTopic();
    });

    daysSel.addEventListener("change", () => {
      state.days = daysSel.value;
      saveSettings(state);
    });

    doneChk.addEventListener("change", () => {
      state.done = doneChk.checked;
      saveSettings(state);
    });

    hourSel.addEventListener("change", () => {
      state.hour = Number(hourSel.value);
      saveSettings(state);
      refreshTopic();
    });

    simpleChk.addEventListener("change", () => {
      state.simple = simpleChk.checked;
      saveSettings(state);
      refreshTopic();
    });

    if (kwInp) {
      kwInp.addEventListener("input", () => {
        state.kw = kwInp.value;
        saveSettings(state);
      });
    }

    subLink.addEventListener("click", (e) => {
      e.preventDefault();
      const t = computeTopic(data, state);
      if (!t) {
        ctx.toast("Chưa tải xong dữ liệu khu vực");
        return;
      }
      location.href = `ntfy://ntfy.sh/${t}`;
      setTimeout(() => {
        if (!document.hidden) location.href = `https://ntfy.sh/${t}`;
      }, 1200);
    });

    copyBtn.addEventListener("click", async () => {
      const t = computeTopic(data, state);
      if (!t) return;
      try {
        await navigator.clipboard.writeText(t);
        ctx.toast("Đã sao chép topic");
      } catch {
        ctx.toast("Không sao chép tự động được, hãy giữ chọn thủ công");
      }
    });

    testBtn.addEventListener("click", async () => {
      const t = computeTopic(data, state);
      if (!t) {
        resEl.textContent = "Chưa tải được dữ liệu để gửi thử.";
        return;
      }
      const rs = filterRows(data, state, true);
      testBtn.disabled = true;
      resEl.textContent = "Đang gửi…";

      const targetUrl = `${pageBaseUrl()}#/cup-dien`;
      const title = rs.length
        ? `[THỬ] Cúp điện ${labelUpper(rs[0].n).toLowerCase()} · ${state.ward || "khu vực"}`
        : "[THỬ] Thông báo hoạt động";
      const msg = rs.length
        ? buildMessage(rs, state.simple)
        : `Hiện chưa có lịch cúp điện nào trong 5 ngày tới${state.ward ? ` ở ${state.ward}` : ""}. Khi có lịch, bạn sẽ nhận thông báo như thế này.`;

      try {
        const res = await fetch("https://ntfy.sh", {
          method: "POST",
          body: JSON.stringify({
            topic: t,
            title,
            message: msg,
            priority: 4,
            tags: ["zap"],
            click: targetUrl,
            actions: [{ action: "view", label: "Mở Tùm Lum", url: targetUrl, clear: true }]
          })
        });
        resEl.textContent = res.ok
          ? `${rs.length ? `Đã gửi ${rs.length} lịch hiện có` : "Đã gửi tin thử (hiện chưa có lịch)"} tới topic ${t}. Nếu máy chưa hiện thông báo, kiểm tra ứng dụng ntfy đã đăng ký đúng topic và tắt tiết kiệm pin cho ntfy.`
          : `Gửi chưa thành công (HTTP ${res.status}).`;
      } catch {
        resEl.textContent = "Không gửi được, hãy kiểm tra kết nối mạng.";
      } finally {
        testBtn.disabled = false;
      }
    });
  }

  renderBody();

  // Refresh quietly in the background when opening the view.
  loadCupDienData(false)
    .then((fresh) => {
      data = fresh;
      if (ctx.isActive()) renderBody();
    })
    .catch(() => {
      if (ctx.isActive() && !data) renderBody();
    });
}
