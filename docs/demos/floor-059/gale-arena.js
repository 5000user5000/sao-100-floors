// The Ring Wind-Tunnel at the top of the Windspine Spire (boss.md §2, map.yaml gale-breaker-arena): a round platform 70 m wide,
// six louvred wind gates at 0, 60 … 300 degrees, a winch for each, streamers that show the wind, floor 60 low overhead.
import * as THREE from 'three';
import { Batch } from './danac-batch.js';

export const ARENA = { radius: 35, walk: 32.6, ceiling: 38, gates: 6 };
const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
/** Middle of gate i on the rim, and the way it faces (inwards), as rotation.y. */
export const gateAt = (i, r = 34) => { const a = i * TAU / 6; return { x: Math.cos(a) * r, z: -Math.sin(a) * r, rot: a - Math.PI / 2 }; };
export const winchAt = (i) => { const a = i * TAU / 6 + 0.235, r = 30.6; return { x: Math.cos(a) * r, z: -Math.sin(a) * r, rot: a - Math.PI / 2 }; };


// The stair to floor 60 (map.yaml stairs_to_f060): from an opening in the rail just east of north, anticlockwise round the outside of the ring.
const RAD = Math.PI / 180, STAIR = { r0: 37.5, r1: 40.5, gate: 80.7 * RAD, half: 4.5 * RAD, from: 84.5 * RAD, to: 171.9 * RAD, rise: 0.175, y: 0.16 }, MID = (STAIR.r0 + STAIR.r1) / 2;
const FLIGHTS = (() => { // [first angle, last angle, height there, height here, steps]
  const level = 1.8 / MID, top = 3.2 / MID, da = (STAIR.to - STAIR.from - 2 * level - top) / 211, out = []; let a = STAIR.from, y = STAIR.y;
  for (const [n, flat] of [[70, level], [70, level], [71, top]]) { out.push([a, a += n * da, y, y += n * STAIR.rise, n], [a, a += flat, y, y, 0]); }
  return out;
})();
/** Height of the stair at an angle; the landing before it is level with the kerb. */
const stairY = (a) => { for (const [a0, a1, y0, y1] of FLIGHTS) if (a < a1) return y0 + (y1 - y0) * Math.max(0, (a - a0) / (a1 - a0)); return FLIGHTS.at(-1)[3]; };
/** Keeps someone who may leave the ring on the ring, the landing or the stair, and gives the height there. */
export function boundStair(p, ring) {
  let r = Math.hypot(p.x, p.z), a = Math.atan2(-p.z, p.x); if (a < -Math.PI / 2) a += TAU;
  const { gate, half, r0, r1, from, to } = STAIR, door = half - 0.5 / 34;
  if (r <= ring) { p.y = 0; return; }
  if (r < r0 + 0.35) { // in the opening, or at the inner rail
    if (p.y < 0.5 && Math.abs(a - gate) < half + 0.03) a = Math.min(gate + door, Math.max(gate - door, a)); else if (p.y >= 0.5) r = r0 + 0.35; else r = ring;
  }
  if (r >= r0 + 0.35) { r = Math.min(r, r1 - 0.35); a = Math.min(to - 0.01, Math.max(gate - door, a)); }
  p.x = Math.cos(a) * r; p.z = -Math.sin(a) * r; p.y = r > 33.2 ? (a > from ? stairY(a) : STAIR.y) : r > ring ? STAIR.y : 0;
}

const STONE = 0x9aa3ac, SLATE = 0x6d7781, STEEL = 0x4c5763, DARK = 0x2f3740, BRASS = 0x9c7434;

function ring(b, name, tint, r0, r1, y, { from = 0, to = TAU, n = 72 } = {}) {
  const at = (r, a) => V(Math.cos(a) * r, y, -Math.sin(a) * r);
  for (let i = 0; i < n; i++) {
    const a = from + (to - from) * i / n, c = from + (to - from) * (i + 1) / n;
    b.quad(name, tint, at(r0, a), at(r1, a), at(r1, c), at(r0, c));
  }
}
function wall(b, name, tint, r, y0, y1, out = true, n = 72, r1 = r) {
  const at = (q, a, y) => V(Math.cos(a) * q, y, -Math.sin(a) * q);
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, c = (i + 1) / n * TAU, s = [at(r, a, y0), at(r, c, y0), at(r1, c, y1), at(r1, a, y1)];
    b.quad(name, tint, ...(out ? s : [s[1], s[0], s[3], s[2]]));
  }
}

const beamTurn = new THREE.Quaternion(), UP = V(0, 1, 0);
function beam(b, name, tint, from, to, w) { // a square bar between two points
  const mid = from.clone().lerp(to, 0.5), d = to.clone().sub(from), len = d.length();
  b.place(mid.x, mid.y, mid.z); b.box(name, tint, 0, 0, 0, w, len, w, { skip: 'yY', turn: new THREE.Matrix4().makeRotationFromQuaternion(beamTurn.setFromUnitVectors(UP, d.normalize())) });
}
function buildStair(b) {
  const { r0, r1, gate, half, from, y } = STAIR, at = (r, a, h) => V(Math.cos(a) * r, h, -Math.sin(a) * r);
  const slab = (a0, a1, ra, rb, h, n) => { b.place(0, 0, 0); ring(b, 'grate', STEEL, ra, rb, h, { from: a0, to: a1, n }); for (let i = 0; i < n; i++) { const p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + 1) / n; b.quad('steel', DARK, at(ra, q, h - 0.2), at(rb, q, h - 0.2), at(rb, p, h - 0.2), at(ra, p, h - 0.2)); for (const [r, s] of [[ra, 0], [rb, 1]]) { const c = [at(r, p, h - 0.2), at(r, q, h - 0.2), at(r, q, h), at(r, p, h)]; b.quad('steel', DARK, ...(s ? c : [c[1], c[0], c[3], c[2]])); } } };
  slab(gate - half, from, 35, r1, y, 6);
  for (const [a0, a1, y0, , n] of FLIGHTS) if (!n) slab(a0, a1, r0, r1, y0, 4);
  // Stringers, handrails, posts, and rods up to floor 60 that carry it all
  const rail = (r, a0, a1, h) => { const n = Math.max(1, Math.round((a1 - a0) * MID / 1.5)); for (let i = 0; i < n; i++) { const p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + 1) / n, yp = h(p), yq = h(q); beam(b, 'steel', STEEL, at(r, p, yp + 1.05), at(r, q, yq + 1.05), 0.08); beam(b, 'steel', DARK, at(r, p, yp + 0.55), at(r, q, yq + 0.55), 0.04); beam(b, 'steel', DARK, at(r, p, yp - 0.1), at(r, p, yp + 1.05), 0.06); } };
  for (const r of [r0, r1]) {
    for (const [a0, a1, y0, y1, n] of FLIGHTS) {
      rail(r, a0, a1, (a) => y0 + (y1 - y0) * (a - a0) / (a1 - a0));
      if (n) for (let i = 0, m = 14; i < m; i++) { const p = a0 + (a1 - a0) * i / m, q = a0 + (a1 - a0) * (i + 1) / m, yp = y0 + (y1 - y0) * i / m, yq = y0 + (y1 - y0) * (i + 1) / m, c = [at(r, p, yp - 0.32), at(r, q, yq - 0.32), at(r, q, yq + 0.1), at(r, p, yp + 0.1)]; b.place(0, 0, 0); b.quad('steel', DARK, ...c); b.quad('steel', DARK, c[1], c[0], c[3], c[2]); }
    }
    for (let i = 1; i <= 7; i++) { const a = from + (STAIR.to - from) * i / 7 - 0.012; beam(b, 'steel', DARK, at(r, a, stairY(a) - 0.2), at(r, a, ARENA.ceiling + 2.4), 0.12); }
  }
  rail(r1, gate - half, from, () => y); // round the landing
  for (const a of [gate - half, STAIR.to]) { const h = stairY(a); for (const k of [0.55, 1.05]) beam(b, 'steel', STEEL, at(a === STAIR.to ? r0 : 35, a, h + k), at(r1, a, h + k), 0.07); }
  for (const a of [gate - half, gate, from]) beam(b, 'steel', DARK, at(35.2, a, -3.6), at(r1 - 0.2, a, y - 0.2), 0.3);
  // Frame of the locked opening, with a lamp on each side
  b.place(Math.cos(gate) * 34.4, 0, -Math.sin(gate) * 34.4, gate - Math.PI / 2);
  for (const s of [-1, 1]) { b.box('steel', DARK, s * 3, 2.6, 0, 0.6, 5.2, 0.8); b.box('lamp', 0xffffff, s * 3, 4.2, 0.45, 0.2, 0.4, 0.08, { skip: '' }); }
  b.box('steel', STEEL, 0, 5.4, 0, 6.8, 0.7, 1, { skip: '' }); b.box('steel', 0x7d6232, 0, 5.0, 0.42, 5.4, 0.12, 0.1, { skip: '' });
  // Rungs from the top landing to the hatch
  const h = hatchAt(); for (const s of [-1, 1]) beam(b, 'steel', DARK, V(h.x + 1.05, stairY(9) - 0.1, h.z + s * 0.28), V(h.x + 1.05, ARENA.ceiling + 2.3, h.z + s * 0.28), 0.06);
  for (let y = stairY(9) + 0.3; y < ARENA.ceiling + 2.2; y += 0.3) beam(b, 'steel', STEEL, V(h.x + 1.05, y, h.z - 0.28), V(h.x + 1.05, y, h.z + 0.28), 0.04);
}
const hatchAt = () => { const a = STAIR.to - 1.5 / MID; return { x: Math.cos(a) * MID, z: -Math.sin(a) * MID }; };

/** set(name, u, v): the maps of a floor-001 surface. */
export function buildArena(scene, set) {
  const own = (maps, tile, more, extra) => ({ material: new THREE.MeshStandardMaterial({ ...maps, vertexColors: true, ...more }), tile: [tile, tile], ...extra });
  const grey = (kind) => { // the photograph is of brown stone; the ring is laid in grey slate
    kind.material.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))) * vec3(1.42, 1.48, 1.56);'); };
    return kind;
  };
  const iron = set('dark_iron');
  const kit = {
    slab: grey(own(set('castle_stone'), 3.4, { roughness: 0.92 }, { cast: false })),
    grate: own({ normalMap: iron.normalMap, roughnessMap: iron.roughnessMap }, 1.5, { metalness: 0.65, roughness: 0.8, normalScale: new THREE.Vector2(1.6, 1.6) }, { cast: false }),
    steel: own({ normalMap: iron.normalMap, roughnessMap: iron.roughnessMap }, 1.8, { metalness: 0.6, roughness: 0.8 }),
    wood: own(set('oak_wood'), 1.6, { roughness: 0.8 }),
    lamp: { material: new THREE.MeshStandardMaterial({ color: 0x20140a, emissive: 0xffb25c, emissiveIntensity: 2.4, vertexColors: true }), tile: [1, 1], cast: false }
  };
  const b = new Batch(kit), root = new THREE.Group();

  // Floor: rings of slate between bands of steel grating
  b.place(0, 0, 0);
  ring(b, 'grate', BRASS, 3.4, 3.7, 0.012, { n: 48 }); ring(b, 'grate', DARK, 0.02, 3.4, 0.01, { n: 48 }); ring(b, 'grate', STEEL, 3.7, 5, 0, { n: 48 });
  for (let i = 0; i < 24; i++) ring(b, 'slab', i % 2 ? STONE : SLATE, 5.4, 13, 0, { from: i * TAU / 24 + 0.006, to: (i + 1) * TAU / 24 - 0.006, n: 4 });
  for (const r of [5, 13, 25]) { ring(b, 'grate', 0x7d6232, r, r + 0.4, 0.006); }
  for (let i = 0; i < 6; i++) { // a grated lane runs in from each gate, slabs between
    const a = i * TAU / 6, half = 0.2;
    ring(b, 'grate', STEEL, 13.4, 25, 0, { from: a - half, to: a + half, n: 6 });
    for (let k = 0; k < 4; k++) { const w = (TAU / 6 - 2 * half) / 4; ring(b, 'slab', (k + i) % 2 ? STONE : SLATE, 13.4, 25, 0, { from: a + half + k * w + 0.004, to: a + half + (k + 1) * w - 0.004, n: 4 }); }
    // Arrow of the lane, inlaid
    b.place(Math.cos(a) * 19.5, 0.012, -Math.sin(a) * 19.5, a - Math.PI / 2);
    b.tri('grate', 0x94702f, V(-1, 0, -1), V(0, 0, 1.6), V(1, 0, -1));
    b.place(0, 0, 0);
  }
  for (let i = 0; i < 36; i++) ring(b, i % 3 ? 'slab' : 'grate', i % 3 ? SLATE : DARK, 25.4, 33.2, 0, { from: i * TAU / 36 + 0.003, to: (i + 1) * TAU / 36 - 0.003, n: 2 });
  b.quad('grate', DARK, V(-5, -0.06, 5), V(5, -0.06, 5), V(5, -0.06, -5), V(-5, -0.06, -5)); // seams show steel below
  ring(b, 'grate', DARK, 4.9, 35, -0.05);
  ring(b, 'steel', DARK, 33.2, 35, 0.16); wall(b, 'steel', DARK, 33.2, 0, 0.16, false); // kerb
  // Tower below
  wall(b, 'steel', DARK, 35.4, -2.4, 0.16); wall(b, 'steel', DARK, 26, -16, -2.4, true, 48, 35.4); wall(b, 'slab', SLATE, 25, -216, -14, true, 40);
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; b.place(Math.cos(a) * 31, -8.2, -Math.sin(a) * 31, a - Math.PI / 2); b.box('steel', STEEL, 0, 0, 0, 0.7, 15, 0.7, { skip: '', turn: new THREE.Matrix4().makeRotationX(0.6) }); }

  // Gates: frame, brace and lamp. The louvres move, see below.
  for (let i = 0; i < 6; i++) {
    const g = gateAt(i);
    b.place(g.x, 0, g.z, g.rot);
    for (const s of [-1, 1]) {
      b.box('steel', STEEL, s * 5.5, 5, 0, 1, 10, 1.5); b.box('steel', DARK, s * 5.5, 0.6, 0.1, 1.5, 1.2, 2);
      b.box('steel', DARK, s * 5.5, 4.2, 1.9, 0.5, 9, 0.5, { skip: '', turn: new THREE.Matrix4().makeRotationX(-0.38) });
      b.box('steel', DARK, s * 5.5, ARENA.ceiling / 2, -1.9, 0.9, ARENA.ceiling + 3, 0.9); // piers that carry floor 60
      b.box('lamp', 0xffffff, s * 5.5, 7.1, 0.8, 0.34, 0.6, 0.12, { skip: '' });
    }
    b.box('steel', STEEL, 0, 10.4, 0, 13, 1.2, 1.8, { skip: '' }); b.box('steel', 0x7d6232, 0, 9.72, 0.5, 10, 0.16, 0.3, { skip: '' }); b.box('steel', DARK, 0, 0.32, 0, 10, 0.34, 1.1);
    b.box('steel', DARK, 0, 11.6, 0, 8, 1.3, 1, { skip: '' });
    for (const x of [-5.5, 5.5]) for (let k = 0; k < 6; k++) b.box('steel', 0x7d6232, x, 1.8 + k * 1.5, 0.8, 0.8, 0.12, 0.06, { skip: 'z' });
    for (const y of [0.9, 5, 9.2]) b.box('steel', DARK, 0, y, -0.85, 10, 0.24, 0.16, { skip: '' });
    for (let k = -2; k <= 2; k++) b.box('steel', DARK, k * 2.2, 11.6, 0, 0.3, 1.7, 1.2, { skip: '' });
    // Winch: two cheeks, a drum, a chain up to the frame
    const w = winchAt(i);
    b.place(w.x, 0, w.z, w.rot);
    b.box('steel', DARK, 0, 0.12, 0, 1.7, 0.24, 1.2);
    for (const s of [-1, 1]) b.box('steel', STEEL, s * 0.55, 0.75, 0, 0.14, 1.2, 0.7);
    for (let k = 0; k < 4; k++) b.box('wood', 0xb79c78, 0, 0.95, 0, 1, 0.42, 0.18, { skip: '', turn: new THREE.Matrix4().makeRotationX(k * Math.PI / 4) });
    const [a, c] = [V(w.x, 1.1, w.z), V(g.x, 9.8, g.z)], len = a.distanceTo(c), mid = a.clone().lerp(c, 0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), c.sub(a).normalize());
    b.place(mid.x, mid.y, mid.z); b.box('steel', DARK, 0, 0, 0, 0.07, len, 0.07, { skip: 'yY', turn: new THREE.Matrix4().makeRotationFromQuaternion(q) });
  }

  // Half-high railing between the gates, a taller post for each streamer
  const posts = [];
  for (let i = 0; i < 6; i++) for (let k = 0; k <= 8; k++) {
    const a = i * TAU / 6 + 0.2 + k * (TAU / 6 - 0.4) / 8, r = 34.3, tall = k % 2 === 0 && k > 0 && k < 8;
    if ((i === 4 && k >= 3 && k <= 5) || (i === 1 && k === 2)) continue; // the door the raid came through, and the stair
    b.place(Math.cos(a) * r, 0, -Math.sin(a) * r, a - Math.PI / 2);
    b.box('steel', DARK, 0, tall ? 2.4 : 0.75, 0, 0.16, tall ? 4.8 : 1.5, 0.16);
    if (tall) posts.push([Math.cos(a) * r, 4.6, -Math.sin(a) * r]);
    if (k < 8 && !(i === 4 && k === 2) && !(i === 1 && k === 1)) { const step = (TAU / 6 - 0.4) / 8, L = 2 * r * Math.sin(step / 2), m = a + step / 2; b.place(Math.cos(m) * r * Math.cos(step / 2), 0, -Math.sin(m) * r * Math.cos(step / 2), m - Math.PI / 2); for (const y of [0.55, 0.95, 1.42]) b.box('steel', y > 1 ? STEEL : DARK, 0, y, 0, L, y > 1 ? 0.12 : 0.06, y > 1 ? 0.12 : 0.06, { skip: '' }); }
  }
  // The iron door the raid came through, south; and the stair to floor 60, north
  b.place(0, 0, 34.6, Math.PI);
  for (const s of [-1, 1]) { b.box('steel', DARK, s * 3.4, 3.2, 0, 1.2, 6.4, 1.6); b.box('steel', 0x46515d, s * 1.42, 2.7, 0, 2.8, 5.4, 0.34); for (const y of [0.9, 2.7, 4.5]) b.box('steel', 0x7d6232, s * 1.42, y, 0.2, 2.8, 0.22, 0.1, { skip: '' }); }
  b.box('steel', STEEL, 0, 6.6, 0, 8.4, 1.1, 1.9, { skip: '' }); b.box('lamp', 0xffffff, 0, 6.55, 1, 1.4, 0.3, 0.1, { skip: '' });
  buildStair(b);

  // Underside of floor 60: plates, girders both ways, rivet heads and work lamps
  b.place(0, 0, 0);
  const H = ARENA.ceiling, at = (r, a, y) => V(Math.cos(a) * r, y, -Math.sin(a) * r);
  for (let i = 0; i < 48; i++) for (const [r0, r1] of [[0, 30], [30, 62]]) { const a = i / 48 * TAU, c = (i + 1) / 48 * TAU; b.quad('steel', i % 2 ? 0x4a5560 : 0x414b55, at(r1, a, H + 2.4), at(r0 + 0.01, a, H + 2.4), at(r0 + 0.01, c, H + 2.4), at(r1, c, H + 2.4)); }
  wall(b, 'steel', DARK, 62, H - 0.4, H + 9, true, 48);
  for (let k = -5; k <= 5; k++) {
    const w = 2 * Math.sqrt(62 ** 2 - (k * 11) ** 2);
    for (const [rot, y] of [[0, H + 1.3], [Math.PI / 2, H + 0.6]]) {
      b.place(rot ? k * 11 : 0, y, rot ? 0 : k * 11, rot);
      b.box('steel', DARK, 0, 0, 0, w, 1.8, 0.3, { skip: 'xX' }); b.box('steel', STEEL, 0, -0.9, 0, w, 0.18, 1.1, { skip: 'xX' });
    }
  }
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU; b.place(Math.cos(a) * 21, H - 0.5, -Math.sin(a) * 21, a); b.box('lamp', 0xffffff, 0, 0, 0, 0.5, 0.2, 3.4, { skip: '' }); b.box('steel', DARK, 0, 0.35, 0, 0.8, 0.5, 3.8, { skip: '' }); }
  const still = b.meshes();
  root.add(still);

  // ── Things that move ────────────────────────────────────────────────
  const m = new THREE.Matrix4(), q = new THREE.Object3D(), SLATS = 7;
  const plain = (color) => new THREE.MeshStandardMaterial({ color, normalMap: iron.normalMap, roughnessMap: iron.roughnessMap, metalness: 0.65, roughness: 0.75 });
  const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(1.42, 9, 0.12), plain(0x56626f), 6 * SLATS);
  slats.castShadow = slats.receiveShadow = true;
  const wheelShape = new THREE.TorusGeometry(0.62, 0.06, 8, 24).rotateY(Math.PI / 2).translate(0.75, 0, 0).toNonIndexed();
  const wheels = new THREE.InstancedMesh(wheelShape, plain(0xc08e3e), 6), spokes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 1.24, 0.09).translate(0.75, 0, 0), plain(0x6b7785), 18);
  wheels.castShadow = true;
  const open = Array(6).fill(1), want = Array(6).fill(1);
  function moveGate(i) {
    const g = gateAt(i), w = winchAt(i), c = Math.cos(g.rot), s = Math.sin(g.rot);
    for (let k = 0; k < SLATS; k++) {
      const x = (k - (SLATS - 1) / 2) * 1.42;
      q.position.set(g.x + x * c, 5, g.z - x * s); q.rotation.set(0, g.rot + open[i] * 1.36, 0); q.updateMatrix(); slats.setMatrixAt(i * SLATS + k, q.matrix);
    }
    const turn = open[i] * 14;
    q.position.set(w.x, 0.95, w.z); q.rotation.set(turn, w.rot, 0, 'YXZ'); q.updateMatrix(); wheels.setMatrixAt(i, q.matrix);
    for (let k = 0; k < 3; k++) { q.rotation.set(turn + k * Math.PI / 3, w.rot, 0, 'YXZ'); q.updateMatrix(); spokes.setMatrixAt(i * 3 + k, q.matrix); }
    q.rotation.order = 'XYZ';
    slats.instanceMatrix.needsUpdate = wheels.instanceMatrix.needsUpdate = spokes.instanceMatrix.needsUpdate = true;
  }
  for (let i = 0; i < 6; i++) moveGate(i);
  root.add(slats, wheels, spokes);

  // Stair: treads; the portcullis and the hatch, shut while the knight stands
  const run = FLIGHTS.filter((f) => f[4]), treads = new THREE.InstancedMesh(new THREE.BoxGeometry(STAIR.r1 - STAIR.r0, 0.06, 0.32), plain(0x56626f), run.reduce((s, f) => s + f[4], 0));
  let nth = 0;
  for (const [a0, a1, y0, , n] of run) for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + 0.5) / n; q.position.set(Math.cos(a) * MID, y0 + (i + 1) * STAIR.rise - 0.03, -Math.sin(a) * MID); q.rotation.set(0, a, 0); q.updateMatrix(); treads.setMatrixAt(nth++, q.matrix); }
  treads.castShadow = treads.receiveShadow = true;
  const g2 = new Batch(kit); g2.place(0, 0, 0);
  for (let i = 0; i <= 10; i++) g2.box('steel', DARK, -2.6 + i * 0.52, 2.45, 0, 0.1, 4.9, 0.1, { skip: '' });
  for (const y of [0.5, 1.8, 3.1, 4.4]) g2.box('steel', STEEL, 0, y, 0, 5.4, 0.14, 0.16, { skip: '' });
  g2.box('steel', 0x7d6232, 0, 1.8, 0.1, 0.7, 0.9, 0.24, { skip: '' }); // the lock
  const bars = g2.meshes(), hatch = hatchAt(); bars.position.set(Math.cos(STAIR.gate) * 34.4, 0, -Math.sin(STAIR.gate) * 34.4); bars.rotation.y = STAIR.gate - Math.PI / 2;
  const lid = new THREE.Group(), disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.14, 32).translate(-1, 0, 0), plain(0x6b7785)), rim = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.1, 8, 32).rotateX(Math.PI / 2), plain(0x9c7434));
  const light = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff1cf, fog: false })), glow = new THREE.PointLight(0xffe6b8, 0, 16, 1.6);
  lid.add(disc); lid.position.set(hatch.x + 1, ARENA.ceiling + 2.2, hatch.z); rim.position.set(hatch.x, ARENA.ceiling + 2.24, hatch.z); light.position.set(hatch.x, ARENA.ceiling + 2.32, hatch.z); glow.position.set(hatch.x, ARENA.ceiling + 1.2, hatch.z);
  root.add(treads, bars, lid, rim, light, glow);
  let stair = 0, stairWant = 0;

  // Streamers and dust both read the same wind
  const wind = { x: { value: 1 }, z: { value: 0 }, power: { value: 1 }, time: { value: 0 } };
  const cloth = new THREE.MeshStandardMaterial({ color: 0xb23a34, roughness: 0.9, side: THREE.DoubleSide });
  cloth.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { wx: wind.x, wz: wind.z, wp: wind.power, wt: wind.time });
    shader.vertexShader = 'uniform float wx, wz, wp, wt;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      vec4 at = instanceMatrix * vec4(0., 0., 0., 1.);
      float s = position.x, f = s * 3.4, wave = sin(f - wt * 9. + at.x) * .16 * s;
      float lie = clamp(wp, 0., 1.2);
      at.xyz += vec3(wx, 0., wz) * s * lie + vec3(-wz, 0., wx) * wave * lie;
      at.y += position.y * (1. - .25 * s / 3.) - s * (1.05 - lie * .8) + sin(f * .7 - wt * 7. + at.z) * .07 * s;
      vec4 mvPosition = viewMatrix * modelMatrix * at;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  const flags = new THREE.InstancedMesh(new THREE.PlaneGeometry(3, 0.34, 14, 1).translate(1.5, 0, 0), cloth, posts.length);
  posts.forEach((c, i) => flags.setMatrixAt(i, m.makeTranslation(...c)));
  flags.frustumCulled = false;
  root.add(flags);

  const DUST = 260, seeds = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST * 3; i++) seeds[i] = Math.random();
  const dustShape = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1));
  dustShape.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 3)); dustShape.instanceCount = DUST;
  const dust = new THREE.Mesh(dustShape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { wx: wind.x, wz: wind.z, wp: wind.power, wt: wind.time },
    vertexShader: `attribute vec3 seed; uniform float wx, wz, wp, wt; varying float a; varying vec2 u;
      void main() {
        u = uv; vec2 d = vec2(wx, wz), n = vec2(-wz, wx);
        float along = fract(seed.x + wt * (.16 + .1 * seed.z) * wp) * 2. - 1., across = seed.y * 2. - 1.;
        vec2 c = d * along * 34. + n * across * 33.;
        a = smoothstep(1., .75, abs(along)) * step(length(c), 34.) * min(1., wp);
        float y = .15 + 5. * seed.z * seed.z + .25 * sin(wt * 2. + seed.x * 40.);
        vec3 p = vec3(c.x, y, c.y) + vec3(d.x, 0., d.y) * position.x * (1.2 + 1.8 * seed.z) + vec3(0., position.y * .022, 0.);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: 'varying float a; varying vec2 u; void main() { gl_FragColor = vec4(.86, .9, .94, a * .42 * sin(u.x * 3.14159)); }'
  }));
  dust.frustumCulled = false;
  root.add(dust);
  scene.add(root);

  return {
    root, wind, open,
    /** 1 = open to the wind, 0 = shut */
    setGate(i, value) { want[i] = value; },
    /** The way to floor 60: portcullis up, hatch down. now: without the time it takes. */
    openStair(on, now = false) { stairWant = on ? 1 : 0; if (now) stair = stairWant; },
    get stairOpen() { return stair > 0.6; },
    setWind(angle, power) { wind.x.value = Math.cos(angle); wind.z.value = -Math.sin(angle); wind.power.value = power; },
    update(dt, t) {
      wind.time.value = t;
      if (stair !== stairWant) stair += Math.sign(stairWant - stair) * Math.min(Math.abs(stairWant - stair), dt * 0.4);
      bars.position.y = stair * 4.6; lid.rotation.z = stair * 1.75; glow.intensity = stair * 60; light.visible = stair > 0;
      for (let i = 0; i < 6; i++) if (Math.abs(want[i] - open[i]) > 1e-3) { open[i] += Math.sign(want[i] - open[i]) * Math.min(Math.abs(want[i] - open[i]), dt * 0.7); moveGate(i); }
    }
  };
}
