// The land beyond the walkable part of floor 59, and the Windspine Spire that stands on it and carries floor 60. Drawn by the
// town, the spire and the boss room, so that the ground meets the dome in all of them. Nothing here can be walked on.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MILL_FACING, MOUTH, VILLAGE, YARD } from './danac-outside.js';
import { ISLE, LEAN, TOP, rim } from './island-rules.js';

const HALF = 190, FAR = 1700, TAU = Math.PI * 2, MID = { x: (YARD.x0 + YARD.x1) / 2, z: (YARD.z0 + YARD.z1) / 2, w: (YARD.x1 - YARD.x0) / 2, d: (YARD.z1 - YARD.z0) / 2 }; // MID: middle and half sides of the town's ground; FAR: how far the hills go
/** Where the spire stands, seen from the town: north-east (map.yaml windspine-spire), nearer than on the map. */
export const SPIRE = { x: 330, z: -285, deck: 208, ceiling: 246, dome: 310 };

const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const waves = (x, z) => Math.sin(x * 0.0061 + 1.3) * Math.cos(z * 0.0053 - 0.4) + 0.55 * Math.sin(x * 0.0127 - z * 0.0093 + 2.1) + 0.3 * Math.cos(x * 0.021 + z * 0.026);
const downs = (x, z) => Math.sin(x * 0.031 + 0.9 * Math.sin(z * 0.017)) * Math.cos(z * 0.036 - x * 0.012);
/** Sharp crests with valleys between: the high mountains at the rim. */
const crests = (x, z) => { const a = 1 - Math.abs(Math.sin(x * 0.0041 + 1.2 * Math.sin(z * 0.0029) + 0.5)), b = 1 - Math.abs(Math.sin(z * 0.0047 + 0.9 * Math.sin(x * 0.0035) + 2)), c = 1 - Math.abs(Math.sin(x * 0.013 + z * 0.011)); return 0.62 * Math.max(a, b) ** 1.6 + 0.24 * a * b + 0.14 * c; };
/** The grass of the downs. */
export const MEADOW = 0x64883a;

/** near(x, z): height of the ground at the edge it joins. */
export function landHeight(x, z, near) {
  const cx = Math.min(YARD.x1, Math.max(YARD.x0, x)), cz = Math.min(YARD.z1, Math.max(YARD.z0, z)), out = Math.hypot(x - cx, z - cz), r = Math.hypot(x, z);
  const hills = 24 * waves(x, z) + 14 + 9 * downs(x, z) * ease(760, 420, r) + 245 * ease(520, 1160, r) * (0.2 + 0.8 * crests(x, z)), level = near(cx, cz);
  const h = level + (hills - level) * ease(20, 330, out);
  return h + (-8 - h) * ease(150, 60, Math.hypot(x - SPIRE.x, z - SPIRE.z)); // level ground for the spire
}

/** near: see above; without it the middle is filled too. y: height of the town's ground in this scene. centre: what lies at the origin.
 *  eye: how high above the town one looks from; carve(x, z): how far to let the land down where a page draws finer ground itself; fine: more rings of the land, metres outside the town; parasols: which islands. High up the land ends below the horizon, and mist fills what is between. */
export function buildHorizon(scene, { near = null, y = 0, centre = { x: 0, z: 0 }, spire = true, eye = 0, carve = null, parasols = PARASOLS, fine = null } = {}) {
  const group = new THREE.Group(), flat = near ?? (() => 0), N = 240, p = [], c = [], index = [], low = new THREE.Color(MEADOW), high = new THREE.Color(0x5f7358), rock = new THREE.Color(0x59616a), tint = new THREE.Color();
  const rings = near ? [-3, 0, 14, 34, 60, 95, 140, 195, 260, 340, 430, 540, 640, 740, 840, 940, 1040, 1150, 1270, 1450] : [-189, -120, -60, 0, 34, 80, 140, 200, 270, 350, 440, 550, 650, 750, 850, 950, 1050, 1160, 1280, 1450];
  if (fine) { rings.push(...fine); rings.sort((a, b) => a - b); }
  for (const [j, d] of rings.entries()) for (let i = 0; i <= N; i++) {
    const a = i / N * TAU, square = 1 / Math.max(Math.abs(Math.cos(a)) / MID.w, Math.abs(Math.sin(a)) / MID.d), round = ease(0, 500, d), r = (square + (290 - square) * round) * (d < 0 ? (HALF + d) / HALF : 1) + Math.max(0, d);
    const x = MID.x + Math.cos(a) * Math.min(r, FAR), z = MID.z + Math.sin(a) * Math.min(r, FAR), h = landHeight(x, z, flat) - (near && d < 0 ? 0.8 : 0) - (carve ? carve(x, z) : 0);
    p.push(x, h, z); tint.copy(low).lerp(high, ease(24, 100, h)).lerp(rock, Math.max(0.8 * ease(90, 200, h), 0.3 * ease(0.4, 1.2, Math.abs(waves(x * 2.3, z * 2.1))))).multiplyScalar(0.92 + 0.16 * Math.abs(Math.sin(i * 12.9 + j * 78.2)));
    c.push(tint.r, tint.g, tint.b);
    if (j && i < N) { const k = j * (N + 1) + i, o = k - N - 1; index.push(o, o + 1, k, k, o + 1, k + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(index); g.computeVertexNormals();
  group.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 })));
  if (eye) {
    const mist = new THREE.CylinderGeometry(1600, 1600, eye + 260, 64, 12, true).translate(0, eye / 2, 0), rgba = [], P = mist.attributes.position;
    for (let i = 0; i < P.count; i++) rgba.push(1, 1, 1, 1 - ease(eye + 40, eye + 130, P.getY(i)));
    mist.setAttribute('color', new THREE.Float32BufferAttribute(rgba, 4));
    group.add(new THREE.Mesh(mist, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.BackSide })));
  }
  for (const rock of parasols) group.add(buildParasol(rock, landHeight(rock.x, rock.z, flat)));
  if (near) group.add(farWoods((x, z) => landHeight(x, z, flat)));
  if (!near) group.add(farTown());
  if (spire) group.add(buildSpire());
  group.position.set(-centre.x, y, -centre.z);
  scene.add(group);
  return group;
}

// The parasol islands: a flat wood on top of a funnel of blue-grey rock, thin at the rim, its foot not under the middle. A landform of
// Aincrad's own, after the anime; one can get up on the first (island.html). R: half its breadth, H: height of its top, size: scale of both.
export const PARASOLS = [{ ...ISLE, size: 1 }, { x: 400, z: 500, R: 124, H: 92, size: 0.8, seed: 4 }];
/** bare: only the rock, its top let down, for a page that draws the top itself. */
export function buildParasol({ x, z, R, H, size, seed }, ground, bare = false) {
  const group = new THREE.Group(), N = 120, p = [], c = [], index = [], pale = new THREE.Color(0x8da0ae), dark = new THREE.Color(0x3f5262), grass = new THREE.Color(MEADOW), tint = new THREE.Color();
  // [share of R, share of H], from the foot up over the rim to the middle of the top
  const side = [[0.06, -0.2], [0.075, 0], [0.095, 0.14], [0.125, 0.28], [0.165, 0.4], [0.22, 0.51], [0.3, 0.61], [0.41, 0.7], [0.54, 0.78], [0.69, 0.86], [0.84, 0.925], [0.95, 0.968], ...TOP], RIM = 12, edge = (a) => rim(a, seed);
  side.forEach(([r, h], j) => { for (let i = 0; i <= N; i++) {
    const a = (i % N) / N * TAU, under = j <= RIM ? 1 - ease(0.8, 1, h) : 0, rib = Math.sin(a * 9 + seed + 1.2 * Math.sin(a * 2)) + 0.6 * Math.sin(a * 23 + seed), k = R * r * edge(a) * (1 + 0.055 * under * rib);
    p.push(Math.cos(a) * k, H * h - (bare && j > RIM ? 3 : 0), Math.sin(a) * k + LEAN * R * (1 - ease(0.1, 1, h))); // seen from Danac the northern side reaches out further
    tint.copy(pale).lerp(dark, Math.min(1, Math.max(0, 0.45 - 0.38 * rib + 0.12 * Math.sin(i * 7.7)))); if (j > RIM) tint.copy(grass); else if (j === RIM) tint.lerp(grass, 0.5); c.push(tint.r, tint.g, tint.b);
    if (j && i < N) { const n = j * (N + 1) + i, o = n - N - 1; index.push(o, n, o + 1, n, n + 1, o + 1); }
  } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(index); g.computeVertexNormals();
  const rock = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); group.add(rock); group.position.set(x, ground, z); group.scale.setScalar(size); if (bare) return group;
  const spots = []; for (let i = 0; i < 210; i++) { // tall in the middle and towards the south, scrub at the rim
    const a = i * 2.39996, r = 0.93 * Math.sqrt((i + 0.5) / 210), tz = Math.sin(a) * r, tall = Math.max(0, 1 - Math.hypot(Math.cos(a) * r, tz - 0.22) / 0.85); spots.push([Math.cos(a) * r * R * edge(a) * 0.98, H * (1.01 + 0.135 * ease(0.9, 0.1, r)), tz * R * edge(a) * 0.98, 5 + 20 * tall * (0.75 + 0.45 * Math.abs(Math.sin(i * 7.3)))]); }
  group.add(crowns(spots)); return group;
}

/** Trees as they look from afar: lumps of foliage, all in one draw call. [x, y of the ground, z, height] */
function crowns(spots) {
  const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position; // every corner moved the same way in all the faces that share it
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + 0.2 * Math.sin(x * 7 + 1) * Math.sin(y * 6 + 2) + 0.12 * Math.sin(z * 9); P.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), spots.length * 2), one = new THREE.Object3D(), tint = new THREE.Color();
  spots.forEach(([x, y, z, h], i) => { for (const k of [0, 1]) {
    const w = h * (k ? 0.36 : 0.5), a = i * 1.7; one.position.set(x + (k ? Math.cos(a) * h * 0.34 : 0), y + h * (k ? 0.42 : 0.6), z + (k ? Math.sin(a) * h * 0.34 : 0)); one.rotation.set(0, i * 2.1 + k, 0); one.scale.set(w, w * 0.86, w); one.updateMatrix();
    mesh.setMatrixAt(i * 2 + k, one.matrix); mesh.setColorAt(i * 2 + k, tint.setHSL(0.25 + 0.025 * Math.sin(i * 5.1), 0.58, 0.13 + 0.05 * Math.abs(Math.sin(i * 3.3)) + 0.02 * k)); } });
  mesh.computeBoundingSphere(); return mesh;
}
/** The forest in the south, behind the elm, clumps on the downs, and single trees. height(x, z): the ground. */
function farWoods(height) {
  const spots = [], put = (x, z, h) => { if (Math.hypot(x - SPIRE.x, z - SPIRE.z) > 95) spots.push([x, height(x, z) - 0.4, z, h]); }, roll = (i) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
  for (let i = 0; i < 260; i++) put(-86 + 300 * roll(i), 342 + 85 * roll(i + 500), 9 + 6 * roll(i + 900)); // begins where nobody can walk
  for (let n = 0; n < 26; n++) { const a = n * 2.39996, r = 235 + 420 * roll(n + 40), x = Math.cos(a) * r, z = Math.sin(a) * r; if (x < -80 && Math.abs(z - MOUTH.z - 12) < 130 || Math.abs(x) < 215 && z > 0 && z < 400) continue; for (let i = 0; i < 9; i++) put(x + 46 * (roll(n * 9 + i) - 0.5), z + 46 * (roll(n * 9 + i + 300) - 0.5), 8 + 6 * roll(i + n)); }
  return crowns(spots);
}

/** Danac as one sees it from the spire: walls, roofs and windmills, some hundred metres away. */
function farTown() {
  const parts = { tower: [], wall: [], roof: [], sail: [] }, block = (list, x, y, z, w, h, d, turn = 0) => list.push(new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z).toNonIndexed());
  for (const [x, z, w, d] of [[28, 40, 212, 3], [28, -104, 212, 3], [134, -32, 3, 147], [-78, -32, 3, 147]]) block(parts.wall, x, 4, z, w, 8, d);
  for (let i = 0; i < 12; i++) for (let k = 0; k < 8; k++) {
    const x = -66 + i * 16.5, z = -92 + k * 17, r = Math.abs(Math.sin(i * 12.9 + k * 78.2) * 43.7) % 1; if (Math.hypot(x, z) < 26) continue;
    if (Math.hypot(x + 26, z + 40.5) < 11) continue;
    const w = 8 + 3 * r, h = 5 + 3 * r; block(parts.wall, x, h / 2, z, w, h, 8); parts.roof.push(new THREE.CylinderGeometry(0.01, 4.9, 4, 4, 1).rotateY(Math.PI / 4).scale(w / 6.6, 1, 1.3).translate(x, h + 2, z).toNonIndexed());
  }
  const mill = (x, z, y, h, size, turn) => { const put = (list, g) => list.push(g.rotateY(turn).translate(x, y, z).toNonIndexed()); put(parts.tower, new THREE.CylinderGeometry(3.4 * size, 4.4 * size, h, 12).translate(0, h / 2, 0)); put(parts.sail, new THREE.CylinderGeometry(0.5, 3.8 * size, 1.3, 12).translate(0, h + 0.7, 0)); for (const a of [0.4, 0.4 + Math.PI / 3, 0.4 + 2 * Math.PI / 3]) put(parts.sail, new THREE.BoxGeometry(18.6 * size, 1.5 * size, 0.4).rotateZ(a).translate(0, h - 1.5 * size, 4.5 * size)); };
  mill(-26, -40.5, 0, 27, 1.5, 0); for (const [x, z] of VILLAGE.mills) mill(x, z, 0, 13.5, 1, MILL_FACING);
  const group = new THREE.Group(); for (const [k, color] of [['tower', 0x9c9282], ['wall', 0x8f7f62], ['roof', 0x9a4632], ['sail', 0x725f47]]) group.add(new THREE.Mesh(mergeGeometries(parts[k]), new THREE.MeshStandardMaterial({ color, roughness: 0.9 })));
  return group;
}

/** The spire from outside, after the anime: one smooth pale column that goes up into the floor above. At the top, where the boss room
 *  lies open to the wind, it stands on piers. The door is in its foot (road-rules.js). */
function buildSpire() {
  const group = new THREE.Group(), D = SPIRE.deck, C = SPIRE.ceiling, T = SPIRE.dome, R = 44, N = 96, list = [], dark = [];
  const skin = (r0, r1, y0, y1, rows = 1) => { const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, N, rows, true).translate(0, (y0 + y1) / 2, 0), P = g.attributes.position, c = [], tint = new THREE.Color(), low = new THREE.Color(0xb4c2cc), high = new THREE.Color(0xe6ecef);
    for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), y = P.getY(i); tint.copy(low).lerp(high, 0.6 + 0.2 * Math.sin(a * 6) + 0.12 * Math.sin(a * 17 + y * 0.01) + 0.08 * Math.sin(y * 0.09 + a * 3)); tint.toArray(c, i * 3); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); list.push(g.toNonIndexed()); };
  skin(66, 52, -40, 12); skin(52, R, 12, 15); skin(R, R, 15, D - 2, 24); skin(R, R, C + 3, T + 1, 8);
  for (let i = 0; i < 12; i++) { const g = new THREE.CylinderGeometry(R, R, C - D + 5, 5, 1, true, i * TAU / 12, TAU / 12 * 0.66).translate(0, (D + C) / 2 + 0.5, 0), n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n).fill([0.72, 0.8, 0.85]).flat(), 3)); list.push(g.toNonIndexed()); }
  dark.push(new THREE.CylinderGeometry(R - 0.2, R - 0.2, 1.5, 48).translate(0, D - 1.5, 0).toNonIndexed(), new THREE.CylinderGeometry(R - 0.2, R - 0.2, 1.5, 48).translate(0, C + 3, 0).toNonIndexed());
  group.add(new THREE.Mesh(mergeGeometries(list), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })), new THREE.Mesh(mergeGeometries(dark), new THREE.MeshStandardMaterial({ color: 0x4a5661, roughness: 0.8 })));
  group.position.set(SPIRE.x, 0, SPIRE.z);
  return group;
}
