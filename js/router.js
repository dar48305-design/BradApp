export function getCurrentRoute() {
  const raw = location.hash.replace(/^#/, "").trim();
  if (!raw || raw === "/") return "/";
  return raw.startsWith("/") ? raw : `/${raw}`;
}

export function navigate(path) {
  const target = `#${path.startsWith("/") ? path : `/${path}`}`;
  if (location.hash === target) {
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else {
    location.hash = target;
  }
}

export function onRouteChange(handler) {
  window.addEventListener("hashchange", () => handler(getCurrentRoute()));
}
