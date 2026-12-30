import { APP_CONFIG, ICONS, SPEECH_SPEEDS } from "../config.js";
import { esc, getPrefs, setPrefs } from "../store.js";
import { loadCupDienData, getCupDienSettings, getCupDienSummary, isDefaultCupDienArea } from "./cupdien.js";
import { loadMarketData, getCachedMarketData, summarizeDragon, summarizeGold, summarizeRice } from "../marketData.js";
import { formatSec, resolveMarketAudioUrl, setPlaybackRate, subscribeTTS, toggleAudioClip, toggleBulletinAudio } from "../tts.js";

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
          market = getCachedMarketData();
          if (ctx.isActive()) paint();
        }
      }
    ]
  });

  let market = getCachedMarketData();
  let unsubTTS = null;
  let ttsState = { playing: false, mode: "idle", label: "idle", currentTime: 0, duration: 0, error: "" };

  const buildSummaryCards = () => {
    const qs = market?.quick_summary;
    const cs = market?.card_summaries || {};
    const cd = getCupDienSummary();
    const cfg = getCupDienSettings();
    const area = cfg.ward || cfg.district || cd.where || "khu vực nhà mình";
    const useCupDienMp3 = isDefaultCupDienArea(cfg) && !!market?.audio_urls?.cup_dien;

    const cupDienFallback = cd.headline
      ? `Lịch cúp điện tại ${area}. ${cd.headline}. ${cd.timeText || cd.detail || ""}`
      : `Chưa có lịch cúp điện mới tại ${area}.`;

    return [
      {
        key: "gold",
        label: "gold",
        href: "#/gia-vang",
        tone: "amber",
        icon: ICONS.gold,
        title: "Giá vàng hôm nay",
        badge: market ? "Đã cập nhật" : "Đang tải",
        lines: qs?.gold
          ? [qs.gold.sjc, qs.gold.nhan].filter(Boolean)
          : [market ? summarizeGold(market) : "Đang tải giá vàng…"],
        audioUrl: resolveMarketAudioUrl(market, "gold"),
        fallbackText: cs.gold || (market ? summarizeGold(market) : "")
      },
      {
        key: "dragon_fruit",
        label: "dragon_fruit",
        href: "#/gia-thanh-long",
        tone: "rose",
        icon: ICONS.dragon,
        title: "Thanh long (tại vựa / vườn)",
        badge: market ? "Thu mua" : "Đang tải",
        lines: qs?.dragon
          ? [qs.dragon.white, qs.dragon.red, qs.dragon.note].filter(Boolean)
          : [market ? summarizeDragon(market) : "Đang tải giá thu mua thanh long…"],
        audioUrl: resolveMarketAudioUrl(market, "dragon_fruit"),
        fallbackText: cs.dragon_fruit || (market ? summarizeDragon(market) : "")
      },
      {
        key: "rice",
        label: "rice",
        href: "#/gia-gao",
        tone: "green",
        icon: ICONS.rice,
        title: "Lúa gạo (tại ruộng & XK)",
        badge: market ? "ĐBSCL" : "Đang tải",
        lines: qs?.rice
          ? [qs.rice.main, qs.rice.st25, qs.rice.export].filter(Boolean)
          : [market ? summarizeRice(market) : "Đang tải giá lúa tươi…"],
        audioUrl: resolveMarketAudioUrl(market, "rice"),
        fallbackText: cs.rice || (market ? summarizeRice(market) : "")
      },
      {
        key: "cup_dien",
        label: "cup_dien",
        href: "#/cup-dien",
        tone: "dark",
        icon: ICONS.bolt,
        title: `Cúp điện · ${area}`,
        badge: cd.badge || "Xem lịch",
        lines: [cd.headline || "Đang kiểm tra lịch…", cd.timeText || cd.detail].filter(Boolean),
        audioUrl: useCupDienMp3 ? resolveMarketAudioUrl(market, "cup_dien") : "",
        fallbackText: cs.cup_dien && useCupDienMp3 ? cs.cup_dien : cupDienFallback
      }
    ];
  };

  const paint = () => {
    const prefs = getPrefs();
    const rate = prefs.speechRate || 1.2;
    const isBulletinPlaying = ttsState.playing && ttsState.label === "bulletin";
    const pct = ttsState.duration > 0 ? Math.min(100, (ttsState.currentTime / ttsState.duration) * 100) : 0;
    const updatedTxt = market?.updated_display ? `Cập nhật: ${market.updated_display}` : "Đang tải bản tin hôm nay…";
    const scriptTxt = market?.bulletin_text || "Chưa tải được lời bản tin. Bấm nút làm mới ở góc trên hoặc mở từng mục bên dưới nghen.";
    const cards = buildSummaryCards();

    root.innerHTML = `
      <div class="view-enter">
        <section class="bulletin-card" aria-label="Bản tin âm thanh">
          <div class="bulletin-head">
            <div class="bulletin-info">
              <p class="bulletin-kicker">Bản tin giọng miền Tây</p>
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
                ? (ttsState.mode === "speech" ? "Đang đọc dự phòng…" : "Đang phát bản tin…")
                : "Bấm nút tròn để nghe"
            }</span>
            <span id="bulletin-time">${ttsState.duration > 0 ? `${formatSec(ttsState.currentTime)} / ${formatSec(ttsState.duration)}` : ""}</span>
          </div>
          ${ttsState.error ? `<p class="bulletin-note">${esc(ttsState.error)}</p>` : ""}

          <div class="speed-row" role="group" aria-label="Chọn tốc độ đọc">
            <span class="speed-label">Tốc độ:</span>
            ${SPEECH_SPEEDS.map(
              (sp) => `<button class="speed-pill ${Math.abs(rate - sp.val) < 0.06 ? "active" : ""}" data-speed="${sp.val}" type="button">${esc(sp.label)}</button>`
            ).join("")}
          </div>

          <details class="script-details">
            <summary>Xem lời bản tin (chữ to)</summary>
            <p class="script-text">${esc(scriptTxt)}</p>
          </details>
        </section>

        <section class="summary-section" aria-label="Tóm tắt hôm nay">
          <div class="summary-card-head">
            <h2 class="section-title">Tóm tắt hôm nay</h2>
            <span class="section-meta">${esc(market?.updated_display || "Đang tải")}</span>
          </div>
          <div class="summary-tiles">
            ${cards
              .map((c) => {
                const isCardPlaying = ttsState.playing && ttsState.label === c.label;
                return `
                  <article class="summary-tile tone-${esc(c.tone)}">
                    <a class="summary-tile-link" href="${esc(c.href)}">
                      <div class="summary-tile-top">
                        <span class="summary-tile-icon">${c.icon}</span>
                        <div class="summary-tile-heading">
                          <span class="summary-tile-title">${esc(c.title)}</span>
                          <span class="summary-tile-badge">${esc(c.badge)}</span>
                        </div>
                      </div>
                      <div class="summary-tile-lines">
                        ${c.lines.map((ln) => `<p class="summary-tile-line">${esc(ln)}</p>`).join("")}
                      </div>
                    </a>
                    <div class="summary-tile-foot">
                      <a class="summary-tile-more" href="${esc(c.href)}">Xem chi tiết ${ICONS.chevronRight}</a>
                      <button
                        class="tile-play-btn ${isCardPlaying ? "is-playing" : ""}"
                        type="button"
                        data-play-card="${esc(c.key)}"
                        aria-label="${isCardPlaying ? `Dừng đọc ${esc(c.title)}` : `Nghe ${esc(c.title)}`}"
                      >
                        ${isCardPlaying ? ICONS.stop : ICONS.volume}
                        <span>${isCardPlaying ? "Dừng" : "Nghe"}</span>
                      </button>
                    </div>
                  </article>
                `;
              })
              .join("")}
          </div>
        </section>
      </div>
    `;

    root.querySelector("#btn-play-bulletin")?.addEventListener("click", () => {
      toggleBulletinAudio({
        fallbackText: market?.bulletin_text || "",
        rate: getPrefs().speechRate || 1.2,
        versionStamp: market?.updated_at || ""
      });
    });

    root.querySelectorAll("[data-speed]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = Number(btn.getAttribute("data-speed")) || 1.2;
        setPrefs({ speechRate: val });
        setPlaybackRate(val);
        paint();
      });
    });

    root.querySelectorAll("[data-play-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-play-card");
        const card = cards.find((x) => x.key === key);
        if (!card) return;
        toggleAudioClip({
          url: card.audioUrl,
          fallbackText: card.fallbackText,
          rate: getPrefs().speechRate || 1.2,
          label: card.label,
          versionStamp: market?.updated_at || ""
        });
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
    const prevLabel = ttsState.label;
    const prevErr = ttsState.error;
    ttsState = next;
    const bar = root.querySelector("#bulletin-bar");
    const timeEl = root.querySelector("#bulletin-time");
    if (
      bar &&
      timeEl &&
      prevPlaying === next.playing &&
      prevMode === next.mode &&
      prevLabel === next.label &&
      prevErr === next.error
    ) {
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
