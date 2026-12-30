import { APP_CONFIG, ICONS } from "../config.js";
import { esc } from "../store.js";
import { getCupDienSummary, loadCupDienData } from "./cupdien.js";

function greetingByHour() {
  const h = new Date().getHours();
  if (h < 11) return "Chào buổi sáng";
  if (h < 14) return "Chào buổi trưa";
  if (h < 18) return "Chào buổi chiều";
  return "Chào buổi tối";
}

function todayVietnamese() {
  const d = new Date();
  const days = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
  return `${days[d.getDay()]}, ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

export function renderHome(root, ctx) {
  ctx.setHeader({
    title: APP_CONFIG.name,
    subtitle: APP_CONFIG.tagline,
    showBack: false,
    actions: [
      {
        id: "btn-refresh-home",
        label: "Làm mới dữ liệu",
        icon: ICONS.refresh,
        onClick: async (btn) => {
          btn.classList.add("spinning");
          try {
            await loadCupDienData(true);
            paint();
            ctx.toast("Đã làm mới dữ liệu");
          } catch {
            ctx.toast("Chưa tải được dữ liệu mới");
          } finally {
            btn.classList.remove("spinning");
          }
        }
      }
    ]
  });

  const paint = () => {
    const summary = getCupDienSummary();
    const modules = APP_CONFIG.modules.filter((m) => m.enabled);

    root.innerHTML = `
      <div class="view-enter">
        <section class="greeting-block">
          <h2 class="greeting-text">${greetingByHour()}</h2>
          <p class="greeting-sub">${todayVietnamese()}</p>
        </section>

        <a class="status-hero tone-${summary.tone}" href="#/cup-dien" id="home-cupdien-hero">
          <div class="status-hero-top">
            <span class="status-eyebrow">${ICONS.bolt}<span>Lịch cúp điện</span></span>
            <span class="status-pill">${esc(summary.badge)}</span>
          </div>
          <p class="status-hero-headline">${esc(summary.headline)}</p>
          ${summary.timeText ? `<p class="status-hero-time">${esc(summary.timeText)}</p>` : ""}
          <p class="status-hero-detail">${esc(summary.detail)}</p>
          <div class="status-hero-foot">
            <span>${esc(summary.updatedText || "Đang đồng bộ dữ liệu…")}</span>
            <span class="status-hero-cta">Xem chi tiết ${ICONS.chevronRight}</span>
          </div>
        </a>

        <div class="section-head">
          <h3 class="section-title">Tiện ích gia đình</h3>
          <span class="section-meta">${modules.length} đang dùng</span>
        </div>

        <div class="list-group">
          ${modules
            .map(
              (m) => `
            <a class="list-row" href="#${esc(m.route)}" id="home-mod-${esc(m.id)}">
              <span class="list-row-icon ${m.id === "cup-dien" ? `tone-${summary.tone}` : ""}">
                ${ICONS[m.icon] || ICONS.bolt}
              </span>
              <span class="list-row-body">
                <span class="list-row-title">${esc(m.title)}</span>
                <span class="list-row-sub">${esc(m.updateSchedule || m.description)}</span>
              </span>
              <span class="list-row-chevron">${ICONS.chevronRight}</span>
            </a>
          `
            )
            .join("")}
          <a class="list-row" href="#/cup-dien/settings" id="home-quick-ntfy">
            <span class="list-row-icon tone-neutral">${ICONS.bell}</span>
            <span class="list-row-body">
              <span class="list-row-title">Khu vực & thông báo điện</span>
              <span class="list-row-sub">Đổi phường/xã, giờ báo và gửi tin thử</span>
            </span>
            <span class="list-row-chevron">${ICONS.chevronRight}</span>
          </a>
          <a class="list-row" href="#/settings" id="home-quick-expand">
            <span class="list-row-icon tone-neutral">${ICONS.plus}</span>
            <span class="list-row-body">
              <span class="list-row-title">Mở rộng tính năng mới</span>
              <span class="list-row-sub">Xem cách gắn thêm tiện ích từ repo khác</span>
            </span>
            <span class="list-row-chevron">${ICONS.chevronRight}</span>
          </a>
        </div>
      </div>
    `;
  };

  paint();

  loadCupDienData(false)
    .then(() => {
      if (ctx.isActive()) paint();
    })
    .catch(() => {});
}
