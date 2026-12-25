// 四招連擊的特效（層主 2026-12-25）。規則在 rules/last-arts.mjs，這裡只讀。
// 每一劍都做同樣五件事，才數得出來：空中一道劍痕（scars.mjs）、兩劍相碰的火花、一聲快斬、身體與鏡頭被震一下、大字跳一格（ui/arts-title.mjs）。
//   終局：鋼的白。四道劍痕留在空中，第五劍從中間劈開，全部碎掉。
//   斷想：範圍巨大的極光弧，一圈光牆往外滾，地上各留一道弧。
//   櫻滅：花瓣繞著劍身轉，每一劍甩出一大片花；收鞘、踏地、斜衝上去拔刀，靜半拍，花才整個炸開。
//   終末：先安靜，抬眼的那一刻藍光竄起、地面裂開；十五道劍痕疊滿空中；飛到頭頂，心跳越來越快；砸下來時整片庭院的石板被掀起一圈。
// 花是被劍捲起來的真花，藍光是系統劍技的光效：都不是魔法，也不是光束。
// 固定數量的網格輪流用，開戰之後不新增東西。
import * as THREE from 'three';
import { CFG } from '../rules/config.mjs';
import { hitsOf } from '../rules/last-arts.mjs';
import { CUTS } from '../poses/cuts.mjs';
import { GAZED } from '../poses/last-arts-pose.mjs';
import { BURST, createPane } from './pane.mjs';
import { createScars } from './scars.mjs';
import { PI, atan2, clamp, cos, hypot, max, min, sin, smooth } from '../../core/math.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  u = value => ({ value }),
  // 每一招的顏色：光、深處
  TONE = {
    endgame: ['#eaf1fb', '#8fa6c8'], reverie: ['#9df5e6', '#7a6bff'], sakura: ['#ffb3cd', '#ff5f97'],
    demise: ['#7fa8ff', '#1f3fff'],
  },
  NOISE =
    'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }',
  ADD = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending };

// clash：兩劍相碰的火花（core/clash.mjs）；title：大字與數劍；jolt(who, x, y, z)：誰的身體被震一下
// roll：震波與地裂（shockwave.mjs）；bloom：炸開的花；aura：劍氣。都和她其他的招式共用，由 court.mjs 更新與收掉
export function createLastArtsFx({ root, cap, phone, flash, strikes, roll, bloom, aura, gust, sfx, S, clash, title, jolt }) {
  const scars = createScars({ root, flash }),
    pane = createPane({ root, flash });
  const all = [],
    put = (g, m, name, order = 3) => {
      const o = new THREE.Mesh(g, m);
      o.name = name;
      o.visible = false;
      o.frustumCulled = false;
      o.renderOrder = order;
      root.add(o);
      all.push(o);
      return o;
    };
  const hilt = V(),
    tip = V(),
    tail = V(),
    heart = V(),
    was = V();
  let clock = 0,
    flip = 1,
    shock = 9,
    shown = 0;

  // 墜落時拖在身後的火（blade-aura.mjs）
  const trail = aura.flame('art-meteor');

  /* ---------- 甩出去的花瓣弧：貼著劍的方向往外飛，越飛越散 ---------- */
  const waveGeo = new THREE.PlaneGeometry(1, 1, phone ? 20 : 32, 3).translate(0.5, 0.5, 0),
    waves = Array.from({ length: phone ? 3 : 5 }, (_, i) =>
      put(
        waveGeo,
        new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
          uniforms: { uT: u(9), uFar: u(6), uC: u(new THREE.Color()), uD: u(new THREE.Color()), uA: u(1), uSeed: u(i * 7.3) },
          vertexShader: `uniform float uT, uFar; varying vec2 v; varying float vN; void main(){ v = position.xy; float k = 1. - pow(1. - min(1., uT / .62), 2.2), a = mix(-1.15, 1.15, position.x), r = 1.1 + uFar * k + (position.y - .5) * (1.1 + k); vec4 q = modelViewMatrix * vec4(sin(a) * r, 0., cos(a) * r, 1.); vN = smoothstep(1.2, 3.4, -q.z); gl_Position = projectionMatrix * q; }`,
          fragmentShader: `uniform float uT, uA, uSeed, uFar; uniform vec3 uC, uD; varying vec2 v; varying float vN; ${NOISE} void main(){ float k = uT / .62, ends = pow(sin(3.1416 * v.x), .7), edge = exp(-pow((v.y - .82) / .07, 2.)), left = 1. - smoothstep(.45, 1., k); vec2 q = vec2(v.x * 26., v.y * 5.) + uSeed, i = floor(q), f = fract(q) - .5; float r = h(i), t = r * 6.283 + uT * 3.; f += (vec2(h(i + 3.), h(i + 7.)) - .5) * .5; f = vec2(f.x * cos(t) - f.y * sin(t), f.x * sin(t) + f.y * cos(t)); float petal = smoothstep(1., .78, length(vec2(f.x * 4.4, f.y * 2.8))) * step(.34 + .5 * k * r, r) * smoothstep(0., .3, v.y);
            float glow = (edge * 1.2 + smoothstep(0., .9, v.y) * smoothstep(1., .8, v.y) * .28 * n(vec2(v.x * 9., v.y * 3. - uT * 6.))) * left; vec3 c = mix(uD, vec3(1., .9, .94), h(i + 11.)); float al = petal * left * ends * vN; gl_FragColor = vec4((uC * glow * ends * vN + c * al * .95) * uA, al * uA * .95); }`,
        }),
        'art-wave-' + i,
      ),
    );
  let wi = 0;
  const wave = (e, tilt, far, k) => {
    const w = waves[wi++ % waves.length],
      m = w.material.uniforms;
    w.visible = true;
    w.position.set(e.x, 1.05 + (e.y ?? 0), e.z);
    w.rotation.set(0, e.f, 0);
    w.rotateZ(tilt);
    m.uT.value = 0;
    m.uFar.value = far;
    m.uC.value.set(TONE[k][0]);
    m.uD.value.set(TONE[k][1]);
    m.uA.value = flash.calm ? 0.65 : 1;
  };

  /* ---------- 終末的落點：外圈是判定的大小，裡面的圈收到底就是落地 ---------- */
  const mark = put(
    new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2),
    new THREE.ShaderMaterial({
      ...ADD,
      uniforms: {
        uT: u(0), uP: u(0), uK: u(0), uLock: u(0), uShock: u(9), uR: u(4.2), uC: u(new THREE.Color(TONE.demise[0])),
        uD: u(new THREE.Color(TONE.demise[1])),
      },
      vertexShader:
        'varying vec2 v; void main(){ v = position.xz * 10.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * 10., 1.); }',
      fragmentShader: `uniform float uT, uP, uK, uLock, uShock, uR; uniform vec3 uC, uD; varying vec2 v; ${NOISE} void main(){ float r = length(v), a = atan(v.x, v.y), rim = exp(-pow((r - uR) / .07, 2.)), fill = smoothstep(uR, uR - .1, r), close = mix(uR * 2.3, .25, uP), run = exp(-pow((r - close) / mix(.16, .07, uP), 2.)) * smoothstep(0., .2, uP), tick = step(.86, fract(a * 3.8197 + .5)) * exp(-pow((r - uR - .22) / .12, 2.));
        float vein = smoothstep(.09, 0., abs(n(v * 1.3 + 3.) - .5)) * fill, beat = .7 + .3 * sin(uT * mix(8., 26., uLock)); vec3 hot = mix(uC, vec3(1., .72, .7), uLock); vec3 c = hot * (rim * 1.3 + run * 1.5 + tick) * beat + mix(uD, hot, .3) * fill * (.16 + .3 * uP) + uC * vein * (.25 + .9 * uLock);
        float s = uShock < 1. ? exp(-pow((r - 7.2 * (1. - pow(1. - uShock, 2.4))) / .42, 2.)) * (1. - uShock) * 2.4 : 0.; gl_FragColor = vec4(c * uK + mix(uC, vec3(1.), .4) * s, 1.); }`,
    }),
    'art-mark',
    1,
  );
  mark.position.y = 0.045;
  // 天上那一點：越接近墜落越亮
  const star = put(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      ...ADD,
      uniforms: { uK: u(0), uT: u(0), uC: u(new THREE.Color(TONE.demise[0])) },
      vertexShader:
        'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader:
        'uniform float uK, uT; uniform vec3 uC; varying vec2 v; void main(){ float r = length(v), ray = exp(-abs(v.x) * 26.) * exp(-abs(v.y) * 3.) + exp(-abs(v.y) * 26.) * exp(-abs(v.x) * 3.); gl_FragColor = vec4((mix(uC, vec3(1.), exp(-r * 9.)) * (exp(-r * 7.) * 1.5 + ray * (.8 + .2 * sin(uT * 31.)))) * uK * smoothstep(1., .7, r), 1.); }',
    }),
    'art-star',
  );
  // 她身後的一片夜色：把極光與樹冠壓暗，那一點藍才看得見
  const night = put(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uK: u(0), uNear: u(0) },
      vertexShader:
        'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader:
        // 四周壓黑，中間一團藍光：她背著光，只剩一個影子
        'uniform float uK, uNear; varying vec2 v; void main(){ float r = length(v), glow = exp(-r * r * 90.) + .42 * exp(-r * r * 16.); gl_FragColor = vec4(mix(vec3(.006, .01, .035), vec3(.1, .24, 1.), glow * (.5 + .5 * uNear)), max(.93 * smoothstep(1., .12, r), glow) * uK); }',
    }),
    'art-night',
    2,
  );
  const dusk = globalThis.document?.querySelector('#dusk');

  /* ---------- 每一劍 ---------- */
  // 晚一點才發生的事：拔刀之後靜半拍，花才炸開。照真實時間走
  let later = [];
  const wait = (sec, f) => later.push({ t: sec, f });
  const quake = v => (S.quake = max(S.quake, flash.calm ? 0 : v));
  // 各招的劍痕：多長、多寬、彎多少（公尺）、留在空中時幾成亮
  const SCAR = {
    endgame: { long: 13, wide: 0.62, bend: 0.12, keep: 0.42 }, reverie: { long: 22, wide: 2.2, bend: -0.5, keep: 0.1 },
    sakura: { long: 11, wide: 0.6, bend: 0.55, keep: 0.34, flare: 1.1, color: '#ff8fb8' },
    demise: { long: 10, wide: 0.52, bend: 0.1, keep: 0.4 },
  };
  // 兩把劍碰在一起的地方
  const contact = e => {
    const dx = e.tx - e.x,
      dz = e.tz - e.z,
      d = hypot(dx, dz) || 1,
      k = min(1.15, d * 0.5) / d;
    return { x: e.x + dx * k, z: e.z + dz * k, y: 1.28 + e.air * 0.8, f: atan2(-dx, -dz) };
  };
  function scar(e, at, o = {}) {
    const q = SCAR[e.k],
      j = () => (Math.random() - 0.5) * 0.55;
    scars.cut({ x: at.x + j(), y: at.y + j(), z: at.z + j(), deg: CUTS[e.k][e.n], color: TONE[e.k][0], ...q, ...o });
  }
  function cut(e, b) {
    const k = e.k,
      T = TONE[k],
      { x, y, z } = cap.root.position,
      soft = flash.calm ? 0.6 : 1,
      at = contact(e),
      met = e.r === 'parry' || e.r === 'guard',
      all = hitsOf(k).length;
    flip = -flip;
    title.hit(e.n + 1, all, e.r, e.last);
    if (e.last) return finish(e, b, { x, y, z }, at);
    scar(e, at);
    // 聲音：越打音越高，聽得出一劍接一劍
    // 比最後一擊小聲一截：前面太滿，最後那一下就不重了
    sfx('flit', { gain: 0.72, rate: 0.86 + (e.n / all) * 0.5 });
    if (met) {
      clash.hit({ ...at, side: flip, power: e.lead ? 0.8 : 0.5, color: T[0], ember: T[1], dim: 0, kick: e.lead ? 0.5 : 0.25 });
      sfx(e.r === 'parry' ? 'clang' : 'guard', { gain: e.lead ? 0.55 : 0.36, rate: 1.02 + (e.n / all) * 0.42 });
      jolt('player', e.lead ? 1.5 : 0.9, 0.35, flip * (e.lead ? 1.9 : 1.3));
    }
    if (e.lead) {
      // 每一串的第一劍：重一點，腳下裂開
      sfx('thud', { gain: 0.8, rate: 0.8 });
      roll.crater({
        x: x + sin(e.f) * 1.2, z: z + cos(e.f) * 1.2, f: e.f, size: 2.6, speed: 30, stay: 1.6, bold: true, color: T[0],
        power: 0.8,
      });
      S.jab = 1;
    }
    S.jab = max(S.jab ?? 0, 0.55);
    S.jabAt = CUTS[k][e.n];
    quake(e.lead ? 0.62 : 0.4);
    S.kick = max(S.kick, e.lead ? 0.6 : 0.3);
    if (k === 'reverie') return wide(e, b, { x, z }, soft);
    if (k === 'demise') return;
    // 一次面對六個人的寬度：弧光掃到九公尺外，花瓣整片被推開
    const m = CFG.moves[k];
    strikes.slash({
      x, z, y: y + 1.05, f: e.f, reach: m.reach, half: (m.half * PI) / 180, dir: flip, inner: 0.62, color: T[0], ink: 0.3,
      tilt: sin((CUTS[k][e.n] * PI) / 180) * 0.16 * flip, power: 0.7 * soft,
    });
    if (e.lead) gust.blow({ x, z, f: e.f, half: (m.half * PI) / 180, reach: m.reach, power: 1.5 });
    // 終局：每一劍都在石板上刮出一道弧，一道比一道遠
    if (k === 'endgame') roll.arc({ x, z, f: e.f, reach: 3.4 + e.n * 1.6, half: 1.5, color: T[0], power: 0.8 });
    if (k !== 'sakura') return;
    wave({ x, z, y, f: e.f }, (((CUTS[k][e.n] % 180) - 90) * PI) / 300, 8.4, k);
    strikes.chips({
      x: at.x, z: at.z, y: at.y - 0.3, f: e.f, kind: 'petal', size: 4.4, spread: 1.4, up: 1 + e.n * 0.14, color: '#f7bfd0',
    });
    sfx('petal', { gain: 0.5, rate: 0.9 + e.n * 0.09 });
  }
  // 斷想的每一劍：一圈光牆滾出去，地上留一道弧，石板跟著掀起來
  function wide(e, b, { x, z }, soft) {
    const m = CFG.moves.reverie,
      L = e.last ? { ...m, ...m.last } : m,
      T = TONE.reverie,
      half = (L.half * PI) / 180;
    strikes.slash({
      x,
      z,
      f: e.f, y: 1.1, reach: L.reach * 0.92,
      half: min(half, PI * 0.98),
      dir: flip, inner: 0.6, tilt: 0, color: T[0], ink: 0.5, power: 1.2 * soft,
    });
    strikes.curtain({
      x,
      z,
      f: e.f, reach: L.reach * 0.8,
      half: min(half, PI),
      tall: e.last ? 6 : 4.4,
      color: T[0], power: 0.9 * soft,
    });
    // 光幕後面再立起一道紫的，晚一步，看得出是一層一層推出去
    strikes.curtain({
      x,
      z,
      f: e.f, delay: 0.09, reach: L.reach * 0.5,
      half: min(half, PI),
      tall: e.last ? 4.4 : 3,
      color: T[1], power: 0.8 * soft,
    });
    roll.arc({ x, z, f: e.f, reach: L.reach * 0.62, half, color: T[0] });
    roll.arc({ x, z, f: e.f, reach: L.reach * 0.36, half, color: T[1], power: 0.8 });
    roll.roll({
      x,
      z,
      from: 1.4, reach: L.reach, speed: 30,
      tall: e.last ? 2.2 : 1.5,
      color: T[0], power: 0.9,
      slabs: e.last ? 0.9 : 0.5,
    });
    strikes.dust({ x: x + sin(e.f) * 2, z: z + cos(e.f) * 2, size: e.last ? 8 : 6 });
    gust.blow({ x, z, f: e.f, half, reach: L.reach, power: e.last ? 3 : 2.2 });
    sfx('boom', { gain: e.last ? 0.8 : 0.5, rate: e.last ? 1.15 : 1.5 });
    sfx('gust', { gain: 1, rate: e.last ? 0.55 : 0.7 });
    sfx('wing', { gain: 0.6, rate: 0.7 });
    quake(e.last ? 1.7 : 1.2);
    S.kick = 1.2;
  }
  // 每一招的最後一擊。q：事件、團長、她站的地方、劍碰到哪裡、顏色、減少閃爍時剩幾成、有沒有彈開
  const FINISH = {
    reverie({ e, b, x, z, at, soft }) {
      scar(e, at, { long: 26, wide: 3 });
      wide(e, b, { x, z }, soft);
    },
    endgame({ e, x, z, at, T, soft, won }) {
      // 正中間劈開，前面四道一起碎
      scar(e, at, { long: 15, wide: 1.2, bend: 0, keep: 1.1 });
      wait(won ? 0.5 : 0.22, () => {
        scars.shatter(0.02);
        sfx('frost', { gain: 0.9, rate: 0.8 });
      });
      sfx('shatter', { gain: 0.45, rate: 1.3 });
      const X = x + sin(e.f) * 1.7,
        Z = z + cos(e.f) * 1.7;
      strikes.slash({
        x, z, y: 1.1, f: e.f, reach: 5, half: 1.6, dir: 1, inner: 0.3, tilt: PI / 2 - 0.12, color: T[0], ink: 0.7,
        power: 1.3 * soft,
      });
      roll.crater({ x: X, z: Z, f: e.f, size: 7.4, long: 1.9, speed: 34, stay: 3, bold: true, color: '#e6effc' });
      roll.roll({ x: X, z: Z, from: 1.2, reach: 16, speed: 28, tall: 1.7, color: T[1], power: 0.9, slabs: 0.9 });
      roll.roll({ x: X, z: Z, from: 0.4, reach: 9, speed: 15, tall: 1.2, color: T[1], power: 0.8 });
      // 劈到底的那一劍，光順著裂縫往前竄
      strikes.lance({ x, z, y: 0.5, f: e.f, reach: 12, width: 0.8, color: T[1], ink: 0.6, power: 0.7 * soft });
      strikes.dust({ x: X, z: Z, size: 7.5 });
      strikes.chips({ x: X, z: Z, f: e.f, kind: 'stone', size: 6.4, up: 1.7 });
      strikes.chips({ x: X, z: Z, f: e.f, kind: 'petal', size: 7, spread: PI, up: 1.6, color: '#e8d3dc' });
      gust.blow({ x, z, f: e.f, half: 1.4, reach: 12, power: 2.4 });
      sfx('iai', { gain: 0.7, rate: 0.85 });
      sfx('boom', { gain: 0.8, rate: 1.3 });
      quake(1.7);
      S.kick = 1.3;
      if (!flash.calm && !won) S.slow = max(S.slow, 0.2);
    },
    sakura({ e, x, y, z, at, T, won }) {
      // 黑幕裡拔刀：一線劃過整個畫面，定住，像玻璃一樣一段一段裂開，最後整片破掉，花從後面炸出來（層主 2026-12-25）
      scar(e, at, { long: 20, wide: 0.42, flare: 0.5, bend: 0, keep: 1.8, age: 0.06, color: '#fff2f7' });
      sfx('iai', { gain: 1 });
      pane.lift(0.55);
      // 畫面定住的時候看不到她，時間跟著慢下來，不吃掉反擊的空檔
      if (!flash.calm) S.slow = max(S.slow, BURST);
      const open = () => {
        title.hush(false);
        bloom.burst(at);
        scars.shatter(0.012);
        for (const [t, far] of [
          [-0.72, 13],
          [-0.2, 11],
          [-1.15, 12],
        ])
          wave({ x, z, y, f: e.f }, t, far, 'sakura');
        for (const size of [5, 9]) strikes.chips({ ...at, kind: 'petal', size, spread: PI, up: 1.8, color: '#f7bfd0' });
        roll.roll({ x: at.x, z: at.z, from: 0.6, reach: 12, speed: 24, tall: 1.8, color: T[0], power: 0.8 });
        gust.blow({ x, z, f: e.f, half: PI, reach: 13, power: 3 });
        // 音效裡面就有三波，和碎片一圈一圈掉的時間對得上（pane.mjs 的 RINGS）
        sfx('shatter');
        sfx('boom', { gain: 0.7, rate: 1.3 });
        sfx('petal', { gain: 1, rate: 0.6 });
        sfx('gust', { gain: 0.8, rate: 0.6 });
        quake(1.8);
        S.kick = 1.4;
      };
      pane.shoot({
        at: V(at.x, at.y, at.z),
        onCrack: (i, n) => {
          // 一次比一次重、比一次低
          sfx('glass', { gain: 0.5 + 0.12 * i, rate: 1.26 - 0.1 * i });
          if (i === n - 1) sfx('rumble', { gain: 0.7, rate: 1.5 });
          quake(0.3 + 0.16 * i);
        },
        onShed: i => i && quake(1.1),
        onBurst: open,
      });
    },
    demise({ e, b, at, T, won }) {
      // 終末：砸穿地面。震波和規則的一樣快（CFG.moves.demise.shock）
      const q = b.art?.mark ?? { x: e.tx, z: e.tz },
        { r: far, v } = CFG.moves.demise.shock;
      shock = 0;
      mark.position.set(q.x, 0.045, q.z);
      scar(e, at, { long: 20, wide: 2.2, bend: 0, keep: 0 });
      scars.shatter(0.008);
      roll.crater({ x: q.x, z: q.z, size: 19, speed: v * 1.5, color: '#4d78ff' });
      roll.roll({ x: q.x, z: q.z, from: 0.6, reach: far, speed: v, tall: 3, color: T[0], slabs: 1.5 });
      roll.roll({ x: q.x, z: q.z, from: 0.3, reach: far * 0.7, speed: v * 0.6, tall: 1.4, color: T[1], power: 0.8 });
      strikes.dust({ x: q.x, z: q.z, size: 12, color: '#8ea6d8' });
      strikes.dust({ x: q.x, z: q.z, size: 6 });
      strikes.chips({ x: q.x, z: q.z, kind: 'stone', size: 6, up: 2.2 });
      strikes.chips({ x: q.x, z: q.z, kind: 'stone', size: 10, up: 1.5 });
      strikes.chips({ x: q.x, z: q.z, kind: 'petal', size: 9, up: 1.8, color: '#f3c9d6' });
      gust.blow({ x: q.x, z: q.z, half: PI, reach: far, power: 4 });
      sfx('boom', { gain: 1, rate: 0.92 });
      sfx('boom', { gain: 0.5, rate: 1.6 });
      sfx('iai', { gain: 0.6, rate: 0.7 });
      sfx('rumble', { gain: 0.9 });
      quake(2.6);
      S.kick = 2;
      if (!flash.calm && !won) S.slow = max(S.slow, 0.55);
    },
  };
  function finish(e, b, { x, y, z }, at) {
    S.jab = 1.6;
    S.jabAt = CUTS[e.k][e.n];
    FINISH[e.k]({ e, b, x, y, z, at, T: TONE[e.k], soft: flash.calm ? 0.6 : 1, won: e.r === 'parry' });
  }

  /* ---------- 起手：招式名砸出來，每一招有自己的安靜與聲音 ---------- */
  let cold = true,
    gazed = false,
    shut = false,
    beats = 0;
  const START = {
    endgame: () => sfx('sheath', { gain: 0.9 }),
    reverie: () => {
      sfx('riser', { gain: 0.8, rate: 1.2 });
      sfx('wing', { gain: 0.7, rate: 0.6 });
    },
    sakura: () => {
      sfx('petal', { gain: 0.9, rate: 0.7 });
      sfx('riser', { gain: 0.6, rate: 1.35 });
    },
    demise: () => {
      sfx('rumble', { gain: 1 });
      sfx('riser', { gain: 0.9 });
    },
  };
  // 終末：她抬眼的那一刻。藍光竄起，腳下炸開，花與霜一路被推到庭院邊上
  function gaze(b) {
    gazed = true;
    const { x, z } = cap.root.position;
    roll.crater({ x, z, size: 9, speed: 30, color: '#4d78ff', power: 0.9 });
    roll.roll({ x, z, from: 0.5, reach: 11, speed: 26, tall: 2, color: TONE.demise[0], slabs: 0.6 });
    strikes.dust({ x, z, size: 6, color: '#8ea6d8' });
    strikes.chips({ x, z, kind: 'stone', size: 4, up: 1.6 });
    gust.blow({ x, z, half: PI, reach: 14, power: 3 });
    sfx('boom', { gain: 0.75, rate: 1.25 });
    sfx('salute', { gain: 0.6, rate: 0.6 });
    quake(1.5);
    S.kick = 1.2;
    jolt('player', 2.6, 0.8, 0);
  }

  const ON = {
    art: e => {
      gazed = shut = false;
      beats = 0;
      later = [];
      scars.clear();
      title.show(e.k);
      if (e.k === 'sakura') pane.standby();
      START[e.k]();
    },
    artEnd: () => {
      title.close();
      pane.standby(false);
      scars.shatter(0.02);
    },
    cut4: (e, g) => cut(e, g.boss),
    // 範圍招式掃到的隊友：火花、身體一震
    swept: e => {
      const T = TONE[S.artK] ?? TONE.endgame;
      if (e.last || Math.random() < 0.5)
        clash.hit({ x: e.x, y: 1.25, z: e.z, power: e.last ? 0.7 : 0.35, color: T[0], ember: T[1], dim: 0, kick: 0 });
      jolt(e.who, e.last ? 5 : 2.2, e.last ? 2 : 0.6, (Math.random() - 0.5) * 4);
    },
    // 終末的震波滾到誰腳下
    waved: e => {
      if (e.r === 'dodge') return;
      jolt(e.who, 4, 1.4, 0);
      if (e.who !== 'player') return;
      sfx(e.r === 'guard' ? 'guard' : 'hurt', { gain: 0.9, rate: 0.75 });
      if (e.r === 'guard')
        clash.hit({ x: e.x, y: 1, z: e.z, power: 0.6, color: TONE.demise[0], ember: TONE.demise[1], dim: 0, kick: 0.6 });
      quake(1.1);
    },
    // 櫻滅：右腳重重踏下，地面往前裂開
    stomp: e => {
      roll.crater({ x: e.x, z: e.z, f: e.f, size: 7, speed: 34, color: TONE.sakura[0], power: 0.8 });
      roll.roll({ x: e.x, z: e.z, from: 0.4, reach: 9, speed: 26, tall: 1.1, color: TONE.sakura[0], power: 0.8, slabs: 0.6 });
      strikes.dust({ x: e.x, z: e.z, size: 5 });
      strikes.chips({ x: e.x, z: e.z, kind: 'stone', size: 3.4, up: 1.5 });
      strikes.chips({ x: e.x, z: e.z, kind: 'petal', size: 6, up: 2, color: '#f7bfd0' });
      sfx('boom', { gain: 0.65, rate: 1.45 });
      sfx('thud', { gain: 1, rate: 0.6 });
      quake(1.5);
      if (!flash.calm) S.slow = max(S.slow, 0.18);
    },
    soar: e => {
      roll.crater({ x: e.x, z: e.z, size: 8, speed: 32, color: '#4d78ff', power: 0.9 });
      roll.roll({ x: e.x, z: e.z, from: 0.4, reach: 10, speed: 26, tall: 1.6, color: TONE.demise[0], slabs: 0.9 });
      strikes.dust({ x: e.x, z: e.z, size: 6, color: '#8ea6d8' });
      strikes.chips({ x: e.x, z: e.z, kind: 'stone', size: 4, up: 2.2 });
      sfx('boom', { gain: 0.7, rate: 1.4 });
      sfx('fall', { rate: 0.85 });
      quake(1.5);
    },
    locked: () => {
      sfx('glint', { gain: 0.9, rate: 0.6 });
      sfx('riser', { gain: 1, rate: 1.9 });
    },
    // 越來越近，落地前那一刻最響
    plunge: () => sfx('dive'),
    landed: e => {
      strikes.dust({ x: e.x, z: e.z, size: e.hard ? 3.6 : 1.8 });
      if (!e.hard) return sfx('thud', { gain: 0.4 });
      roll.crater({ x: e.x, z: e.z, size: 2.6, speed: 26, stay: 1.4, bold: true, color: '#f7bfd0', power: 0.6 });
      sfx('thud', { gain: 1, rate: 0.7 });
      quake(1.1);
    },
  };
  // 終末在天上的時候：心跳越來越快
  const HEART = [0.35, 0.78, 1.14, 1.44, 1.68, 1.88];

  return {
    ON,
    // 這一格畫完了：畫面要碎的時候，在這裡拍下來
    painted(renderer) {
      if (cold) this.warm(renderer);
      pane.painted(renderer, S.camera);
    },
    // 圖全部載完的那一刻就先送進顯示卡，不等到第一次出招才送
    warm(renderer) {
      if (!cold || ![pane, scars].every(o => o.ready)) return;
      cold = false;
      for (const o of [pane, scars]) o.warm(renderer);
    },
    update(dt, g) {
      clock += dt;
      const b = g.boss,
        M = CFG.moves,
        q = b.state === 'art' ? b.art : null;
      if (q) S.artK = q.k;
      for (const o of later) o.t -= dt;
      for (const o of later.filter(o => o.t <= 0)) o.f();
      later = later.filter(o => o.t > 0);
      scars.update(dt);
      pane.update(dt);
      // 櫻滅：她蹬地的那一刻，整個畫面黑掉，只剩彈反的亮圈
      if (q?.k === 'sakura' && !shut && q.t > M.sakura.strings.at(-1)[0] - 0.4) {
        shut = true;
        pane.dark(1);
        title.hush(true);
        sfx('heart', { gain: 1 });
      }
      if (q?.k === 'demise' && !gazed && q.t >= GAZED) gaze(b);
      while (q?.k === 'demise' && beats < HEART.length && q.t > CFG.moves.demise.rise + HEART[beats]) {
        sfx('heart', { gain: 0.8 + beats * 0.08, rate: 1 + beats * 0.05 });
        S.beat = 1;
        beats++;
      }
      const last = q ? hitsOf(q.k).at(-1).t : 0;
      // 劍氣：起手時纏上來，最後一擊之後散掉。劍收在鞘裡或背後的時候先熄
      if (q && !g.over) {
        const blue = q.k === 'demise',
          stowed =
            (q.k === 'sakura' && q.t > M.sakura.stomp - 0.3 && q.t < last - 0.05) ||
            (blue && q.t > M.demise.rise + 0.3 && q.t < last - 0.2),
          // 抬眼之後的藍光又高又寬，把整個人襯出來
          surge = blue ? smooth((q.t - GAZED) / 0.15) * (1 - smooth((q.t - 1.45) / 0.3)) : 0;
        aura.burn({
          want: stowed ? 0.12 : blue ? smooth((q.t - GAZED + 0.05) / 0.12) : smooth(q.t / 0.7),
          tone: TONE[q.k],
          motes: q.k === 'sakura' ? 'petal' : 'light',
          power: { demise: 1.25, reverie: 1.05, endgame: 0.85 }[q.k] ?? 0.65,
          wide: ({ demise: 0.34, reverie: 0.3 }[q.k] ?? 0.22) + 0.5 * surge,
          over: 0.9 * surge,
        });
      }
      // 終末：天上的星、落點的圈、墜落時的拖尾
      const sky = q?.k === 'demise' && q.t >= M.demise.rise && q.mark,
        fall = last - M.demise.drop;
      shock += dt / 0.5;
      mark.visible = !!sky || shock < 1;
      if (mark.visible) {
        const m = mark.material.uniforms;
        m.uT.value = clock;
        m.uShock.value = shock;
        m.uR.value = M.demise.last.reach;
        m.uK.value = sky ? smooth((q.t - M.demise.rise - 0.1) / 0.4) : 0;
        if (sky) {
          mark.position.set(q.mark.x, 0.045, q.mark.z);
          m.uP.value = clamp((q.t - M.demise.rise) / (last - M.demise.rise));
          m.uLock.value = q.t > M.demise.lock ? 1 : 0;
        }
      }
      // 她翻身時 root 會繞著腰轉，所以光跟著胸口
      const at = cap.bones.Chest.getWorldPosition(heart);
      star.visible = night.visible = !!sky && q.t < last - 0.06 && at.y > 2.6;
      if (star.visible) {
        const c = S.camera,
          near = smooth((q.t - fall) / M.demise.drop),
          k = smooth((q.t - M.demise.rise - 0.2) / 0.45) * (flash.calm ? 0.6 : 1);
        // 光在她背後：蓋在身上的話，衝下來時只看得到一團白
        star.position
          .copy(at)
          .sub(S.eyeAt ?? c.position)
          .setLength(1.7)
          .add(at);
        star.quaternion.copy(c.quaternion);
        // 落點停住之後越來越亮，衝下來時整個漲開
        // 她就在頭頂，光收小一點才看得到人；衝下來時整個漲開
        star.scale.setScalar(5 + 2 * smooth((q.t - M.demise.lock + 0.3) / 0.4) + 2.4 * near);
        star.material.uniforms.uT.value = clock;
        star.material.uniforms.uK.value = k * (0.7 + 0.5 * smooth((q.t - M.demise.lock) / 0.3) - 0.35 * near);
        night.position.copy(star.position).sub(c.position).multiplyScalar(1.12).add(c.position);
        night.quaternion.copy(c.quaternion);
        night.scale.set(46, 30, 1);
        night.material.uniforms.uK.value = k * (1 - 0.6 * near);
        night.material.uniforms.uNear.value = smooth((q.t - M.demise.rise - 0.5) / 1.2);
      }
      trail.visible = !!sky && q.t > fall;
      if (trail.visible) {
        const m = trail.material.uniforms,
          c = at;
        // 從腳後面拖出去，不蓋住人
        was
          .set(q.mark.x + sin(q.way) * M.demise.far, M.demise.high + 2.4, q.mark.z + cos(q.way) * M.demise.far)
          .sub(c)
          .normalize();
        tail.copy(c).addScaledVector(was, 0.9);
        m.uA.value.copy(tail);
        m.uB.value.copy(tail).addScaledVector(was, 8.5);
        m.uT.value = clock * 1.6;
        m.uK.value = smooth((q.t - fall) / 0.12) * (1 - smooth((q.t - last) / 0.1)) * (flash.calm ? 0.6 : 1.1);
        m.uW.value = 0.8;
        m.uC.value.set(TONE.demise[0]);
        m.uD.value.set(TONE.demise[1]);
      }
      for (const w of waves) {
        if (!w.visible) continue;
        w.material.uniforms.uT.value += dt;
        w.visible = w.material.uniforms.uT.value < 0.62;
      }
      // 壓迫感：她在天上的時候四周暗下來，地面開始震
      const dark = sky ? smooth((q.t - M.demise.rise) / 0.7) * (1 - smooth((q.t - last + 0.08) / 0.1)) : 0;
      // 只在有變化的時候碰 DOM；十三劍也用同一層，收掉之後要還給它
      const shade = Math.round(dark * 30) / 30;
      if (dusk && shade !== shown) {
        shown = shade;
        dusk.hidden = !shade;
        dusk.style.opacity = (0.72 * shade).toFixed(2);
      }
      if (sky && q.t > M.demise.rise + 0.5 && q.t < last && !flash.calm)
        S.quake = max(S.quake, 0.22 + 0.62 * ((q.t - M.demise.rise) / (last - M.demise.rise)) ** 2);
    },
    clear() {
      trail.visible = false;
      shock = 9;
      later = [];
      scars.clear();
      pane.clear();
      title.clear();
      if (dusk && shown) dusk.hidden = true;
      shown = 0;
      for (const o of all) o.visible = false;
    },
    dispose() {
      scars.dispose();
      pane.dispose();
      title.dispose();
      for (const o of all) {
        o.removeFromParent();
        o.geometry.dispose();
        o.material.dispose();
      }
    },
  };
}
