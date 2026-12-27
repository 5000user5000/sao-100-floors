// What lies outside the walls of Danac on the side of the Quiet Elm: Soren's outpost, the mouth of the Shear-Wind Canyon and the
// footpaths between them, the elm and the two gates. No drawing. The town's coordinates: x east, z south, metres.
export const ELM = { x: 6, z: 86 };
export const OUTPOST = { x: -78, z: 60 }, SOREN = { x: -72.6, z: 61.5 }, VEIN = { x: -87, z: 64 }, KITE = { x: -70, z: 56 };
export const MOUTH = { x: -96, z: 78 }; // where the canyon begins (canyon-rules.js)
export const ISLE_POST = { x: 128, z: 66.4 }; // the signpost where one sets out for the parasol island (island.html)
export const WEST_GATE = { x: -74, z: 4 };
// The first is the high road of yellow earth: out of the south gate and close past the elm, on into the south
export const PATHS = [
  [[0, 36], [0, 47], [-5, 58], [-4, 72], [-1, 84], [2, 98], [4, 112], [0, 136]],
  [[-1, 84], [-8, 95], [-26, 94], [-42, 81], [-66, 73], [-82, 76], [-100, 78]], // elm – canyon
  [[-74, 4], [-84, 9], [-87, 24], [-80, 42], [-68, 54], [-66, 73]], // west gate – outpost
  [[2, 98], [12, 106], [30, 107], [52, 100], [74, 97], [102, 95]], // elm – the three houses
  [[102, 95], [100, 80], [99, 66], [103, 57.5]], // on to the church
  [[99.5, 72], [108, 71], [118, 69.5], [128, 68]] // towards the parasol island
].map(round);
export const ROAD_HALF = [2.5, 1.5, 1.2, 1.5, 1, 1]; // half the width of each
// The country round the town, after the anime: white walls and red roofs. Only the three gabled houses stand wall to wall; the church, the
// works and the farms lie scattered over the plain, one or two to a place. [x, z, rot, kind, w, d]; rot: 0 looks to +z
export const VILLAGE = {
  church: { x: 112, z: 57, rot: -Math.PI / 2 }, factory: { x: 57, z: 61, rot: -Math.PI / 2, w: 19, d: 9 },
  houses: [[113, 84, -1.57, 'row', 7, 7.8], [113, 92.4, -1.57, 'row', 7, 7.8], [113, 100.8, -1.57, 'row', 7, 7.8],
    [124.5, 47, -1.2, 'cottage', 8, 7], // the priest's
    [15, 122, -1.3, 'cottage', 8.2, 7], [24.5, 130, -0.4, 'cottage', 7.8, 7], // by the high road in the south
    [-19, 76, 0.2, 'cottage', 8.4, 7.2], [-29, 69, 0.7, 'cottage', 8, 7], // on the way to the canyon
    [-72, 106, 1.2, 'cottage', 8, 7], [-66, 117, 2, 'cottage', 7.6, 6.8],
    [166, 84, -1.5, 'cottage', 8.4, 7.2], [175, 92, -2.2, 'cottage', 8, 7], [160, 16, -1.2, 'cottage', 8, 7], [168, 7, -1.9, 'cottage', 8.4, 7], [-12, 172, 0.4, 'cottage', 8, 7], [-2, 180, -0.5, 'cottage', 8.2, 7]], // out of reach
  // The level ground of each place: within r, running out to R
  places: [{ x: 111, z: 92.4, r: 15, R: 32 }, { x: 117, z: 54.5, r: 16, R: 24 }, { x: 57, z: 61, r: 11, R: 22 }, { x: 19.5, z: 126, r: 12, R: 24 }, { x: -25, z: 73, r: 11.5, R: 27, y: 5.6 }, { x: -69, z: 111.5, r: 12, R: 24 }, { x: 170.5, z: 88, r: 12, R: 24 }, { x: 164, z: 11.5, r: 12, R: 24 }, { x: -7, z: 176, r: 13, R: 26 }],
  // Eleven of the twelve windmills of Danac; the third and largest stands in the town (danac-city.js). The numbers are those of MILLS there.
  mills: [[-83, -12], /* 2 */ [168, 116], [-36, 160], [28, 168], [60, 121], /* 6 */ [176, 30], [158, -36], [80, 57], [145, 108], /* 10 */ [-44, 126], [184, -4]]
};
/** The mills out here face the wind, west-south-west (as rotation.y). */
export const MILL_FACING = -1.178;
/** Low walls of loose stone. The first runs in a bow behind the elm. */
export const DRYSTONE = [
  [[13, 61], [18, 70], [20.5, 80], [20, 90], [17, 98]], [[20, 114], [27, 120], [39, 124], [50, 124]], [[-14, 101], [-24, 104], [-34, 102]], [[34, 74], [44, 71], [56, 74]]
].map(round);
/** Fences of two rails beside the high road: metres to one side of its middle (minus = west), from z to z. */
export const FENCES = [[4.1, 41, 76], [-4.1, 41, 74], [4.1, 107, 130], [-4.1, 101, 130]].map(([off, from, to]) => {
  const line = PATHS[0], out = []; let left = 0;
  for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / d, tz = (b[1] - a[1]) / d; for (; left < d; left += 2.6) { const x = a[0] + tx * left + tz * off, z = a[1] + tz * left - tx * off; if (z > from && z < to) out.push([x, z]); } left -= d; }
  return out;
});
/** The great elms that stand scattered over the plain; the Quiet Elm is one of them. x, z, size */
export const ELMS = [[ELM.x, ELM.z, 1], [-30, 50, 0.86], [33, 60, 0.94], [44, 90, 0.8], [-20, 114, 0.95], [-46, 106, 0.78], [54, 111, 0.72], [74, 112, 0.84], [-52, 60, 0.7], [30, 116, 0.68], [90, 124, 0.9], [46, 48, 0.7], [128, 74, 0.6], [-8, 142, 0.9], [58, 146, 1], [146, 88, 0.95], [150, 2, 0.8], [-60, 140, 0.9]];
/** Solid things out here, as boxes: {x, z, rot, w, d, top}. */
export const outsideBoxes = () => {
  const run = (line, d, top) => line.slice(1).map((b, i) => { const a = line[i], dx = b[0] - a[0], dz = b[1] - a[1]; return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, rot: Math.atan2(-dz, dx), w: Math.hypot(dx, dz) + 0.1, d, top }; });
  const c = VILLAGE.church; return [...DRYSTONE.flatMap((l) => run(l, 0.6, 1)), ...FENCES.flatMap((l) => run(l, 0.2, 1.1)), ...VILLAGE.houses.map(([x, z, rot, , w, d]) => ({ x, z, rot, w, d, top: 9 })), { ...c, w: 10.4, d: 14, top: 12 }, { ...VILLAGE.factory, top: 5 }];
};
export const outsideCircles = () => [...ELMS.map(([x, z, s]) => ({ x, z, r: 1.25 * s })), ...VILLAGE.mills.map(([x, z]) => ({ x, z, r: 5 }))];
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
