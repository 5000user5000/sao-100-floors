// 眠櫻庭的大門。層主 2026-12-24：以前那道 8 公尺的鐵門沒有王房的感覺；選定「第 1 張的整體＋第 6 張的雙劍＋藍白的櫻花」
//   門：一對收攏的羽翼，14 公尺高，下面深紫、上面透亮的粉。開著一道縫，裡面的光落在路上；走近時往裡慢慢打開
//   兩把劍：19 公尺高，插在門的兩側，被樹根纏住。左邊是透明的，裡面亮著（未央）；右邊是黑鋼，沒有光（負曉）
//   花：越靠近庭門越冷，花上結著霜，遠看是藍白色。門的上方浮著一圈
//   空著的兩個旗扣留在門上方，結局掛席格的舊旗
// 沒有魔法：門與劍的光是細根線與晶體裡存的極光；花圈由細根線吊著，線太細看不見。
// 櫻並木道的路底（avenue/avenue.mjs）與眠櫻庭的南緣（boss/court-scene.mjs，inside）用同一道門。座標以庭門為原點：+z 是玩家看它的那一邊。
import * as THREE from 'three';
import { sin, cos, PI, min, max, hypot, mix, smooth, clamp } from '../core/math.mjs';
import { V, at, merge, limb, flower, bloomMaterial, shadeBlooms } from '../core/build.mjs';

const R = 7, // 門洞的半徑
  MID = 6.9, // 門洞的圓心高度
  TOP = 13.5, // 羽翼從這裡往下、往外展開
  SWORD = { x: 10.5, z: 0.2 };
export const FROST = {
  top: [240, 248, 255], low: [122, 158, 216], glow: '#a8c6f4',
  shade: [
    [0.4, 0.52, 0.8],
    [1.02, 1.1, 1.22],
  ],
};

const NOISE = `float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }`;
// 發光的東西隔著霧也看得到一點：霧只算一部分
const FOG = `uniform vec3 fogColor; uniform float fogDensity; varying float vFar; vec3 veiled(vec3 c, float k){ return mix(c, fogColor, k * (1. - exp(-fogDensity * fogDensity * vFar * vFar))); }`;
const END = `
    #include <tonemapping_fragment>
    #include <colorspace_fragment>`;

/* ---------- 一片羽毛：根在原點、尖端朝下 1 公尺，中間一道稜 ---------- */
function feather() {
  const rows = [
      [0, 0.2],
      [0.16, 0.38],
      [0.4, 0.5],
      [0.7, 0.36],
      [0.9, 0.14],
      [1, 0],
    ],
    P = [],
    U = [],
    I = [];
  for (const [t, w] of rows)
    for (const s of [-1, 0, 1]) {
      P.push(s * w, -t, (s ? 0 : 0.11) * sin(PI * min(1, t * 1.1 + 0.1)) + 0.1 * t);
      U.push(s, t);
    }
  for (let i = 0; i < rows.length - 1; i++)
    for (const k of [0, 1]) {
      const a = i * 3 + k;
      I.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  return g;
}
const WING_V = `attribute float aS; varying vec2 vU; varying vec3 vP; varying float vS, vFar, vH;
  void main(){ vU = uv; vS = aS; vec4 l = instanceMatrix * vec4(position, 1.), w = modelMatrix * l; vP = w.xyz; vH = l.y; vec4 c = viewMatrix * w; vFar = -c.z; gl_Position = projectionMatrix * c; }`;
// 每一片像薄玻璃：中間一道稜，兩面明暗不同，邊緣透光，裡面有霜裂。越上面越亮、越粉
const WING_F = `uniform float uT, uDim, uOpen, uDawn; varying vec2 vU; varying vec3 vP; varying float vS, vH; ${NOISE} ${FOG}
  void main(){ float h = clamp(vH / 13.2, 0., 1.), side = abs(vU.x), seam = exp(-abs(vP.x) * .34);
    vec3 low = vec3(.050, .036, .150), mid = vec3(.230, .092, .350), high = vec3(.800, .330, .640), c = mix(low, mid, smoothstep(.0, .50, h)); c = mix(c, high, smoothstep(.40, .98, h + (vS - .5) * .14));
    float face = vU.x > 0. ? 1.22 : .66, ice = n2(vec2(vU.x * 1.7 + vS * 31., vU.y * 4. + vS * 17.)), crack = smoothstep(.05, .0, abs(ice - .5)) * smoothstep(.35, .9, vS), breath = .93 + .07 * sin(uT * .8 + vS * 6.);
    c *= face * (.66 + .5 * ice) * (.74 + .46 * vS) * mix(.22, 1., smoothstep(.02, .42, vU.y));      // 根部壓在上一片底下，暗下去，一片一片才分得開
    c += mix(vec3(.16, .13, .42), vec3(.86, .50, .80), h) * (smoothstep(.80, 1., side) * .55 + smoothstep(.09, .0, side) * .26 + crack * .30) * smoothstep(.08, .4, vU.y);
    c += vec3(.90, .46, .78) * seam * (.09 + .07 * uOpen) * (.4 + .6 * vU.y); c *= breath * mix(.6, 1., uDim) * (1. - .72 * uDawn);
    gl_FragColor = vec4(veiled(c, .62), 1.);${END} }`;

/* ---------- 透明的那把劍：裡面一格一格的晶體，光從裡面透出來 ---------- */
const CRYSTAL_V = `varying vec3 vP, vN, vW; varying float vFar; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 c = viewMatrix * w; vFar = -c.z; gl_Position = projectionMatrix * c; }`;
const CRYSTAL_F = `uniform float uT, uDim, uDawn; varying vec3 vP, vN, vW; ${NOISE} ${FOG}
  float cell(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = vec2(h2(i + g), h2(i + g + 41.)); float d = length(g + o - f); if (d < a) { b = a; a = d; } else b = min(b, d); } return b - a; }
  void main(){ vec3 v = normalize(cameraPosition - vW); float rim = pow(1. - abs(dot(vN, v)), 2.2), e = cell(vP.xy * vec2(1.5, .85) + vec2(vP.z, 0.)), vein = smoothstep(.045, .0, e), slow = n2(vec2(vP.y * .4 - uT * .25, vP.x + 3.));
    vec3 c = mix(vec3(.012, .085, .420), vec3(.095, .400, 1.05), .2 + .8 * slow) * (.8 + .5 * vN.x) * (.8 + .5 * smoothstep(13., 2., vP.y)) + vec3(.40, .74, 1.15) * (vein * .26 + rim * .85); gl_FragColor = vec4(veiled(c * (.85 + .15 * sin(uT * .7)) * mix(.65, 1., uDim) * (1. - .85 * uDawn), .5), 1.);${END} }`;

/* ---------- 只有光、沒有形狀的幾片：門縫裡的光、冰面上的倒影、劍與花圈的光暈 ---------- */
const GLOW_V = `varying vec2 vU; varying vec3 vW; varying float vFar; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 c = viewMatrix * w; vFar = -c.z; gl_Position = projectionMatrix * c; }`;
const GLOW_F = `uniform int uK; uniform float uT, uDim, uOpen, uDawn, uZ; varying vec2 vU; varying vec3 vW; ${NOISE} ${FOG}
  void main(){ vec2 p = vU * 2. - 1.; vec3 c = vec3(0.); float far = exp(-fogDensity * fogDensity * vFar * vFar * .35);
    if (uK == 0) { float x = abs(vW.x), y = vU.y; c = mix(vec3(.62, .22, .60), vec3(1., .74, .88), smoothstep(2.6, .0, x)) * (.10 + .74 * exp(-x * .55)) * (.45 + .55 * smoothstep(1., .0, y)) * (.86 + .28 * n2(vec2(x * 1.3, vW.y * .35 - uT * .12))) * mix(1., .16, uDawn); }      // 門縫裡
    else if (uK == 1) { float d = vW.z - uZ, x = vW.x, r = n2(vec2(x * 4.2, d * .32 + uT * .08)) * .6 + n2(vec2(x * 11., d * .7 - uT * .05)) * .4, s = smoothstep(.25, .8, r), wide = .28 + d * .012 + uOpen * .5;      // 冰面上：中間是門縫的光，兩旁是羽翼，左邊一道是劍
      c = vec3(1., .72, .90) * exp(-pow(x / wide, 2.)) * (.30 + .5 * s) * exp(-d * .05) + mix(vec3(.62, .28, .80), vec3(.95, .42, .74), s) * exp(-pow(x / 2.7, 2.)) * s * exp(-d * .06) * .34 + vec3(.16, .48, 1.) * exp(-pow((x + 2.75) / .62, 2.)) * s * exp(-d * .055) * .6;
      c *= smoothstep(.4, 2.5, d) * smoothstep(44., 26., d) * (1. - .85 * uDawn); }
    else if (uK == 2) { c = vec3(.07, .28, .95) * exp(-p.x * p.x * 4.) * smoothstep(1., .1, abs(p.y)) * .42 * (1. - uDawn); }      // 劍的光暈
    else if (uK == 4) { float x = abs(vW.x), w = .13 + uOpen * .9, y = vU.y; c = (vec3(1., .80, .92) * exp(-pow(x / w, 2.)) * mix(.80, .16, uOpen) + vec3(.95, .44, .78) * exp(-x * 1.5) * .20) * smoothstep(0., .03, y) * smoothstep(1., .90, y) * (1. - uDawn); }      // 縫的前面也亮一道，遠遠就看得到
    else { float r = length(p); c = vec3(.30, .46, .95) * exp(-pow((r - .60) / .2, 2.)) * .34 * (1. - uDawn); }      // 花圈的光暈
    gl_FragColor = vec4(c * far * mix(.6, 1., uDim), 1.); }`;
// 門檻上爬出來的冷霧
const MIST_V = `attribute vec4 aR; uniform float uT; varying vec2 vP; varying float vA, vS, vFar; void main(){ vP = position.xy * 2.; vS = aR.w; float k = fract(aR.y + uT * .035 * (.6 + aR.w)); vec4 c = modelViewMatrix * vec4((aR.x - .5) * 21., .5 + aR.z * .9 + k * .7, 1. + k * 7., 1.); vFar = -c.z; vA = smoothstep(0., .2, k) * smoothstep(1., .5, k) * smoothstep(2., 9., vFar); c.xy += position.xy * vec2(7.5, 2.9) * (.7 + .6 * aR.w); gl_Position = projectionMatrix * c; }`;
const MIST_F = `uniform float uT, uDim, uDawn; varying vec2 vP; varying float vA, vS; ${NOISE} ${FOG} void main(){ float z = n2(vP * vec2(2.1, 1.3) + vS * 23. + uT * .09), a = smoothstep(1., .1, length(vP) + (z - .5) * .8); gl_FragColor = vec4(mix(vec3(.17, .17, .34), vec3(.44, .24, .46), exp(-abs(vS - .5) * 3.)) * a * a * vA * .62 * (1. - .85 * uDawn) * exp(-fogDensity * fogDensity * vFar * vFar * .4) * mix(.6, 1., uDim), 1.); }`;

// 直直插著的劍：劍尖在土裡，握把朝上。六角的劍身、平的護手
function blade() {
  const y0 = 0,
    y1 = 14.2,
    P = [],
    I = [];
  for (const [y, w, d] of [
    [y0, 1.02, 0.34],
    [y1, 1.24, 0.44],
  ])
    for (const [x, z] of [
      [-1, 0],
      [-0.55, 1],
      [0.55, 1],
      [1, 0],
      [0.55, -1],
      [-0.55, -1],
    ])
      P.push(V(x * w, y, z * d));
  const out = [],
    tri = (a, b, c) => out.push(P[a], P[b], P[c]);
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    tri(i, j, i + 6);
    tri(j, j + 6, i + 6);
  }
  void I;
  const g = new THREE.BufferGeometry().setFromPoints(out);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(out.length * 2), 2));
  g.computeVertexNormals();
  return g;
}
const hilt = () => [
  { g: new THREE.BoxGeometry(5.4, 0.62, 0.95).translate(0, 14.5, 0) },
  { g: new THREE.ConeGeometry(0.44, 1.1, 4).rotateZ(-PI / 2).translate(3.2, 14.5, 0) },
  { g: new THREE.ConeGeometry(0.44, 1.1, 4).rotateZ(PI / 2).translate(-3.2, 14.5, 0) },
  { g: new THREE.BoxGeometry(1.7, 1.1, 1.05).translate(0, 14.45, 0) },
  ...Array.from({ length: 6 }, (_, i) => ({
    g: new THREE.CylinderGeometry(0.31, 0.36, 0.46, 8).translate(0, 15.2 + i * 0.47, 0),
  })),
  { g: new THREE.OctahedronGeometry(0.72).scale(1, 1.25, 1).translate(0, 18.6, 0) },
];

// inside：從庭院裡面看的那一側。只有門、門框、兩把劍與花圈；樹根、樹冠、倒影與冷霧庭院自己有，或看不到
export function buildGate({ z0, env, rnd, uT, uDim, bark, black, card, low = false, inside = false }) {
  const root = new THREE.Group(),
    // 亮著的劍永遠在西邊
    west = inside ? 1 : -1;
  root.position.z = z0;
  root.rotation.y = inside ? PI : 0;
  root.name = 'court-gate';
  const rr = (a, b) => a + rnd() * (b - a),
    u = value => ({ value }),
    uOpen = u(0),
    uDawn = u(0),
    put = (g, m, name, to = root) => {
      const o = new THREE.Mesh(g, m);
      o.name = name;
      to.add(o);
      return o;
    },
    shade = (vertexShader, fragmentShader, uniforms = {}, o = {}) =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        fog: true,
        uniforms: {
          uT, uDim, uOpen, uDawn, fogColor: u(new THREE.Color()), fogDensity: u(0), fogNear: u(1), fogFar: u(9), ...uniforms,
        },
        ...o,
      }),
    light = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending };

  /* ---------- 羽翼 ---------- */
  const plume = feather(),
    wing = shade(WING_V, WING_F, {}, { side: THREE.DoubleSide }),
    doors = [];
  for (const s of [-1, 1]) {
    const door = new THREE.Group(),
      list = [];
    door.position.set(s * R, 0, 0);
    root.add(door);
    doors.push(door);
    // 一排一排：離頂端越遠的一排越長、壓在越底下。從門縫的頂端往下、往外張開
    for (let k = 0, d = 0.1; d < 12.4; k++, d += 1.22) {
      const most = Math.acos(min(1, d / (2 * R))) + 0.04,
        n = max(2, Math.round((d * most) / 1.0));
      for (let i = 0; i <= n; i++) {
        const a = min(most, most * ((i + (k % 2 ? 0.5 : 0)) / n)),
          tall = mix(2.7, 4.3, d / 12.4) * rr(0.94, 1.07),
          wide = tall * mix(0.46, 0.36, d / 12.4),
          tilt = a * mix(1.02, 0.78, d / 12.4) + rr(-0.04, 0.04),
          x = 0.34 + wide * 0.5 * (1 - 0.6 * sin(a)) + sin(a) * d * 0.96,
          y = TOP - cos(a) * d,
          tx = x + sin(tilt) * tall,
          ty = y - cos(tilt) * tall;
        // 根部要在門洞裡，尖端最多壓到門框底下
        if (hypot(x, y - MID) > R + 0.15 || hypot(tx, ty - MID) > R + 1.1) continue;
        list.push([at(s * (x - R), y, 0.44 - d * 0.03 + rr(0, 0.03), -0.07, 0, s * tilt, V(wide, tall, tall * 0.42)), rnd()]);
      }
    }
    const g = plume.clone(),
      o = new THREE.InstancedMesh(g, wing, list.length);
    list.forEach(([m], i) => o.setMatrixAt(i, m));
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(list.map(q => q[1])), 1));
    o.name = 'gate-wing';
    door.add(o);
    // 門板：羽毛後面不能看穿
    const half = new THREE.Shape();
    half.moveTo(s * -(R - 0.3), MID - R + 0.1);
    half.lineTo(s * -(R - 0.3), MID + R - 0.05);
    half.absarc(s * -R, MID, R, s > 0 ? PI / 2 : PI / 2, s > 0 ? -PI / 2 : PI * 1.5, s > 0);
    const back = put(
      new THREE.ShapeGeometry(half, 20),
      new THREE.MeshBasicMaterial({ color: '#2a1540', side: THREE.DoubleSide }),
      'gate-panel',
      door,
    );
    back.position.z = 0.05;
  }

  /* ---------- 門框、門檻、旗扣、右邊那把劍 ---------- */
  const solid = [],
    box = (w, h, d, x, y, z, rz = 0) => solid.push({ g: new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z) });
  solid.push({ g: new THREE.TorusGeometry(R + 0.36, 0.46, 7, 60).scale(1, 1, 1.9).translate(0, MID, 0.7) });
  solid.push({ g: new THREE.TorusGeometry(R + 1.05, 0.22, 5, 60).scale(1, 1, 2).translate(0, MID, 0.1) });
  for (let i = 0; i < 3; i++) box(17 - i * 1.3, 0.2, 1.1, 0, 0.1 + i * 0.18, 3.1 - i * 0.95);
  for (const s of [-1, 1]) {
    box(1.05, 5.4, 1.2, s * 6.7, 13.2, -0.2);
    box(1.5, 0.6, 1.6, s * 6.7, 16, -0.2);
    // 旗扣：空著的
    box(3.2, 0.32, 0.36, s * 5, 15.2, 0.1);
    box(0.24, 2, 0.3, s * 5.6, 14.5, 0.1, s * 0.85);
    box(0.26, 0.7, 0.26, s * 3.6, 14.8, 0.1);
  }
  const right = [{ g: blade() }, ...hilt()];
  for (const { g } of right) solid.push({ g: g.index ? g : g, m: at(-west * SWORD.x, 0, SWORD.z, 0, west * 0.16, west * 0.012) });
  put(merge(solid), black, 'gate-frame');

  /* ---------- 左邊那把亮著的劍 ---------- */
  const left = put(merge([{ g: blade() }, ...hilt()]), shade(CRYSTAL_V, CRYSTAL_F), 'gate-sword');
  left.position.set(west * SWORD.x, 0, SWORD.z);
  left.rotation.set(0, -west * 0.16, -west * 0.012);

  /* ---------- 樹根：纏住劍的下半截，往兩旁疊成牆 ---------- */
  const roots = [];
  for (const s of inside ? [] : [-1, 1]) {
    // 繞著劍往上爬
    for (let i = 0; i < 4; i++) {
      const a0 = i * 1.6,
        top = 4 + i * 1.15,
        turn = 2.6 + i * 0.5,
        pts = [];
      for (let k = 0; k <= 7; k++) {
        const t = k / 7,
          a = a0 + turn * t,
          r = mix(3.1, 1.02, smooth(t * 1.5));
        pts.push(V(s * SWORD.x + cos(a) * r * 1.15, -0.5 + top * t ** 0.85, SWORD.z + sin(a) * r * 0.9 + 0.2));
      }
      roots.push({ g: limb(pts, 0.62 - i * 0.05, 0.2, low ? 14 : 20, low ? 6 : 8, i + s) });
    }
    // 牆：從劍的旁邊往外、往下流，順著同一個方向，一條壓一條。前排粗、後排高
    for (let i = 0; i < (low ? 18 : 28); i++) {
      const row = i % 3,
        x0 = 8.6 + rr(0, 4.2) + (i % 5) * 1.1,
        h = [5.4, 7.6, 10][row] * rr(0.78, 1.1),
        z = [1.4, -0.6, -2.4][row] + rr(-0.5, 0.5),
        w = [1.15, 0.95, 0.8][row] * rr(0.7, 1.15),
        far = rr(19, 27),
        wave = rr(0, 6),
        pts = [V(s * (x0 - rr(0.6, 2.2)), rr(-0.8, h * 0.3), z + 0.8)];
      for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        pts.push(
          V(
            s * (x0 + t * far),
            h * (1 - t) ** 1.35 + sin(t * 7 + wave) * 0.55 * (1 - t) - 0.7 * t,
            z + sin(t * 5 + wave * 1.7) * 0.9 - t * 1.5,
          ),
        );
      }
      roots.push({ g: limb(pts, w, w * 0.3, low ? 16 : 24, low ? 6 : 8, i * 1.7 + s) });
    }
    // 沿著門框爬上去的三條，粗細與高度都不同
    for (const [a, w, out, foot] of [
      [1.02, 0.62, 0.5, 9.6],
      [0.62, 0.44, 1.3, 11.4],
      [0.24, 0.7, 0.9, 10.3],
    ]) {
      const r = R + 1.1;
      roots.push({
        g: limb(
          [
            V(s * cos(a) * r, MID + sin(a) * r, 0.5),
            V(s * (r + out * 0.55), MID + sin(a) * 2.6, 1.2 + out * 0.3),
            V(s * (r + out), MID - 2.2, 1 + out * 0.5),
            V(s * (r + out * 0.6 + 0.7), 1.6, 1.7),
            V(s * foot, -0.6, 2.9),
          ],
          w * 0.55,
          w,
          20,
          7,
          a * 9 + s,
        ),
      });
    }
  }
  const wood = new THREE.MeshStandardMaterial({
    color: '#aab0dc',
    map: bark ?? null,
    roughness: 0.94, envMap: env, envMapIntensity: 0.25,
  });
  wood.onBeforeCompile = q => {
    Object.assign(q.uniforms, { uT, uOpen, uDawn, uZ: u(z0) });
    q.vertexShader = q.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
    // 上緣積霜；靠近門的一側映著粉光，靠近左邊那把劍的映著藍光
    q.fragmentShader = q.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uOpen, uDawn, uZ; varying vec3 vW; ${NOISE}`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
      { vec3 wn = inverseTransformDirection(normal, viewMatrix), v = normalize(cameraPosition - vW), p = vec3(vW.x, vW.y, vW.z - uZ); float up = smoothstep(.25, .95, wn.y), fr = n2(vW.xy * 1.7) * .6 + n2(vW.xy * 5.) * .4, rim = pow(1. - abs(dot(wn, v)), 2.4);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .74, .98), up * smoothstep(.3, .7, fr) * .8); float door = exp(-max(0., length(p.xy - vec2(0., 6.)) - 6.5) * .42), sword = exp(-length(p.xz - vec2(-${SWORD.x.toFixed(1)}, ${SWORD.z.toFixed(1)})) * .3) * smoothstep(-1., 3., p.y);
        totalEmissiveRadiance += (vec3(.30, .11, .30) * door * (.35 + .5 * uOpen) * (.4 + rim) + vec3(.05, .22, .62) * sword * (.35 + 1.2 * rim)) * (1. - .85 * uDawn) + diffuseColor.rgb * vec3(.10, .13, .30) + vec3(.030, .045, .110) * (rim + .35 * up); }`,
      );
  };
  // 樹皮的紋理：樹根很長，不放大次數會被拉成一條條
  for (const { g } of roots) {
    const q = g.attributes.uv;
    for (let i = 0; i < q.count; i++) q.setXY(i, q.getX(i) * 7, q.getY(i) * 1.5);
  }
  if (!inside) put(merge(roots), wood, 'root-wall');

  /* ---------- 花：樹冠、樹根上的、浮著的一圈。都是結了霜的藍白 ---------- */
  let crown = null;
  if (!inside) {
    const frost = bloomMaterial(rnd, FROST),
      spots = [],
      boughs = [],
      // 巨櫻的枝條越過庭院，伸到門的上方
      N = low ? 30 : 42;
    for (let i = 0; i < N; i++) {
      const t = (i / (N - 1)) * 2 - 1,
        x = t * 27 + rr(-1.8, 1.8),
        lift = 1 - t * t,
        row = i % 3,
        y = 15.6 + lift * 6.4 + row * 3.3 + rr(-1.2, 1.2),
        z = -8 - row * 4 - rr(0, 4);
      if (i % 5 === 2)
        boughs.push({ g: limb([V(x * 0.12, 8, z - 15), V(x * 0.5, y - 3.5, z - 9), V(x, y - 0.6, z - 1.5)], 1.3, 0.2, 9, 5, i) });
      for (let k = 0; k < (low ? 17 : 25); k++)
        spots.push(at(x + rr(-4.6, 4.6), y + rr(-2.3, 2.5), z + rr(-2.6, 2.6), rr(-0.3, 0.3), rr(0, 3), rr(0, 6.3), rr(2, 3.8)));
    }
    put(
      merge(boughs),
      new THREE.MeshStandardMaterial({ color: '#3d4268', map: bark, roughness: 1, emissive: '#1a2040', emissiveIntensity: 0.6 }),
      'gate-boughs',
    );
    frost.emissiveIntensity = 0.42; // 比路上的花暗一點，兩把劍與花圈才跳得出來
    crown = new THREE.InstancedMesh(card, frost, spots.length);
    spots.forEach((m, i) => crown.setMatrixAt(i, m));
    shadeBlooms(crown, spots, m => (m.elements[13] - 15) / 15, FROST);
    crown.name = 'gate-crown';
    root.add(crown);
  }
  // 單朵的花：門上、樹根上零星幾朵，加上浮著的一圈
  const petal = new THREE.MeshBasicMaterial({ color: '#d8e8ff', side: THREE.DoubleSide, toneMapped: false }),
    ringN = 30,
    halo = new THREE.InstancedMesh(flower(0.52), petal, ringN),
    // 庭院那一側只有門上的 12 朵
    few = inside ? 12 : 34,
    small = new THREE.InstancedMesh(flower(0.34), petal, few);
  for (let i = 0; i < ringN; i++) {
    const a = (i / ringN) * PI * 2;
    halo.setMatrixAt(
      i,
      at(cos(a) * 3.1, rr(-0.09, 0.09), sin(a) * 3.1, -0.5 + rr(-0.5, 0.5), rr(-0.6, 0.6), rr(0, 3), rr(0.75, 1.25)),
    );
  }
  halo.position.set(0, 16.1, 0.6);
  halo.name = 'gate-halo';
  root.add(halo);
  for (let i = 0; i < few; i++) {
    const s = i % 2 ? 1 : -1;
    small.setMatrixAt(
      i,
      i < 12
        ? at(s * rr(1.2, 5.6), rr(5, 11.5), 1.15, rr(-0.2, 0.2), rr(-0.3, 0.3), rr(0, 3), rr(0.8, 1.3))
        : at(s * rr(9, 22), rr(1.2, 6.5), rr(0.4, 1.6), rr(-0.3, 0.3), rr(-0.4, 0.4), rr(0, 3), rr(0.7, 1.4)),
    );
  }
  small.name = 'gate-blossoms';
  root.add(small);

  /* ---------- 光 ---------- */
  const glow = (k, w, h, x, y, z, name) => {
    const o = put(new THREE.PlaneGeometry(w, h), shade(GLOW_V, GLOW_F, { uK: u(k), uZ: u(z0) }, light), name);
    o.position.set(x, y, z);
    return o;
  };
  // 門裡是暗的：不墊一片的話，會從門縫看穿到天空
  const dark = put(new THREE.CircleGeometry(R + 0.1, 40), new THREE.MeshBasicMaterial({ color: '#0c0718' }), 'gate-dark');
  dark.position.set(0, MID, -4.8);
  if (!inside) glow(0, 15, 14, 0, 6.8, -4.6, 'gate-light');
  glow(4, 7, 13.6, 0, 6.9, 1.15, 'gate-seam');
  glow(2, 9, 21, west * SWORD.x, 8.5, SWORD.z - 1.2, 'gate-sword-glow');
  glow(3, 11, 5.2, 0, 16.1, 0.2, 'gate-halo-glow');
  if (!inside) {
    const floor = put(
      new THREE.PlaneGeometry(7, 43).rotateX(-PI / 2),
      shade(GLOW_V, GLOW_F, { uK: u(1), uZ: u(z0) }, light),
      'gate-reflection',
    );
    floor.position.set(0, 0.034, 22);
  }
  if (!inside) {
    const g = new THREE.InstancedBufferGeometry(),
      q = new THREE.PlaneGeometry(1, 1),
      n = low ? 8 : 14;
    g.index = q.index;
    g.setAttribute('position', q.attributes.position);
    g.setAttribute(
      'aR',
      new THREE.InstancedBufferAttribute(
        new Float32Array(n * 4).map(() => rnd()),
        4,
      ),
    );
    g.instanceCount = n;
    put(g, shade(MIST_V, MIST_F, {}, light), 'gate-mist').frustumCulled = false;
  }
  const lamp = new THREE.PointLight('#e6a4ff', 90, 44, 1.5);
  lamp.position.set(0, 6, 7.5);
  if (!inside) root.add(lamp);

  const swing = k => {
    uOpen.value = k;
    doors[0].rotation.y = 0.05 + 0.5 * k;
    doors[1].rotation.y = -(0.05 + 0.5 * k);
    // 關著的時候門板自己擋得住；庭院裡會從側面看到這片黑的，所以收起來
    dark.visible = !inside || k > 0.01;
  };
  swing(0);
  return {
    root,
    // 開了幾成
    get open() {
      return uOpen.value;
    },
    // far：玩家離門幾公尺，走近時往裡打開；給 null 就照 wide 開。花圈慢慢轉
    update(clock, far, wide = 0) {
      swing(far === null ? wide : smooth((25 - far) / 17));
      halo.rotation.y = clock * 0.06;
      halo.position.y = 16.1 + 0.12 * sin(clock * 0.5);
    },
    // 天亮了幾成：光收掉
    fade(k) {
      uDawn.value = k;
    },
    // 打贏團長之後：光收了，花落盡，門開著
    dawn() {
      uDawn.value = 1;
      if (crown) crown.visible = false;
      halo.visible = small.visible = false;
      lamp.intensity = 0;
    },
  };
}
