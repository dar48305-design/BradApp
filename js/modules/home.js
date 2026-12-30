import { APP_CONFIG, ICONS } from "../config.js";
import { esc, getPrefs, setPrefs } from "../store.js";
import { loadCupDienData, getCupDienSettings, getCupDienSummary } from "./cupdien.js";
import { loadMarketData, getCachedMarketData, summarizeDragon, summarizeGold, summarizeRice } from "../marketData.js";
import { formatSec, setPlaybackRate, subscribeTTS, toggleBulletinAudio } from "../tts.js";

const SPEEDS = [
  { val: 0.85, label: "Chậm" },
  { val: 1.0, label: "Vừa" },
  { val: 1.15, label: "Nhanh" }
];

export function renderHome(root, ctx) {
  ctx.setHeader({
    title: APP_CONFIG.name,
    subtitle: APP_CONFIG.tagline,
    showBack: false,
    actions: [
      {
        id: "btn-home-refresh",
        label: "Làm mới dữ liệu",
        icon: ICONS.refresh,
        onClick: async () => {
          ctx.toast("Đang cập nhật tin mới…");
          await Promise.allSettled([loadCupDienData(true), loadMarketData(true)]);
          if (ctx.isActive()) paint();
        }
      }
    ]
  });

  let market = getCachedMarketData();
  let unsubTTS = null;
  let ttsState = { playing: false, mode: "idle", label: "idle", currentTime: 0, duration: 0, error: "" };

  const getCardMeta = (id) => {
    if (id === "cup-dien") {
      const s = getCupDienSummary();
      const cfg = getCupDienSettings();
      const area = cfg.ward || cfg.district || s.where || "Chưa chọn khu vực";
      return {
        badge: s.badge || "Xem lịch",
        badgeTone: s.tone || "neutral",
        sub: s.headline ? `${s.headline} · ${area}` : area
      };
    }
    if (id === "gia-vang") {
      return {
        badge: market ? "Đã cập nhật" : "Đang tải",
        badgeTone: market ? "ok" : "neutral",
        sub: market ? summarizeGold(market) : "SJC, Nhẫn, PNJ, Mi Hồng"
      };
    }
    if (id === "gia-thanh-long") {
      return {
        badge: market ? "Đã cập nhật" : "Đang tải",
        badgeTone: market ? "ok" : "neutral",
        sub: market ? summarizeDragon(market) : "Ruột trắng & ruột đỏ"
      };
    }
    if (id === "gia-gao") {
      return {
        badge: market ? "Đã cập nhật" : "Đang tải",
        badgeTone: market ? "ok" : "neutral",
        sub: market ? summarizeRice(market) : "Lúa tươi & xuất khẩu"
      };
    }
    return { badge: "", badgeTone: "neutral", sub: "" };
  };

  const paint = () => {
    const prefs = getPrefs();
    const rate = prefs.speechRate || 1.0;
    const isBulletinPlaying = ttsState.playing && ttsState.label === "bulletin";
    const pct = ttsState.duration > 0 ? Math.min(100, (ttsState.currentTime / ttsState.duration) * 100) : 0;
    const updatedTxt = market?.updated_display ? `Cập nhật: ${market.updated_display}` : "Đang tải bản tin hôm nay…";
    const scriptTxt = market?.bulletin_text || "Chưa tải được lời bản tin. Bạn vẫn có thể bấm nút bên trên để cập nhật hoặc mở từng mục bên dưới.";

    root.innerHTML = `
      <div class="view-enter">
        <section class="bulletin-card" aria-label="Bản tin âm thanh">
          <div class="bulletin-head">
            <div>
              <p class="bulletin-kicker">Bản tin hôm nay</p>
              <h2 class="bulletin-title">Nghe nhanh giá vàng, thanh long, lúa gạo</h2>
              <p class="bulletin-meta">${esc(updatedTxt)}</p>
            </div>
            <button
              class="play-fab ${isBulletinPlaying ? "is-playing" : ""}"
              id="btn-play-bulletin"
              type="button"
              aria-label="${isBulletinPlaying ? "Tạm dừng bản tin" : "Nghe bản tin hôm nay"}"
            >
              ${isBulletinPlaying ? ICONS.pause : ICONS.play}
            </button>
          </div>

          <div class="bulletin-progress" aria-hidden="true">
            <div class="bulletin-progress-bar" id="bulletin-bar" style="width:${pct}%"></div>
          </div>
          <div class="bulletin-status-row">
            <span id="bulletin-status">${
              isBulletinPlaying
                ? (ttsState.mode === "speech" ? "Đang đọc bằng giọng máy…" : "Đang phát bản tin…")
                : "Bấm nút tròn để nghe"
            }</span>
            <span id="bulletin-time">${ttsState.duration > 0 ? `${formatSec(ttsState.currentTime)} / ${formatSec(ttsState.duration)}` : ""}</span>
          </div>
          ${ttsState.error ? `<p class="bulletin-note">${esc(ttsState.error)}</p>` : ""}

          <div class="speed-row" role="group" aria-label="Chọn tốc độ đọc">
            <span class="speed-label">Tốc độ:</span>
            ${SPEEDS.map(
              (sp) => `<button class="speed-pill ${Math.abs(rate - sp.val) < 0.05 ? "active" : ""}" data-speed="${sp.val}" type="button">${esc(sp.label)}</button>`
            ).join("")}
          </div>

          <details class="script-details">
            <summary>Xem lời bản tin (chữ to)</summary>
            <p class="script-text">${esc(scriptTxt)}</p>
          </details>
        </section>

        <div class="section-head" style="margin-top:18px">
          <h2 class="section-title">Chọn mục cần xem</h2>
        </div>

        <div class="feature-grid">
          ${APP_CONFIG.modules
            .filter((m) => m.enabled)
            .map((m) => {
              const meta = getCardMeta(m.id);
              return `
                <a class="feature-card tone-${esc(m.tone || "teal")}" href="#${esc(m.route)}" id="card-${esc(m.id)}">
                  <div class="feature-card-top">
                    <span class="feature-icon">${ICONS[m.icon] || ICONS.bolt}</span>
                    ${meta.badge ? `<span class="badge-mini ${esc(meta.badgeTone)}">${esc(meta.badge)}</span>` : ""}
                  </div>
                  <div class="feature-card-title">${esc(m.shortTitle || m.title)}</div>
                  <div class="feature-card-sub">${esc(meta.sub)}</div>
                </a>
              `;
            })
            .join("")}
        </div>
      </div>
    `;

    root.querySelector("#btn-play-bulletin")?.addEventListener("click", () => {
      toggleBulletinAudio({
        fallbackText: market?.bulletin_text || "",
        rate: getPrefs().speechRate || 1.0,
        versionStamp: market?.updated_at || ""
      });
    });

    root.querySelectorAll("[data-speed]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = Number(btn.getAttribute("data-speed")) || 1.0;
        setPrefs({ speechRate: val });
        setPlaybackRate(val);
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
    const prevPlaying = ttsState.playing;
    const prevMode = ttsState.mode;
    const prevErr = ttsState.error;
    ttsState = next;
    // Update progress smoothly without full re-render on every tick
    const bar = root.querySelector("#bulletin-bar");
    const timeEl = root.querySelector("#bulletin-time");
    if (bar && timeEl && prevPlaying === next.playing && prevMode === next.mode && prevErr === next.error) {
      const pct = next.duration > 0 ? Math.min(100, (next.currentTime / next.duration) * 100) : 0;
      bar.style.width = `${pct}%`;
      timeEl.textContent = next.duration > 0 ? `${formatSec(next.currentTime)} / ${formatSec(next.duration)}` : "";
    } else {
      paint();
    }
  });

  loadCupDienData(false)
    .then(() => { if (ctx.isActive()) paint(); })
    .catch(() => {});

  loadMarketData(false)
    .then((res) => {
      market = res.data;
      if (ctx.isActive()) paint();
    })
    .catch(() => {});
}
