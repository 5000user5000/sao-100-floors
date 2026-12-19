// 第 028 層・畫質設定【本計畫原創】
// 網址 ?q=low|high（會記住）＞ localStorage f028-quality ＞ 預設 high（標準）。
// 低畫質在載入時決定：解析度、陰影、後製、草量、視距、粒子（換畫質要重新載入，和換語言一樣）。
const KEY = 'f028-quality';
export const QUALITIES = ['high', 'low'];
export const QUALITY = (() => {
  try {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('q') : null;
    if (QUALITIES.includes(q)) { localStorage.setItem(KEY, q); return q; }
    return localStorage.getItem(KEY) === 'low' ? 'low' : 'high';
  } catch { return 'high'; }   // 沒有 location／localStorage（node 測試、無痕）
})();
export const LOW = QUALITY === 'low';
/** 低畫質時各項的倍率／上限（標準畫質全是 1／原值）。 */
export const Q = LOW
  ? { pixelRatio: 0.75, shadowMap: 1024, shadowRange: 32, post: false, grass: 0.35, far: 420, fog: 1.45, rain: 2, rays: false, ferns: 0.5, tufts: 0.5 }
  : { pixelRatio: 1.5, shadowMap: 2048, shadowRange: 45, post: true, grass: 1, far: 900, fog: 1, rain: 3, rays: true, ferns: 1, tufts: 1 };

/** 換畫質：記住並重新載入。 */
export function setQuality(q) {
  if (!QUALITIES.includes(q)) return;
  try { localStorage.setItem(KEY, q); } catch { /* 無痕 */ }
  const u = new URL(location.href);
  u.searchParams.set('q', q);
  location.replace(u.href);
}
