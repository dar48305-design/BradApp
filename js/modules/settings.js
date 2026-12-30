import { APP_CONFIG, ICONS } from "../config.js";
import { esc, getPrefs, setPrefs } from "../store.js";
import { canInstallPWA, checkRemoteVersion, isStandalonePWA, promptInstallPWA } from "../updater.js";

export function renderSettings(root, ctx) {
  ctx.setHeader({
    title: "Cài đặt",
    subtitle: `${APP_CONFIG.name} · Phiên bản ${APP_CONFIG.version}`,
    showBack: false,
    actions: []
  });

  const paint = () => {
    const prefs = getPrefs();
    const standalone = isStandalonePWA();
    const installable = canInstallPWA();

    root.innerHTML = `
      <div class="view-enter">
        <div class="section-head">
          <h2 class="section-title">Hiển thị</h2>
        </div>
        <div class="card">
          <div class="field">
            <span class="field-label">Giao diện màu</span>
            <div class="option-pills" role="group" aria-label="Chọn giao diện màu">
              <button class="option-pill ${prefs.theme === "auto" ? "active" : ""}" data-theme-opt="auto" type="button">Tự động</button>
              <button class="option-pill ${prefs.theme === "light" ? "active" : ""}" data-theme-opt="light" type="button">Sáng</button>
              <button class="option-pill ${prefs.theme === "dark" ? "active" : ""}" data-theme-opt="dark" type="button">Tối</button>
            </div>
          </div>

          <div class="field">
            <span class="field-label">Cỡ chữ (dễ đọc cho người lớn tuổi)</span>
            <div class="option-pills two-col" role="group" aria-label="Chọn cỡ chữ">
              <button class="option-pill ${prefs.scale === "normal" ? "active" : ""}" data-scale-opt="normal" type="button">Vừa</button>
              <button class="option-pill ${prefs.scale === "large" ? "active" : ""}" data-scale-opt="large" type="button">Lớn</button>
            </div>
          </div>
        </div>

        <div class="section-head">
          <h2 class="section-title">Cập nhật & cài đặt ứng dụng</h2>
        </div>
        <div class="card">
          <h3 class="card-title">Không cần cài lại PWA khi có bản mới</h3>
          <p class="card-desc">Ứng dụng luôn ưu tiên tải bản mới nhất khi có mạng. Hiện tại: <strong>v${esc(APP_CONFIG.version)}</strong>.</p>
          <div style="margin-top:14px">
            <button class="btn btn-primary" id="btn-check-update" type="button">Kiểm tra cập nhật ngay</button>
            ${
              standalone
                ? `<p class="hint" style="text-align:center;margin-top:10px">Đang chạy dưới dạng ứng dụng trên màn hình chính.</p>`
                : installable
                  ? `<button class="btn btn-neutral" id="btn-install-pwa" type="button">${ICONS.download}Cài vào màn hình chính</button>`
                  : ""
            }
          </div>
          <div class="test-result" id="update-check-result"></div>

          ${
            !standalone
              ? `
            <details style="margin-top:12px">
              <summary>Cách đưa lên màn hình chính (chỉ làm 1 lần)</summary>
              <ol class="steps-list">
                <li><strong>iPhone (Safari):</strong> bấm nút Chia sẻ → chọn <em>Thêm vào MH chính</em>.</li>
                <li><strong>Android (Chrome):</strong> bấm dấu 3 chấm → chọn <em>Cài đặt ứng dụng</em> hoặc <em>Thêm vào màn hình chính</em>.</li>
              </ol>
            </details>
          `
              : ""
          }
        </div>

        <div class="section-head">
          <h2 class="section-title">Nguồn dữ liệu đã kết nối</h2>
          <span class="section-meta">${APP_CONFIG.modules.length} nguồn</span>
        </div>
        <div class="list-group">
          ${APP_CONFIG.modules
            .map(
              (m) => `
            <a class="list-row" href="${esc(m.repoUrl)}" target="_blank" rel="noopener">
              <span class="list-row-icon">${ICONS[m.icon] || ICONS.bolt}</span>
              <span class="list-row-body">
                <span class="list-row-title">
                  ${esc(m.title)}
                  <span class="badge-mini ok">Hoạt động</span>
                </span>
                <span class="list-row-sub">${esc(m.repoUrl.replace("https://github.com/", ""))}</span>
              </span>
              <span class="list-row-chevron">${ICONS.chevronRight}</span>
            </a>
          `
            )
            .join("")}
        </div>

        <div class="card">
          <h3 class="card-title">Gắn thêm tiện ích từ repo khác</h3>
          <p class="card-desc">Kiến trúc tách rời dữ liệu và giao diện: các repo dữ liệu khác chỉ cần xuất file JSON qua GitHub Pages, rồi khai báo thêm 1 mục trong <code>js/config.js</code> là xuất hiện ngay trên trang chủ.</p>
        </div>
      </div>
    `;

    root.querySelectorAll("[data-theme-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setPrefs({ theme: btn.getAttribute("data-theme-opt") });
        paint();
      });
    });

    root.querySelectorAll("[data-scale-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setPrefs({ scale: btn.getAttribute("data-scale-opt") });
        paint();
      });
    });

    const checkBtn = root.querySelector("#btn-check-update");
    const resultEl = root.querySelector("#update-check-result");
    checkBtn.addEventListener("click", async () => {
      checkBtn.disabled = true;
      resultEl.textContent = "Đang kiểm tra…";
      const res = await checkRemoteVersion();
      if (res.offline) {
        resultEl.textContent = "Không có kết nối mạng để kiểm tra cập nhật.";
      } else if (res.hasUpdate) {
        resultEl.textContent = `Đã tìm thấy bản mới v${res.remoteVersion}. Bấm nút "Cập nhật" ở phía trên để áp dụng.`;
      } else {
        resultEl.textContent = `Bạn đang dùng phiên bản mới nhất (v${APP_CONFIG.version}).`;
      }
      checkBtn.disabled = false;
    });

    const installBtn = root.querySelector("#btn-install-pwa");
    if (installBtn) {
      installBtn.addEventListener("click", async () => {
        const ok = await promptInstallPWA();
        if (ok) ctx.toast("Đã cài Tùm Lum lên màn hình chính");
        paint();
      });
    }
  };

  paint();

  const onInstallAvailable = () => {
    if (ctx.isActive()) paint();
  };
  window.addEventListener("tumlum:install-available", onInstallAvailable, { once: true });
}
