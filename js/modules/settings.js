import { APP_CONFIG, ICONS } from "../config.js";
import { esc, getPrefs, setPrefs } from "../store.js";
import { setPlaybackRate } from "../tts.js";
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
    const uniqueRepos = [...new Set(APP_CONFIG.modules.map((m) => m.repoUrl))];

    root.innerHTML = `
      <div class="view-enter">
        <div class="section-head">
          <h2 class="section-title">Hiển thị & giọng đọc</h2>
        </div>
        <div class="card">
          <div class="field">
            <span class="field-label">Cỡ chữ</span>
            <div class="option-pills two-col" role="group" aria-label="Chọn cỡ chữ">
              <button class="option-pill ${prefs.scale === "normal" ? "active" : ""}" data-scale-opt="normal" type="button">Vừa</button>
              <button class="option-pill ${prefs.scale === "large" ? "active" : ""}" data-scale-opt="large" type="button">Lớn (dễ đọc)</button>
            </div>
          </div>

          <div class="field">
            <span class="field-label">Tốc độ đọc bản tin mặc định</span>
            <div class="option-pills" role="group" aria-label="Chọn tốc độ đọc">
              <button class="option-pill ${Math.abs((prefs.speechRate || 1) - 0.85) < 0.05 ? "active" : ""}" data-rate-opt="0.85" type="button">Chậm</button>
              <button class="option-pill ${Math.abs((prefs.speechRate || 1) - 1.0) < 0.05 ? "active" : ""}" data-rate-opt="1.0" type="button">Vừa</button>
              <button class="option-pill ${Math.abs((prefs.speechRate || 1) - 1.15) < 0.05 ? "active" : ""}" data-rate-opt="1.15" type="button">Nhanh</button>
            </div>
          </div>

          <div class="field">
            <span class="field-label">Giao diện màu</span>
            <div class="option-pills" role="group" aria-label="Chọn giao diện màu">
              <button class="option-pill ${prefs.theme === "auto" ? "active" : ""}" data-theme-opt="auto" type="button">Tự động</button>
              <button class="option-pill ${prefs.theme === "light" ? "active" : ""}" data-theme-opt="light" type="button">Sáng</button>
              <button class="option-pill ${prefs.theme === "dark" ? "active" : ""}" data-theme-opt="dark" type="button">Tối</button>
            </div>
          </div>
        </div>

        <div class="section-head">
          <h2 class="section-title">Cập nhật & cài đặt ứng dụng</h2>
        </div>
        <div class="card">
          <p class="card-desc">Phiên bản hiện tại: <strong>v${esc(APP_CONFIG.version)}</strong>. App ưu tiên tải dữ liệu mới nhất khi có mạng.</p>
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
                <li><strong>iPhone (Safari):</strong> bấm Chia sẻ → <em>Thêm vào MH chính</em>.</li>
                <li><strong>Android (Chrome):</strong> bấm 3 chấm → <em>Cài đặt ứng dụng</em>.</li>
              </ol>
            </details>
          `
              : ""
          }
        </div>

        <div class="section-head">
          <h2 class="section-title">Nguồn dữ liệu</h2>
          <span class="section-meta">${uniqueRepos.length} kho</span>
        </div>
        <div class="list-group">
          ${uniqueRepos
            .map(
              (url) => `
            <a class="list-row" href="${esc(url)}" target="_blank" rel="noopener">
              <span class="list-row-body">
                <span class="list-row-title">${esc(url.replace("https://github.com/", ""))}</span>
                <span class="list-row-sub">${url.includes("GiaThiTruong") ? "Giá vàng, thanh long, gạo & audio bản tin" : "Lịch cúp điện Long An / Tây Ninh"}</span>
              </span>
              <span class="list-row-chevron">${ICONS.chevronRight}</span>
            </a>
          `
            )
            .join("")}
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

    root.querySelectorAll("[data-rate-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = Number(btn.getAttribute("data-rate-opt")) || 1.0;
        setPrefs({ speechRate: val });
        setPlaybackRate(val);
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
        resultEl.textContent = `Có bản mới v${res.remoteVersion}. Bấm nút "Cập nhật" ở phía trên.`;
      } else {
        resultEl.textContent = `Đang dùng phiên bản mới nhất (v${APP_CONFIG.version}).`;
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
  window.addEventListener("tumlum:install-available", () => { if (ctx.isActive()) paint(); }, { once: true });
}
