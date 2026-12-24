// Turns the plan into stone: plain arrays in, plain arrays out, so it can work in a background thread · MIT · AI-assisted · @5000user5000
import { archHeight, archRise, seeded, mix, clamp, TAU } from './plan.js';
import { stuff } from './stuff.js';

const { sin, cos, hypot, abs, min, max, round, ceil, floor, sqrt, PI, atan2 } = Math;

// One growing mesh. Every vertex carries its own surface, so a whole quarter is a single draw.
export class Sink {
  constructor() {
    this.n = 0; this.i = 0; this.room = 1024; this.space = 2048;
    this.pos = new Float32Array(this.room * 3); this.nor = new Int8Array(this.room * 4); this.uv = new Float32Array(this.room * 2);
    this.col = new Uint8Array(this.room * 4); this.surf = new Uint8Array(this.room * 4); this.idx = new Uint32Array(this.space);
  }
  grow() {
    const wider = (a, k) => { const b = new a.constructor(a.length * 2); b.set(a); return b; };
    for (const k of ['pos', 'nor', 'uv', 'col', 'surf']) this[k] = wider(this[k]);
    this.room *= 2;
  }
  done() {
    return { pos: this.pos.slice(0, this.n * 3), nor: this.nor.slice(0, this.n * 4), uv: this.uv.slice(0, this.n * 2), col: this.col.slice(0, this.n * 4),
      surf: this.surf.slice(0, this.n * 4), idx: this.n < 65536 ? Uint16Array.from(this.idx.subarray(0, this.i)) : this.idx.slice(0, this.i) };
  }
}

let S, L = stuff.ashlar, R = 255, G = 255, B = 255, glow = 0, ash = 128, wet = 0, spare = 0;
// The local frame of the part being cut: an origin and three axes.
let ox = 0, oy = 0, oz = 0, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];

// Everything is cut twice: once to be touched, and once, much more roughly, to be seen from across a square, in water, or as a shadow.
let coarse = false;

function use(m, c = 0xffffff, o = {}) {
  L = stuff[m] ?? stuff.ashlar;
  R = c >> 16 & 255; G = c >> 8 & 255; B = c & 255;
  glow = clamp(round((o.glow ?? 0) * 32), 0, 255); ash = round((o.ash ?? 0.5) * 255); wet = round((o.wet ?? 0) * 255); spare = o.spare ?? 0;
}
function place(at = [0, 0, 0], yaw = 0, tilt = 0, roll = 0) {
  [ox, oy, oz] = at;
  const cy = cos(yaw), sy = sin(yaw), cx = cos(tilt), sx = sin(tilt), cz = cos(roll), sz = sin(roll);
  X = [cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz];
  Y = [-cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz];
  Z = [sy * cx, -sx, cy * cx];
}
const P = (x, y, z) => [ox + X[0] * x + Y[0] * y + Z[0] * z, oy + X[1] * x + Y[1] * y + Z[1] * z, oz + X[2] * x + Y[2] * y + Z[2] * z];
const D = (x, y, z) => [X[0] * x + Y[0] * y + Z[0] * z, X[1] * x + Y[1] * y + Z[1] * z, X[2] * x + Y[2] * y + Z[2] * z];

function vertex(p, n, u, v, sway = 0) {
  if (S.n === S.room) S.grow();
  const k = S.n++;
  S.pos[k * 3] = p[0]; S.pos[k * 3 + 1] = p[1]; S.pos[k * 3 + 2] = p[2];
  S.nor[k * 4] = n[0] * 127; S.nor[k * 4 + 1] = n[1] * 127; S.nor[k * 4 + 2] = n[2] * 127; S.nor[k * 4 + 3] = sway * 127;
  S.uv[k * 2] = u; S.uv[k * 2 + 1] = v;
  S.col[k * 4] = R; S.col[k * 4 + 1] = G; S.col[k * 4 + 2] = B; S.col[k * 4 + 3] = glow;
  S.surf[k * 4] = L.layer; S.surf[k * 4 + 1] = ash; S.surf[k * 4 + 2] = wet; S.surf[k * 4 + 3] = spare;
  return k;
}
function tri(a, b, c) {
  if (S.i + 3 > S.space) { const w = new Uint32Array(S.space *= 2); w.set(S.idx); S.idx = w; }
  S.idx[S.i++] = a; S.idx[S.i++] = b; S.idx[S.i++] = c;
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = a => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Lay the picture flat on a face: along the ground for floors, upright on walls, down the slope on roofs.
function lay(p, n, turned) {
  let u, v;
  if (abs(n[1]) > 0.92) { u = p[0]; v = -p[2]; }
  else {
    const l = hypot(n[0], n[2]), tx = n[2] / l, tz = -n[0] / l;
    u = p[0] * tx + p[2] * tz;
    v = p[1] / max(0.38, l);
  }
  return turned ? [v / L.size, u / L.size] : [u / L.size, v / L.size];
}
// A flat face of three or four corners, counter-clockwise from outside.
function face(pts, turned = false, uvs) {
  const n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
  if (!(abs(n[0]) + abs(n[1]) + abs(n[2]) > 0.5)) return;
  const k = pts.map((p, i) => { const [u, v] = uvs?.[i] ?? lay(p, n, turned); return vertex(p, n, u, v); });
  tri(k[0], k[1], k[2]);
  if (pts.length > 3) tri(k[0], k[2], k[3]);
}

// ---- blocks ----
function box(x0, y0, z0, x1, y1, z1, bevel = 0, taper = 1) {
  const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const longest = max(sx, sy, sz), upright = sy === longest, deep = !upright && sz === longest;
  const grain = L.grain;
  const at = (x, y, z) => { const k = mix(1, taper, sy ? (y - y0) / sy : 0); return P(cx + (x - cx) * k, y, cz + (z - cz) * k); };
  if (coarse && longest < 0.14) return;
  const b = coarse ? 0 : min(bevel, sx * 0.35, sy * 0.35, sz * 0.35);
  if (b < 0.004) {
    face([at(x0, y0, z1), at(x1, y0, z1), at(x1, y1, z1), at(x0, y1, z1)], grain && upright);
    face([at(x1, y0, z0), at(x0, y0, z0), at(x0, y1, z0), at(x1, y1, z0)], grain && upright);
    face([at(x1, y0, z1), at(x1, y0, z0), at(x1, y1, z0), at(x1, y1, z1)], grain && upright);
    face([at(x0, y0, z0), at(x0, y0, z1), at(x0, y1, z1), at(x0, y1, z0)], grain && upright);
    face([at(x0, y1, z1), at(x1, y1, z1), at(x1, y1, z0), at(x0, y1, z0)], grain && deep);
    face([at(x0, y0, z0), at(x1, y0, z0), at(x1, y0, z1), at(x0, y0, z1)], grain && deep);
    return;
  }
  const X0 = x0 + b, X1 = x1 - b, Y0 = y0 + b, Y1 = y1 - b, Z0 = z0 + b, Z1 = z1 - b, g = grain && upright, h = grain && deep;
  face([at(X0, Y0, z1), at(X1, Y0, z1), at(X1, Y1, z1), at(X0, Y1, z1)], g);
  face([at(X1, Y0, z0), at(X0, Y0, z0), at(X0, Y1, z0), at(X1, Y1, z0)], g);
  face([at(x1, Y0, Z1), at(x1, Y0, Z0), at(x1, Y1, Z0), at(x1, Y1, Z1)], g);
  face([at(x0, Y0, Z0), at(x0, Y0, Z1), at(x0, Y1, Z1), at(x0, Y1, Z0)], g);
  face([at(X0, y1, Z1), at(X1, y1, Z1), at(X1, y1, Z0), at(X0, y1, Z0)], h);
  face([at(X0, y0, Z0), at(X1, y0, Z0), at(X1, y0, Z1), at(X0, y0, Z1)], h);
  face([at(X1, Y0, z1), at(x1, Y0, Z1), at(x1, Y1, Z1), at(X1, Y1, z1)], g);
  face([at(x1, Y0, Z0), at(X1, Y0, z0), at(X1, Y1, z0), at(x1, Y1, Z0)], g);
  face([at(X0, Y0, z0), at(x0, Y0, Z0), at(x0, Y1, Z0), at(X0, Y1, z0)], g);
  face([at(x0, Y0, Z1), at(X0, Y0, z1), at(X0, Y1, z1), at(x0, Y1, Z1)], g);
  face([at(X0, Y1, z1), at(X1, Y1, z1), at(X1, y1, Z1), at(X0, y1, Z1)]);
  face([at(X1, Y1, z0), at(X0, Y1, z0), at(X0, y1, Z0), at(X1, y1, Z0)]);
  face([at(x1, Y1, Z1), at(x1, Y1, Z0), at(X1, y1, Z0), at(X1, y1, Z1)], h);
  face([at(x0, Y1, Z0), at(x0, Y1, Z1), at(X0, y1, Z1), at(X0, y1, Z0)], h);
  face([at(X1, Y1, z1), at(x1, Y1, Z1), at(X1, y1, Z1)]);
  face([at(x1, Y1, Z0), at(X1, Y1, z0), at(X1, y1, Z0)]);
  face([at(X0, Y1, z0), at(x0, Y1, Z0), at(X0, y1, Z0)]);
  face([at(x0, Y1, Z1), at(X0, Y1, z1), at(X0, y1, Z1)]);
}

// ---- turned and swept shapes ----
function lathe(form, sides, flat = false) {
  const n = form.length, smooth = [];
  if (coarse) sides = min(sides, max(4, ceil(3 + form.reduce((r, q) => max(r, q[0]), 0) * 5)));
  for (let i = 0; i < n; i++) {
    const a = form[max(0, i - 1)], b = form[min(n - 1, i + 1)];
    const l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
    smooth.push([(b[1] - a[1]) / l, -(b[0] - a[0]) / l]);
  }
  let run = 0;
  for (let i = 0; i + 1 < n; i++) {
    const [r0, y0] = form[i], [r1, y1] = form[i + 1], l = hypot(r1 - r0, y1 - y0);
    if (l < 1e-5) continue;
    const slope = [(y1 - y0) / l, -(r1 - r0) / l], big = max(r0, r1);
    const wrap = max(1, round(TAU * big / L.size)) / sides;
    // Keep a crisp edge where the outline turns sharply.
    const n0 = !flat && dot2(slope, smooth[i]) > 0.86 ? smooth[i] : slope, n1 = !flat && dot2(slope, smooth[i + 1]) > 0.86 ? smooth[i + 1] : slope;
    if (flat) {
      for (let k = 0; k < sides; k++) {
        const a = k * TAU / sides, c = (k + 1) * TAU / sides;
        const p = [P(sin(a) * r0, y0, cos(a) * r0), P(sin(c) * r0, y0, cos(c) * r0), P(sin(c) * r1, y1, cos(c) * r1), P(sin(a) * r1, y1, cos(a) * r1)];
        face(r1 < 1e-4 ? p.slice(0, 3) : r0 < 1e-4 ? [p[0], p[2], p[3]] : p);
      }
    } else {
      const first = S.n;
      for (let k = 0; k <= sides; k++) {
        const a = k * TAU / sides, s = sin(a), c = cos(a);
        vertex(P(s * r0, y0, c * r0), D(s * n0[0], n0[1], c * n0[0]), k * wrap, run / L.size);
        vertex(P(s * r1, y1, c * r1), D(s * n1[0], n1[1], c * n1[0]), k * wrap, (run + l) / L.size);
      }
      for (let k = 0; k < sides; k++) {
        const q = first + k * 2;
        if (r0 > 1e-4) tri(q, q + 2, q + 3);
        if (r1 > 1e-4) tri(q, q + 3, q + 1);
      }
    }
    run += l;
  }
}
const dot2 = (a, b) => a[0] * b[0] + a[1] * b[1];

// Sweep an outline along a path. Each path point has a position and two directions for the outline's axes.
// An open outline is drawn with its outside on the right as it goes; a closed one may run either way.
function sweep(outline, path, { closed = false, turned = false, caps = false } = {}) {
  if (closed && outline.reduce((s, a, i) => { const b = outline[(i + 1) % outline.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) < 0) outline = outline.slice().reverse();
  const segs = closed ? outline.length : outline.length - 1, flip = dot(cross(path[0].u, path[0].v), sub(path[1].at, path[0].at)) < 0;
  let run = 0;
  const len = path.map((p, i) => i ? (run += hypot(...sub(p.at, path[i - 1].at))) : 0);
  let across = 0;
  for (let j = 0; j < segs; j++) {
    const a = outline[j], b = outline[(j + 1) % outline.length], l = hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-5) continue;
    const nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;
    const first = S.n;
    path.forEach((p, i) => {
      const n = unit([p.u[0] * nx + p.v[0] * ny, p.u[1] * nx + p.v[1] * ny, p.u[2] * nx + p.v[2] * ny]);
      const put = (q, w) => vertex([p.at[0] + p.u[0] * q[0] + p.v[0] * q[1], p.at[1] + p.u[1] * q[0] + p.v[1] * q[1], p.at[2] + p.u[2] * q[0] + p.v[2] * q[1]], n,
        ...(turned ? [w / L.size, len[i] / L.size] : [len[i] / L.size, w / L.size]));
      put(a, across); put(b, across + l);
    });
    for (let i = 0; i + 1 < path.length; i++) { const q = first + i * 2; flip ? (tri(q, q + 3, q + 1), tri(q, q + 2, q + 3)) : (tri(q, q + 1, q + 3), tri(q, q + 3, q + 2)); }
    across += l;
  }
  if (caps) for (const [p, back] of [[path[0], !flip], [path.at(-1), flip]]) {
    const ring = outline.map(q => [p.at[0] + p.u[0] * q[0] + p.v[0] * q[1], p.at[1] + p.u[1] * q[0] + p.v[1] * q[1], p.at[2] + p.u[2] * q[0] + p.v[2] * q[1]]);
    for (let i = 1; i + 1 < ring.length; i++) face(back ? [ring[0], ring[i + 1], ring[i]] : [ring[0], ring[i], ring[i + 1]]);
  }
}
function tube(points, radius, sides = 6, sway) {
  if (coarse) { sides = 3; if (points.length > 5) points = points.filter((_, i) => i % 2 === 0 || i === points.length - 1); }
  const first = S.n;
  let run = 0;
  points.forEach((p, i) => {
    const a = points[max(0, i - 1)], b = points[min(points.length - 1, i + 1)], t = unit(sub(b, a));
    const side = unit(cross(t, abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), up = cross(side, t), r = typeof radius === 'function' ? radius(i / (points.length - 1)) : radius;
    if (i) run += hypot(...sub(p, points[i - 1]));
    for (let k = 0; k <= sides; k++) {
      const c = cos(k * TAU / sides), s = sin(k * TAU / sides), n = [side[0] * c + up[0] * s, side[1] * c + up[1] * s, side[2] * c + up[2] * s];
      const o = [p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r];
      L.grain ? vertex(o, n, run / L.size, k / sides, sway?.(i / (points.length - 1)) ?? 0) : vertex(o, n, k / sides, run / L.size, sway?.(i / (points.length - 1)) ?? 0);
    }
  });
  const w = sides + 1;
  for (let i = 0; i + 1 < points.length; i++) for (let k = 0; k < sides; k++) { const q = first + i * w + k; tri(q, q + w + 1, q + 1); tri(q, q + w, q + w + 1); }
}

// ---- openings ----
const outline = (hole, n = coarse ? 3 : 7) => {
  // From the foot of the left jamb, over the head, to the foot of the right one. Points in the wall's own plane.
  const r = archRise(hole), w = hole.w / 2, spring = hole.sill + hole.h - r, pts = [[hole.at - w, hole.sill, -1, 0]];
  if (r <= 0) pts.push([hole.at - w, spring, -0.707, 0.707], [hole.at + w, spring, 0.707, 0.707]);
  else {
    const c = (r * r - w * w) / hole.w, big = w + c, end = atan2(r, c);
    for (let i = 0; i <= n; i++) { const a = end * i / n; pts.push([hole.at + c - big * cos(a), spring + big * sin(a), -cos(a), sin(a)]); }
    for (let i = n; i >= 0; i--) { const a = end * i / n; pts.push([hole.at - c + big * cos(a), spring + big * sin(a), cos(a), sin(a)]); }
  }
  pts.push([hole.at + w, hole.sill, 1, 0]);
  return pts;
};
const headAt = (hole, x) => { const r = archRise(hole); return hole.sill + hole.h - r + archHeight(clamp(x - hole.at, -hole.w / 2, hole.w / 2), hole.w, r); };

// Split what is left of an upright face around its openings into slices with straight tops and bottoms.
function slices(len, high, holes, put, marks = []) {
  const xs = [0, len, ...marks];
  for (const k of holes) {
    const n = archRise(k) > 0 ? coarse ? 6 : 12 : 1;
    for (let i = 0; i <= n; i++) xs.push(clamp(k.at - k.w / 2 + k.w * i / n, 0, len));
  }
  xs.sort((a, b) => a - b);
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = xs[i], b = xs[i + 1];
    if (b - a < 1e-4) continue;
    const mid = (a + b) / 2, over = holes.filter(k => abs(mid - k.at) < k.w / 2).sort((p, q) => p.sill - q.sill);
    let la = 0, lb = 0;
    for (const k of over) {
      if (k.sill > la + 1e-3) put(a, b, la, lb, k.sill, k.sill);
      la = headAt(k, a); lb = headAt(k, b);
    }
    put(a, b, la, lb, high(a), high(b));
  }
}

const parts = {
  slab({ r: [x0, z0, x1, z1], y, t, m, c, side, round: disc, wet: w, ash: a, flood }) {
    place(); use(m, c, { wet: flood ? 1 : w, ash: flood ? 0 : a ?? 0.6, spare: flood ? 5 : 0 });
    // Big floors are cut into bays so that light and frost are not stretched over one face.
    const nx = max(1, ceil((x1 - x0) / 12)), nz = max(1, ceil((z1 - z0) / 12));
    if (disc) {
      const [cx, cz, rad] = disc, n = 48;
      for (let i = 0; i < n; i++) {
        const p = i * TAU / n, q = (i + 1) * TAU / n;
        const edge = k => { const s = sin(k), o = cos(k), d = min(s > 0 ? (x1 - cx) / s : s < 0 ? (x0 - cx) / s : 1e9, o > 0 ? (z1 - cz) / o : o < 0 ? (z0 - cz) / o : 1e9); return [cx + s * d, y, cz + o * d]; };
        const a0 = [cx + sin(p) * rad, y, cz + cos(p) * rad], a1 = [cx + sin(q) * rad, y, cz + cos(q) * rad], b0 = edge(p), b1 = edge(q);
        face([a0, b0, b1, a1]);
        if (abs(b0[0] - b1[0]) > 1e-3 && abs(b0[2] - b1[2]) > 1e-3) {
          const corner = [abs(abs(b0[0] - cx) - (b0[0] > cx ? x1 - cx : cx - x0)) < 1e-3 ? b0[0] : b1[0], y, abs(abs(b0[2] - cz) - (b0[2] > cz ? z1 - cz : cz - z0)) < 1e-3 ? b0[2] : b1[2]];
          face([b0, corner, b1]);
        }
      }
    } else for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const a0 = mix(x0, x1, i / nx), a1 = mix(x0, x1, (i + 1) / nx), b0 = mix(z0, z1, k / nz), b1 = mix(z0, z1, (k + 1) / nz);
      face([[a0, y, b1], [a1, y, b1], [a1, y, b0], [a0, y, b0]]);
    }
    if (side !== false) {
      use(side ?? (m === 'cobble' || m === 'flag' ? 'brick' : m), c);
      const u = y - t;
      face([[x0, u, z1], [x1, u, z1], [x1, y, z1], [x0, y, z1]]); face([[x1, u, z0], [x0, u, z0], [x0, y, z0], [x1, y, z0]]);
      face([[x1, u, z1], [x1, u, z0], [x1, y, z0], [x1, y, z1]]); face([[x0, u, z0], [x0, u, z1], [x0, y, z1], [x0, y, z0]]);
      face([[x0, u, z0], [x1, u, z0], [x1, u, z1], [x0, u, z1]]);
    }
  },
  stairs({ a, b, w, m, c, side, t, solid, step = 0.18, ash: k }) {
    const dx = b[0] - a[0], dz = b[2] - a[2], run = hypot(dx, dz), up = b[1] - a[1], n = max(1, round(abs(up) / step));
    place(a, atan2(dx, dz)); use(m, c, { ash: k });
    const h = up / n, d = run / n;
    for (let i = 0; i < n; i++) {
      const z0 = i * d, z1 = z0 + d, y = up > 0 ? (i + 1) * h : i * h, low = up > 0 ? i * h : (i + 1) * h, nose = 0.035;
      face([P(-w / 2, y, up > 0 ? z0 - nose : z0), P(-w / 2, y, up > 0 ? z1 : z1 + nose), P(w / 2, y, up > 0 ? z1 : z1 + nose), P(w / 2, y, up > 0 ? z0 - nose : z0)]);
      if (up > 0) { face([P(w / 2, low, z0), P(-w / 2, low, z0), P(-w / 2, y - 0.05, z0), P(w / 2, y - 0.05, z0)]); face([P(w / 2, y - 0.05, z0 - nose), P(-w / 2, y - 0.05, z0 - nose), P(-w / 2, y, z0 - nose), P(w / 2, y, z0 - nose)]); }
      else { face([P(-w / 2, low, z1), P(w / 2, low, z1), P(w / 2, y - 0.05, z1), P(-w / 2, y - 0.05, z1)]); face([P(-w / 2, y - 0.05, z1 + nose), P(w / 2, y - 0.05, z1 + nose), P(w / 2, y, z1 + nose), P(-w / 2, y, z1 + nose)]); }
      // Close the underside and ends of the projecting lip when seen from a lower landing.
      if (!coarse) {
        const front = up > 0 ? z0 - nose : z1, back = front + nose, h = y - 0.05;
        face([P(-w / 2, h, front), P(w / 2, h, front), P(w / 2, h, back), P(-w / 2, h, back)]);
        for (const x of [-w / 2, w / 2]) {
          const cap = [P(x, h, front), P(x, y, front), P(x, y, back), P(x, h, back)];
          face(x > 0 ? cap : cap.reverse());
        }
      }
    }
    use(side ?? m, c);
    const foot = solid != null ? solid - a[1] : null, y0 = foot ?? min(0, up) * 0 - t, y1 = foot ?? up - t;
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const z0 = i * d, z1 = z0 + d, y = up > 0 ? (i + 1) * h : i * h, l0 = mix(y0, y1, i / n), l1 = mix(y0, y1, (i + 1) / n);
      const p = [P(s * w / 2, l0, z0), P(s * w / 2, l1, z1), P(s * w / 2, y, z1), P(s * w / 2, y, z0)];
      face(s > 0 ? [p[1], p[0], p[3], p[2]] : p);
    }
    if (foot == null) face([P(w / 2, y0, 0), P(w / 2, y1, run), P(-w / 2, y1, run), P(-w / 2, y0, 0)]);
    face([P(w / 2, up > 0 ? y0 : y0, 0), P(-w / 2, y0, 0), P(-w / 2, 0, 0), P(w / 2, 0, 0)]);
    face([P(-w / 2, y1, run), P(w / 2, y1, run), P(w / 2, up, run), P(-w / 2, up, run)]);
  },
  ramp({ a, b, w, m, c, side, t, ash: k }) {
    const dx = b[0] - a[0], dz = b[2] - a[2], run = hypot(dx, dz), up = b[1] - a[1], n = max(1, ceil(run / 8));
    place(a, atan2(dx, dz)); use(m, c, { ash: k });
    for (let i = 0; i < n; i++) { const z0 = run * i / n, z1 = run * (i + 1) / n; face([P(-w / 2, up * i / n, z0), P(-w / 2, up * (i + 1) / n, z1), P(w / 2, up * (i + 1) / n, z1), P(w / 2, up * i / n, z0)]); }
    use(side ?? m, c);
    face([P(w / 2, -t, 0), P(w / 2, up - t, run), P(-w / 2, up - t, run), P(-w / 2, -t, 0)].reverse());
    face([P(-w / 2, -t, 0), P(-w / 2, up - t, run), P(-w / 2, up, run), P(-w / 2, 0, 0)]); face([P(w / 2, up - t, run), P(w / 2, -t, 0), P(w / 2, 0, 0), P(w / 2, up, run)]);
    face([P(w / 2, -t, 0), P(-w / 2, -t, 0), P(-w / 2, 0, 0), P(w / 2, 0, 0)]); face([P(-w / 2, up - t, run), P(w / 2, up - t, run), P(w / 2, up, run), P(-w / 2, up, run)]);
  },
  ring({ x, z, r0, r1, a0, a1, y0, y1, t, m, c, steps, ash: k }) {
    place([x, 0, z]); use(m, c, { ash: k });
    const rises = abs(y1 - y0) > 0.01, n = rises && steps !== false ? max(6, round(abs(y1 - y0) / 0.18)) : max(6, ceil(abs(a1 - a0) * r1 / 1.1));
    const at = (r, a, y) => [x + sin(a) * r, y, z + cos(a) * r];
    for (let i = 0; i < n; i++) {
      const a = mix(a0, a1, i / n), b = mix(a0, a1, (i + 1) / n), stepped = rises && steps !== false;
      const ya = stepped ? mix(y0, y1, (y1 > y0 ? i + 1 : i) / n) : mix(y0, y1, i / n), yb = stepped ? ya : mix(y0, y1, (i + 1) / n);
      const la = mix(y0, y1, i / n) - t, lb = mix(y0, y1, (i + 1) / n) - t;
      if (r0 > 0.01) face([at(r0, a, ya), at(r1, a, ya), at(r1, b, yb), at(r0, b, yb)]); else face([at(0, a, ya), at(r1, a, ya), at(r1, b, yb)]);
      if (r0 > 0.01) face([at(r0, b, lb), at(r1, b, lb), at(r1, a, la), at(r0, a, la)]); else face([at(0, a, la), at(r1, b, lb), at(r1, a, la)]);
      face([at(r1, a, la), at(r1, b, lb), at(r1, b, yb), at(r1, a, ya)]);
      if (r0 > 0.01) face([at(r0, b, lb), at(r0, a, la), at(r0, a, ya), at(r0, b, yb)]);
      // Radial then upward gives a normal facing the lower tread on an ascending spiral.
      if (stepped) { const e = y1 > y0 ? a : b, low = y1 > y0 ? mix(y0, y1, i / n) : mix(y0, y1, (i + 1) / n), f = [at(r0, e, low), at(r1, e, low), at(r1, e, ya), at(r0, e, ya)]; face(y1 > y0 ? f : f.reverse()); }
    }
  },
  wall({ p, q, y, h, t, m, c, holes, top, len, yaw, back, ash: k, caps }) {
    place([p[0], y, p[1]], yaw); use(m, c, { ash: k });
    const high = top ? x => { let i = 1; while (i < top.length - 1 && top[i][0] < x) i++; const [xa, ya] = top[i - 1], [xb, yb] = top[i]; return mix(ya, yb, clamp((x - xa) / (xb - xa || 1), 0, 1)); } : () => h;
    const f = t / 2, marks = (top ?? []).map(o => o[0]);
    slices(len, high, holes, (a, b, la, lb, ha, hb) => {
      if (ha - la < 1e-3 && hb - lb < 1e-3) return;
      face([P(a, la, f), P(b, lb, f), P(b, hb, f), P(a, ha, f)]);
    }, marks);
    if (back) use(back.m ?? m, back.c ?? c, { ash: k });
    slices(len, high, holes, (a, b, la, lb, ha, hb) => {
      if (ha - la < 1e-3 && hb - lb < 1e-3) return;
      face([P(b, lb, -f), P(a, la, -f), P(a, ha, -f), P(b, hb, -f)]);
    }, marks);
    use(m, c, { ash: k });
    const ridge = [0, ...marks, len].sort((a, b) => a - b);
    for (let i = 0; i + 1 < ridge.length; i++) if (ridge[i + 1] - ridge[i] > 1e-3) { const a = ridge[i], b = ridge[i + 1]; face([P(a, high(a), f), P(b, high(b), f), P(b, high(b), -f), P(a, high(a), -f)]); }
    if (caps !== false) { face([P(0, 0, -f), P(0, 0, f), P(0, high(0), f), P(0, high(0), -f)]); face([P(len, 0, f), P(len, 0, -f), P(len, high(len), -f), P(len, high(len), f)]); }
    for (const o of holes) {
      const line = outline(o);
      use(m, c);
      for (let i = 0; i + 1 < line.length; i++) { const [xa, ya] = line[i], [xb, yb] = line[i + 1]; if (hypot(xb - xa, yb - ya) > 1e-3) face([P(xa, ya, f), P(xa, ya, -f), P(xb, yb, -f), P(xb, yb, f)]); }
      if (o.sill > 0.02) face([P(o.at - o.w / 2, o.sill, f), P(o.at + o.w / 2, o.sill, f), P(o.at + o.w / 2, o.sill, -f), P(o.at - o.w / 2, o.sill, -f)]);
      if (o.frame !== false) frame(o, line, f, m, c);
      if (o.glass) pane(o, m, c);
      if (o.bars) { use('metal', 0x34363c); const n = max(2, round(o.w / 0.22)); for (let i = 1; i < n; i++) { const x = o.at - o.w / 2 + o.w * i / n; box(x - 0.018, o.sill, -0.02, x + 0.018, headAt(o, x), 0.016); } for (const e of [0.3, 0.68]) box(o.at - o.w / 2, o.sill + o.h * e, -0.03, o.at + o.w / 2, o.sill + o.h * e + 0.05, 0.03); }
      if (o.leaf) leaf(o);
    }
  },
  band({ p, q, y, shape, m, t, c, size, gaps = [], sides = [1, -1] }) {
    const dx = q[0] - p[0], dz = q[1] - p[1], len = hypot(dx, dz), yaw = atan2(-dz, dx);
    place([p[0], y, p[1]], yaw); use(m, c);
    const f = t / 2, form = { plinth: [[0, 0], [0.16, 0], [0.16, 0.42], [0.1, 0.5], [0.1, 0.62], [0, 0.74]],
      string: [[0, -0.12], [0.08, -0.05], [0.11, 0.03], [0.02, 0.12], [0, 0.12]], cornice: [[0, -0.55], [0.06, -0.5], [0.06, -0.34], [0.2, -0.22], [0.24, -0.08], [0.34, -0.04], [0.34, 0.1], [0, 0.16]] }[shape] ?? shape;
    const cuts = [[0, 0], ...gaps.map(g => [g.at - g.w / 2 - 0.2, g.at + g.w / 2 + 0.2]).sort((a, b) => a[0] - b[0]), [len, len]];
    for (const s of sides) for (let i = 0; i + 1 < cuts.length; i++) {
      const a = max(0, cuts[i][1]), b = min(len, cuts[i + 1][0]);
      if (b - a < 0.05) continue;
      const at = x => ({ at: P(x, 0, s * f), u: D(0, 0, s), v: [0, 1, 0] });
      sweep(form.map(([o, u]) => [o * size, u * size]), [at(a), at(b)], { caps: true });
    }
  },
  box({ at, size: [sx, sy, sz], m, c, yaw, tilt = 0, roll = 0, bevel, taper = 1, ash: k, glow: g }) {
    place(at, yaw, tilt, roll); use(m, c, { ash: k, glow: g });
    box(-sx / 2, 0, -sz / 2, sx / 2, sy, sz / 2, bevel ?? min(0.05, min(sx, sy, sz) * 0.16), taper);
  },
  turn({ at, form, m, c, sides, yaw, flat, tilt = 0, roll = 0, ash: k, glow: g }) { place(at, yaw, tilt, roll); use(m, c, { ash: k, glow: g }); lathe(form, sides, flat); },
  pier({ at, h, r, m, c, shafts, yaw, cap }) {
    place(at, yaw); use(m, c, { ash: 0.2 });
    const b = min(1.1, h * 0.14) * clamp(r / 0.5, 0.6, 1.5), k = cap * clamp(r / 0.5, 0.6, 1.6);
    box(-r * 1.42, 0, -r * 1.42, r * 1.42, b * 0.42, r * 1.42, 0.05);
    lathe([[r * 1.36, b * 0.42], [r * 1.36, b * 0.6], [r * 1.2, b * 0.74], [r * 1.24, b * 0.84], [r, b]], 16);
    const top = h - 0.9 * k;
    lathe([[r * 0.86, b], [r * 0.86, top]], 16);
    for (let i = 0; i < shafts; i++) {
      const a = i * TAU / shafts, s = r * (shafts > 5 ? 0.27 : 0.36), o = r * 0.86;
      place([at[0] + sin(a + yaw) * o, at[1], at[2] + cos(a + yaw) * o], 0); lathe([[s, b * 0.9], [s, top]], 7);
    }
    place(at, yaw);
    lathe([[r * 1.12, top - 0.05], [r * 1.2, top + 0.04], [r * 1.08, top + 0.12], [r * 1.16, top + 0.4 * k], [r * 1.52, top + 0.62 * k], [r * 1.6, top + 0.68 * k]], 16);
    box(-r * 1.62, h - 0.24 * k, -r * 1.62, r * 1.62, h, r * 1.62, 0.04);
  },
  // `holes` are openings for a hoist, [x0, z0, x1, z1].
  vault({ r: [x0, z0, x1, z1], y, rise, m, c, rib, ribC, w, holes = [] }) {
    place(); use(m, c, { ash: 0 });
    const n = coarse ? 6 : 14, steps = coarse ? 8 : 18, wx = x1 - x0, wz = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const ax = i => archHeight(wx * (i / n - 0.5), wx, rise * 0.999), az = k => archHeight(wz * (k / n - 0.5), wz, rise * 0.999);
    const at = (i, k) => [x0 + wx * i / n, y + max(ax(i), az(k)), z0 + wz * k / n], open = (x, z, pad) => holes.some(o => x > o[0] - pad && x < o[2] + pad && z > o[1] - pad && z < o[3] + pad);
    for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
      const a = at(i, k), b = at(i + 1, k), d = at(i, k + 1), e = at(i + 1, k + 1), same = (i < n / 2) === (k < n / 2);
      if (open((a[0] + e[0]) / 2, (a[2] + e[2]) / 2, 0.2)) continue;
      if (same) { face([a, b, e]); face([a, e, d]); } else { face([a, b, d]); face([b, e, d]); }
    }
    use(rib, ribC ?? c, { ash: 0 });
    const form = coarse ? [[-w / 2, 0.1], [-w * 0.36, -0.2], [w * 0.36, -0.2], [w / 2, 0.1]] : [[-w / 2, 0.1], [-w / 2, -0.12], [-w * 0.24, -0.2], [0, -0.32], [w * 0.24, -0.2], [w / 2, -0.12], [w / 2, 0.1]];
    const along = (p, q, high) => {
      const dir = unit([q[0] - p[0], 0, q[1] - p[1]]), side = [dir[2], 0, -dir[0]]; let path = [];
      for (let i = 0; i <= steps; i++) {
        if (open(mix(p[0], q[0], i / steps), mix(p[1], q[1], i / steps), 0.1)) { if (path.length > 1) sweep(form, path); path = []; continue; }
        const t = i / steps, e = 0.004, pt = s => [mix(p[0], q[0], s), y + high(s), mix(p[1], q[1], s)];
        const tan = unit(sub(pt(min(1, t + e)), pt(max(0, t - e))));
        path.push({ at: pt(t), u: side, v: unit(cross(tan, side)) });
      }
      if (path.length > 1) sweep(form, path);
    };
    const diag = s => archHeight((s - 0.5) * wx, wx, rise);
    along([x0, z0], [x1, z1], diag); along([x0, z1], [x1, z0], diag);
    place([cx, y + rise - 0.42, cz]); lathe([[0, 0], [w * 0.7, 0.06], [w * 0.86, 0.2], [w * 0.5, 0.36]], 10);
  },
  arch({ p, q, y, rise, m, c, w, d }) {
    const dx = q[0] - p[0], dz = q[1] - p[1], span = hypot(dx, dz), dir = [dx / span, 0, dz / span], side = [dir[2], 0, -dir[0]];
    place(); use(m, c, { ash: 0.1 });
    const form = coarse ? [[-w / 2, d * 0.5], [-w / 2, -d * 0.4], [w / 2, -d * 0.4], [w / 2, d * 0.5]] : [[-w / 2, d * 0.5], [-w / 2, -d * 0.2], [-w * 0.32, -d * 0.24], [-w * 0.24, -d * 0.5], [w * 0.24, -d * 0.5], [w * 0.32, -d * 0.24], [w / 2, -d * 0.2], [w / 2, d * 0.5]];
    const path = [], half = span / 2, k = (rise * rise - half * half) / span, big = half + k, end = atan2(rise, k), n = coarse ? 4 : 10;
    const add = (x, h, nx, ny) => path.push({ at: [p[0] + dir[0] * x, y + h, p[1] + dir[2] * x], u: side, v: [dir[0] * nx, ny, dir[2] * nx] });
    for (let i = 0; i <= n; i++) { const a = end * i / n; add(half + k - big * cos(a), big * sin(a), -cos(a), sin(a)); }
    for (let i = n; i >= 0; i--) { const a = end * i / n; add(half - k + big * cos(a), big * sin(a), cos(a), sin(a)); }
    sweep(form, path, { closed: true });
  },
  roof({ r: [x0, z0, x1, z1], y, h, m, c, along, eave, hip, wall, wallC, ash: k }) {
    const turn = along === 'x', cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, half = (turn ? z1 - z0 : x1 - x0) / 2, len = (turn ? x1 - x0 : z1 - z0) / 2, drop = h * eave / half, t = 0.16;
    place([cx, y, cz], turn ? PI / 2 : 0); use(m, c, { ash: k ?? 0.8 });
    const e = half + eave, l = len + eave * 0.7, rl = l - hip;
    for (const s of [-1, 1]) {
      const f = [P(s * e, -drop, s * l), P(s * e, -drop, -s * l), P(0, h, -s * rl), P(0, h, s * rl)];
      face(f); use('plank', 0x6f5d4e, { ash: 0 }); face([P(s * e, -drop - t, -s * l), P(s * e, -drop - t, s * l), P(0, h - t, s * rl), P(0, h - t, -s * rl)]);
      use('timber', 0x6a584a); face([P(s * e, -drop - t, s * l), P(s * e, -drop - t, -s * l), P(s * e, -drop, -s * l), P(s * e, -drop, s * l)]); use(m, c, { ash: k ?? 0.8 });
      if (hip > 0.05) face([P(-s * e, -drop, s * l), P(s * e, -drop, s * l), P(0, h, s * rl)]);
      else {
        use('timber', 0x6a584a);
        for (const g of [-1, 1]) { const q = [P(g * e, -drop - t * 1.5, s * l), P(0, h - t * 1.5, s * l), P(0, h + 0.04, s * l), P(g * e, -drop + 0.04, s * l)]; face(g * s > 0 ? q : [q[1], q[0], q[3], q[2]]); }
        if (wall) { use(wall, wallC); const q = [P(-half, 0, s * len), P(half, 0, s * len), P(0, h - 0.05, s * len)]; face(s > 0 ? q : [q[1], q[0], q[2]]); }
        use(m, c, { ash: k ?? 0.8 });
      }
    }
    use('metal', 0x5b5f68); tube([P(0, h + 0.02, -rl), P(0, h + 0.02, rl)], 0.09, 6);
  },
  rail({ p, q, kind, c, h, m }) {
    const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], run = hypot(dx, dz), yaw = atan2(-dz, dx), slope = dy / (run || 1);
    const bar = (y0, y1, half, bevel = 0.02) => {
      const o = [[half, y0], [half, y1 - bevel], [half - bevel, y1], [-half + bevel, y1], [-half, y1 - bevel], [-half, y0]].map(([a, b]) => [a, b]);
      place(p, yaw); sweep(o.reverse(), [{ at: P(0, 0, 0), u: D(0, 0, 1), v: [0, 1, 0] }, { at: P(run, dy, 0), u: D(0, 0, 1), v: [0, 1, 0] }], { closed: true, caps: true });
    };
    const spot = x => [p[0] + dx * x / run, p[1] + slope * x, p[2] + dz * x / run];
    if (kind === 'iron') {
      use('metal', c ?? 0x3c4048); bar(0.1, 0.15, 0.022, 0.008); bar(h - 0.12, h - 0.06, 0.026, 0.01);
      if (coarse) { const n = max(2, round(run / 0.5)); for (let i = 0; i <= n; i++) { place(spot(run * i / n), yaw); box(-0.024, 0.05, -0.024, 0.024, h + 0.08, 0.024); } return; }
      const n = max(2, round(run / 0.15));
      for (let i = 0; i <= n; i++) { const post = i % 14 === 0 || i === n; place(spot(run * i / n), yaw); post ? lathe([[0.045, 0], [0.045, h + 0.02], [0.07, h + 0.05], [0.02, h + 0.12], [0.05, h + 0.18], [0, h + 0.3]], 6) : lathe([[0.012, 0.05], [0.012, h - 0.02], [0.028, h + 0.02], [0, h + 0.12]], 4); }
      return;
    }
    if (kind === 'timber') {
      use(m ?? 'timber', c ?? 0x7d6450); bar(h - 0.14, h - 0.02, 0.05); bar(h * 0.46, h * 0.54, 0.04);
      const n = max(1, round(run / 1.7)); for (let i = 0; i <= n; i++) { place(spot(run * i / n), yaw); box(-0.07, -0.1, -0.07, 0.07, h + 0.05, 0.07, 0.015); }
      return;
    }
    use(m ?? 'ashlar', c, { ash: 0.7 });
    if (kind === 'parapet' || kind === 'merlon') {
      const top = kind === 'merlon' ? h * 0.62 : h - 0.14; bar(0, top, 0.2, 0.01); bar(top, top + 0.14, 0.27, 0.05);
      if (kind === 'merlon') { const n = max(1, round(run / 1.8)); for (let i = 0; i < n; i++) { place(spot(run * (i + 0.5) / n), yaw); box(-0.5, top + 0.14, -0.2, 0.5, h + 0.55, 0.2, 0.04); box(-0.56, h + 0.55, -0.27, 0.56, h + 0.68, 0.27, 0.05); } }
      return;
    }
    bar(0, 0.16, 0.19, 0.03); bar(h - 0.17, h, 0.2, 0.05);
    const posts = max(1, round(run / 3.4));
    for (let i = 0; i <= posts; i++) { place(spot(run * i / posts), yaw); box(-0.23, -0.02, -0.23, 0.23, h + 0.06, 0.23, 0.035); if (kind === 'stone') lathe([[0.26, h + 0.06], [0.28, h + 0.12], [0.12, h + 0.2], [0.17, h + 0.3], [0.15, h + 0.42], [0, h + 0.5]], 8); }
    for (let j = 0; j < posts; j++) {
      const from = run * j / posts + 0.23, room = run / posts - 0.46;
      if (kind === 'gothic') {
        const n = max(1, round(room / 0.72));
        for (let i = 0; i < n; i++) { const x = from + room * (i + 0.5) / n, s = spot(x), wide = room / n; place([s[0], s[1], s[2]], yaw); quatrefoil(0, 0.16 + (h - 0.33) / 2, min(wide, h - 0.33) * 0.42, 0.075, true); if (i) box(-wide / 2 - 0.035, 0.1, -0.05, -wide / 2 + 0.035, h - 0.12, 0.05, 0.02); }
      } else {
        const n = max(1, round(room / 0.36));
        for (let i = 0; i < n; i++) { place(spot(from + room * (i + 0.5) / n), yaw); if (coarse) box(-0.075, 0.15, -0.075, 0.075, h - 0.17, 0.075); else lathe([[0.1, 0.15], [0.1, 0.22], [0.055, 0.28], [0.115, 0.42], [0.1, 0.52], [0.05, 0.72], [0.09, h - 0.24], [0.1, h - 0.17]], 7); }
      }
    }
  },
  heap({ x, y, z, rx, h, rz, m, c, seed, yaw, rough, on = 'cobble', inside }) {
    // A drift of ash is the ground itself with more and more ash on it, so its edge never shows.
    const soft = m === 'ash'; place([x, y, z], yaw); use(soft ? on : m, soft ? 0xb0aeb0 : c, { spare: inside ? 6 : 0 });
    const under = i => { ash = soft ? round(255 * clamp((1 - i / rings) * 1.9, 0, 1)) : 160; };
    const rings = coarse ? 4 : 7, n = coarse ? 10 : 20, first = S.n, wob = a => 1 + rough * (0.4 * sin(a * 2 + seed) + 0.3 * sin(a * 3 + seed * 2.1) + 0.2 * sin(a * 5 + seed * 0.7));
    const hi = (px, pz) => { const d = min(1, hypot(px / rx, pz / rz)); return h * (cos(d * PI) * 0.5 + 0.5) * (1 + rough * 0.6 * sin(px * 2.3 / max(1, rx * 0.4) + seed) * cos(pz * 2.7 / max(1, rz * 0.4) + seed * 1.7)); };
    for (let i = 0; i <= rings; i++) for (let k = 0; k <= n; k++) {
      under(i);
      const a = k * TAU / n, d = (i / rings) ** 0.85, px = sin(a) * rx * d * mix(1, wob(a), d), pz = cos(a) * rz * d * mix(1, wob(a), d), e = 0.08;
      const lift = i === rings ? -0.06 : hi(px, pz), nn = unit([(hi(px - e, pz) - hi(px + e, pz)) / (2 * e), 1, (hi(px, pz - e) - hi(px, pz + e)) / (2 * e)]), at = P(px, lift, pz);
      vertex(at, D(...nn), at[0] / L.size, -at[2] / L.size);
    }
    for (let i = 0; i < rings; i++) for (let k = 0; k < n; k++) { const q = first + i * (n + 1) + k, w = n + 1; tri(q, q + w, q + w + 1); tri(q, q + w + 1, q + 1); }
  },
  rocks({ x, y, z, r, n, m, c, size, seed }) {
    const rnd = seeded(1 + abs(round(seed * 977)) % 2147483000);
    use(m, c, { ash: 0.6 });
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, d = sqrt(rnd()) * r, s = size * (0.35 + rnd() * rnd() * 1.6);
      place([x + sin(a) * d, y - s * 0.12, z + cos(a) * d], rnd() * TAU, (rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.7);
      box(-s * (0.4 + rnd() * 0.25), 0, -s * (0.35 + rnd() * 0.2), s * (0.4 + rnd() * 0.25), s * (0.35 + rnd() * 0.45), s * (0.35 + rnd() * 0.2), s * 0.13, 0.72 + rnd() * 0.25);
    }
  },
  cliff({ line, y0, y1, m, c, out, seed }) {
    place(); use(m, c, { ash: 0.8 });
    const top = typeof y1 === 'function' ? y1 : () => y1, pts = [], rows = max(2, ceil((top(...line[0]) - y0) / 2.6));
    for (let i = 0; i + 1 < line.length; i++) { const [ax, az] = line[i], [bx, bz] = line[i + 1], n = max(1, ceil(hypot(bx - ax, bz - az) / 2.8)); for (let k = 0; k < n; k++) pts.push([mix(ax, bx, k / n), mix(az, bz, k / n)]); }
    pts.push(line.at(-1));
    const wave = (a, b) => sin(a * 0.31 + seed) * 0.5 + sin(a * 0.83 + b * 0.6 + seed * 2) * 0.32 + sin(b * 1.3 - a * 0.4 + seed) * 0.28 + sin(a * 2.1 + b * 1.7) * 0.16;
    const grid = pts.map(([px, pz], i) => {
      const [ax, az] = pts[max(0, i - 1)], [bx, bz] = pts[min(pts.length - 1, i + 1)], l = hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l;
      return Array.from({ length: rows + 1 }, (_, k) => { const f = k / rows, push = k === rows ? 0 : out * (0.55 + 0.6 * wave(px + pz, f * rows)) * (1 - f * 0.55); return [px + nx * push, mix(y0, top(px, pz), f) + (k && k < rows ? wave(pz * 1.7 + px, k * 2.2) * 0.6 : 0), pz + nz * push]; });
    });
    for (let i = 0; i + 1 < grid.length; i++) for (let k = 0; k < rows; k++) { const a = grid[i][k], b = grid[i + 1][k], d = grid[i + 1][k + 1], e = grid[i][k + 1]; (i + k) % 2 ? (face([a, b, d]), face([a, d, e])) : (face([a, b, e]), face([b, d, e])); }
  },
  cloth({ p, q, drop, c, m, tail, sag, crest }) {
    place(); use(m, c, { ash: 0.15, spare: crest ?? 0 });
    const nx = coarse ? 3 : 6, ny = coarse ? 4 : 8, width = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), side = unit([q[0] - p[0], 0, q[2] - p[2]]), n = [side[2], 0, -side[0]];
    for (const s of [1, -1]) {
      const first = S.n;
      for (let i = 0; i <= nx; i++) for (let k = 0; k <= ny; k++) {
        const u = i / nx, v = k / ny, cut = tail === 'point' ? 1 - 0.28 * abs(u - 0.5) * 2 : tail === 'swallow' ? 0.76 + 0.24 * abs(u - 0.5) * 2 : tail === 'torn' ? 0.7 + 0.3 * abs(sin(u * 17 + p[0])) : 1, d = drop * v * cut;
        const fold = sin(u * PI * 3 + p[0]) * 0.05 * v * min(1, width);
        vertex([mix(p[0], q[0], u) + n[0] * (fold + s * 0.006), mix(p[1], q[1], u) - sin(u * PI) * sag - d, mix(p[2], q[2], u) + n[2] * (fold + s * 0.006)], [n[0] * s, 0.12, n[2] * s], u * width / L.size, -d / L.size, v * 0.9);
      }
      for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) { const a = first + i * (ny + 1) + k, w = ny + 1; s < 0 ? (tri(a, a + 1, a + w + 1), tri(a, a + w + 1, a + w)) : (tri(a, a + w + 1, a + 1), tri(a, a + w, a + w + 1)); }
    }
  },
  rope({ p, q, sag, r, m, c, n, sway }) { place(); use(m, c, { ash: 0.1 }); tube(Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [mix(p[0], q[0], t), mix(p[1], q[1], t) - sag * 4 * t * (1 - t), mix(p[2], q[2], t)]; }), r, 5, sway ? t => sin(t * PI) * sway : undefined); },
  chain({ p, q, sag, size, c, sway = 0 }) {
    const at = t => [mix(p[0], q[0], t), mix(p[1], q[1], t) - sag * 4 * t * (1 - t), mix(p[2], q[2], t)];
    use('metal', c ?? 0x4b4f58, { ash: 0.15 });
    if (coarse) { place(); tube(Array.from({ length: sag ? 9 : 2 }, (_, i, k = i / (sag ? 8 : 1)) => at(k)), size * 0.17, 3, sway ? t => sin(t * PI) * sway : undefined); return; }
    let len = 0; for (let i = 0; i < 20; i++) len += hypot(...sub(at((i + 1) / 20), at(i / 20)));
    const n = max(1, round(len / (size * 0.74)));
    for (let i = 0; i < n; i++) {
      const a = at(i / n), b = at((i + 1) / n), d = unit(sub(b, a)), m = at((i + 0.5) / n), s0 = unit(cross(d, abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), u0 = cross(s0, d), s = i % 2 ? s0 : u0, u = cross(s, d);
      const pts = [], r = size * 0.27, half = size * 0.27, first = S.n, w = size * 0.085, around = 10, ring = 4, k = sin((i + 0.5) / n * PI) * sway;
      for (let j = 0; j < around; j++) { const e = j * TAU / around, x = cos(e) * r, y = sin(e) * r + (sin(e) > 0 ? half : -half); pts.push([x, y, cos(e), sin(e)]); }
      for (const [x, y, nx, ny] of pts) for (let j = 0; j < ring; j++) {
        const e = j * TAU / ring + 0.785, o = cos(e), g = sin(e), nn = [s[0] * nx * o + d[0] * ny * o + u[0] * g, s[1] * nx * o + d[1] * ny * o + u[1] * g, s[2] * nx * o + d[2] * ny * o + u[2] * g];
        vertex([m[0] + s[0] * x + d[0] * y + nn[0] * w, m[1] + s[1] * x + d[1] * y + nn[1] * w, m[2] + s[2] * x + d[2] * y + nn[2] * w], nn, j / ring, y, k);
      }
      for (let g = 0; g < around; g++) for (let j = 0; j < ring; j++) { const a1 = first + g * ring + j, b1 = first + g * ring + (j + 1) % ring, c1 = first + (g + 1) % around * ring + (j + 1) % ring, d1 = first + (g + 1) % around * ring + j; tri(a1, c1, b1); tri(a1, d1, c1); }
    }
  },
  tree({ x, y, z, h, seed, c }) {
    const rnd = seeded(seed * 7919 + 17);
    place(); use('timber', c ?? 0x6f6259, { ash: 0.5 });
    const grow = (p, d, len, r, deep) => {
      const pts = [p]; let q = p, dir = d; const n = deep > 3 ? 7 : 4;
      for (let i = 0; i < n; i++) { dir = unit([dir[0] + (rnd() - 0.5) * 0.55, dir[1] + (rnd() - 0.45) * 0.4, dir[2] + (rnd() - 0.5) * 0.55]); q = [q[0] + dir[0] * len / n, q[1] + dir[1] * len / n, q[2] + dir[2] * len / n]; pts.push(q); }
      if (!coarse || deep > 0) tube(pts, t => r * (1 - t * 0.62), deep > 3 ? 9 : deep > 1 ? 5 : 3);
      if (deep <= 0) return;
      const kids = deep > 3 ? 5 : 3;
      for (let i = 0; i < kids; i++) { const f = 0.42 + 0.58 * (i + rnd() * 0.5) / kids, at = pts[min(n, max(1, round(f * n)))], a = rnd() * TAU; grow(at, unit([dir[0] * 0.5 + sin(a) * 0.9, 0.55 + rnd() * 0.4, dir[2] * 0.5 + cos(a) * 0.9]), len * (0.56 + rnd() * 0.16), r * (1 - f * 0.62) * 0.62, deep - 1); }
    };
    grow([x, y - 0.3, z], [0.05, 1, 0.03], h * 0.5, h * 0.045, 4);
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + rnd(); tube([[x, y + 0.4, z], [x + sin(a) * h * 0.06, y + 0.18, z + cos(a) * h * 0.06], [x + sin(a) * h * 0.16, y - 0.12, z + cos(a) * h * 0.16]], t => h * 0.03 * (1 - t * 0.7), 5); }
  },
  // Stone tracery of a wheel window. The glass itself is hung behind it.
  rose({ at, r, yaw, tilt = 0, m, c, spokes = 12 }) {
    place(at, yaw, tilt); use(m, c, { ash: 0.1 });
    const ring = (rad, w, d, n = 48) => sweep((coarse ? [[w / 2, -d], [w / 2, d], [-w / 2, d], [-w / 2, -d]] : [[w / 2, -d], [w / 2, d * 0.5], [w * 0.2, d], [-w * 0.2, d], [-w / 2, d * 0.5], [-w / 2, -d]]).reverse(), Array.from({ length: (coarse ? n /= 2 : n) + 1 }, (_, i) => { const a = -i * TAU / n; return { at: P(cos(a) * rad, sin(a) * rad, 0), u: D(cos(a), sin(a), 0), v: D(0, 0, 1) }; }), { closed: true });
    ring(r + 0.22, 0.6, 0.55); ring(r + 0.62, 0.3, 0.8); ring(r * 0.94, 0.16, 0.2); ring(r * 0.3, 0.26, 0.24, 24); ring(r * 0.16, 0.14, 0.18, 16);
    for (let i = 0; i < spokes; i++) {
      const a = i * TAU / spokes, mid = a + PI / spokes, x = cos(a), y = sin(a);
      sweep([[0.09, 0], [0, 0.2], [-0.09, 0], [0, -0.2]].reverse(), [r * 0.3, r * 0.92].map(d => ({ at: P(x * d, y * d, 0), u: D(-y, x, 0), v: D(0, 0, 1) })), { closed: true });
      quatrefoil(cos(mid) * r * 0.77, sin(mid) * r * 0.77, r * 0.155, 0.13);
    }
  },
  // The low roof of an aisle, leaning on the wall behind it.
  lean({ p, q, z1, m, c }) {
    place(); use(m, c, { ash: 0.8 });
    const z0 = p[2], f = [[p[0], p[1], z1], [p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1]];
    face(p[0] > q[0] ? f : f.reverse());
  },
  flyer({ pts, top: [a, b], w, m, c }) {
    place(); use(m, c, { ash: 0.6 });
    const high = x => mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])) + 0.1, h = w / 2, flip = b[0] < a[0];
    const put = (...f) => face(flip ? f.reverse() : f);
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, y0, z] = pts[i], [x1, y1] = pts[i + 1];
      put([x0, y0, z + h], [x1, y1, z + h], [x1, high(x1), z + h], [x0, high(x0), z + h]); put([x1, y1, z - h], [x0, y0, z - h], [x0, high(x0), z - h], [x1, high(x1), z - h]);
      put([x0, y0, z - h], [x1, y1, z - h], [x1, y1, z + h], [x0, y0, z + h]); put([x0, high(x0), z + h * 1.4], [x1, high(x1), z + h * 1.4], [x1, high(x1), z - h * 1.4], [x0, high(x0), z - h * 1.4]);
    }
  },
  // A house nobody will ever reach: walls, roof, and panes laid on the surface.
  shell({ at, w, d, h, rise, down, yaw, seed, lit, m, c }) {
    const rnd = seeded(seed + 1), x = w / 2, z = d / 2;
    place(at, yaw); use(m, c, { ash: 0.4 });
    const walls = [[-x, z, x, z], [x, z, x, -z], [x, -z, -x, -z], [-x, -z, -x, z]];
    for (const [ax, az, bx, bz] of walls) face([P(ax, 0, az), P(bx, 0, bz), P(bx, h, bz), P(ax, h, az)]);
    use('brick', 0x5d5b63); for (const [ax, az, bx, bz] of walls) face([P(ax, -down, az), P(bx, -down, bz), P(bx, 0, bz), P(ax, 0, az)]);
    use(m, c, { ash: 0.4 });
    face([P(-x, h, z), P(x, h, z), P(0, h + rise, z)]); face([P(x, h, -z), P(-x, h, -z), P(0, h + rise, -z)]);
    use('slate', [0xffffff, 0xd3d8e4, 0xe4dede][floor(rnd() * 3)], { ash: 0.9 });
    const e = 0.45, drop = rise * e / x;
    face([P(x + e, h - drop, z + e), P(x + e, h - drop, -z - e), P(0, h + rise, -z - e), P(0, h + rise, z + e)]); face([P(-x - e, h - drop, -z - e), P(-x - e, h - drop, z + e), P(0, h + rise, z + e), P(0, h + rise, -z - e)]);
    use('brick', 0x9a9498); box(x * 0.3, h + rise * 0.3, -0.5, x * 0.3 + 0.9, h + rise * 1.12, 0.4);
    for (let y = 1.4; y < h - 1; y += 2.9) for (const s of [1, 0]) for (let i = 0; i < 3; i++) {
      const on = rnd() < lit, u = (i - 1) * (s ? w : d) * 0.3;
      if (!on && rnd() < 0.4) continue;
      use('glass', on ? 0xffb560 : 0x2c3850, { glow: on ? 1.5 : 0.03, spare: 9 });
      const g = 0.3, t = 1.15, f = s ? [P(u - g, y, z + 0.03), P(u + g, y, z + 0.03), P(u + g, y + t, z + 0.03), P(u - g, y + t, z + 0.03)] : [P(x + 0.03, y, u + g), P(x + 0.03, y, u - g), P(x + 0.03, y + t, u - g), P(x + 0.03, y + t, u + g)];
      face(f);
    }
  },
  // Sloping ground given by a height for every point.
  land({ r: [x0, z0, x1, z1], high, m, c, step = 9, ash: k = 1, shore, inside }) {
    place(); use(m, c, { ash: k, spare: inside ? 6 : 0 });
    const nx = max(1, round((x1 - x0) / step)), nz = max(1, round((z1 - z0) / step)), at = (i, j) => { const x = mix(x0, x1, i / nx), z = shore ? mix(shore(x), z1, j / nz) : mix(z0, z1, j / nz); return [x, high(x, z), z]; };
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = at(i, j), b = at(i + 1, j), d = at(i, j + 1), e = at(i + 1, j + 1); face([d, e, b]); face([d, b, a]); }
  },
  flame({ at, size, c = 0xffc070 }) { place(at); use('glass', c, { glow: 6, spare: 8 }); lathe([[0, -size], [size * 0.42, -size * 0.35], [size * 0.3, size * 0.4], [0, size * 1.5]], 5); },
  fire() {},
  glass({ p, q, y, h, c, glow: g, rise, style }) {
    const dx = q[0] - p[0], dz = q[1] - p[1], len = hypot(dx, dz);
    place([p[0], y, p[1]], atan2(-dz, dx)); lead({ at: len / 2, w: len, h, sill: 0, rise, flat: !rise }, c, g, style, 0);
  },
};

// A moulded surround for an opening, on both faces of the wall.
function frame(o, line, f, m, c) {
  const wide = o.frameW ?? clamp(o.w * 0.11, 0.1, 0.34), out = o.frameD ?? wide * 0.55;
  use(o.frameM ?? m, o.frameC ?? c, { ash: 0.2 });
  const form = coarse ? [[wide, -0.02], [wide * 0.8, out * 0.7], [wide * 0.15, out * 0.8], [0, -0.02]] : [[wide, -0.02], [wide, out * 0.3], [wide * 0.7, out * 0.62], [wide * 0.5, out * 0.5], [wide * 0.42, out * 0.92], [wide * 0.2, out], [0, out * 0.55], [0, -0.02]];
  for (const s of o.frame === 'front' ? [1] : [1, -1]) {
    const path = line.filter((k, i) => !i || hypot(k[0] - line[i - 1][0], k[1] - line[i - 1][1]) > 1e-3).map(([x, y, nx, ny]) => ({ at: P(x, y, s * f), u: D(nx * (abs(nx * ny) > 0.4 && archRise(o) <= 0 ? 1.414 : 1), ny * (abs(nx * ny) > 0.4 && archRise(o) <= 0 ? 1.414 : 1), 0), v: D(0, 0, s) }));
    sweep(form, path);
  }
  if (o.sill > 0.3 && o.ledge !== false) for (const s of [1, -1]) box(o.at - o.w / 2 - wide * 1.2, o.sill - 0.16, s > 0 ? f - 0.02 : -f - out - 0.1, o.at + o.w / 2 + wide * 1.2, o.sill + 0.02, s > 0 ? f + out + 0.1 : -f + 0.02, 0.03);
}
// Leaded glass with stone tracery in front of it.
function pane(o, m, c) {
  const g = o.glass === true ? {} : o.glass;
  lead(o, g.c ?? 0xffb56a, g.glow ?? 1, g.style ?? 0, 0);
  if (o.w < 0.95 || g.plain) return;
  use(m, c, { ash: 0 });
  const n = max(2, round(o.w / clamp(o.w / 3, 0.62, 1.5))), r = archRise(o), spring = o.sill + o.h - r, one = o.w / n, bar = clamp(o.w * 0.035, 0.05, 0.15), x0 = o.at - o.w / 2, low = spring - (r > 0 ? one * 0.1 : 0);
  for (let i = 1; i < n; i++) { const x = x0 + one * i; box(x - bar / 2, o.sill, -bar * 0.8, x + bar / 2, r > 0 ? low : o.sill + o.h, bar * 0.8, bar * 0.3); }
  if (o.h > 2.6) { const y = o.sill + (spring - o.sill) * 0.5; box(x0, y - bar / 2, -bar * 0.6, x0 + o.w, y + bar / 2, bar * 0.6, bar * 0.25); }
  if (r <= 0 || coarse) return;
  const rod = pts => sweep([[bar / 2, 0], [0, bar * 0.8], [-bar / 2, 0], [0, -bar * 0.8]].reverse(), pts, { closed: true });
  for (let i = 0; i < n; i++) {
    const mid = x0 + one * (i + 0.5), rise = one * 0.8, k = (rise * rise - one * one / 4) / one, big = one / 2 + k, end = atan2(rise, k), pts = [];
    for (let j = 0; j <= 5; j++) { const a = end * j / 5; pts.push({ at: P(mid + k - big * cos(a), low + big * sin(a), 0), u: D(-cos(a), sin(a), 0), v: D(0, 0, 1) }); }
    for (let j = 5; j >= 0; j--) { const a = end * j / 5; pts.push({ at: P(mid - k + big * cos(a), low + big * sin(a), 0), u: D(cos(a), sin(a), 0), v: D(0, 0, 1) }); }
    rod(pts);
  }
  const eye = min(r * 0.3, o.w * 0.2);
  if (eye > 0.22) quatrefoil(o.at, spring + r * 0.56, eye, bar);
}
// `at`, `w`, `h`, `sill` of the opening, filled with panes. The shader draws the lead.
function lead(o, c, g, style, z) {
  use('glass', c, { glow: g, spare: style, ash: 0 });
  const n = archRise(o) > 0 ? coarse ? 6 : 12 : 1;
  for (let i = 0; i < n; i++) {
    const a = o.at - o.w / 2 + o.w * i / n, b = o.at - o.w / 2 + o.w * (i + 1) / n, ha = headAt(o, a), hb = headAt(o, b);
    const uv = (x, y) => [x - o.at, y - o.sill];
    face([P(a, o.sill, z + 0.012), P(b, o.sill, z + 0.012), P(b, hb, z + 0.012), P(a, ha, z + 0.012)], false, [uv(a, o.sill), uv(b, o.sill), uv(b, hb), uv(a, ha)]);
    face([P(b, o.sill, z - 0.012), P(a, o.sill, z - 0.012), P(a, ha, z - 0.012), P(b, hb, z - 0.012)], false, [uv(b, o.sill), uv(a, o.sill), uv(a, ha), uv(b, hb)]);
  }
}
function quatrefoil(x, y, r, bar, light = false) {
  const ring = (cx, cy, rad, from, to, n) => sweep([[bar / 2, 0], [0, bar * 0.8], [-bar / 2, 0], [0, -bar * 0.8]].reverse(), Array.from({ length: n + 1 }, (_, i) => { const a = mix(from, to, i / n); return { at: P(cx + cos(a) * rad, cy + sin(a) * rad, 0), u: D(cos(a), sin(a), 0), v: D(0, 0, 1) }; }).reverse(), { closed: true });
  if (coarse) { ring(x, y, r * 0.9, 0, TAU, 6); return; }
  ring(x, y, r, 0, TAU, light ? 12 : 20);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; ring(x + cos(a) * r * 0.46, y + sin(a) * r * 0.46, r * 0.42, a - 2.1, a + 2.1, light ? 5 : 8); }
}
// A shut door: planks, iron straps, a ring.
function leaf(o) {
  const k = o.leaf === true ? {} : o.leaf, n = max(3, round(o.w / 0.24)), z = k.z ?? 0;
  use(k.m ?? 'timber', k.c ?? 0x6a5444);
  for (let i = 0; i < n; i++) { const a = o.at - o.w / 2 + o.w * i / n, b = a + o.w / n; box(a + 0.006, o.sill, z - 0.05, b - 0.006, min(headAt(o, a + 0.01), headAt(o, b - 0.01)) - 0.01, z + 0.05, 0.012); }
  use('metal', 0x3a3c43);
  for (const e of [0.16, 0.62]) for (const s of [-1, 1]) box(o.at - o.w / 2 + 0.04, o.sill + o.h * e, z + s * 0.055 - 0.014, o.at + o.w / 2 - 0.04, o.sill + o.h * e + 0.085, z + s * 0.055 + 0.014, 0.01);
}

// Extra shapes used in one place only can be registered by the quarter that needs them.
export const tools = { use, place, P, D, box, face, lathe, sweep, tube, quatrefoil, vertex, tri, unit, cross, sub };
export function extend(more) { Object.assign(parts, more); }

// Group by who can see it and where it is, then cut everything. Returns transferable arrays.
export function build(list, { cell = 44, only } = {}) {
  const sinks = new Map();
  for (const rough of [false, true]) {
    for (const item of list) {
      const never = item.tag === 'far' || item.tag === 'sky' || item.tag === 'rim'; if (only && !only(item) || rough && (item.fine || never)) continue; // Trim is not seen from far away at all, and nobody will ever stand beside the rest.
      coarse = rough || never;
      const at = where(item), wide = item.tag === 'far' || item.tag === 'rim' ? cell * 4 : cell, key = [item.tag, item.fine ? 1 : 0, floor(at[0] / wide), floor(at[1] / wide)].join('|');
      let s = sinks.get(key);
      if (!s) sinks.set(key, s = new Sink());
      S = s;
      if (!parts[item.k]) throw Error('No mason for ' + item.k);
      parts[item.k](item);
    }
    if (!rough) for (const s of sinks.values()) s.close = s.i;
  }
  coarse = false;
  // `close` is how many of the corners belong to the careful cut. The rough one follows it.
  return [...sinks].map(([key, s]) => { const [tag, isFine] = key.split('|'); return { tag, fine: isFine === '1', close: s.close, ...s.done() }; });
}
function where(i) {
  if (i.at) return [i.at[0], i.at[2]];
  if (i.r?.length === 4) return [(i.r[0] + i.r[2]) / 2, (i.r[1] + i.r[3]) / 2];
  if (i.x != null) return [i.x, i.z];
  if (i.line) return i.line[i.line.length >> 1];
  const p = i.p ?? i.a, q = i.q ?? i.b;
  return p.length === 3 ? [(p[0] + q[0]) / 2, (p[2] + q[2]) / 2] : [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
}
