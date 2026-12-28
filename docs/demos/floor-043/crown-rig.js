// 守層頭目三個形態的骨架和動作：戈爾貢、瑟拉菲娜、阿茲拉爾。模型是一整塊，兵器立在身旁：
// 載入以後綁上骨頭，把劍接到手上，翅膀分兩節，裙襬、斗篷和背後的五行輪各有一根骨頭。
// 尺寸以身高為一，面向 +z，左手在 +x。姿勢怎麼算見 blade-rig.js。
import { both, createPoser, heave, slam, smooth } from './blade-rig.js';
import { clamp, fan, stand } from './limb-rig.js';
import { bind } from './puppet-rig.js';

const { sin, cos, max, min, abs, hypot, PI } = Math;
const F = (n) => n / 60;
const sized = (tall, deep) => (x, y, z) => [x / tall, y / tall, (z - deep) / tall];
function frame(at, j, r) {
  const seg = (a, b, k) => [at(...a), at(...b), k];
  return [
    { name: 'hips', parent: null, at: at(0, j.hips, j.z), caps: [seg([-0.02, j.hips - 0.012, j.z], [0.02, j.hips - 0.012, j.z], r.hips)] },
    { name: 'torso', parent: 'hips', at: at(0, j.waist, j.z), caps: [seg([0, j.waist + 0.03, j.z], [0, j.neck - 0.05, j.z], r.torso)] },
    { name: 'head', parent: 'torso', at: at(0, j.neck, j.z), caps: [seg([0, j.neck + 0.03, j.z + 0.01], [0, j.neck + 0.075, j.z + 0.01], r.head)] },
    ...both('arm', 'torso', at(...j.shoulder), [seg(j.shoulder, j.elbow, r.arm)]),
    ...both('fore', 'arm*', at(...j.elbow), [seg(j.elbow, j.wrist, r.fore), seg(j.wrist, j.tips, r.hand)]),
    ...both('leg', 'hips', at(...j.hip), [seg(j.hip, j.knee, r.leg)]),
    ...both('shin', 'leg*', at(...j.knee), [seg(j.knee, j.ankle, r.shin)]),
    ...both('foot', 'shin*', at(...j.ankle), [seg([j.ankle[0], 0.012, j.ankle[2]], [j.ankle[0] + 0.004, 0.01, j.ankle[2] + 0.045], r.foot)]),
  ];
}
// 劍在模型裡尖端朝下。接到手上時掉過頭來，法線跟著轉。
function plant(geo, i, [hx, hy, hz], shaft, grip, deep, tall) {
  const p = geo.attributes.position,
    n = geo.attributes.normal;
  p.setXYZ(i, hx + (p.getX(i) - shaft) / tall, hy - (p.getY(i) - grip) / tall, hz - (p.getZ(i) - deep) / tall);
  n.setXYZ(i, n.getX(i), -n.getY(i), -n.getZ(i));
}
const feather = (s, a, from, wide) => {
  const k = smooth((a - from) / wide);
  return [['wing' + s, 1 - k], ['tip' + s, k]];
};
const step2 = (rig, now, name, lift = 0.3) => {
  const free = name === 'idle' || name === 'chase' || name === 'roam';
  if (rig.flying) return ['L', 'R'].forEach((s) => (rig.bone['foot' + s].rotation.x = 0.55));
  stand(rig, ['leg', 'shin', 'foot'], now, free ? lift : 0).forEach((turned, i) => (rig.bone['foot' + 'LR'[i]].rotation.x = (free ? 0.7 * max(0, now.legs[i + 2] - 0.2) : 0) - turned));
};
const drift = (rig, pace, top) => (rig.go = (rig.go ?? 0) + (min(1, (pace ?? 0) / top) - (rig.go ?? 0)) * 0.12);

// ---- 戈爾貢 ----
const GT = 0.632,
  GM = -0.135,
  g = sized(GT, 0),
  GH = { L: g(0.137, 0.238, 0.035), R: g(-0.137, 0.238, 0.035) };
export const bindGorgon = (source) =>
  bind('gorgon', source, {
    plan: [
      ...frame(g, { z: 0.005, hips: 0.3, waist: 0.335, neck: 0.485, shoulder: [0.088, 0.435, 0], elbow: [0.122, 0.36, 0.005], wrist: [0.137, 0.275, 0.028], tips: [0.133, 0.2, 0.045], hip: [0.045, 0.285, 0.005], knee: [0.073, 0.165, 0.022], ankle: [0.08, 0.045, -0.012] }, { hips: 0.1, torso: 0.13, head: 0.075, arm: 0.06, fore: 0.05, hand: 0.04, leg: 0.06, shin: 0.055, foot: 0.055 }),
      ...both('wing', 'torso', g(0.065, 0.425, -0.045), []),
      ...both('tip', 'wing*', g(0.175, 0.55, -0.055), []),
      { name: 'sword', parent: 'foreR', at: GH.R, caps: [] },
    ],
    soft: 0.011,
    whole: 260,
    prep(geo) {
      const p = geo.attributes.position,
        own = new Array(p.count);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        if (x > 0.3) {
          own[i] = 'sword';
          plant(geo, i, GH.R, 0.432, 0.505, 0, GT);
          continue;
        }
        const u = x - GM,
          a = abs(u),
          s = u > 0 ? 'L' : 'R';
        if ((z < -0.041 && a > 0.062 && y > 0.07) || a > 0.176) own[i] = feather(s, a, 0.15, 0.06);
        // 腰側的甲片垂在手旁邊，跟著腰。
        else if (a > 0.055 && a < 0.106 && y > 0.205 && y < 0.315) own[i] = y > 0.225 ? 'hips' : 'leg' + s;
        // 肩上的牢籠跟著胸甲，抬手才不會把它掀翻。
        else if (y > 0.46 && a > 0.045 && a < 0.135) own[i] = [['torso', 0.55], ['arm' + s, 0.45]];
        else if (y > 0.485 || (y > 0.47 && a < 0.03)) own[i] = 'head';
        p.setXYZ(i, ...g(u, y, z));
      }
      return own;
    },
  });
// 雙手握著處刑巨劍。劍刃朝向 W。
const gorgon = { H: [-0.2, 0.42, 0.2], S: [-0.62, -0.42, 0.62], W: [1], G: [0.29, 0.4, 0.13], grip: [0], gap: [-0.12], torso: [0.2, 0.12, 0], head: [-0.06, -0.12, 0], hips: [0, 0, 0], low: [0.03], lean: [0], legs: [-0.26, 0.24, 0.3, 0.24], turn: [0], shake: [0], wings: [-0.05, 0.4, 0.2] };
const hung = { H: [-0.28, 0.72, 0.12], S: [-0.4, -0.9, 0.1], G: [0.28, 0.72, 0.12], torso: [0.42, 0, 0], head: [0.5, 0, 0], low: [0.12], legs: [-0.5, 0.3, 0.95, 0.75], wings: [-0.3, 0.9, 0.7] },
  heft = { H: [-0.18, 0.74, -0.04], S: [-0.2, 0.62, -0.76], grip: [1], torso: [-0.12, -0.35, 0], head: [0.12, 0.3, 0], low: [0.02], lean: [-0.03], legs: [-0.4, 0.35, 0.3, 0.25], wings: [0.3, 0.2, 0.1] },
  gallows = { H: [-0.05, 0.98, -0.02], S: [0, 0.32, -0.95], grip: [1], torso: [-0.32, 0, 0], head: [0.3, 0, 0], low: [-0.01], lean: [-0.06], legs: [-0.45, 0.35, 0.3, 0.25], wings: [0.6, 0, -0.1] },
  bite = { H: [-0.03, 0.36, 0.42], S: [0, -0.34, 0.94], grip: [1], torso: [0.68, 0, 0], head: [-0.3, 0, 0], low: [0.12], lean: [0.12], legs: [-1, 0.65, 1, 0.35], wings: [0.1, 0.8, 0.5] },
  dragA = { H: [-0.33, 0.4, -0.08], S: [-0.5, -0.4, -0.77], W: [2], torso: [0.45, -0.75, 0], head: [-0.15, 0.6, 0], G: [0.2, 0.52, 0.3], low: [0.09], legs: [-0.55, 0.45, 0.65, 0.45], wings: [-0.1, 0.7, 0.4] },
  reap = { H: [0.06, 0.42, 0.4], S: [0.72, -0.12, 0.68], W: [2], grip: [1], torso: [0.42, 0.7, 0], head: [-0.1, -0.5, 0], low: [0.1], lean: [0.06], legs: [-0.7, 0.55, 0.7, 0.35], wings: [0.2, 0.3, 0] },
  coil = { H: [-0.2, 0.5, 0.1], S: [-0.3, 0.75, -0.6], grip: [1], torso: [0.55, 0, 0], head: [-0.2, 0, 0], low: [0.2], legs: [-1.05, 0.65, 1.55, 1.2], wings: [0.55, 0.1, 0] },
  aloftG = { H: [-0.06, 1.0, 0.04], S: [0, 0.35, -0.93], grip: [1], torso: [-0.35, 0, 0], head: [0.5, 0, 0], legs: [-0.7, 0.2, 1.1, 0.9], wings: [0.65, -0.1, -0.2] },
  plunge = { H: [-0.03, 0.62, 0.3], S: [0, -0.98, 0.18], grip: [1], torso: [0.5, 0, 0], head: [-0.2, 0, 0], hips: [0.2, 0, 0], legs: [-0.2, 0.3, 0.8, 0.9], wings: [0.8, 0.7, 0.4] },
  driven = { H: [-0.03, 0.42, 0.3], S: [0, -0.97, 0.22], grip: [1], torso: [0.62, 0, 0], head: [-0.1, 0, 0], low: [0.2], lean: [0.03], legs: [-1.05, 0.55, 1.6, 1.3], wings: [0.35, 0.3, 0.1] },
  gasp = { H: [-0.08, 0.46, 0.28], S: [0.05, -0.95, 0.3], grip: [1], torso: [0.7, 0.05, 0.05], head: [0.4, 0, 0.05], low: [0.19], legs: [-0.85, 0.5, 1.45, 1.2], wings: [-0.4, 0.8, 0.7] },
  bellow = { H: [-0.38, 0.62, 0.08], S: [-0.75, 0.6, 0.2], G: [0.4, 0.62, 0.08], torso: [-0.32, 0, 0], head: [-0.45, 0, 0], low: [0.03], legs: [-0.35, 0.35, 0.35, 0.35], wings: [0.7, -0.15, -0.2] },
  below = { H: [-0.24, 0.34, 0.06], S: [-0.15, -0.55, -0.82], grip: [1], torso: [0.62, -0.4, 0], head: [-0.2, 0.35, 0], low: [0.17], legs: [-0.9, 0.55, 1.25, 0.9], wings: [0.1, 0.8, 0.6] },
  upward = { H: [0.02, 0.92, 0.16], S: [0.12, 0.86, 0.5], grip: [1], torso: [-0.3, 0.25, 0], head: [-0.15, -0.1, 0], low: [-0.02], lean: [0.05], legs: [-0.55, 0.45, 0.25, 0.3], wings: [0.7, -0.1, -0.2] };
export const gorgonClips = {
  guillotine: [[0, {}], [F(24), heft, smooth], [F(80), { ...heft, shake: [0.7] }], [F(98), { ...gallows, shake: [1.2] }, smooth], [F(103), gallows], [F(109), { ...bite, shake: [1.6] }, heave], [F(146), bite], [F(176), { ...bite, torso: [0.58, 0, 0], shake: [0.4] }], [F(204), {}, smooth]],
  fetter: [[0, {}], [F(16), dragA, smooth], [F(62), { ...dragA, shake: [0.6] }], [F(72), { ...dragA, torso: [0.4, -1, 0], turn: [-0.35] }, smooth], [F(80), { ...reap, turn: [2.4] }, slam], [F(100), { ...reap, turn: [2 * PI] }, smooth], [F(130), { ...gasp, turn: [2 * PI] }, smooth], [F(168), { ...gasp, turn: [2 * PI], shake: [0.3] }], [F(192), { turn: [2 * PI] }, smooth]],
  plunge: [[0, {}], [F(24), coil, smooth], [F(36), { ...coil, shake: [1] }], [F(44), aloftG, slam], [F(108), { ...aloftG, shake: [0.4] }], [F(114), plunge, slam], [F(120), plunge], [F(124), { ...driven, shake: [2] }, slam], [F(146), driven], [F(160), gasp, smooth], [F(226), { ...gasp, shake: [0.25] }], [F(258), {}, smooth]],
  unchain: [[0, {}], [F(14), { ...bellow, shake: [1.4] }, slam], [F(66), { ...bellow, shake: [1.8] }], [F(92), below, smooth], [F(140), { ...below, shake: [1] }], [F(151), { ...upward, shake: [1.2] }, slam], [F(176), upward], [F(204), gasp, smooth], [F(286), { ...gasp, shake: [0.3] }], [F(318), {}, smooth]],
  rise: [[0, hung], [1.2, { ...hung, shake: [0.6] }], [2, { ...hung, shake: [1.8] }], [2.3, { ...bellow, shake: [2] }, slam], [3.3, { ...bellow, shake: [1.2] }], [3.8, { ...heft }, smooth], [4.4, {}, smooth]],
};
const gorgonStep = createPoser({
  base: gorgon,
  clips: gorgonClips,
  hand: GH,
  bound: hung,
  reel: { H: [-0.4, 0.58, -0.02], S: [-0.8, 0.4, -0.4], G: [0.4, 0.6, 0], torso: [-0.3, 0.2, 0.12], head: [-0.35, 0.2, 0.1], lean: [-0.06], legs: [0.3, -0.25, 0.25, 0.45], wings: [0.6, 0, 0] },
  spent: gasp,
  heft: 1.6,
  stride: 0.42,
  extra(rig, now, age, name) {
    step2(rig, now, name, 0.22);
    fan(rig, now.wings, rig.flying ? 0.4 * sin(age * 6.5) : 0.03 * sin(age * 1.1));
  },
});
export function poseGorgon(rig, state) {
  drift(rig, state.pace, 1.7);
  gorgonStep(rig, state);
}

// ---- 瑟拉菲娜 ----
const ST = 0.732,
  SM = -0.195,
  SD = 0.022,
  s = sized(ST, SD),
  SH = { L: s(0.14, 0.352, 0.042), R: s(-0.14, 0.352, 0.042) };
export const bindSeraphina = (source) =>
  bind('seraphina', source, {
    plan: [
      ...frame(s, { z: 0.028, hips: 0.43, waist: 0.465, neck: 0.595, shoulder: [0.062, 0.552, 0.018], elbow: [0.098, 0.467, 0.018], wrist: [0.13, 0.388, 0.034], tips: [0.143, 0.32, 0.05], hip: [0.03, 0.4, 0.025], knee: [0.032, 0.212, 0.018], ankle: [0.03, 0.05, 0.008] }, { hips: 0.05, torso: 0.055, head: 0.07, arm: 0.03, fore: 0.022, hand: 0.02, leg: 0.035, shin: 0.03, foot: 0.03 }),
      ...both('wing', 'torso', s(0.03, 0.55, -0.02), []),
      ...both('tip', 'wing*', s(0.128, 0.612, -0.045), []),
      { name: 'skirt', parent: 'hips', at: s(0, 0.43, 0.02), caps: [] },
      { name: 'sword', parent: 'foreR', at: SH.R, caps: [] },
      { name: 'blade', parent: 'foreL', at: SH.L, caps: [] },
    ],
    soft: 0.008,
    whole: 260,
    prep(geo) {
      const p = geo.attributes.position,
        own = new Array(p.count);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        if (x > 0.2) {
          const left = x > 0.377;
          own[i] = left ? 'blade' : 'sword';
          plant(geo, i, left ? SH.L : SH.R, left ? 0.4435 : 0.311, 0.565, 0.036, ST);
          continue;
        }
        const u = x - SM,
          a = abs(u),
          k = u > 0 ? 'L' : 'R',
          back = y > 0.43 ? z < -0.012 && a > 0.018 && !(y > 0.592 && a < 0.062) : z < -0.015 && a > 0.1 + (0.42 - y) * 0.46;
        if ((back && y > 0.2) || (a > 0.125 && y > 0.445)) own[i] = feather(k, a, 0.105, 0.05);
        else if (y > 0.6) own[i] = 'head';
        // 裙襬罩在腿外面，自己有一根骨頭。腿只算貼著腿軸的那一圈。
        else if (y < 0.445 && y > 0.105 && !(a > 0.108 && y > 0.3 && z > 0.005 && z < 0.075 && a > 0.108 + (0.4 - y) * 0.24) && !(y < 0.36 && hypot(a - 0.032, z - 0.018) < 0.027)) {
          const w = smooth((0.45 - y) / 0.1);
          own[i] = [['hips', 1 - w], ['skirt', w]];
        }
        p.setXYZ(i, ...s(u, y, z));
      }
      return own;
    },
  });
// 右手劍的方向是 S，左手劍的方向是 Z。
const sera = { H: [-0.25, 0.48, 0.14], S: [-0.42, -0.6, 0.68], W: [2], G: [0.25, 0.48, 0.14], grip: [0], gap: [0], Z: [0.42, -0.6, 0.68], V: [0], torso: [0.04, 0.08, 0], head: [0.05, -0.08, 0], hips: [0, 0, 0], low: [0.005], lean: [0], legs: [-0.12, 0.14, 0.12, 0.1], turn: [0], shake: [0], wings: [0.1, 0.2, 0.1], skirt: [0, 0] };
const hands = (h, d) => ({ H: [-h[0], h[1], h[2]], G: h, S: [-d[0], d[1], d[2]], Z: d });
const draw = { ...hands([0.18, 0.66, -0.12], [0.1, 0.05, 0.99]), torso: [0.3, 0, 0], head: [-0.2, 0, 0], low: [0.07], lean: [-0.05], legs: [-0.7, 0.5, 0.8, 0.5], wings: [0.5, 0.6, 0.3], skirt: [0.15, 0] },
  dash = { ...hands([0.16, 0.6, 0.05], [0.06, 0.02, 1]), torso: [0.6, 0, 0], head: [-0.5, 0, 0], hips: [0.2, 0, 0], low: [0.08], lean: [0.08], legs: [-1, 0.9, 0.5, 0.5], wings: [0.2, 1.1, 0.8], skirt: [-0.4, 0] },
  jabR = { H: [-0.04, 0.68, 0.44], S: [0.02, 0.02, 1], G: [0.18, 0.62, -0.12], Z: [0.1, 0.05, 0.99], torso: [0.3, 0.6, 0], head: [-0.2, -0.5, 0], low: [0.05], lean: [0.08], legs: [-0.75, 0.6, 0.5, 0.25], wings: [0.3, 0.7, 0.5], skirt: [-0.2, 0.1] },
  jabL = { G: [0.04, 0.72, 0.44], Z: [-0.02, 0.02, 1], H: [-0.18, 0.62, -0.12], S: [-0.1, 0.05, 0.99], torso: [0.3, -0.6, 0], head: [-0.2, 0.5, 0], low: [0.05], lean: [0.1], legs: [-0.75, 0.6, 0.5, 0.25], wings: [0.3, 0.7, 0.5], skirt: [-0.2, -0.1] },
  vault = { ...hands([0.3, 0.66, 0.1], [0.7, 0.3, 0.6]), torso: [-0.25, 0, 0], head: [0.25, 0, 0], hips: [-0.2, 0, 0], legs: [-0.5, -0.2, 0.8, 1], wings: [0.8, -0.1, -0.2], skirt: [0.35, 0] },
  spread = { ...hands([0.36, 0.68, 0.02], [0.97, 0.05, 0.1]), torso: [0.08, 0, 0], head: [0, 0, 0], legs: [0.1, 0.25, 0.1, 0.4], low: [-0.02], wings: [0.35, 0.05, -0.1], skirt: [-0.12, 0] },
  wind = { H: [-0.14, 0.64, 0.24], S: [0.7, 0.4, 0.55], G: [0.36, 0.66, -0.06], Z: [0.7, 0.35, -0.6], torso: [0.12, 0.75, 0], head: [0, -0.6, 0], low: [0.05], legs: [-0.45, 0.4, 0.5, 0.35], turn: [0.35], wings: [0.2, 0.5, 0.3] },
  crossed = { H: [0.08, 0.66, 0.28], S: [0.62, 0.72, 0.3], G: [-0.08, 0.66, 0.28], Z: [-0.62, 0.72, 0.3], torso: [0.1, 0, 0], head: [0.12, 0, 0], low: [0], wings: [0.7, 0, -0.1] },
  stoop = { ...hands([0.1, 0.62, 0.3], [-0.12, -0.86, 0.5]), torso: [0.5, 0, 0], head: [-0.2, 0, 0], hips: [0.4, 0, 0], legs: [0.1, 0.3, 0.6, 0.8], wings: [0.75, 0.8, 0.5], skirt: [-0.5, 0] },
  pinned = { ...hands([0.12, 0.42, 0.28], [-0.1, -0.9, 0.42]), torso: [0.55, 0, 0], head: [-0.1, 0, 0], low: [0.17], legs: [-0.95, 0.5, 1.45, 1.2], wings: [0.3, 0.4, 0.2], skirt: [0.2, 0] },
  slashA = { H: [0.14, 0.62, 0.3], S: [0.92, 0.1, 0.38], G: [0.34, 0.66, -0.02], Z: [0.8, 0.2, -0.55], torso: [0.18, 0.7, 0], head: [-0.05, -0.55, 0], low: [0.04], legs: [-0.5, 0.4, 0.4, 0.25], wings: [0.4, 0.4, 0.2] },
  slashB = { G: [-0.14, 0.62, 0.3], Z: [-0.92, 0.1, 0.38], H: [-0.34, 0.66, -0.02], S: [-0.8, 0.2, -0.55], torso: [0.18, -0.7, 0], head: [-0.05, 0.55, 0], low: [0.04], legs: [0.4, -0.5, 0.25, 0.4], wings: [0.4, 0.4, 0.2] },
  hymn = { ...hands([0.3, 0.86, 0.1], [0.35, 0.93, 0.05]), torso: [-0.16, 0, 0], head: [-0.25, 0, 0], low: [-0.02], legs: [0.05, 0.2, 0.05, 0.3], wings: [0.9, -0.2, -0.3], skirt: [0.05, 0] },
  bowed = { ...hands([0.17, 0.42, 0.16], [0.2, -0.9, 0.35]), torso: [0.5, 0, 0.04], head: [0.4, 0, 0], low: [0.16], legs: [-0.7, 0.4, 1.35, 1.15], wings: [-0.3, 0.7, 0.6], skirt: [0.25, 0] },
  shut = { H: [0.06, 0.64, 0.18], S: [0.1, 0.99, 0], G: [-0.06, 0.64, 0.18], Z: [-0.1, 0.99, 0], torso: [0.2, 0, 0], head: [0.45, 0, 0], low: [0.02], wings: [-0.2, 1.2, 1.1] };
const spin = (from, way, at) => [[F(from), { ...spread, turn: [at] }, slam], [F(from + 21), { ...spread, turn: [at + way * 6 * PI] }]];
export const seraphinaClips = {
  stigmata: [[-F(4), {}], [F(4), draw, slam], [F(8), dash, slam], [F(11), jabR, slam], [F(16), jabL, slam], [F(21), jabR, slam], [F(26), jabL, slam], [F(31), jabR, slam], [F(36), jabL, slam], [F(39), vault, slam], [F(48), vault], [F(58), {}, smooth]],
  pirouette: [[0, {}], [F(10), wind, smooth], [F(16), { ...wind, shake: [0.5] }], ...spin(18, 1, 2 * PI), [F(42), { ...wind, turn: [8 * PI] }, slam], ...spin(45, 1, 10 * PI).slice(1), [F(69), { ...wind, turn: [16 * PI] }, slam], [F(92), { ...spread, turn: [22 * PI] }], [F(99), { ...bowed, turn: [22 * PI] }, smooth], [F(110), { ...bowed, turn: [22 * PI] }], [F(116), { turn: [22 * PI] }, smooth]],
  cage: [[-F(6), {}], [F(3), draw, smooth], [F(8), crossed, slam], [F(14), crossed], [F(17), stoop, slam], [F(21), { ...pinned, shake: [1] }, slam], [F(33), pinned], [F(40), wind, smooth], [F(45), slashA, slam], [F(52), slashB, slam], [F(59), slashA, slam], [F(66), slashB, slam], [F(76), bowed, smooth], [F(94), bowed], [F(104), {}, smooth]],
  chorale: [[0, {}], [F(16), hymn, smooth], [F(37), { ...hymn, shake: [0.6] }], ...Array.from({ length: 22 }, (_, k) => [F(40 + 8 * k), k % 2 ? slashB : slashA, slam]), [F(216), crossed, slam], [F(228), crossed], [F(232), stoop, slam], [F(236), { ...pinned, shake: [1.6] }, slam], [F(252), pinned], [F(262), bowed, smooth], [F(286), bowed], [F(300), {}, smooth]],
  rise: [[0, shut], [0.9, shut], [1.3, { ...hymn, shake: [0.6] }, slam], [1.9, hymn], [2.6, {}, smooth]],
};
const seraStep = createPoser({
  base: sera,
  clips: seraphinaClips,
  hand: SH,
  bound: shut,
  reel: { ...hands([0.36, 0.7, -0.02], [0.8, 0.5, -0.3]), torso: [-0.35, 0.15, 0.12], head: [-0.4, 0.2, 0], lean: [-0.06], legs: [0.35, -0.3, 0.3, 0.5], wings: [0.7, -0.1, 0], skirt: [0.3, 0] },
  spent: bowed,
  heft: 0.4,
  stride: 0.5,
  extra(rig, now, age, name) {
    const go = rig.go ?? 0;
    step2(rig, now, name, 0.34);
    fan(rig, now.wings, rig.flying ? 0.5 * sin(age * 9) : 0.05 * sin(age * 1.7) + 0.06 * go * sin(age * 6));
    rig.bone.skirt.rotation.set(now.skirt[0] - 0.16 * go + 0.025 * sin(age * 1.5) + 0.05 * go * sin(age * 8), 0, now.skirt[1] + 0.03 * sin(age * 1.15));
    rig.bone.hips.position.y += 0.006 * sin(age * 1.7);
  },
});
export function poseSeraphina(rig, state) {
  drift(rig, state.pace, 5.4);
  seraStep(rig, state);
}

// ---- 阿茲拉爾 ----
const AT = 0.631,
  AM = -0.117,
  AD = 0.02,
  WHEEL = [0, 0.528, -0.002],
  a3 = sized(AT, AD),
  AH = { L: a3(0.0965, 0.24, 0.033), R: a3(-0.0965, 0.24, 0.033) };
export const bindAzrael = (source) =>
  bind('azrael', source, {
    plan: [
      ...frame(a3, { z: 0.022, hips: 0.285, waist: 0.312, neck: 0.432, shoulder: [0.064, 0.394, 0.02], elbow: [0.08, 0.33, 0.018], wrist: [0.094, 0.268, 0.028], tips: [0.098, 0.215, 0.036], hip: [0.032, 0.275, 0.02], knee: [0.042, 0.155, 0.022], ankle: [0.05, 0.035, 0.002] }, { hips: 0.055, torso: 0.07, head: 0.05, arm: 0.042, fore: 0.035, hand: 0.028, leg: 0.045, shin: 0.035, foot: 0.035 }),
      ...both('wing', 'torso', a3(0.045, 0.395, -0.015), []),
      ...both('tip', 'wing*', a3(0.152, 0.495, -0.028), []),
      { name: 'wheel', parent: 'torso', at: a3(...WHEEL), caps: [] },
      { name: 'skirt', parent: 'hips', at: a3(0, 0.285, 0.02), caps: [] },
      { name: 'sword', parent: 'foreR', at: AH.R, caps: [] },
    ],
    soft: 0.009,
    whole: 260,
    prep(geo) {
      const p = geo.attributes.position,
        own = new Array(p.count);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        if (x > 0.32) {
          own[i] = 'sword';
          plant(geo, i, AH.R, 0.4275, 0.505, 0, AT);
          continue;
        }
        const u = x - AM,
          a = abs(u),
          k = u > 0 ? 'L' : 'R',
          r = hypot(a, y - WHEEL[1]);
        // 五行輪：輪圈、輻條和五枚徽。最下面兩枚離頭髮很近，整枚一起算。
        if ((r < 0.109 && y > 0.425 && z < 0.0125 && z > -0.0225 && (y > 0.508 || a > 0.046 || z < 0.001)) || (hypot(a - 0.0585, y - 0.468) < 0.0295 && z < 0.0125 && z > -0.0225)) own[i] = 'wheel';
        else if ((z < -0.0075 && a > 0.032 && y > 0.29) || a > 0.113 || (z < -0.012 && a > 0.105 && y > 0.1)) own[i] = feather(k, a, 0.125, 0.05);
        else if (y > 0.445) own[i] = 'head';
        else if (y < 0.305 && y > 0.05 && a < 0.115 && !(a > 0.078 && y > 0.2 && z > 0.008 && z < 0.055) && !(y < 0.27 && hypot(a - 0.036 - (0.27 - y) * 0.06, z - 0.018) < 0.026)) {
          const w = smooth((0.3 - y) / 0.09);
          own[i] = [['hips', 1 - w], ['skirt', w]];
        }
        p.setXYZ(i, ...a3(u, y, z));
      }
      return own;
    },
  });
const azra = { H: [-0.19, 0.42, 0.13], S: [-0.3, -0.72, 0.62], W: [1], G: [0.19, 0.4, 0.12], grip: [0], gap: [-0.09], torso: [0.02, 0.1, 0], head: [0.04, -0.1, 0], hips: [0, 0, 0], low: [0.004], lean: [0], legs: [-0.14, 0.14, 0.12, 0.1], turn: [0], shake: [0], wings: [0.1, 0.12, 0], skirt: [0, 0], wheel: [0] };
const ready = { H: [-0.2, 0.62, -0.06], S: [-0.5, 0.62, -0.6], W: [1], torso: [0.12, -0.6, 0], head: [-0.05, 0.5, 0], G: [0.14, 0.52, 0.22], low: [0.04], lean: [-0.03], legs: [-0.55, 0.45, 0.55, 0.35], wings: [0.3, 0.5, 0.3] },
  one = { H: [0.1, 0.48, 0.3], S: [0.8, -0.3, 0.52], W: [2], torso: [0.24, 0.65, 0], head: [-0.1, -0.5, 0], G: [0.26, 0.48, 0], low: [0.05], lean: [0.05], legs: [-0.65, 0.5, 0.55, 0.25], wings: [0.2, 0.6, 0.4] },
  two = { H: [-0.28, 0.6, 0.12], S: [-0.86, 0.36, 0.36], W: [0], torso: [0.1, -0.6, 0], head: [-0.05, 0.5, 0], G: [0.2, 0.5, 0.16], low: [0.04], lean: [0.06], legs: [0.45, -0.6, 0.25, 0.5], wings: [0.3, 0.4, 0.2] },
  hold = { H: [-0.03, 0.8, 0.0], S: [0, 0.6, -0.8], W: [1], grip: [1], torso: [-0.26, 0, 0], head: [0.24, 0, 0], low: [0], lean: [-0.05], legs: [-0.4, 0.35, 0.3, 0.25], wings: [0.75, -0.05, -0.15], wheel: [0.4] },
  cross = { H: [-0.02, 0.36, 0.32], S: [0.05, -0.35, 0.93], W: [1], grip: [1], torso: [0.55, 0.05, 0], head: [-0.25, 0, 0], low: [0.11], lean: [0.1], legs: [-0.95, 0.6, 0.95, 0.35], wings: [0.1, 0.8, 0.5], skirt: [0.1, 0] },
  invoke = { H: [-0.06, 0.62, 0.2], S: [0, 1, 0.04], W: [1], grip: [1], gap: [-0.09], torso: [-0.05, 0, 0], head: [0.05, 0, 0], low: [-0.005], wings: [0.55, -0.05, -0.1] },
  throwA = { H: [0.14, 0.52, 0.24], S: [0.88, 0.05, 0.45], W: [2], grip: [0], G: [0.26, 0.5, -0.04], torso: [0.18, 0.7, 0], head: [-0.05, -0.6, 0], low: [0.03], legs: [-0.5, 0.45, 0.35, 0.25], wings: [0.5, 0.2, 0] },
  throwB = { H: [-0.27, 0.6, 0.12], S: [-0.88, 0.25, 0.4], W: [0], G: [0.2, 0.52, 0.18], torso: [0.1, -0.65, 0], head: [-0.05, 0.55, 0], low: [0.03], legs: [-0.5, 0.45, 0.35, 0.25], wings: [0.5, 0.2, 0] },
  crouchA = { H: [-0.2, 0.42, 0.1], S: [-0.3, 0.6, -0.74], torso: [0.45, 0, 0], head: [-0.15, 0, 0], low: [0.15], legs: [-0.95, 0.6, 1.4, 1.05], wings: [0.8, 0, -0.1], skirt: [0.2, 0] },
  heaven = { H: [-0.02, 0.86, 0.08], S: [0, 0.96, -0.28], W: [1], grip: [1], torso: [-0.22, 0, 0], head: [0.4, 0, 0], legs: [0.1, 0.3, 0.35, 0.7], wings: [0.8, -0.15, -0.2], skirt: [0.1, 0] },
  fall = { H: [-0.02, 0.5, 0.24], S: [0, -0.98, 0.18], W: [1], grip: [1], torso: [0.4, 0, 0], head: [-0.15, 0, 0], hips: [0.25, 0, 0], legs: [0, 0.3, 0.6, 0.8], wings: [0.85, 0.7, 0.4], skirt: [-0.45, 0] },
  struck = { H: [-0.02, 0.36, 0.25], S: [0, -0.97, 0.22], W: [1], grip: [1], torso: [0.55, 0, 0], head: [-0.05, 0, 0], low: [0.17], lean: [0.02], legs: [-1, 0.5, 1.5, 1.2], wings: [0.35, 0.3, 0.1], skirt: [0.25, 0] },
  kneelA = { H: [-0.05, 0.4, 0.23], S: [0.04, -0.96, 0.27], W: [1], grip: [1], torso: [0.62, 0.04, 0.03], head: [0.35, 0, 0], low: [0.17], legs: [-0.85, 0.45, 1.45, 1.2], wings: [-0.25, 0.6, 0.5], skirt: [0.25, 0] },
  open = { H: [-0.34, 0.6, 0.06], S: [-0.7, 0.68, 0.2], W: [1], G: [0.36, 0.62, 0.06], torso: [-0.2, 0, 0], head: [-0.3, 0, 0], low: [-0.01], legs: [0.02, 0.16, 0.05, 0.25], wings: [0.9, -0.2, -0.3], wheel: [0.6] },
  dormant = { H: [-0.03, 0.44, 0.2], S: [0, -1, 0.05], W: [1], grip: [1], torso: [0.28, 0, 0], head: [0.5, 0, 0], low: [0.02], wings: [-0.15, 1.1, 0.8] };
export const azraelClips = {
  duplex: [[-F(4), {}], [F(7), ready, slam], [F(13), one, slam], [F(21), two, slam], [F(29), one, slam], [F(37), two, slam], [F(46), hold, smooth], [F(53), { ...hold, shake: [1] }], [F(58), { ...cross, shake: [1.4] }, slam], [F(78), cross], [F(92), kneelA, smooth], [F(104), kneelA], [F(118), {}, smooth]],
  fivefold: [[0, {}], [F(14), invoke, smooth], [F(50), { ...invoke, shake: [0.6], wheel: [2] }], [F(56), ready, slam], [F(62), throwA, slam], [F(76), throwB, slam], [F(90), throwA, slam], [F(104), throwB, slam], [F(116), hold, smooth], [F(123), { ...cross, shake: [1.2] }, slam], [F(142), cross], [F(160), {}, smooth]],
  verdict: [[0, crouchA], [F(6), crouchA], [F(12), heaven, slam], [F(40), { ...heaven, shake: [0.8] }], [F(43), fall, slam], [F(48), fall], [F(51), { ...struck, shake: [2] }, slam], [F(72), struck], [F(84), kneelA, smooth], [F(130), { ...kneelA, shake: [0.25] }], [F(152), {}, smooth]],
  myriad: [[0, {}], [F(18), { ...open, shake: [0.8] }, slam], [F(50), { ...open, wheel: [2.5] }], [F(150), { ...open, wheel: [9], shake: [0.6] }], [F(158), heaven, slam], [F(172), heaven], [F(175), fall, slam], [F(180), fall], [F(184), { ...struck, shake: [2] }, slam], [F(200), struck], [F(214), kneelA, smooth], [F(250), { ...kneelA, shake: [0.3] }], [F(270), {}, smooth]],
  reversal: [[0, {}], [F(16), { ...open, shake: [1.2] }, slam], [F(114), { ...open, wheel: [-5], shake: [1.6] }], [F(120), { ...struck, low: [0.1], shake: [1.4] }, slam], [F(138), struck], [F(150), {}, smooth]],
  rise: [[0, dormant], [1.4, { ...dormant, shake: [0.4] }], [2, { ...open, shake: [1.2] }, slam], [3.4, { ...open, wheel: [3] }], [4.6, { wheel: [3.77] }, smooth]],
};
const azraStep = createPoser({
  base: azra,
  clips: azraelClips,
  hand: AH,
  bound: dormant,
  reel: { H: [-0.34, 0.58, -0.02], S: [-0.8, 0.5, -0.3], G: [0.34, 0.6, 0], torso: [-0.32, 0.2, 0.1], head: [-0.35, 0.15, 0.1], lean: [-0.06], legs: [0.3, -0.25, 0.25, 0.45], wings: [0.75, -0.05, 0], skirt: [0.25, 0] },
  spent: kneelA,
  heft: 0.7,
  stride: 0.44,
  extra(rig, now, age, name) {
    const go = rig.go ?? 0;
    step2(rig, now, name, 0.3);
    fan(rig, now.wings, rig.flying ? 0.45 * sin(age * 7) : 0.04 * sin(age * 1.35) + 0.04 * go * sin(age * 4));
    rig.bone.skirt.rotation.set(now.skirt[0] - 0.14 * go + 0.02 * sin(age * 1.4) + 0.035 * go * sin(age * 7), 0, now.skirt[1] + 0.02 * sin(age * 1.1));
    // 背後的五行輪一直很慢地轉，出招時越轉越快。
    rig.bone.wheel.rotation.z = age * 0.22 + now.wheel[0];
  },
});
export function poseAzrael(rig, state) {
  drift(rig, state.pace, 3.6);
  azraStep(rig, state);
}
