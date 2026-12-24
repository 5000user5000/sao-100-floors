// 雫（第十三劍）落下的那一刻。層主 2026-12-24：十三劍的特效，尤其是最後一劍，還可以再加強。
// 以前落劍時大花刃直接消失，只剩一道從側面看的細線。現在照名字做成四拍：
//   凝：花刃與光收成劍尖上的一滴，四周暗下來，花瓣停住
//   落：那一滴跟著劍落到地上，光像水面一樣往外盪開，走到哪，地上的花就在哪裡掀起來（花在 flower-fall.mjs）
//   開：她背後開出一朵極光的櫻花。有人接下才開滿；沒有人接，只開一半就謝
//   謝：從瓣尖往裡散，散掉的地方落下真的花瓣
// 光是細根線裡儲存的極光，不是魔法。一團團的光，沒有直線、沒有亮邊、沒有霓虹圈（層主說過兩次：極光不要線條感）。規則在 finale.mjs，這裡只讀。
import * as THREE from 'three';
import { sin, cos, min, max, smooth, ease, clamp } from '../../core/math.mjs';

export const RUN = { far: 36, rate: 1.7 }; // 漣漪：最遠幾公尺、多快。t 秒時走到 far × (1 − e^(−rate·t))，flower-fall.mjs 掀花的時間照同一條
const u = v => ({ value: v }),
  LIGHT = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending };
const NOISE = `float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }`;

// 一滴：劍尖上的水滴與它的光暈；落地的瞬間同一片放大成一團光
const DROP_V = `uniform vec3 uAt; uniform float uS; varying vec2 vP;
  void main(){ vP = position.xy * 2.; vec4 c = viewMatrix * vec4(uAt, 1.); c.xyz -= normalize(c.xyz) * .4; c.xy += position.xy * uS; gl_Position = projectionMatrix * c; }`;
const DROP_F = `uniform float uA, uBody, uS; varying vec2 vP;
  void main(){ float r = length(vP); if (r > 1.) discard; float w = 1. - r; vec2 q = vP * uS * .5 / .15; float up = clamp((q.y + .2) / 2.3, 0., 1.); q.x /= max(.04, (1. - up) * (1. - up * .55)); q.y = q.y > 0. ? q.y * .46 : q.y;
    float d = length(q), body = smoothstep(1., .62, d) * uBody, shine = exp(-dot(q - vec2(-.3, .1), q - vec2(-.3, .1)) * 9.) * uBody, halo = w * w * w * w; vec3 c = mix(vec3(.38, .28, 1.), vec3(1., .46, .74), smoothstep(.15, .8, w)); c = mix(c, vec3(1., .86, .94), smoothstep(.8, 1., w));
    gl_FragColor = vec4(c * halo * uA + (vec3(1., .74, .88) * body * .9 + vec3(1.) * shine) * min(1., uA * 1.4), 1.); }`;

// 盪開的光：貼著地面的一圈，寬好幾公尺，裡外都慢慢淡掉。有人接下時，那個人背後空出一條路，什麼都沒有掃到
const GAP = `uniform vec3 uO, uDir; uniform vec4 uCut; float gap(vec2 q){ q -= uO.xz; float al = dot(q, uDir.xz), la = abs(dot(q, vec2(uDir.z, -uDir.x))); return uCut.z * smoothstep(uCut.w - .3, uCut.w + 1.6, al) * smoothstep(2.2 + .2 * al, .4 + .1 * al, la); }`;
const WAVE_V = `attribute float aI; uniform float uT, uFar, uWide, uStep; varying vec2 vU, vG; varying float vR, vGap, vI; ${GAP}
  void main(){ float a = uv.x * 6.283185, t = max(0., uT - aI * uStep), R = uFar * (1. - exp(-${RUN.rate.toFixed(2)} * t)), w = uWide * mix(.35, 1., smoothstep(0., uFar * .5, R)), r = max(0., R - (1. - uv.y) * w);
    vec3 p = uO + vec3(sin(a) * r, .035 + .004 * aI, cos(a) * r); vGap = gap(p.xz); vU = uv; vG = p.xz; vR = R; vI = aI; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); if (t <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`;
const WAVE_F = `uniform float uA, uT, uFar; varying vec2 vU, vG; varying float vR, vGap, vI; ${NOISE}
  void main(){ float v = vU.y, z = n(vG * .42 + uT * .35) * .62 + n(vG * 1.15 - uT * .5) * .38, band = smoothstep(0., .62, v) * smoothstep(1., .55 + .25 * z, v);
    vec3 c = mix(vec3(.16, .40, 1.), vec3(.62, .32, 1.), smoothstep(.1, .45, v + (z - .5) * .4)); c = mix(c, vec3(1., .48, .74), smoothstep(.4, .85, v + (z - .5) * .5));
    gl_FragColor = vec4(c * band * (.2 + 1.1 * z * z) * (1. - .35 * vI) * smoothstep(.82, .3, vR / uFar) * smoothstep(.6, 5., vR + 5. - min(5., uFar * .3)) * (1. - vGap) * smoothstep(35., 29., length(vG)) * uA, 1.); }`;
// 貼著地面往外滾的光霧：一團一團，跟著那一圈走
const MIST_V = `attribute vec4 aR; uniform float uT, uFar; varying vec2 vP; varying float vA, vS; ${GAP}
  void main(){ float t = max(0., uT - .05 * aR.y), R = uFar * (1. - exp(-${RUN.rate.toFixed(2)} * t)) * (.8 + .16 * aR.z), a = aR.x * 6.283185, s = mix(1.1, 5.4, smoothstep(0., .8, t)) * (.75 + .5 * aR.w); vec3 p = uO + vec3(sin(a) * R, s * .2, cos(a) * R);
    vA = smoothstep(0., .08, t) * smoothstep(1.15, .3, t) * (1. - gap(p.xz)) * smoothstep(33., 27., length(p.xz)); vS = aR.w; vP = position.xy * 2.; vec4 c = viewMatrix * vec4(p, 1.); vA *= smoothstep(1.2, 5., -c.z); c.xy += position.xy * s * vec2(1.5, 1.); gl_Position = projectionMatrix * c; if (vA < .01) gl_Position = vec4(2., 2., 2., 1.); }`;
const MIST_F = `uniform float uA, uT; varying vec2 vP; varying float vA, vS; ${NOISE}
  void main(){ float z = n(vP * 1.6 + vS * 31. + uT * .5), d = length(vP) + (z - .5) * .7, a = smoothstep(1., .0, d); vec3 c = mix(vec3(.24, .40, 1.), vec3(1., .44, .72), smoothstep(.2, .8, vS + (z - .5) * .6)); gl_FragColor = vec4(c * a * a * vA * uA, 1.); }`;

// 極光的櫻花：五片，一片接一片打開。q 以花心為原點、花瓣長 1。花瓣裡是光幕那種一摺一摺的厚薄；外緣、瓣尖的缺口都是柔的
const BLOOM_V = `varying vec2 vQ; void main(){ vQ = position.xy * 2.9; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const BLOOM_F = phone => `uniform float uT, uOpen, uGone, uA; varying vec2 vQ; ${NOISE}
  float blossom(vec2 q, float turn, out vec3 c){ float r = length(q), S = 1.2566371, th = atan(q.x, q.y) + turn, id = floor(th / S + .5), k = th - id * S, op = smoothstep(0., 1., clamp(uOpen * 1.45 - .11 * mod(id + 5., 5.), 0., 1.));
    k /= mix(.36, 1., op); float edge = (.30 + .70 * pow(max(0., cos(min(1.57, abs(k) * 2.42))), .52) - .17 * exp(-k * k / .0075)) * mix(.2, 1., op);
    vec2 g = r * vec2(sin(k), cos(k)); float fold = n(vec2(g.x * 4.2 + id * 7.3, g.y * 1.7 - uT * .22)), fine = n(vec2(g.x * 8.5 + id * 3.1, g.y * 3.6 + uT * .15)), soft = .13 + .17 * fold, body = smoothstep(edge, edge - soft, r) * step(abs(k), .63 + .02 * step(1., op));
    float lit = (.22 + 1.05 * fold * fold + .3 * fine) * smoothstep(.0, .26, r) * (.72 + .5 * smoothstep(edge * .35, edge * .8, r));
    c = mix(vec3(1., .78, .87), vec3(1., .40, .66), smoothstep(.12, .5, r)); c = mix(c, vec3(.50, .28, 1.), smoothstep(.42, .92, r + (fold - .5) * .45)); c = mix(c, vec3(.14, .74, .92), smoothstep(.66, 1.02, r + (fine - .5) * .5) * .6);
    return body * lit * op; }
  void main(){ float r = length(vQ); if (r > 1.42) discard; float breath = 1. + .012 * sin(uT * 1.7), eat = uGone * 1.8, left = smoothstep(eat - .5, eat, (1.15 - r) * .7 + .6 * n(vQ * 2.6 + vec2(0., uT * .25))); if (left < .004) discard;
    vec2 q = vQ / breath; q.y += uGone * (.1 + .35 * n(vQ * vec2(3.4, 1.2) + 7.)); vec3 c, d; float a = blossom(q, .55 * (1. - uOpen), c); vec3 o = c * a;
    ${phone ? '' : 'float b = blossom(q * .72, .6283 - .35 * (1. - uOpen), d); o += d * b * .34 * (1. - .75 * min(1., a * 1.4));'}
    float S = 1.2566371, th = atan(q.x, q.y), m = th / (S / 3.), ring = .19 + .075 * mod(floor(m), 2.), e = (fract(m) - .5) * (S / 3.) * r, w = length(vec2(r - ring * uOpen, e)); o += vec3(1., .86, .72) * exp(-w * w / .00042) * .9 * uOpen + vec3(1., .72, .84) * exp(-r * r * 34.) * .75 * uOpen;
    gl_FragColor = vec4(o * left * uA * (1. - .4 * uGone), 1.); }`;

export function createLastDrop({ root, camera, phone = false, flash }) {
  const all = [],
    add = (geo, uniforms, vertexShader, fragmentShader, name, order) => {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...LIGHT, uniforms, vertexShader, fragmentShader }));
      Object.assign(m, { name, visible: false, frustumCulled: false, renderOrder: order });
      root.add(m);
      all.push(m);
      return m;
    },
    // 盪開的光共用一片；光霧一次畫完
    band = new THREE.PlaneGeometry(1, 1, phone ? 48 : 80, 3),
    rings = new THREE.InstancedBufferGeometry();
  rings.index = band.index;
  for (const k of ['position', 'uv']) rings.setAttribute(k, band.attributes[k]);
  rings.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array([0, 1, 2]), 1));
  rings.instanceCount = 3;
  const quad = new THREE.PlaneGeometry(1, 1),
    PUFFS = phone ? 18 : 40,
    puffs = new THREE.InstancedBufferGeometry();
  puffs.index = quad.index;
  puffs.setAttribute('position', quad.attributes.position);
  puffs.setAttribute(
    'aR',
    new THREE.InstancedBufferAttribute(
      new Float32Array(PUFFS * 4).map((_, i) => (i % 4 ? Math.random() : ((i >> 2) + 0.8 * Math.random()) / PUFFS)),
      4,
    ),
  );
  puffs.instanceCount = PUFFS;
  const CUT = u(new THREE.Vector4(0, 0, 0, 99)),
    OUT = u(new THREE.Vector3()),
    WAY = u(new THREE.Vector3(0, 0, 1)),
    TIME = u(0),
    drop = add(quad, { uAt: u(new THREE.Vector3()), uS: u(1), uA: u(0), uBody: u(1) }, DROP_V, DROP_F, 'xiii-drop', 6),
    wave = add(
      rings,
      { uT: TIME, uFar: u(RUN.far), uWide: u(9), uStep: u(0.17), uO: OUT, uDir: WAY, uCut: CUT, uA: u(0) },
      WAVE_V,
      WAVE_F,
      'xiii-wave',
      3,
    ),
    mist = add(puffs, { uT: TIME, uFar: u(RUN.far), uO: OUT, uDir: WAY, uCut: CUT, uA: u(0) }, MIST_V, MIST_F, 'xiii-mist', 3),
    bloom = add(quad, { uT: u(0), uOpen: u(0), uGone: u(0), uA: u(0) }, BLOOM_V, BLOOM_F(phone), 'xiii-bloom', 2),
    D = drop.material.uniforms,
    W = wave.material.uniforms,
    B = bloom.material.uniforms;
  // since：落劍後幾秒，負的是還沒落。full：有人接下。size：花瓣長幾公尺
  let since = -1,
    full = false,
    size = 0,
    held = 0,
    // 花開在她背後的哪個方向：從鏡頭看過去正好在她身後
    turn = 0;
  const her = new THREE.Vector3();
  const calm = () => (flash.calm ? 0.45 : 1);

  // 花開在她背後，離牆太近就靠近一點、小一點，從鏡頭看過去的大小差不多
  const seen = () => Math.atan2(camera.position.x - her.x, camera.position.z - her.z);
  function plant() {
    const s = -sin(turn),
      c = -cos(turn),
      along = her.x * s + her.z * c,
      room = -along + Math.sqrt(max(0, along * along - (her.x ** 2 + her.z ** 2) + 32 * 32)),
      away = clamp(room, 3, 9);
    size = (away + 5.6) * (full ? 0.34 : 0.28);
    bloom.position.set(her.x + s * away, 0.7 + size * 0.62, her.z + c * away);
    bloom.rotation.set(0, turn, 0);
    bloom.scale.setScalar(size * 2.9);
  }
  return {
    // 花開在哪裡、多大：散掉的花瓣從那裡落下來
    get bloom() {
      return { at: bloom.position, size };
    },
    // 光有多亮（0～1），她身上與地面的光照著走
    get light() {
      return since < 0 ? held * 0.5 : max(0, 1 - since / 0.5) + 0.35 * B.uOpen.value * (1 - B.uGone.value);
    },
    // 凝成一滴：k 是凝了幾成，at 是劍尖
    hold(k, at) {
      held = k;
      since = -1;
      D.uAt.value.copy(at);
      D.uBody.value = smooth((k - 0.35) / 0.5);
      D.uS.value = 1.2 + 1.1 * k;
      D.uA.value = smooth(k / 0.7) * calm();
      drop.visible = k > 0.01;
    },
    // 落地。hit：接下的人站在哪裡；沒有人接就是 null
    fall(x, z, f, hit) {
      since = held = 0;
      full = !!hit;
      const ox = x + sin(f) * 1.5,
        oz = z + cos(f) * 1.5;
      D.uAt.value.set(ox, 0.45, oz);
      OUT.value.set(ox, 0, oz);
      WAY.value.set(sin(f), 0, cos(f));
      CUT.value.set(0, 0, hit ? 1 : 0, hit ? max(0.4, Math.hypot(hit.x - ox, hit.z - oz)) : 99);
      W.uFar.value = RUN.far;
      W.uWide.value = 11;
      W.uStep.value = 0.2;
      rings.instanceCount = 2;
      her.set(x, 0, z);
      turn = seen();
      plant();
    },
    // 小漣漪（搖籃曲）：一圈接一圈，慢慢盪開
    ripple(x, z, far, step) {
      since = -1;
      OUT.value.set(x, 0, z);
      CUT.value.set(0, 0, 0, 99);
      W.uFar.value = far;
      W.uWide.value = far * 0.3;
      W.uStep.value = step;
      TIME.value = 0.001;
      W.uA.value = 1.1 * calm();
      rings.instanceCount = 3;
      wave.visible = true;
    },
    update(dt) {
      if (since < 0) {
        // 小漣漪自己走完
        if (wave.visible) {
          TIME.value += dt;
          if (TIME.value > 2.4) wave.visible = false;
        }
        if (!held) drop.visible = false;
        return;
      }
      since += dt;
      const t = since,
        k = calm();
      // 落地的光：一下亮起，半秒內收掉
      const gone = clamp(t / (flash.calm ? 0.7 : 0.42));
      D.uBody.value = 0;
      D.uS.value = 3.5 + 8.5 * (1 - (1 - gone) ** 3);
      D.uA.value = (1 - gone) ** 2 * 0.85 * k;
      drop.visible = gone < 1;
      TIME.value = t;
      W.uA.value = 1.15 * k * smooth(t / 0.06) * (1 - smooth((t - 1) / 0.9));
      mist.material.uniforms.uA.value = 0.62 * k;
      wave.visible = t < 1.9;
      mist.visible = t < 1.25;
      // 花：馬上開始開，開滿約 0.8 秒。接下的停 1.5 秒再謝；沒有人接的開到一半就謝，讓她把劍收回去
      const slow = flash.calm ? 1.5 : 1,
        open = smooth((t - 0.05) / ((full ? 0.85 : 0.5) * slow));
      // 落劍之後鏡頭還在移動：花慢慢跟到她正後方，之後就不動
      const off = Math.atan2(sin(seen() - turn), cos(seen() - turn));
      turn += off * ease(3 * (1 - smooth((t - 0.7) / 0.6)), dt);
      plant();
      B.uT.value += dt;
      B.uOpen.value = full ? open : open * 0.7;
      B.uGone.value = clamp(full ? (t - 2.1) / 2.1 : (t - 0.7) / 0.6);
      B.uA.value = (full ? 1 : 0.8) * smooth((t - 0.04) / 0.25) * (flash.calm ? 0.6 : 1);
      bloom.visible = t > 0.04 && B.uGone.value < 1;
      if (t > 4.4) since = -1;
    },
    clear() {
      since = -1;
      held = 0;
      for (const m of all) m.visible = false;
      B.uOpen.value = 0;
      B.uGone.value = 0;
    },
    dispose() {
      for (const m of all) {
        m.removeFromParent();
        m.material.dispose();
      }
      quad.dispose();
      band.dispose();
      rings.dispose();
      puffs.dispose();
    },
  };
}
export const passes = r => -Math.log(1 - min(0.999, r / RUN.far)) / RUN.rate; // 漣漪幾秒後走到 r 公尺（和著色器裡的同一條式子，給測試核對）
