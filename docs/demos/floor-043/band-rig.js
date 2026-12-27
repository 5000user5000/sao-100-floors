// 攻略組的人：柯林、巴頓、灰雀，還有守在外圈的三十二人。模型是全塔共用的 NPC，這裡替他們裝上能打鬥的骨架和兵器。
// 尺寸以身高為一，面向 +z，左手在 +x。姿勢怎麼算見 blade-rig.js。
import { T } from './kit.js';
import { createPoser, slam, smooth } from './blade-rig.js';
import { blade, block, bulwarkArms, drift, feet, frame, fuse, outfit, sized } from './keep-rig.js';
import { bind } from './puppet-rig.js';
import { thin } from './thin.js';

const { sin, abs } = Math;
const steel = new T.MeshStandardMaterial({ color: 0xc3ccd6, metalness: 0.85, roughness: 0.26 }),
  gilt = new T.MeshStandardMaterial({ color: 0xb98a3c, metalness: 0.8, roughness: 0.36 }),
  navy = new T.MeshStandardMaterial({ color: 0x20304f, metalness: 0.1, roughness: 0.75 }),
  plate = new T.MeshStandardMaterial({ color: 0x8f969e, metalness: 0.75, roughness: 0.4 });
// 帶著原本骨架的模型先凍成一塊。
function freeze(source) {
  const out = new T.Group(),
    v = new T.Vector3();
  source.updateMatrixWorld(true);
  source.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone(),
      p = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < p.length / 3; i++) {
      if (o.isSkinnedMesh) o.getVertexPosition(i, v);
      else v.fromBufferAttribute(g.attributes.position, i);
      v.applyMatrix4(o.matrixWorld).toArray(p, i * 3);
    }
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    for (const k of ['skinIndex', 'skinWeight']) g.deleteAttribute(k);
    g.computeVertexNormals();
    out.add(new T.Mesh(g, o.material));
  });
  return out;
}
const hilt = (wide, long) => fuse([block(wide, 0.016, 0.024, 0, 0.034, 0), new T.CylinderGeometry(0.0095, 0.011, long, 7).translate(0, 0.03 - long / 2, 0), new T.SphereGeometry(0.016, 8, 6).translate(0, 0.03 - long, 0)]),
  saber = [['sword', blade(0.017, 0.005, 0.04, 0.48, 0.58), steel], ['sword', hilt(0.09, 0.13), gilt]],
  knife = [['sword', blade(0.011, 0.004, 0.02, 0.13, 0.19), steel], ['sword', hilt(0.045, 0.08), navy]],
  tower = [['blade', bulwarkArms[0][1], plate, 'shield'], ['blade', bulwarkArms[1][1], gilt, 'rim'], ['sword', blade(0.021, 0.006, 0.04, 0.42, 0.5), steel], ['sword', hilt(0.12, 0.13), gilt]];

const legs = { hips: 0.15, torso: 0.17, head: 0.13, arm: 0.075, fore: 0.055, hand: 0.05, leg: 0.085, shin: 0.075, foot: 0.075 };
const sideOf = (x) => (x > 0 ? 'L' : 'R');
// 外衣的下襬：一半跟著骨盆，一半跟著同一側的大腿。
const hem = (x, k) => [['hips', 1 - k], ['leg' + sideOf(x), k]];
const cast = {
  corin: {
    tall: 1.855,
    j: { hips: 0.98, waist: 1.07, neck: 1.51, shoulder: [0.165, 1.41, 0], elbow: [0.275, 1.2, 0.01], wrist: [0.34, 1.05, 0.06], tips: [0.395, 0.92, 0.09], hip: [0.1, 0.92, 0], knee: [0.1, 0.52, 0], ankle: [0.115, 0.11, -0.03] },
    hand: [0.372, 0.965, 0.085],
    whole: 700,
    arms: saber,
    own(x, y, z) {
      const a = abs(x);
      if (y > 1.52 || (z < -0.09 && y > 1.36)) return 'head';
      if (y > 1.26 && a > 0.09 && a > 0.16 - (1.5 - y) * 0.2) return [['torso', 0.55], ['arm' + sideOf(x), 0.45]];
      if (y < 1.0 && y > 0.7 && a < 0.27) return hem(x, 0.55 * smooth((1.0 - y) / 0.2));
      if (z < -0.13 && y < 1.1 && y > 0.55) return 'hips';
    },
  },
  barton: {
    tall: 1.696,
    cell: 0.0115,
    j: { hips: 0.93, waist: 1.02, neck: 1.42, shoulder: [0.215, 1.33, 0], elbow: [0.33, 1.1, 0], wrist: [0.425, 0.93, 0.05], tips: [0.465, 0.78, 0.1], hip: [0.1, 0.84, 0], knee: [0.13, 0.48, 0], ankle: [0.165, 0.1, -0.02] },
    hand: [0.445, 0.86, 0.07],
    cape: [0, 1.36, -0.06],
    whole: 120,
    arms: tower,
    own(x, y, z) {
      const a = abs(x),
        k = smooth((1.36 - y) / 0.5);
      if (abs(x - (0.17 + (1.05 - y) * 0.29)) < 0.045 && y < 1.02 && y > 0.33 && z > -0.03) return 'hips';
      if (y < 1.38 && y > 0.14 && (z < -0.05 - (1.36 - y) * 0.05 || (y < 0.78 && a > 0.265))) return [['torso', 1 - k], ['cape', k]];
      if (y < 0.94 && y > 0.55 && a < 0.27 && (z > 0.075 || a > 0.17)) return hem(x, 0.6 * smooth((0.94 - y) / 0.2));
      if (y <= 0.55 && y > 0.33 && a < 0.29 && z > 0.105) return hem(x, 0.6);
    },
  },
  wren: {
    tall: 1.713,
    cell: 0.0105,
    j: { hips: 0.93, waist: 1.0, neck: 1.43, shoulder: [0.185, 1.34, -0.01], elbow: [0.32, 1.13, -0.01], wrist: [0.43, 0.97, 0.05], tips: [0.49, 0.82, 0.08], hip: [0.1, 0.84, 0], knee: [0.145, 0.5, 0], ankle: [0.17, 0.1, -0.02] },
    hand: [0.468, 0.89, 0.065],
    whole: 120,
    arms: knife,
    own(x, y, z) {
      const a = abs(x);
      if (y > 1.46) return 'head';
      if (z < -0.085 && y > 1.06) return 'torso';
      if (y > 0.84 && y < 1.07 && a < 0.3) return 'hips';
    },
  },
  guard: {
    tall: 1.711,
    cell: 0.0125,
    j: { hips: 0.93, waist: 1.02, neck: 1.42, shoulder: [0.2, 1.33, 0], elbow: [0.34, 1.11, 0], wrist: [0.445, 0.94, 0.04], tips: [0.5, 0.81, 0.07], hip: [0.1, 0.84, 0], knee: [0.145, 0.45, 0], ankle: [0.19, 0.1, -0.02] },
    hand: [0.475, 0.87, 0.055],
    cape: [0, 1.36, -0.06],
    whole: 120,
    arms: saber,
    own(x, y, z) {
      const a = abs(x),
        k = smooth((1.36 - y) / 0.5);
      if (abs(x - (0.2 + (0.95 - y) * 0.36)) < 0.05 && y < 0.95 && y > 0.3 && z > -0.03) return 'hips';
      if (y < 1.38 && y > 0.28 && (z < -0.06 - (1.36 - y) * 0.05 || (y < 0.8 && a > 0.26))) return [['torso', 1 - k], ['cape', k]];
      if (y < 0.94 && y > 0.52 && a < 0.24) return hem(x, 0.55 * smooth((0.94 - y) / 0.2));
    },
  },
};
const casts = Object.fromEntries(Object.entries(cast).map(([id, o]) => {
  const at = sized(o.tall),
    flip = ([x, y, z]) => [-x, y, z];
  return [id, { ...o, at, palm: { L: at(...o.hand), R: at(...flip(o.hand)) } }];
}));
// 三位的骨架。source 是載入的模型。
export function bindBand(id, source) {
  const o = casts[id],
    { at, palm } = o,
    plan = [
      ...frame(at, o.j, legs),
      ...(o.cape ? [{ name: 'cape', parent: 'torso', at: at(...o.cape), caps: [] }] : []),
      { name: 'sword', parent: 'foreR', at: palm.R, caps: [] },
      { name: 'blade', parent: 'foreL', at: palm.L, caps: [] },
    ];
  return outfit(
    bind(id, o.cell ? thin(source, o.cell) : freeze(source), {
      plan,
      soft: 0.012,
      whole: o.whole,
      prep(geo) {
        const p = geo.attributes.position,
          own = new Array(p.count);
        for (let i = 0; i < p.count; i++) {
          const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
          own[i] = o.own(x, y, z);
          p.setXYZ(i, ...at(x, y, z));
        }
        return own;
      },
    }),
    o.arms,
  );
}

const still = { hips: [0, 0, 0], low: [0], lean: [0], turn: [0], shake: [0], grip: [0], gap: [0] };
// 劍在手上備戰。
const ready = { ...still, H: [-0.17, 0.56, 0.19], S: [0.12, 0.74, 0.66], W: [1], G: [0.2, 0.56, 0.1], Z: [0, 1, 0], V: [0], torso: [0.1, 0.24, 0], head: [0.02, -0.2, 0], low: [0.025], legs: [-0.28, 0.24, 0.3, 0.24] },
  // 休息時劍尖垂著，重心放鬆。
  easy = { ...still, H: [-0.2, 0.47, 0.05], S: [-0.1, -0.86, 0.5], W: [1], G: [0.2, 0.47, 0.04], Z: [0, 1, 0], V: [0], torso: [0.01, 0, 0], head: [0.03, 0, 0], low: [0.002], legs: [-0.03, 0.05, 0.03, 0.04] },
  walled = { ...ready, H: [-0.24, 0.55, 0.08], S: [-0.12, 0.92, 0.3], G: [0.12, 0.6, 0.22], Z: [0.03, 1, 0.05], V: [0.06], torso: [0.12, 0.3, 0], head: [0, -0.26, 0], low: [0.04] },
  // 塔盾立在身側，手搭著盾緣。
  rested = { ...easy, G: [0.25, 0.5, 0.05], Z: [0.06, 1, 0], V: [0.9] };
const kneel = { H: [-0.16, 0.4, 0.22], S: [0.05, -0.95, 0.3], G: [0.12, 0.42, 0.2], torso: [0.45, 0, 0], head: [0.25, 0, 0], low: [0.2], legs: [-1, 0.35, 1.6, 1.35] },
  reel = { H: [-0.34, 0.62, -0.02], S: [-0.7, 0.5, -0.3], G: [0.34, 0.64, 0], torso: [-0.28, 0.2, 0.1], head: [-0.3, 0.1, 0], lean: [-0.06], legs: [0.3, -0.25, 0.3, 0.45] };
const wide = { H: [-0.28, 0.82, -0.04], S: [-0.35, 0.65, -0.68], torso: [-0.05, -0.6, 0], head: [0.05, 0.5, 0], lean: [-0.03], legs: [-0.35, 0.3, 0.3, 0.25] },
  down = { H: [0.1, 0.42, 0.3], S: [0.62, -0.45, 0.64], torso: [0.32, 0.6, 0], head: [-0.15, -0.45, 0], low: [0.05], lean: [0.07], legs: [-0.7, 0.5, 0.6, 0.25] },
  back = { H: [-0.32, 0.62, 0.14], S: [-0.86, 0.32, 0.4], W: [0], torso: [0.12, -0.55, 0], head: [-0.05, 0.45, 0], low: [0.04], lean: [0.08], legs: [-0.6, 0.45, 0.45, 0.3] },
  stab = { H: [-0.02, 0.62, 0.42], S: [0.02, -0.02, 1], torso: [0.28, 0.5, 0], head: [-0.2, -0.4, 0], G: [0.24, 0.6, -0.2], low: [0.07], lean: [0.12], legs: [-1, 0.72, 0.6, 0.2] },
  flick = { H: [-0.2, 0.92, -0.08], S: [0, 0.5, -0.86], G: [0.16, 0.7, 0.3], torso: [-0.12, -0.5, 0], head: [0.1, 0.42, 0], lean: [-0.05], legs: [-0.55, 0.35, 0.35, 0.2] },
  let_ = { H: [0.02, 0.66, 0.42], S: [0.05, 0.02, 1], G: [0.26, 0.56, -0.1], torso: [0.3, 0.45, 0], head: [-0.2, -0.35, 0], low: [0.05], lean: [0.08], legs: [-0.7, 0.5, 0.5, 0.25] },
  raised = { H: [-0.12, 1.02, 0.08], S: [0.02, 0.99, 0.05], G: [0.22, 0.55, 0.12], torso: [-0.1, 0, 0], head: [-0.25, 0, 0], low: [0] };
const clips = {
  cuts: [[0, {}], [0.18, wide, smooth], [0.26, wide], [0.36, down, slam], [0.48, down], [0.6, back, slam], [0.8, back], [1.15, {}, smooth]],
  thrust: [[0, {}], [0.2, { ...wide, S: [0.05, 0.1, 1], H: [-0.26, 0.62, -0.14] }, smooth], [0.32, stab, slam], [0.6, stab], [1, {}, smooth]],
  throw: [[0, {}], [0.22, flick, smooth], [0.3, flick], [0.38, let_, slam], [0.62, let_], [1, {}, smooth]],
  // 盾擊：把正面頂住。
  brace: [[0, {}], [0.16, { G: [0.04, 0.58, 0.2], torso: [0.3, 0.5, 0], low: [0.1], lean: [-0.05], legs: [-0.75, 0.6, 0.9, 0.6] }, smooth], [0.28, { G: [0.03, 0.62, 0.4], torso: [0.5, 0.45, 0], head: [-0.35, -0.35, 0], low: [0.08], lean: [0.14], legs: [-1, 0.75, 0.7, 0.35] }, slam], [0.7, { G: [0.04, 0.6, 0.32], torso: [0.42, 0.42, 0], head: [-0.3, -0.35, 0], low: [0.11], lean: [0.06], legs: [-0.9, 0.7, 0.95, 0.55] }, smooth], [30, { G: [0.04, 0.6, 0.32], torso: [0.42, 0.42, 0], head: [-0.3, -0.35, 0], low: [0.11], lean: [0.06], legs: [-0.9, 0.7, 0.95, 0.55] }]],
  // 蹲下釘楔子，一秒一下。
  drive: [[0, {}], [0.3, { ...kneel, H: [-0.12, 0.74, 0.16], S: [0, 0.5, -0.86] }, smooth], ...Array.from({ length: 12 }, (_, k) => [[0.5 + k * 0.6, { ...kneel, H: [-0.12, 0.78, 0.12], S: [0, 0.5, -0.86] }, smooth], [0.62 + k * 0.6, { ...kneel, H: [-0.05, 0.42, 0.3], S: [0, 0.05, 1], shake: [0.5] }, slam]]).flat()],
  cheer: [[0, {}], [0.35, raised, slam], [0.9, { ...raised, H: [-0.12, 0.94, 0.1] }, smooth], [1.4, raised, slam], [2, { ...raised, H: [-0.12, 0.94, 0.1] }, smooth], [2.5, raised, slam], [60, raised]],
  rise: [[0, kneel], [0.8, {}, smooth]],
};
const build = (hand, base) =>
  createPoser({
    base,
    clips,
    hand,
    bound: kneel,
    reel,
    spent: kneel,
    heft: 0.5,
    stride: 0.7,
    extra(rig, now, age, name) {
      feet(rig, now, name);
      const go = rig.go ?? 0;
      rig.bone.cape?.rotation.set(-now.torso[0] * 0.7 - 0.3 * go + 0.03 * sin(age * 1.4) + 0.05 * go * sin(age * 8), 0, 0.03 * sin(age * 1.1));
    },
  });
const posers = Object.fromEntries(Object.entries(casts).map(([id, o]) => [id, { calm: build(o.palm, id === 'barton' ? rested : easy), keen: build(o.palm, id === 'barton' ? walled : ready) }]));
// calm 是在營地休息，其餘時間都握著兵器。
export function poseBand(rig, state) {
  drift(rig, state.pace, 5);
  posers[rig.kind][state.calm ? 'calm' : 'keen'](rig, state);
}
// 測試頁用。
export const bandClips = clips;
export const bindCorin = (g) => bindBand('corin', g),
  bindBarton = (g) => bindBand('barton', g),
  bindWren = (g) => bindBand('wren', g),
  bindGuard = (g) => bindBand('guard', g);
export const poseCorin = poseBand,
  poseBarton = poseBand,
  poseWren = poseBand,
  poseGuard = poseBand;
