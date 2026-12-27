// The parasol island east of Danac: its shape, where one may walk, the two way-stones, the path and the trees. No drawing.
// Same coordinates as the town; heights are metres above the ground the island stands on. danac-horizon.js draws the same shape from afar.
// The anime never says how one gets up there: the stones are this project's own idea.
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ISLE = { x: 462, z: 40, R: 124, H: 92, seed: 1 };
/** The outline, as a factor of R, in the direction a. */
export const rim = (a, seed = ISLE.seed) => 1 + 0.07 * Math.sin(a * 2 + seed) + 0.035 * Math.sin(a * 5 + seed * 2) + 0.018 * Math.sin(a * 13);
/** The top from the rim to the middle: [share of R, share of H]. */
export const TOP = [[1, 0.99], [0.985, 1.003], [0.9, 1.012], [0.75, 1.03], [0.55, 1.07], [0.35, 1.115], [0.15, 1.14], [0.001, 1.145]];
/** How far the foot stands south of the middle, as a share of R. */
export const LEAN = 0.24;
export const WALK = 0.98; // one may go up to this share of the way to the rim
export const COLUMN = { x: ISLE.x, z: ISLE.z + LEAN * ISLE.R, r: 13, out: 38 }; // the foot; r: solid, out: how far one may go from it
const at = (x, z) => [ISLE.x + x, ISLE.z + z];
export const RUIN = { x: ISLE.x + 22, z: ISLE.z + 10, r: 9 };
export const WAY = [at(-98, -5), at(-84, 6), at(-68, 11), at(-52, 3), at(-36, -5), at(-20, 2), at(-6, 13), at(8, 13), at(22, 10)];
// For the shared travel module (S29): stone, and where one arrives
export const STONES = [
  { id: 'foot', name: '島下路石', stone: [COLUMN.x - 17, COLUMN.z], arrive: [COLUMN.x - 19.4, COLUMN.z], open: true },
  { id: 'top', name: '島上路石', stone: at(-103, -8), arrive: at(-100.4, -7), open: true }
];
export const START = [COLUMN.x - 35, COLUMN.z]; // the path from Danac ends here

/** 0 in the middle of the top, 1 at the rim. */
export function share(x, z) { const dx = x - ISLE.x, dz = z - ISLE.z; return Math.hypot(dx, dz) / (ISLE.R * rim(Math.atan2(dz, dx))); }
function bare(x, z) {
  const s = Math.min(1, share(x, z)); let i = 1; while (i < TOP.length - 1 && TOP[i][0] > s) i++;
  const [r0, h0] = TOP[i - 1], [r1, h1] = TOP[i], h = h0 + (h1 - h0) * clamp((s - r0) / (r1 - r0));
  return ISLE.H * h + ease(0.98, 0.85, s) * (0.7 * Math.sin(x * 0.11 + 1) * Math.cos(z * 0.09) + 0.3 * Math.sin(x * 0.23 - z * 0.19));
}
const LEVEL = [{ ...RUIN, y: bare(RUIN.x, RUIN.z) }, { x: STONES[1].stone[0], z: STONES[1].stone[1], r: 3, y: bare(...STONES[1].stone) }];
export function topHeight(x, z) { let h = bare(x, z); for (const p of LEVEL) h += (p.y - h) * ease(p.r + 9, p.r + 1, Math.hypot(x - p.x, z - p.z)); return h; }
/** Metres to the middle of the path on the top. */
export function offWay(x, z) { let best = Infinity; for (let i = 1; i < WAY.length; i++) { const [a, b] = [WAY[i - 1], WAY[i]], dx = b[0] - a[0], dz = b[1] - a[1], k = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); best = Math.min(best, Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k)); } return best; }
/** Moves p back to where one may be. up: on the island, else at its foot. */
export function hold(p, up) {
  if (up) { const s = share(p.x, p.z); if (s > WALK) { p.x = ISLE.x + (p.x - ISLE.x) * WALK / s; p.z = ISLE.z + (p.z - ISLE.z) * WALK / s; } return; }
  const dx = p.x - COLUMN.x, dz = p.z - COLUMN.z, d = Math.hypot(dx, dz) || 1, k = clamp(d, COLUMN.r, COLUMN.out) / d; p.x = COLUMN.x + dx * k; p.z = COLUMN.z + dz * k;
}
/** Trees {x, z, size}: tall in the middle and towards the south, scrub (size < 0.4, no trunk to walk into) at the rim. */
export const TREES = Array.from({ length: 300 }, (_, i) => {
  const a = i * 2.39996 + 0.35 * Math.sin(i * 7.7), r = 0.93 * Math.sqrt((i + 0.5) / 300), x = ISLE.x + Math.cos(a) * r * ISLE.R * rim(a), z = ISLE.z + Math.sin(a) * r * ISLE.R * rim(a), tall = clamp(1 - Math.hypot(Math.cos(a) * r, Math.sin(a) * r - 0.22) / 0.85);
  return { x, z, size: (0.16 + 1.25 * tall) * (0.8 + 0.35 * Math.abs(Math.sin(i * 7.3))), turn: (i * 1.3) % TAU };
}).filter((t) => offWay(t.x, t.z) > (t.size < 0.4 ? 3.2 : 5) && Math.hypot(t.x - RUIN.x, t.z - RUIN.z) > RUIN.r + 5 && Math.hypot(t.x - STONES[1].stone[0], t.z - STONES[1].stone[1]) > 9);
