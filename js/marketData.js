import { APP_CONFIG } from "./config.js";
import { readJSON, writeJSON } from "./store.js";

const CACHE_KEY = "tumlum.market.cache.v1";

export function getCachedMarketData() {
  return readJSON(CACHE_KEY, null);
}

export async function loadMarketData(force = false) {
  const cached = getCachedMarketData();
  if (!force && cached && cached._fetchedAt && Date.now() - cached._fetchedAt < 5 * 60 * 1000) {
    return { data: cached, fromCache: true };
  }
  try {
    const url = `${APP_CONFIG.marketDataUrl}?t=${Date.now()}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    data._fetchedAt = Date.now();
    writeJSON(CACHE_KEY, data);
    return { data, fromCache: false };
  } catch (err) {
    if (cached) {
      return { data: cached, fromCache: true, offline: true };
    }
    throw err;
  }
}

export function summarizeGold(data) {
  const items = data?.categories?.gold?.items || [];
  const sjc = items.find((i) => i.source_id === "mihong" && /SJC/i.test(i.name))
    || items.find((i) => /SJC/i.test(i.name) && i.unit === "đ/lượng");
  if (sjc?.sell) {
    return `SJC bán ${(sjc.sell / 1_000_000).toFixed(1).replace(".", ",")} tr/lượng`;
  }
  return items.length ? `${items.length} mức giá hôm nay` : "Đang cập nhật";
}

export function summarizeDragon(data) {
  const items = data?.categories?.dragon_fruit?.items || [];
  const w = items.find((i) => i.source_id === "vnfood_dragon" && /Ruột trắng/i.test(i.name) && /Miền Tây/i.test(i.name) && /Đẹp/i.test(i.name))
    || items.find((i) => i.channel === "vuon")
    || items[0];
  if (w?.price_text) {
    return `Trắng đẹp (vựa): ${w.price_text} đ/kg`;
  }
  return items.length ? `${items.length} mức giá thu mua` : "Đang cập nhật";
}

export function summarizeRice(data) {
  const items = data?.categories?.rice?.items || [];
  const paddy = items.find((i) => i.source_id === "vietnga_rice" && i.group === "Lúa tươi tại ruộng")
    || items.find((i) => i.group === "Lúa tươi tại ruộng");
  if (paddy?.price_text) {
    return `${paddy.name.replace(/^Lúa tươi\s*/i, "Lúa ").replace(/\s*\(tại ruộng\)/i, "")}: ${paddy.price_text} đ/kg`;
  }
  return items.length ? `${items.length} mức giá tại ruộng` : "Đang cập nhật";
}
