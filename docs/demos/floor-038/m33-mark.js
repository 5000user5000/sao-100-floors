// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M33 石種標記：城牆、擋土牆、水池等石材面在建幾何時決定用哪一種石紋（純計算，Node 可驗）。human_reviewed: false
// 結果塞進頂點屬性 aW 的第四欄：64＋8×(石種＋1)＋原值（0–0.95）。石種：0＝01 整齊方石、1＝04 亂石砌、2＝07、3＝08、4＝02 粗鑿方石、5＝整塊條石（壓頂、踏步、立柱）
// 使用端是 m24-geo.js 與 m23-wall.js 的 face()：只有 PLAN.k33 存在（pave 開啟）時才呼叫，否則輸出與原本逐字相同。
export const MK = { ashlar: 0, rubble: 1, white: 2, honey: 3, city: 4, slab: 5 };
const enc = (k, w) => 64 + 8 * (k + 1) + Math.max(0, Math.min(0.95, w));

// L＝面的局部座標 [a, h, b]；flat＝這個面大致水平；kind＝這一類石件的石種；arc＝繞圓的石件目前走到的弧長（沒有就是 null）
// 回傳 { k, uv }：uv（公尺）為 null 時沿用原本的算法
export function mark33(L, flat, kind, arc = null) {
  const n = L.length, sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]], len = (v) => Math.hypot(v[0], v[1], v[2]); let mx = 0, e = null, ar = 0;
  for (let i = 0; i < n; i++) { const d = sub(L[(i + 1) % n], L[i]), l = len(d); if (l > mx) { mx = l; e = d; } if (i > 1) { const u = sub(L[i - 1], L[0]), v = sub(L[i], L[0]); ar += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } }
  const th = ar / Math.max(mx, 1e-6), ax = [0, 1, 2].reduce((b, i) => (Math.abs(e[i]) > Math.abs(e[b]) ? i : b), 0);
  if (arc !== null && flat && n === 3) return { k: MK.slab, uv: L.map(() => [0.575, 0]) }; // 圓形石件的頂面（扇形三角）：整塊，不畫縫
  if (arc !== null) { const d = sub(L[1], L[0]), l = Math.hypot(d[0], d[2]) || 1, u = (q) => arc + ((q[0] - L[0][0]) * d[0] + (q[2] - L[0][2]) * d[2]) / l; return { k: flat || th < 0.3 ? MK.slab : kind, uv: L.map((q) => [u(q), q[1]]) }; } // 圓形石件：沿弧長貼，轉角不跳
  if (flat ? th < 0.8 : ax === 1 && kind === MK.city ? th < 0.2 : th < 0.32 || (ax === 1 && th < 0.6)) { /* 城牆扶壁的窄側面仍砌石，不當成立柱 */ const o = flat ? 2 - ax : ax === 1 ? 0 : 1; return { k: MK.slab, uv: L.map((q) => [q[ax] + (ax === 2 ? 0.37 : 0), q[flat && ax === 1 ? 0 : o]]) }; } // 窄條：橫縫垂直於長邊；用絕對座標，頂面與側面的縫會對齊
  return { k: flat ? MK.ashlar : kind, uv: null };
}
export const w33 = enc;
