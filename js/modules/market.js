import { APP_CONFIG, ICONS } from "../config.js";
import { esc, getPrefs } from "../store.js";
import { getCachedMarketData, loadMarketData } from "../marketData.js";
import { resolveMarketAudioUrl, stopAllAudio, subscribeTTS, toggleAudioClip } from "../tts.js";

function buildCategorySpeech(catTitle, items) {
  const top = items.slice(0, 6);
  if (!top.length) return `Hiện chưa có dữ liệu ${catTitle.toLowerCase()}.`;
  const lines = top.map((it) => {
    const p = String(it.price_text || "").replace(/[–-]/g, " đến ").replace(/·/g, ", ");
    return `${it.name}: ${p} ${it.unit || ""}.`;
  });
  return `Tóm tắt ${catTitle}. ${lines.join(" ")}`;
}

export function renderMarket(root, ctx, moduleId) {
  const mod = APP_CONFIG.modules.find((m) => m.id === moduleId);
  const catKey = mod?.categoryKey || "gold";
  const pageTitle = mod?.title || "Giá thị trường";

  ctx.setHeader({
    title: pageTitle,
    subtitle: "Đang tải dữ liệu…",
    showBack: true,
    actions: [
      {
        id: "btn-market-refresh",
        label: "Tải lại giá mới",
        icon: ICONS.refresh,
        onClick: async () => {
          ctx.toast("Đang tải giá mới nhất…");
          try {
            const res = await loadMarketData(true);
            data = res.data;
            offline = !!res.offline;
            if (ctx.isActive()) paint();
          } catch {
            ctx.toast("Không tải được dữ liệu mới");
          }
        }
      }
    ]
  });

  let data = getCachedMarketData();
  let offline = false;
  let activeSource = "all";
  let activeGroup = "all";
  let ttsState = { playing: false, label: "idle" };
  let unsubTTS = null;

  const paint = () => {
    const cat = data?.categories?.[catKey];
    const items = cat?.items || [];
    const sub = data?.updated_display
      ? `Cập nhật: ${data.updated_display}${offline ? " (đã lưu trên máy)" : ""}`
      : "Chưa có dữ liệu";
    ctx.setHeader({
      title: pageTitle,
      subtitle: sub,
      showBack: true,
      actions: [
        {
          id: "btn-market-refresh",
          label: "Tải lại giá mới",
          icon: ICONS.refresh,
          onClick: async () => {
            ctx.toast("Đang tải giá mới nhất…");
            try {
              const res = await loadMarketData(true);
              data = res.data;
              offline = !!res.offline;
              if (ctx.isActive()) paint();
            } catch {
              ctx.toast("Không tải được dữ liệu mới");
            }
          }
        }
      ]
    });

    const sourceMap = new Map();
    const groupSet = new Set();
    items.forEach((it) => {
      if (it.source_id && !sourceMap.has(it.source_id)) {
        sourceMap.set(it.source_id, it.source_name || it.source_id);
      }
      if (it.group) groupSet.add(it.group);
    });

    const filtered = items.filter((it) => {
      if (activeSource !== "all" && it.source_id !== activeSource) return false;
      if (activeGroup !== "all" && it.group !== activeGroup) return false;
      return true;
    });

    const isSpeakingHere = ttsState.playing && ttsState.label === moduleId;
    const catSources = (data?.sources || []).filter((s) => sourceMap.has(s.id));

    root.innerHTML = `
      <div class="view-enter">
        <div class="card compact-card">
          <div class="market-actions">
            <button class="btn btn-primary" id="btn-read-cat" type="button">
              ${isSpeakingHere ? ICONS.stop : ICONS.volume}
              ${isSpeakingHere ? "Dừng đọc" : `Nghe đọc ${esc(pageTitle.toLowerCase())}`}
            </button>
          </div>
          ${cat?.unit_note ? `<p class="hint" style="margin-top:8px">${esc(cat.unit_note)}</p>` : ""}
        </div>

        ${
          sourceMap.size > 1
            ? `<div class="chip-scroll" role="group" aria-label="Lọc theo nguồn">
                <button class="filter-chip ${activeSource === "all" ? "active" : ""}" data-src="all" type="button">Tất cả nguồn (${items.length})</button>
                ${[...sourceMap.entries()]
                  .map(
                    ([sid, sname]) => `<button class="filter-chip ${activeSource === sid ? "active" : ""}" data-src="${esc(sid)}" type="button">${esc(sname)}</button>`
                  )
                  .join("")}
              </div>`
            : ""
        }

        ${
          groupSet.size > 1
            ? `<div class="chip-scroll" role="group" aria-label="Lọc theo loại">
                <button class="filter-chip ${activeGroup === "all" ? "active" : ""}" data-grp="all" type="button">Mọi loại</button>
                ${[...groupSet]
                  .map(
                    (g) => `<button class="filter-chip ${activeGroup === g ? "active" : ""}" data-grp="${esc(g)}" type="button">${esc(g)}</button>`
                  )
                  .join("")}
              </div>`
            : ""
        }

        <div class="price-list">
          ${
            !data
              ? `<div class="loading-state">Đang tải bảng giá…</div>`
              : filtered.length === 0
                ? `<div class="card"><p class="card-desc">Không có mục giá phù hợp với bộ lọc.</p></div>`
                : filtered
                    .map(
                      (it) => `
                  <article class="price-card">
                    <div class="price-card-head">
                      <div>
                        <h3 class="price-name">${esc(it.name)}</h3>
                        <span class="price-group">${esc(it.group || "")}</span>
                      </div>
                      ${
                        it.change
                          ? `<span class="change-pill ${String(it.change).includes("+") || String(it.change).includes("▲") ? "up" : "down"}">${esc(it.change)}</span>`
                          : ""
                      }
                    </div>
                    <div class="price-value">${esc(it.price_text)} <span class="price-unit">${esc(it.unit || "")}</span></div>
                    ${it.note ? `<p class="price-note">${esc(it.note)}</p>` : ""}
                    <div class="price-foot">
                      <a class="source-link" href="${esc(it.source_url || "#")}" target="_blank" rel="noopener">
                        Nguồn: ${esc(it.source_name || "")} ${ICONS.external}
                      </a>
                      ${it.updated ? `<span class="price-date">${esc(it.updated)}</span>` : ""}
                    </div>
                  </article>
                `
                    )
                    .join("")
          }
        </div>

        ${
          catSources.length
            ? `
          <div class="section-head" style="margin-top:18px">
            <h2 class="section-title">Nguồn dữ liệu</h2>
          </div>
          <div class="list-group">
            ${catSources
              .map(
                (s) => `
              <a class="list-row" href="${esc(s.url)}" target="_blank" rel="noopener">
                <span class="list-row-body">
                  <span class="list-row-title">
                    ${esc(s.name)}
                    <span class="badge-mini ${s.status === "ok" ? "ok" : "warn"}">${s.status === "ok" ? "Trực tiếp" : "Lưu tạm"}</span>
                  </span>
                  <span class="list-row-sub">${esc(s.count)} mục giá${s.updated ? ` · ${esc(s.updated)}` : ""}</span>
                </span>
                <span class="list-row-chevron">${ICONS.external}</span>
              </a>
            `
              )
              .join("")}
          </div>
        `
            : ""
        }
      </div>
    `;

    root.querySelector("#btn-read-cat")?.addEventListener("click", () => {
      if (isSpeakingHere) {
        stopAllAudio();
      } else {
        const useUnified = activeSource === "all" && activeGroup === "all";
        const audioUrl = useUnified ? resolveMarketAudioUrl(data, catKey) : "";
        const fallback = (useUnified && data?.card_summaries?.[catKey]) || buildCategorySpeech(pageTitle, filtered);
        toggleAudioClip({
          url: audioUrl,
          fallbackText: fallback,
          rate: getPrefs().speechRate || 1.2,
          label: moduleId,
          versionStamp: data?.updated_at || ""
        });
      }
    });

    root.querySelectorAll("[data-src]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeSource = btn.getAttribute("data-src") || "all";
        paint();
      });
    });

    root.querySelectorAll("[data-grp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeGroup = btn.getAttribute("data-grp") || "all";
        paint();
      });
    });
  };

  paint();

  unsubTTS = subscribeTTS((next) => {
    if (!ctx.isActive()) {
      if (unsubTTS) unsubTTS();
      return;
    }
    if (ttsState.playing !== next.playing || ttsState.label !== next.label) {
      ttsState = next;
      paint();
    } else {
      ttsState = next;
    }
  });

  loadMarketData(false)
    .then((res) => {
      data = res.data;
      offline = !!res.offline;
      if (ctx.isActive()) paint();
    })
    .catch(() => {
      if (ctx.isActive()) paint();
    });
}
