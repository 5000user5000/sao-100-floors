// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M28：徽記、旗幟、吊牌。human_reviewed: false
// 徽記＝盾形（shape）＋圖樣（charge）＋底色 c1＋圖色 c2。圖樣是原創簡單幾何多邊形（座標 −1…1），不含文字，也不取自任何現實或作品標誌。
import { C, mul } from './m28-kit.js';
const rc = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], disc = (x, y, r, n = 18, ry = r) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * ry]; });
const arc = (x, y, r0, r1, a0, a1, n = 12) => [...Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [x + Math.cos(a) * r1, y + Math.sin(a) * r1]; }), ...Array.from({ length: n + 1 }, (_, i) => { const a = a1 - ((a1 - a0) * i) / n; return [x + Math.cos(a) * r0, y + Math.sin(a) * r0]; })];
const rot = (P, a, x = 0, y = 0) => P.map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]), star = (n, r0, r1, a0 = Math.PI / 2, x = 0, y = 0) => Array.from({ length: n * 2 }, (_, i) => { const a = a0 + (i / n) * Math.PI, r = i % 2 ? r0 : r1; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }), mir = (P) => P.map(([x, y]) => [-x, y]);
const wing = [[0.08, 0.1], [0.95, 0.75], [0.82, 0.4], [0.7, 0.32], [0.72, 0.08], [0.5, 0.02], [0.5, -0.2], [0.3, -0.22], [0.12, -0.42]];
export const CHARGES = {
  compass: { name: '羅盤星（冒險者）', p: [star(4, 0.2, 0.98), star(4, 0.14, 0.6, Math.PI / 4)] },
  bastion: { name: '稜堡塔（重武公會）', p: [[[-0.62, -0.85], [0.62, -0.85], [0.5, 0.2], [0.72, 0.36], [0.72, 0.85], [0.42, 0.85], [0.42, 0.6], [0.15, 0.6], [0.15, 0.85], [-0.15, 0.85], [-0.15, 0.6], [-0.42, 0.6], [-0.42, 0.85], [-0.72, 0.85], [-0.72, 0.36], [-0.5, 0.2]]], cut: [[[-0.2, -0.85], [0.2, -0.85], [0.2, -0.35], [0, -0.12], [-0.2, -0.35]]] },
  eyekey: { name: '眼與鑰（情報公會）', p: [[...Array.from({ length: 13 }, (_, i) => [-0.95 + (1.9 * i) / 12, 0.32 - 0.5 * Math.sin((i / 12) * Math.PI)]), ...Array.from({ length: 11 }, (_, i) => [0.95 - (1.9 * (i + 1)) / 12, 0.32 + 0.5 * Math.sin(((i + 1) / 12) * Math.PI)])], rc(-0.09, -0.98, 0.09, -0.16), rc(0.09, -0.92, 0.4, -0.76), rc(0.09, -0.64, 0.3, -0.5)], cut: [disc(0, 0.32, 0.3)], dot: [disc(0, 0.32, 0.15)] },
  scales: { name: '天平（商人）', p: [rc(-0.06, -0.8, 0.06, 0.85), rc(-0.42, -0.94, 0.42, -0.8), rc(-0.85, 0.56, 0.85, 0.68), ...[-0.72, 0.72].flatMap((x) => [arc(x, -0.05, 0, 0.32, Math.PI, Math.PI * 2, 10), rc(x - 0.03, -0.05, x + 0.03, 0.56)]), disc(0, 0.85, 0.13)] },
  mug: { name: '啤酒杯（酒館）', p: [[[-0.62, -0.85], [0.3, -0.85], [0.38, 0.42], [-0.7, 0.42]], arc(0.36, -0.18, 0.28, 0.46, -1.45, 1.45), disc(-0.5, 0.52, 0.26), disc(-0.14, 0.62, 0.3), disc(0.22, 0.52, 0.26)] },
  bed: { name: '床（旅館）', p: [rc(-0.95, -0.7, -0.8, 0.7), rc(0.8, -0.7, 0.95, 0.25), rc(-0.8, -0.4, 0.8, -0.12), [[-0.78, -0.08], [0.78, -0.08], [0.78, 0.12], [-0.2, 0.2], [-0.78, 0.12]], [[-0.74, 0.2], [-0.3, 0.26], [-0.32, 0.48], [-0.72, 0.42]]] },
  horseshoe: { name: '蹄鐵（驛站）', p: [[...Array.from({ length: 15 }, (_, i) => { const a = -0.95 + ((Math.PI + 1.9) * i) / 14; return [Math.cos(a) * 0.82, 0.12 + Math.sin(a) * 0.82]; }), ...Array.from({ length: 15 }, (_, i) => { const a = Math.PI + 0.95 - ((Math.PI + 1.9) * i) / 14; return [Math.cos(a) * 0.48, 0.12 + Math.sin(a) * 0.5]; })]], cut: [-0.45, 0.15, 0.75, 1.35, 1.8, 2.4, 3.0, 3.6].map((a) => disc(Math.cos(a) * 0.65, 0.12 + Math.sin(a) * 0.66, 0.065, 8)) },
  craft: { name: '鎚與矩尺（工匠）', p: [rot(rc(-0.09, -0.95, 0.09, 0.5), 0.62), rot(rc(-0.4, 0.42, 0.4, 0.86), 0.62), rot([[-0.42, -0.9], [0.5, -0.9], [0.5, -0.72], [-0.24, -0.72], [-0.24, 0.85], [-0.42, 0.85]], -0.62, 0.1, 0)] },
  book: { name: '書（學校）', p: [[[-0.92, 0.52], [-0.92, -0.55], [-0.06, -0.78], [-0.06, 0.3]], [[0.92, 0.52], [0.92, -0.55], [0.06, -0.78], [0.06, 0.3]], star(4, 0.08, 0.26, Math.PI / 2, 0, 0.68)] },
  herb: { name: '藥草與水滴（診療所）', p: [rc(-0.05, -0.95, 0.05, 0.25), [[0.02, -0.35], [0.3, -0.42], [0.82, -0.05], [0.88, 0.35], [0.5, 0.25], [0.18, -0.02]], [[-0.02, -0.6], [-0.3, -0.62], [-0.8, -0.3], [-0.88, 0.1], [-0.5, 0.0], [-0.18, -0.28]], [...arc(0, 0.42, 0, 0.24, Math.PI, Math.PI * 2, 8).slice(0, 9), [0, 0.98]]] },
  steam: { name: '浴池與蒸氣（浴場）', p: [[[-0.9, -0.1], [0.9, -0.1], [0.62, -0.72], [-0.62, -0.72]], ...[-0.45, 0, 0.45].map((x) => [...Array.from({ length: 9 }, (_, i) => [x - 0.07 + Math.sin(i * 0.8) * 0.12, 0.05 + i * 0.1]), ...Array.from({ length: 9 }, (_, i) => [x + 0.07 + Math.sin((8 - i) * 0.8) * 0.12, 0.05 + (8 - i) * 0.1])])] },
  sun: { name: '日輪（禮拜堂）', p: [disc(0, 0, 0.42, 24), ...Array.from({ length: 12 }, (_, i) => rot([[-0.09, 0.52], [0.09, 0.52], [0, i % 2 ? 0.78 : 0.98]], (i / 12) * Math.PI * 2))] },
  crate: { name: '貨箱（倉庫）', p: [rc(-0.8, -0.8, 0.8, -0.6), rc(-0.8, 0.6, 0.8, 0.8), rc(-0.8, -0.6, -0.6, 0.6), rc(0.6, -0.6, 0.8, 0.6), [[-0.6, -0.6], [-0.38, -0.6], [0.6, 0.38], [0.6, 0.6], [0.38, 0.6], [-0.6, -0.38]]] },
  spring: { name: '泉與三峰（市政）', p: [[[-0.95, -0.1], [-0.5, 0.55], [-0.28, 0.24], [0, 0.88], [0.28, 0.24], [0.5, 0.55], [0.95, -0.1]], ...[-0.34, -0.66].map((y) => [...Array.from({ length: 13 }, (_, i) => [-0.85 + (1.7 * i) / 12, y - 0.08 + Math.sin(i * 1.05) * 0.07]), ...Array.from({ length: 13 }, (_, i) => [0.85 - (1.7 * i) / 12, y + 0.08 + Math.sin((12 - i) * 1.05) * 0.07])])] },
  wing: { name: '雙翼', p: [wing, mir(wing), [[0, 0.55], [0.1, 0.1], [0, -0.85], [-0.1, 0.1]]] },
  flame: { name: '焰', p: [[[0, 0.98], [0.32, 0.45], [0.22, 0.2], [0.55, 0.38], [0.66, -0.2], [0.4, -0.75], [0, -0.92], [-0.4, -0.75], [-0.66, -0.2], [-0.42, 0.2], [-0.2, 0.05], [-0.22, 0.5]]], cut: [[[0, 0.1], [0.24, -0.35], [0, -0.7], [-0.24, -0.35]]] },
  moon: { name: '弦月與三珠', p: [[...Array.from({ length: 17 }, (_, i) => { const a = 0.7 + (4.9 * i) / 16; return [Math.cos(a) * 0.88, Math.sin(a) * 0.88]; }), ...Array.from({ length: 13 }, (_, i) => { const a = 5.05 - (3.85 * i) / 12; return [0.3 + Math.cos(a) * 0.62, 0.02 + Math.sin(a) * 0.62]; })], ...[[0.55, 0.42], [0.72, 0], [0.55, -0.42]].map(([x, y]) => disc(x, y, 0.1, 10))] },
  arrow: { name: '三矢', p: [-0.5, 0, 0.5].map((a) => rot([[-0.05, -0.8], [0.05, -0.8], [0.05, 0.5], [0.2, 0.45], [0, 0.95], [-0.2, 0.45], [-0.05, 0.5]], a, 0, 0)) },
  wave: { name: '疊浪', p: [0.5, 0, -0.5].map((y) => [...Array.from({ length: 13 }, (_, i) => [-0.9 + (1.8 * i) / 12, y - 0.13 + Math.sin(i * 1.05) * 0.14]), ...Array.from({ length: 13 }, (_, i) => [0.9 - (1.8 * i) / 12, y + 0.13 + Math.sin((12 - i) * 1.05) * 0.14])]) },
  hexes: { name: '六角晶', p: [[0, 0.52], [-0.46, -0.28], [0.46, -0.28]].map(([x, y]) => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; return [x + Math.cos(a) * 0.44, y + Math.sin(a) * 0.44]; })) },
};
export const SHAPES = {
  heater: { name: '盾', p: [[-0.86, 1], [-0.86, 0.1], [-0.68, -0.42], [-0.36, -0.82], [0, -1.12], [0.36, -0.82], [0.68, -0.42], [0.86, 0.1], [0.86, 1]], s: 0.6, y: 0.12 },
  round: { name: '圓', p: disc(0, 0, 1, 28), s: 0.66, y: 0 },
  hex: { name: '六角', p: Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + Math.PI / 2; return [Math.cos(a) * 1.08, Math.sin(a) * 1.08]; }), s: 0.62, y: 0 },
  lozenge: { name: '菱', p: [[0, -1.25], [1.05, 0], [0, 1.25], [-1.05, 0]], s: 0.56, y: 0 },
  square: { name: '方', p: [[-0.9, -0.7], [-0.7, -0.9], [0.7, -0.9], [0.9, -0.7], [0.9, 0.7], [0.7, 0.9], [-0.7, 0.9], [-0.9, 0.7]], s: 0.68, y: 0 },
};
const ccw = (P) => (P.reduce((s, a, i) => { const b = P[(i + 1) % P.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) > 0 ? P : P.slice().reverse());
export function charge(K, id, s, y, z0, z1, c, under) { const G = CHARGES[id] || CHARGES.compass, m = (P) => ccw(P.map(([a, b]) => [a * s, y + b * s])); for (const p of G.p) K.plate('paint', m(p), [], z0, z1, c, { sides: !K.far }); for (const p of G.cut || []) K.plate('paint', m(p), [], z1, z1 + 0.006, under, { sides: false }); for (const p of G.dot || []) K.plate('paint', m(p), [], z1, z1 + 0.012, c, { sides: false }); }
// 盾徽：目前座標系原點為中心、朝 +Z，size＝半高
export function crest(K, size, e, { rim = '#c9a24a', depth = 0.12, both = false } = {}) {
  const S = SHAPES[e.shape] || SHAPES.heater, P = (k) => ccw(S.p.map(([x, y]) => [x * size * k, y * size * k])), one = () => { K.paint(0.42, 0.75, () => K.plate('paint', P(1), [P(0.88)], 0, depth, rim)); K.paint(0.62, 0, () => K.plate('paint', P(0.89), [], 0, depth * 0.55, e.c1, { sides: false })); K.paint(0.45, 0.35, () => charge(K, e.charge, size * S.s, size * S.y, depth * 0.55, depth * 0.95, e.c2, e.c1)); };
  one(); if (both) K.at([0, 0, 0], Math.PI, one);
}
// 垂幡：上緣中點為原點，往下垂，朝 +Z；tail 0 平尾、1 燕尾、2 尖尾
export function banner(K, w, h, e, { tail = 1, both = true, bar = true } = {}) {
  const n = K.far ? 4 : 14, z = (x, y) => Math.sin(y * 2.1 + x * 1.3) * 0.05 * Math.min(1, -y / 1.2), bot = (x) => (tail === 1 ? -h + 0.32 * w * (1 - Math.abs(x) / (w / 2)) : tail === 2 ? -h + 0.42 * w * (Math.abs(x) / (w / 2)) : -h), xs = [-w / 2, -w * 0.42, 0, w * 0.42, w / 2];
  K.paint(0.92, 0, () => { for (let i = 0; i < 4; i++) for (let j = 0; j < n; j++) { const q = (x, t) => { const y = bot(x) * t; return [x, y, z(x, y)]; }, a = xs[i], b = xs[i + 1], t0 = j / n, t1 = (j + 1) / n; K.quad('paint', [q(a, t1), q(b, t1), q(b, t0), q(a, t0)], i === 0 || i === 3 ? e.c2 : e.c1); }
    const s = w * 0.36, f = () => charge(K, e.charge, s, 0, 0.0, 0.012, e.c2, e.c1); K.at([0, -h * 0.4, 0.075], 0, f); if (both) K.at([0, -h * 0.4, -0.075], Math.PI, f); });
  if (bar) K.paint(0.5, 0.6, () => { K.cyl('paint', [-w / 2 - 0.12, 0.02, 0], [w / 2 + 0.12, 0.02, 0], 0.035, '#8a6a30', { seg: 6 }); if (!K.far) for (const s of [-1, 1]) K.ball('paint', s * (w / 2 + 0.14), -0.03, 0, 0.055, '#c9a24a', 8); });
}
// 旗桿＋迎風旗：原點＝桿底；旗面沿 +X
export function mast(K, h, w, fh, e, { r = 0.05, dir = 0.4 } = {}) {
  K.paint(0.55, 0.2, () => K.cyl('paint', [0, 0, 0], [0, h, 0], r, '#6b4f34', { r1: r * 0.6, seg: 8 })); K.paint(0.35, 0.9, () => K.ball('paint', 0, h - 0.02, 0, r * 1.9, '#d1a849', 8));
  K.at([0, h - 0.15, 0], dir, () => K.paint(0.92, 0, () => { const n = K.far ? 5 : 16, z = (x, y) => Math.sin(x * 3.2 + y * 0.8) * 0.13 * Math.min(1, x / 0.8), dr = (x) => -0.1 * x * x * 0.35, vt = (t) => t * w, tail = (t, y) => (t > 0.8 ? -((t - 0.8) / 0.2) * 0.3 * fh * (1 - Math.abs(y / fh + 0.5) * 2) : 0);
    const q = (t, y) => { const x = vt(t) + tail(t, y); return [x, y + dr(x), z(x, y)]; }; // 旗面主色、旗桿側與燕尾邊為圖色，中央放徽記（不用橫條，避免像現實旗幟）
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, c = b <= 0.13 || (K.far && i === 0) || a >= 0.92 ? e.c2 : e.c1; for (const [y0, y1] of [[-fh / 2, 0], [-fh, -fh / 2]]) K.quad('paint', [q(a, y0), q(b, y0), q(b, y1), q(a, y1)], c); }
    const Q = K.quad, k = fh * 0.34; K.quad = (m, P, c, o) => Q.call(K, m, P.map(([x, y, d]) => { const X = x + w * 0.5, Y = y - fh * 0.5; return [X, Y + dr(X), z(X, Y) + d]; }), c, o); for (const d of [0.035, -0.041]) charge({ quad: K.quad, plate: K.plate, side: K.side, T: K.T, far: true }, e.charge, k, 0, d, d, e.c2, e.c1); delete K.quad; }));
}
// 突出吊牌：原點＝牆面掛點、+Z 朝外；圖示浮雕兩面都有，不用文字
export function sign(K, id, { size = 0.5, reach = 1.15, c1 = '#3c4c3a', c2 = '#e8c46a', shape = 'round' } = {}) {
  K.paint(0.5, 0.6, () => { K.bar('paint', [0, 0.02, 0], [0, 0.02, reach], 0.05, 0.05, '#2d2f33'); K.box('paint', 0, -0.25, 0.02, 0.12, 0.5, 0.04, '#2d2f33'); K.fine(() => { const n = 9; let p = [0, -0.38, 0.04]; for (let i = 1; i <= n; i++) { const t = i / n, q = [0, -0.38 + 0.4 * Math.sin(t * Math.PI / 2), 0.04 + (reach * 0.72) * (1 - Math.cos(t * Math.PI / 2))]; K.bar('paint', p, q, 0.03, 0.03, '#2d2f33'); p = q; } for (const s of [-1, 1]) K.cyl('paint', [0, 0, reach - size + s * size * 0.45], [0, -0.22, reach - size + s * size * 0.45], 0.012, '#2d2f33', { seg: 5 }); }); });
  K.at([0, -0.2 - size * 1.02, reach - size], Math.PI / 2, () => { const S = SHAPES[shape] || SHAPES.round, k = size, P = ccw(S.p.map(([x, y]) => [x * k, y * k])); K.plate('wood', P, [], -0.045, 0.045, '#5b3f28', { back: true }); const f = () => { K.paint(0.7, 0, () => K.plate('paint', P.map(([x, y]) => [x * 0.9, y * 0.9]), [], 0.045, 0.055, c1, { sides: false })); K.paint(0.4, 0.5, () => charge(K, id, k * (S.s + 0.04), k * S.y, 0.05, 0.1, c2, c1)); }; f(); K.at([0, 0, 0], Math.PI, f); });
}
