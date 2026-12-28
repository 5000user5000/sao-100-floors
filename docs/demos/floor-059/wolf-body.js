// The body of the gale-worn ironwolf, made here from formulas: no model file, nothing taken from another wolf. Flesh is one skin drawn around
// round bones that flow into each other; tufts of fur lie along the wind; plates of old iron grow through along the spine. Moved by wolf-gait.js.
// Faces +z, feet on y = 0, about 1.5 m to the tips of the ears. One geometry serves the whole pack.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { REST, createGait } from './wolf-gait.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const random = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ── Bones: name, parent, place ──────────────────────────────────────────
const at = (name, x = 0) => V(x, REST[name].y, REST[name].z), BONES = [];
const bone = (name, parent, p) => BONES.push({ name, parent, p });
bone('hips', null, at('hips')); bone('spine', 'hips', at('spine')); bone('chest', 'spine', at('chest')); bone('neck', 'chest', at('neck')); bone('head', 'neck', at('head')); bone('jaw', 'head', at('jaw'));
for (const [s, k] of [['L', 1], ['R', -1]]) {
  bone(`ear${s}`, 'head', V(k * 0.066, 1.455, 0.745));
  bone(`scap${s}`, 'chest', at('scap', k * 0.09)); bone(`arm${s}`, `scap${s}`, at('arm', k * 0.135)); bone(`fore${s}`, `arm${s}`, at('fore', k * 0.14)); bone(`meta${s}`, `fore${s}`, at('meta', k * 0.125)); bone(`paw${s}`, `meta${s}`, at('paw', k * 0.12));
  bone(`thigh${s}`, 'hips', at('thigh', k * 0.1)); bone(`shank${s}`, `thigh${s}`, at('shank', k * 0.14)); bone(`hock${s}`, `shank${s}`, at('hock', k * 0.125)); bone(`toe${s}`, `hock${s}`, at('toe', k * 0.125));
}
const TAIL = [[1.03, -0.7], [0.97, -0.86], [0.86, -0.99], [0.72, -1.07], [0.57, -1.1]]; TAIL.slice(0, 4).forEach(([y, z], i) => bone(`tail${i}`, i ? `tail${i - 1}` : 'hips', V(0, y, z)));
const INDEX = Object.fromEntries(BONES.map((b, i) => [b.name, i]));

// ── Flesh: round bones [bone, from, to, radius, radius, width, how softly it joins] on the left side; the right one mirrors it ──
export const P = (b, a, c, ra, rc, w = 1, k = 0.06) => ({ b, a, c, ra, rc, w, k, d: [c[0] - a[0], c[1] - a[1], c[2] - a[2]] });
const TRUNK = [
  P('hips', [0, 0.95, -0.62], [0, 0.96, -0.4], 0.135, 0.15, 0.86), P('spine', [0, 0.96, -0.4], [0, 0.93, -0.12], 0.14, 0.165, 0.84), P('chest', [0, 0.92, -0.05], [0, 0.9, 0.26], 0.2, 0.225, 0.74, 0.08), P('chest', [0, 1.03, 0.1], [0, 1.07, 0.3], 0.1, 0.105, 0.95, 0.09), P('chest', [0, 0.85, 0.3], [0, 0.92, 0.44], 0.15, 0.125, 0.8, 0.08),
  P('neck', [0, 1.0, 0.36], [0, 1.26, 0.66], 0.17, 0.115, 0.82, 0.09), P('neck', [0, 1.1, 0.3], [0, 1.3, 0.62], 0.11, 0.085, 0.8, 0.07), P('head', [0, 1.27, 0.66], [0, 1.35, 0.76], 0.105, 0.09, 0.9, 0.05),
  P('scap', [0.075, 1.08, 0.28], [0.115, 0.87, 0.42], 0.075, 0.1, 0.72, 0.07), P('arm', [0.12, 0.87, 0.43], [0.13, 0.64, 0.29], 0.095, 0.068, 0.8, 0.06), P('fore', [0.13, 0.65, 0.275], [0.128, 0.42, 0.3], 0.072, 0.05, 0.88, 0.035), P('fore', [0.128, 0.42, 0.3], [0.125, 0.28, 0.312], 0.048, 0.047, 0.95, 0.02), P('meta', [0.125, 0.27, 0.312], [0.12, 0.1, 0.33], 0.046, 0.043, 1, 0.02),
  P('thigh', [0.075, 0.95, -0.53], [0.115, 0.74, -0.42], 0.15, 0.125, 0.66, 0.07), P('thigh', [0.115, 0.76, -0.45], [0.13, 0.64, -0.37], 0.11, 0.074, 0.76, 0.05), P('shank', [0.13, 0.63, -0.38], [0.128, 0.47, -0.56], 0.08, 0.053, 0.88, 0.04), P('shank', [0.128, 0.47, -0.56], [0.125, 0.35, -0.685], 0.049, 0.043, 0.92, 0.025), P('hock', [0.125, 0.35, -0.695], [0.125, 0.1, -0.632], 0.045, 0.041, 0.97, 0.02),
  P('paw', [0.12, 0.062, 0.335], [0.12, 0.045, 0.405], 0.054, 0.044, 1.12, 0.025), P('toe', [0.125, 0.058, -0.62], [0.125, 0.043, -0.555], 0.05, 0.041, 1.12, 0.025),
  ...[['paw', 0.12, 0.4], ['toe', 0.125, -0.56]].flatMap(([b, x, z]) => [-0.046, -0.016, 0.016, 0.046].map((o) => P(b, [x + o * 0.8, 0.045, z - 0.02], [x + o, 0.028, z + 0.06 - Math.abs(o) * 0.55], 0.026, 0.023, 1, 0.008))),
  ...TAIL.slice(0, 4).map(([y, z], i) => P(`tail${i}`, [0, y, z], [0, ...TAIL[i + 1]], [0.05, 0.06, 0.07, 0.062][i], [0.06, 0.07, 0.062, 0.02][i], 0.95, 0.05))
];
const HEAD = [
  P('head', [0, 1.37, 0.72], [0, 1.385, 0.81], 0.098, 0.088, 0.98, 0.04), P('head', [0, 1.28, 0.67], [0, 1.345, 0.75], 0.1, 0.085, 0.92, 0.05), P('head', [0, 1.36, 0.86], [0, 1.334, 1.045], 0.05, 0.029, 0.84, 0.04), P('head', [0, 1.33, 0.88], [0, 1.315, 1.035], 0.046, 0.026, 0.95, 0.025), P('head', [0.05, 1.335, 0.78], [0.033, 1.327, 0.9], 0.056, 0.036, 0.85, 0.04), P('head', [0.02, 1.408, 0.892], [0.06, 1.421, 0.852], 0.0165, 0.018, 1, 0.014), P('head', [0.03, 1.366, 0.9], [0.06, 1.374, 0.86], 0.016, 0.018, 1, 0.014), P('head', [0, 1.342, 1.05], [0, 1.339, 1.064], 0.017, 0.014, 1.2, 0.008)
];
const JAW = [P('jaw', [0, 1.282, 0.8], [0, 1.272, 0.92], 0.046, 0.032, 1, 0.03), P('jaw', [0, 1.272, 0.92], [0, 1.281, 1.025], 0.03, 0.021, 1.05, 0.02)];

export function distance(p, ax, y, z) { const X = (ax - p.a[0]) / p.w, Y = y - p.a[1], Z = z - p.a[2], dx = p.d[0] / p.w, t = clamp((X * dx + Y * p.d[1] + Z * p.d[2]) / (dx * dx + p.d[1] ** 2 + p.d[2] ** 2)); return (Math.hypot(X - dx * t, Y - p.d[1] * t, Z - p.d[2] * t) - p.ra - (p.rc - p.ra) * t) * Math.min(1, p.w + 0.1); }
function field(parts, x, y, z) { let d = 1; const ax = Math.abs(x); for (const p of parts) { const e = distance(p, ax, y, z), h = Math.max(0, p.k - Math.abs(d - e)) / p.k; d = Math.min(d, e) - h * h * p.k * 0.25; } return d; }

/** The skin where the field is nought, as a net of quads: one point in every cell that the skin crosses. */
export function skin(parts, [x0, y0, z0], [x1, y1, z1], cell) {
  const nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1, f = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const m = nx - 1 - i; f[id(i, j, k)] = i > m ? f[id(m, j, k)] : field(parts, x0 + i * cell, y0 + j * cell, z0 + k * cell); }
  const point = new Int32Array(nx * ny * nz).fill(-1), p = [], index = [], C = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = id(i, j, k); let n = 0, x = 0, y = 0, z = 0, inside = 0; for (const c of C) if (f[o + c] < 0) inside++; if (!inside || inside === 8) continue;
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) { if (a & bit) continue; const b = a | bit, u = f[o + C[a]], v = f[o + C[b]]; if (u < 0 === v < 0) continue; const t = u / (u - v); x += (a & 1) + (bit === 1 ? t : 0); y += ((a >> 1) & 1) + (bit === 2 ? t : 0); z += (a >> 2) + (bit === 4 ? t : 0); n++; }
    point[o] = p.length / 3; p.push(x0 + (i + x / n) * cell, y0 + (j + y / n) * cell, z0 + (k + z / n) * cell);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) index.push(a, c, b, a, d, c); else index.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = id(i, j, k), u = f[o] < 0; const X = nx, Z = nx * ny;
    if (u !== f[o + 1] < 0) quad(point[o - X - Z], point[o - Z], point[o], point[o - X], !u);
    if (u !== f[o + X] < 0) quad(point[o - 1 - Z], point[o - 1], point[o], point[o - Z], !u);
    if (u !== f[o + Z] < 0) quad(point[o - 1 - X], point[o - X], point[o], point[o - 1], !u);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}

/** Bones that move the point (x, y, z): the near ones, the nearest most. */
const PAIRED = /^(scap|arm|fore|meta|paw|thigh|shank|hock|toe)$/;
function hold(parts, x, y, z, soft = 0.045) {
  const by = new Map(); let least = 9; const ax = Math.abs(x); for (const p of parts) { const d = distance(p, ax, y, z), b = PAIRED.test(p.b) ? p.b + (x < 0 ? 'R' : 'L') : p.b; if (d < (by.get(b) ?? 9)) by.set(b, d); least = Math.min(least, d); }
  const best = [...by].map(([b, d]) => [INDEX[b], Math.exp(-(d - least) / soft)]).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = best.reduce((s, q) => s + q[1], 0); while (best.length < 4) best.push([0, 0]); return best.map(([b, w]) => [b, w / sum]);
}
function dress(g, holdAt, colorAt, fur = 1) {
  const n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), col = new Float32Array(n * 3), rest = new Float32Array(n * 4), c = new THREE.Color(), q = V(), m = V(); if (!g.attributes.normal) g.computeVertexNormals();
  for (let i = 0; i < n; i++) { q.fromBufferAttribute(g.attributes.position, i); m.fromBufferAttribute(g.attributes.normal, i); holdAt(q).forEach(([b, w], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = w; }); colorAt(c, q, m); c.toArray(col, i * 3); rest.set([q.x, q.y, q.z, typeof fur === 'function' ? fur(q) : fur], i * 4); }
  g.deleteAttribute('uv'); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('rest', new THREE.BufferAttribute(rest, 4)); return g.index ? g.toNonIndexed() : g;
}

// ── Coat ────────────────────────────────────────────────────────────────
const TONE = Object.fromEntries(Object.entries({ back: 0x424a53, side: 0x7b858f, pale: 0xa8a99f, leg: 0x7d7a73, dark: 0x1d2126, nose: 0x0b0c0e, mouth: 0x5a2226, rust: 0x5b3a28 }).map(([k, v]) => [k, new THREE.Color(v)]));
const wavy = (x, y, z) => Math.sin(x * 23 + z * 7) * Math.sin(y * 19 - z * 11) * 0.5 + Math.sin(z * 31 + y * 13) * 0.25;
function coat(c, q, n) {
  const w = wavy(q.x, q.y, q.z), front = q.z > 0.62 && q.y > 1.1; c.copy(TONE.side);
  if (front) { // the head: a dark cap and bridge, pale cheeks and lips
    c.lerp(TONE.back, ease((n.y - 0.1) * 1.6 + 0.4 * w) * 0.9); c.lerp(TONE.pale, ease((1.355 - q.y) / 0.05 + 0.3 * w) * ease((q.z - 0.68) / 0.1) * 0.85); c.lerp(TONE.pale, 0.7 * ease(1 - Math.hypot(Math.abs(q.x) - 0.034, q.y - 1.438, q.z - 0.868) / 0.022)); c.lerp(TONE.dark, ease(1 - Math.hypot(Math.abs(q.x) - 0.05, (q.y - 1.392) * 1.4, (q.z - 0.872) * 0.8) / 0.036)); if (q.z > 1.06 && q.y > 1.325) c.copy(TONE.nose); if (n.y < -0.75 && q.z > 0.9 && q.y < 1.31) c.copy(TONE.mouth); return;
  }
  c.lerp(TONE.back, ease((q.y - 0.93) / 0.16 + n.y * 0.35 + 0.35 * w)); c.lerp(TONE.pale, ease(-n.y * 1.3 - 0.35 + 0.3 * w) * ease((q.y - 0.55) / 0.15)); c.lerp(TONE.pale, 0.8 * ease((q.z - 0.42) / 0.12 + 0.3 * w) * ease((1.12 - q.y) / 0.14) * ease((q.y - 0.7) / 0.1));
  c.lerp(TONE.leg, ease((0.68 - q.y) / 0.16 + 0.2 * w) * (q.z < -0.8 ? 0 : 1)); c.lerp(TONE.dark, 0.75 * ease((0.2 - q.y) / 0.14)); if (q.z < -0.76) { c.lerp(TONE.back, 0.5); c.lerp(TONE.dark, ease((0.76 - q.y) / 0.14)); }
}

// ── Tufts: curved blades of fur ────────────────────────────────────────────
function blade(root, out, along, long, wide, bend) { // out: away from the skin, along: with the fur
  const side = V().crossVectors(along, out).normalize(), p = [], col = [], rows = [[0, 1], [0.52, 0.78]], pt = (t, s, h) => root.clone().addScaledVector(along, long * t * (1 - bend * t * 0.3)).addScaledVector(out, long * (0.3 * t - bend * t * t * 0.5) + h).addScaledVector(side, s), tip = pt(1, 0, 0);
  const ring = rows.map(([t, w]) => [pt(t, -wide * w, -0.004), pt(t, 0, wide * w * 0.55), pt(t, wide * w, -0.004)]), tri = (a, b, c, ta, tb, tc) => { p.push(...a, ...b, ...c); col.push(ta, tb, tc); };
  for (let k = 0; k < 2; k++) { const i = 0, [a, b] = [ring[i], ring[i + 1]], u = rows[i][0], v = rows[i + 1][0]; tri(a[k], a[k + 1], b[k + 1], u, u, v); tri(a[k], b[k + 1], b[k], u, v, v); }
  for (let k = 0; k < 2; k++) tri(ring[1][k], ring[1][k + 1], tip, 0.52, 0.52, 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); g.userData.t = col; return g;
}
const TUFTS = [ // where: how likely a point of the skin bears a tuft; long, wide; lift: how far it stands off
  { n: 170, on: (q, n) => (Math.abs(q.x) > 0.04 || n.y < 0) && q.z > 0.2 && q.z < 0.72 && q.y > 0.98 && n.z < 0.75, long: 0.17, wide: 0.021, lift: 0.2 }, // mane
  { n: 70, on: (q, n) => q.z > 0.36 && q.z < 0.72 && q.y > 0.8 && q.y < 1.24 && n.z > 0.25, long: 0.15, wide: 0.021, lift: 0.16, fall: 1 }, // breast
  { n: 60, on: (q, n) => Math.abs(q.x) > 0.045 && q.z > -0.62 && q.z < 0.24 && q.y > 0.98 && n.y > 0.1, long: 0.12, wide: 0.02, lift: 0.1 }, // back
  { n: 80, on: (q, n) => q.z > -0.7 && q.z < 0.34 && q.y > 0.74 && q.y < 1.02 && Math.abs(n.x) > 0.5, long: 0.12, wide: 0.021, lift: 0.05 }, // flanks
  { n: 46, on: (q, n) => q.z > -0.5 && q.z < 0.32 && q.y < 0.85 && q.y > 0.66 && n.y < -0.5 && Math.abs(q.x) < 0.1, long: 0.12, wide: 0.02, lift: 0.1, fall: 0.6 }, // belly
  { n: 46, on: (q, n) => q.z < -0.5 && q.z > -0.72 && q.y > 0.62 && q.y < 0.98 && n.z < -0.2, long: 0.13, wide: 0.021, lift: 0.14, fall: 0.9 }, // breeches
  { n: 24, on: (q, n) => q.z > 0.18 && q.z < 0.32 && q.y > 0.44 && q.y < 0.7 && n.z < -0.4, long: 0.09, wide: 0.014, lift: 0.18, fall: 1.2 }, // elbows
  { n: 120, on: (q) => q.z < -0.76, long: 0.17, wide: 0.022, lift: 0.2, tail: true }
];
function tufts(parts, body, head) {
  const r = random(59), out = [], gather = (g) => { const { position: p, normal: n } = g.attributes; return Array.from({ length: p.count }, (_, i) => [V().fromBufferAttribute(p, i), V().fromBufferAttribute(n, i)]); }, spots = gather(body), face = gather(head);
  const grow = (list, { n, on, long, wide, lift, fall = 0, tail = false }) => { const some = list.filter(([q, m]) => on(q, m)); for (let i = 0; i < n && some.length; i++) {
    const [q, m] = some[Math.floor(r() * some.length)], flow = V((r() - 0.5) * 0.35, -0.28 - fall + (r() - 0.5) * 0.25, -1 + fall * 0.55); if (tail) { const k = clamp((-0.8 - q.z) / 0.28); flow.set((r() - 0.5) * 0.4, -0.35 - 1.2 * k, -0.9 + 0.75 * k); } if (q.z > 0.45 && !fall) flow.y -= 0.35;
    flow.addScaledVector(m, -flow.dot(m)).normalize().addScaledVector(m, lift).normalize(); const l = long * (0.7 + 0.6 * r()), g = blade(q.clone().addScaledVector(m, -0.012), m, flow, l, wide * (0.75 + 0.5 * r()), 0.5 + 0.5 * r()), held = hold(parts, q.x, q.y, q.z), base = new THREE.Color(); coat(base, q, m); const shade = 0.82 + 0.36 * r(), t = g.userData.t; let j = 0;
    out.push(dress(g, () => held, (c) => { c.copy(base).multiplyScalar(shade * (0.72 + 0.5 * t[j++])); }, 0.55)); } };
  for (const t of TUFTS) grow(spots, t);
  grow(face, { n: 64, on: (q, n) => q.z < 0.83 && q.z > 0.66 && q.y < 1.42 && Math.abs(n.x) > 0.45, long: 0.095, wide: 0.014, lift: 0.22, fall: 0.35 }); // cheeks
  return out;
}

/** An ear: a pointed shell, open to the front. */
function ear(k) {
  const p = [], tone = [], base = V(k * 0.066, 1.435, 0.745), up = V(k * 0.2, 1, -0.16).normalize(), side = V(1, 0, 0).addScaledVector(up, -up.x).normalize(), front = V().crossVectors(side, up), H = 0.13, W = 0.058, rows = 6, cols = 6;
  const pt = (v, u, back) => { const w = W * (1 - v) ** 0.62 * (0.82 + 0.75 * v * (1 - v)), a = u * 1.25; return base.clone().addScaledVector(up, H * v).addScaledVector(side, Math.sin(a) * w).addScaledVector(front, -Math.cos(a) * w * 0.75 + 0.01 - (back ? 0.007 * (1 - v) : 0)); };
  for (const back of [0, 1]) for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const q = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => pt(a / rows, b / cols * 2 - 1, back)), order = back ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]; for (const o of order) { p.push(...q[o]); tone.push(back); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); let i = 0; const b = [[INDEX[k > 0 ? 'earL' : 'earR'], 1], [0, 0], [0, 0], [0, 0]];
  return dress(g, () => b, (c, q) => { if (tone[i++]) c.copy(TONE.back).lerp(TONE.dark, ease((q.y - 1.5) / 0.08)); else c.copy(TONE.leg).multiplyScalar(0.55); }, 0.6);
}

// ── Iron ─────────────────────────────────────────────────────────────────
const IRON = new THREE.Color(0x89949e), OLD = new THREE.Color(0x4a4f55);
/** A plate like a worn arrowhead with a ridge: lies on `root`, points along `along`. */
function scute(root, out, along, long, wide, high, notch, deep = 0.3) { // deep: how far its front is sunk into the back
  const side = V().crossVectors(along, out).normalize(), at2 = (l, s, h) => root.clone().addScaledVector(along, l * long).addScaledVector(side, s * wide).addScaledVector(out, h * high), edge = [[-0.12, 0.42], [0.22, 1], [0.5, 0.82], [0.56 - notch, 0.6], [0.8, 0.4], [1, 0]], p = [];
  const ridge = [at2(-0.15, 0, 0.35), at2(0.22, 0, 1), at2(0.55, 0, 0.85), at2(0.8, 0, 0.62), at2(1, 0, 0.5)], ridgeOf = [0, 1, 2, 2, 3, 4], tri = (a, b, c) => p.push(...a, ...b, ...c);
  for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const a = at2(edge[i][0], s * edge[i][1], -deep + (deep + 0.2) * edge[i][0]), b = at2(edge[i + 1][0], s * edge[i + 1][1], -deep + (deep + 0.2) * edge[i + 1][0]), c = ridge[ridgeOf[i]], d = ridge[ridgeOf[i + 1]], under = at2(0.3, 0, -0.35 - deep), t = (x, y, z) => (s > 0 ? tri(x, y, z) : tri(x, z, y)); t(a, c, b); if (c !== d) t(b, c, d); t(a, b, under); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
function iron(parts) {
  const out = [], r = random(7), up = V(0, 1, 0), put = (g, b) => { const h = typeof b === 'string' ? [[INDEX[b], 1], [0, 0], [0, 0], [0, 0]] : b; out.push(dress(g, () => h, (c, q, n) => { const w = clamp(0.5 + wavy(q.x * 3, q.y * 3, q.z * 3)); c.copy(IRON).lerp(OLD, w * 0.8).lerp(TONE.rust, 0.65 * ease((w - 0.55) * 4) * (n.y < 0.75 ? 1 : 0.4)); }, 0)); };
  const topAt = (x, z) => { let y = 1.6; while (y > 0.5 && field(parts, x, y, z) > 0) y -= 0.004; return y; };
  const normalAt = (x, y, z) => { const e = 0.01; return V(field(parts, x + e, y, z) - field(parts, x - e, y, z), field(parts, x, y + e, z) - field(parts, x, y - e, z), field(parts, x, y, z + e) - field(parts, x, y, z - e)).normalize(); };
  for (const [z, long, wide, high] of [[-0.66, 0.13, 0.036, 0.035], [-0.56, 0.16, 0.046, 0.045], [-0.45, 0.18, 0.054, 0.05], [-0.33, 0.19, 0.058, 0.055], [-0.21, 0.2, 0.062, 0.06], [-0.09, 0.21, 0.066, 0.066], [0.04, 0.23, 0.074, 0.074], [0.18, 0.25, 0.082, 0.082], [0.32, 0.24, 0.076, 0.078], [0.45, 0.2, 0.062, 0.064], [0.57, 0.16, 0.05, 0.05]]) { const y = topAt(0, z), back = V(0, topAt(0, z - 0.12) - y, -0.12).normalize(), out = V(0, -back.z, back.y); back.addScaledVector(out, 0.36).normalize(); put(scute(V(0, y + 0.012, z), V(0, -back.z, back.y), back, long, wide * 1.1, high, 0.04 + 0.14 * r(), 0.75), hold(TRUNK, 0, y, z)); }
  for (const k of [1, -1]) {
    const lay = (x, y, z, dir, long, wide, high, b, sink = 0) => { let ax = 0.4; while (ax > 0 && field(parts, ax, y, z) > 0) ax -= 0.003; const n = normalAt(ax, y, z), d = dir.clone().addScaledVector(n, -dir.dot(n)).normalize().addScaledVector(n, 0.16).normalize(); n.x *= k; d.x *= k; put(scute(V(k * (ax + 0.006 - sink), y, z), n, d, long, wide, high, 0.05 + 0.12 * r()), b + (k > 0 ? 'L' : 'R')); };
    lay(0, 1.03, 0.36, V(0, -0.45, -1), 0.2, 0.058, 0.035, 'scap'); lay(0, 0.94, 0.42, V(0, -0.5, -1), 0.19, 0.055, 0.035, 'scap'); lay(0, 0.97, -0.44, V(0, -0.4, -1), 0.18, 0.052, 0.03, 'thigh');
    for (const [y0, y1, z0, z1, b, w] of [[0.55, 0.33, 0.342, 0.353, 'fore', 0.034], [0.3, 0.44, -0.672, -0.555, 'shank', 0]]) if (w) put(scute(V(k * 0.129, y0, z0 + 0.012), V(0, 0.05, 1).normalize(), V(0, y1 - y0, z1 - z0).normalize(), 0.2, w, 0.022, 0.05), b + (k > 0 ? 'L' : 'R'));
    // claws
    for (const [b, x, z] of [['paw', 0.12, 0.45], ['toe', 0.125, -0.51]]) for (const o of [-0.046, -0.016, 0.016, 0.046]) put(new THREE.ConeGeometry(0.008, 0.042, 5).rotateX(Math.PI / 2 + 0.5).translate(k * (x + o), 0.02, z + 0.024 - Math.abs(o) * 0.55), b + (k > 0 ? 'L' : 'R'));
  }
  put(scute(V(0, topAt(0, 0.86) + 0.002, 0.86), V(0, 1, 0.12).normalize(), V(0, 0.14, -1).normalize(), 0.13, 0.032, 0.014, 0.06), 'head'); put(scute(V(0, topAt(0, 0.97) + 0.002, 0.97), V(0, 0.95, 0.25).normalize(), V(0, 0.3, -1).normalize(), 0.12, 0.022, 0.01, 0.06), 'head');
  return out;
}
function teethAndEyes() {
  const teeth = [], eyes = [], h = (b) => [[INDEX[b], 1], [0, 0], [0, 0], [0, 0]], bone = new THREE.Color(0xd9d2bd);
  for (const k of [1, -1]) {
    for (const [b, x, y, z, l, d] of [['head', 0.022, 1.302, 1.03, 0.027, 1], ['head', 0.03, 1.302, 0.985, 0.014, 1], ['head', 0.034, 1.3, 0.955, 0.018, 1], ['head', 0.037, 1.299, 0.925, 0.016, 1], ['jaw', 0.017, 1.293, 1.012, 0.022, -1], ['jaw', 0.024, 1.292, 0.965, 0.013, -1], ['jaw', 0.027, 1.293, 0.935, 0.015, -1]]) teeth.push(dress(new THREE.ConeGeometry(0.0052 + l * 0.05, l, 5).rotateX(d > 0 ? Math.PI : 0).translate(k * x, y - d * l * 0.38, z), () => h(b), (c) => c.copy(bone), 0));
    const g = new THREE.SphereGeometry(0.0215, 12, 8), slant = V(k * 0.72, 0.12, 0.69).normalize(); g.scale(1, 0.62, 1).rotateZ(k * 0.32).translate(k * 0.044, 1.391, 0.877); eyes.push(dress(g, () => h('head'), (c, q) => { const d = q.clone().sub(V(k * 0.044, 1.391, 0.877)).normalize().dot(slant); c.set(d > 0.955 ? 0x050505 : d > 0.55 ? 0xffb43c : 0x1a1208); }, 0));
  }
  return { teeth, eyes };
}

/** Hair by hair: streaks along the body in the shader, and a rim where the light comes through the fur. */
export function furMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 rest; varying vec4 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = rest;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vRest;
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n31(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.);
  return mix(mix(mix(h31(i), h31(i + e.yxx), f.x), mix(h31(i + e.xyx), h31(i + e.yyx), f.x), f.y), mix(mix(h31(i + e.xxy), h31(i + e.yxy), f.x), mix(h31(i + e.xyy), h31(i + e.yyy), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float leg = smoothstep(.72, .58, vRest.y) * step(-.78, vRest.z); vec3 q = vRest.xyz; q.y += q.z * .25;
float hair = mix(n31(q * vec3(170., 170., 22.)), n31(q * vec3(190., 30., 190.)), leg) * .65 + mix(n31(q * vec3(70., 70., 11.)), n31(q * vec3(80., 14., 80.)), leg) * .35;
diffuseColor.rgb *= mix(1., .5 + hair, vRest.w);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * .22 * vRest.w * pow(1. - abs(dot(normalize(vViewPosition), normal)), 3.);`);
  };
  return m;
}

let made = null;
function make() {
  const body = skin(TRUNK, [-0.29, -0.02, -1.2], [0.29, 1.5, 0.9], 0.03), head = skin(HEAD, [-0.15, 1.15, 0.54], [0.15, 1.5, 1.12], 0.016), jaw = skin(JAW, [-0.08, 1.2, 0.74], [0.08, 1.35, 1.07], 0.015), all = [...TRUNK, ...HEAD], ironParts = iron(all), { teeth, eyes } = teethAndEyes();
  const fur = [...tufts(all, body, head), dress(body, (q) => hold(TRUNK, q.x, q.y, q.z), coat, (q) => (q.y < 0.05 ? 0.4 : 1)), dress(head, (q) => hold(q.z < 0.74 ? all : HEAD, q.x, q.y, q.z), coat, (q) => (q.z > 1.06 ? 0 : 0.75)), dress(jaw, () => [[INDEX.jaw, 1], [0, 0], [0, 0], [0, 0]], (c, q, n) => { c.copy(TONE.pale).multiplyScalar(0.85); if (n.y > 0.6 && q.z > 0.86) c.copy(TONE.mouth); }, 0.7), ear(1), ear(-1), ...teeth];
  const layer = (list, material) => { const geometry = mergeGeometries(list); geometry.computeBoundingSphere(); return { geometry, material }; };
  return [layer(fur, furMaterial()), layer(ironParts, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.7, roughness: 0.46, flatShading: true, side: THREE.DoubleSide })), layer(eyes, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, emissive: 0xffa030, emissiveIntensity: 0.16 }))];
}

/** One wolf. update(dt, { speed, snarl, low, leap }): moves it on the spot; the caller moves `root`. */
export function createWolfBody(seed = 0) {
  made ??= make(); const root = new THREE.Group(), bones = BONES.map(({ name }) => { const b = new THREE.Bone(); b.name = name; return b; }), by = Object.fromEntries(bones.map((b) => [b.name, b]));
  BONES.forEach(({ parent, p }, i) => { if (parent) { by[parent].add(bones[i]); bones[i].position.copy(p).sub(BONES[INDEX[parent]].p); } else { root.add(bones[i]); bones[i].position.copy(p); } });
  root.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(bones);
  for (const { geometry, material } of made) { const m = new THREE.SkinnedMesh(geometry, material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); m.bind(skeleton, new THREE.Matrix4()); }
  const gait = createGait(seed), pairs = [['chest', ['scap']], ['scap', ['arm']], ['arm', ['fore']], ['fore', ['meta']], ['meta', ['paw']], ['hips', ['thigh']], ['thigh', ['shank']], ['shank', ['hock']], ['hock', ['toe']]]; let look = 0;
  return {
    root, bones: by, gait,
    update(dt, want) {
      const g = gait.step(dt, want), a = g.at, h = by.hips; h.position.set(0, g.hips.y, g.hips.z); h.rotation.x = a.hips; by.spine.rotation.x = a.spine - a.hips; by.chest.rotation.x = a.chest - a.spine; by.neck.rotation.x = a.neck - a.chest; by.head.rotation.x = a.head - a.neck; by.jaw.rotation.x = a.jaw - a.head;
      for (const s of ['L', 'R']) for (const [up, [b]] of pairs) by[b + s].rotation.x = a[b + s] - (a[up + s] ?? a[up]);
      look += (g.look - look) * Math.min(1, dt * 3); by.neck.rotation.y = look * 0.5; by.head.rotation.y = look * 0.6; by.earL.rotation.set(-0.75 * g.ears, 0.3 * g.ears + look * 0.2, -0.25 * g.ears); by.earR.rotation.set(-0.75 * g.ears, -0.3 * g.ears + look * 0.2, 0.25 * g.ears);
      for (let i = 0; i < 4; i++) by[`tail${i}`].rotation.set(-(i ? 0.3 : 0.75) * g.tail, g.sway * (0.5 + i * 0.25), 0);
    }
  };
}
