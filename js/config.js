/**
 * Cấu hình trung tâm của ứng dụng Tùm Lum v2.2.
 * - KHÔNG sử dụng thông báo đẩy (PWA / ntfy).
 * - Tập trung vào đọc & nghe tin tức nhanh, chữ to, giọng đọc thống nhất.
 */
export const SPEECH_SPEEDS = [
  { val: 1.0, label: "Chậm" },
  { val: 1.2, label: "Vừa" },
  { val: 1.4, label: "Nhanh" }
];

export const APP_CONFIG = {
  name: "Tùm Lum",
  tagline: "Tin tức & tiện ích gia đình",
  version: "2.2.0",
  versionUrl: "./version.json",

  marketRepoUrl: "https://github.com/dar48305-design/GiaThiTruong",
  marketDataUrl: "https://dar48305-design.github.io/GiaThiTruong/data.json",
  marketAudioUrl: "https://dar48305-design.github.io/GiaThiTruong/audio/bulletin.mp3",
  marketAudioBaseUrl: "https://dar48305-design.github.io/GiaThiTruong/audio/",

  modules: [
    {
      id: "cup-dien",
      title: "Lịch cúp điện",
      shortTitle: "Cúp điện",
      description: "Xem lịch cúp điện theo phường/xã và bấm nghe đọc to.",
      route: "/cup-dien",
      repoUrl: "https://github.com/dar48305-design/Lichcupdientanan",
      dataUrl: "https://dar48305-design.github.io/Lichcupdientanan/data.json",
      updateSchedule: "Tự cập nhật mỗi 30 phút",
      enabled: true,
      showInNav: true,
      icon: "bolt",
      tone: "teal"
    },
    {
      id: "gia-vang",
      title: "Giá vàng",
      shortTitle: "Giá vàng",
      description: "SJC, Nhẫn trơn, PNJ, Mi Hồng và thế giới.",
      route: "/gia-vang",
      repoUrl: "https://github.com/dar48305-design/GiaThiTruong",
      categoryKey: "gold",
      updateSchedule: "Cập nhật 4 lần/ngày",
      enabled: true,
      showInNav: true,
      icon: "gold",
      tone: "amber"
    },
    {
      id: "gia-thanh-long",
      title: "Giá thanh long",
      shortTitle: "Thanh long",
      description: "Ruột trắng, ruột đỏ theo loại hàng và vùng trồng.",
      route: "/gia-thanh-long",
      repoUrl: "https://github.com/dar48305-design/GiaThiTruong",
      categoryKey: "dragon_fruit",
      updateSchedule: "Cập nhật 4 lần/ngày",
      enabled: true,
      showInNav: true,
      icon: "dragon",
      tone: "rose"
    },
    {
      id: "gia-gao",
      title: "Giá gạo",
      shortTitle: "Giá gạo",
      description: "Lúa tươi tại ruộng, gạo nguyên liệu & xuất khẩu VFA.",
      route: "/gia-gao",
      repoUrl: "https://github.com/dar48305-design/GiaThiTruong",
      categoryKey: "rice",
      updateSchedule: "Cập nhật 4 lần/ngày",
      enabled: true,
      showInNav: false,
      icon: "rice",
      tone: "green"
    }
  ]
};

export const ICONS = {
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4.5v-6h3v6H18a1 1 0 0 0 1-1V9.5"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>`,
  gold: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="6 14 2 20 11 20 9 14"/><polygon points="15 14 13 20 22 20 18 14"/><polygon points="9 5 7 11 17 11 15 5"/></svg>`,
  dragon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c1.5 2.5 5 4.5 5 9.5A5 5 0 1 1 7 12.5C7 7.5 10.5 5.5 12 3z"/><path d="M12 12v.01M9.5 14.5v.01M14.5 14.5v.01M12 16.5v.01"/></svg>`,
  rice: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21V8"/><path d="M12 8c-3 0-5-2-5-5 3 0 5 2 5 5z"/><path d="M12 8c3 0 5-2 5-5-3 0-5 2-5 5z"/><path d="M12 13c-3 0-5-1.5-5-4 3 0 5 1.5 5 4z"/><path d="M12 13c3 0 5-1.5 5-4-3 0-5 1.5-5 4z"/><path d="M12 18c-3 0-4.5-1.5-4.5-3.5 3 0 4.5 1.5 4.5 3.5z"/><path d="M12 18c3 0 4.5-1.5 4.5-3.5-3 0-4.5 1.5-4.5 3.5z"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  refresh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>`,
  chevronRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>`,
  download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5-13-7.5z"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4.5" height="16" rx="1.2"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.2"/></svg>`,
  volume: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9.5 9.5 0 0 1 0 14"/></svg>`,
  stop: `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>`,
  external: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`
};
