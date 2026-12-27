// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M31 近景民房接進城的開關（純函式）。human_reviewed: false
// 主網址（同 M25 的完整美術入口）預設開；near=0 完整退回只有 m25 級的城（行業、增建、碰撞也一起關）。qa=8／10 不啟用。
// 註：near=數字 原本是 M13.5 的近景 GLB 名額（lod=0 時才有作用），0 以外的值仍照舊解讀，不影響本開關。
import { lod25 } from './m25-flag.js';
export function near31(q) { return q.get('near') !== '0' && lod25(q) && (!q.has('qa') || ['21', '22', '24'].includes(q.get('qa'))); }
// 漸變帶（公尺）：[完全近景, 完全 m25 級]。nband=40,60 可改；nband=0 只留 m25 級加增建、不載入近景級
export const BAND31 = { high: [40, 60], mid: [22, 34], low: null };
export function band31(q, coarse = false) {
  const s = q.get('nband'); if (s !== null) { const [a, b] = s.split(',').map(Number); if (s === '0') return null; if (Number.isFinite(a) && Number.isFinite(b) && a >= 4 && b > a + 1 && b <= 120) return [a, b]; }
  if (coarse) return null; const k = q.get('q17') || 'high'; return k in BAND31 ? BAND31[k] : BAND31.high;
}
