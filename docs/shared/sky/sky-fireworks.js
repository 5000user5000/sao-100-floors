/**
 * SAO 100 Floors — Aincrad Shared Sky · New Year fireworks（共用天空：跨年煙火）
 *
 * Ten minutes of fireworks all round the far sky, from the tower's midnight (UTC+9) on New Year's Day,
 * every year. sky-render.js imports this file only from five minutes before, so at any other time nothing
 * here is downloaded, allocated or drawn.
 *
 * It follows the real time (Date.now), not the floor's tower clock. The whole show is worked out from the
 * year alone, so every floor sees the same burst in the same direction at the same moment. Everything is
 * drawn at infinity on the far plane: the floor's terrain and buildings stay in front of it. No light is
 * cast on the floor, no image, model or sound is loaded.
 */

import { jstToMs, mulberry32, OBSERVER } from './sky-core.js';

const D2R = Math.PI / 180;
export const SHOW_S = 600;
const PEONY = 0, CHRYS = 1, WILLOW = 2, RING = 3;

// linear light, over 1 so the brightest part stays bright after tone mapping
const RED = [2.6, 0.2, 0.12], GOLD = [2.3, 1.2, 0.32], GREEN = [0.25, 2.1, 0.42], BLUE = [0.22, 0.6, 3.0], VIOLET = [1.35, 0.3, 2.7],
  WHITE = [1.8, 1.8, 1.9], PINK = [2.6, 0.42, 1.05], CYAN = [0.15, 1.7, 2.1], EMBER = [1.5, 0.55, 0.14];

// drag (1/s), fall (radii/s²), trail (s), life (s) of each kind
const KIND = [
  { drag: 2.6, fall: 0.11, trail: 0.42, life: [2.3, 2.8] },
  { drag: 2.3, fall: 0.11, trail: 0.70, life: [2.8, 3.4] },
  { drag: 1.7, fall: 0.17, trail: 1.25, life: [4.4, 5.4] },
  { drag: 2.8, fall: 0.09, trail: 0.30, life: [2.3, 2.7] }
];

export const STYLES = {
  // 甲：中等大小的彩色圓花
  a: { sites: 9, radius: [6, 9.5], el: [16, 28], every: [2.8, 4.6], kinds: [PEONY, PEONY, PEONY, CHRYS], stars: 1.35, max: 20,
    pairs: [[RED, GOLD], [GOLD, RED], [GREEN, CYAN], [BLUE, VIOLET], [VIOLET, PINK], [PINK, GOLD]] },
  // 乙：大輪金色垂柳
  b: { sites: 6, radius: [13, 17.5], el: [24, 36], every: [3.4, 5.2], kinds: [WILLOW, WILLOW, CHRYS], stars: 1.3, max: 16,
    pairs: [[GOLD, EMBER], [GOLD, EMBER], [GOLD, RED], [WHITE, GOLD]] },
  // 丙：大小混合、各種形狀和顏色
  c: { sites: 8, radius: [6.5, 15], el: [17, 34], every: [2.4, 3.9], kinds: [PEONY, CHRYS, RING, CHRYS, WILLOW], stars: 1.25, max: 20,
    pairs: [[RED, GOLD], [GOLD, EMBER], [GREEN, GOLD], [BLUE, PINK], [VIOLET, CYAN], [PINK, WHITE], [CYAN, BLUE]] }
};

/** The New Year's midnight (UTC+9) nearest to `ms`. */
export function newYearMs(ms) {
  const y = new Date(ms + OBSERVER.tzHours * 3600000 + 183 * 86400000).getUTCFullYear();
  return jstToMs(y, 1, 1);
}

/** The show of one year: every shell in the order it is launched, times in seconds after midnight. */
export function showOf(year, S) {
  const r = mulberry32(year * 7919 + S.sites), mix = ([a, b], x = r()) => a + (b - a) * x, pick = (l) => l[Math.floor(r() * l.length) % l.length];
  const shells = [], turn = 360 * r();
  const add = (site, t, big = 0) => {
    const kind = pick(S.kinds), size = Math.max(big, r()), [colA, colB] = pick(S.pairs), K = KIND[kind];
    shells.push({
      burst: t, lift: mix([1.6, 2.3]), life: mix(K.life), kind, colA, colB, seed: r(), lean: 0.12 * (r() - 0.5),
      az: turn + (site + 0.62 * (r() - 0.5)) * 360 / S.sites,
      radius: mix(S.radius, kind === WILLOW ? 0.5 + 0.5 * size : size), el: mix(S.el, 0.65 * size + 0.35 * r())
    });
  };
  for (let site = 0; site < S.sites; site++) {
    add(site, 0, 1);                                        // midnight itself: every site at once
    for (let t = 1.8 + 1.6 * r(); t < SHOW_S - 6;) {
      add(site, t);
      // quick in the first and the last minute, with breaths in between
      const busy = t < 60 || t > SHOW_S - 50 ? 0.75 : 1 + 0.5 * Math.sin(t / 47 + 1) ** 2;
      t += mix(S.every) * busy;
    }
    add(site, SHOW_S - 3, 1);
  }
  shells.sort((p, q) => p.burst - p.lift - q.burst + q.lift);
  const freeAt = new Array(S.max).fill(-1e9);               // each keeps one slot of the geometry from launch to end
  return shells.filter((s) => {
    const from = s.burst - s.lift, k = freeAt.findIndex((t) => t <= from);
    if (k < 0) return false;
    s.slot = k; freeAt[k] = s.burst + s.life + 0.1;
    return true;
  });
}

const VERT = (max) => /* glsl */ `
attribute vec4 aStar;    // direction in the ball (unit), w: 0 star, 1 the rising shell, 2 the glow
attribute vec4 aRnd;
attribute float aSlot;
uniform vec4 uDir[${max}];    // xyz where it bursts, w seconds since the burst (negative: still rising)
uniform vec4 uShape[${max}];  // radius (tangent), life, drag, fall
uniform vec4 uLook[${max}];   // kind, seed, trail, brightness (0: nothing in this slot)
uniform vec4 uColA[${max}];   // w: seconds of the rise
uniform vec4 uColB[${max}];   // w: sideways lean of the rise
uniform vec2 uViewport;
uniform float uPxScale;
varying vec2 vQ;
varying vec3 vCol;
varying float vGlow;

void main() {
  int k = int(aSlot + 0.5);
  vec4 D = uDir[k], S = uShape[k], L = uLook[k];
  float t = D.w, R = S.x, life = S.y * (0.82 + 0.18 * aRnd.x), along = uv.y;      // along: 0 head … 1 the trail's end
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vQ = vec2(uv.x, along); vCol = vec3(0.0); vGlow = 0.0;
  if (L.w <= 0.0) return;
  vec3 right = normalize(cross(D.xyz, vec3(0.0, 1.0, 0.0))), up = cross(right, D.xyz);
  mat4 M = projectionMatrix * mat4(mat3(viewMatrix));
  float pxPerRad = projectionMatrix[1][1] * uViewport.y;

  if (aStar.w > 1.5) {                                   // a soft glow over the whole burst
    if (t < 0.0 || t > life) return;
    vec2 q = vec2(uv.x, along * 2.0 - 1.0) * R * 1.5;
    gl_Position = M * vec4((D.xyz + right * q.x + up * q.y) * 100.0, 1.0);
    gl_Position.z = gl_Position.w;
    vQ = vec2(uv.x, along * 2.0 - 1.0); vGlow = 1.0;
    vCol = mix(uColA[k].rgb, vec3(1.0), 0.35) * L.w * smoothstep(0.0, 0.1, t) * (0.05 * exp(-t * 3.0) + 0.014 * (1.0 - smoothstep(0.3, 0.9, t / life)));
    return;
  }

  vec2 p[2]; float bright, w; vec3 col;
  if (aStar.w > 0.5) {                                   // the shell on its way up, slowing as it climbs
    float rise = uColA[k].w;
    if (t > 0.12) return;
    for (int i = 0; i < 2; i++) {
      float q = clamp(-(t - (along + float(i) * 0.05) * 0.55) / rise, 0.0, 1.0);
      p[i] = vec2(uColB[k].w * q, -D.y / max(length(D.xz), 0.05) * q * q);
    }
    bright = 0.55 * (1.0 - along) * (1.0 - along) * smoothstep(-rise, -rise + 0.3, t) * (1.0 - smoothstep(-0.25, 0.1, t));
    col = vec3(2.0, 1.15, 0.5); w = 0.0011;
  } else {
    if (t < 0.0 || t > life) return;
    float a = L.y * 6.2832, reach = 0.93 + 0.07 * aRnd.y, inner = 0.0;
    vec3 d = aStar.xyz;
    if (L.x > 2.5 && aRnd.w > 0.3) {                     // a ring, tilted
      float h = aRnd.z * 6.2832; d = vec3(cos(h), sin(h) * (0.25 + 0.5 * L.y), 0.0); reach = 1.0;
    } else if (L.x < 1.5 ? aRnd.w < 0.2 * step(0.35, L.y) : L.x > 2.5) { reach *= 0.45; inner = 1.0; }   // a second colour at the heart
    d.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * d.xy;
    for (int i = 0; i < 2; i++) {
      float s = max(t - (along + float(i) * 0.05) * L.z, 0.0), e = (1.0 - exp(-S.z * s));
      p[i] = R * (d.xy * reach * e - vec2(0.0, S.w * (s - e / S.z)));
    }
    float x = t / life, lag = max(t - along * L.z, 0.0) / life;
    vec3 A = uColA[k].rgb, B = uColB[k].rgb;
    col = inner > 0.5 ? B : mix(A, B, smoothstep(0.4, 0.62, x));
    col = mix(col, vec3(1.5, 0.62, 0.18), smoothstep(0.0, 0.5, along) * step(0.5, L.x) * step(L.x, 2.5) * 0.75);    // embers left behind
    col = mix(col, vec3(1.9), 0.45 * exp(-t * 7.0) * (1.0 - along));                                             // white-hot at first
    float fade = 1.0 - smoothstep(0.55, 1.0, x);
    bright = smoothstep(0.0, 0.12, t) * fade * pow(1.0 - along, L.x > 1.5 && L.x < 2.5 ? 1.2 : 1.7) * (1.15 + 0.9 * exp(-t * 3.0));
    if (L.x > 1.5 && L.x < 2.5) bright *= 0.62 + 0.38 * sin(t * (17.0 + 9.0 * aRnd.x) + aRnd.z * 40.0) * smoothstep(0.3, 0.6, x);
    w = max(R * 0.0095, 0.0014) * (1.0 - 0.5 * along);
  }
  vec4 c0 = M * vec4((D.xyz + right * p[0].x + up * p[0].y) * 100.0, 1.0);
  vec4 c1 = M * vec4((D.xyz + right * p[1].x + up * p[1].y) * 100.0, 1.0);
  if (c0.w <= 0.0 || c1.w <= 0.0) return;
  vec2 s0 = c0.xy / c0.w * uViewport, s1 = c1.xy / c1.w * uViewport, dir = s0 - s1;
  float len = length(dir);
  dir = len > 1e-3 ? dir / len : vec2(0.0, 1.0);
  float want = w * pxPerRad, half_ = max(want, 1.35 * uPxScale);
  s0 += vec2(-dir.y, dir.x) * uv.x * half_ + dir * half_ * (along < 0.01 ? 1.0 : 0.0);
  gl_Position = vec4(s0 / uViewport * c0.w, c0.w, c0.w);
  vCol = col * bright * L.w * min(1.0, 0.35 + 0.65 * want / half_);        // thinner than a pixel: dimmer, not wider
}
`;
const FRAG = /* glsl */ `
varying vec2 vQ;
varying vec3 vCol;
varying float vGlow;
void main() {
  float k = vGlow > 0.5 ? max(exp(-dot(vQ, vQ) * 4.0) - 0.0183, 0.0) : exp(-vQ.x * vQ.x * 3.5);
  gl_FragColor = vec4(vCol * k, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const STARS = { high: 110, medium: 90, low: 60, mobile: 48, minimal: 36 }, SEG = 4;

/**
 * The fireworks for one AincradSky (called by sky-render.js; THREE is the floor's own three.js).
 * Returns { mesh, update(ms), hide(), dispose() }.
 */
export function createFireworks(THREE, sky, style = 'b') {
  const S = STYLES[style];
  let tier;
  function build() {
    tier = sky.qualityName;
    const n = Math.round((STARS[tier] || 60) * S.stars), per = n + 2, count = S.max * per, r = mulberry32(20270101);
    const geo = new THREE.InstancedBufferGeometry(), uv = [], idx = [];
    for (let i = 0; i <= SEG; i++) { uv.push(-1, i / SEG, 1, i / SEG); if (i < SEG) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
    // every position is 0: a pass that draws the scene with a material of its own (depth, normals) gets nothing
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 1) * 6), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    geo.setIndex(idx);
    const star = new Float32Array(count * 4), rnd = new Float32Array(count * 4), slot = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const j = i % per, y = 1 - 2 * (j + 0.5) / n + 0.12 * (r() - 0.5), h = j * 2.39996 + 0.25 * r(), q = Math.sqrt(Math.max(0, 1 - y * y));
      star.set(j < n ? [q * Math.cos(h), Math.max(-1, Math.min(1, y)), q * Math.sin(h), 0] : [0, 0, 0, j - n + 1], i * 4);
      rnd.set([r(), r(), r(), r()], i * 4);
      slot[i] = Math.floor(i / per);
    }
    geo.setAttribute('aStar', new THREE.InstancedBufferAttribute(star, 4));
    geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 4));
    geo.setAttribute('aSlot', new THREE.InstancedBufferAttribute(slot, 1));
    geo.instanceCount = count;
    return geo;
  }
  const V = () => ({ value: Array.from({ length: S.max }, () => new THREE.Vector4()) });
  const uniforms = { uDir: V(), uShape: V(), uLook: V(), uColA: V(), uColB: V(), uViewport: sky.meteorUniforms.uViewport, uPxScale: sky.uniforms.uPxScale };
  const mesh = new THREE.Mesh(build(), new THREE.ShaderMaterial({
    name: 'AincradFireworks', uniforms, vertexShader: VERT(S.max), fragmentShader: FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide
  }));
  mesh.name = 'AincradFireworks';
  mesh.frustumCulled = false;
  mesh.renderOrder = -78;          // over the stars, under everything of the floor's
  mesh.visible = false;
  mesh.raycast = () => {};
  let midnight = null, show = [], drawn = false;
  mesh.onBeforeRender = () => { drawn = true; };   // drawn once with nothing in it, minutes ahead, so the shader is not compiled at midnight

  function update(ms) {
    const at = newYearMs(ms), t = (ms - at) / 1000;
    mesh.visible = !drawn || (t > -3 && t < SHOW_S + 6);
    if (!mesh.visible) return;
    if (tier !== sky.qualityName) { mesh.geometry.dispose(); mesh.geometry = build(); }
    if (at !== midnight) { midnight = at; show = showOf(new Date(at + OBSERVER.tzHours * 3600000).getUTCFullYear(), S); }
    const u = uniforms, s = sky.uniforms, dim = sky.preset.hasProjection ? 1 : Math.exp(-3000 * s.uCloudSigma.value);   // inside the cloud layer
    for (const l of u.uLook.value) l.w = 0;
    let any = false;
    for (const f of show) {
      const age = t - f.burst;
      if (age < -f.lift) break;
      if (age > f.life) continue;
      const K = KIND[f.kind], k = f.slot, d = sky._w([Math.cos(f.el * D2R) * Math.sin(f.az * D2R), Math.sin(f.el * D2R), -Math.cos(f.el * D2R) * Math.cos(f.az * D2R)]);
      let b = dim;
      if (s.uFFogK.value > 0) b *= Math.exp(-((s.uFFogK.value * s.uFFogAbove.value / Math.max(d[1], 1e-3)) ** 2));      // the floor's fog layer
      u.uDir.value[k].set(d[0], d[1], d[2], age);
      u.uShape.value[k].set(Math.tan(f.radius * D2R), f.life, K.drag, K.fall);
      u.uLook.value[k].set(f.kind, f.seed, K.trail, b);
      u.uColA.value[k].set(...f.colA, f.lift);
      u.uColB.value[k].set(...f.colB, f.lean);
      any = true;
    }
    mesh.visible = any || !drawn;
  }

  return { mesh, update, hide() { mesh.visible = false; }, dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); } };
}
