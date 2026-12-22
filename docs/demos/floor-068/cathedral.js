// The Sanctuary: facade, vestibule and Hall of Rest · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { randomSource } from './materials.js';

const pi = Math.PI;
const bone = 0xb9afa1, slate = 0x4a4d56, iron = 0x34363c, brass = 0x9b7043, soot = 0x6d6660;

// The hall is 44 m across and 42 m deep; the vault springs at 15 m and closes at 24 m.
export const HALL = { north: -84, south: -42, half: 22, height: 24, centre: -63 };
export const RACKS = [-50, -62, -74];
export const ROSE = [0, 14.5, -83.6];
const rackLength = 8, rackHome = 18, rackShut = 5;

// A wall drawn flat, with openings cut through it. Stone courses follow the metre grid.
function wall(width, height, thick, openings) {
  const shape = new T.Shape([[-width / 2, 0], [width / 2, 0], [width / 2, height], [-width / 2, height]].map(p => new T.Vector2(...p)));
  for (const o of openings) shape.holes.push(o);
  const g = new T.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 20 });
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.62, uv.getY(i) * 0.94);
  return g;
}
export function lancet(x, y, w, h) {
  const p = new T.Path();
  const r = w * 0.92, spring = y + h - Math.sqrt(r * r - (r - w / 2) ** 2);
  p.moveTo(x - w / 2, y);
  p.lineTo(x - w / 2, spring);
  const a = Math.acos((r - w / 2) / r);
  p.absarc(x - w / 2 + r, spring, r, pi, pi - a, true);
  p.absarc(x + w / 2 - r, spring, r, a, 0, true);
  p.lineTo(x + w / 2, y);
  p.closePath();
  return p;
}
function eye(x, y, r) {
  const p = new T.Path();
  p.absarc(x, y, r, 0, pi * 2, true);
  return p;
}

export function cathedral(scene, kit, solid) {
  const { put, flush, block, round, point, ring, rock, stone, plaster, metal, light } = kit;
  const random = randomSource(6968);
  const slab = (...a) => put(block, stone, ...a);
  const bar = (...a) => put(block, metal, ...a);
  const flat = new T.Matrix4();

  function shaft(x, z, y, h, r) {
    solid(x, y, z, r * 2.1, h, r * 2.1);
    put(round, stone, bone, x, y + h / 2, z, r * 2, h, r * 2);
    for (let i = 0; i < 8; i++) {
      const a = i * pi / 4 + pi / 8;
      put(round, stone, 0xa59b8e, x + Math.cos(a) * r, y + h / 2, z + Math.sin(a) * r, r * 0.5, h, r * 0.5);
    }
    for (const [dy, size, scale] of [[0.25, 0.5, 2.9], [0.7, 0.4, 2.55], [h - 1.3, 0.3, 2.5], [h - 0.75, 0.5, 2.8], [h - 0.2, 0.5, 3.3]]) {
      put(round, stone, slate, x, y + dy, z, r * scale, size, r * scale);
    }
    put(ring, metal, brass, x, y + 0.95, z, r * 1.24, r * 1.24, 1.6, pi / 2);
  }
  // Pointed rib between two springing points on a line of constant z (or x).
  function rib(ax, bx, y, rise, z, size, across = true, tint = bone, from = 0, to = 1) {
    const half = Math.abs(bx - ax) / 2, mid = (ax + bx) / 2;
    const r = (half * half + rise * rise) / (2 * half), arc = Math.atan2(rise, r - half) ;
    const n = Math.max(6, Math.ceil(r * arc / 1.15));
    for (const s of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n;
        const along = s < 0 ? f / 2 : 1 - f / 2;
        if (along < from || along > to) continue;
        const a = f * arc;
        const u = mid + s * (half - r + r * Math.cos(a)), v = y + r * Math.sin(a);
        const len = r * arc / n * 1.12;
        if (across) slab(tint, u, v, z, size, len, size * 1.25, 0, 0, s * a);
        else slab(tint, z, v, u, size * 1.25, len, size, -s * a, 0, 0);
      }
    }
  }

  // ── West front, seen across the ravine from the plaza ────────────────────────
  const front = wall(50, 33, 2.2, [lancet(0, 0, 7.4, 11), eye(0, 21.5, 6.1),
    ...[-19, -13.4, 13.4, 19].map(x => lancet(x, 3.4, 3.1, 11.5)), ...[-19, -13.4, 13.4, 19].map(x => lancet(x, 18.5, 2.3, 9))]);
  put(front, stone, 0xa79d92, 0, -0.35, -42.2, 1, 1, 1);
  solid(-14.4, 0, -41.1, 21.4, 20, 2.3);
  solid(14.4, 0, -41.1, 21.4, 20, 2.3);
  slab(0x8d857c, 0, -20.4, -41.1, 50, 40, 2.6);
  for (const y of [0.4, 16.3, 28.7, 32.8]) slab(slate, 0, y, -39.95, y < 1 ? 0.01 : 51, 0.6, 1.1);
  for (const x of [-10, 10]) {
    slab(bone, x, 15, -39.2, 1.9, 31, 1.9);
    put(point, stone, slate, x, 33.4, -39.2, 2.7, 6, 2.7);
  }
  // Gable, pinnacles, and the crowd of niches that lost their saints.
  for (let i = 0; i < 17; i++) {
    const x = -16 + i * 2;
    const h = 11.5 - Math.abs(x) * 0.62;
    slab(0x9b9187, x, 33 + h / 2, -41.1, 1.96, h, 1.9);
    if (i % 2) put(point, stone, slate, x, 33.6 + h + 1, -41.1, 0.9, 3, 0.9);
    slab(soot, x, 30.7, -39.7, 1.2, 2.6, 0.5);
    bar(iron, x, 30.5, -39.4, 0.7, 2, 0.2);
  }
  for (const s of [-1, 1]) {
    const x = s * 27.5, z = -42.5;
    slab(0x968c82, x, 0, z, 10, 92, 10);
    for (const [px, pz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      slab(bone, x + px * 4.9, -2, z + pz * 4.9, 1.7, 98, 1.7);
      put(point, stone, slate, x + px * 4.9, 51, z + pz * 4.9, 2.5, 9, 2.5);
    }
    for (const y of [8, 19, 31, 44.7]) slab(slate, x, y, z, 12.3, 0.8, 12.3);
    for (const dx of [-2, 2]) {
      put(block, light, 0x160a0c, x + dx, 38, z + 5.02, 2.3, 9.5, 0.1);
      put(block, light, 0x12090b, x + dx, 24.5, z + 5.02, 1.7, 7.5, 0.1);
      for (let i = 0; i < 6; i++) bar(iron, x + dx, 34.2 + i * 1.5, z + 5.15, 2.2, 0.16, 0.3, 0.5);
    }
    put(point, stone, 0x3c4353, x, 62, z, 11, 32, 11, 0, pi / 8);
    put(round, metal, brass, x, 79, z, 0.24, 7, 0.24);
    put(ring, metal, brass, x, 80, z, 1.1, 1.1, 2);
  }
  // Crossing spire above the hall, and flying buttresses that hold only sky.
  put(point, stone, 0x3a4252, 0, 47, -63, 8, 44, 8, 0, pi / 8);
  slab(0x80776f, 0, 25.5, -63, 7, 5, 7);
  put(round, metal, brass, 0, 71, -63, 0.2, 6, 0.2);

  // ── Vestibule ───────────────────────────────────────────────────────────────
  for (const s of [-1, 1]) {
    const side = wall(23, 9.5, 0.9, [-8.8, -4.4, 0, 4.4, 8.8].map(x => lancet(x, 1.5, 1.7, 6)));
    put(side, stone, 0xa59b8f, s * 7.05 + (s > 0 ? 0 : 0), -0.4, -28.6, 1, 1, 1, 0, s * pi / 2);
    solid(s * 7, 0, -28.6, 1.1, 9, 23.4);
    slab(0x857c73, s * 6.7, -20.5, -28.6, 1.6, 40, 23.4);
    for (let i = 0; i < 6; i++) {
      const z = -17.7 - i * 4.4;
      slab(bone, s * 6.35, 4.4, z, 0.62, 9.6, 0.8);
      slab(slate, s * 6.3, 7.6, z, 0.9, 0.35, 1.1);
      slab(bone, s * 8, 1, z, 1.8, 14, 0.9);
      put(point, stone, slate, s * 8, 9.4, z, 1.5, 3, 1.5);
    }
  }
  for (let i = 0; i < 6; i++) {
    const z = -17.7 - i * 4.4;
    rib(-6.2, 6.2, 7.7, 5.2, z, 0.55, true, bone, 0, i === 2 || i === 3 ? 0.36 : 1);
    if (i < 5 && i !== 2) {
      for (const s of [-1, 1]) {
        if (i === 3 && s > 0) continue;
        for (let j = 0; j < 4; j++) slab(0x6d6761, s * (5.7 - j * 1.32), 9.2 + j * 1.05, z - 2.2, 1.7, 0.28, 4.3, 0, 0, -s * 0.68);
      }
    }
  }
  // Reliefs of mourners who all stop at the same line.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const z = -19.6 - i * 2.2 - (i > 4 ? 0.3 : 0);
      if (i === 8) continue;
      slab(0x8e857b, s * 6.28, 0.75, z, 0.2, 1.5, 1.3);
      for (let j = 0; j < 3; j++) {
        put(round, stone, bone, s * 6.12, 0.65, z - 0.4 + j * 0.4, 0.2, 0.95, 0.24);
        put(rock, stone, bone, s * 6.1, 1.2, z - 0.4 + j * 0.4, 0.2, 0.22, 0.2);
      }
    }
  }
  // Two leaves of the great door, forced open just wide enough for a litter.
  for (const s of [-1, 1]) {
    const x = s * 4.9, z = -43.9;
    solid(x, 0, z, 3.4, 9, 2.6);
    for (let i = 0; i < 7; i++) {
      bar(0x4a3b2c, s * 3.6 + s * i * 0.42, 4.4, -42.6 - i * 0.43, 0.6, 8.6 + Math.sin(i / 6 * pi) * 0.4, 0.24, 0, s * 0.8);
      for (let j = 0; j < 8; j++) put(round, metal, brass, s * 3.6 + s * i * 0.42 - s * 0.12, 0.8 + j, -42.6 - i * 0.43 + 0.13, 0.13, 0.08, 0.13, pi / 2);
    }
    for (const y of [1.4, 4.4, 7.4]) bar(brass, x - s * 0.1, y, z + 0.06, 3.9, 0.22, 0.12, 0, s * 0.8);
  }

  // ── Hall of Rest ────────────────────────────────────────────────────────────
  const { half, north, south } = HALL;
  for (const s of [-1, 1]) {
    const openings = [];
    for (let i = 0; i < 6; i++) openings.push(lancet(-17.5 + i * 7, 9.5, 2.4, 8.5));
    put(wall(42, 21, 1.4, openings), stone, 0x9e948a, s * (half + 1.4), -0.4, HALL.centre, 1, 1, 1, 0, s * pi / 2 + pi);
    solid(s * (half + 0.9), 0, HALL.centre, 1.6, 20, 44);
    slab(0x7f766e, s * (half + 0.9), -20.5, HALL.centre, 1.9, 40, 43);
    for (const y of [8.6, 18.9]) slab(slate, s * (half - 0.05), y, HALL.centre, 0.7, 0.45, 42);
    for (const z of [-44.4, -56, -68, -80]) {
      shaft(s * 17, z, 0, 15, 0.82);
      slab(bone, s * 21.6, 7.5, z, 1.4, 16, 1.6);
      slab(bone, s * 25.4, -2, z, 3.4, 34, 1.7);
      put(point, stone, slate, s * 25.4, 17.5, z, 2.6, 7, 2.6);
      rib(s * 17, s * 22, 11.5, 4, z, 0.6);
    }
    for (const z of [-56, -68, -80]) rib(z + 12, z, 11, 5, s * 17, 0.7, false);
    // Aisle roof, half fallen.
    for (let i = 0; i < 14; i++) {
      if ((i * 7 + (s > 0 ? 2 : 0)) % 5 === 0) continue;
      slab(0x5f5a57, s * 19.8, 17.2, -43.5 - i * 3, 6.2, 0.35, 2.9, 0, 0, -s * 0.28);
    }
  }
  for (const z of [-44.4, -56, -68, -80]) {
    rib(-17, 17, 14.6, 10, z, 0.95, true, bone, z === -56 ? 0.36 : 0, z === -68 ? 0.62 : 1);
  }
  // What is left of the high vault. The gap over the road lets the moon in.
  for (let i = 0; i < 14; i++) {
    const z = -43.5 - i * 3;
    for (const s of [-1, 1]) {
      for (let j = 0; j < 7; j++) {
        const lost = j > 2.2 + 3.4 * Math.abs(Math.sin(i * 0.72 + s)) - (i > 2 && i < 11 ? 1.2 : -2);
        if (lost) continue;
        const f = (j + 0.5) / 7, r = 17 / 2 + 100 / 34;
        const a = Math.acos(1 - f * 17 / 19.45);
        slab(j % 2 ? 0x5a5553 : 0x67615d, s * (17 - f * 17), 14.8 + 19.45 * Math.sin(a) * 0.63, z, 3.1, 0.4, 2.96, 0, 0, -s * (1.25 - f * 0.86));
      }
    }
  }
  // North wall: the rose is also the clock that tells this floor its hour.
  put(wall(46, 25, 1.6, [eye(0, ROSE[1] + 0.4, 7.2), ...[-17, -12, 12, 17].map(x => lancet(x, 8, 2.6, 10))]), stone, 0xa59b90, 0, -0.4, north - 1.6, 1, 1, 1);
  solid(0, 0, north - 0.7, 46, 20, 1.6);
  slab(0x7f766e, 0, -20.5, north - 0.8, 46, 40, 1.9);
  slab(slate, 0, 5.9, north + 0.1, 44, 0.5, 0.9);
  // Steps, reading desk and the shut stair to the floor above.
  for (let i = 0; i < 4; i++) slab(0xb5aa9b, 0, 0.09 + i * 0.18, -80.3 - i * 0.55, 13 - i * 1.5, 0.18 + i * 0.02, 5 - i * 0.9);
  solid(0, 0, -81.6, 13, 0.9, 4.6);
  for (const s of [-1, 1]) {
    slab(bone, s * 2.6, 2.9, -83.2, 1, 5.8, 1);
    put(point, stone, slate, s * 2.6, 6.6, -83.2, 1.4, 2, 1.4);
    // Racks of the dead line both walls below the windows.
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 26; i++) {
        const z = -44.6 - i * 1.5;
        if (z < -82.5) continue;
        slab(0x8b8279, s * 21.75, 1 + row * 2.1, z, 0.5, 1.9, 0.18);
        if ((i * 5 + row) % 7) bar(i % 3 ? brass : 0x6b563f, s * 21.42, 1.05 + row * 2.1, z + 0.75, 0.05, 0.34, 0.6);
      }
      slab(0x777069, s * 21.7, 2 + row * 2.1, HALL.centre, 0.7, 0.16, 40);
    }
  }
  rib(-2.6, 2.6, 4.4, 3, -83.2, 0.5);

  // Rails set in the floor. They lift a hand's breadth before a rack is moved.
  const rails = [];
  for (const z of RACKS) {
    for (const s of [-1, 1]) {
      for (const dz of [-0.62, 0.62]) bar(brass, s * 11.5, 0.012, z + dz, 21, 0.05, 0.1);
      for (let i = 0; i < 9; i++) bar(iron, s * (2.6 + i * 2.2), 0.008, z, 0.16, 0.04, 1.6);
    }
  }
  // Dust, benches turned over, and stumps of candle that nobody has replaced.
  for (let i = 0; i < 190; i++) {
    const s = random() < 0.5 ? -1 : 1;
    const x = s * (random() < 0.7 ? 14 + random() * 7.4 : 4 + random() * 9), z = south - 2 - random() * 37;
    if (RACKS.some(r => Math.abs(z - r) < 1.4)) continue;
    const size = random() ** 2 * 0.7 + 0.1;
    if (size > 0.45 && Math.abs(x) < 14.5) continue;
    put(rock, stone, i % 3 ? 0x8d857c : 0x6c6662, x, size * 0.2, z, size * 1.6, size, size * 1.3, 0, random() * 3, random() * 0.4);
  }
  const candles = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const x = s * (3.4 + random() * 3.1), z = -78.1 - random() * 1.2, h = 0.12 + random() * 0.42;
      put(round, plaster, 0xc9bba0, x, h / 2, z, 0.1, h, 0.1);
      if (i % 2) { put(point, light, 0xffc06a, x, h + 0.07, z, 0.045, 0.14, 0.045); candles.push(x, h + 0.09, z); }
    }
  }
  flush(scene);

  // Movable racks: a street of the dead on bronze wheels.
  const racks = RACKS.flatMap(z => [-1, 1].map(s => {
    slab(0x8c837a, 0, 1.75, 0, rackLength, 0.16, 1.5);
    for (const y of [0.24, 3.32]) slab(slate, 0, y, 0, rackLength + 0.3, 0.3, 1.72);
    for (let i = 0; i <= 5; i++) slab(bone, -rackLength / 2 + i * rackLength / 5, 1.75, 0, 0.2, 3, 1.5);
    for (let i = 0; i < 5; i++) {
      for (const y of [0.95, 2.5]) {
        slab(0x554f4c, -rackLength / 2 + (i + 0.5) * rackLength / 5, y, 0, 1.36, 0.95, 1.1);
        for (const face of [-1, 1]) bar(i % 2 ? brass : 0x7d6546, -rackLength / 2 + (i + 0.5) * rackLength / 5, y, face * 0.6, 0.62, 0.3, 0.05);
      }
    }
    for (const x of [-3.2, 3.2]) for (const dz of [-0.62, 0.62]) put(round, metal, brass, x, 0.16, dz, 0.34, 0.14, 0.34, pi / 2);
    const group = new T.Group();
    flush(group);
    group.position.set(s * rackHome, 0, z);
    scene.add(group);
    const box = new T.Box3(new T.Vector3(), new T.Vector3());
    const rack = { group, side: s, z, shut: 0, box, lift: 0 };
    rack.place = f => {
      rack.shut = f;
      const x = s * (rackHome + (rackShut - rackHome) * f);
      group.position.x = x;
      group.position.y = rack.lift * 0.09;
      box.min.set(x - rackLength / 2 - 0.1, 0, z - 0.86);
      box.max.set(x + rackLength / 2 + 0.1, 3.5, z + 0.86);
      group.updateMatrixWorld(true);
    };
    rack.place(0);
    return rack;
  }));

  // Hands of the great clock: both at twelve, for as long as anyone remembers.
  const hands = [[5.6, 0.34], [3.9, 0.48]].map(([length, width], i) => {
    bar(0xd2a765, 0, length / 2 - 0.8, 0, width * 0.55, length, 0.12);
    put(point, metal, 0xe0b878, 0, length - 0.5, 0, width * 1.7, 1.5, 0.2);
    put(round, metal, 0xd2a765, 0, 0, 0, 0.9 - i * 0.2, 0.2, 0.9 - i * 0.2, pi / 2);
    const g = new T.Group();
    flush(g);
    g.position.set(ROSE[0], ROSE[1], ROSE[2] + 0.42 + i * 0.16);
    scene.add(g);
    return g;
  });
  for (let i = 0; i < 12; i++) {
    const a = i * pi / 6;
    bar(brass, Math.sin(a) * 6.7, Math.cos(a) * 6.7, 0, 0.24, i % 3 ? 0.7 : 1.3, 0.16, 0, 0, -a);
  }
  const dial = new T.Group();
  flush(dial);
  dial.position.set(ROSE[0], ROSE[1], ROSE[2] + 0.2);
  scene.add(dial);

  // Bronze leaves in front of the stair to floor 69.
  const gate = [-1, 1].map(s => {
    bar(0x5e4b35, 0, 2.3, 0, 2.04, 4.6, 0.2);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) bar(brass, (j - 0.5) * 0.9, 0.7 + i * 1.1, 0.13, 0.66, 0.8, 0.06);
    const g = new T.Group();
    flush(g);
    g.position.set(s * 1.04, 0.72, -83.3);
    scene.add(g);
    return g;
  });
  void flat; void rails;
  return { racks, hands, gate, candles };
}
