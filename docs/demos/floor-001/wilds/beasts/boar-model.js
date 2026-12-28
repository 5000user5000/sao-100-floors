// 青野豬的外形：骨架、身體形塊、毛色、獠牙與鬃。面向 +z，單位公尺。
import * as THREE from 'three';
import { hash, lerp, smoothstep } from '../lib/math.js';
import { attachRigid, createSkeleton, mergeSkinned, sculpt } from './sculpt.js';

// 每條腿三段：hip → knee → hock → toe。bend 是膝蓋往前（1）還是往後（-1）彎
export const LEGS = {
  Front: {
    hip: [0.145, 0.56, 0.30], knee: [0.15, 0.335, 0.26], hock: [0.15, 0.15, 0.30], toe: [0.15, 0.025, 0.325],
    parent: 'chest', bend: -1,
  },
  Hind: {
    hip: [0.135, 0.60, -0.40], knee: [0.15, 0.37, -0.33], hock: [0.15, 0.20, -0.50], toe: [0.15, 0.025, -0.455],
    parent: 'hips', bend: 1,
  },
};
export const SIDES = [['L', 1], ['R', -1]];

function defineJoints() {
  const joints = {
    hips: { parent: null, at: [0, 0.62, -0.38] },
    chest: { parent: 'hips', at: [0, 0.68, 0.08] },
    neck: { parent: 'chest', at: [0, 0.72, 0.40] },
    head: { parent: 'neck', at: [0, 0.67, 0.66] },
    jaw: { parent: 'head', at: [0, 0.575, 0.72] },
    earL: { parent: 'head', at: [0.085, 0.80, 0.62] },
    earR: { parent: 'head', at: [-0.085, 0.80, 0.62] },
    tail: { parent: 'hips', at: [0, 0.70, -0.62] },
  };
  for (const [leg, { hip, knee, hock, parent }] of Object.entries(LEGS)) {
    for (const [side, sign] of SIDES) {
      const mirror = ([x, y, z]) => [x * sign, y, z];
      joints[`${leg}Upper${side}`] = { parent, at: mirror(hip) };
      joints[`${leg}Lower${side}`] = { parent: `${leg}Upper${side}`, at: mirror(knee) };
      joints[`${leg}Foot${side}`] = { parent: `${leg}Lower${side}`, at: mirror(hock) };
    }
  }
  return joints;
}
export const JOINTS = defineJoints();

const BODY = [
  // 軀幹：胸、肩峰、腰、臀
  { from: [0, 0.66, 0.26], to: [0, 0.60, -0.02], radius: [0.265, 0.265], flat: 0.80, bone: 'chest', blend: 0.12 },
  { from: [0, 0.84, 0.20], to: [0, 0.75, -0.10], radius: [0.125, 0.13], flat: 0.75, bone: 'chest', blend: 0.14 },
  { from: [0, 0.60, -0.10], to: [0, 0.62, -0.42], radius: [0.255, 0.215], flat: 0.82, bone: 'hips', blend: 0.12 },
  { from: [0, 0.66, -0.46], to: [0, 0.60, -0.52], radius: [0.16, 0.13], flat: 0.9, bone: 'hips', blend: 0.1 },
  // 頸
  { from: [0, 0.73, 0.36], to: [0, 0.69, 0.58], radius: [0.228, 0.160], flat: 0.82, bone: 'neck', blend: 0.12 },
  { from: [0, 0.60, 0.40], to: [0, 0.58, 0.60], radius: [0.15, 0.12], flat: 0.85, bone: 'neck', blend: 0.1 },
  // 頭：顱、吻、鼻盤、腮、眉骨、下顎
  { from: [0, 0.70, 0.63], to: [0, 0.625, 0.80], radius: [0.150, 0.118], flat: 0.88, bone: 'head', blend: 0.07 },
  { from: [0, 0.625, 0.80], to: [0, 0.575, 0.985], radius: [0.108, 0.078], flat: 0.86, bone: 'head', blend: 0.05 },
  { from: [0, 0.572, 0.985], to: [0, 0.568, 1.01], radius: [0.086, 0.084], bone: 'head', blend: 0.014 },
  { from: [0.095, 0.60, 0.65], to: [0.07, 0.57, 0.80], radius: [0.085, 0.055], bone: 'head', blend: 0.05 },
  { from: [-0.095, 0.60, 0.65], to: [-0.07, 0.57, 0.80], radius: [0.085, 0.055], bone: 'head', blend: 0.05 },
  { from: [0.055, 0.735, 0.715], to: [0.05, 0.69, 0.80], radius: [0.035, 0.02], bone: 'head', blend: 0.03 },
  { from: [-0.055, 0.735, 0.715], to: [-0.05, 0.69, 0.80], radius: [0.035, 0.02], bone: 'head', blend: 0.03 },
  { from: [0, 0.545, 0.70], to: [0, 0.487, 0.905], radius: [0.072, 0.046], bone: 'jaw', blend: 0.022 },
  // 前腿
  { mirrored: true, from: [0.115, 0.60, 0.28], to: [0.15, 0.345, 0.265], radius: [0.125, 0.066], bone: 'FrontUpper', blend: 0.09 },
  { mirrored: true, from: [0.15, 0.335, 0.26], to: [0.15, 0.15, 0.30], radius: [0.058, 0.038], bone: 'FrontLower', blend: 0.03 },
  { mirrored: true, from: [0.15, 0.15, 0.30], to: [0.15, 0.06, 0.32], radius: [0.038, 0.04], bone: 'FrontFoot', blend: 0.02 },
  // 後腿
  { mirrored: true, from: [0.10, 0.60, -0.42], to: [0.15, 0.39, -0.34], radius: [0.165, 0.088], bone: 'HindUpper', blend: 0.1 },
  { mirrored: true, from: [0.15, 0.37, -0.33], to: [0.15, 0.20, -0.50], radius: [0.072, 0.040], bone: 'HindLower', blend: 0.03 },
  { mirrored: true, from: [0.15, 0.20, -0.50], to: [0.15, 0.06, -0.46], radius: [0.040, 0.038], bone: 'HindFoot', blend: 0.02 },
];

const COAT = {
  back: new THREE.Color('#3a4958'),
  flank: new THREE.Color('#8c9ba8'),
  belly: new THREE.Color('#c9bfa8'),
  leg: new THREE.Color('#34373d'),
  nose: new THREE.Color('#c08f88'),
  cheek: new THREE.Color('#b4bfc6'),
  pigletBrown: new THREE.Color('#9a7448'),
  pigletStripe: new THREE.Color('#dcc08d'),
};

function paintAdult(color, { x, y, z }, [, up]) {
  color.copy(COAT.flank)
    .lerp(COAT.back, smoothstep(0.05, 0.85, up) * smoothstep(0.5, 0.75, y))
    .lerp(COAT.belly, smoothstep(-0.15, -0.8, up) * smoothstep(0.3, 0.45, y))
    .lerp(COAT.cheek, smoothstep(0.07, 0.12, Math.abs(x)) * smoothstep(0.6, 0.72, z) * 0.7);
}

function paintPiglet(color, { x, y, z }, [, up]) {
  const stripes = smoothstep(0.1, 0.5, Math.sin(Math.atan2(x, y - 0.55) * 9 + 0.4));
  color.copy(COAT.pigletBrown)
    .lerp(COAT.pigletStripe, stripes * smoothstep(-0.4, 0.3, up + 0.35) * smoothstep(0.68, 0.5, z))
    .lerp(COAT.pigletStripe, smoothstep(-0.2, -0.8, up) * 0.6);
}

function painterFor(young) {
  const paintCoat = young ? paintPiglet : paintAdult;
  return (color, at, normal) => {
    paintCoat(color, at, normal);
    color.lerp(COAT.leg, smoothstep(0.34, 0.16, at.y) * (young ? 0.5 : 0.9));
    color.lerp(COAT.nose, smoothstep(1.035, 1.055, at.z));
    const mottle = hash(Math.floor(at.x * 9), Math.floor(at.y * 9), Math.floor(at.z * 14));
    color.multiplyScalar(0.88 + 0.18 * mottle);
  };
}

const HOOF = '#17181b';
const HORN = '#f2e8d2';

function buildHooves(attach, detailed) {
  for (const [leg, { toe }] of Object.entries(LEGS)) {
    for (const [side, sign] of SIDES) {
      for (const half of detailed ? [-1, 1] : [0]) {
        const hoof = new THREE.CylinderGeometry(0.022, 0.034, 0.07, detailed ? 6 : 5)
          .scale(detailed ? 0.8 : 1.4, 1, 1.35)
          .translate(toe[0] * sign + half * 0.021, 0.035, toe[2] + 0.012);
        attach(hoof, `${leg}Foot${side}`, HOOF);
      }
    }
  }
}

// 獠牙：從下顎往外、往上彎，越尖越細
function buildTusk(sign, detailed) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.050 * sign, 0.525, 0.885),
    new THREE.Vector3(0.105 * sign, 0.535, 0.925),
    new THREE.Vector3(0.140 * sign, 0.605, 0.940),
    new THREE.Vector3(0.118 * sign, 0.705, 0.895),
  ]);
  const rings = detailed ? 5 : 2;
  const sides = detailed ? 5 : 3;
  const tube = new THREE.TubeGeometry(curve, rings, 0.029, sides);
  const position = tube.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const t = Math.floor(i / (sides + 1)) / rings;
    const centre = curve.getPointAt(Math.min(1, t));
    const width = 1 - t * 0.82;
    position.setXYZ(
      i,
      lerp(centre.x, position.getX(i), width),
      lerp(centre.y, position.getY(i), width),
      lerp(centre.z, position.getZ(i), width),
    );
  }
  tube.computeVertexNormals();
  return tube;
}

function buildFace(attach, detailed, young) {
  for (const [side, sign] of SIDES) {
    const ear = new THREE.ConeGeometry(0.078, 0.215, detailed ? 7 : 4, 1)
      .scale(1, 1, 0.36).translate(0, 0.095, 0).rotateX(-0.12).rotateZ(-sign * 0.5)
      .translate(sign * 0.095, 0.775, 0.60);
    attach(ear, `ear${side}`, young ? '#8a6540' : '#566a7e');
    if (detailed) {
      attach(new THREE.SphereGeometry(0.018, 8, 6).translate(sign * 0.094, 0.695, 0.775), 'head', '#0b0a0a');
      const nostril = new THREE.SphereGeometry(0.013, 5, 4).scale(0.6, 1.2, 0.5).translate(sign * 0.034, 0.568, 1.092);
      attach(nostril, 'head', '#2a1b1b');
    }
    if (!young) attach(buildTusk(sign, detailed), 'jaw', HORN);
  }
}

function buildTail(attach) {
  attach(new THREE.CylinderGeometry(0.008, 0.014, 0.2, 4).translate(0, -0.1, 0).rotateX(0.35).translate(0, 0.70, -0.63), 'tail', '#2d343d');
  attach(new THREE.ConeGeometry(0.024, 0.07, 4).rotateX(Math.PI + 0.35).translate(0, 0.49, -0.70), 'tail', '#1d2025');
}

// 背脊有多高；鬃毛從這裡長出來
function backHeight(z) {
  if (z > 0.36) return lerp(0.905, 0.845, (z - 0.36) / 0.24);
  if (z > 0.1) return lerp(0.955, 0.925, (0.36 - z) / 0.26);
  return lerp(0.955, 0.822, (0.1 - z) / 0.46);
}

function buildMane(attach, detailed) {
  const tufts = detailed ? 52 : 12;
  const width = detailed ? 0.046 : 0.10;
  for (let i = 0; i < tufts; i++) {
    const t = i / (tufts - 1);
    const z = lerp(0.60, -0.36, t);
    const top = backHeight(z);
    const height = (0.082 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.16)) + 0.03) * (0.75 + 0.5 * hash(i, 2, 3));
    const bone = z > 0.38 ? 'neck' : z > -0.1 ? 'chest' : 'hips';
    const color = i % 4 ? '#1f2b39' : '#4d6277';
    for (const row of detailed ? [-1, 0, 1] : [0]) {
      const x = row * 0.030;
      const tip = [x * 1.7 + (hash(i, row, 7) - 0.5) * 0.03, top + height * (row ? 0.7 : 1), z - 0.12 - 0.06 * hash(i, row, 1)];
      const front = [x, top - 0.045, z + width];
      const back = [x, top - 0.045, z - width];
      for (const corners of [[front, back, tip], [back, front, tip]]) {
        const tuft = new THREE.BufferGeometry();
        tuft.setAttribute('position', new THREE.Float32BufferAttribute(corners.flat(), 3));
        tuft.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 2].flatMap(() => [x * 12, 0.88, -0.1]), 3));
        attach(tuft, bone, color);
      }
    }
  }
}

function buildGeometry({ cell, swell, detailed, young }) {
  const { boneIndex } = createSkeleton(JOINTS);
  const pieces = [sculpt(BODY, { cell, swell, boneIndex, paint: painterFor(young) })];
  const attach = (geometry, bone, color) => pieces.push(attachRigid(geometry, boneIndex[bone], color));
  buildHooves(attach, detailed);
  buildFace(attach, detailed, young);
  buildTail(attach);
  if (!young) buildMane(attach, detailed);
  return mergeSkinned(pieces);
}

let geometries = null;
// 成豬與小豬各一種，共用同一副骨架。粗細只看裝置，不看距離，所以走近不會換模型
export function boarGeometries(simple) {
  geometries ??= {
    adult: buildGeometry({ cell: simple ? 0.055 : 0.042, swell: simple ? 0.006 : 0, detailed: !simple, young: false }),
    young: buildGeometry({ cell: simple ? 0.07 : 0.05, swell: 0.008, detailed: !simple, young: true }),
  };
  return geometries;
}

// 獨牙。沿用青野豬的骨架與腳位，肩背重新塑形；遠景也保留一長一短的牙和肩峰。
const ELDER = {
  desktop: { cell: .033, hairs: 115, rings: 15, sides: 9 },
  laptop: { cell: .046, hairs: 64, rings: 10, sides: 7 },
  phone: { cell: .064, hairs: 32, rings: 7, sides: 5 },
  distant: { cell: .115, hairs: 8, rings: 4, sides: 3 },
};
const ash = new THREE.Color('#aaa094'), hide = new THREE.Color('#392c2a'), mask = new THREE.Color('#85746a');
function oldHide(color, { x, y, z }, [, up]) {
  color.copy(hide).lerp(mask, smoothstep(.63, .8, z)).lerp(ash, smoothstep(.83, 1.08, y) * .82);
  color.multiplyScalar((.75 + hash(Math.floor(25 * x), Math.floor(y * 19), Math.floor(23 * z)) * .38) * (.82 + up * .19));
  if (z > 1.045) color.set('#6e4842');
}

function ivory(attach, sign, rings, sides) {
  const broken = sign < 0;
  const path = [[.045, .52, .86], [.14, .52, .94], [.26, .61, 1], [.32, .82, .995], [.25, 1.045, .89]];
  const curve = new THREE.CatmullRomCurve3(path.map(([x, y, z]) => new THREE.Vector3(sign * x, y, z)));
  const length = broken ? .21 : 1;
  const cut = new THREE.CatmullRomCurve3(Array.from({ length: rings + 1 }, (_, i) => curve.getPointAt(length * i / rings)));
  const tooth = new THREE.TubeGeometry(cut, rings, .06, sides);
  const pos = tooth.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.floor(i / (sides + 1)) / rings;
    const v = new THREE.Vector3().fromBufferAttribute(pos, i);
    const tip = cut.getPointAt(t);
    v.lerp(tip, t * length * .99);
    if (broken && t === 1) v.y += hash(i % sides, 41) * .028;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  if (broken) {
    const first = rings * (sides + 1);
    const index = [...tooth.index.array];
    for (let i = 1; i < sides - 1; i++) index.push(first, first + i + 1, first + i);
    tooth.setIndex(index);
  }
  tooth.computeVertexNormals();
  attach(tooth, 'jaw', broken ? '#d1ad78' : '#ffe5b9');
}

export function elderGeometry(level) {
  const { cell, hairs, rings, sides } = ELDER[level];
  const { boneIndex } = createSkeleton(JOINTS);
  const brows = [];
  const far = level === 'distant';
  const shapes = BODY.map((part, i) => i < 2 || i === 4 ? { ...part, radius: part.radius.map(r => r * 1.26), flat: .95 } : part);
  const pieces = [sculpt(shapes, { cell, swell: far ? .024 : level === 'phone' ? .009 : 0, boneIndex, paint: oldHide })];
  const attach = (geo, bone, color) => pieces.push(attachRigid(geo, boneIndex[bone], color));
  if (!far) {
    buildHooves(attach, level === 'desktop');
    buildTail(attach);
  }
  for (const [side, sign] of SIDES) {
    ivory(attach, sign, rings, sides);
    attach(new THREE.ConeGeometry(.09, .29, sides).scale(1, 1, .42).rotateZ(-sign * .92).translate(.176 * sign, .855, .64), 'ear' + side, '#503731');
    if (far) continue;
    const spot = (x, y, z, w, h, d, color, tilt = 0) => attach(new THREE.SphereGeometry(1, sides, sides - 1)
      .scale(w, h, d).rotateZ(tilt * sign).translate(x * sign, y, z), 'head', color);
    spot(.036, .568, 1.092, .017, .026, .012, '#160f10', -.24);
    spot(.104, .693, .79, .04, .028, .029, '#22181a');
    spot(.111, .693, .81, .026, .019, .019, sign > 0 ? '#e88e35' : '#bcc0aa');
    spot(.115, .692, .824, .013, .014, .01, '#180d0c');
    spot(.116, .7, .831, .006, .006, .005, '#ffefd0');
    const from = pieces.reduce((n, g) => n + g.attributes.position.count, 0);
    spot(.093, .724, .795, .066, .021, .032, '#493735', .36);
    brows.push({ from, size: pieces.at(-1).attributes.position.count, drop: sign < 0 ? .024 : .009 });
  }
  if (!far) {
    // 舊傷沿著混濁的那隻眼，分兩截，留一道暗邊。
    for (const line of [[[-.03,.818,.72],[-.06,.793,.755],[-.093,.72,.806]], [[-.122,.678,.79],[-.15,.635,.745],[-.173,.59,.693]]]) {
      const arc = new THREE.CatmullRomCurve3(line.map(v => new THREE.Vector3(...v)));
      attach(new THREE.TubeGeometry(arc, 5, .009, sides), 'head', '#c39078');
    }
  }
  for (let i = 0; i < hairs; i++) {
    const z = .59 - .94 * i / hairs;
    const x = .26 * (hash(i, 12) - .5);
    const h = backHeight(z) + .04;
    const length = (far ? .40 + .18 * hash(i, 9) : .19 + .14 * hash(i, 9)) * smoothstep(-.46, .24, z);
    const bone = z > .39 ? 'neck' : z > -.1 ? 'chest' : 'hips';
    attach(new THREE.ConeGeometry(far ? .154 : .046, length + .1, 3).scale(.72, 1, 1.28)
      .rotateX(-.61).rotateZ(-x * 4).translate(x, h + length * .25, z - .047), bone, i % 4 ? '#b6a894' : '#5c4e43');
  }
  const geometry = mergeSkinned(pieces);
  geometry.userData.brows = brows;
  return geometry;
}
