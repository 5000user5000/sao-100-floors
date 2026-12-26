// 花落之日（十三劍）的畫面。她已經沒有翼也沒有光環：前十二劍是劍壓、石板上的劍痕，和照名字給的記號（sword-marks.mjs）；主角是花（flower-fall.mjs）；
// 第十三劍「雫」落下的那一刻在 last-drop.mjs。
// 劍壓：六片共用著色器的光弧，照每一劍的方向（橫斬、直劈、突刺、推擋）。劍痕：十二道留在地上，舉起第十三劍時依序微微亮起。
// 規則在 finale.mjs，這裡只讀。所有東西開場就建好，打的時候不配置新物件。
import * as THREE from 'three';
import { petalWake } from '../../core/skill-fx.mjs';
import { createFlowerFall } from './flower-fall.mjs';
import { createLastDrop } from './last-drop.mjs';
import { createSwordMarks } from './sword-marks.mjs';
import { sin, cos, PI, min, max, smooth, ease } from '../../core/math.mjs';

// 劍壓畫多大。不照判定的 4.4 公尺：鏡頭離她不到 5 公尺，畫那麼大整道光都在鏡頭後面，看不到（2026-12-24）
const R = 3.1;
// k：0 光弧、1 突刺、2 推出去的牆。roll：弧面繞正前方轉幾弧度（0 是水平，正的是左高右低）。a：從哪個角度掃到哪個角度（正前方是 0，她的左手邊是正）。scar：地上的痕 0 直線、1 弧、2 放射裂紋
// more：同一劍的第二、三道劍壓，[晚幾秒, 要改的欄位, 幾成亮]。照名字來：回眸是回頭再看一眼，疊雪是一層疊一層，剪春是剪刀的兩刃。life：劍壓留幾秒，長念留得最久
const LOOK = [
  { k: 1, y: 0.85, r: 3.7, w: 0.62, scar: 0 },
  { k: 0, y: 1.1, r: R, roll: 0.3, a: [-2.1, 2.1], scar: 1, more: [[0.17, { a: [1.9, -1.7], roll: 0.12, r: R * 0.82 }, 0.55]] },
  { k: 1, y: 1.12, r: 4.2, w: 0.7, scar: 0 },
  {
    k: 2, y: 0, r: R + 0.5, h: 2, big: 1, scar: 1,
    more: [
      [0.07, { r: R * 0.82, h: 2.7 }, 0.8],
      [0.15, { r: R * 0.6, h: 3.4 }, 0.6],
    ],
  },
  { k: 0, y: 1, r: 2.9, roll: PI / 2 - 0.34, a: [-0.4, 1.9], scar: 0 },
  { k: 0, y: 1.05, r: R, roll: 0.62, a: [2.3, -1.9], scar: 1 },
  { k: 0, y: 1.2, r: 2.9, roll: -PI / 2 + 0.3, a: [-1.7, 0.5], scar: 0 },
  {
    k: 0, y: 0.6, r: R + 0.2, roll: 0.36, a: [-1.9, 1.3], big: 1, scar: 1, more: [[0.04, { roll: -0.36, a: [1.9, -1.3] }, 0.95]],
  },
  { k: 0, y: 1.1, r: R, roll: -0.34, a: [2.1, -2.1], scar: 1, life: 1.05 },
  { k: 0, y: 1.1, r: 3, roll: -PI / 2 + 0.26, a: [-1.5, 0.4], scar: 0 },
  { k: 0, y: 1, r: 3.1, roll: -PI / 2 - 0.3, a: [-2, 0.5], scar: 2, slam: 1 },
  { k: 2, y: 0, r: R + 1, h: 2.5, big: 1, scar: 1 },
  { k: 0, y: 1.1, r: 6, roll: -PI / 2, a: [-1.9, 0.45], big: 1, scar: 0 },
];
// 劍壓的顏色 [亮, 中, 深]：前六劍是睡在極光底下的六人，後六劍是醒著的六人
const TONE = [
  ['#f3f1ff', '#9d8bff', '#3d6bff'],
  ['#fff2f7', '#ff86b2', '#9560ff'],
].map(q => q.map(c => new THREE.Color(c)));
export const lookOf = n => LOOK[n - 1];

const ARC_V = `uniform int uK; uniform float uDish, uR, uRoll, uY, uA0, uA1, uP, uW, uTall; varying vec2 vU; varying float vG, vN;
  void main(){ vU = uv; vG = 1.; float u = uv.x, v = uv.y; vec4 q;
    if (uK == 0) { float w = pow(max(0., sin(3.1416 * u)), .62), a = mix(uA0, uA1, u), r = uR * (mix(1. - .6 * w, 1., v) + .1 * uP); vec3 p = vec3(sin(a) * cos(uRoll), sin(a) * sin(uRoll), cos(a)) * r; p += vec3(-sin(uRoll), cos(uRoll), 0.) * (1. - v) * w * uR * uDish; p.y += uY; q = modelViewMatrix * vec4(p, 1.); vG = w; }
    else if (uK == 1) { vec4 c = modelViewMatrix * vec4(0., uY, .3 + u * uR, 1.); vec3 ax = normalize((modelViewMatrix * vec4(0., 0., 1., 0.)).xyz), s = normalize(cross(ax, normalize(c.xyz))); c.xyz += s * (v - .5) * 2. * uW * (.25 + .75 * pow(1. - u, .7)) * (1. + uP * .5); q = c; }
    else { float a = mix(-1.25, 1.25, u), r = uR * (.3 + .7 * (1. - pow(1. - uP, 3.))) + v * .35; q = modelViewMatrix * vec4(sin(a) * r, v * uTall * (.35 + .65 * min(1., uP * 5.)) * cos(a * .9), cos(a) * r, 1.); }
    vN = smoothstep(1.1, 3.1, -q.z); gl_Position = projectionMatrix * q; }`; // vN：太靠近鏡頭就淡掉，不然會變成一大片白。掃到一半的前緣也要淡入（片段著色器的 age），不然會看到一條筆直的切邊
const ARC_F = `uniform int uK; uniform float uP, uA, uHead, uT; uniform vec3 uC, uE, uD; varying vec2 vU; varying float vG, vN;
  float h(vec2 p){ return fract(sin(dot(p, vec2(12.7, 311.3))) * 4375.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
  void main(){ float u = vU.x, v = vU.y, b = 0., hot = 0., deep = 0.;
    // 光弧：像一筆刷過去。外側厚、裡側散，沒有白邊；收的時候從筆觸的縫裡先破開，不是整片一起變淡
    if (uK == 0) { if (u > uHead) discard; float age = uHead - u, st = n(vec2(u * 3.4 - uT * .5, v * 15.)) * .62 + n(vec2(u * 8., v * 41.)) * .38, wear = smoothstep(0., .4, st + .42 * v - uP * 1.25), body = smoothstep(0., .72, v) * smoothstep(1., .8, v), front = smoothstep(0., .16, age), lead = exp(-age * 5.);
      b = body * (.14 + 1.05 * st * st) * wear * exp(-age * .7) + body * lead * .32; hot = exp(-pow((v - .78) / .11, 2.)) * (.1 + .8 * st * st) * wear * exp(-age * 1.1) + lead * body * .28; float g = smoothstep(0., .3, vG) * front; b *= g; hot *= g; deep = 1. - v; }
    // 突刺：中間一束光，兩旁是往前竄的氣流
    else if (uK == 1) { if (u > uHead) discard; float x = abs(v - .5) * 2., q = x / mix(1., .22, pow(u, .7)), st = n(vec2(u * 4. - uT * 11., v * 19.)), ends = smoothstep(0., .16, u) * smoothstep(1., .72, u);
      b = exp(-q * q * 2.4) * (.12 + 1.1 * st * st) * ends; hot = exp(-q * q * 26.) * (.35 + .75 * exp(-(uHead - u) * 5.)) * ends * (1. - uP * .6); deep = x; }
    // 推出去的牆：一面往外倒的光幕，下緣最亮
    else { float st = n(vec2(u * 11., v * 1.4 - uT * 1.6)) * .6 + n(vec2(u * 27., v * 2.6 - uT * 3.)) * .4, ends = smoothstep(0., .22, u) * smoothstep(1., .78, u); b = pow(1. - v, 1.3) * smoothstep(0., .1, v) * (.1 + 1.6 * st * st) * ends; hot = exp(-pow((v - .1) / .09, 2.)) * st * ends * .7; deep = v; }
    float left = 1. - uP; vec3 c = mix(uE, uD, smoothstep(.25, .95, deep)); c = mix(c, uC, clamp(hot * 1.1, 0., .8)); gl_FragColor = vec4(c * (b + hot * .6) * uA * vN * left * (uK == 0 ? 1. : left), 1.); }`;

// 劍痕：一次畫十二片。底是石板裂開的暗色，裡面透出細根的光
const SCAR_V = `attribute vec4 aO, aS; uniform float uT, uFlow, uFade; varying vec2 vP; varying float vT, vL, vS, vR; void main(){ vec2 q0 = position.xz; vP = aO.w < .5 ? vec2(q0.x * 1.3, q0.y * 5. + 1.9) : aO.w < 1.5 ? vec2(q0.x * 7.1, q0.y * 3.9 + 1.75) : q0 * 6.5;      // 每種形狀只畫自己需要的大小
   vT = uT - aS.x; vS = aO.w; vR = aS.z; vL = smoothstep(aS.w / 13., aS.w / 13. + .1, uFlow); float c = cos(aO.z), s = sin(aO.z); vec2 q = vec2(vP.x * c + vP.y * s, -vP.x * s + vP.y * c);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(aO.x + q.x, .034 + aS.w * .0011, aO.y + q.y, 1.); }`;
const SCAR_F = `uniform float uFade, uT, uCalm; varying vec2 vP; varying float vT, vL, vS, vR;
  float h(float x){ return fract(sin(x * 91.7) * 4375.5); } float n(float x){ float i = floor(x), f = fract(x); return mix(h(i), h(i + 1.), f); }      // 直線內插：轉折是尖的，像石頭裂開
  // 痕只有細細一道，方塊卻有好幾公尺寬：離痕太遠的先丟掉，不必算石頭的紋路。數字是痕寬、光暈與雜訊最多會偏的量加起來
  void main(){ if (vT < 0.) discard; float d = 9., k = 0., grow = min(1., vT / .09), r = length(vP), side = 9.;
    if (vS < .5) { float y = (vP.y + .4) / 4.6; if (y < 0. || y > grow) discard; float q = fract(vP.y * .9 + vR), g = (h(floor(vP.y * .9 + vR)) - .5) * 2.; if (abs(vP.x) > .23 && abs(vP.x - g * q * .55) > .13) discard; float w = .05 * pow(max(0., sin(3.1416 * clamp(y, 0., 1.))), .5); float x = vP.x + (n(vP.y * 2.1 + vR) - .5) * .13 + (n(vP.y * 7. + vR) - .5) * .05; d = abs(x) - w; k = 1.; side = abs(x - g * q * .55) - .018 * (1. - q); }
    else if (vS < 1.5) { float a = atan(vP.x, vP.y), t = a / 1.5; if (abs(t) > 1. || t * .5 + .5 > grow) discard; float q = fract(a * 2.7 + vR), g = (h(floor(a * 2.7 + vR)) - .5) * 2.; if (abs(r - 3.05) > .26 && abs(r - 3.05 - g * q * .6) > .15) discard; float w = .055 * pow(max(0., cos(1.5708 * clamp(t, -1., 1.))), .55), y = r - 3.05 + (n(a * 5. + vR) - .5) * .16 + (n(a * 19. + vR) - .5) * .06; d = abs(y) - w; k = 1.; side = abs(y - g * q * .6) - .018 * (1. - q); }
    else { if (r > 3.1 * grow) discard; float a = atan(vP.x, vP.y), m = a * 1.4324 + (n(r * 2.4 + vR) - .5) * .5, c = abs(fract(m) - .5) * r * .698, w = .055 * smoothstep(3.1, .2, r); d = min(c - w, abs(r - 1.3 + (n(a * 5.) - .5) * .2) - .02); k = step(r, 3.1 * grow); }
    float hot = exp(-vT * 3.6) * mix(1., .45, uCalm), dark = smoothstep(.02, -.012, min(d, side)) * k, thread = smoothstep(.022, .0, abs(d + .03)) * k, rim = smoothstep(.09, 0., abs(d)) * k, g = hot * 1.2 + .22 + vL * (.42 + .12 * sin(uT * 7. + r * 3.)), al = max(dark * .8, hot * rim * .3) * uFade; if (al + rim * g < .01) discard;
    vec3 c = mix(vec3(.9, .62, .72), vec3(1., .93, .95), clamp(hot + vL * .3, 0., 1.)); gl_FragColor = vec4(c * (thread * g * .9 + rim * (hot * .5 + vL * .16)) * uFade, al); }`;

// 第十三劍：她與目標之間的花瓣往兩旁讓開，露出筆直的一線
const LANE_F = `uniform float uP, uA, uT, uHit; varying vec2 vP; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
  void main(){ float x = abs(vP.x), y = vP.y, open = .52 * uP, s = sign(vP.x), src = x < open ? -1. : x - open * exp(-(x - open) * 2.4); float a = 0.; vec3 c = vec3(0.);
    if (src >= 0.) { vec2 q = vec2(s * src, y) * 5.2, i = floor(q), f = fract(q) - .5; float r = h(i), t = r * 6.283; f += vec2(h(i + 3.) - .5, h(i + 7.) - .5) * .5; f = vec2(f.x * cos(t) - f.y * sin(t), f.x * sin(t) + f.y * cos(t)); float near = exp(-(x - open) * 1.7), e = smoothstep(1., .8, length(vec2(f.x * 4.6, f.y * 3.))); a = e * step(1. - .25 - .75 * near * uP, r); c = mix(vec3(.93, .62, .71), vec3(1., .88, .91), h(i + 11.)); }
    float jag = mix(h(vec2(floor(y * 3.4), s)), h(vec2(floor(y * 3.4) + 1., s)), fract(y * 3.4)), line = smoothstep(.045 + uHit * (.06 + .42 * jag * jag), .0, x) * step(y / 9.5, uP * 1.05) * uP * (1. + uHit * .5);      // 落下的瞬間：參差地往兩旁裂開
     float ends = smoothstep(0., .5, y) * smoothstep(9.5, 7., y); gl_FragColor = vec4((c * a * .9 + vec3(1., .93, .92) * line * (.8 + .2 * sin(uT * 9. - y * 3.))) * uA * ends, max(a, line * .4) * uA * ends); }`;

export function createThirteenFx({
  root,
  vignette,
  cap,
  phone = false,
  flash,
  arts,
  halo = null,
  camera,
  petal,
  fog,
  sky = null,
  crown = null,
  prefs = null,
  drain = null,
}) {
  const all = [],
    add = (o, name, order = 0) => {
      o.name = name;
      o.visible = false;
      o.frustumCulled = false;
      o.renderOrder = order;
      root.add(o);
      all.push(o);
      return o;
    },
    u = v => ({ value: v });
  const premul = {
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  };
  const arcGeo = new THREE.PlaneGeometry(1, 1, phone ? 40 : 64, 5),
    arcs = Array.from({ length: 6 }, (_, i) => {
      const m = add(
        new THREE.Mesh(
          arcGeo,
          new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: ARC_V,
            fragmentShader: ARC_F,
            uniforms: {
              uK: u(0), uDish: u(0.2), uR: u(1), uRoll: u(0), uY: u(1), uA0: u(0), uA1: u(1), uP: u(0), uW: u(0.5), uTall: u(2),
              uA: u(1), uHead: u(0), uT: u(0), uC: u(TONE[0][0].clone()), uE: u(TONE[0][1].clone()), uD: u(TONE[0][2].clone()),
            },
          }),
        ),
        'xiii-arc' + i,
        4,
      );
      m.userData.t = 9;
      m.userData.life = 1;
      return m;
    });
  let turn = 0;
  // 晚一點才出來的劍壓：[還有幾秒, 第幾劍, 位置, 方向, 要改的欄位, 幾成亮]
  const waiting = [];
  // 劍痕
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2),
    sg = new THREE.InstancedBufferGeometry();
  sg.index = flat.index;
  sg.setAttribute('position', flat.attributes.position);
  const aO = new THREE.InstancedBufferAttribute(new Float32Array(48), 4),
    aS = new THREE.InstancedBufferAttribute(new Float32Array(48), 4);
  for (const a of [aO, aS]) a.setUsage(THREE.DynamicDrawUsage);
  sg.setAttribute('aO', aO);
  sg.setAttribute('aS', aS);
  sg.instanceCount = 0;
  const scars = add(
    new THREE.Mesh(
      sg,
      new THREE.ShaderMaterial({
        ...premul,
        vertexShader: SCAR_V, fragmentShader: SCAR_F, uniforms: { uT: u(0), uFlow: u(0), uFade: u(1), uCalm: u(0) },
      }),
    ),
    'xiii-scars',
    1,
  );
  const lane = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 9.5).rotateX(-PI / 2).translate(0, 0, 4.75),
      new THREE.ShaderMaterial({
        ...premul,
        vertexShader:
          'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: LANE_F, uniforms: { uP: u(0), uA: u(1), uT: u(0), uHit: u(0) },
      }),
    ),
    'xiii-lane',
    2,
  );
  const fall = createFlowerFall({ root, cap, phone, flash, camera, petal, fog, sky, crown, prefs, drain }),
    drop = createLastDrop({ root, camera, phone, flash }),
    marks = createSwordMarks({ root, phone, flash }),
    // 她這半秒走過的地方：空蟬的殼留在她剛才站的位置
    trail = Array.from({ length: 30 }, () => ({ x: 0, z: 0 })),
    petals = petalWake(root, phone ? 60 : 140),
    at = new THREE.Vector3(),
    way = new THREE.Vector3(),
    PALE = new THREE.Color('#ffd3dd'),
    WAS = halo?.color.clone(),
    AURA = cap.sword.aura?.uniforms.uC.value.clone();
  let clock = 0,
    step = 0,
    dark = 0,
    shown = -1,
    glow = 0;
  const light = v => {
    const q = Math.round(v * 40) / 40;
    if (q === shown) return;
    shown = q;
    vignette.set(q);
  };

  function arc(n, x, z, f, change = null, strong = 1) {
    const L = change ? { ...LOOK[n - 1], ...change } : LOOK[n - 1],
      m = arcs[(turn = (turn + 1) % arcs.length)],
      q = m.material.uniforms,
      tone = TONE[n > 6 ? 1 : 0];
    m.position.set(x, 0, z);
    m.rotation.y = f;
    m.userData.t = 0;
    m.userData.life = L.life ?? (L.big ? 0.66 : 0.46);
    m.userData.head = L.k === 1 ? 0.1 : L.k === 2 ? 0 : 0.11;
    q.uK.value = L.k;
    q.uR.value = L.r;
    q.uRoll.value = L.roll ?? 0;
    q.uY.value = L.y;
    [q.uA0.value, q.uA1.value] = L.a ?? [0, 1];
    q.uW.value = L.w ?? 0.5;
    q.uTall.value = L.h ?? 2;
    ['uC', 'uE', 'uD'].forEach((k, i) => q[k].value.copy(tone[i]));
    // 十二劍接得很快：太亮會變成連續的閃光，也會蓋掉下一劍的亮圈
    q.uA.value = strong * (flash.calm ? 0.45 : L.big ? 1.12 : 1);
    m.visible = true;
  }
  return {
    lookOf,
    get air() {
      return fall.air;
    },
    get pull() {
      return fall.pull;
    },
    begin() {
      sg.instanceCount = 0;
      scars.material.uniforms.uFlow.value = 0;
      scars.material.uniforms.uFade.value = 1;
      fall.begin();
    },
    // 第 n 劍落下。x z f：她的位置與方向；hit：接下第十三劍的人站在哪裡
    sword(n, x, z, f, hit = null) {
      const L = LOOK[n - 1],
        i = n - 1;
      if (n > 12) {
        lane.material.uniforms.uHit.value = flash.calm ? 0.3 : 1;
        arts.slam(x + sin(f) * 1.6, z + cos(f) * 1.6, 4.6, '#c98aa6', false);
        drop.fall(x, z, f, hit);
        dark = 0;
        return fall.release(x, z, f, hit, drop.bloom);
      }
      arc(n, x, z, f);
      for (const [late, change, strong] of L.more ?? []) waiting.push([late, n, x, z, f, change, strong]);
      marks.sword(n, L, x, z, f, trail[(step + 13) % trail.length]);
      fall.sword(n, L, x, z, f);
      const o = L.scar === 2 ? 1.5 : 0,
        X = x + sin(f) * o,
        Z = z + cos(f) * o;
      aO.array.set([X, Z, f, L.scar], i * 4);
      aS.array.set([clock, 0, n * 7.31, i], i * 4);
      aO.needsUpdate = aS.needsUpdate = true;
      sg.instanceCount = max(sg.instanceCount, n);
      scars.visible = true;
      // 搖籃曲：落鎚的地方一圈接一圈慢慢盪開
      if (L.slam) drop.ripple(X, Z, 7, 0.3);
      if (L.slam) arts.slam(X, Z, 3.4, '#d9a6bd', false);
      else if (L.big) arts.slam(x, z, 3.8, n > 6 ? '#d99ab2' : '#a59be0', false);
    },
    clash(x, z, big) {
      const k = phone ? 10 : 24;
      for (let i = 0; i < k * (big ? 2 : 1); i++) {
        const a = Math.random() * PI * 2;
        at.set(x, 1.2, z);
        way.set(sin(a) * (big ? 1.8 : 1.1), Math.random() * 0.9, cos(a) * (big ? 1.8 : 1.1));
        petals.throw(at, way, 1);
      }
    },
    update(dt, g) {
      clock += dt;
      const b = g.boss,
        f = b.fin,
        on = b.state === 'finale' && !!f,
        raise = on && f.phase === 'raise',
        after = on && ['caught', 'sheathe'].includes(f.phase),
        su = scars.material.uniforms,
        lu = lane.material.uniforms;
      step = (step + 1) % trail.length;
      trail[step].x = b.x;
      trail[step].z = b.z;
      for (let i = waiting.length; i--;) {
        if ((waiting[i][0] -= dt) > 0) continue;
        const [, ...q] = waiting.splice(i, 1)[0];
        arc(...q);
      }
      marks.update(dt);
      for (const m of arcs)
        if (m.visible) {
          const d = m.userData,
            q = m.material.uniforms;
          d.t += dt;
          q.uP.value = min(1, d.t / d.life);
          q.uHead.value = d.head ? smooth(d.t / d.head) * 1.12 : 1.2;
          q.uT.value = clock;
          if (d.t >= d.life) m.visible = false;
        }
      su.uT.value = clock;
      su.uCalm.value = flash.calm ? 1 : 0;
      if (!on) su.uFade.value = max(0, su.uFade.value - dt * 0.45);
      scars.visible = sg.instanceCount > 0 && su.uFade.value > 0;
      su.uFlow.value = raise ? smooth(f.t / (f.dur - 0.25)) * 1.25 : max(0, su.uFlow.value - dt * 1.2);
      lane.visible = raise || (after && lu.uA.value > 0.02);
      if (raise) {
        lane.position.set(b.x, 0.05, b.z);
        lane.rotation.y = b.f;
        lu.uP.value = smooth((f.t - 0.15) / 0.7);
        lu.uA.value = min(1, f.t / 0.25);
      } else lu.uA.value = max(0, lu.uA.value - dt * 1.7);
      lu.uHit.value = max(0, lu.uHit.value - dt * 2.6);
      lu.uT.value = clock;
      fall.update(dt, g);
      if (raise) drop.hold(fall.drop, fall.tip);
      drop.update(dt);
      petals.update(dt);
      // 她的劍：每落下一劍亮一點；舉起第十三劍時最亮
      if (b.bar === 3 && b.fin) {
        const n = on ? f.n : 0,
          k = raise ? 0.5 + 0.8 * smooth(f.t / f.dur) : on && f.phase !== 'caught' ? (n / 12) * 0.5 : 0;
        glow += (k - glow) * ease(8, dt);
        cap.sword.blade.emissiveIntensity = 0.12 + glow * 1.3 * (flash.calm ? 0.5 : 1);
        if (cap.sword.aura) {
          cap.sword.aura.uniforms.uA.value = glow * 0.8 * (flash.calm ? 0.4 : 1);
          cap.sword.aura.uniforms.uC.value.copy(PALE);
        }
        if (halo) {
          halo.color.lerp(PALE, ease(2, dt));
          halo.intensity = max(
            halo.intensity,
            3.4 + glow * 5 + (fall.charge * 9 + fall.burst * 22 + drop.light * 14) * (flash.calm ? 0.35 : 1),
          );
        }
      }
      const want = raise
        ? 0.85 * smooth(f.t / 0.5) + 0.15 * fall.drop
        : on && f.phase === 'gap' && f.n >= 12
          ? 0.45 * smooth(f.t / 1)
          : on && f.phase === 'swords'
            ? 0.22
            : 0;
      dark += (want - dark) * ease(want > dark ? 5 : 7, dt);
      light(g.over ? 0 : dark);
    },
    clear() {
      for (const m of all) m.visible = false;
      for (const m of arcs) m.userData.t = 9;
      waiting.length = 0;
      marks.clear();
      this.begin();
      fall.clear();
      drop.clear();
      glow = 0;
      dark = 0;
      light(0);
      if (halo && WAS) halo.color.copy(WAS);
      if (cap.sword.aura) cap.sword.aura.uniforms.uC.value.copy(AURA);
    },
    dispose() {
      light(0);
      for (const m of all) {
        m.removeFromParent();
        m.geometry.dispose();
        m.material.dispose();
      }
      flat.dispose();
      petals.dispose();
      fall.dispose();
      drop.dispose();
      marks.dispose();
    },
  };
}
