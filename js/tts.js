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
  if (audioEl) {
    audioEl.playbackRate = rate;
  }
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
  state = {
    ...state,
    playing: false,
    mode: "idle",
    currentTime: 0,
    error: ""
  };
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
  if (!text || !("speechSynthesis" in window)) {
    state.error = "Trình duyệt không hỗ trợ đọc giọng nói.";
    emit();
    return false;
  }
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = "vi-VN";
  utter.rate = Math.max(0.75, Math.min(1.4, Number(rate) || 1.0));
  const v = pickVietnameseVoice();
  if (v) utter.voice = v;

  utter.onstart = () => {
    state.playing = true;
    state.mode = "speech";
    state.label = tag;
    state.error = "";
    emit();
  };
  utter.onend = () => {
    state.playing = false;
    state.mode = "idle";
    state.label = "idle";
    emit();
  };
  utter.onerror = () => {
    state.playing = false;
    state.mode = "idle";
    state.label = "idle";
    state.error = "Không phát được giọng đọc trên máy.";
    emit();
  };

  state.playing = true;
  state.mode = "speech";
  state.label = tag;
  state.rate = rate;
  emit();
  window.speechSynthesis.speak(utter);
  return true;
}

export async function toggleBulletinAudio({ fallbackText = "", rate = state.rate, versionStamp = "" } = {}) {
  const el = getAudio();

  // If currently playing bulletin audio, pause it
  if (state.playing && state.mode === "audio" && state.label === "bulletin") {
    el.pause();
    state.playing = false;
    emit();
    return;
  }
  // If paused midway in bulletin audio, resume
  if (!state.playing && state.mode === "audio" && state.label === "bulletin" && el.src && el.currentTime > 0 && el.currentTime < (el.duration || 1)) {
    el.playbackRate = rate;
    try {
      await el.play();
      state.playing = true;
      emit();
      return;
    } catch {
      // fall through to reload / fallback
    }
  }
  // If speech bulletin currently playing, stop it
  if (state.playing && state.mode === "speech" && state.label === "bulletin") {
    stopAllAudio();
    return;
  }

  stopAllAudio();
  const bust = versionStamp ? encodeURIComponent(versionStamp) : String(Math.floor(Date.now() / 60000));
  el.src = `${APP_CONFIG.marketAudioUrl}?t=${bust}`;
  el.playbackRate = rate;
  state.rate = rate;
  state.mode = "audio";
  state.label = "bulletin";
  state.error = "";
  emit();

  try {
    await el.play();
    state.playing = true;
    emit();
  } catch {
    // Fallback cleanly to speechSynthesis if MP3 unavailable or blocked
    if (fallbackText) {
      state.error = "Chưa có file bản tin MP3, đang đọc bằng giọng trên máy.";
      speakText(fallbackText, rate, "bulletin");
    } else {
      state.playing = false;
      state.mode = "idle";
      state.label = "idle";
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
