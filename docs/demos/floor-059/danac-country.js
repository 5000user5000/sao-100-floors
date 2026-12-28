// The country around the Quiet Elm: the three gabled houses, the church, the works and the farms, drystone walls, fences, and the great elms of the plain.
// Where everything stands: danac-outside.js. The windmills out here are built with those of the town (danac-town.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch } from './danac-batch.js';
import { build } from './danac-houses.js';
import { DRYSTONE, ELMS, FENCES, STACKS, VILLAGE } from './danac-outside.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), RED = [0xc2563c, 0xb84c36, 0xcb6348];
const dice = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

/** Houses, walls and fences as one mesh per material. height(x, z): the ground. */
export function buildCountry(kit, height) {
  const field = kit.stone.material.clone(), pale = kit.wood.material.clone(); field.onBeforeCompile = pale.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = vec3(.45 + 1.1 * dot(diffuseColor.rgb, vec3(.3, .59, .11)));'); }; field.customProgramCacheKey = pale.customProgramCacheKey = () => 'danac-pale'; // only the grain of the photograph
  const b = new Batch({ ...kit, field: { material: field, tile: [6, 6] }, pale: { material: pale, tile: kit.wood.tile } }), roll = dice(5959);
  VILLAGE.houses.forEach(([x, z, rot, kind, w, d], i) => build(b, { kind, x, z, y: height(x, z) - 0.05, rot, w, d, seed: 811 + i * 37, roof: RED[i % 3], plaster: 0xf6f1e4, stone: 0xe9e2d2 }));
  church(b, height); factory(b, height); b.shift = 0; VILLAGE.barns.forEach((q) => (q[3] === 'barn' ? barn : granary)(b, q, height)); for (const s of STACKS) stack(b, s, height);
  for (const line of DRYSTONE) for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], L = Math.hypot(bx - ax, bz - az), rot = Math.atan2(az - bz, bx - ax), high = 0.86 + 0.16 * Math.sin(i * 1.9);
    for (let row = 0; row < 3; row++) for (let s = row % 2 ? -0.2 : 0; s < L;) {
      const w = 0.45 + 0.5 * roll(), k = (s + w / 2) / L, x = ax + (bx - ax) * k, z = az + (bz - az) * k, h = high / 3, tint = new THREE.Color([0xe6d3ac, 0xd2bf98, 0xf0e0bd, 0xbdb78e][Math.floor(roll() * 4)]);
      b.place(x, height(x, z) - 0.06, z, rot + 0.12 * (roll() - 0.5)); b.shift = roll();
      b.box('field', tint, 0, h * (row + 0.5) + 0.05 * (roll() - 0.5), 0.05 * (roll() - 0.5), w - 0.03, h * (row === 2 ? 0.8 + 0.7 * roll() : 0.96), 0.5 - 0.05 * row + 0.08 * roll()); s += w;
    }
  }
  b.shift = 0;
  for (const line of FENCES) line.forEach(([x, z], i) => {
    const y = height(x, z), next = line[i + 1]; b.place(x, y, z, 0.1 * (roll() - 0.5)); b.box('pale', 0xe8cda0, 0, 0.5, 0, 0.17, 1.3 + 0.08 * roll(), 0.17);
    if (next && Math.hypot(next[0] - x, next[1] - z) < 4) { const dx = next[0] - x, dz = next[1] - z, L = Math.hypot(dx, dz), dy = height(...next) - y; b.place(x + dx / 2, y + dy / 2, z + dz / 2, Math.atan2(-dz, dx)); for (const h of [0.48, 0.92]) b.box('pale', 0xf2d9ae, 0, h, 0.09, L + 0.1, 0.14, 0.06, { skip: '', turn: new THREE.Matrix4().makeRotationZ(Math.atan2(dy, L)) }); }
  });
  return b.meshes();
}

const WHITE = 0xf6f1e4, SILL = 0xb4513c, PALE = 0xe0d8c6, GLASS = 0x33475c;
/** An opening with a round top, w: half its width, in the plane through (px, pz) that runs along (sx, sz). */
function arch(b, w, y0, y1, px, pz, sx, sz, tint) { const n = 8, at = (u, y) => V(px + sx * u, y, pz + sz * u), P = [at(-w, y0), at(w, y0)]; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI; P.push(at(Math.cos(a) * w, y1 + Math.sin(a) * w)); } for (let i = 1; i < P.length - 1; i++) b.tri('paint', tint, P[0], P[i], P[i + 1]); }
/** A roof whose ridge runs along z. */
function ridge(b, w, d, y, rise, cz, over, wall = 'plaster', tone = WHITE) { const W = w / 2 + over, A = cz - d / 2 - over, B = cz + d / 2 + over, low = y - over * rise / (w / 2); b.quad('roof', RED[1], V(W, low, B), V(W, low, A), V(0, y + rise, A), V(0, y + rise, B)); b.quad('roof', RED[1], V(-W, low, A), V(-W, low, B), V(0, y + rise, B), V(0, y + rise, A)); b.tri(wall, tone, V(-w / 2, y, cz + d / 2), V(w / 2, y, cz + d / 2), V(0, y + rise, cz + d / 2)); b.tri(wall, tone, V(w / 2, y, cz - d / 2), V(-w / 2, y, cz - d / 2), V(0, y + rise, cz - d / 2)); }

/** The church: a bell tower in the middle of the front, with a sloping shoulder on either side. */
function church(b, height) {
  const { x, z, rot } = VILLAGE.church; b.place(x, height(x, z) - 0.05, z, rot); b.shift = 0;
  b.box('stone', PALE, 0, 0.35, -2, 8.2, 0.7, 9.4); b.box('plaster', WHITE, 0, 2.5, -2, 8, 5, 9); ridge(b, 8, 9, 5, 3.2, -2, 0.4); // nave
  b.box('stone', PALE, 0, 0.35, 4.6, 5.2, 0.7, 5.2); b.box('plaster', WHITE, 0, 5.6, 4.6, 4.9, 11.2, 4.9); // tower
  b.box('stone', PALE, 0, 11.2, 4.6, 5.5, 0.35, 5.5, { skip: '' });
  const e = 3, top = V(0, 16.6, 4.6), c = [V(-e, 11.35, 4.6 + e), V(e, 11.35, 4.6 + e), V(e, 11.35, 4.6 - e), V(-e, 11.35, 4.6 - e)]; c.forEach((q, i) => b.tri('roof', RED[1], q, c[(i + 1) % 4], top)); b.box('steel', 0xe0c07a, 0, 16.9, 4.6, 0.08, 1.1, 0.08);
  for (const s of [-1, 1]) { // shoulders: lean-to roofs from the tower outwards
    const F = 6.6, B = 2.4, i = s * 2.45, o = s * 5, w = (list) => (s > 0 ? list : list.reverse()); b.box('plaster', WHITE, s * 3.7, 1.45, (F + B) / 2, 2.55, 2.9, F - B);
    b.quad('plaster', WHITE, ...w([V(i, 2.9, F), V(o, 2.9, F), V(o, 2.95, F), V(i, 5.7, F)])); b.quad('roof', RED[1], ...w([V(o + s * 0.35, 2.65, F + 0.3), V(o + s * 0.35, 2.65, B - 0.2), V(i, 5.85, B - 0.2), V(i, 5.85, F + 0.3)]));
    arch(b, 0.36, 1.7, 2.6, s * 3.75, F + 0.03, 1, 0, GLASS); b.box('paint', SILL, s * 3.75, 1.6, F + 0.1, 1, 0.14, 0.25, { skip: '' });
    for (const pz of [-5, -2.6, -0.2]) { arch(b, 0.4, 1.8, 3.2, s * 4.03, pz, 0, -s, GLASS); b.box('paint', SILL, s * 4.08, 1.7, pz, 0.2, 0.14, 1.1, { skip: '' }); }
  }
  for (const [px, pz, sx, sz] of [[0, 7.08, 1, 0], [2.48, 4.6, 0, -1], [-2.48, 4.6, 0, 1]]) arch(b, 0.95, 7.3, 9.2, px, pz, sx, sz, 0x59564c); // belfry
  arch(b, 1.35, 0, 1.9, 0, 7.08, 1, 0, 0xcfc4ae); arch(b, 1.1, 0, 1.9, 0, 7.1, 1, 0, 0x8a7552);
}

const PLANK = 0xc79a66, BEAM = 0x7d5a38, STRAW = [0xd8b45c, 0xe3c46f, 0xc9a24b];
/** A barn: planks on a stone foot, a gate for the wagon, a hatch for the straw above it. */
function barn(b, [x, z, rot, , w, d], height) {
  b.place(x, height(x, z) - 0.05, z, rot); b.shift = 0; const W = w - 0.6, D = d - 0.6, H = 4.3, F = D / 2;
  b.box('stone', PALE, 0, 0.35, 0, w - 0.3, 0.8, d - 0.3); b.box('pale', PLANK, 0, 0.7 + H / 2, 0, W, H, D); ridge(b, W, D, 0.7 + H, 3.3, 0, 0.55, 'pale', PLANK);
  for (const s of [-1, 1]) { for (const e of [-1, 1]) b.box('pale', BEAM, s * W / 2, 0.7 + H / 2, e * F, 0.3, H, 0.3); for (let i = 1; i < 4; i++) b.box('pale', BEAM, s * (W / 2 + 0.03), 0.7 + H / 2, -F + i * D / 4, 0.16, H, 0.22); b.box('pale', BEAM, 0, 0.7 + H, s * (F + 0.03), W + 0.2, 0.24, 0.18); b.box('pale', BEAM, s * (W / 2 + 0.05), 0.7 + H - 0.1, 0, 0.16, 0.24, D); }
  for (const s of [-1, 1]) { // the two leaves of the gate, braced crosswise
    b.box('pale', 0x9a5038, s * 0.93, 1.85, F + 0.06, 1.78, 3.6, 0.12); for (const y of [0.25, 1.85, 3.5]) b.box('paint', WHITE, s * 0.93, y, F + 0.15, 1.78, 0.16, 0.06); for (const e of [-0.81, 0.81]) b.box('paint', WHITE, s * 0.93 + e, 1.85, F + 0.15, 0.16, 3.4, 0.06);
    for (const [y, q] of [[1.05, 1], [2.68, -1]]) b.box('paint', WHITE, s * 0.93, y, F + 0.14, 2.05, 0.13, 0.05, { skip: '', turn: new THREE.Matrix4().makeRotationZ(s * q * 0.75) });
  }
  b.box('paint', 0x3a2a1c, 0, 6.05, F + 0.04, 1.3, 1.3, 0.06); b.box('paint', WHITE, 0, 5.36, F + 0.1, 1.6, 0.13, 0.14); b.box('paint', WHITE, 0, 6.74, F + 0.1, 1.6, 0.13, 0.14); for (const s of [-1, 1]) b.box('paint', WHITE, s * 0.72, 6.05, F + 0.1, 0.13, 1.4, 0.14); b.box('pale', BEAM, 0, 7.25, F + 0.75, 0.2, 0.2, 1.5, { skip: '' });
  for (const s of [-1, 1]) for (const pz of [-D / 4, D / 4]) for (let i = 0; i < 4; i++) b.box('paint', 0x4a3524, s * (W / 2 + 0.03), 3.2 + i * 0.26, pz + D / 8, 0.05, 0.1, 1);
}
/** A granary: a chest of planks on stone feet with broad caps, no mouse climbs past them. */
function granary(b, [x, z, rot, , w, d], height) {
  b.place(x, height(x, z) - 0.05, z, rot); b.shift = 0; const W = w - 0.5, D = d - 0.4;
  for (const px of [-1, 0, 1]) for (const pz of [-1, 1]) { b.box('stone', PALE, px * (W / 2 - 0.35), 0.45, pz * (D / 2 - 0.35), 0.42, 0.95, 0.42); b.box('stone', PALE, px * (W / 2 - 0.35), 0.98, pz * (D / 2 - 0.35), 0.85, 0.16, 0.85, { skip: '' }); }
  b.box('pale', BEAM, 0, 1.17, 0, W + 0.2, 0.22, D + 0.2, { skip: '' }); b.box('pale', PLANK, 0, 2.45, 0, W, 2.4, D, { skip: '' }); ridge(b, W, D, 3.65, 1.7, 0, 0.5, 'pale', PLANK);
  for (const s of [-1, 1]) for (const e of [-1, 1]) b.box('pale', BEAM, s * W / 2, 2.45, e * D / 2, 0.2, 2.4, 0.2); b.box('pale', 0x9a5038, 0, 2.25, D / 2 + 0.04, 1.1, 1.9, 0.1); b.box('paint', WHITE, 0, 3.27, D / 2 + 0.07, 1.35, 0.13, 0.12); for (const s of [-1, 1]) b.box('paint', WHITE, s * 0.61, 2.25, D / 2 + 0.07, 0.13, 1.95, 0.12);
  for (const s of [-1, 1]) { b.box('pale', BEAM, 0, 3.62, s * (D / 2 + 0.02), W + 0.1, 0.2, 0.14); b.box('pale', BEAM, s * (W / 2 + 0.02), 3.55, 0, 0.12, 0.2, D); }
  for (let i = 0; i < 3; i++) b.box('pale', BEAM, 0, 0.98 - i * 0.32, D / 2 + 0.3 + i * 0.3, 1.2, 0.1, 0.32, { skip: '' });
}
/** Straw heaped round a pole. */
function stack(b, { x, z, r }, height) {
  b.place(x, height(x, z) - 0.05, z, x); const N = 11, at = (k, i, y, q) => V(Math.cos(i / N * 6.2832) * r * q, y, -Math.sin(i / N * 6.2832) * r * q), rows = [[0, 0.86], [0.55, 1], [1.05, 0.9], [1.6, 0.52], [2.05, 0.07]].map(([y, q]) => [y * r, q]);
  for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < N; i++) b.quad('paint', STRAW[(i * 7 + k * 5) % 3], at(k, i, ...rows[k]), at(k, i + 1, ...rows[k]), at(k, i + 1, ...rows[k + 1]), at(k, i, ...rows[k + 1])); b.box('pale', BEAM, 0, 2.15 * r, 0, 0.09, 0.6, 0.09);
}

/** The works: long and low, a flat-pitched red roof, two thin chimneys, a shed leaning on the south end. */
function factory(b, height) {
  const { x, z, rot } = VILLAGE.factory; b.place(x, height(x, z) - 0.05, z, rot + Math.PI / 2); b.shift = 0; // its long side looks to the west: here that is -x
  const L = 14; b.box('stone', PALE, 0, 0.3, 2.4, 8.7, 0.6, L + 0.2); b.box('plaster', WHITE, 0, 1.7, 2.4, 8.5, 3.4, L); ridge(b, 8.5, L, 3.4, 2, 2.4, 0.6);
  b.box('plaster', WHITE, 0.4, 1.35, -6.9, 7.2, 2.7, 4.8); ridge(b, 7.2, 4.8, 2.7, 1.4, -6.9, 0.4);
  for (const pz of [7.6, 5, 2.4]) { arch(b, 0.55, 1, 2.1, -4.28, pz, 0, 1, GLASS); b.box('paint', SILL, -4.32, 0.92, pz, 0.2, 0.14, 1.4, { skip: '' }); }
  arch(b, 0.8, 0, 1.9, -4.28, -1, 0, 1, 0x7a6a50); for (const pz of [-6, -7.8]) arch(b, 0.5, 0, 1.7, -3.23, pz, 0, 1, 0x59564c);
  for (const pz of [6.4, 2.6]) { b.box('plaster', 0xe9e4da, 1.2, 5.9, pz, 0.62, 4.6, 0.62); b.box('steel', 0xb9c2ca, 1.2, 8.25, pz, 0.8, 0.16, 0.8, { skip: '' }); }
}

let bark = null; const barkOf = (mats) => { if (!bark) { bark = mats.barkMat.clone(); bark.onBeforeCompile = mats.barkMat.onBeforeCompile; bark.customProgramCacheKey = mats.barkMat.customProgramCacheKey; bark.color.multiplyScalar(2.1); } return bark; };
/** One great elm: a trunk that spreads at the foot, boughs, and a broad crown in clumps. For bakeStatic and joinInstanced. */
export function elm(mats, seed) {
  const g = new THREE.Group(), roll = dice(seed * 7919 + 13), TAU = Math.PI * 2, wood = [], H = 5.6;
  const trunk = new THREE.CylinderGeometry(0.5, 0.74, H, 16, 9, true).translate(0, H / 2, 0), P = trunk.attributes.position, lean = 0.5 * (roll() - 0.5);
  for (let i = 0; i < P.count; i++) { const y = P.getY(i), a = Math.atan2(P.getZ(i), P.getX(i)), k = 1 + 1.0 * Math.exp(-y * 1.7) * (1 + 0.5 * Math.sin(a * 5 + seed)) + 0.07 * Math.sin(a * 3 + y); P.setXYZ(i, P.getX(i) * k + lean * (y / H) ** 2, y, P.getZ(i) * k); }
  trunk.computeVertexNormals(); wood.push(trunk);
  const limb = (a, b, r0, r1) => { const d = b.clone().sub(a), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), m = a.clone().add(b).multiplyScalar(0.5); wood.push(new THREE.CylinderGeometry(r1, r0, d.length(), 8, 1, true).applyQuaternion(q).translate(m.x, m.y, m.z)); };
  const clumps = [];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + 0.5 * roll(), y = H * (0.62 + 0.36 * roll()), from = V(lean * (y / H) ** 2, y, 0), mid = V(Math.cos(a) * 2.6, y + 1.5 + 0.8 * roll(), Math.sin(a) * 2.6), r = 5 + 1.6 * roll(), end = V(Math.cos(a + 0.2) * r, 6.6 + 1.5 * roll(), Math.sin(a + 0.2) * r);
    limb(from, mid, 0.34, 0.22); limb(mid, end, 0.22, 0.08); clumps.push(end, V(mid.x * 1.25, 8.9 + roll(), mid.z * 1.25));
  }
  limb(V(lean, H - 0.3, 0), V(lean, 9.4, 0), 0.48, 0.14);
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + roll(), r = i ? 2.7 + 0.8 * roll() : 0; clumps.push(V(Math.cos(a) * r, 11 + 0.9 * roll() - r * 0.1, Math.sin(a) * r)); }
  const stem = new THREE.Mesh(mergeGeometries(wood), barkOf(mats)); stem.castShadow = stem.receiveShadow = true; g.add(stem);
  const EACH = 17, leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.15, 2.15), mats.leafCardMat, clumps.length * EACH), card = new THREE.Object3D(), tint = new THREE.Color(); leaves.castShadow = leaves.receiveShadow = true;
  clumps.forEach((c, n) => { for (let i = 0; i < EACH; i++) {
    const a = roll() * TAU, u = 2 * roll() - 1, r = 2 * Math.cbrt(roll()), q = Math.sqrt(1 - u * u); card.position.set(c.x + Math.cos(a) * q * r, c.y + u * r * 0.72, c.z + Math.sin(a) * q * r); card.rotation.set(1.5 * (roll() - 0.5), roll() * TAU, 1.5 * (roll() - 0.5)); card.scale.setScalar(0.85 + 0.6 * roll()); card.updateMatrix(); leaves.setMatrixAt(n * EACH + i, card.matrix);
    const light = 0.95 + 0.55 * Math.min(1, Math.max(0, (card.position.y - 5) / 7)) + 0.2 * roll(); leaves.setColorAt(n * EACH + i, tint.setRGB(light * 1.12, light * 1.08, light * 0.72)); } });
  g.add(leaves); return g;
}
export function plantElms(mats, height) { return ELMS.map(([x, z, size], i) => { const t = elm(mats, 59 + i); t.position.set(x, height(x, z) - 0.15, z); t.rotation.y = i * 1.3; t.scale.setScalar(size); return t; }); }
