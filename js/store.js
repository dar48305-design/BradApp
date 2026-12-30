export function readJSON(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}

const PREFS_KEY = "tumlum.prefs.v3";
const OLD_PREFS_KEY = "tumlum.prefs.v2";
const DEFAULT_PREFS = {
  theme: "auto",     // "auto" | "light" | "dark"
  scale: "large",    // Default large text so family can read easily
  speechRate: 1.2    // 1.0 (Chậm) | 1.2 (Vừa) | 1.4 (Nhanh)
};

export function getPrefs() {
  const cur = readJSON(PREFS_KEY, null);
  if (cur) return { ...DEFAULT_PREFS, ...cur };
  // Preserve theme/scale from v2 while adopting the new faster speech default
  const old = readJSON(OLD_PREFS_KEY, null);
  if (old) {
    const migrated = {
      theme: old.theme || DEFAULT_PREFS.theme,
      scale: old.scale || DEFAULT_PREFS.scale,
      speechRate: DEFAULT_PREFS.speechRate
    };
    writeJSON(PREFS_KEY, migrated);
    return migrated;
  }
  return { ...DEFAULT_PREFS };
}

export function setPrefs(patch) {
  const next = { ...getPrefs(), ...patch };
  writeJSON(PREFS_KEY, next);
  applyPrefs(next);
  return next;
}

export function applyPrefs(prefs = getPrefs()) {
  const root = document.documentElement;
  if (prefs.theme === "light" || prefs.theme === "dark") {
    root.setAttribute("data-theme", prefs.theme);
  } else {
    root.removeAttribute("data-theme");
  }

  if (prefs.scale === "large") {
    root.setAttribute("data-scale", "large");
  } else {
    root.removeAttribute("data-scale");
  }

  const meta = document.getElementById("theme-color-meta");
  if (meta) {
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = prefs.theme === "dark" || (prefs.theme === "auto" && prefersDark);
    meta.setAttribute("content", isDark ? "#0e130d" : "#eef6e6");
  }
}

export function esc(str) {
  return String(str ?? "").replace(/[&<>"]/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;"
  }[ch]));
}

export function pageBaseUrl() {
  return location.href.split("#")[0].split("?")[0];
}
