// The wind-worn road from Danac's north-east gate to the Windspine Spire: its course, rocks, huts and wolves. No drawing here.
// Same coordinates as the town and danac-horizon.js. The wind of the floor comes from the west-south-west (map.yaml: 247.5°).
import { blocked, createNav, createPack } from './wolf-rules.js';

export const WIND = { x: Math.sin(67.5 * Math.PI / 180), z: -Math.cos(67.5 * Math.PI / 180) }; // where it blows to
const HALF = 27; // half the width one can walk in
export const ROAD = {
  half: HALF, path: [[141, -83], [170, -80], [204, -104], [214, -142], [196, -176], [208, -212], [246, -222], [288, -235]],
  door: [292.7, -240.5], // in the foot of the spire, 58 m from its axis
  huts: [{ x: 203, z: -124, open: 1 }, { x: 190, z: -190, open: 1 }, { x: 250, z: -210, open: 1 }], // open: side of the entrance along z
  gust: { calm: 7, warn: 1.5, blow: 6 },
  wolves: [
    { post: [[206, -106], [216, -140], [200, -170], [184, -160], [198, -140]] },
    { post: [[222, -184], [196, -202], [206, -232], [230, -236], [238, -204]] },
    { post: [[268, -240], [262, -216], [282, -224]] }
  ]
};
const dist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], k = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return [Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k), k]; };
/** Distance from the middle of the road, and how far along it (0–1). */
export function onRoad(x, z) {
  let best = 1e9, at = 0, run = 0, total = 0; const P = ROAD.path, L = P.slice(1).map((q, i) => Math.hypot(q[0] - P[i][0], q[1] - P[i][1])); for (const l of L) total += l;
  for (let i = 0; i + 1 < P.length; i++) { const [d, k] = dist(x, z, P[i], P[i + 1]); if (d < best) { best = d; at = (run + k * L[i]) / total; } run += L[i]; }
  return { d: best, at, total };
}
ROAD.length = onRoad(...ROAD.path[0]).total;

/** The gusts of the plateau. A gust drowns footsteps, and carries scent further. */
export function gustAt(t) {
  const { calm, warn, blow } = ROAD.gust, all = calm + warn + blow, k = ((t % all) + all) % all;
  return k < calm ? { power: 0.35, phase: 'calm', left: calm - k } : k < calm + warn ? { power: 0.35 + 0.65 * (k - calm) / warn, phase: 'warn', left: calm + warn - k } : { power: Math.min(1, (all - k) / 0.8 + 0.35), phase: 'blow', left: all - k };
}

function dice(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Yardangs: ridges that the wind has cut, long in its direction, blunt and high at the windward end. */
export const ROCKS = (() => {
  const roll = dice(5959), out = [], ok = (x, z, l, pad) => { for (let s = -0.5; s <= 0.5; s += 0.25) { const X = x + WIND.x * l * s, Z = z + WIND.z * l * s; if (onRoad(X, Z).d < pad || ROAD.huts.some((h) => Math.hypot(X - h.x, Z - h.z) < 6.5) || Math.hypot(X - ROAD.door[0], Z - ROAD.door[1]) < 9 || Math.hypot(X - 330, Z + 285) < 56 || X < 142) return false; } return true; };
  const add = (x, z, long, wide, high) => { if (!ok(x, z, long, 4.2 + wide / 2) || out.some((r) => Math.hypot(r.x - x, r.z - z) < (r.long + long) * 0.4)) return; out.push({ x, z, long, wide, high, seed: roll() }); };
  for (let i = 0; i < 900 && out.length < 58; i++) { // on the way itself
    const k = Math.floor(roll() * (ROAD.path.length - 1)), a = ROAD.path[k], b = ROAD.path[k + 1], f = roll(), side = (roll() < 0.5 ? -1 : 1) * (6 + 20 * roll()), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    add(a[0] + (b[0] - a[0]) * f - (b[1] - a[1]) / L * side, a[1] + (b[1] - a[1]) * f + (b[0] - a[0]) / L * side, 7 + 8 * roll(), 2.4 + 1.8 * roll(), 2.6 + 2.6 * roll());
  }
  const near = out.length;
  for (let i = 0; i < 1500 && out.length < near + 60; i++) { const x = 140 + 190 * roll(), z = -290 + 250 * roll(), d = onRoad(x, z).d; if (d > HALF + 4 && d < HALF + 34) add(x, z, 14 + 14 * roll(), 5 + 4 * roll(), 7 + 7 * roll()); } // and tall ones on both sides
  return out;
})();
/** Each ridge as squares along its axis, for collisions, sight and scent. */
export const rockRects = (r) => { const n = Math.max(2, Math.ceil(r.long / r.wide)), out = []; for (let i = 0; i < n; i++) { const s = ((i + 0.5) / n - 0.5) * r.long * 0.92, w = r.wide * (0.92 - 0.42 * i / n) / 2 + 0.25, x = r.x + WIND.x * s, z = r.z + WIND.z * s, l = r.long / n / 2; out.push({ x0: x - Math.max(w, l), x1: x + Math.max(w, l), z0: z - w - l * 0.38, z1: z + w + l * 0.38 }); } return out; };
/** The three walls of a hut, 4 m wide and 3.4 m deep. */
export const hutRects = (h) => [{ x0: h.x - 2.4, x1: h.x - 1.9, z0: h.z - 1.8, z1: h.z + 1.8 }, { x0: h.x + 1.9, x1: h.x + 2.4, z0: h.z - 1.8, z1: h.z + 1.8 }, { x0: h.x - 2.4, x1: h.x + 2.4, z0: h.z - h.open * 1.8 - 0.25, z1: h.z - h.open * 1.8 + 0.25 }];
export const roadSafe = (x, z) => ROAD.huts.some((h) => Math.abs(x - h.x) < 1.9 && Math.abs(z - h.z) < 1.8) || Math.hypot(x - ROAD.door[0], z - ROAD.door[1]) < 5.5 || Math.hypot(x - ROAD.path[0][0], z - ROAD.path[0][1]) < 9;

let map = null; // the way through the rocks never changes
export function createRoad() {
  const walls = [...ROCKS.filter((r) => onRoad(r.x, r.z).d < HALF + 12).flatMap(rockRects), ...ROAD.huts.flatMap(hutRects)]; let time = 0;
  const pack = createPack({
    wolves: ROAD.wolves, walls, windAt: () => ({ x: WIND.x, z: WIND.z, power: gustAt(time).power }), safe: roadSafe,
    nav: map ??= createNav({ x0: 140, z0: -262, x1: 316, z1: -52, cell: 2, free: (x, z) => onRoad(x, z).d < HALF && !roadSafe(x, z) && !blocked(x, z, x, z, walls, 0.8) })
  });
  return { ...pack, get wolves() { return pack.wolves; }, get time() { return time; }, update(dt, p) { time += dt; return pack.update(dt, p); } };
}
