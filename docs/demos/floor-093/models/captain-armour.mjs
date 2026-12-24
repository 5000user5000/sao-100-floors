// 團長的鎧甲（精緻版）。造型照主視覺 floors/floor-093/assets/boss-key-visual.webp，不改設計，只把甲片做細：
//   肩甲是四層葉片狀的疊甲、胸甲有稜線與鉚釘、腰腹一片壓一片、裙甲收成尖角而且右側比較重、手腳一節一節。
// 翼、光環、劍與骨架仍是正式 Demo 的團長（models/captain.mjs），這裡換掉鎧甲與裙子（建模時要帶 noSkirt）；臉與頭髮在 captain-head.mjs。
// 零件與材質沿用空甲那一套（armour-kit.mjs、knight-parts.mjs），所以磨痕、積霜與邊光也一樣。
import * as THREE from 'three';
import {
  withDetail, C, SIDES, SOFT, T, RX, RY, SC, put, plate, prim, tube, shell, grid, Soup, material, V, trunkW, tassetW, skirtW,
  bend, blend, dim, lin, step, mix, smooth, reseed,
} from './armour-kit.mjs';
import { toned, leaf, cusp, onShell, ringPlate, arms, legs, drape, folds } from './knight-parts.mjs';
import { neck } from './head.mjs';
import { captainFace, captainHair, dropHair } from './captain-head.mjs';

const { sin, cos, PI, max, abs, pow } = Math;
const TONES = { steel: '#33363f', deep: '#1d1f25', edge: '#7f8591', bark: '#2b2430' },
  UNDER = lin('#17181d'),
  LEATHER = lin('#3a2f2c');
// 由上往下暗到亮：甲片的下緣常被劍刮到，磨得比較亮
const worn =
  (k = 1) =>
  (u, v) =>
    blend(dim(C.steel, k * mix(0.6, 1.08, smooth(v))), C.edge, step(0.88, 1, v) * 0.34);
// 主視覺的葉片：兩側有細小的缺口，像燒過的花瓣
const NICKED = t => (0.5 + 0.5 * smooth(t / 0.32)) * pow(max(0, 1 - pow(t, 2.4)), 0.82) * (1 - 0.055 * pow(abs(sin(t * 15)), 3));
const feather = (L, W, o = {}) =>
  leaf(L, W, { prof: NICKED, cup: 0.38, keel: 0.015, nu: 2, nv: 9, rim: 0.0032, lo: 0.5, hi: 1.05, ...o });

/* ---------- 肩甲：四層，像羽毛一樣錯開半片 ---------- */
// [幾片, 圈多大, 高, 長, 寬, 往外張, 兩側展開多寬, 跟著手臂的比例, 翹起]
const TIERS = [
  [6, 0.058, 1.338, 0.215, 0.108, 0.16, 3.15, 0.92, 0.32],
  [6, 0.05, 1.378, 0.2, 0.112, 0.4, 3.2, 0.8, 0.16],
  [5, 0.032, 1.418, 0.185, 0.118, 0.78, 3.05, 0.6, -0.1],
  [5, -0.004, 1.45, 0.165, 0.124, 1.2, 2.9, 0.3, -0.42],
];
function pauldrons(A) {
  for (const [side, s] of SIDES) {
    const x = s * 0.178,
      arm = side + 'Arm';
    A.add(put(prim(new THREE.SphereGeometry(0.057, 16, 10), dim(C.steel, 0.55)), T(x, 1.385, -0.005)), arm);
    TIERS.forEach(([n, r, y, L, W, tilt, span, w, curl], tier) => {
      for (let i = 0; i < n; i++) {
        const f = (s * PI) / 2 + ((i + (tier % 2 ? 0.22 : -0.02)) / (n - 1) - 0.5) * span,
          long = L * (1 - 0.1 * abs(i / (n - 1) - 0.5)) * (1 + 0.06 * sin(i * 5 + tier * 3));
        A.add(
          put(
            feather(long, W, { curl, sweep: 0.12 * sin(i * 3.1 + tier) }),
            T(x - s * 0.012 + sin(f) * r, y, -0.005 + cos(f) * r),
            RY(f),
            RX(-tilt),
          ),
          () => [
            [arm, w],
            ['Chest', 1 - w],
          ],
        );
      }
    });
  }
}

/* ---------- 胸甲、腰腹、領子 ---------- */
const CHEST = [
  [1.075, 0.106, 0.08, 0],
  [1.1, 0.109, 0.085, 0.002],
  [1.15, 0.122, 0.1, 0.008],
  [1.205, 0.141, 0.118, 0.016],
  [1.255, 0.151, 0.123, 0.016],
  [1.3, 0.152, 0.112, 0.008],
  [1.34, 0.145, 0.096, 0],
  [1.378, 0.119, 0.08, -0.006],
  [1.41, 0.079, 0.066, -0.006],
];
function torso(A) {
  const sh = shell(CHEST, { n: 2.2, ridge: 0.013, keel: 0.42 }),
    hi = a => 1.408 - 0.03 * pow(max(0, cos(a)), 3) - 0.062 * pow(abs(sin(a)), 8),
    lo = a => 1.09 - 0.03 * cusp(a, 0, 0.8);
  onShell(A, sh, 'Chest', { top: hi, low: lo, off: 0, nu: 48, nv: 18, tint: worn(1.02), rim: 0.0052 });
  // 胸口第二片：從腋下包到中央，下緣收成尖角，正中一道稜
  onShell(A, sh, 'Chest', {
    a0: -1.32, a1: 1.32,
    top: a => 1.215 + 0.075 * pow(abs(a) / 1.32, 1.6) - 0.02 * cusp(a, 0, 0.4),
    low: a => 1.1 - 0.05 * cusp(a, 0, 0.7),
    off: 0.0055, nu: 30, nv: 7, tint: worn(0.9), rim: 0.0042,
  });
  // 領口一圈刻紋
  onShell(A, sh, 'Chest', {
    a0: -1.05, a1: 1.05,
    top: a => hi(a) - 0.012,
    low: a => hi(a) - 0.04,
    off: 0.003, nu: 40, nv: 2, cell: 'border', rep: 4, tint: worn(0.8), rim: 0.0026,
  });
  const line = (p, r = 0.0034) =>
    A.add(
      tube(
        p.map(q => V(...q)),
        r,
        r,
        { seg: p.length * 3, sides: 5, tint: C.edge },
      ),
      'Chest',
    );
  line(
    Array.from({ length: 9 }, (_, i) => sh(0, mix(1.2, 1.366, i / 8), 0.003)),
    0.0024,
  );
  for (let i = 0; i < 14; i++) {
    const a = ((i - 6.5) / 6.5) * 1.24,
      p = sh(a, 1.118 - 0.042 * cusp(a, 0, 0.7) + 0.006 * abs(a), 0.01);
    A.add(prim(new THREE.SphereGeometry(0.0052, 6, 4).translate(...p), C.edge), 'Chest');
  }
  // 腹部四片，上片壓下片
  const belly = shell(
    [
      [0.94, 0.134, 0.104, 0],
      [0.985, 0.127, 0.098, 0],
      [1.03, 0.119, 0.092, 0],
      [1.075, 0.115, 0.09, 0],
      [1.12, 0.12, 0.096, 0.004],
    ],
    { n: 2.2 },
  );
  for (let i = 0; i < 4; i++)
    onShell(A, belly, trunkW, {
      top: 1.112 - i * 0.037,
      low: a => 1.06 - i * 0.037 - 0.014 * cusp(a, 0, 0.55),
      off: t => 0.0015 + 0.0028 * i + 0.006 * t,
      nu: 40, nv: 2, on: 'l', tint: worn(1.05 - 0.04 * i), rim: 0.0038,
    });
  // 領子：外翻的五片加一圈直領
  A.add(
    plate(
      26,
      3,
      (u, t) => {
        const a = (u - 0.5) * PI * 2,
          r = mix(0.054, 0.074, t);
        return [sin(a) * r, mix(1.44 - 0.012 * cos(a), 1.396, t), cos(a) * r * 0.92 - 0.004];
      },
      { wrap: true, tint: worn(0.95), rim: 0.0036 },
    ),
    'Chest',
  );
  // 萼片只到下顎以下，不遮臉
  for (let i = 0; i < 7; i++) {
    const f = (i - 3) * 0.72;
    A.add(
      put(
        feather(0.06, 0.068, { curl: 0.7, keel: 0.008, nv: 6 }),
        T(sin(f) * 0.062, 1.404, cos(f) * 0.056 - 0.004),
        RY(f),
        RX(PI + 0.72),
      ),
      'Chest',
    );
  }
}

/* ---------- 腰帶與裙甲：右側三層、左側兩層，掛劍鞘的地方留空 ---------- */
function skirts(A) {
  const hip = shell(
    [
      [0.9, 0.16, 0.13, 0],
      [0.95, 0.143, 0.114, 0],
      [1, 0.131, 0.103, 0],
      [1.03, 0.127, 0.1, 0],
    ],
    { n: 2.2 },
  );
  onShell(A, hip, 'Hips', { top: 1.003, low: 0.976, off: 0.012, nu: 40, nv: 1, tint: LEATHER, k: [0.15, 0, 0], rim: 0.0026 });
  const b = hip(0.3, 0.99, 0.02);
  A.add(
    put(
      [prim(new THREE.TorusGeometry(0.016, 0.0042, 5, 4), C.edge), prim(new THREE.BoxGeometry(0.03, 0.004, 0.004), C.edge)],
      T(...b),
      RY(0.3),
    ),
    'Hips',
  );
  // 掛劍鞘的皮帶
  for (const s of [-1, 1])
    A.add(
      tube(
        Array.from({ length: 7 }, (_, i) => V(...hip(s * mix(0.25, 1.75, i / 6), mix(0.988, 0.945, i / 6), 0.02))),
        0.0065,
        0.0065,
        { seg: 12, sides: 4, tint: LEATHER, k: [0.1, 0, 0] },
      ),
      'Hips',
    );
  // [方向, 高, 長, 寬, 往外張]。負的是她的右側，主視覺這一側有三層大片
  const list = [];
  for (let i = 0; i < 11; i++) {
    const f = (i / 11) * PI * 2 + 0.28;
    list.push([f, 0.985, 0.11, 0.096, 0.4]);
  }
  for (const f of [-0.62, -1.12, -1.66, -2.2, 0.74, 1.3, 1.9, 2.5, PI]) list.push([f, 0.945, 0.165, 0.128, 0.46]);
  for (const f of [-0.88, -1.42, -1.98, 1.02, 1.62]) list.push([f, 0.885, f < 0 ? 0.205 : 0.15, 0.138, 0.42]);
  for (const [f, y, L, W, tilt] of list) {
    const p = hip(f, max(0.9, y), 0.03 + (0.985 - y) * 0.42);
    A.add(put(feather(L, W, { prof: 'flame', curl: -0.1, cup: 0.3, keel: 0.012 }), T(p[0], y, p[2]), RY(f), RX(-tilt)), tassetW);
  }
}

/* ---------- 裙子：外層墨紫、內裡褪色的粉，下緣破成一絲一絲。正面開衩，左側與背面比較長 ---------- */
const VIOLET = lin('#2a2433'),
  ROSE = lin('#68494f');
// [朝哪個方向, 一半多寬, 多長, 皺褶幾道, 下襬往外張多少, 離身體多遠]
const PANELS = [
  [PI, 0.8, 0.74, 5, 0.25, 0],
  [2.3, 0.62, 0.7, 4, 0.24, 0.006],
  [-2.3, 0.62, 0.72, 4, 0.24, 0.006],
  [1.45, 0.56, 0.68, 4, 0.23, 0.011],
  [-1.45, 0.56, 0.62, 4, 0.22, 0.011],
  [0.74, 0.46, 0.56, 3, 0.2, 0.016],
  [-0.74, 0.46, 0.5, 3, 0.2, 0.016],
  [0.05, 0.3, 0.34, 2, 0.15, 0.006],
];
function cloth(A) {
  PANELS.forEach(([dir, half, len, pleats, flare, off], k) => {
    const crease = u => folds(u, pleats, k * 1.7),
      hem = u => 0.05 * sin(u * 6.3 + k * 2.1) + 0.035 * sin(u * 15 + k);
    drape(
      A,
      (u, t) => {
        const a = dir + (u * 2 - 1) * (half - 0.08 * pow(t, 1.4)),
          r = 0.136 + off + flare * pow(t, 0.92) + (crease(u) - 0.5) * 0.075 * pow(t, 1.1);
        return [sin(a) * r * 1.05, 0.965 - t * (len + hem(u) * t), cos(a) * r * 0.95];
      },
      skirtW,
      { nu: 26, nv: 14, tone: VIOLET, lining: ROSE, tear: 0.74, rag: 0.78, soft: 0.14, fold: crease, deep: 0.5 },
    );
  });
}

/* ---------- 手腳 ---------- */
function limbs(A) {
  // 內襯：深色的布，關節露出來的地方看到的是這一層
  const sleeve = (x, z, y0, y1, r0, r1, w) =>
    A.add(
      put(
        grid(
          12,
          14,
          (u, v) => {
            const a = u * PI * 2,
              r = mix(r1, r0, v);
            return [sin(a) * r, mix(y1, y0, v), cos(a) * r];
          },
          { wrap: true, tint: UNDER, k: SOFT, out: [0, null, 0] },
        ),
        T(x, 0, z),
      ),
      w,
    );
  for (const [side, s] of SIDES) {
    const x = s * 0.178,
      q = s * 0.09,
      z = -0.005,
      out = (s * PI) / 2,
      arm = side + 'Arm',
      fore = side + 'ForeArm',
      up = side + 'UpLeg',
      leg = side + 'Leg',
      foot = side + 'Foot';
    sleeve(x, z, 0.885, 1.39, 0.031, 0.043, bend(arm, fore, 1.08, 1.16));
    sleeve(q, 0, 0.08, 0.92, 0.04, 0.078, (X, y) =>
      y > 0.3 ? bend(up, leg, 0.43, 0.52)(X, y) : bend(leg, foot, 0.07, 0.13)(X, y),
    );
    // 上臂三片、前臂三片，外側的下緣收尖
    for (const [y, r] of [
      [1.302, 0.0535],
      [1.262, 0.0515],
      [1.222, 0.0498],
    ])
      ringPlate(
        A,
        x,
        z,
        [
          [y - 0.044, r + 0.004],
          [y - 0.02, r],
          [y + 0.008, r - 0.003],
        ],
        arm,
        { dn: a => -0.016 * cusp(a, out, 1), nv: 2, on: 'l', rim: 0.0034, tint: worn(1) },
      );
    for (const [y, r] of [
      [1.02, 0.049],
      [0.985, 0.0455],
      [0.952, 0.0425],
    ])
      ringPlate(
        A,
        x,
        z,
        [
          [y - 0.034, r + 0.0035],
          [y - 0.014, r],
          [y + 0.01, r - 0.003],
        ],
        fore,
        { dn: a => -0.012 * cusp(a, out, 1), nv: 2, on: 'l', rim: 0.0032, tint: worn(1.04) },
      );
    // 小腿上緣三片，主視覺膝下那一段
    for (const [y, r] of [
      [0.405, 0.064],
      [0.37, 0.0625],
      [0.335, 0.0595],
    ])
      ringPlate(
        A,
        q,
        -0.004,
        [
          [y - 0.036, r + 0.004, r + 0.012],
          [y - 0.014, r, r + 0.007],
          [y + 0.01, r - 0.003, r + 0.004],
        ],
        leg,
        { dn: a => -0.016 * cusp(a, 0, 0.9), nv: 2, on: 'l', rim: 0.0034, tint: worn(1) },
      );
  }
  arms(A, { fin: 0.42, claw: 0.6, glow: 0, cell: null });
  legs(A, { star: 0.85, toe: 0.55, glow: 0, cell: null });
}

/* ---------- 背甲：翼的接口，以及主根從甲縫穿出來的裂口 ---------- */
function back(A) {
  for (const s of [-1, 1]) {
    A.add(
      put(prim(new THREE.SphereGeometry(0.043, 14, 10), blend(C.steel, C.edge, 0.15)), T(s * 0.07, 1.325, -0.1), SC(1, 1.3, 0.6)),
      'Chest',
    );
    A.add(put(feather(0.13, 0.075, { curl: -0.2 }), T(s * 0.072, 1.36, -0.128), RY(PI - s * 0.35), RX(-0.12)), 'Chest');
  }
  for (const y of [1.285, 1.2, 1.115])
    for (const s of [-1, 1])
      for (const k of [0, 1])
        // 裂口邊緣被樹根頂得往外翻
        A.add(
          put(
            feather(0.05, 0.036, { curl: 0.9, keel: 0.004, nv: 5, rim: 0.0026 }),
            T(s * 0.014, y + (k ? -0.016 : 0.016), -0.112 + (1.285 - y) * 0.06),
            RY(PI),
            RX(-0.7),
            new THREE.Matrix4().makeRotationZ(s * (k ? 1.9 : 1.15)),
          ),
          'Chest',
        );
}

// 背後的主根：原本是光滑的管子，補上樹皮的稜、裂紋與朝上那一面的霜。形狀與發光的紋路不變
function bark(cap) {
  const m = cap.roots?.mesh.material;
  if (!m) return;
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    s.fragmentShader = s.fragmentShader
      .replace(
        'uniform float uPulse;',
        `uniform float uPulse;
      float bh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float bn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(bh(i), bh(i + vec2(1., 0.)), f.x), mix(bh(i + vec2(0., 1.)), bh(i + 1.), f.x), f.y); }
      float barkOf(vec2 u){ float w = u.x * 9. + sin(u.y * 1.3) * .8, a = bn(vec2(w, u.y * 1.6)), b = bn(vec2(w * 2.7, u.y * 5.)); return smoothstep(.2, .75, a) * .7 + b * .3; }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
      float bark = barkOf(vBark); { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(bark) * r1 + dFdy(bark) * r2) * .022); }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `diffuseColor.rgb *= mix(.35, 1.35, bark); float up = inverseTransformDirection(normal, viewMatrix).y; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .5, .58), smoothstep(.45, .95, up) * smoothstep(.35, .8, bark) * .5);
      #include <emissivemap_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'captain-bark';
  m.needsUpdate = true;
}

// 換上精緻版。回傳要每格更新的材質參數；cap 是 buildCaptain() 做出來的團長
export function refineCaptain(cap, env, { low = false } = {}) {
  const old = cap.meshes[0],
    U = {
      uT: { value: 0 }, uLife: { value: 0 }, uFrost: { value: 0.16 }, uLift: { value: 0.1 }, uRim: { value: 0.42 },
      uFlat: { value: 0 }, uHue: { value: 0.3 }, uCool: { value: 0.7 },
    },
    mat = material(env, U),
    index = Object.fromEntries(old.skeleton.bones.map((b, i) => [b.name, i]));
  reseed(1893);
  const A = new Soup(),
    H = new Soup();
  withDetail(low ? 0.58 : 1, () =>
    toned(TONES, () => {
      torso(A);
      cloth(A);
      skirts(A);
      pauldrons(A);
      limbs(A);
      back(A);
      neck(H);
      captainHair(H);
    }),
  );
  const mesh = new THREE.SkinnedMesh(A.merge(index), mat);
  mesh.name = 'captain.armour';
  mesh.bind(old.skeleton, old.bindMatrix);
  mesh.frustumCulled = false;
  old.parent.add(mesh);
  old.visible = false;
  cap.meshes[0] = mesh;
  cap.armorMat = mat;
  // 頭髮自己一個網格：比布亮、比金屬暗，所以材質分開
  const strands = new THREE.SkinnedMesh(
    H.merge(index),
    new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.5, metalness: 0, envMap: env, envMapIntensity: 0.55, emissive: '#e3bcc0',
      emissiveIntensity: 0.035, side: THREE.DoubleSide,
    }),
  );
  strands.name = 'captain.hair';
  strands.bind(old.skeleton, old.bindMatrix);
  strands.frustumCulled = false;
  old.parent.add(strands);
  dropHair(cap.meshes[1]);
  bark(cap);
  const face = captainFace(cap, env, low);
  cap.face = face;
  const update = cap.update;
  cap.update = (dt, o) => {
    U.uT.value += dt;
    update(dt, o);
  };
  const dispose = cap.dispose;
  cap.dispose = () => {
    face.dispose();
    for (const o of [mesh, strands]) {
      o.geometry.dispose();
      o.material.dispose();
    }
    dispose?.call(cap);
  };
  return { mesh, U, triangles: mesh.geometry.index.count / 3 };
}
