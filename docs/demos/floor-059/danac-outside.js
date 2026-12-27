// What lies outside the walls of Danac: the plain with its farms and mills, the Quiet Elm, Soren's outpost, the mouth of the Shear-Wind
// Canyon and the roads between them and the two gates. No drawing. The town's coordinates: x east, z south, metres.
/** The ground the town page draws itself; beyond it danac-horizon.js goes on. */
export const YARD = { x0: -190, x1: 190, z0: -190, z1: 380 };
/** Where one can walk outside the walls, all of it no safe zone: the plain in the south and a strip in the west. */
export const OPEN = [{ x0: -150, x1: 170, z0: 38, z1: 335 }, { x0: -150, x1: -80, z0: -90, z1: 38 }];
// The elm, the outpost and the canyon lie together at the far end of the plain: from the south gate one passes mills and farms for 200 m,
// and behind the elm the forest begins
export const ELM = { x: 6, z: 246 };
export const OUTPOST = { x: -78, z: 220 }, SOREN = { x: -72.6, z: 221.5 }, VEIN = { x: -87, z: 224 }, KITE = { x: -70, z: 216 };
export const MOUTH = { x: -96, z: 238 }; // where the canyon begins (canyon-rules.js)
export const ISLE_POST = { x: 166, z: 64.4 }; // the signpost where one sets out for the parasol island (island.html)
export const WEST_GATE = { x: -74, z: 4 };
// The first is the high road of yellow earth: out of the south gate, over the plain, close past the elm and on into the forest
export const PATHS = [
  [[0, 36], [0, 62], [-9, 92], [-6, 122], [8, 152], [6, 186], [-5, 218], [-4, 232], [-1, 244], [2, 258], [4, 272], [0, 296], [3, 350]],
  [[-1, 244], [-8, 255], [-26, 254], [-42, 241], [-66, 233], [-82, 236], [-100, 238]], // elm – canyon
  [[-74, 4], [-92, 9], [-104, 30], [-108, 70], [-103, 108], [-96, 150], [-82, 190], [-68, 214], [-66, 233]], // west gate – outpost
  [[1, 137], [16, 140], [40, 143], [66, 132], [86, 116], [101, 104]], // high road – the three houses
  [[76, 124], [92, 134], [106, 146], [116, 150]], // on to the church
  [[101, 104], [102, 86], [112, 76], [138, 70], [166, 66]], // towards the parasol island
  [[-7.5, 107], [-28, 112], [-56, 108], [-84, 112], [-103, 108]] // high road – the western lane
].map(round);
export const ROAD_HALF = [2.5, 1.5, 1.2, 1.5, 1, 1, 1.2]; // half the width of each
// The country round the town, after the anime: white walls and red roofs. Only the three gabled houses stand wall to wall; the church, the
// works, the farms and the mills lie evenly over the whole plain, one or two to a place. [x, z, rot, kind, w, d]; rot: 0 looks to +z
export const VILLAGE = {
  church: { x: 126, z: 150, rot: -Math.PI / 2 }, factory: { x: 70, z: 82, rot: -Math.PI / 2, w: 19, d: 9 },
  houses: [[113, 91.6, -1.57, 'row', 7, 7.8], [113, 100, -1.57, 'row', 7, 7.8], [113, 108.4, -1.57, 'row', 7, 7.8],
    [145, 128, -1.2, 'cottage', 8, 7], // the priest's
    [19, 78, -1.3, 'cottage', 8.2, 7], [28.5, 86, -0.4, 'cottage', 7.8, 7], // by the high road
    [-36, 78, 0.2, 'cottage', 8.4, 7.2], [-46, 71, 0.7, 'cottage', 8, 7],
    [-86, 78, 1.2, 'cottage', 8, 7], [-80, 89, 2, 'cottage', 7.6, 6.8],
    [-24, 160, 1.4, 'cottage', 8.4, 7.2], [148, 262, -1.5, 'cottage', 8, 7],
    [46, 168, -0.6, 'cottage', 8, 7], [55, 176, -1.9, 'cottage', 8.4, 7],
    [-126, 134, 1.3, 'cottage', 8, 7], [-134, 124, 0.6, 'cottage', 8.2, 7]],
  // What belongs to the farms: a big barn of planks, or a small granary on stone feet that keeps the mice out. [x, z, rot, kind, w, d]; its door looks to +z
  barns: [[-116, 120, 0.4, 'barn', 9, 13], [-49, 163, 1.4, 'barn', 9, 13], [62, 160, -0.5, 'granary', 5, 4.2], [128, 258, 1.2, 'barn', 9, 13], [43, 73, 0.2, 'granary', 5, 4.2], [-20, 68, -0.4, 'barn', 9, 13], [-66, 96, 0.3, 'granary', 5, 4.2], [152, 142, 0, 'barn', 9, 13]],
  // The level ground of each place: within r, running out to R
  places: [{ x: 111, z: 100, r: 15, R: 42 }, { x: 126, z: 150, r: 11, R: 24 }, { x: 145, z: 128, r: 7, R: 19 }, { x: 70, z: 82, r: 11, R: 24 }, { x: 23.5, z: 82, r: 12, R: 24 }, { x: -41, z: 74.5, r: 12, R: 26 }, { x: -83, z: 83.5, r: 12, R: 24 }, { x: -24, z: 160, r: 7, R: 20 }, { x: 148, z: 262, r: 7, R: 20 }, { x: 50.5, z: 172, r: 12, R: 24 }, { x: -130, z: 129, r: 12, R: 24 }],
  // Eleven of the twelve windmills of the town; the third and largest stands inside it (danac-city.js). The numbers are those of MILLS there.
  /** Fields of ripe wheat, one by each farm: x, z, rot, w (along the rows), d. */
  fields: [[-126, 153, 0, 34, 22], [-24, 180, 0, 34, 22], [35, 191, -0.35, 34, 22], [148, 281, 0, 34, 20], [18, 103, -0.35, 28, 18], [-64, 64, 0.8, 34, 22], [-80, 125, 0, 28, 18], [150, 163, 0.1, 30, 18]],
  mills: [[-122, -12], /* 2 */ [152, 210], [-54, 186], [44, 214], [40, 112], /* 6 */ [152, 92], [-134, 54], [84, 162], [112, 190], /* 10 */ [-52, 134], [98, 246]]
};
/** The mills out here face the wind, west-south-west (as rotation.y). */
export const MILL_FACING = -1.178;
/** Low walls of loose stone. The first runs in a bow behind the elm. */
export const DRYSTONE = [
  [[13, 221], [18, 230], [20.5, 240], [20, 250], [17, 258]], [[20, 274], [27, 280], [39, 284], [50, 284]], [[-14, 261], [-24, 264], [-34, 262]],
  [[50, 99], [60, 101], [74, 99]], [[-56, 88], [-44, 91], [-30, 90]], [[60, 190], [70, 187], [78, 180]], [[-120, 88], [-128, 96], [-138, 98]], [[120, 226], [130, 230], [142, 228]]
].map(round);
/** Fences of two rails beside the high road: metres to one side of its middle (minus = west), from z to z. */
export const FENCES = [[4.1, 44, 72], [-4.1, 44, 90], [4.1, 158, 184], [-4.1, 122, 146], [4.1, 200, 236], [-4.1, 198, 234], [4.1, 267, 290], [-4.1, 261, 290]].map(([off, from, to]) => {
  const line = PATHS[0], out = []; let left = 0;
  for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / d, tz = (b[1] - a[1]) / d; for (; left < d; left += 2.6) { const x = a[0] + tx * left + tz * off, z = a[1] + tz * left - tx * off; if (z > from && z < to) out.push([x, z]); } left -= d; }
  return out;
});
/** Is (x, z) in a field, or within `more` metres of one? */
export const inField = (x, z, more = 0) => VILLAGE.fields.some(([fx, fz, rot, w, d]) => { const c = Math.cos(rot), s = Math.sin(rot), dx = x - fx, dz = z - fz; return Math.abs(dx * c - dz * s) < w / 2 + more && Math.abs(dx * s + dz * c) < d / 2 + more; });
/** Stacks of straw beside the doors of the barns. */
export const STACKS = VILLAGE.barns.flatMap(([x, z, rot, kind, w, d]) => (kind === 'barn' ? [[w / 2 + 2, d / 2 - 1.5, 1.5], [w / 2 + 1.7, d / 2 - 4.6, 1.15]] : [[w / 2 + 1.9, 0.6, 1.2]]).map(([a, b, r]) => ({ x: x + a * Math.cos(rot) + b * Math.sin(rot), z: z - a * Math.sin(rot) + b * Math.cos(rot), r })));
/** Solid things out here, as boxes: {x, z, rot, w, d, top}. */
export const outsideBoxes = () => {
  const run = (line, d, top) => line.slice(1).map((b, i) => { const a = line[i], dx = b[0] - a[0], dz = b[1] - a[1]; return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, rot: Math.atan2(-dz, dx), w: Math.hypot(dx, dz) + 0.1, d, top }; });
  const c = VILLAGE.church; return [...DRYSTONE.flatMap((l) => run(l, 0.6, 1)), ...FENCES.flatMap((l) => run(l, 0.2, 1.1)), ...[...VILLAGE.houses, ...VILLAGE.barns].map(([x, z, rot, , w, d]) => ({ x, z, rot, w, d, top: 9 })), { ...c, w: 10.4, d: 14, top: 12 }, { ...VILLAGE.factory, top: 5 }];
};
export const outsideCircles = () => [...ELMS.map(([x, z, s]) => ({ x, z, r: 1.25 * s })), ...VILLAGE.mills.map(([x, z]) => ({ x, z, r: 5 })), ...STACKS];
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
/** The great elms that stand scattered over the plain; the Quiet Elm is one of them. In the south they close up into the edge of the forest. x, z, size */
export const ELMS = (() => {
  const out = [[ELM.x, ELM.z, 1]], roll = (n) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1, near = (x, z, list, d) => list.some(([a, b]) => Math.hypot(x - a, z - b) < d);
  const free = (x, z) => !(x < -80 && z > 180) && !onPath(x, z, 4) && !inField(x, z, 5) && !near(x, z, VILLAGE.houses, 13) && !near(x, z, VILLAGE.barns, 14) && !near(x, z, VILLAGE.mills, 15) && !near(x, z, [[VILLAGE.church.x, VILLAGE.church.z], [VILLAGE.factory.x, VILLAGE.factory.z]], 19) && !near(x, z, [[OUTPOST.x, OUTPOST.z], [SOREN.x, SOREN.z]], 12) && !near(x, z, DRYSTONE.flat(), 4) && !near(x, z, FENCES.flat(), 3);
  for (let i = 0; i < 7; i++) for (let k = 0; k < 5; k++) { const n = i * 9 + k + 3, x = -132 + i * 47 + 26 * (roll(n) - 0.5), z = 64 + k * 48 + 26 * (roll(n + 70) - 0.5); if (free(x, z) && !near(x, z, out, 24)) out.push([x, z, 0.68 + 0.28 * roll(n + 140)]); }
  for (let i = 0; i < 24; i++) { const x = -72 + (i % 12) * 21 + 8 * (roll(i + 210) - 0.5), z = (i < 12 ? 302 : 324) + 9 * (roll(i + 250) - 0.5); if (free(x, z)) out.push([x, z, 0.72 + 0.28 * roll(i + 290)]); }
  return out;
})();
export const ROCK = MOUTH.z - 58; // from here on, west of x = -91, the hills of the canyon rise
/** Keeps someone who came from (x0, z0) to p where one may walk. mouth(x, z): half the width of the canyon's way in there. */
export function keepIn(p, x0, z0, mouth) {
  const [plain] = OPEN; p.x = Math.min(plain.x1, Math.max(plain.x0, p.x)); p.z = Math.min(plain.z1, Math.max(-116.5, p.z));
  if (p.x > 130 && p.z < 42) { if (z0 >= 42) p.z = 42; else p.x = 130; } // behind the east wall
  if (p.x < -76) p.z = Math.max(p.z, OPEN[1].z0); else if (p.z < -94 && Math.abs(p.x) > 17.2) p.x = Math.sign(p.x) * 17.2; // the causeway of the overlook
  if (p.x < -91 && p.z > ROCK) { // rock, but for the canyon's mouth
    if (x0 < -91 && z0 <= ROCK) { p.z = ROCK; return; }
    p.x = Math.max(p.x, MOUTH.x - 3); const w = mouth(p.x, p.z), z = Math.min(MOUTH.z + w, Math.max(MOUTH.z - w, p.z)); if (x0 < -91) p.z = z; else if (z !== p.z) p.x = -91;
  }
}
