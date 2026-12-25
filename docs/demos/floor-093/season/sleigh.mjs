// 聖誕雪橇：五隻鹿、紅漆的雪橇、駕車的人，還有掛著花瓣傘落下來的禮物。形狀全部自己算，沒有外面的模型。
// 雪橇側板與包裝紙是 season/tex/atlas.webp（Codex 畫的）。路線在 show.mjs，鹿各自走在同一條線上，轉彎時一隻跟著一隻。
import * as THREE from 'three';
import { at, limb, merge, V } from '../core/build.mjs';
import { clamp, cos, exp, hash, hypot, max, min, mix, PI, sin, smooth } from '../core/math.mjs';
import { FALL, FLIGHT, flightAt, GIFTS } from './show.mjs';
import { giftShape, paperOf } from './tree.mjs';

const lin = hex => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};

/* ---------- 鹿 ---------- */
// 全身是一張網格。每一點記著自己屬於哪一條腿：髖、膝在哪裡，什麼時候擺；腿在著色器裡動，五隻一次畫完。頭朝 +z
const FUR = {
  back: lin('#4a3f49'),
  side: lin('#7a6b72'),
  belly: lin('#cfc8d2'),
  dark: lin('#332b36'),
  ruff: lin('#f4f4fb'),
  hoof: lin('#15131b'),
  horn: lin('#e6dfd4'),
  red: lin('#b01a33'),
  gold: lin('#ffd98c'),
  nose: lin('#17141a'),
};
function deerShape() {
  const P = [],
    N = [],
    C = [],
    LEG = [],
    GAIT = [],
    I = [];
  // 沿著一條線套圈。rows：[x, y, z, 半寬, 半高, 顏色或 (角度 → 顏色)]；leg：{ hip, knee, phase, bend }
  const loft = (rows, sides, leg = null) => {
    const from = P.length / 3;
    rows.forEach(([x, y, z, w, h, tone], i) => {
      const a = rows[max(0, i - 1)],
        b = rows[min(rows.length - 1, i + 1)],
        ty = b[1] - a[1],
        tz = b[2] - a[2],
        l = hypot(ty, tz) || 1,
        // 圈的上方：和走向垂直
        uy = tz / l,
        uz = -ty / l;
      for (let j = 0; j < sides; j++) {
        const q = (j / sides) * PI * 2,
          c = cos(q),
          s = sin(q),
          nx = c / max(w, 0.004),
          nu = s / max(h, 0.004),
          m = hypot(nx, nu);
        P.push(x + c * w, y + s * h * uy, z + s * h * uz);
        N.push(nx / m, (nu / m) * uy, (nu / m) * uz);
        C.push(...(typeof tone === 'function' ? tone(s) : tone));
        if (leg) {
          LEG.push(leg.hip[0], leg.hip[1], leg.knee[0], leg.knee[1]);
          GAIT.push(leg.phase, smooth((leg.hip[0] + 0.02 - y) / 0.16), y < leg.knee[0] + 0.01 ? leg.bend : 0);
        } else {
          LEG.push(0, 0, 0, 0);
          GAIT.push(0, 0, 0);
        }
      }
    });
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < sides; j++) {
        const a = from + i * sides + j,
          b = from + i * sides + ((j + 1) % sides);
        I.push(a, b, a + sides, b, b + sides, a + sides);
      }
  };
  const coat = s =>
      s > 0.1
        ? FUR.back.map((v, i) => mix(FUR.side[i], v, smooth((s - 0.1) / 0.7)))
        : FUR.side.map((v, i) => mix(FUR.belly[i], v, smooth((s + 0.9) / 0.9))),
    // 頸毛：下面全白，k 越大往上白得越多
    ruffed = k => s => FUR.ruff.map((v, i) => mix(v, coat(s)[i], smooth((s - k + 0.35) / 0.7)));
  loft(
    [
      [0, 1.08, -0.74, 0.02, 0.03, FUR.belly],
      [0, 1.07, -0.7, 0.11, 0.14, coat],
      [0, 1.05, -0.56, 0.178, 0.215, coat],
      [0, 1.02, -0.34, 0.198, 0.236, coat],
      [0, 0.99, -0.06, 0.196, 0.236, coat],
      [0, 0.99, 0.2, 0.192, 0.25, coat],
      [0, 1.02, 0.42, 0.168, 0.25, coat],
      [0, 1.08, 0.57, 0.142, 0.232, ruffed(0.1)],
      [0, 1.18, 0.68, 0.122, 0.21, ruffed(0.5)],
      [0, 1.32, 0.78, 0.102, 0.176, ruffed(0.75)],
      [0, 1.46, 0.87, 0.086, 0.13, ruffed(0.6)],
      [0, 1.58, 0.95, 0.08, 0.102, ruffed(0.1)],
      [0, 1.605, 1.04, 0.076, 0.09, coat],
      [0, 1.58, 1.14, 0.056, 0.066, coat],
      [0, 1.55, 1.235, 0.043, 0.048, FUR.belly],
      [0, 1.535, 1.3, 0.036, 0.038, FUR.nose],
      [0, 1.53, 1.325, 0.01, 0.012, FUR.nose],
    ],
    12,
  );
  for (const s of [-1, 1]) {
    const x = s * 0.115;
    // 前腿：膝往前頂，蹄往後收。後腿：飛節往後
    loft(
      [
        [x, 1.0, 0.42, 0.075, 0.1, coat],
        [x, 0.84, 0.43, 0.062, 0.078, FUR.side],
        [x * 1.05, 0.68, 0.44, 0.042, 0.05, FUR.side],
        [x * 1.05, 0.55, 0.45, 0.036, 0.038, FUR.dark],
        [x * 1.05, 0.34, 0.44, 0.024, 0.026, FUR.dark],
        [x * 1.05, 0.14, 0.43, 0.026, 0.028, FUR.dark],
        [x * 1.05, 0.08, 0.44, 0.034, 0.042, FUR.ruff],
        [x * 1.05, 0.0, 0.46, 0.038, 0.052, FUR.hoof],
      ],
      7,
      { hip: [0.95, 0.42], knee: [0.55, 0.45], phase: s * 0.32, bend: 1 },
    );
    loft(
      [
        [x, 1.04, -0.5, 0.09, 0.14, coat],
        [x * 1.08, 0.86, -0.48, 0.078, 0.112, FUR.side],
        [x * 1.1, 0.7, -0.44, 0.05, 0.066, FUR.side],
        [x * 1.1, 0.58, -0.5, 0.036, 0.044, FUR.dark],
        [x * 1.1, 0.5, -0.56, 0.032, 0.036, FUR.dark],
        [x * 1.1, 0.3, -0.54, 0.024, 0.026, FUR.dark],
        [x * 1.1, 0.13, -0.52, 0.026, 0.028, FUR.dark],
        [x * 1.1, 0.08, -0.51, 0.034, 0.042, FUR.ruff],
        [x * 1.1, 0.0, -0.49, 0.038, 0.052, FUR.hoof],
      ],
      7,
      { hip: [0.98, -0.48], knee: [0.52, -0.55], phase: PI * 0.92 + s * 0.3, bend: 0.72 },
    );
    // 耳朵
    loft(
      [
        [s * 0.06, 1.68, 0.96, 0.022, 0.016, FUR.side],
        [s * 0.13, 1.735, 0.93, 0.034, 0.016, FUR.belly],
        [s * 0.19, 1.77, 0.9, 0.006, 0.004, FUR.side],
      ],
      5,
    );
  }
  loft(
    [
      [0, 1.14, -0.7, 0.05, 0.05, FUR.ruff],
      [0, 1.2, -0.8, 0.05, 0.045, FUR.ruff],
      [0, 1.2, -0.88, 0.012, 0.012, FUR.ruff],
    ],
    6,
  );
  // 胸帶、肚帶、背毯：比身體大一點點的殼
  const band = (rows, tone) =>
    loft(
      rows.map(([y, z, w, h]) => [0, y, z, w, h, tone]),
      14,
    );
  band(
    [
      [1.135, 0.6, 0.126, 0.198],
      [1.115, 0.575, 0.146, 0.222],
      [1.09, 0.545, 0.152, 0.23],
      [1.075, 0.525, 0.146, 0.226],
    ],
    FUR.red,
  );
  band(
    [
      [0.99, 0.13, 0.196, 0.25],
      [0.99, 0.115, 0.206, 0.262],
      [0.99, 0.065, 0.206, 0.26],
      [0.99, 0.05, 0.196, 0.25],
    ],
    FUR.red,
  );
  // 鈴鐺：胸帶上一排
  const put = (g, m, tone) => {
    const o = g.clone().applyMatrix4(m),
      p = o.attributes.position,
      n = o.attributes.normal,
      from = P.length / 3;
    for (let i = 0; i < p.count; i++) {
      P.push(p.getX(i), p.getY(i), p.getZ(i));
      N.push(n.getX(i), n.getY(i), n.getZ(i));
      C.push(...tone);
      LEG.push(0, 0, 0, 0);
      GAIT.push(0, 0, 0);
    }
    if (o.index) for (let i = 0; i < o.index.count; i++) I.push(from + o.index.getX(i));
    else for (let i = 0; i < p.count; i++) I.push(from + i);
  };
  const bell = new THREE.IcosahedronGeometry(0.034, 0);
  for (let i = -2; i <= 2; i++) {
    const a = -PI / 2 + i * 0.5;
    put(bell, at(cos(a) * 0.17, 1.1 + sin(a) * 0.245, 0.56 - sin(a) * 0.075), FUR.gold);
  }
  for (const s of [-1, 1]) put(new THREE.IcosahedronGeometry(0.019, 1), at(s * 0.068, 1.632, 1.045), FUR.nose);
  // 角：主幹往後上彎，每邊四個叉
  for (const s of [-1, 1]) {
    const stem = [
        V(s * 0.045, 1.69, 0.94),
        V(s * 0.12, 1.84, 0.84),
        V(s * 0.24, 2.04, 0.74),
        V(s * 0.27, 2.26, 0.78),
        V(s * 0.2, 2.44, 0.92),
      ],
      tine = (a, b, c) => put(limb([a, b, c], 0.018, 0.005, 5, 4, 3), new THREE.Matrix4(), FUR.horn);
    put(limb(stem, 0.03, 0.009, 12, 5, 5), new THREE.Matrix4(), FUR.horn);
    tine(V(s * 0.07, 1.74, 0.92), V(s * 0.09, 1.82, 1.04), V(s * 0.07, 1.92, 1.12));
    tine(V(s * 0.16, 1.92, 0.8), V(s * 0.2, 2.0, 0.93), V(s * 0.19, 2.12, 1.0));
    tine(V(s * 0.25, 2.1, 0.74), V(s * 0.35, 2.2, 0.68), V(s * 0.41, 2.33, 0.68));
    tine(V(s * 0.26, 2.3, 0.8), V(s * 0.31, 2.41, 0.76), V(s * 0.33, 2.52, 0.79));
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, n] of [
    ['position', P, 3],
    ['normal', N, 3],
    ['color', C, 3],
    ['aLeg', LEG, 4],
    ['aGait', GAIT, 3],
  ])
    g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  g.setIndex(I);
  return g;
}
const GALLOP = `
  attribute vec4 aLeg; attribute vec3 aGait; attribute float aPhase; uniform float uRun;
  vec2 bendBy(vec2 p, float a){ float s = sin(a), c = cos(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
  void gallop(inout vec3 p, inout vec3 n){
    float w = uRun + aPhase;
    if (aGait.y > 0.) {
      float q = w + aGait.x, swing = sin(q) * .72 * aGait.y, bend = (.25 + max(0., sin(q + 2.1)) * 1.15) * aGait.z;
      p.yz = aLeg.zw + bendBy(p.yz - aLeg.zw, bend); n.yz = bendBy(n.yz, bend);
      p.yz = aLeg.xy + bendBy(p.yz - aLeg.xy, swing); n.yz = bendBy(n.yz, swing);
    }
    float tip = sin(w + 1.3) * .075;
    p.yz = vec2(1., 0.) + bendBy(p.yz - vec2(1., 0.), tip); n.yz = bendBy(n.yz, tip);
    p.y += sin(w * 1. + .4) * .05;
  }`;

/* ---------- 雪橇 ---------- */
// 側面的輪廓：[z, y]，由車尾上緣順時針一圈
const HULL = [
  [-1.12, 1.42],
  [-1.2, 1.0],
  [-1.02, 0.56],
  [-0.7, 0.42],
  [0.62, 0.42],
  [1.02, 0.56],
  [1.34, 0.92],
  [1.42, 1.28],
  [1.3, 1.46],
  [1.17, 1.38],
  [1.16, 1.18],
  [1.0, 0.98],
  [0.72, 0.9],
  [0.3, 0.92],
  [-0.1, 0.98],
  [-0.42, 1.12],
  [-0.66, 1.4],
  [-0.86, 1.56],
  [-1.04, 1.55],
];
function sleighShape() {
  const pts = new THREE.CatmullRomCurve3(
      HULL.map(([z, y]) => V(0, y, z)),
      true,
      'catmullrom',
      0.4,
    )
      .getPoints(76)
      .slice(0, -1),
    shape = new THREE.Shape(pts.map(p => new THREE.Vector2(p.z, p.y))),
    WHITE = [0.75, 0.25],
    parts = [],
    flat = (g, c) => {
      const uv =
        g.attributes.uv ??
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)).attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, ...WHITE);
      return { g, c };
    };
  const W = 0.56;
  // 兩側的紅漆板：貼 Codex 畫的那一張
  for (const s of [-1, 1]) {
    const g = new THREE.ShapeGeometry(shape),
      p = g.attributes.position,
      n = g.attributes.normal,
      uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const z = p.getX(i),
        y = p.getY(i);
      uv.setXY(i, clamp((z + 1.22) / 2.66, 0.02, 0.98), 0.5 + clamp((y - 0.36) / 1.26, 0.03, 0.97) * 0.5);
      p.setXYZ(i, s * (W + 0.05 * sin((y - 0.4) * 2.4)), y, z);
      n.setXYZ(i, s, 0, 0);
    }
    if (s > 0) {
      const ix = g.index;
      for (let i = 0; i < ix.count; i += 3) {
        const a = ix.getX(i);
        ix.setX(i, ix.getX(i + 1));
        ix.setX(i + 1, a);
      }
    }
    parts.push({ g, c: '#ffffff' });
  }
  // 底、車頭與椅背：把輪廓拉成一條帶子
  {
    const P = [],
      I = [];
    pts.forEach(p => P.push(-W, p.y, p.z, W, p.y, p.z));
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = i * 2,
        b = ((i + 1) % n) * 2,
        top = (pts[i].y + pts[(i + 1) % n].y) / 2 > 0.86 && pts[i].z > -0.62 && pts[i].z < 1.12;
      if (!top) I.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    parts.push(flat(g, '#5d1020'));
  }
  // 銀邊、黑鋼滑橇與支架
  const pipe = (list, r, c, seg = 26) => parts.push(flat(limb(list, r, r, seg, 6, 1), c));
  for (const s of [-1, 1]) {
    pipe(
      [...pts, pts[0]].filter((_, i) => i % 3 === 0 || i === pts.length).map(p => V(s * (W + 0.03), p.y, p.z)),
      0.024,
      '#cfc3a6',
      60,
    );
    pipe(
      [
        V(s * 0.6, 0.1, -1.5),
        V(s * 0.6, 0.07, -0.6),
        V(s * 0.6, 0.07, 0.9),
        V(s * 0.6, 0.2, 1.5),
        V(s * 0.6, 0.56, 1.86),
        V(s * 0.6, 0.86, 1.78),
        V(s * 0.6, 0.86, 1.6),
      ],
      0.045,
      '#59647e',
      34,
    );
    for (const z of [-0.8, 0, 0.7]) {
      pipe([V(s * 0.6, 0.08, z - 0.12), V(s * 0.57, 0.28, z), V(s * 0.5, 0.46, z)], 0.028, '#59647e', 6);
      pipe([V(s * 0.6, 0.08, z + 0.14), V(s * 0.57, 0.28, z + 0.02), V(s * 0.5, 0.46, z)], 0.024, '#59647e', 6);
    }
    // 車頭兩盞花燈
    parts.push(flat(new THREE.SphereGeometry(0.1, 8, 6).translate(s * 0.5, 1.26, 1.5), '#ffe3ef'));
  }
  // 座位、布袋、露出來的禮物
  parts.push(flat(new THREE.BoxGeometry(W * 1.9, 0.2, 0.62).translate(0, 0.86, -0.2), '#6e1a2a'));
  const sack = new THREE.SphereGeometry(0.6, 14, 10),
    sp = sack.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const k = 1 + 0.09 * sin(sp.getX(i) * 9) * cos(sp.getZ(i) * 8);
    sp.setXYZ(i, sp.getX(i) * 0.84 * k, sp.getY(i) * 0.92 * k, sp.getZ(i) * 0.62 * k);
  }
  sack.computeVertexNormals();
  parts.push(flat(sack.translate(0, 1.56, -0.86), '#8c2438'));
  for (const [x, y, z, wrap, r, k] of [
    [-0.24, 2.0, -0.82, 0, 0.3, 0.42],
    [0.24, 1.98, -0.95, 1, -0.4, 0.38],
    [0.02, 2.12, -1.0, 2, 0.9, 0.32],
  ])
    parts.push({ g: giftShape(wrap), m: at(x, y, z, 0.2, r, r * 0.4, k) });
  // 駕車的人：紅斗篷、白毛邊、帽兜遮住臉
  const RED = '#b01d36',
    FURRY = '#f4f6ff',
    robe = new THREE.LatheGeometry(
      [
        [0.02, 1.62],
        [0.13, 1.6],
        [0.21, 1.46],
        [0.25, 1.26],
        [0.33, 1.02],
        [0.38, 0.92],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      14,
    );
  parts.push(flat(robe.scale(1, 1, 0.86).translate(0, 0.02, 0.0), RED));
  parts.push(
    flat(
      new THREE.TorusGeometry(0.36, 0.055, 6, 16)
        .rotateX(PI / 2)
        .scale(1.05, 1, 0.9)
        .translate(0, 0.96, 0),
      FURRY,
    ),
  );
  parts.push(flat(new THREE.SphereGeometry(0.185, 12, 9).scale(0.95, 1.1, 1.02).translate(0, 1.76, 0.0), RED));
  parts.push(
    flat(
      limb(
        [V(0, 1.84, -0.03), V(0, 2.02, -0.1), V(0.02, 2.07, -0.25), V(0.04, 1.98, -0.38), V(0.05, 1.86, -0.43)],
        0.15,
        0.035,
        12,
        8,
        1,
      ),
      RED,
    ),
  );
  parts.push(flat(new THREE.IcosahedronGeometry(0.07, 1).translate(0.05, 1.82, -0.44), FURRY));
  parts.push(
    flat(new THREE.TorusGeometry(0.135, 0.042, 6, 14).scale(0.95, 1.15, 1).rotateX(-0.12).translate(0, 1.75, 0.135), FURRY),
  );
  parts.push(flat(new THREE.SphereGeometry(0.12, 8, 6).translate(0, 1.745, 0.09), '#1a1020'));
  for (const s of [-1, 1]) {
    parts.push(flat(limb([V(s * 0.19, 1.5, 0.02), V(s * 0.29, 1.32, 0.2), V(s * 0.2, 1.26, 0.46)], 0.085, 0.06, 8, 7, 2), RED));
    parts.push(flat(new THREE.SphereGeometry(0.07, 7, 5).translate(s * 0.2, 1.26, 0.48), FURRY));
  }
  return merge(parts);
}

/* ---------- 組起來 ---------- */
// 隊伍：[在雪橇前面幾公尺, 偏左右幾公尺, 腳步差多少]
const TEAM = [
    [3.5, 0.62, 0],
    [3.5, -0.62, 0.7],
    [6.0, 0.62, 1.9],
    [6.0, -0.62, 2.7],
    [8.6, 0, 3.6],
  ],
  BIG = 1.55; // 整隊放大幾倍，從地上看才認得出來

export function createSleigh({ env, atlas, paper, clock: uT }) {
  const root = new THREE.Group(),
    uRun = { value: 0 },
    hide = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.8, metalness: 0, envMap: env, envMapIntensity: 1.2,
    });
  root.name = 'xmas-sleigh';
  root.visible = false;
  hide.onBeforeCompile = q => {
    q.uniforms.uRun = uRun;
    q.vertexShader = q.vertexShader
      .replace('#include <common>', '#include <common>\n' + GALLOP)
      .replace(
        '#include <beginnormal_vertex>',
        '#include <beginnormal_vertex>\nvec3 legP = position; gallop(legP, objectNormal);',
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = legP;');
    // 夜裡的輪廓光：燈從樹那邊來，天光從上面來
    q.fragmentShader = q.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n{ float rim = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.6); totalEmissiveRadiance += diffuseColor.rgb * .34 + mix(vec3(.42, .5, .82), vec3(.9, .5, .7), .5 - .5 * normal.x) * rim * .55; }',
    );
  };
  hide.customProgramCacheKey = () => 'xmas-deer';
  const shape = deerShape();
  shape.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(TEAM.map(t => t[2])), 1));
  const deer = new THREE.InstancedMesh(shape, hide, TEAM.length),
    lacquer = paperOf(atlas, env, 0.36, { side: THREE.DoubleSide, roughness: 0.42, metalness: 0.15, envMapIntensity: 1.6 });
  deer.name = 'xmas-deer';
  deer.frustumCulled = false;
  const car = new THREE.Mesh(sleighShape(), lacquer);
  car.name = 'xmas-car';
  car.scale.setScalar(BIG);
  car.frustumCulled = false;

  // 韁繩：從駕車的人手上，經過每一對鹿的肩，拉到領頭的那一隻。每格重算一條細帶子
  const KNOTS = 12,
    rein = new THREE.BufferGeometry(),
    line = new THREE.BufferAttribute(new Float32Array(KNOTS * 2 * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage),
    ix = [];
  for (let s = 0; s < 2; s++)
    for (let i = 0; i < KNOTS - 1; i++) {
      const a = (s * KNOTS + i) * 2;
      ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  rein.setAttribute('position', line);
  rein.setIndex(ix);
  const reins = new THREE.Mesh(rein, new THREE.MeshBasicMaterial({ color: '#c98a9a', side: THREE.DoubleSide }));
  reins.frustumCulled = false;
  reins.name = 'xmas-reins';

  // 光跡：滑橇後面留下的花瓣與晶石碎光。固定數量輪流用，位置在著色器裡往下飄
  const DUST = 420,
    born = new THREE.InstancedBufferAttribute(new Float32Array(DUST * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage),
    quad = new THREE.PlaneGeometry(1, 1),
    dustG = new THREE.InstancedBufferGeometry();
  dustG.index = quad.index;
  dustG.attributes.position = quad.attributes.position;
  dustG.setAttribute('aB', born);
  dustG.setAttribute(
    'aS',
    new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: DUST * 4 }, (_, i) => hash(i, 3))), 4),
  );
  dustG.instanceCount = DUST;
  const dust = new THREE.Mesh(
    dustG,
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT },
      vertexShader: `attribute vec4 aB, aS; uniform float uT; varying vec3 vC; varying vec2 vP; void main(){ float t = uT - aB.w, life = 2.2 + 2.6 * aS.x, k = t / life; vP = position.xy * 2.;
        vec3 p = aB.xyz + (aS.yzw - .5) * vec3(1.4, 1., 1.4) * (.5 + t * .9) + vec3(sin(t * 1.7 + aS.x * 20.) * .3, -t * (.5 + .7 * aS.y), cos(t * 1.4 + aS.z * 20.) * .3);
        float on = step(0., k) * step(k, 1.), tw = .55 + .45 * sin(t * (5. + 9. * aS.w) + aS.y * 30.); vC = mix(vec3(1., .42, .68), aS.z > .6 ? vec3(.5, .82, 1.) : vec3(1., .86, .93), aS.w) * on * pow(1. - k, 1.4) * smoothstep(0., .04, k) * tw * 1.5;
        vec4 v = viewMatrix * vec4(p, 1.); v.xy += position.xy * (.16 + .3 * aS.w) * on; gl_Position = projectionMatrix * v; }`,
      fragmentShader:
        'varying vec3 vC; varying vec2 vP; void main(){ float r = length(vP); if (r > 1.) discard; gl_FragColor = vec4(vC * (exp(-r * 6.) + .25 * (1. - r) * (1. - r)), 1.); }',
    }),
  );
  dust.name = 'xmas-dust';
  dust.frustumCulled = false;
  dust.renderOrder = 4;
  // 車燈與領頭那隻胸前的花燈
  const lampG = new THREE.InstancedBufferGeometry(),
    lampP = new THREE.InstancedBufferAttribute(new Float32Array(3 * 4), 4).setUsage(THREE.DynamicDrawUsage);
  lampG.index = quad.index;
  lampG.attributes.position = quad.attributes.position;
  lampG.setAttribute('aP', lampP);
  lampG.instanceCount = 3;
  const lamps = new THREE.Mesh(
    lampG,
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader:
        'attribute vec4 aP; varying vec2 vP; void main(){ vP = position.xy * 2.; vec4 v = viewMatrix * vec4(aP.xyz, 1.); v.xy += position.xy * aP.w * 2.; gl_Position = projectionMatrix * v; }',
      fragmentShader:
        'varying vec2 vP; void main(){ float r = length(vP); if (r > 1.) discard; float k = 1. - r; gl_FragColor = vec4(mix(vec3(1., .5, .74), vec3(1., .93, .97), k * k) * (k * k * k * .7 + exp(-r * 9.)), 1.); }',
    }),
  );
  lamps.name = 'xmas-sleigh-lamps';
  lamps.frustumCulled = false;
  lamps.renderOrder = 4;

  // 禮物與花瓣傘
  const boxes = GIFTS.map(g => {
      const o = new THREE.Mesh(giftShape(g.wrap, { h: 0.8 }), paper);
      o.scale.setScalar(g.size * 1.5);
      o.visible = false;
      return o;
    }),
    canopy = (() => {
      const P = [0, 0.34, 0],
        C = [1, 0.5, 0.68],
        I = [];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2;
        for (const [b, r, y] of [
          [-0.6, 0.62, 0.02],
          [-0.2, 0.98, -0.06],
          [0, 0.84, 0.02],
          [0.2, 0.98, -0.06],
          [0.6, 0.62, 0.02],
        ]) {
          P.push(sin(a + b) * r, y, cos(a + b) * r);
          C.push(0.88, 0.13, 0.32);
        }
        const o = 1 + i * 5;
        for (let j = 0; j < 4; j++) I.push(0, o + j, o + j + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      g.setIndex(I);
      return new THREE.InstancedMesh(
        g,
        new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.86 }),
        GIFTS.length,
      );
    })();
  canopy.name = 'xmas-canopies';
  canopy.frustumCulled = false;
  const drops = new THREE.Group();
  drops.name = 'xmas-drops';
  drops.add(...boxes, canopy);
  drops.visible = false;
  root.add(deer, car, reins, lamps);

  const M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    E = new THREE.Euler(0, 0, 0, 'YXZ'),
    P = V(),
    S = V(BIG, BIG, BIG),
    side = V(),
    tmp = V(),
    hands = [V(), V()],
    marks = [];
  let head = 0,
    owed = 0,
    last = -1;
  const pose = (t, ahead, across = 0) => {
    const f = flightAt(t, ahead * BIG);
    E.set(-f.pitch, f.yaw, f.bank);
    Q.setFromEuler(E);
    side.set(across * BIG, 0, 0).applyQuaternion(Q);
    P.set(f.x, f.y, f.z).add(side);
    return f;
  };
  return {
    root,
    drops,
    dust,
    // 雪橇現在在哪裡（世界座標），沒有在飛就是 null
    get at() {
      return root.visible ? car.position : null;
    },
    // t：出發後第幾秒；clock：場景的時間；camera：韁繩的寬度朝著鏡頭
    update(t, clock, dt, camera) {
      const fly = t >= 0 && t <= FLIGHT;
      root.visible = fly;
      if (fly) {
        uRun.value = clock * 13.5;
        pose(t, 0);
        car.position.copy(P);
        car.quaternion.copy(Q);
        car.position.y += sin(clock * 2.6) * 0.07;
        car.updateMatrixWorld();
        for (const [i, s] of [
          [0, -1],
          [1, 1],
        ]) {
          hands[i].set(s * 0.2, 1.24, 0.5).applyMatrix4(car.matrixWorld);
          tmp.set(s * 0.5, 1.26, 1.5).applyMatrix4(car.matrixWorld);
          lampP.setXYZW(i, tmp.x, tmp.y, tmp.z, 1.15);
        }
        marks.length = 0;
        TEAM.forEach(([ahead, across], i) => {
          pose(t, ahead, across);
          M.compose(P, Q, S);
          deer.setMatrixAt(i, M);
          marks.push([
            tmp
              .set(across ? (across > 0 ? 0.2 : -0.2) : 0.12, 1.2, 0.5)
              .applyMatrix4(M)
              .clone(),
            across,
          ]);
          if (i === 4) {
            tmp.set(0, 0.92, 0.72).applyMatrix4(M);
            lampP.setXYZW(2, tmp.x, tmp.y, tmp.z, 1.3);
            marks.push([tmp.set(-0.12, 1.2, 0.5).applyMatrix4(M).clone(), -0.1]);
          }
        });
        deer.instanceMatrix.needsUpdate = lampP.needsUpdate = true;
        // 兩條韁繩：左手的接左邊的鹿，右手的接右邊的
        for (const [k, way] of [
          [0, -1],
          [1, 1],
        ]) {
          const stops = [hands[k], ...marks.filter(m => Math.sign(m[1] || 1) === way).map(m => m[0])];
          for (let i = 0; i < KNOTS; i++) {
            const u = (i / (KNOTS - 1)) * (stops.length - 1),
              j = min(stops.length - 2, Math.floor(u)),
              f = u - j;
            tmp.lerpVectors(stops[j], stops[j + 1], f);
            tmp.y -= sin(f * PI) * 0.16;
            side
              .copy(camera.position)
              .sub(tmp)
              .cross(P.copy(stops[j + 1]).sub(stops[j]))
              .normalize()
              .multiplyScalar(0.03);
            const o = (k * KNOTS + i) * 2;
            line.setXYZ(o, tmp.x + side.x, tmp.y + side.y, tmp.z + side.z);
            line.setXYZ(o + 1, tmp.x - side.x, tmp.y - side.y, tmp.z - side.z);
          }
        }
        line.needsUpdate = true;
        // 光跡
        owed += dt * 95;
        while (owed >= 1) {
          owed--;
          tmp
            .set((hash(head, 1) - 0.5) * 1.5, 0.2 + hash(head, 2) * 0.6, -1.5 - hash(head, 4) * 0.8)
            .applyMatrix4(car.matrixWorld);
          born.setXYZW(head, tmp.x, tmp.y, tmp.z, clock - hash(head, 6) * 0.05);
          head = (head + 1) % DUST;
        }
        born.needsUpdate = true;
      }
      // 禮物：放手 → 傘打開、左右晃著飄 → 落地，傘收起來
      const dropping = t >= 0 && t < 900;
      drops.visible = dropping && t > GIFTS[0].at;
      if (!drops.visible) {
        last = t;
        return 0;
      }
      let landed = 0;
      GIFTS.forEach((g, i) => {
        const k = (t - g.at) / FALL,
          o = boxes[i];
        o.visible = k > 0;
        if (k <= 0) {
          canopy.setMatrixAt(i, M.makeScale(0, 0, 0));
          return;
        }
        const from = flightAt(g.at),
          q = min(1, k),
          swing = (1 - q) * 0.9,
          sway = sin(k * 9 + i) * swing,
          x = mix(from.x, g.x, smooth(q ** 0.8)) + sway,
          z = mix(from.z, g.z, smooth(q ** 0.8)) + cos(k * 7 + i * 2) * swing * 0.6,
          y = mix(from.y - 1, 0.05, q ** 1.12);
        o.position.set(x, y, z);
        o.rotation.set(0, g.spin + (1 - q) * 2.4, sway * 0.22);
        const open = smooth(min(1, (t - g.at) / 0.5)) * (1 - smooth((k - 1) * 4)),
          size = g.size * 1.9 * open;
        E.set(0, g.spin, sway * 0.22);
        canopy.setMatrixAt(
          i,
          M.compose(
            P.set(x - sway * 0.35, y + g.size * 1.5 * 0.9 + 0.95 * open, z),
            Q.setFromEuler(E),
            side.set(size, size * (0.6 + 0.4 * open), size),
          ),
        );
        if (k >= 1 && (last - g.at) / FALL < 1) landed++;
      });
      canopy.instanceMatrix.needsUpdate = true;
      last = t;
      return landed;
    },
  };
}
