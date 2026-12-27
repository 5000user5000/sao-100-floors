// The upper half of the Windspine Spire: level 3, hanging bridges on the outer wall, and level 4, the counterweight lift.
// Rules in spire-rules.js; spire-room.js walks the player through and hands over its building tools.
import * as THREE from 'three';
import { BRIDGES, LIFT, SWING, bridgeWind, gust } from './spire-rules.js';
import { box } from './danac-walker.js';

export const Y3 = 100, Y4 = 200; // where the two levels lie in the scene
export const REAL = { 3: 113, 4: 164 }; // and their height above the town
const V = (x, y, z) => new THREE.Vector3(x, y, z), ALL = { skip: '' }, TAU = Math.PI * 2;
const STEEL = 0x5a6673, DARK = 0x333c46, BRASS = 0xb08a4a, SLATE = 0x868f97, WOOD = 0x9a7b58;
const HALF = 3.5, GAP = 1.5; // half the lift car, half its doorways
const SIDES = { S: [0, 1], W: [-1, 0], E: [1, 0], N: [0, -1] };

function beam(b, name, tint, A, B, w) {
  const m = A.clone().lerp(B, 0.5), turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()));
  b.box(name, tint, m.x, m.y, m.z, w, A.distanceTo(B), w, { skip: 'yY', turn });
}

/** swing: createSwing(). */
export function buildBridges({ b, solid, floor, rail, boxes, floors, plain, label, batch, add }, swing) {
  const y = Y3, { spans, platforms, width } = BRIDGES, posts = [];
  floors.push({ x0: -400, x1: 400, z0: -400, z1: 400, y: y - 60 }); // nobody gets there: the rope is shorter
  for (const [w, d] of [[33, 14], [14, 33], [24, 24]]) boxes.push(box(0, y, 0, w * 2, 80, d * 2)); // the tower
  for (const { x0, x1, z0, z1, r: round } of platforms) {
    if (round) continue;
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2; floor(x0, x1, z0, z1, y);
    b.box('steel', STEEL, x, y - 0.2, z, x1 - x0, 0.4, z1 - z0, ALL);
    for (const s of [-1, 1]) { b.box('steel', DARK, x, y - 0.6, z + s * ((z1 - z0) / 2 - 0.4), x1 - x0, 0.5, 0.4, ALL); b.box('steel', BRASS, x, y + 0.006, z + s * ((z1 - z0) / 2 - 0.15), x1 - x0, 0.012, 0.14, { skip: 'y' }); }
    const r = Math.hypot(x, z), foot = V(x * 31 / r, y - 13, z * 31 / r); // struts down to the wall of the tower
    for (const [a, c] of [[x0 + 0.6, z0 + 0.6], [x1 - 0.6, z1 - 0.6], [x0 + 0.6, z1 - 0.6]]) beam(b, 'steel', DARK, V(a, y - 0.5, c), foot, 0.5);
    beam(b, 'steel', DARK, V(x, y - 0.7, z), V(x * 31 / r, y - 0.7, z * 31 / r), 0.7);
  }
  for (const [x, z, w, d] of BRIDGES.shields) { solid('steel', SLATE, x, y + 1.6, z, w, 3.2, d); b.box('steel', BRASS, x, y + 3.25, z, w + 0.12, 0.14, d + 0.12, ALL); }
  for (const r of BRIDGES.rails) rail(...r, y);
  for (const s of spans) {
    if (s.swing) continue;
    const [x, z] = s.from, [dx, dz] = s.dir, [wx, wz] = s.wind, at = (a, side, h) => V(x + dx * a + dz * side, y + h, z + dz * a + dx * side), half = width / 2;
    const slab = (name, tint, a, side, h, long, high, wide) => { const p = at(a, side, h); b.box(name, tint, p.x, p.y, p.z, dx ? long : wide, high, dx ? wide : long, ALL); };
    const e = at(s.long, 0, 0); floor(Math.min(x, e.x) - (dx ? 0.1 : half), Math.max(x, e.x) + (dx ? 0.1 : half), Math.min(z, e.z) - (dz ? 0.1 : half), Math.max(z, e.z) + (dz ? 0.1 : half), y);
    for (let a = 0.4; a < s.long; a += 0.8) slab('wood', a % 1.6 < 0.8 ? WOOD : 0x86694a, a, 0, -0.07, 0.72, 0.14, width);
    for (const side of [-1, 1]) {
      slab('steel', DARK, s.long / 2, side * (half - 0.12), -0.3, s.long, 0.34, 0.16);
      const sag = (a) => 5.2 - 4 * 3.9 * (a / s.long) * (1 - a / s.long); // hanging cables between masts
      for (const a of [-0.3, s.long + 0.3]) { const p = at(a, side * (half + 0.12), 2.6); b.box('steel', DARK, p.x, p.y, p.z, 0.26, 5.4, 0.26, ALL); boxes.push(box(p.x, p.y, p.z, 0.26, 5.4, 0.26)); }
      for (let i = 0; i < 16; i++) beam(b, 'steel', 0x8b949c, at(s.long * i / 16, side * (half + 0.05), sag(s.long * i / 16)), at(s.long * (i + 1) / 16, side * (half + 0.05), sag(s.long * (i + 1) / 16)), 0.07);
      for (let a = 2; a < s.long; a += 2) beam(b, 'steel', 0x8b949c, at(a, side * (half + 0.05), -0.2), at(a, side * (half + 0.05), sag(a)), 0.035);
    }
    for (let a = 1.5; a < s.long; a += 4.2) { const p = at(a, 0, 0); p.x -= wx * (half + 0.55); p.z -= wz * (half + 0.55); posts.push([p.x, y, p.z]); b.box('steel', DARK, p.x + wx * 0.3, y - 0.2, p.z + wz * 0.3, wx ? 0.9 : 0.1, 0.1, wz ? 0.9 : 0.1, ALL); }
  }
  // The two doors in the tower
  for (const [x, z, w, d, dx, dz] of [[-31, -9, 5, 6, -1, 0], [-10, 31, 6, 4, 0, 1]]) {
    solid('steel', 0x46515d, x, y + 3, z, w, 7, d);
    const px = x + dx * w / 2, pz = z + dz * d / 2;
    b.box('steel', 0x20272e, px, y + 1.7, pz, dx ? 0.16 : 2.6, 3.4, dz ? 0.16 : 2.6, ALL); b.box('steel', BRASS, px, y + 3.5, pz, dx ? 0.3 : 3, 0.2, dz ? 0.3 : 3, ALL);
    for (const s of [-1, 1]) b.box('lamp', 0xffffff, px + (dz ? s * 1.9 : dx * 0.1), y + 2.8, pz + (dx ? s * 1.9 : dz * 0.1), 0.3, 0.5, 0.3, ALL);
  }

  // The arm on its pivot: a round platform on a beam from the tower, a mast with a sail wheel, and stays
  const C = SWING, dark = plain(0x3a444f), brass = plain(0xb08a4a), mesh = (g, m, x, h, z, to) => { const o = new THREE.Mesh(g, m); o.position.set(x, h, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; }, fixed = new THREE.Group(), arm = new THREE.Group(), wheel = new THREE.Group();
  floors.push({ x0: C.x - 3, x1: C.x + 3, z0: C.z - 3, z1: C.z + 3, y, has: (x, z) => Math.hypot(x - C.x, z - C.z) <= 3 }, { x0: C.x - 10.2, x1: C.x + 10.2, z0: C.z - 10.2, z1: C.z + 10.2, y, has: (x, z) => swing.has(x, z) });
  mesh(new THREE.CylinderGeometry(3, 3, 0.4, 40), plain(0x66727f), C.x, y - 0.2, C.z, fixed); mesh(new THREE.TorusGeometry(2.92, 0.07, 6, 48).rotateX(Math.PI / 2), brass, C.x, y + 0.02, C.z, fixed); mesh(new THREE.CylinderGeometry(0.9, 0.5, 2.6, 16), dark, C.x, y - 1.6, C.z, fixed);
  mesh(new THREE.CylinderGeometry(0.2, 0.3, 6.4, 14), dark, C.x, y + 3.2, C.z, fixed); boxes.push(box(C.x, y + 1.6, C.z, 0.5, 3.2, 0.5));
  for (const s of [-1, 1]) for (const q of [-1, 1]) { solid('steel', SLATE, C.x + s * 1.95, y + 0.6, C.z + q * 1.95, 0.7, 1.2, 0.7); b.box('steel', BRASS, C.x + s * 1.95, y + 1.24, C.z + q * 1.95, 0.8, 0.08, 0.8, ALL); }
  rail(C.x + 2.7, C.z - 1.6, C.x + 2.7, C.z + 1.6, y);
  beam(b, 'steel', DARK, V(-19, y - 3, C.z), V(-57, y - 3, C.z), 0.9); for (const x of [-53, -57]) for (const q of [-2.4, 2.4]) beam(b, 'steel', DARK, V(x, y - 3, C.z), V(x, y - 0.4, C.z + q), 0.3); beam(b, 'steel', DARK, V(-22, y - 15, C.z), V(C.x, y - 3.2, C.z), 0.7);
  const deck = batch(), half = C.width / 2, L = C.outer - C.inner;
  for (let a = 0.4; a < L; a += 0.8) deck.box('wood', a % 1.6 < 0.8 ? WOOD : 0x86694a, 0, -0.07, -C.inner - a, C.width, 0.14, 0.72, ALL);
  for (const s of [-1, 1]) { deck.box('steel', DARK, s * (half - 0.12), -0.3, -C.inner - L / 2, 0.16, 0.34, L, ALL); for (const a of [6, 9.7]) beam(deck, 'steel', 0x8b949c, V(0, 5.6, 0), V(s * half, -0.1, -a), 0.06); }
  deck.box('steel', BRASS, 0, 0.01, -C.outer + 0.12, C.width, 0.02, 0.22, ALL); deck.box('steel', DARK, 0, 5.3, 1.6, 0.3, 0.3, 3.2, ALL); deck.box('steel', 0x46515d, 0, 5.2, 3.2, 1.2, 1.1, 0.9, ALL); // counterweight, over the heads
  arm.add(deck.meshes()); arm.position.set(C.x, y, C.z); wheel.position.set(C.x, y + 6.6, C.z);
  for (let i = 0; i < 4; i++) { const s = new THREE.Group(), cloth = new THREE.MeshStandardMaterial({ color: 0xe8e0cc, roughness: 0.9, side: THREE.DoubleSide }); mesh(new THREE.BoxGeometry(0.07, 0.07, 2.2), dark, 0, 0, 1.1, s); mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.5, 12, 1, true, 0, Math.PI), cloth, 0, 0, 1.9, s); s.rotation.y = i * Math.PI / 2; wheel.add(s); }
  const lamps = C.levers.map(([x, z], i) => {
    const g = new THREE.Group(), pivot = i === 1, h = pivot ? 1.0 : 0.9; if (!pivot) { mesh(new THREE.BoxGeometry(0.6, 0.9, 0.5), dark, 0, 0.45, 0, g); boxes.push(box(x, y + 0.6, z, 0.6, 1.2, 0.5)); }
    const stick = new THREE.Group(); mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.8, 8), plain(0x9fabb8), 0, 0.4, 0, stick); mesh(new THREE.SphereGeometry(0.12, 12, 10), plain(0xb2402f, 0.1), 0, 0.8, 0, stick); stick.position.set(0, h, pivot ? 0.32 : 0); g.add(stick);
    const lamp = mesh(new THREE.SphereGeometry(0.15, 12, 10), new THREE.MeshStandardMaterial({ color: 0x15110b, emissive: 0xffb04a, emissiveIntensity: 0 }), pivot ? 0 : 0.42, pivot ? 2.6 : 1.05, pivot ? 0.3 : 0, g); g.position.set(x, y, z); fixed.add(g); return { lamp, stick };
  });
  // The winch on the outer platform and the gate that it opens
  const winch = new THREE.Group(); mesh(new THREE.TorusGeometry(0.5, 0.055, 8, 28), plain(0xb2402f, 0.1), 0, 0, 0, winch); for (let k = 0; k < 3; k++) mesh(new THREE.BoxGeometry(1, 0.06, 0.06), plain(0x9fabb8), 0, 0, 0, winch).rotation.z = k * Math.PI / 3;
  winch.position.set(C.winch[0], y + 1.35, C.winch[1] - 0.42); solid('steel', 0x3a444f, C.winch[0], y + 0.55, C.winch[1], 0.9, 1.1, 0.6);
  const bars = batch(), [gx, gz] = C.gate, block = box(gx, y + 1.6, gz, 0.3, 3.2, 2.8); for (let i = -4; i <= 4; i++) bars.box('steel', DARK, 0, 1.6, i * 0.33, 0.1, 3.2, 0.1); for (const h of [0.3, 1.6, 2.9]) bars.box('steel', 0x7a2f28, 0, h, 0, 0.14, 0.18, 2.7, ALL);
  const gate = bars.meshes(); gate.position.set(gx, y, gz); boxes.push(block); for (const s of [-1, 1]) b.box('steel', DARK, gx, y + 3.3, gz + s * 1.5, 0.3, 6.6, 0.3, ALL); b.box('steel', DARK, gx, y + 6.6, gz, 0.3, 0.3, 3.3, ALL);
  add(fixed, arm, wheel, winch, gate);
  posts.push([-44.7, y, 16.35], [-44.7, y, 35.65], [-51.6, y, 22.8], [-51.6, y, 29.2]); for (const [px, , pz] of posts.slice(-4)) b.box('steel', DARK, px, y - 0.2, pz, 0.7, 0.1, 0.7, ALL);
  let speed = 0;
  return {
    posts,
    /** Turns the arm, and whoever stands on it. */
    update(dt, p, t) {
      const was = swing.angle, on = Math.abs(p.y - y) < 0.2 && swing.has(p.x, p.z) && Math.hypot(p.x - C.x, p.z - C.z) > 3, wind = gust(C.span, t).power; swing.update(dt, wind);
      const d = (((swing.angle - was + 540) % 360) - 180) * Math.PI / 180;
      if (on && d) { const x = p.x - C.x, z = p.z - C.z; p.x = C.x + x * Math.cos(d) + z * Math.sin(d); p.z = C.z - x * Math.sin(d) + z * Math.cos(d); }
      arm.rotation.y = swing.angle * Math.PI / 180; speed += ((wind >= 1 ? 5 : 0) - speed) * Math.min(1, dt * 2); wheel.rotation.y += speed * dt;
      const k = Math.min(1, dt * 5); for (const o of lamps) { o.stick.rotation.x += ((swing.brake ? 0.5 : -0.5) - o.stick.rotation.x) * k; o.lamp.material.emissive.setHex(swing.at ? 0x6fe07a : 0xffb04a); o.lamp.material.emissiveIntensity = swing.at || !swing.brake ? 2.6 : 0.15; }
      if (swing.open) { gate.position.y += (y + 3.3 - gate.position.y) * Math.min(1, dt * 2); winch.rotation.z += (3 - winch.rotation.z) * Math.min(1, dt * 2); block.max.y = -99; }
    }
  };
}

/** lift: createLift(). Returns the moving parts; `add` puts a mesh into the group of this level. */
export function buildLift({ b, solid, floor, wall, rail, boxes, plain, label, streamShader, add }, lift) {
  const y = Y4, R = 12, stops = LIFT.stops;
  floor(-R, R, -R, R, y);
  for (let i = -6; i < 6; i++) for (let k = -6; k < 6; k++) { const x = i * 2, z = k * 2; if (Math.abs(x + 1) < 3.6 && Math.abs(z + 1) < 3.6) continue; b.quad('steel', (i + k) % 2 ? STEEL : 0x505b67, V(x, y, z + 2), V(x + 2, y, z + 2), V(x + 2, y, z), V(x, y, z)); }
  for (const [x, z, w, d] of [[4.05, 0, 0.1, 8], [-4.05, 0, 0.1, 8], [0, 4.05, 8, 0.1], [0, -4.05, 8, 0.1]]) b.box('steel', DARK, x, y - 2, z, w, 4, d, ALL);
  b.box('steel', 0x14181d, 0, y - 4, 0, 8, 0.2, 8, ALL); boxes.push(box(0, y - 1.5, 0, 26, 2, 26));
  for (const s of [-1, 1]) { b.box('steel', DARK, s * 3.8, y - 0.08, 0, 0.42, 0.16, 8, ALL); b.box('steel', DARK, 0, y - 0.08, s * 3.8, 8, 0.16, 0.42, ALL); }
  wall('x', -12.6, -13, 13, y, 40, [[-8, 2.4, 14, 3], [8, 2.4, 30, 18]], 'steel', STEEL, 1.2); wall('x', 12.6, -13, 13, y, 40, [[-8, 2.4, 34, 21], [8, 2.4, 13, 3]], 'steel', STEEL, 1.2);
  wall('z', 12.6, -12, 12, y, 40, [[0, 3, 4, 0, true], [-7, 2.4, 34, 22]], 'steel', 0x4a5560, 1.2); wall('z', -12.6, -12, 12, y, 40, [[0, 4, 29, 24, true], [-8.6, 2, 16, 4], [8.6, 2, 16, 4]], 'steel', 0x4a5560, 1.2);
  boxes.push(box(0, y + 20, 12.6, 3, 40, 1.2), box(0, y + 20, -12.6, 4, 40, 1.2)); solid('steel', 0x3d4752, 0, y + 40.5, 0, 27, 1, 27);
  b.box('steel', 0x20272e, 0, y + 2, 12.5, 3, 4, 0.3, ALL); b.box('steel', 0x20272e, 0, y + 26.5, -12.4, 4, 5, 0.3, ALL); // in: from the bridges; up: to the Boss
  for (const s of [-1, 1]) { b.box('steel', BRASS, s * 1.1, y + 26.4, -12.2, 0.16, 3.6, 0.14, ALL); b.box('steel', 0x7a2f28, s * 2.3, y + 26.5, -12.1, 0.4, 5.2, 0.5, ALL); b.box('lamp', 0xffffff, s * 3, y + 27.6, -11.8, 0.3, 0.6, 0.3, ALL); b.box('lamp', 0xffffff, s * 2.4, y + 3, 11.8, 0.3, 0.5, 0.3, ALL); }
  b.box('steel', 0x7a2f28, 0, y + 29.2, -12.1, 5, 0.4, 0.5, ALL);
  for (let h = 5; h < 40; h += 7) for (const s of [-1, 1]) { b.box('steel', DARK, 0, y + h, s * 11.8, 24, 0.5, 0.3, ALL); b.box('steel', DARK, s * 11.8, y + h, 0, 0.3, 0.5, 24, ALL); }
  for (const s of [-1, 1]) for (const q of [-1, 1]) b.box('steel', BRASS, s * 3.95, y + 20, q * 3.95, 0.22, 40, 0.22); // guides of the car

  // Landings: a gallery on one side of the shaft each
  for (const s of stops) {
    if (!s.height) continue;
    const [dx, dz] = SIDES[s.side], h = y + s.height, at = (out, side) => [dx * out + dz * side, dz * out + dx * side], [cx, cz] = at(7.8, 0);
    const w = dx ? 8.4 : 12, d = dz ? 8.4 : 12; floor(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, h);
    b.box('steel', STEEL, cx, h - 0.16, cz, w, 0.32, d, ALL); boxes.push(box(cx, h - 0.2, cz, w, 0.3, d));
    for (const q of [-1, 1]) { rail(...at(3.6, q * GAP), ...at(3.6, q * 6), h); rail(...at(3.6, q * 6), ...at(12, q * 6), h); beam(b, 'steel', DARK, V(at(4, q * 5.6)[0], h - 0.3, at(4, q * 5.6)[1]), V(at(11.9, q * 5.6)[0], h - 4.5, at(11.9, q * 5.6)[1]), 0.35); }
    b.box('steel', BRASS, ...((p) => [p[0], h + 0.006, p[1]])(at(4, 0)), dx ? 0.14 : 3, 0.012, dz ? 0.14 : 3, { skip: 'y' });
    b.box('lamp', 0xffffff, ...((p) => [p[0], h + 3.4, p[1]])(at(11.6, 4.4)), 0.4, 0.5, 0.4, ALL);
  }

  // How much lift is needed for which height, painted on the wall; landings in gold
  const plate = (text, color, r, x, h, z, turn) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 28), label([text], [color])); m.position.set(x, h, z); m.rotation.y = turn; add(m); return m; };
  for (let n = LIFT.car; n <= LIFT.car + LIFT.top / LIFT.step; n++) {
    const h = (n - LIFT.car) * LIFT.step, stop = stops.find((s) => s.height === h);
    for (const [x, z, turn] of [[4.6, 11.6, Math.PI], [-4.6, -11.6, 0]]) if (!(stop?.side === 'N' && z < 0)) plate(String(n), stop ? '#e8b84a' : '#77838f', stop ? 0.75 : 0.5, x, y + h + 1.7, z, turn);
    if (stop?.height) { const [dx, dz] = SIDES[stop.side], a = Math.atan2(-dx, -dz); plate(String(n), '#e8b84a', 0.75, dx * 11.5 + (dz ? 4 : 0), y + h + 2.2, dz * 11.5 + (dx ? 3 : 0), a); }
  }

  // The car. Its panels and gates go up and down with it
  const car = new THREE.Group(), steel = plain(0x66727f), dark = plain(0x3a444f), brass = plain(0xb08a4a), bit = (m, w, h, d, x, q, z, to = car) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, q, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  bit(steel, 7, 0.3, 7, 0, -0.15, 0); bit(brass, 7.08, 0.12, 7.08, 0, -0.22, 0);
  const moving = [], gates = {}, ride = (x, z, w, d) => { const o = box(x, 0, z, w, 0, d); boxes.push(o); moving.push(o); return o; };
  for (const [k, [dx, dz]] of Object.entries(SIDES)) {
    for (const q of [-1, 1]) { const m = q * (GAP + HALF) / 2, L = HALF - GAP, x = dx * 3.44 + dz * m, z = dz * 3.44 + dx * m; for (const h of [0.55, 1.05]) bit(brass, dx ? 0.08 : L, 0.08, dz ? 0.08 : L, x, h, z); bit(dark, 0.12, 1.1, 0.12, dx * 3.44 + dz * q * GAP, 0.55, dz * 3.44 + dx * q * GAP); ride(x, z, dx ? 0.1 : L, dz ? 0.1 : L); }
    const g = new THREE.Group(); for (let i = -4; i <= 4; i++) bit(dark, 0.06, 1.1, 0.06, dx * 3.44 + dz * i * 0.33, 0.55, dz * 3.44 + dx * i * 0.33, g); bit(brass, dx ? 0.08 : 3, 0.08, dz ? 0.08 : 3, dx * 3.44, 1.08, dz * 3.44, g); car.add(g);
    gates[k] = { g, block: ride(dx * 3.44, dz * 3.44, dx ? 0.1 : 3, dz ? 0.1 : 3), open: 0 };
  }
  for (const s of [-1, 1]) for (const q of [-1, 1]) bit(dark, 0.18, 3.4, 0.18, s * 3.4, 1.7, q * 3.4); for (const s of [-1, 1]) { bit(dark, 7, 0.22, 0.22, 0, 3.4, s * 3.4); bit(dark, 0.22, 0.22, 7, s * 3.4, 3.4, 0); bit(dark, 0.2, 0.2, 9.6, 0, 3.45, 0).rotation.y = s * Math.PI / 4; }
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 0.95, 5), dark); column.position.y = 0.475; column.castShadow = true; car.add(column); moving.push(Object.assign(box(0, 0, 0, 1.3, 0, 1.3), { tall: 1.1 })); boxes.push(moving.at(-1));
  // Five levers round the middle: four clutches for the blocks, one for the fan
  const levers = [...LIFT.weights.map((w, i) => ({ block: i, text: String(w), color: ['#5fa8d8', '#e8c34a', '#e2725b', '#6fb96a'][i] })), { fan: true, text: '風', color: '#dfe8ee' }].map((l, i) => {
    const a = i * TAU / 5, g = new THREE.Group(), arm = new THREE.Group(), rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.8, 8), plain(0x9fabb8)), knob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), new THREE.MeshStandardMaterial({ color: l.color, roughness: 0.5 })), sign = new THREE.Mesh(new THREE.CircleGeometry(0.24, 24), label([l.text], [l.color]));
    rod.position.y = 0.4; knob.position.y = 0.8; arm.add(rod, knob); arm.position.set(0, 0.92, 0.5); sign.position.set(0, 0.62, 0.86); sign.rotation.x = -0.12; g.add(arm, sign); g.rotation.y = a; car.add(g);
    return { ...l, arm, x: Math.sin(a) * 1.35, z: Math.cos(a) * 1.35 };
  });
  add(car);
  const f = floor(-3.6, 3.6, -3.6, 3.6, y), rope = bit(dark, 0.09, 1, 0.09, 0, 0, 0, car); rope.geometry.translate(0, 0.5, 0); rope.position.y = 3.4;

  // Blocks in the corners, a fan below, and the wind that rises beside the shaft
  const blocks = lift.blocks.map((q, i) => {
    const [x, z] = [[-9.4, 9.4], [-9.4, -9.4], [9.4, 9.4], [9.4, -9.4]][i], h = 0.8 + 0.4 * q.weight, w = 1.1 + 0.2 * q.weight, g = new THREE.Group();
    bit(dark, w, h, w, 0, h / 2, 0, g); bit(brass, w + 0.06, 0.14, w + 0.06, 0, h * 0.8, 0, g); const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), new THREE.MeshStandardMaterial({ color: 0x15110b, emissive: 0xff4a30, emissiveIntensity: 2 })); lamp.position.y = h + 0.14; g.add(lamp);
    for (const [dx, dz] of [[-Math.sign(x), 0], [0, -Math.sign(z)]]) { const s = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), label([levers[i].text], [levers[i].color])); s.position.set(dx * (w / 2 + 0.04), h * 0.45, dz * (w / 2 + 0.04)); s.rotation.y = Math.atan2(dx, dz); g.add(s); }
    const line = bit(dark, 0.07, 1, 0.07, 0, 0, 0, g); line.geometry.translate(0, 0.5, 0); line.position.y = h; g.position.set(x, y, z); add(g);
    for (const [dx, dz] of [[1, 0], [0, 1]]) { const px = x - Math.sign(x) * dx * 1.5, pz = z - Math.sign(z) * dz * 1.5; rail(px - dz * 1.5, pz - dx * 1.5, px + dz * 1.5, pz + dx * 1.5, y); }
    return { g, lamp, line, h, y: 0 };
  });
  const rotor = new THREE.Group(); for (let i = 0; i < 6; i++) { const s = new THREE.Group(), blade = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 2.9), steel); blade.position.z = 1.7; blade.rotation.z = 0.45; s.rotation.y = i * TAU / 6; s.add(blade); rotor.add(s); } rotor.position.y = y - 1.8; add(rotor);
  const airs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([s, q]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(40, 1.5), streamShader(0xdff2ff)); m.material.side = THREE.DoubleSide; m.material.uniforms.len.value = 40; m.quaternion.setFromEuler(new THREE.Euler(0, Math.atan2(s, q), Math.PI / 2, 'YXZ')); m.position.set(s * 6.9, y + 20, q * 6.9); add(m); b.box('steel', BRASS, s * 6.9, y + 0.05, q * 6.9, 1.5, 0.1, 1.5, ALL); return m; });
  // Pins of the blocks that are locked at first
  const pins = stops.filter((s) => s.frees).map((s) => { const [dx, dz] = SIDES[s.side], x = dx * 9.6, z = dz * 9.6, g = new THREE.Group(); bit(dark, 0.7, 0.9, 0.7, 0, 0.45, 0, g); const pin = bit(plain(0xb2402f, 0.1), 0.16, 0.9, 0.16, 0, 1.15, 0, g), i = LIFT.weights.indexOf(s.frees); for (const q of [-1, 1]) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), label([levers[i].text], [levers[i].color])); m.position.set(dx ? q * 0.37 : 0, 0.5, dz ? q * 0.37 : 0); m.rotation.y = dx ? q * Math.PI / 2 : q > 0 ? 0 : Math.PI; g.add(m); } g.position.set(x, y + s.height, z); add(g); boxes.push(box(x, y + s.height + 0.7, z, 0.7, 1.4, 0.7)); return { stop: s, x, y: y + s.height, z, pin }; });

  const state = { y: 0, still: true, stop: stops[0], inside: false };
  const inside = (p) => Math.abs(p.x) < HALF - 0.1 && Math.abs(p.z) < HALF - 0.1 && Math.abs(p.y - y - state.y) < 1.2;
  let spin = 0;
  return {
    state, levers, pins,
    /** The brake lets go only while someone stands in the car; left alone it comes to the landing where they are. */
    update(dt, p, t) {
      state.inside = inside(p);
      const want = state.inside ? lift.height() : stops.reduce((a, s) => (Math.abs(s.height + y - p.y) < Math.abs(a + y - p.y) ? s.height : a), 0), d = want - state.y;
      state.y += Math.sign(d) * Math.min(Math.abs(d), dt * 3.4); state.still = Math.abs(want - state.y) < 0.01;
      state.stop = stops.find((s) => Math.abs(s.height - state.y) < 0.05) ?? null;
      if (state.inside && state.still) lift.settle();
      f.y = y + state.y; car.position.y = f.y + 0.01; rope.scale.y = Math.max(0.01, 36.6 - state.y);
      for (const [k, g] of Object.entries(gates)) { const open = state.stop?.side === k; g.open += ((open ? 1 : 0) - g.open) * Math.min(1, dt * 8); g.g.scale.y = Math.max(0.02, 1 - g.open); g.shut = !open; }
      for (const o of moving) { o.min.y = f.y; o.max.y = f.y + (o.tall ?? 1.4); }
      for (const g of Object.values(gates)) if (!g.shut) g.block.max.y = g.block.min.y = -99;
      const k = Math.min(1, dt * 4);
      lift.blocks.forEach((q, i) => { const o = blocks[i], to = q.on ? 32 - state.y : 0; o.y += Math.sign(to - o.y) * Math.min(Math.abs(to - o.y), dt * 9); o.g.position.y = y + o.y; o.line.scale.y = Math.max(0.01, 40 - o.y - o.h); o.lamp.material.emissive.setHex(q.free ? 0x6fe07a : 0xff4a30); });
      for (const l of levers) { const on = l.fan ? lift.fan / 3 : lift.blocks[l.block].on ? 1 : 0; l.arm.rotation.x += (0.55 - 1.1 * on - l.arm.rotation.x) * k; }
      for (const o of pins) o.pin.visible = !lift.blocks[LIFT.weights.indexOf(o.stop.frees)].free;
      spin += (lift.fan * 3.2 - spin) * Math.min(1, dt); rotor.rotation.y += spin * dt;
      for (const a of airs) { a.material.uniforms.t.value = t; a.material.uniforms.on.value += (lift.fan / 3 - a.material.uniforms.on.value) * k; }
    }
  };
}
