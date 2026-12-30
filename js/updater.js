import { APP_CONFIG } from "./config.js";

let swRegistration = null;
let waitingWorker = null;
let reloadingForUpdate = false;

function showUpdateBanner(noteText) {
  const banner = document.getElementById("update-banner");
  const note = document.getElementById("update-banner-note");
  if (!banner) return;
  if (note && noteText) note.textContent = noteText;
  banner.classList.remove("hide");
}

function applyUpdate() {
  if (waitingWorker) {
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
    return;
  }
  // If update came from version.json change, reload cleanly to pull latest network-first assets.
  location.reload();
}

export async function checkRemoteVersion() {
  try {
    const res = await fetch(`${APP_CONFIG.versionUrl}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return { hasUpdate: false, remoteVersion: APP_CONFIG.version };
    const data = await res.json();
    const hasUpdate = Boolean(data.version && data.version !== APP_CONFIG.version);
    if (hasUpdate) {
      showUpdateBanner(data.notes || `Bản v${data.version} đã sẵn sàng — bấm để tải mới.`);
    }
    if (swRegistration) {
      swRegistration.update().catch(() => {});
    }
    return { hasUpdate, remoteVersion: data.version || APP_CONFIG.version, notes: data.notes || "" };
  } catch {
    return { hasUpdate: false, offline: true, remoteVersion: APP_CONFIG.version };
  }
}

export function initUpdater() {
  const applyBtn = document.getElementById("btn-apply-update");
  if (applyBtn) {
    applyBtn.addEventListener("click", applyUpdate);
  }

  if (!("serviceWorker" in navigator)) return;

  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloadingForUpdate) return;
    reloadingForUpdate = true;
    location.reload();
  });

  navigator.serviceWorker
    .register("./sw.js")
    .then((reg) => {
      swRegistration = reg;

      if (reg.waiting) {
        waitingWorker = reg.waiting;
        showUpdateBanner("Đã có bản cập nhật mới — bấm để dùng ngay.");
      }

      reg.addEventListener("updatefound", () => {
        const next = reg.installing;
        if (!next) return;
        next.addEventListener("statechange", () => {
          if (next.state === "installed" && navigator.serviceWorker.controller) {
            waitingWorker = next;
            showUpdateBanner("Đã có bản cập nhật mới — bấm để dùng ngay.");
          }
        });
      });
    })
    .catch(() => {});

  // Check for updates quietly on app resume (so phone users always get fresh code).
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      checkRemoteVersion();
    }
  });
}

// Track install prompt for Android/Chrome so Settings can offer one-tap install.
let deferredPrompt = null;

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredPrompt = event;
  window.dispatchEvent(new CustomEvent("tumlum:install-available"));
});

export function canInstallPWA() {
  return Boolean(deferredPrompt);
}

export function isStandalonePWA() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

export async function promptInstallPWA() {
  if (!deferredPrompt) return false;
  deferredPrompt.prompt();
  const choice = await deferredPrompt.userChoice;
  deferredPrompt = null;
  return choice?.outcome === "accepted";
}
