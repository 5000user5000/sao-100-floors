// 塔裡三種怪物的骨架和動作：重甲盾衛、骷髏劍士、石像鬼。模型是全塔共用的，本身沒有關節，也沒有拿東西。
// 塔盾、重劍、骨劍和石像鬼背上那對翅膀由這裡補上。尺寸以身高為一，面向 +z，左手在 +x。姿勢怎麼算見 blade-rig.js。
import { T } from './kit.js';
import { both, createPoser, heave, slam, smooth } from './blade-rig.js';
import { fan, stand } from './limb-rig.js';
import { bind } from './puppet-rig.js';
import { thin } from './thin.js';

const { sin, cos, PI, max, abs } = Math;
export const sized = (tall, deep = 0) => (x, y, z) => [x / tall, y / tall, (z - deep) / tall];
// 人形的十四根骨頭。j 是各關節在模型裡的位置，r 是各段多粗。
export function frame(at, j, r) {
  const seg = (a, b, k) => [at(...a), at(...b), k / 1.71];
  return [
    { name: 'hips', parent: null, at: at(0, j.hips, 0), caps: [seg([-0.06, j.hips - 0.04, 0], [0.06, j.hips - 0.04, 0], r.hips)] },
    { name: 'torso', parent: 'hips', at: at(0, j.waist, 0), caps: [seg([0, j.waist + 0.1, 0], [0, j.neck - 0.14, -0.02], r.torso), ...(r.collar ? [seg([-0.12, j.neck - 0.08, -0.03], [0.12, j.neck - 0.08, -0.03], r.collar)] : [])] },
    { name: 'head', parent: 'torso', at: at(0, j.neck, 0), caps: [seg([0, j.neck + 0.1, 0.02], [0, j.neck + 0.22, 0.02], r.head)] },
    ...both('arm', 'torso', at(...j.shoulder), [seg(j.shoulder.map((v, i) => (i ? v : v + 0.02)), j.elbow, r.arm)]),
    ...both('fore', 'arm*', at(...j.elbow), [seg(j.elbow, j.wrist, r.fore), seg(j.wrist, j.tips, r.hand)]),
    ...both('leg', 'hips', at(...j.hip), [seg(j.hip, j.knee, r.leg)]),
    ...both('shin', 'leg*', at(...j.knee), [seg(j.knee, j.ankle, r.shin)]),
    ...both('foot', 'shin*', at(...j.ankle), [seg([j.ankle[0], 0.04, j.ankle[2]], [j.ankle[0] + 0.03, 0.03, j.ankle[2] + 0.13], r.foot)]),
  ];
}
const scaled = (at) => (geo) => {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...at(p.getX(i), p.getY(i), p.getZ(i)));
};
// 綁好以後，每隻各自掛上兵器。hold 傳回要掛在哪根骨頭上的東西，材質各自一份才能單獨發亮。
export function outfit(mould, hold) {
  return {
    ...mould,
    raise(tall, paint = (m) => m.clone()) {
      const rig = mould.raise(tall, paint);
      for (const [bone, geo, mat, name] of hold) {
        const own = paint(mat),
          m = new T.Mesh(geo, own);
        rig.bone[bone].add(m);
        rig.skins.push(m);
        if (name) rig[name] = m;
      }
      return rig;
    },
  };
}
const steel = new T.MeshStandardMaterial({ color: 0x8b9099, metalness: 0.82, roughness: 0.36 }),
  black = new T.MeshStandardMaterial({ color: 0x3a3835, metalness: 0.7, roughness: 0.5 }),
  rust = new T.MeshStandardMaterial({ color: 0x5b4632, metalness: 0.72, roughness: 0.5 }),
  hide = new T.MeshStandardMaterial({ color: 0x4c3324, roughness: 0.9 }),
  slate = new T.MeshStandardMaterial({ color: 0x9a907f, roughness: 0.92, side: T.DoubleSide, flatShading: true }),
  ribs = new T.MeshStandardMaterial({ color: 0x2f2c2b, roughness: 0.6, metalness: 0.5 });
// 幾塊簡單的形狀併成一件。
export function fuse(list) {
  const P = [],
    N = [];
  for (const raw of list) {
    const g = raw.index ? raw.toNonIndexed() : raw;
    P.push(...g.attributes.position.array);
    N.push(...g.attributes.normal.array);
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  return out;
}
export const block = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z);
// 菱形剖面的劍身，由護手往上收成劍尖。
export function blade(w, d, from, to, tip) {
  const ring = [[w, 0], [0, d], [-w, 0], [0, -d]],
    rows = [[from, 1], [to, 0.82], [tip, 0]],
    P = [];
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 4; i++) {
      const [a, b] = [ring[i], ring[(i + 1) % 4]],
        q = (p, [y, k]) => [p[0] * k, y, p[1] * k];
      P.push(...q(a, rows[r]), ...q(a, rows[r + 1]), ...q(b, rows[r]), ...q(b, rows[r]), ...q(a, rows[r + 1]), ...q(b, rows[r + 1]));
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  return g;
}

// ---- 重甲盾衛 ----
const K = sized(1.718),
  KH = { L: K(0.495, 0.82, 0.12), R: K(-0.495, 0.82, 0.12) },
  knight = [
    ...frame(K, { hips: 0.93, waist: 1.02, neck: 1.42, shoulder: [0.26, 1.34, 0], elbow: [0.4, 1.08, 0.02], wrist: [0.485, 0.88, 0.08], tips: [0.52, 0.74, 0.15], hip: [0.11, 0.84, 0.03], knee: [0.155, 0.47, 0.05], ankle: [0.18, 0.12, 0.0] }, { hips: 0.16, torso: 0.2, head: 0.13, arm: 0.1, fore: 0.07, hand: 0.05, leg: 0.1, shin: 0.08, foot: 0.07 }),
    { name: 'cape', parent: 'torso', at: K(0, 1.36, -0.09), caps: [] },
    { name: 'sword', parent: 'foreR', at: KH.R, caps: [] },
    { name: 'blade', parent: 'foreL', at: KH.L, caps: [] },
  ];
export const bulwarkArms = (() => {
  // 塔盾：微彎的長方鐵板，中間一道脊，四邊包銅。
  const plate = new T.CylinderGeometry(0.42, 0.42, 0.66, 14, 1, true, -0.52, 1.04).translate(0, 0, -0.42),
    back = plate.clone().scale(1, 1, 1).translate(0, 0, -0.02);
  const inner = back.toNonIndexed();
  for (let i = 0, p = inner.attributes.position.array; i < p.length; i += 9) for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]];
  inner.computeVertexNormals();
  const edge = (y) => new T.TorusGeometry(0.42, 0.011, 5, 14, 1.04).rotateX(PI / 2).rotateY(-PI / 2 + 0.52).translate(0, y, -0.42),
    boss = new T.SphereGeometry(0.055, 14, 7, 0, PI * 2, 0, PI / 2).rotateX(PI / 2).translate(0, 0.02, 0);
  const small = (g) => g.translate(0, 0.02, 0.09).scale(0.82, 0.86, 0.9),
    face = small(fuse([plate, inner])),
    trim = small(fuse([edge(0.33), edge(-0.33), boss, block(0.028, 0.64, 0.03, 0, 0, 0.004), ...[-1, 1].flatMap((s) => [block(0.022, 0.66, 0.026, s * 0.207, 0, -0.053), ...[-0.24, -0.08, 0.1, 0.26].map((y) => new T.SphereGeometry(0.011, 6, 4).translate(s * 0.16, y, -0.03))])]));
  const cut = blade(0.044, 0.011, 0.07, 0.62, 0.74),
    hilt = fuse([block(0.21, 0.028, 0.034, 0, 0.055, 0), new T.CylinderGeometry(0.014, 0.014, 0.17, 7).translate(0, -0.03, 0), new T.SphereGeometry(0.026, 8, 6).translate(0, -0.125, 0)]);
  return [['blade', face, black, 'shield'], ['blade', trim, rust, 'rim'], ['sword', cut, steel], ['sword', hilt, rust]];
})();
export const bindBulwark = (source) =>
  outfit(
    bind('bulwark', thin(source, 0.0125), {
      plan: knight,
      soft: 0.012,
      prep(geo) {
        const p = geo.attributes.position,
          own = new Array(p.count);
        for (let i = 0; i < p.count; i++) {
          const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
            k = smooth((1.4 - y) / 0.5);
          // 披風掛在肩後，跟著步子晚一拍地晃。
          if (z < -0.062 && y < 1.4 && y > 0.12 && abs(x) < 0.38) own[i] = [['torso', 1 - k], ['cape', k]];
          p.setXYZ(i, ...K(x, y, z));
        }
        return own;
      },
    }),
    bulwarkArms,
  );
// Z 是盾牌的上緣指哪裡，V 是盾面往外轉多少。
const guard = { H: [-0.27, 0.56, 0.08], S: [-0.22, 0.94, -0.18], W: [1], G: [0.13, 0.62, 0.23], grip: [0], gap: [0], Z: [0.03, 1, 0.05], V: [0.06], torso: [0.1, 0.24, 0], head: [0.02, -0.2, 0], hips: [0, 0, 0], low: [0.025], lean: [0], legs: [-0.28, 0.24, 0.3, 0.24], turn: [0], shake: [0] };
const loft = { H: [-0.17, 0.96, -0.04], S: [0.05, 0.55, -0.84], torso: [-0.18, -0.35, 0], head: [0.15, 0.3, 0], G: [0.26, 0.6, 0.18], low: [0], lean: [-0.03] },
  split = { H: [-0.03, 0.44, 0.38], S: [0.04, -0.3, 0.95], torso: [0.5, 0.3, 0], head: [-0.25, -0.2, 0], G: [0.32, 0.6, 0.02], V: [0.5], low: [0.08], lean: [0.1], legs: [-0.85, 0.55, 0.75, 0.3] },
  cocked = { H: [-0.34, 0.64, -0.08], S: [-0.7, 0.25, -0.66], W: [2], torso: [0.12, -0.8, 0], head: [0, 0.65, 0], G: [0.1, 0.64, 0.24], low: [0.05], legs: [-0.5, 0.4, 0.5, 0.35] },
  swung = { H: [0.14, 0.56, 0.32], S: [0.92, 0.02, 0.38], W: [2], torso: [0.26, 0.95, 0], head: [-0.1, -0.7, 0], G: [0.32, 0.66, -0.1], V: [0.9], low: [0.07], lean: [0.06], legs: [0.35, -0.75, 0.2, 0.65] },
  braced = { H: [-0.3, 0.5, -0.1], S: [-0.35, 0.5, -0.8], G: [0.06, 0.58, 0.22], Z: [0, 0.98, -0.2], V: [0], torso: [0.42, 0.45, 0], head: [-0.2, -0.35, 0], low: [0.12], lean: [-0.08], legs: [-0.8, 0.6, 1, 0.7] },
  rammed = { H: [-0.3, 0.46, -0.16], S: [-0.3, 0.2, -0.93], G: [0.03, 0.62, 0.42], Z: [0, 0.94, 0.34], V: [0], torso: [0.55, 0.5, 0], head: [-0.35, -0.4, 0], low: [0.07], lean: [0.16], legs: [-1, 0.75, 0.7, 0.35] };
const slump = { H: [-0.26, 0.4, 0.16], S: [-0.5, -0.5, 0.7], G: [0.3, 0.44, 0.1], Z: [0.35, 0.92, 0.1], V: [0.6], torso: [0.6, 0, 0.1], head: [0.35, 0, 0.1], low: [0.16], legs: [-0.7, 0.45, 1.2, 1] };
export const bulwarkClips = {
  cleave: [[0, {}], [0.34, loft, smooth], [0.76, { ...loft, H: [-0.17, 0.99, -0.07], shake: [0.5] }], [0.86, { ...split, shake: [1] }, heave], [1.3, split], [1.95, {}, smooth]],
  sweep: [[0, {}], [0.34, cocked, smooth], [0.68, { ...cocked, torso: [0.12, -0.95, 0] }], [0.82, swung, slam], [1.2, { ...swung, torso: [0.3, 0.85, 0] }], [1.8, {}, smooth]],
  bash: [[0, {}], [0.3, braced, smooth], [0.86, { ...braced, lean: [-0.12], shake: [0.8] }], [0.98, rammed, slam], [1.32, rammed], [1.7, { ...rammed, lean: [0.06], shake: [0.3] }], [2.4, {}, smooth]],
};
const bulwarkStep = createPoser({
  base: guard,
  clips: bulwarkClips,
  hand: KH,
  bound: slump,
  reel: { H: [-0.38, 0.6, -0.06], S: [-0.8, 0.4, -0.4], G: [0.36, 0.66, 0], V: [0.8], torso: [-0.3, 0.2, 0.1], head: [-0.3, 0.1, 0], lean: [-0.07], legs: [0.3, -0.25, 0.3, 0.45] },
  spent: slump,
  heft: 1.2,
  stride: 0.5,
  extra(rig, now, age, name) {
    feet(rig, now, name);
    const go = rig.go ?? 0;
    rig.bone.cape.rotation.set(-now.torso[0] * 0.8 - 0.28 * go + 0.03 * sin(age * 1.4) + 0.05 * go * sin(age * 7), 0, 0.05 * sin(age * 1.1));
  },
});
export function feet(rig, now, name) {
  const free = name === 'idle' || name === 'chase' || name === 'roam';
  stand(rig, ['leg', 'shin', 'foot'], now, free ? 0.3 : 0).forEach((turned, i) => (rig.bone['foot' + 'LR'[i]].rotation.x = (free ? 0.7 * max(0, now.legs[i + 2] - 0.2) : 0) - turned));
}
export const drift = (rig, pace, top) => (rig.go = (rig.go ?? 0) + (Math.min(1, (pace ?? 0) / top) - (rig.go ?? 0)) * 0.12);
export function poseBulwark(rig, state) {
  drift(rig, state.pace, 2.6);
  bulwarkStep(rig, state);
}

// ---- 骷髏劍士 ----
const B = sized(1.705, -0.02),
  BH = { L: B(0.452, 0.84, 0.03), R: B(-0.452, 0.84, 0.03) },
  bones = [
    ...frame(B, { hips: 0.93, waist: 1.0, neck: 1.42, shoulder: [0.205, 1.34, -0.02], elbow: [0.32, 1.09, -0.04], wrist: [0.44, 0.92, -0.01], tips: [0.47, 0.76, 0.05], hip: [0.13, 0.86, -0.02], knee: [0.155, 0.46, -0.02], ankle: [0.165, 0.09, -0.05] }, { hips: 0.17, torso: 0.17, head: 0.12, arm: 0.07, fore: 0.05, hand: 0.05, leg: 0.05, shin: 0.075, foot: 0.06 }),
    { name: 'sword', parent: 'foreR', at: BH.R, caps: [] },
  ];
const boneArms = (() => {
  const cut = blade(0.026, 0.007, 0.045, 0.5, 0.58);
  return [['sword', cut, steel], ['sword', fuse([block(0.14, 0.02, 0.026, 0, 0.036, 0), new T.CylinderGeometry(0.011, 0.012, 0.12, 6).translate(0, -0.02, 0), new T.SphereGeometry(0.018, 7, 5).translate(0, -0.085, 0)]), rust], ['sword', new T.CylinderGeometry(0.0135, 0.0135, 0.07, 6).translate(0, -0.02, 0), hide]];
})();
export const bindBonesword = (source) =>
  outfit(
    bind('bonesword', thin(source, 0.0085), {
      plan: bones,
      soft: 0.007,
      prep(geo) {
        const p = geo.attributes.position,
          own = new Array(p.count);
        for (let i = 0; i < p.count; i++) {
          const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
            a = abs(x);
          // 腰甲和破布跟著骨盆，肩甲跟著肩膀，肋骨整排跟著胸口。
          if (y > 0.58 && y < 1 && a < 0.24 && !(a > 0.1 && a < 0.19 && z > -0.075 && z < 0.045 && y < 0.8)) own[i] = 'hips';
          else if (y >= 0.44 && y <= 0.58 && a < 0.09) own[i] = 'hips';
          else if (a < 0.1 && y > 0.98 && y < 1.43) own[i] = 'torso';
          else if (a < 0.17 && y > 1.05 && y < 1.32) own[i] = 'torso';
          p.setXYZ(i, ...B(x, y, z));
        }
        return own;
      },
    }),
    boneArms,
  );
const ward = { H: [-0.2, 0.6, 0.2], S: [-0.1, 0.72, 0.68], W: [1], G: [0.24, 0.62, 0.1], grip: [0], gap: [0], torso: [0.12, 0.3, 0], head: [0, -0.26, 0], hips: [0, 0, 0], low: [0.03], lean: [0], legs: [-0.35, 0.3, 0.35, 0.28], turn: [0], shake: [0] };
const cutA = { H: [-0.28, 0.88, -0.02], S: [-0.35, 0.62, -0.7], torso: [-0.08, -0.6, 0], head: [0.05, 0.5, 0], lean: [-0.03] },
  hitA = { H: [0.12, 0.46, 0.32], S: [0.66, -0.4, 0.62], torso: [0.32, 0.6, 0], head: [-0.15, -0.45, 0], low: [0.05], lean: [0.07], legs: [-0.7, 0.5, 0.6, 0.25] },
  hitB = { H: [-0.34, 0.66, 0.16], S: [-0.86, 0.3, 0.4], W: [0], torso: [0.12, -0.6, 0], head: [-0.05, 0.5, 0], low: [0.04], lean: [0.1], legs: [-0.6, 0.45, 0.45, 0.3] },
  nock = { H: [-0.25, 0.62, -0.2], S: [0.08, 0.06, 1], torso: [0.12, -0.85, 0], head: [0, 0.75, 0], G: [0.2, 0.66, 0.3], low: [0.09], lean: [-0.08], legs: [-0.6, 0.5, 0.85, 0.6] },
  pierce = { H: [-0.02, 0.62, 0.45], S: [0.02, -0.02, 1], torso: [0.32, 0.55, 0], head: [-0.25, -0.45, 0], G: [0.26, 0.6, -0.24], low: [0.08], lean: [0.14], legs: [-1.05, 0.75, 0.65, 0.2] },
  heap = { H: [-0.18, 0.36, 0.26], S: [-0.1, -0.5, 0.85], G: [0.18, 0.34, 0.24], torso: [0.75, 0, 0.12], head: [0.4, 0, 0.2], low: [0.2], legs: [-0.9, 0.5, 1.5, 1.2] };
export const boneClips = {
  twin: [[0, {}], [0.3, cutA, smooth], [0.45, { ...cutA, shake: [0.5] }], [0.55, hitA, slam], [0.68, hitA], [0.84, hitB, slam], [1.05, hitB], [1.55, {}, smooth]],
  lunge: [[0, {}], [0.34, nock, smooth], [0.62, { ...nock, shake: [0.6] }], [0.74, pierce, slam], [1.05, pierce], [1.7, {}, smooth]],
};
const boneStep = createPoser({
  base: ward,
  clips: boneClips,
  hand: BH,
  bound: heap,
  reel: { H: [-0.36, 0.64, -0.08], S: [-0.8, 0.5, -0.3], G: [0.34, 0.68, -0.05], torso: [-0.34, 0.3, 0.14], head: [-0.4, 0.2, 0.2], lean: [-0.07], legs: [0.35, -0.3, 0.3, 0.5] },
  spent: heap,
  heft: 0.6,
  stride: 0.62,
  extra(rig, now, age, name) {
    feet(rig, now, name);
    // 骨頭接得鬆，走起來頭和肋骨喀啦喀啦地晃。
    rig.bone.head.rotation.z += 0.05 * sin(age * 9) * (0.3 + (rig.go ?? 0));
  },
});
export function poseBonesword(rig, state) {
  drift(rig, state.pace, 3.9);
  boneStep(rig, state);
}

// ---- 石像鬼 ----
const G = sized(1.713),
  GH = { L: G(0.6, 0.62, 0.04), R: G(-0.6, 0.62, 0.04) },
  stoneman = [
    ...frame(G, { hips: 0.86, waist: 1.0, neck: 1.46, shoulder: [0.35, 1.31, -0.02], elbow: [0.49, 1.05, -0.03], wrist: [0.59, 0.78, 0], tips: [0.62, 0.5, 0.05], hip: [0.17, 0.78, 0.01], knee: [0.22, 0.47, -0.01], ankle: [0.26, 0.14, -0.05] }, { hips: 0.17, torso: 0.26, collar: 0.14, head: 0.14, arm: 0.17, fore: 0.13, hand: 0.09, leg: 0.12, shin: 0.12, foot: 0.12 }),
    ...both('wing', 'torso', G(0.12, 1.34, -0.24), []),
    ...both('tip', 'wing*', G(0.62, 1.72, -0.34), []),
    { name: 'sword', parent: 'foreR', at: GH.R, caps: [] },
  ];
// 背上補一對石翅：黑鐵的骨指，中間是薄石片。
const stoneWings = [1, -1].flatMap((k) => {
  const s = k > 0 ? 'L' : 'R',
    root = [0, 0, 0],
    wrist = [0.29, 0.222, -0.058],
    P = [],
    tri = (a, b, c) => P.push(...a, ...b, ...c),
    bone = (a, b, r) => {
      const v = new T.Vector3(...b).sub(new T.Vector3(...a));
      return new T.CylinderGeometry(r * 0.45, r, v.length(), 6)
        .translate(0, v.length() / 2, 0)
        .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()))
        .translate(...a);
    },
    flat = (list) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap((v, i) => (i % 3 ? [v] : [v * k])), 3));
      g.computeVertexNormals();
      return g;
    };
  // 內側的一片掛在上臂，外側三片掛在翅尖。
  const inner = [[0.02, -0.3, -0.07], [0.14, -0.26, -0.1]],
    ends = [[0.52, -0.02, -0.12], [0.42, -0.24, -0.13], [0.24, -0.36, -0.12]].map((p) => p.map((v, i) => v - (i === 0 ? 0 : 0))),
    web = (a, b, c, d) => (tri(a, b, c), tri(a, c, d));
  web(root, wrist, [0.2, -0.12, -0.1], inner[0]);
  tri(wrist, [0.24, -0.36, -0.12], [0.2, -0.12, -0.1]);
  const near = flat(P.splice(0)),
    off = (p) => p.map((v, i) => v - wrist[i]),
    zero = [0, 0, 0],
    dent = (a, b) => a.map((v, i) => (v + b[i]) / 2 + (i === 1 ? 0.07 : 0) - (i === 0 ? 0.03 : 0));
  for (let i = 0; i < 2; i++) {
    const [a, b] = [off(ends[i]), off(ends[i + 1])],
      m = dent(a, b);
    tri(zero, a, m);
    tri(zero, m, b);
  }
  const far = flat(P);
  const mir = (g) => (k > 0 ? g : flip(g));
  return [
    ['wing' + s, near, slate],
    ['tip' + s, far, slate],
    ['wing' + s, mir(fuse([bone(root, wrist, 0.03), bone(root, inner[0], 0.016)])), ribs],
    ['tip' + s, mir(fuse([...ends.map((e) => bone(zero, off(e), 0.017)), new T.SphereGeometry(0.03, 7, 5), bone(zero, [0.02, 0.09, 0.02], 0.02)])), ribs],
  ];
});
function flip(g) {
  const p = g.attributes.position.array,
    n = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 3) ((p[i] *= -1), (n[i] *= -1));
  for (let i = 0; i < p.length; i += 9)
    for (const a of [p, n]) for (let j = 0; j < 3; j++) [a[i + 3 + j], a[i + 6 + j]] = [a[i + 6 + j], a[i + 3 + j]];
  return g;
}
export const bindGargoyle = (source) =>
  outfit(bind('gargoyle', thin(source, 0.0145), { plan: stoneman, soft: 0.006, prep: scaled(G) }), stoneWings);
// 手沒拿東西，S 只是佔位。wings 是翅膀的上揚、後掠、外節收合。
const perched = { H: [-0.33, 0.46, 0.16], S: [0, 1, 0], W: [1], G: [0.33, 0.46, 0.16], grip: [0], gap: [0], torso: [0.24, 0, 0], head: [-0.16, 0, 0], hips: [0, 0, 0], low: [0.06], lean: [0], legs: [-0.35, 0.3, 0.5, 0.4], turn: [0], shake: [0], wings: [-0.1, 0.7, 0.9] };
const soar = { H: [-0.36, 0.44, 0.02], G: [0.36, 0.44, 0.02], torso: [0.3, 0, 0], head: [-0.3, 0, 0], hips: [0.42, 0, 0], legs: [0.35, 0.5, 0.75, 0.9], low: [-0.02], wings: [0.25, 0.05, -0.1] },
  tuck = { H: [-0.34, 0.72, 0.08], G: [0.34, 0.72, 0.08], torso: [-0.15, 0, 0], head: [0.2, 0, 0], hips: [0.1, 0, 0], legs: [-0.6, -0.4, 1.3, 1.2], wings: [0.75, 0, -0.2] },
  drop = { H: [-0.22, 0.6, 0.4], G: [0.22, 0.6, 0.4], torso: [0.55, 0, 0], head: [-0.45, 0, 0], hips: [0.5, 0, 0], legs: [0.3, 0.4, 0.3, 0.4], wings: [0.5, 1, 0.9] },
  crash = { H: [-0.26, 0.2, 0.34], G: [0.26, 0.2, 0.34], torso: [0.75, 0, 0], head: [-0.45, 0, 0], low: [0.2], lean: [0.05], legs: [-1.1, 0.5, 1.7, 1.3], wings: [0.55, 0.15, -0.1] },
  clawR = { H: [-0.42, 0.78, -0.06], torso: [-0.05, -0.65, 0], head: [0, 0.5, 0], G: [0.28, 0.5, 0.26], wings: [0.3, 0.3, 0.2] },
  tearR = { H: [0.12, 0.42, 0.4], torso: [0.4, 0.6, 0], head: [-0.2, -0.45, 0], G: [0.42, 0.74, -0.02], low: [0.09], lean: [0.08], legs: [-0.75, 0.5, 0.8, 0.35], wings: [0.1, 0.8, 0.6] },
  tearL = { G: [-0.12, 0.42, 0.4], torso: [0.42, -0.6, 0], head: [-0.2, 0.45, 0], H: [-0.42, 0.62, 0], low: [0.09], lean: [0.12], legs: [0.5, -0.75, 0.35, 0.8], wings: [0.1, 0.8, 0.6] },
  spentG = { H: [-0.28, 0.26, 0.28], G: [0.28, 0.26, 0.28], torso: [0.7, 0, 0.06], head: [0.3, 0, 0.1], low: [0.2], legs: [-0.8, 0.45, 1.5, 1.2], wings: [-0.5, 0.6, 0.6] };
export const gargoyleClips = {
  dive: [[0, soar], [0.3, tuck, smooth], [0.9, { ...tuck, shake: [0.8] }], [1.0, drop, slam], [1.22, drop], [1.28, { ...crash, shake: [1.4] }, slam], [1.6, crash], [2.1, {}, smooth]],
  rake: [[0, {}], [0.32, clawR, smooth], [0.5, { ...clawR, shake: [0.4] }], [0.58, tearR, slam], [0.7, tearR], [0.82, tearL, slam], [1.05, tearL], [1.6, {}, smooth]],
};
const stoneStep = createPoser({
  base: perched,
  clips: gargoyleClips,
  hand: GH,
  bound: { ...perched, low: [0.16], legs: [-0.9, 0.4, 1.5, 1.2], torso: [0.5, 0, 0], head: [0.1, 0, 0] },
  reel: { H: [-0.44, 0.7, 0], G: [0.44, 0.66, 0], torso: [-0.3, 0.15, 0.12], head: [-0.3, 0.1, 0], lean: [-0.05], legs: [0.3, -0.25, 0.3, 0.45], wings: [0.6, 0, 0] },
  spent: spentG,
  heft: 1.4,
  stride: 0.42,
  extra(rig, now, age, name) {
    if (!rig.flying) feet(rig, now, name);
    const beat = rig.flying && name !== 'attack' ? 0.62 * sin(age * 7.4) : 0.04 * sin(age * 1.3);
    fan(rig, now.wings, beat);
    if (rig.flying) rig.bone.hips.position.y -= 0.03 * sin(age * 7.4 + 0.5);
  },
});
export function poseGargoyle(rig, state) {
  drift(rig, state.pace, 3.4);
  // 盤旋的時候身子放平，兩腿往後拖。
  const fly = rig.flying && !['attack', 'stagger', 'bound', 'rise'].includes(state.name);
  stoneStep(rig, fly ? { ...state, name: 'attack', clip: 'hover', pace: 0 } : state);
}
gargoyleClips.hover = [[0, soar], [9e9, soar]];
