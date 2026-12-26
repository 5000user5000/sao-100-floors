// What lies outside the walls of Danac on the side of the Quiet Elm: Soren's outpost, the mouth of the Shear-Wind Canyon and the
// footpaths between them, the elm and the two gates. No drawing. The town's coordinates: x east, z south, metres.
export const ELM = { x: 6, z: 86 };
export const OUTPOST = { x: -78, z: 60 }, SOREN = { x: -72.6, z: 61.5 }, VEIN = { x: -87, z: 64 }, KITE = { x: -70, z: 56 };
export const MOUTH = { x: -96, z: 78 }; // where the canyon begins (canyon-rules.js)
export const WEST_GATE = { x: -74, z: 4 };
// The first is the high road of yellow earth: out of the south gate and close past the elm, on into the south
export const PATHS = [
  [[0, 36], [0, 47], [-5, 58], [-4, 72], [-1, 84], [2, 98], [4, 112], [0, 136]],
  [[-1, 84], [-8, 95], [-26, 94], [-42, 81], [-66, 73], [-82, 76], [-100, 78]], // elm – canyon
  [[-74, 4], [-84, 9], [-87, 24], [-80, 42], [-68, 54], [-66, 73]] // west gate – outpost
].map(round);
export const ROAD_HALF = [2.5, 1.5, 1.2]; // half the width of each
function round(line) { // corners cut twice
  for (let k = 0; k < 3; k++) line = line.flatMap((p, i) => { const q = line[i + 1]; return q ? [...(i ? [] : [p]), [p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]] : [p]; });
  return line;
}
/** Metres from (x, z) to the middle of road n. */
const off = (n, x, z) => { let best = Infinity; const line = PATHS[n]; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], dx = b[0] - a[0], dz = b[1] - a[1], k = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); best = Math.min(best, Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k)); } return best; };
const inTown = (x, z) => z < 33 && x > -71;
/** Is (x, z) on a road, or within `more` metres of its edge? */
export const onPath = (x, z, more = 0.4) => !inTown(x, z) && PATHS.some((_, n) => off(n, x, z) < ROAD_HALF[n] + more);
/** How much the trodden earth of a road lies above the meadow: feet and drawing both use it. */
export const roadLift = (x, z) => (inTown(x, z) ? 0 : 0.06 * Math.max(...PATHS.map((_, n) => Math.min(1, Math.max(0, (1.35 - off(n, x, z) / ROAD_HALF[n]) / 0.35)))));
