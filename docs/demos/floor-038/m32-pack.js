// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M32：把 M28 的九個材質桶壓成一份頂點（一個材質、一次 draw call）。純函式，背景工作與主執行緒共用。human_reviewed: false
// 每點 32 位元組：位置（世界）、法線、uv（公尺）、aC＝(√色, 種類)、aX＝(離基座高, 粗糙, 金屬, 棟號＋近景旗標)。種類依 BUCKETS 的順序，9 以上見 KIND。
import { BUCKETS } from './m28-kit.js';
const TILE = { ashlar: 1, rubble: 2.6, plaster: 2.4, roof: 1.6, wood: 1.3, paint: 1, glass: 1, leaf: 1, pave: 2.6 }; // 同 m28-kit：還原成公尺
export const KIND = Object.fromEntries(BUCKETS.map((b, i) => [b, i]));
const by = (v) => Math.max(0, Math.min(255, Math.round(v)));
// S：{ org, ry, hid }；extra：另加的平面 [[四點（建築座標）, 桶名, 色]]；thin＝另回傳一份扣掉細件的索引（260 m 外用）
export function pack32(K, { org, ry, hid, near = false, extra = [], thin = false }) {
  const c = Math.cos(ry), s = Math.sin(ry); for (const [q, b, col] of extra) K.quad(b, q, col);
  let nv = 0, ni = 0; const quad = (p, i) => i + 18 <= p.length && p[i] === p[i + 9] && p[i + 1] === p[i + 10] && p[i + 2] === p[i + 11] && p[i + 6] === p[i + 12] && p[i + 7] === p[i + 13] && p[i + 8] === p[i + 14]; // kit 把四邊形拆成 0-1-2、0-2-3；合回四個頂點
  for (const b of BUCKETS) { const { p } = K.B[b]; for (let i = 0; i < p.length;) { if (quad(p, i)) { nv += 4; ni += 6; i += 18; } else { nv += 3; ni += 3; i += 9; } } }
  const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), U = new Float32Array(nv * 2), C = new Uint8Array(nv * 4), X = new Uint8Array(nv * 4), I = new Uint32Array(ni), J = []; let v = 0, w = 0; const id = hid + (near ? 128 : 0), box = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
  for (const b of BUCKETS) { const B = K.B[b], { p, n, u, c: col, x } = B, tl = TILE[b], k = KIND[b]; const put = (q) => { const a = q * 3, px = p[a], py = p[a + 1], pz = p[a + 2], nx = n[a], nz = n[a + 2], o = v * 3, wx = org[0] + c * px + s * pz, wy = org[1] + py, wz = org[2] - s * px + c * pz; P[o] = wx; P[o + 1] = wy; P[o + 2] = wz; if (wx < box[0]) box[0] = wx; if (wx > box[1]) box[1] = wx; if (wy < box[2]) box[2] = wy; if (wy > box[3]) box[3] = wy; if (wz < box[4]) box[4] = wz; if (wz > box[5]) box[5] = wz;
      N[v * 4] = Math.round(127 * (c * nx + s * nz)); N[v * 4 + 1] = Math.round(127 * n[a + 1]); N[v * 4 + 2] = Math.round(127 * (-s * nx + c * nz)); U[v * 2] = u[q * 2] * tl; U[v * 2 + 1] = u[q * 2 + 1] * tl; for (let e = 0; e < 3; e++) C[v * 4 + e] = by(255 * Math.sqrt(Math.max(0, Math.min(1, col[a + e])))); C[v * 4 + 3] = k; X[v * 4] = by((py + 1) * 51); X[v * 4 + 1] = by(x[a + 1] * 255); X[v * 4 + 2] = by(x[a + 2] * 255); X[v * 4 + 3] = id; return v++; };
    const L = (a, d) => Math.hypot(p[a * 3] - p[d * 3], p[a * 3 + 1] - p[d * 3 + 1], p[a * 3 + 2] - p[d * 3 + 2]);
    for (let i = 0; i < p.length;) { const q = i / 3; if (quad(p, i)) { const a = put(q), d = put(q + 1), e = put(q + 2), f = put(q + 5); I.set([a, d, e, a, e, f], w); w += 6; if (thin && b !== 'leaf') { const l0 = Math.max(L(q, q + 1), L(q + 2, q + 5)), l1 = Math.max(L(q + 1, q + 2), L(q + 5, q)); if (Math.min(l0, l1) > 0.17) J.push(a, d, e, a, e, f); } i += 18; } // 薄於 17 公分的面，260 m 外不到一個像素
      else { const a = put(q), d = put(q + 1), e = put(q + 2); I.set([a, d, e], w); w += 3; if (thin && L(q, q + 1) + L(q + 1, q + 2) + L(q + 2, q) > 0.5) J.push(a, d, e); i += 9; } } }
  return { P, N, U, C, X, I, J: thin ? Uint32Array.from(J) : null, box, tris: ni / 3 };
}
export const buffers32 = (d) => [d.P, d.N, d.U, d.C, d.X, d.I].map((a) => a.buffer);
