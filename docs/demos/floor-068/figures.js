// The kneeling, the child and the Last Mourner · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { puppet, coarse, drape, cowl, limb, ashCloth, carve, apply } from './puppet.js';

const { smoothstep } = T.MathUtils;
const ball = new T.SphereGeometry(1, 18, 14);
const bead = new T.SphereGeometry(1, 10, 8);
const box = new T.BoxGeometry(1, 1, 1);
const tube = new T.CylinderGeometry(1, 1, 1, 14);
const spike = new T.ConeGeometry(1, 1, 10);
const hoop = new T.TorusGeometry(1, 0.05, 8, 44);

// Walking cloth: upper folds follow the thigh, the hem trails the shin.
function skirtFollow(knee, sway = 0.9) {
  return (x, y) => {
    const side = x < 0 ? 'L' : 'R';
    const spread = smoothstep(Math.abs(x), 0, 0.06);
    if (y > -knee) return ['thigh' + side, smoothstep(-y, 0.02, knee * 0.85) * sway * (0.55 + 0.45 * spread)];
    return ['shin' + side, smoothstep(-y, knee, knee * 1.5) * 0.92, 'thigh' + side];
  };
}
function hand(p, name, side, r, color, group = 0) {
  p.part(name, bead, color, { p: [0, -r * 0.9, 0], s: [r * 0.62, r * 1.05, r * 0.95], group });
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * r * 0.46;
    const finger = limb(r * 0.23, r * 0.17, r * 0.95, 0.1);
    p.part(name, finger, color, { p: [side * r * 0.1, -r * 1.65, z], r: [0, 0, -side * 0.35], group });
    p.part(name, finger, color, { p: [-side * r * 0.2, -r * 2.5, z], r: [0, 0, -side * 1.15], s: 0.82, group });
  }
  p.part(name, limb(r * 0.25, r * 0.18, r * 1.1, 0.1), color, { p: [-side * r * 0.35, -r * 0.7, -r * 0.8], r: [0.75, 0, -side * 0.3], group });
}

function kneelerParts() {
  const p = puppet();
  p.bone('hips', null, 0, 0.94, 0);
  p.bone('spine', 'hips', 0, 0.12, 0);
  p.bone('chest', 'spine', 0, 0.2, 0);
  p.bone('neck', 'chest', 0, 0.25, 0);
  p.bone('head', 'neck', 0, 0.1, -0.01);
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    p.bone('arm' + n, 'chest', s * 0.185, 0.17, 0);
    p.bone('fore' + n, 'arm' + n, 0, -0.285, 0);
    p.bone('hand' + n, 'fore' + n, 0, -0.265, 0);
    p.bone('thigh' + n, 'hips', s * 0.095, -0.05, 0);
    p.bone('shin' + n, 'thigh' + n, 0, -0.43, 0);
    p.bone('foot' + n, 'shin' + n, 0, -0.41, 0);
  }
  p.bone('tool', 'handR', 0, -0.075, 0);
  const wool = 0x5c4f4a, wrap = 0x77685c, skin = 0x8d8078, iron = 0x3b393d;
  p.part('hips', drape([[0.14, 0.15], [0, 0.185], [-0.3, 0.235], [-0.86, 0.33]], { folds: 8, depth: 0.12, seed: 31, tatter: 0.17 }),
    wool, { follow: skirtFollow(0.44) });
  p.part('chest', drape([[0.27, 0.075], [0.2, 0.2], [0.04, 0.215], [-0.14, 0.18], [-0.36, 0.165]], { folds: 6, depth: 0.05, seed: 12, rows: 14, squash: 0.68 }),
    wool, { follow: (x, y) => ['spine', smoothstep(-y, 0, 0.24)] });
  // Shoulder wrap: a second, lighter layer that breaks up the silhouette.
  p.part('chest', drape([[0.31, 0.09], [0.22, 0.225], [0.08, 0.275], [-0.1, 0.285]], { folds: 7, depth: 0.12, seed: 88, tatter: 0.5, rows: 12, squash: 0.74 }), wrap,
    { follow: (x, y) => Math.abs(x) > 0.15 ? [x < 0 ? 'armL' : 'armR', smoothstep(Math.abs(x), 0.15, 0.27) * 0.72] : null });
  p.part('spine', hoop, 0x40332c, { p: [0, 0.02, 0], r: [Math.PI / 2, 0, 0], s: [0.172, 0.142, 0.26] });
  p.part('head', cowl(0.15, { point: 0.42 }), wrap, { p: [0, 0.08, 0.005] });
  p.part('head', ball, 0x57504c, { p: [0, 0.055, -0.035], s: [0.083, 0.115, 0.09] });
  p.part('head', spike, 0x57504c, { p: [0, 0.05, -0.123], r: [0.3, 0, 0], s: [0.018, 0.062, 0.02] });
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    p.part('arm' + n, limb(0.068, 0.056, 0.3, 0.18), wool);
    p.part('fore' + n, drape([[0.02, 0.05], [-0.12, 0.064], [-0.23, 0.083]], { folds: 5, depth: 0.14, seed: 5, rows: 8, segments: 18, tatter: 0.3, squash: 1 }), wool);
    p.part('fore' + n, limb(0.038, 0.027, 0.27, 0.1), skin);
    hand(p, 'hand' + n, s, 0.043, skin);
    p.part('thigh' + n, limb(0.083, 0.06, 0.44, 0.1), 0x3d3531);
    p.part('shin' + n, limb(0.055, 0.036, 0.42, 0.24), skin);
    p.part('foot' + n, bead, skin, { p: [0, -0.02, -0.065], s: [0.044, 0.038, 0.115] });
  }
  // A mason's pick, worn round at the point.
  const wood = 0x5b4433;
  p.part('tool', tube, wood, { p: [0, 0, -0.17], r: [Math.PI / 2, 0, 0], s: [0.017, 0.92, 0.017], group: 1 });
  p.part('tool', box, iron, { p: [0, 0, -0.6], s: [0.045, 0.07, 0.07], group: 1 });
  p.part('tool', spike, iron, { p: [0, -0.18, -0.585], r: [Math.PI - 0.12, 0, 0], s: [0.03, 0.32, 0.03], group: 1 });
  p.part('tool', box, iron, { p: [0, 0.13, -0.605], s: [0.03, 0.2, 0.055], group: 1 });
  p.part('head', bead, 0xff7a35, { p: [-0.028, 0.075, -0.112], s: [0.0105, 0.0085, 0.006], group: 2 });
  p.part('head', bead, 0xff7a35, { p: [0.028, 0.075, -0.112], s: [0.0105, 0.0085, 0.006], group: 2 });
  return p;
}

const SEIZA = { hips: [0, 0, 0, 0, -0.555, 0.03], thighL: [1, 0, -0.1], thighR: [1, 0, 0.1], shinL: [-2.55, 0, 0], shinR: [-2.55, 0, 0],
  footL: [-1, 0, 0], footR: [-1, 0, 0] };
export const kneelerPose = {
  // Begging before the bridge: forehead low, both palms open on the snow.
  bowed: { ...SEIZA, spine: [-0.62, 0, 0], chest: [-0.38, 0, 0], neck: [-0.35, 0, 0], head: [-0.2, 0, 0],
    armL: [1.75, 0, -0.16], armR: [1.75, 0, 0.16], foreL: [0.15, 0, 0.1], foreR: [0.15, 0, -0.1], handL: [-1.1, 0, 0], handR: [-1.1, 0, 0] },
  clasped: { ...SEIZA, spine: [-0.24, 0, 0], chest: [-0.22, 0, 0], neck: [-0.42, 0, 0], head: [-0.25, 0, 0],
    armL: [0.72, 0, 0.32], armR: [0.72, 0, -0.32], foreL: [1.45, 0, 0.35], foreR: [1.45, 0, -0.35], handL: [0.2, 0, 0], handR: [0.2, 0, 0] },
  // The same people after the bells: chin up, looking at the lowered bridge.
  raised: { ...SEIZA, spine: [0.02, 0, 0], chest: [0.05, 0, 0], neck: [0.2, 0, 0], head: [0.2, 0, 0],
    armL: [0.2, 0, -0.08], armR: [0.2, 0, 0.08], foreL: [0.5, 0, 0], foreR: [0.5, 0, 0] },
  // And the morning after: on their feet, faces to the light.
  risen: { spine: [0.03, 0, 0], chest: [0.06, 0, 0], neck: [0.2, 0, 0], head: [0.26, 0, 0], armL: [0.06, 0, -0.1], armR: [0.1, 0, 0.1], foreL: [0.28, 0, 0], foreR: [0.32, 0, 0],
    thighL: [0.05, 0, -0.03], thighR: [-0.03, 0, 0.03], shinL: [-0.06, 0, 0], shinR: [-0.03, 0, 0], hips: [0, 0, 0, 0, -0.005, 0] },
  stand: { spine: [-0.18, 0, 0], chest: [-0.22, 0, 0], neck: [0.12, 0, 0], head: [-0.05, 0, 0.09], armL: [0.12, 0, -0.14], armR: [0.35, 0, 0.12],
    foreL: [0.35, 0, 0], foreR: [0.75, 0, 0], tool: [-0.3, 0, 0], thighL: [0.12, 0, 0], thighR: [0.02, 0, 0], shinL: [-0.2, 0, 0], shinR: [-0.14, 0, 0], hips: [0, 0, 0, 0, -0.03, 0] },
  raisePick: { spine: [0.22, -0.32, 0], chest: [0.2, -0.3, 0], neck: [-0.2, 0.3, 0], armR: [3.05, 0, 0.25], foreR: [0.75, 0, 0], tool: [-1.9, 0, 0], armL: [1.5, 0, 0.35], foreL: [1.1, 0, 0.4],
    thighL: [0.45, 0, 0], shinL: [-0.5, 0, 0], thighR: [-0.25, 0, 0], shinR: [-0.3, 0, 0], hips: [0, -0.2, 0, 0, -0.06, 0.08] },
  strikePick: { spine: [-0.72, 0.15, 0], chest: [-0.4, 0.2, 0], neck: [0.4, 0, 0], armR: [0.95, 0, -0.12], foreR: [0.12, 0, 0], tool: [-0.35, 0, 0], armL: [-0.5, 0, -0.4], foreL: [0.6, 0, 0],
    thighL: [0.9, 0, 0], shinL: [-0.85, 0, 0], thighR: [-0.55, 0, 0], shinR: [-0.5, 0, 0], hips: [0, 0.1, 0, 0, -0.2, -0.1] },
  drawSweep: { spine: [-0.1, -0.85, 0], chest: [-0.1, -0.62, 0], neck: [0.05, 0.9, 0], armR: [1.15, 0, 1.15], foreR: [0.5, 0, 0], tool: [-1.4, 0, 0], armL: [0.8, 0, 0.2], foreL: [0.8, 0, 0],
    thighL: [0.4, 0, 0], shinL: [-0.4, 0, 0], thighR: [-0.2, 0, 0], shinR: [-0.3, 0, 0], hips: [0, -0.3, 0, 0, -0.08, 0] },
  sweep: { spine: [-0.3, 0.75, 0], chest: [-0.2, 0.65, 0], neck: [0.1, -0.6, 0], armR: [1.3, 0, -0.5], foreR: [0.1, 0, 0], tool: [-0.95, 0, 0], armL: [-0.4, 0, -0.5], foreL: [0.4, 0, 0],
    thighL: [-0.3, 0, 0], shinL: [-0.3, 0, 0], thighR: [0.5, 0, 0], shinR: [-0.5, 0, 0], hips: [0, 0.35, 0, 0, -0.1, -0.05] },
  reel: { spine: [0.35, 0.3, 0.15], chest: [0.3, 0.2, 0], neck: [0.3, 0, 0.3], armL: [-0.4, 0, -0.9], armR: [-0.5, 0, 0.9], foreL: [0.6, 0, 0], foreR: [0.6, 0, 0],
    thighL: [0.5, 0, 0], shinL: [-0.9, 0, 0], thighR: [-0.1, 0, 0], shinR: [-0.6, 0, 0], hips: [0, 0, 0, 0, -0.14, 0.1] },
  open: { ...SEIZA, thighR: [1.35, 0, 0.1], shinR: [-1.35, 0, 0], footR: [0, 0, 0], hips: [0, 0, 0, 0, -0.42, 0], spine: [-0.35, 0, 0], chest: [-0.3, 0, 0], neck: [-0.2, 0, 0.1], armL: [0.6, 0, -0.1], armR: [0.7, 0, 0.1], foreL: [0.2, 0, 0], foreR: [0.2, 0, 0] },
  fallen: { ...SEIZA, spine: [-1.05, 0, 0.1], chest: [-0.6, 0, 0], neck: [-0.6, 0, 0], armL: [1.4, 0, -0.5], armR: [1.2, 0, 0.6] },
};

let kneelers;
export function kneelerMaker() {
  if (kneelers) return kneelers;
  const p = coarse(0.75, kneelerParts);
  let crowdParts;
  const iron = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.5 });
  const stoneAsh = ashCloth()(1);
  kneelers = {
    ash: stoneAsh,
    foe() {
      const cloth = ashCloth()(1);
      const ember = new T.MeshBasicMaterial({ color: 0xff7a35, toneMapped: false });
      const figure = p.spawn([cloth, iron, ember]);
      return { ...figure, cloth, ember };
    },
    // Statues reuse the living figure frozen in one pose. The pick is folded away under the robe.
    statue(name) {
      crowdParts ??= coarse(0.5, kneelerParts);
      const figure = crowdParts.spawn([stoneAsh, iron, iron]);
      const geometry = carve(figure, kneelerPose[name]);
      const cut = figure.mesh.geometry.groups[0];
      geometry.setIndex(Array.from(geometry.index.array).slice(cut.start, cut.start + cut.count));
      figure.mesh.skeleton.dispose();
      return geometry;
    },
  };
  return kneelers;
}

// A child of four, seen only from behind: too busy drawing to turn round.
export function child() {
  const p = puppet();
  p.bone('hips', null, 0, 0.21, 0);
  p.bone('chest', 'hips', 0, 0.24, -0.02);
  p.bone('head', 'chest', 0, 0.2, -0.02);
  p.bone('armR', 'chest', 0.12, 0.1, -0.02);
  p.bone('foreR', 'armR', 0, -0.16, 0);
  p.bone('armL', 'chest', -0.12, 0.1, -0.02);
  const wool = 0x9c4a34, scarf = 0xc79a57, skin = 0xc08c6b;
  p.part('hips', drape([[0.16, 0.13], [0, 0.17], [-0.2, 0.23]], { folds: 6, depth: 0.08, rows: 10, segments: 28, seed: 3 }), wool);
  p.part('chest', drape([[0.15, 0.055], [0.09, 0.125], [-0.12, 0.14]], { folds: 5, depth: 0.05, rows: 10, segments: 28, seed: 4 }), wool);
  p.part('chest', hoop, scarf, { p: [0, 0.15, 0], r: [Math.PI / 2, 0, 0], s: [0.085, 0.08, 0.9] });
  p.part('head', cowl(0.125, { point: 0.6, open: 0.7, depth: 0.5 }), wool, { p: [0, 0.1, 0] });
  p.part('head', ball, skin, { p: [0, 0.075, -0.05], s: [0.082, 0.095, 0.075] });
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) p.part('arm' + n, limb(0.045, 0.04, 0.17), wool, {});
  p.part('foreR', limb(0.04, 0.03, 0.14), wool);
  p.part('foreR', ball, skin, { p: [0, -0.16, 0], s: 0.032 });
  p.part('foreR', tube, 0x2b2622, { p: [0, -0.2, -0.03], r: [0.7, 0, 0], s: [0.007, 0.09, 0.007] });
  const figure = p.spawn(ashCloth()(0.12));
  apply(figure.bones, { hips: [0, 0, 0], chest: [-0.35, 0, 0], head: [-0.4, 0, 0], armR: [1.2, 0, 0.1], foreR: [0.5, 0, 0], armL: [0.9, 0, -0.1] }, 1);
  return figure;
}

// ───────────────────────────────────────────────────────────── The Last Mourner

const THREAD = [0.3, 0.55, 1.35];
export const PLATES = 30;
export function mourner(scene) {
  const p = puppet();
  p.bone('hips', null, 0, 2.05, 0);
  p.bone('spine', 'hips', 0, 0.32, 0);
  p.bone('chest', 'spine', 0, 0.52, 0);
  p.bone('neck', 'chest', 0, 0.56, -0.1);
  p.bone('head', 'neck', 0, 0.2, -0.12);
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    p.bone('arm' + n, 'chest', s * 0.6, 0.36, 0);
    p.bone('fore' + n, 'arm' + n, 0, -0.86, 0);
    p.bone('hand' + n, 'fore' + n, 0, -0.84, 0);
    p.bone('thigh' + n, 'hips', s * 0.27, -0.1, 0);
    p.bone('shin' + n, 'thigh' + n, 0, -0.95, 0);
    p.bone('foot' + n, 'shin' + n, 0, -0.9, 0);
  }
  p.bone('staff', 'handR', 0, -0.2, 0);
  p.bone('bell', 'staff', 0, 0, -2.5);
  p.bone('halo', 'chest', 0, 0.42, 0.46);
  p.bone('sash', 'chest', 0, 0.22, -0.36);
  const gown = 0x625c60, mantle = 0x4a464d, bronze = 0xa8773f, dark = 0x4b3a2a, pale = 0xd8cba8, steel = 0x4b4d55;

  p.part('hips', drape([[0.34, 0.33], [0.1, 0.42], [-0.5, 0.56], [-1.3, 0.8], [-1.98, 1.04]],
    { folds: 13, depth: 0.13, seed: 68, segments: 88, rows: 34, tatter: 0.2, seam: THREAD }), gown, { follow: skirtFollow(0.98, 0.72) });
  p.part('hips', drape([[0.36, 0.36], [0.02, 0.48], [-0.72, 0.64]], { folds: 11, depth: 0.14, seed: 41, segments: 66, rows: 18, tatter: 0.55, seam: THREAD }), mantle,
    { follow: (x, y) => ['thigh' + (x < 0 ? 'L' : 'R'), smoothstep(-y, 0.1, 0.9) * 0.5] });
  p.part('chest', drape([[0.55, 0.2], [0.38, 0.5], [0.05, 0.52], [-0.4, 0.4], [-0.88, 0.36]], { folds: 7, depth: 0.05, seed: 23, segments: 66, squash: 0.72, seam: THREAD }), gown,
    { follow: (x, y) => ['spine', smoothstep(-y, 0.05, 0.62)] });
  p.part('chest', drape([[0.66, 0.24], [0.48, 0.6], [0.2, 0.79], [-0.34, 0.86], [-0.62, 0.9]], { folds: 12, depth: 0.12, seed: 77, segments: 88, rows: 24, tatter: 0.5, gap: 0.9, squash: 0.74, seam: THREAD }), mantle,
    { follow: (x, y) => Math.abs(x) > 0.42 ? ['arm' + (x < 0 ? 'L' : 'R'), smoothstep(Math.abs(x), 0.42, 0.85) * 0.6] : null });
  p.part('head', cowl(0.36, { point: 0.55, open: 0.66 }), mantle, { p: [0, 0.16, 0.03] });
  // The face is an unmarked nameplate. Someone stopped halfway round the border.
  p.part('head', box, pale, { p: [0, 0.12, -0.2], r: [0.06, 0, 0], s: [0.27, 0.46, 0.035], group: 1 });
  for (const [x, y, w, h] of [[-0.115, 0.13, 0.012, 0.42], [-0.02, 0.33, 0.2, 0.012], [0.07, 0.33, 0.06, 0.012], [-0.06, -0.075, 0.12, 0.012]]) {
    p.part('head', box, dark, { p: [x, y, -0.221 - (y - 0.12) * 0.06], r: [0.06, 0, 0], s: [w, h, 0.01], group: 1 });
  }
  p.part('chest', hoop, bronze, { p: [0, 0.56, -0.05], r: [Math.PI / 2 - 0.2, 0, 0], s: [0.33, 0.29, 1.6], group: 1 });
  p.part('spine', hoop, bronze, { p: [0, 0.02, 0], r: [Math.PI / 2, 0, 0], s: [0.4, 0.32, 2.2], group: 1 });
  p.part('spine', box, bronze, { p: [0, 0.02, -0.335], s: [0.2, 0.24, 0.06], group: 1 });
  for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
    p.part('arm' + n, ball, bronze, { p: [s * 0.04, 0.03, 0], s: [0.27, 0.22, 0.27], group: 1 });
    p.part('arm' + n, hoop, dark, { p: [s * 0.04, -0.04, 0], r: [Math.PI / 2, 0, 0], s: [0.265, 0.265, 1.2], group: 1 });
    p.part('arm' + n, drape([[0, 0.16], [-0.4, 0.185], [-0.98, 0.29]], { folds: 7, depth: 0.12, seed: 9, segments: 33, rows: 14, tatter: 0.25, squash: 1, seam: THREAD }), gown,
      { follow: (x, y) => ['fore' + n, smoothstep(-y, 0.55, 0.98) * 0.8] });
    p.part('fore' + n, ball, bronze, { s: 0.125, group: 1 });
    p.part('fore' + n, limb(0.1, 0.07, 0.84, 0.15), dark, { group: 1 });
    for (let i = 0; i < 6; i++) p.part('fore' + n, hoop, i % 2 ? bronze : steel, { p: [0, -0.14 - i * 0.12, 0], r: [Math.PI / 2, 0, 0], s: [0.108 - i * 0.004, 0.108 - i * 0.004, 1.5], group: 1 });
    hand(p, 'hand' + n, s, 0.125, bronze, 1);
    p.part('thigh' + n, limb(0.15, 0.11, 0.95), dark, { group: 1 });
    p.part('shin' + n, ball, bronze, { p: [0, 0, -0.03], s: 0.14, group: 1 });
    p.part('shin' + n, limb(0.11, 0.075, 0.9), dark, { group: 1 });
    p.part('foot' + n, box, bronze, { p: [0, -0.06, -0.13], s: [0.2, 0.09, 0.46], group: 1 });
    p.part('foot' + n, box, dark, { p: [0, -0.06, -0.38], s: [0.16, 0.07, 0.12], group: 1 });
  }
  // Processional staff: a passing bell carried upside its own weight.
  p.part('staff', tube, 0x3b2d24, { p: [0, 0, 0], r: [Math.PI / 2, 0, 0], s: [0.047, 4.5, 0.047], group: 1 });
  for (const z of [1.9, 0.55, -0.55, -1.35]) p.part('staff', hoop, bronze, { p: [0, 0, z], s: [0.062, 0.062, 1.4], group: 1 });
  p.part('staff', spike, steel, { p: [0, 0, 2.48], r: [Math.PI / 2, 0, 0], s: [0.07, 0.5, 0.07], group: 1 });
  const bell = new T.LatheGeometry([[0.02, 0], [0.15, -0.02], [0.22, -0.1], [0.25, -0.28], [0.31, -0.5], [0.41, -0.62], [0.42, -0.67], [0.36, -0.66], [0.24, -0.48], [0.18, -0.2], [0.02, -0.1]].map(([x, y]) => new T.Vector2(x, y)), 32);
  p.part('staff', bell, bronze, { p: [0, 0, -1.98], r: [Math.PI / 2, 0, 0], group: 1 });
  for (const r of [0.23, 0.36]) p.part('staff', hoop, pale, { p: [0, 0, r < 0.3 ? -2.18 : -2.52], s: [r, r, 0.6], group: 1 });
  p.part('staff', ball, 0xffa85a, { p: [0, 0, -2.42], s: [0.12, 0.12, 0.16], group: 2 });
  // The broken sun that used to be carried over the bier.
  for (const r of [1.16, 1.31]) p.part('halo', new T.TorusGeometry(r, 0.032, 8, 72, Math.PI * 1.72), bronze, { p: [0, 0.2, 0], r: [0, 0, -Math.PI * 0.27], group: 1 });
  for (let i = 0; i < 25; i++) {
    const a = -Math.PI * 0.77 + i * Math.PI * 1.54 / 24, long = i % 3 === 0;
    p.part('halo', spike, long ? bronze : steel, { p: [Math.sin(a) * (long ? 1.56 : 1.44), 0.2 + Math.cos(a) * (long ? 1.56 : 1.44), 0], r: [0, 0, -a], s: [0.042, long ? 0.52 : 0.28, 0.03], group: 1 });
  }
  p.part('halo', box, dark, { p: [0, -0.35, 0], s: [0.09, 1.4, 0.06], group: 1 });
  p.part('halo', box, dark, { p: [0, 0.2, 0], s: [2.34, 0.06, 0.045], group: 1 });

  const cloth = ashCloth()(0.34);
  const metal = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.78, roughness: 0.4 });
  const ember = new T.MeshBasicMaterial({ color: 0xffa85a, toneMapped: false });
  const figure = p.spawn([cloth, metal, ember]);
  figure.mesh.frustumCulled = false;
  scene.add(figure.root);

  // Nameplates swing from the halo and from the breast. They fall one by one in the roll-call.
  const plateMaterial = new T.MeshStandardMaterial({ color: 0xe0cfa2, metalness: 0.72, roughness: 0.34 });
  const plates = new T.InstancedMesh(box, plateMaterial, PLATES);
  plates.castShadow = true;
  plates.frustumCulled = false;
  scene.add(plates);
  const hang = [];
  for (let i = 0; i < PLATES - 6; i++) {
    const a = -Math.PI * 0.74 + i * Math.PI * 1.48 / (PLATES - 7);
    hang.push({ bone: 'halo', at: new T.Vector3(Math.sin(a) * 1.235, 0.2 + Math.cos(a) * 1.235, -0.05), phase: i * 1.7 });
  }
  for (let i = 0; i < 6; i++) hang.push({ bone: 'sash', at: new T.Vector3((i - 2.5) * 0.115, 0.05 - Math.abs(i - 2.5) * 0.045, -0.02), phase: i });
  const m = new T.Matrix4(), q = new T.Quaternion(), at = new T.Vector3(), size = new T.Vector3(), swing = new T.Euler(), none = new T.Matrix4().makeScale(0, 0, 0);
  const yaw = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  // `lively` 0 = hanging dead still: the sign that it is about to walk the road.
  function dress(time, left, lively) {
    figure.root.updateMatrixWorld(true);
    yaw.setFromAxisAngle(up, figure.root.rotation.y);
    hang.forEach(({ bone, at: local, phase }, i) => {
      if (i >= left && i < PLATES - 6) { plates.setMatrixAt(i, none); return; }
      at.copy(local).applyMatrix4(figure.bones[bone].matrixWorld);
      swing.set(Math.sin(time * 3.1 + phase) * 0.34 * lively, 0, Math.sin(time * 2.3 + phase * 2) * 0.2 * lively);
      q.copy(yaw).multiply(quat.setFromEuler(swing));
      at.y -= 0.13;
      m.compose(at, q, size.set(0.1, 0.24, 0.016));
      plates.setMatrixAt(i, m);
    });
    plates.instanceMatrix.needsUpdate = true;
    plates.visible = figure.root.visible;
  }
  const quat = new T.Quaternion();
  return { ...figure, cloth, metal, ember, plates, dress };
}

const grip = { armR: [0.75, 0, 0.12], foreR: [0.95, 0, 0], handR: [0, 0, 0] };
// The staff bone points along -Z of the hand; standing upright needs the forearm angle undone.
export const mournerPose = {
  kneel: { hips: [0, 0, 0, 0, -1.02, 0], spine: [-0.32, 0, 0], chest: [-0.34, 0, 0], neck: [-0.35, 0, 0], head: [-0.3, 0, 0],
    thighL: [1.5, 0, -0.06], shinL: [-1.42, 0, 0], thighR: [0.32, 0, 0.05], shinR: [-1.75, 0, 0], footR: [-0.6, 0, 0],
    armL: [1.15, 0, 0.1], foreL: [0.55, 0, 0], handL: [0.2, 0, 0], armR: [0.55, 0, 0.35], foreR: [0.95, 0, 0], staff: [0.95, 0, 0] },
  stand: { hips: [0, 0, 0, 0, -0.06, 0], spine: [-0.1, 0, 0], chest: [-0.14, 0, 0], neck: [-0.05, 0, 0], head: [-0.08, 0, 0], ...grip, armL: [0.18, 0, -0.12], foreL: [0.42, 0, 0],
    staff: [0.05, 0, 0], thighL: [0.12, 0, 0], shinL: [-0.16, 0, 0], thighR: [0.02, 0, 0], shinR: [-0.1, 0, 0] },
  // Head down, plates still, staff levelled at the road.
  bow: { hips: [0, 0, 0, 0, -0.3, 0], spine: [-0.42, 0, 0], chest: [-0.34, 0, 0], neck: [-0.5, 0, 0], head: [-0.42, 0, 0], armR: [0.9, 0, 0.1], foreR: [0.75, 0, 0], staff: [-1.0, 0, 0],
    armL: [1.0, 0, 0.35], foreL: [0.9, 0, 0.2], thighL: [0.7, 0, 0], shinL: [-0.8, 0, 0], thighR: [-0.2, 0, 0], shinR: [-0.5, 0, 0] },
  march: { hips: [0, 0, 0, 0, -0.22, 0], spine: [-0.5, 0, 0], chest: [-0.25, 0, 0], neck: [0.2, 0, 0], head: [0.05, 0, 0], armR: [1.2, 0, 0.05], foreR: [0.35, 0, 0], staff: [-0.95, 0, 0], armL: [1.3, 0, 0.2], foreL: [0.5, 0, 0] },
  stall: { hips: [0, 0, 0, 0, -0.62, 0], spine: [-0.6, 0.15, 0], chest: [-0.35, 0, 0], neck: [-0.2, 0, 0], armR: [0.7, 0, 0.2], foreR: [0.7, 0, 0], staff: [-0.2, 0, 0], armL: [0.8, 0, -0.1], foreL: [0.2, 0, 0],
    thighL: [1.15, 0, 0], shinL: [-1.25, 0, 0], thighR: [-0.35, 0, 0], shinR: [-0.85, 0, 0] },
  drawR: { hips: [0, -0.35, 0, 0, -0.18, 0], spine: [-0.1, -0.6, 0], chest: [-0.05, -0.55, 0], neck: [0, 0.75, 0], armR: [1.15, 0, 1.25], foreR: [0.35, 0, 0], staff: [-1.4, 0, 0], armL: [0.6, 0, 0.1], foreL: [0.8, 0, 0],
    thighL: [0.5, 0, 0], shinL: [-0.5, 0, 0], thighR: [-0.25, 0, 0], shinR: [-0.4, 0, 0] },
  sweepL: { hips: [0, 0.45, 0, 0, -0.26, 0], spine: [-0.25, 0.7, 0], chest: [-0.15, 0.6, 0], neck: [0, -0.7, 0], armR: [1.2, 0, -0.65], foreR: [0.1, 0, 0], staff: [-1, 0, 0], armL: [-0.3, 0, -0.5], foreL: [0.4, 0, 0],
    thighL: [-0.3, 0, 0], shinL: [-0.4, 0, 0], thighR: [0.55, 0, 0], shinR: [-0.6, 0, 0] },
  lift: { hips: [0, 0, 0, 0, 0.02, 0.1], spine: [0.24, 0, 0], chest: [0.22, 0, 0], neck: [0.1, 0, 0], head: [-0.2, 0, 0], armR: [2.75, 0, -0.1], foreR: [0.5, 0, 0], staff: [-1.3, 0, 0], armL: [2.5, 0, 0.35], foreL: [0.7, 0, 0.3],
    thighL: [0.25, 0, 0], shinL: [-0.3, 0, 0], thighR: [-0.2, 0, 0], shinR: [-0.2, 0, 0] },
  slam: { hips: [0, 0, 0, 0, -0.55, -0.1], spine: [-0.75, 0, 0], chest: [-0.45, 0, 0], neck: [0.4, 0, 0], armR: [1.05, 0, -0.05], foreR: [0.1, 0, 0], staff: [-0.35, 0, 0], armL: [0.95, 0, 0.25], foreL: [0.25, 0, 0],
    thighL: [1, 0, 0], shinL: [-0.95, 0, 0], thighR: [-0.5, 0, 0], shinR: [-0.7, 0, 0] },
  toll: { hips: [0, 0, 0, 0, 0.02, 0], spine: [0.05, 0, 0], chest: [0.1, 0, 0], neck: [0.15, 0, 0], armR: [2.2, 0, 0.1], foreR: [0.9, 0, 0], staff: [-1.7, 0, 0], armL: [0.4, 0, -0.5], foreL: [0.6, 0, 0] },
  press: { hips: [0, 0, 0, 0, -0.1, 0], spine: [-0.15, 0, 0], chest: [-0.1, 0, 0], neck: [0.1, 0, 0], armL: [1.65, 0, 0.1], foreL: [0.1, 0, 0], handL: [1.2, 0, 0], armR: [0.4, 0, 0.3], foreR: [0.6, 0, 0], staff: [0.55, 0, 0], thighL: [0.35, 0, 0], shinL: [-0.35, 0, 0] },
  mend: { hips: [0, 0.5, 0, 0, -0.45, 0], spine: [-0.5, 0.3, 0], chest: [-0.3, 0.2, 0], neck: [-0.25, 0, 0], armL: [1.5, 0, 0.1], foreL: [0.35, 0, 0], armR: [1.35, 0, 0.2], foreR: [0.4, 0, 0], staff: [1.4, 0, 0], thighL: [0.8, 0, 0], shinL: [-0.95, 0, 0], thighR: [0.1, 0, 0], shinR: [-0.9, 0, 0] },
  reach: { hips: [0, 0, 0, 0, -1.08, -0.1], spine: [-0.75, 0, 0], chest: [-0.45, 0, 0], neck: [-0.2, 0, 0], thighL: [1.5, 0, 0], shinL: [-1.42, 0, 0], thighR: [0.3, 0, 0], shinR: [-1.75, 0, 0],
    armL: [1.7, 0, 0.1], foreL: [0.1, 0, 0], armR: [0.3, 0, 0.5], foreR: [0.9, 0, 0], staff: [0.95, 0, 0] },
  // Shift handed over: upright for the first time, hands folded on the staff.
  rest: { hips: [0, 0, 0, 0, 0, 0], spine: [0.03, 0, 0], chest: [0.03, 0, 0], neck: [0.05, 0, 0], head: [-0.22, 0, 0], armR: [0.95, 0, -0.3], foreR: [1.1, 0, -0.2], staff: [-0.45, 0, 0], armL: [0.95, 0, 0.35], foreL: [1.2, 0, 0.3] },
};

// Bring a figure to a named pose at its own pace, with legs under it and a little life in the chest.
const mix = (pose, extra) => ({ ...pose, ...extra });
export function actor(figure, poses, { stride: length = 0.62, knee = 0.9, mournful = false } = {}) {
  const { root, mesh, bones, rest, cloth, ember } = figure;
  const glow = new T.Color(ember.color), flash = new T.Color(0x5b1a0c);
  const steady = { lit: 1, lively: 1 };
  let fire = 0, walked = 0;
  root.userData.snap = true;
  figure.show = (look, { time, dt, rate = 6, stride = null, speed = 0, hurt = 0, ash, sink = 0, ember: burn, lit = 1, plates, lively = 1 }) => {
    const k = root.userData.snap ? 1 : 1 - Math.exp(-dt * rate);
    root.userData.snap = false;
    let pose = poses[look] ?? poses.stand;
    if (mournful) { walked += speed * dt; if (speed > 0.25) stride = walked * 2.05; }
    if (stride !== null) {
      const s = Math.sin(stride), c = Math.cos(stride), h = pose.hips ?? [];
      pose = mix(pose, {
        thighL: [s * length + 0.12, 0, 0], thighR: [-s * length + 0.12, 0, 0],
        shinL: [-Math.max(0, c) * knee - 0.12, 0, 0], shinR: [-Math.max(0, -c) * knee - 0.12, 0, 0],
        hips: [h[0] ?? 0, (h[1] ?? 0) + s * 0.07, 0, 0, (h[4] ?? 0) - Math.abs(s) * 0.03, h[5] ?? 0],
      });
    }
    const breath = Math.sin(time * 1.7 + root.id) * 0.022;
    const chest = pose.chest ?? [0, 0, 0];
    apply(bones, mix(pose, { chest: [chest[0] + breath + hurt * 0.14, chest[1], chest[2]] }), k, rest);
    mesh.position.y = -sink * (mournful ? 1.6 : 0.6);
    if (ash !== undefined) cloth.userData.ash.value += (ash - cloth.userData.ash.value) * Math.min(1, dt * 2);
    cloth.emissive.copy(flash).multiplyScalar(hurt);
    steady.lit += (lit - steady.lit) * Math.min(1, dt * 5);
    fire += ((burn ?? steady.lit) - fire) * Math.min(1, dt * 12);
    ember.color.copy(glow).multiplyScalar(fire * (1 + 0.09 * Math.sin(time * 13)));
    if (figure.dress) {
      steady.lively += (lively - steady.lively) * Math.min(1, dt * 6);
      figure.dress(time, plates, steady.lively * (1 + speed * 0.14));
    }
  };
  return figure;
}
