import { APP_CONFIG, ICONS } from "./config.js";
import { getCurrentRoute, navigate, onRouteChange } from "./router.js";
import { applyPrefs, esc } from "./store.js";
import { initUpdater } from "./updater.js";
import { renderHome } from "./modules/home.js";
import { renderCupDien } from "./modules/cupdien.js";
import { renderMarket } from "./modules/market.js";
import { renderSettings } from "./modules/settings.js";

const viewRoot = document.getElementById("view-root");
const topTitle = document.getElementById("topbar-title");
const topSub = document.getElementById("topbar-subtitle");
const topActions = document.getElementById("topbar-actions");
const brandMark = document.getElementById("brand-mark");
const backBtn = document.getElementById("btn-back");
const bottomNav = document.getElementById("bottom-nav");
const toastEl = document.getElementById("toast");

let renderToken = 0;
let toastTimer = null;

function toast(message) {
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.remove("hide");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add("hide"), 2400);
}

function setHeader({ title = APP_CONFIG.name, subtitle = APP_CONFIG.tagline, showBack = false, actions = [] } = {}) {
  topTitle.textContent = title;
  topSub.textContent = subtitle;
  topSub.classList.toggle("hide", !subtitle);
  backBtn.classList.toggle("hide", !showBack);
  brandMark.classList.toggle("hide", showBack);

  topActions.innerHTML = "";
  actions.forEach((act) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "icon-btn";
    btn.id = act.id || "";
    btn.setAttribute("aria-label", act.label || "");
    btn.innerHTML = act.icon || "";
    btn.addEventListener("click", () => act.onClick && act.onClick(btn));
    topActions.appendChild(btn);
  });
}

function renderNav(activeRoute) {
  const navModules = APP_CONFIG.modules.filter((m) => m.enabled && m.showInNav);
  const items = [
    { id: "home", route: "/", label: "Trang chủ", icon: ICONS.home },
    ...navModules.map((m) => ({
      id: m.id,
      route: m.route,
      label: m.shortTitle || m.title,
      icon: ICONS[m.icon] || ICONS.bolt
    })),
    { id: "settings", route: "/settings", label: "Cài đặt", icon: ICONS.settings }
  ];

  const cols = Math.min(items.length, 5);
  bottomNav.innerHTML = `
    <div class="bottom-nav-inner" style="grid-template-columns: repeat(${cols}, 1fr)">
      ${items
        .map((item) => {
          const isActive =
            item.route === "/"
              ? activeRoute === "/"
              : activeRoute === item.route || activeRoute.startsWith(`${item.route}/`);
          return `
            <a class="nav-item ${isActive ? "active" : ""}" href="#${esc(item.route)}" id="nav-${esc(item.id)}" aria-current="${isActive ? "page" : "false"}">
              <span class="nav-icon">${item.icon}</span>
              <span class="nav-label">${esc(item.label)}</span>
            </a>
          `;
        })
        .join("")}
    </div>
  `;
}

function mount(route) {
  const token = ++renderToken;
  const ctx = {
    setHeader,
    toast,
    navigate,
    isActive: () => token === renderToken
  };

  renderNav(route);
  window.scrollTo({ top: 0, behavior: "instant" });

  if (route === "/cup-dien") {
    renderCupDien(viewRoot, ctx, "schedule");
  } else if (route === "/cup-dien/settings") {
    renderCupDien(viewRoot, ctx, "settings");
  } else if (route === "/gia-vang") {
    renderMarket(viewRoot, ctx, "gia-vang");
  } else if (route === "/gia-thanh-long") {
    renderMarket(viewRoot, ctx, "gia-thanh-long");
  } else if (route === "/gia-gao") {
    renderMarket(viewRoot, ctx, "gia-gao");
  } else if (route === "/settings") {
    renderSettings(viewRoot, ctx);
  } else {
    renderHome(viewRoot, ctx);
  }
}

backBtn.addEventListener("click", () => {
  if (history.length > 1) history.back();
  else navigate("/");
});

applyPrefs();
if (window.matchMedia) {
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => applyPrefs());
}

initUpdater();
onRouteChange(mount);
mount(getCurrentRoute());
