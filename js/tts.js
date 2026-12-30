import { APP_CONFIG } from "./config.js";

let audioEl = null;
let listeners = new Set();
let state = {
  playing: false,
  mode: "idle", // "idle" | "audio" | "speech"
  label: "idle",
  currentTime: 0,
  duration: 0,
  rate: 1.0,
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

/**
 * Chuẩn hóa văn bản sang văn nói tự nhiên (không viết tắt, không kí tự /, -, %, ...).
 * Ví dụ: "PNJ" -> "pi en gi", "SJC" -> "ét gi xi", "đ/kg" -> "đồng một ký".
 */
export function normalizeForSpeech(text) {
  let s = String(text ?? "");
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
    [/\bđ\s*\/\s*kg\b|\bđồng\s*\/\s*kg\b/gi, "đồng một ký"],
    [/\bđ\s*\/\s*lượng\b|\bđồng\s*\/\s*lượng\b/gi, "đồng một lượng"],
    [/\bkg\b/gi, "ký"],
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
  // Strip thousand-separator dots so TTS reads natural numbers
  s = s.replace(/(\d)\.(\d{3})(?!\d)/g, "$1$2");
  s = s.replace(/(\d)\.(\d{3})(?!\d)/g, "$1$2");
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
  state = { ...state, playing: false, mode: "idle", currentTime: 0, error: "" };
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
  utter.rate = Math.max(0.75, Math.min(1.4, Number(rate) || 1.0));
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

export async function toggleBulletinAudio({ fallbackText = "", rate = state.rate, versionStamp = "" } = {}) {
  const el = getAudio();

  if (state.playing && state.mode === "audio" && state.label === "bulletin") {
    el.pause();
    state.playing = false;
    emit();
    return;
  }
  if (!state.playing && state.mode === "audio" && state.label === "bulletin" && el.src && el.currentTime > 0 && el.currentTime < (el.duration || 1)) {
    el.playbackRate = rate;
    try {
      await el.play();
      state.playing = true;
      emit();
      return;
    } catch {}
  }
  if (state.playing && state.mode === "speech" && state.label === "bulletin") {
    stopAllAudio();
    return;
  }

  stopAllAudio();
  const bust = versionStamp ? encodeURIComponent(versionStamp) : String(Math.floor(Date.now() / 60000));
  el.src = `${APP_CONFIG.marketAudioUrl}?t=${bust}`;
  el.playbackRate = rate;
  state.rate = rate; state.mode = "audio"; state.label = "bulletin"; state.error = "";
  emit();

  try {
    await el.play();
    state.playing = true;
    emit();
  } catch {
    if (fallbackText) {
      state.error = "Chưa có file bản tin MP3, đang đọc bằng giọng trên máy.";
      speakText(fallbackText, rate, "bulletin");
    } else {
      state.playing = false; state.mode = "idle"; state.label = "idle";
      state.error = "Chưa tải được bản tin âm thanh.";
      emit();
    }
  }
}

export function formatSec(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}
