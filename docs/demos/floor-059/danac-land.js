// The lie of the land around Danac: level inside the walls, rolling downs of grass outside, the valley in the north. No drawing.
// Feet, grass, trees and the drawn ground all use it. The town's coordinates: x east, z south, metres.
import { ELM, OUTPOST, VILLAGE } from './danac-outside.js';

const WALLS = { x0: -78, x1: 138, z1: 36 };
export const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Long downs, one behind the other. */
const downs = (x, z) => 3.6 + 2.7 * Math.sin(x * 0.046 + z * 0.028 + 0.4) + 2.1 * Math.sin(z * 0.071 - x * 0.024 + 1.1) + 1.0 * Math.sin(x * 0.105 + 1.3 * Math.sin(z * 0.05));
/** The gentler slope in the west, into which the canyon is cut (canyon-rock.js stands on it). */
const west = (x, z) => (z > 36 ? (Math.sin(x * 0.025) * 1.4 + Math.cos((z - 80) * 0.03) * 2.2 + 2.4) * ease(36, 74, z) : 0);
function raw(x, z) {
  const out = Math.hypot(Math.max(0, WALLS.x0 - x, x - WALLS.x1), Math.max(0, z - WALLS.z1)), k = ease(-28, -64, x);
  return (downs(x, z) * ease(2, 34, out) * (1 - k) + west(x, z) * k) * ease(-92, -56, z);
}
// Where something stands, the ground is level: within r, running out to R
const PADS = [{ ...ELM, r: 4, R: 24 }, { ...OUTPOST, r: 5, R: 13 }, ...VILLAGE.places, ...VILLAGE.barns.map(([x, z, , , w]) => ({ x, z, r: w > 6 ? 8.5 : 5, R: w > 6 ? 22 : 15 })), ...VILLAGE.mills.map(([x, z]) => ({ x, z, r: 6, R: 16 }))].map((p) => ({ y: raw(p.x, p.z), ...p }));

export function groundHeight(x, z) {
  if (z < -94) { const t = Math.min(1, (-94 - z) / 26); return -32 * t * t; }
  let h = raw(x, z);
  for (const p of PADS) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.R) h += (p.y - h) * ease(p.R, p.r, d); }
  return h;
}
/** 0–1: sunlit yellow-green or deeper green, in long drifts. */
export const drift = (x, z) => 0.5 + 0.3 * Math.sin(x * 0.037 + 1.7 * Math.sin(z * 0.023)) + 0.2 * Math.sin(z * 0.09 - x * 0.031 + 2);
