// The kneeling crowd, braziers, and the registry door · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { randomSource } from './materials.js';
import { kneelerMaker } from './figures.js';
import { both, fires, sites, t } from './routes.js';

const pi = Math.PI;
const bone = 0xb8aba0, timber = 0x4c362c, iron = 0x36383d, brass = 0x9b7043;

// Everyone faces the raised bridge. Two of them are not going to stay.
export const crowd = (() => {
  const random = randomSource(1068), people = [];
  const add = (x, z, extra = {}) => people.push({ x, z, yaw: Math.atan2(x * 0.35, z + 9) + (random() - 0.5) * 0.35,
    pose: random() < 0.6 ? 'bowed' : 'clasped', size: 0.93 + random() * 0.13, ...extra });
  add(3.75, -4.95, { pose: 'clasped', yaw: 0.1, size: 1.02 });
  for (const s of [-1, 1]) {
    for (const [x, z] of [[2.1, -5.3], [5.4, -5.2], [6.6, -3.9], [8.2, -4.7], [5.2, -3.3], [7.4, -2.2], [8.9, -1.1], [6.1, -0.9], [7.6, 0.6],
      [5.6, 7.4], [7.3, 8.2], [4.1, 8.7], [8.4, 6.9]]) {
      if (s < 0 && (x === 5.4 || x === 5.2 || z === 8.2 || z === 6.9)) continue;
      const away = s > 0 && z === -0.9 ? 'f068_birth_rung' : s < 0 && z === -2.2 ? 'f068_rest_rung' : undefined;
      add(s * (x + (random() - 0.5) * 0.5), z + (random() - 0.5) * 0.4, { leaves: away });
    }
  }
  return people;
})();

export function relics(scene, kit, solid, obstacles) {
  const { put, flush, block, round, ring, rock, stone, plaster, metal } = kit;
  const slab = (...a) => put(block, stone, ...a), bar = (...a) => put(block, metal, ...a);
  const random = randomSource(8168);

  for (const { at: [x, y, z] } of Object.values(fires)) {
    solid(x, y, z, 0.86, 0.95, 0.86);
    for (let i = 0; i < 3; i++) {
      const a = i * pi * 2 / 3;
      bar(iron, x + Math.sin(a) * 0.34, y + 0.32, z + Math.cos(a) * 0.34, 0.07, 0.72, 0.07, Math.cos(a) * -0.26, 0, Math.sin(a) * 0.26);
    }
    put(round, metal, iron, x, y + 0.62, z, 0.94, 0.18, 0.94);
    put(ring, metal, brass, x, y + 0.71, z, 0.47, 0.47, 1.2, pi / 2);
    for (let i = 0; i < 16; i++) {
      const a = random() * 6.3, r = random() * 0.34;
      put(rock, plaster, i % 3 ? 0x2a2320 : 0x6a2f1a, x + Math.sin(a) * r, y + 0.74, z + Math.cos(a) * r, 0.15, 0.12, 0.15, random(), random(), 0);
    }
    for (let i = 0; i < 9; i++) put(rock, stone, 0x7d756d, x + (random() - 0.5) * 1.5, y + 0.04, z + (random() - 0.5) * 1.5, 0.22, 0.12, 0.2, 0, random() * 3);
  }

  // The registry wall. From the lift you meet the door; its bolt is on the other side.
  const wallZ = -13.6, floor = -8;
  for (let i = 0; i < 14; i++) {
    const x = -20.5 + i;
    if (Math.abs(x + 17) < 0.8 || Math.abs(x + 16.5) < 0.1 || Math.abs(x + 17.5) < 0.1) continue;
    const h = 4.5 + Math.sin(i * 1.7) * 0.5;
    slab(i % 2 ? 0x9d9388 : 0x8f867c, x, floor + h / 2, wallZ, 1, h, 0.62);
    slab(0x5d5b5e, x, floor + 0.2, wallZ, 1.02, 0.5, 0.84);
  }
  solid(-19.55, floor, wallZ, 2.9, 4, 0.62);
  solid(-11.5, floor, wallZ, 9, 4, 0.62);
  for (const s of [-1, 1]) {
    slab(bone, -17 + s * 1.12, floor + 1.65, wallZ, 0.44, 3.3, 0.86);
    bar(brass, -17 + s * 0.93, floor + 1.28, wallZ - 0.4, 0.1, 0.3, 0.26);
  }
  solid(-18.2, floor, wallZ, 0.5, 4, 0.62);
  solid(-15.8, floor, wallZ, 0.5, 4, 0.62);
  slab(bone, -17, floor + 3.46, wallZ, 3, 0.5, 0.9);
  slab(0x9d9388, -17, floor + 4.1, wallZ, 2, 0.9, 0.6);
  // Shelves of name-books behind it; the western bays have fallen in.
  for (let i = 0; i < 20; i++) {
    const x = -20.2 + i * 0.64;
    if (Math.abs(x + 17) < 0.5) continue;
    const fallen = i < 2;
    slab(0x6f655d, x, floor + 1.55, -17.05, 0.08, 3.1, 0.5, fallen ? 0.3 : 0);
    for (let j = 0; j < 5; j++) {
      put(block, plaster, timber, x + 0.32, floor + 0.25 + j * 0.64, -17.05, 0.62, 0.05, 0.48);
      for (let k = 0; k < 4; k++) if (random() < 0.8) {
        put(block, plaster, [0x5b3a30, 0x3e4350, 0x6b5a43, 0x4a4038][k], x + 0.1 + k * 0.14, floor + 0.5 + j * 0.64, -16.98, 0.1, 0.36 + random() * 0.12, 0.3, 0, 0, (random() - 0.5) * 0.24);
      }
    }
  }
  for (let i = 0; i < 26; i++) put(block, plaster, i % 2 ? 0xa3957d : 0x5b4436, -20.6 - random() * 1.6, floor + 0.06 + random() * 0.2, -15.4 + random() * 2, 0.36, 0.07, 0.27, random() * 0.4, random() * 3, random() * 0.4);
  // Reading stand with the last book, just inside the door.
  put(block, plaster, timber, -15.2, floor + 0.55, -14.5, 0.12, 1.1, 0.12);
  put(block, plaster, 0xc4b494, -15.2, floor + 1.13, -14.5, 0.62, 0.05, 0.44, -0.4);

  // A spyglass somebody left on the White Tower, still trained on the one place the shutters have split.
  {
    const [x, y, z] = sites.slit;
    for (let i = 0; i < 3; i++) {
      const a = i * pi * 2 / 3 + 0.5;
      put(round, plaster, timber, x + 0.75 + Math.cos(a) * 0.2, y + 0.62, z + Math.sin(a) * 0.2, 0.05, 1.32, 0.05, Math.sin(a) * -0.32, 0, Math.cos(a) * 0.32);
    }
    put(round, metal, iron, x + 0.75, y + 1.27, z, 0.16, 0.12, 0.16);
    for (const [color, along, thick, long] of [[brass, 0, 0.1, 0.86], [brass, 0.52, 0.14, 0.3], [iron, -0.46, 0.075, 0.12]]) {
      put(round, metal, color, x + 0.75 + along * 0.839, y + 1.39 + along * 0.1, z - along * 0.545, thick, long, thick, 0, 0.576, pi / 2 + 0.1);
    }
  }

  // New shoes, held close by a man with none.
  for (const s of [-1, 1]) {
    put(rock, plaster, 0xc08a52, sites.barefoot[0] + s * 0.06, 0.62, sites.barefoot[2] - 0.62, 0.1, 0.08, 0.2, 0.2, 0.1);
  }
  flush(scene);

  const leaf = (() => {
    for (let i = 0; i < 6; i++) put(block, plaster, i % 2 ? 0x57403a : 0x4a352f, 0.16 + i * 0.3, 1.46, 0, 0.29, 2.9, 0.15);
    for (const y of [0.4, 1.28, 2.45]) bar(iron, 0.91, y, 0, 1.8, 0.14, 0.2);
    const g = new T.Group();
    flush(g);
    g.position.set(-17.91, floor, wallZ);
    scene.add(g);
    return g;
  })();
  const shut = new T.Box3(new T.Vector3(-18, floor, wallZ - 0.2), new T.Vector3(-16, floor + 3, wallZ + 0.2));
  obstacles.push(shut);

  // Statues. They are the same figures that get up and walk, carved to stone where they knelt.
  const maker = kneelerMaker();
  const sets = Object.fromEntries(['bowed', 'clasped', 'raised', 'risen'].map(pose => {
    const mesh = new T.InstancedMesh(maker.statue(pose), maker.ash, crowd.length + 8);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return [pose, mesh];
  }));
  // A few more knelt before other doors that stayed shut.
  const others = [[23.7, 4, -1.2, 0, 'bowed'], [-24.6, -4, 9.2, 0.6, 'clasped'], [-1.6, -10, 8.2, 0, 'bowed'], [1.4, -10, 7.2, 0.1, 'clasped'], [-3, 0, -38.6, 0, 'bowed'], [2.7, 0, -39.1, 0.1, 'bowed']];
  for (const p of crowd) {
    p.box = new T.Box3(new T.Vector3(p.x - 0.26, 0, p.z - 0.36), new T.Vector3(p.x + 0.26, 1, p.z + 0.3));
    obstacles.push(p.box);
  }
  for (const [x, y, z] of others) solid(x, y, z, 0.5, 0.9, 0.6);
  const m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), at = new T.Vector3(), size = new T.Vector3();
  let seen = '';
  function gather(state, below) {
    const key = [below, state.f068_birth_rung, state.f068_rest_rung, state.f068_mourner_defeated, state.f068_relieved].join();
    if (key === seen) return;
    seen = key;
    for (const mesh of Object.values(sets)) mesh.count = 0;
    const place = (pose, x, y, z, yaw, k) => {
      const mesh = sets[pose];
      m.compose(at.set(x, y, z), q.setFromAxisAngle(up, yaw), size.setScalar(k));
      mesh.setMatrixAt(mesh.count++, m);
      mesh.instanceMatrix.needsUpdate = true;
    };
    const waiting = !both(state), morning = state.f068_mourner_defeated;
    answered.visible = !!state.f068_relieved;
    for (const p of below ? [] : crowd) { // From underground the plaza is overhead and out of sight.
      // Two went ahead and did not come back. The father stays where he is, with the shoes.
      const gone = p.leaves && state[p.leaves], up = morning && p !== crowd[0];
      p.box.min.y = gone ? -99 : 0;
      p.box.max.y = gone ? -98 : up ? 1.7 : 1;
      if (!gone) place(waiting ? p.pose : up ? 'risen' : 'raised', p.x, 0, p.z, p.yaw, p.size);
    }
    for (const [x, y, z, yaw, pose] of others) place(waiting ? pose : morning ? 'risen' : 'raised', x, y, z, yaw, 1);
  }
  // The name, cut by someone who had never held a chisel. Too deep, and not quite level.
  const answered = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.font = 'bold 74px Georgia, "PMingLiU", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.translate(128, 64);
    ctx.rotate(-0.045);
    for (const [dx, dy, color] of [[0, 4, '#e9dfc9'], [0, 0, '#121110']]) {
      ctx.fillStyle = color;
      ctx.fillText(t('伊　芙', 'Ive'), dx, dy);
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const [x, y, z] = sites.number;
    const cut = new T.Mesh(new T.PlaneGeometry(0.72, 0.36), new T.MeshStandardMaterial({ map, transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
    cut.position.set(x, y + 0.68, z + 0.2);
    cut.visible = false;
    scene.add(cut);
    return cut;
  })();
  let swing = 0;
  function update(time, dt, state, player) {
    gather(state, player.y < -5);
    const open = state.f068_pin !== '門栓';
    swing = T.MathUtils.damp(swing, open ? 1 : 0, 2.4, dt);
    leaf.rotation.y = swing * 1.72;
    shut.min.y = open ? -99 : floor;
    shut.max.y = open ? -98 : floor + 3;
  }
  return { update };
}
