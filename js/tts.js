import { APP_CONFIG } from "./config.js";

let audioEl = null;
let listeners = new Set();
let state = {
  playing: false,
  mode: "idle", // "idle" | "audio" | "speech"
  label: "idle",
  currentTime: 0,
  duration: 0,
  rate: 1.2,
  error: ""
};

function emit() {
  listeners.forEach((fn) => fn({ ...state }));
}

export function subscribeTTS(fn) {
  listeners.add(fn);
  fn({ ...state });
  return () => listeners.delete(fn);
}

export function getTTSState() {
  return { ...state };
}

const _DIGITS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];

export function numToVi(n) {
  n = Math.trunc(Number(n));
  if (!Number.isFinite(n)) return "";
  if (n < 0) return "âm " + numToVi(-n);
  if (n === 0) return "không";
  if (n < 10) return _DIGITS[n];
  if (n < 20) {
    if (n === 10) return "mười";
    if (n === 15) return "mười lăm";
    return "mười " + _DIGITS[n % 10];
  }
  if (n < 100) {
    const t = Math.floor(n / 10);
    const u = n % 10;
    const head = _DIGITS[t] + " mươi";
    if (u === 0) return head;
    if (u === 1) return head + " mốt";
    if (u === 4) return head + " tư";
    if (u === 5) return head + " lăm";
    return head + " " + _DIGITS[u];
  }
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const rem = n % 100;
    const head = _DIGITS[h] + " trăm";
    if (rem === 0) return head;
    if (rem < 10) return head + " lẻ " + _DIGITS[rem];
    return head + " " + numToVi(rem);
  }
  if (n < 1_000_000) {
    const th = Math.floor(n / 1000);
    const rem = n % 1000;
    const head = numToVi(th) + " nghìn";
    if (rem === 0) return head;
    if (rem < 10) return head + " không trăm lẻ " + _DIGITS[rem];
    if (rem < 100) return head + " không trăm " + numToVi(rem);
    return head + " " + numToVi(rem);
  }
  const m = Math.floor(n / 1_000_000);
  const rem = n % 1_000_000;
  const head = numToVi(m) + " triệu";
  if (rem === 0) return head;
  if (rem % 100000 === 0) return head + " " + numToVi(Math.floor(rem / 1000)) + " nghìn";
  return head + " " + numToVi(rem);
}

function intToViSafe(tok) {
  const clean = String(tok || "").replace(/[.,]/g, "");
  if (/^\d{1,10}$/.test(clean)) return numToVi(parseInt(clean, 10));
  return tok;
}

function priceRangeSpoken(raw) {
  let s = String(raw || "")
    .replace(/(?:vn)?đ\s*\/\s*(?:kg|kí|ký)|đồng\s*\/\s*(?:kg|kí|ký)/gi, "")
    .replace(/[–—~]/g, "-");
  const nums = (s.match(/\d+(?:\.\d{3})*/g) || []).map((x) => x.trim());
  if (!nums.length) return s.trim();
  const lastHasK = nums[nums.length - 1].includes(".") && nums[nums.length - 1].split(".").pop().length === 3;
  const parsed = nums
    .map((tok) => {
      const c = tok.replace(/\./g, "");
      if (!/^\d+$/.test(c)) return null;
      let v = parseInt(c, 10);
      if (v < 100 && lastHasK) v *= 1000;
      return v;
    })
    .filter((v) => v !== null);
  if (!parsed.length) return s.trim();
  const lo = Math.min(...parsed);
  const hi = Math.max(...parsed);
  return lo === hi ? numToVi(lo) : `từ ${numToVi(lo)} đến ${numToVi(hi)}`;
}

/**
 * Chuẩn hóa văn bản sang văn nói tự nhiên (VD: "1000 đ/ kí" -> "một nghìn đồng một kí").
 */
export function normalizeForSpeech(text) {
  let s = String(text ?? "");

  // Shorthand or full ranges like "10-11-12.000 đ/kg" or "7.000 – 7.150 đ/kg"
  s = s.replace(
    /(?<![\d.])(\d{1,3}(?:\.\d{3})*(?:\s*[-–—~]\s*\d{1,3}(?:\.\d{3})*)+)\s*(?:vn)?đ(?:ồng)?\s*\/\s*(?:kg|kí|ký)/gi,
    (_, range) => `${priceRangeSpoken(range)} đồng một kí`
  );
  // 2-3k/kg and 2-3k
  s = s.replace(
    /(\d+)\s*[-–—~]\s*(\d+)\s*k\s*\/\s*(?:kg|kí|ký)/gi,
    (_, a, b) => `từ ${numToVi(a)} đến ${numToVi(b)} nghìn đồng một kí`
  );
  s = s.replace(
    /(\d+)\s*[-–—~]\s*(\d+)\s*k\b/gi,
    (_, a, b) => `từ ${numToVi(a)} đến ${numToVi(b)} nghìn`
  );
  // Inline price + unit: 1000 đ/ kí, 1.000đ/kg, 20.000 đồng/kg
  s = s.replace(
    /(\d+(?:\.\d{3})*)\s*(?:vn)?đ(?:ồng)?\s*\/\s*(?:kg|kí|ký)/gi,
    (_, num) => `${intToViSafe(num)} đồng một kí`
  );
  s = s.replace(
    /(\d+(?:\.\d{3})*)\s*(?:vn)?đ(?:ồng)?\s*\/\s*lượng/gi,
    (_, num) => `${intToViSafe(num)} đồng một lượng`
  );
  s = s.replace(
    /(\d+(?:\.\d{3})*)\s*đồng\b/gi,
    (_, num) => `${intToViSafe(num)} đồng`
  );

  const rules = [
    [/\bTP\.\s*HCM\b/gi, "thành phố Hồ Chí Minh"],
    [/\bĐBSCL\b/gi, "đồng bằng sông Cửu Long"],
    [/\bNN\s*&\s*MT\b/gi, "nông nghiệp và môi trường"],
    [/\bSJC\b/gi, "ét gi xi"],
    [/\bPNJ\b/gi, "pi en gi"],
    [/\bDOJI\b/gi, "đô gi"],
    [/\bVFA\b/gi, "hiệp hội lương thực Việt Nam"],
    [/\bXAU\s*\/\s*USD\b/gi, "vàng thế giới"],
    [/\bUSD\s*\/\s*tấn\b/gi, "đô la Mỹ một tấn"],
    [/\bUSD\s*\/\s*oz\b/gi, "đô la Mỹ một ao"],
    [/\bUSD\b/gi, "đô la Mỹ"],
    [/\bOM\s*5451\b/gi, "ô em năm bốn năm một"],
    [/\bOM\s*18\b/gi, "ô em mười tám"],
    [/\bOM\s*380\b/gi, "ô em ba tám mươi"],
    [/\bIR\s*50404\b/gi, "i rờ năm không bốn không bốn"],
    [/\bIR\s*5451\b/gi, "i rờ năm bốn năm một"],
    [/\bIR\s*504\b/gi, "i rờ năm linh bốn"],
    [/\bST\s*25\b/gi, "ét tê hai lăm"],
    [/\bST\s*24\b/gi, "ét tê hai tư"],
    [/\bDS\s*1\b/gi, "đề ét một"],
    [/\b24K\b/gi, "hai mươi bốn ca"],
    [/\b18K\b/gi, "mười tám ca"],
    [/\b14K\b/gi, "mười bốn ca"],
    [/\b10K\b/gi, "mười ca"],
    [/999\.9|9999/g, "bốn số chín"],
    [/(?:vn)?đ(?:ồng)?\s*\/\s*(?:kg|kí|ký)/gi, " đồng một kí "],
    [/(?:vn)?đ(?:ồng)?\s*\/\s*lượng/gi, " đồng một lượng "],
    [/\bkg\b/gi, "kí"],
    [/\bký\b/gi, "kí"],
    [/\bngàn\b/gi, "nghìn"],
    [/\bBQ\b/gi, "bình quân"],
    [/\bXK\b/gi, "xuất khẩu"],
    [/\bĐVT\b/gi, "đơn vị tính"],
    [/\bQL\s*(\d+)/gi, "quốc lộ $1"],
    [/\bKP\s*(\d+)/gi, "khu phố $1"],
    [/%/g, " phần trăm "],
    [/(\d{1,2})\s*:\s*(\d{2})/g, "$1 giờ $2"],
    [/(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/g, "ngày $1 tháng $2 năm $3"],
    [/(\d{1,2})\s*\/\s*(\d{1,2})/g, "ngày $1 tháng $2"],
    [/\s*[-–—~]\s*/g, " đến "],
    [/\s*\/\s*/g, " "],
    [/[▲▼➖•·|()\[\]{}"'`<>]/g, " "],
    [/\s*&\s*/g, " và "],
    [/\s*:\s*/g, ", "],
    [/\s*;\s*/g, ", "]
  ];
  for (const [re, rep] of rules) s = s.replace(re, rep);

  s = s.replace(/\b\d{1,3}(?:\.\d{3})+\b/g, (m) => intToViSafe(m));
  s = s.replace(/\s+([,.])/g, "$1");
  s = s.replace(/([,.]){2,}/g, "$1");
  return s.replace(/\s+/g, " ").trim();
}

function getAudio() {
  if (!audioEl) {
    audioEl = new Audio();
    audioEl.preload = "none";
    audioEl.addEventListener("timeupdate", () => {
      state.currentTime = audioEl.currentTime || 0;
      state.duration = Number.isFinite(audioEl.duration) ? audioEl.duration : 0;
      emit();
    });
    audioEl.addEventListener("loadedmetadata", () => {
      state.duration = Number.isFinite(audioEl.duration) ? audioEl.duration : 0;
      emit();
    });
    audioEl.addEventListener("ended", () => {
      state.playing = false;
      state.mode = "idle";
      state.label = "idle";
      state.currentTime = 0;
      emit();
    });
  }
  return audioEl;
}

export function setPlaybackRate(rate) {
  state.rate = rate;
  if (audioEl) audioEl.playbackRate = rate;
  emit();
}

export function stopAllAudio() {
  if (audioEl) {
    audioEl.pause();
    try { audioEl.currentTime = 0; } catch {}
  }
  if ("speechSynthesis" in window) {
    try { window.speechSynthesis.cancel(); } catch {}
  }
  state = { ...state, playing: false, mode: "idle", label: "idle", currentTime: 0, error: "" };
  emit();
}

function pickVietnameseVoice() {
  if (!("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  return (
    voices.find((v) => /vi[-_]?VN/i.test(v.lang) && /female|nữ|hoaimy|linh|lan/i.test(v.name)) ||
    voices.find((v) => /vi[-_]?VN/i.test(v.lang)) ||
    voices.find((v) => /^vi/i.test(v.lang)) ||
    null
  );
}

export function speakText(text, rate = state.rate, tag = "speech") {
  stopAllAudio();
  const clean = normalizeForSpeech(text);
  if (!clean || !("speechSynthesis" in window)) {
    state.error = "Trình duyệt không hỗ trợ đọc giọng nói.";
    emit();
    return false;
  }
  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = "vi-VN";
  utter.rate = Math.max(0.9, Math.min(1.8, Number(rate) || 1.2));
  const v = pickVietnameseVoice();
  if (v) utter.voice = v;

  utter.onstart = () => {
    state.playing = true; state.mode = "speech"; state.label = tag; state.error = "";
    emit();
  };
  utter.onend = () => {
    state.playing = false; state.mode = "idle"; state.label = "idle";
    emit();
  };
  utter.onerror = () => {
    state.playing = false; state.mode = "idle"; state.label = "idle";
    state.error = "Không phát được giọng đọc trên máy.";
    emit();
  };

  state.playing = true; state.mode = "speech"; state.label = tag; state.rate = rate;
  emit();
  window.speechSynthesis.speak(utter);
  return true;
}

export function resolveMarketAudioUrl(market, key) {
  const rel = market?.audio_urls?.[key];
  if (rel && /^https?:\/\//i.test(rel)) return rel;
  if (rel) {
    const base = APP_CONFIG.marketAudioBaseUrl || "https://dar48305-design.github.io/GiaThiTruong/audio/";
    const file = rel.replace(/^\.\/audio\//, "").replace(/^\.\//, "");
    return `${base}${file}`;
  }
  return "";
}

export async function toggleAudioClip({ url = "", fallbackText = "", rate = state.rate, label = "bulletin", versionStamp = "" } = {}) {
  const el = getAudio();

  if (state.playing && state.mode === "audio" && state.label === label) {
    el.pause();
    state.playing = false;
    emit();
    return;
  }
  if (!state.playing && state.mode === "audio" && state.label === label && el.src && el.currentTime > 0 && el.currentTime < (el.duration || 1)) {
    el.playbackRate = rate;
    try {
      await el.play();
      state.playing = true;
      emit();
      return;
    } catch {}
  }
  if (state.playing && state.mode === "speech" && state.label === label) {
    stopAllAudio();
    return;
  }

  stopAllAudio();

  if (!url) {
    if (fallbackText) {
      speakText(fallbackText, rate, label);
    }
    return;
  }

  const bust = versionStamp ? encodeURIComponent(versionStamp) : String(Math.floor(Date.now() / 60000));
  el.src = `${url}${url.includes("?") ? "&" : "?"}t=${bust}`;
  el.playbackRate = rate;
  state.rate = rate; state.mode = "audio"; state.label = label; state.error = "";
  emit();

  try {
    await el.play();
    state.playing = true;
    emit();
  } catch {
    if (fallbackText) {
      state.error = "Không tải được audio đồng bộ, đang đọc bằng giọng máy.";
      speakText(fallbackText, rate, label);
    } else {
      state.playing = false; state.mode = "idle"; state.label = "idle";
      state.error = "Chưa tải được bản tin âm thanh.";
      emit();
    }
  }
}

export function toggleBulletinAudio({ fallbackText = "", rate = state.rate, versionStamp = "" } = {}) {
  return toggleAudioClip({
    url: APP_CONFIG.marketAudioUrl,
    fallbackText,
    rate,
    label: "bulletin",
    versionStamp
  });
}

export function formatSec(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
