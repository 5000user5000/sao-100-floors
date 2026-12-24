// 第 61 层：下雪（2026-12-24 用户「花瓣飘落改成雪」）
//   三层雪，都跟着镜头走（位置在着色器里绕回来，不用每格在 JS 里算每一片）：
//     近：镜头旁边一箱，看得出一片一片；贴到眼前的变大、变淡（像失焦）
//     中：街道、广场那么大
//     远：几百米外，只剩小白点，画面才有一层一层的深度
//   风是一阵一阵的：同一片空中的雪一起往一边偏；每片自己还会左右晃
//   夜里只有月光，雪是淡淡的蓝灰；飘到路灯旁边会被照成金色（最近的十二盏灯，灯换了才重算）
//   都在第 1 层（湖面倒影不画）；进屋里整组收起来（asuna_home.js 认得 aSeed、aCol）
import * as THREE from 'three';
import { PXK, PXK_GLSL } from './noise.js';

const NL = 12, AMT = (() => { const q = new URLSearchParams(location.search).get('snow'); return q === null || q === '' ? 1 : Math.max(0, Math.min(3, +q || 0)); })();   // 网址 snow=0～3：雪多大（1＝平常；2026-12-24 用户「雪太大了」→ 平常剩以前的四成多）
// 每个时间：[几成, 天光加多少, 太阳／月光加多少]
const LOOK = { day: [0.95, 0.62, 0.34], dusk: [0.95, 0.72, 0.3], night: [0.95, 1.15, 0.7] };
const LAYERS = [
  // 箱子多大（米）、几片、直径（米，最小～最大）、最多几成实、会不会被路灯照亮
  { box: [20, 11, 20], n: 3800, d: [0.0095, 0.021], a: 0.9, lit: 1, seed: 6121 },
  { box: [72, 36, 72], n: 12000, d: [0.021, 0.04], a: 0.84, lit: 1, seed: 6122 },
  { box: [420, 180, 420], n: 10000, d: [0.09, 0.16], a: 0.55, lit: 0, seed: 6123 },
];

export function buildSnow({ half = false, lamps = null } = {}) {
  const group = new THREE.Group(); group.name = 'snow'; const U = { uPxK: PXK, uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uVH: { value: 720 }, uK: { value: 1 }, uAmb: { value: new THREE.Color('#9FB6D6') }, uSun: { value: new THREE.Color('#FFF2DE') }, uMix: { value: new THREE.Vector2(0.6, 0.35) }, uL: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -999, 0, 0)) } };
  for (const L of LAYERS) {
    const n = Math.max(1, Math.round(L.n * AMT * (half ? 0.6 : 1))), g = new THREE.BufferGeometry(), sd = new Float32Array(n * 4), col = new Float32Array(n * 3); let r = L.seed; const rnd = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) sd[i * 4 + k] = rnd(); const q = rnd(); col[i * 3] = L.d[0] + (L.d[1] - L.d[0]) * q * q; col[i * 3 + 1] = rnd() * 6.2832; col[i * 3 + 2] = 0.78 + 0.22 * rnd(); }   // aCol＝（直径, 转几度, 亮度）
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 4)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));   // 一片雪＝一个点（比四边形省四倍，也不算三角面）
    const m = new THREE.ShaderMaterial({
      uniforms: { ...U, uBox: { value: new THREE.Vector3(...L.box) }, uA: { value: L.a } }, defines: { LIT: L.lit, NL },
      vertexShader: PXK_GLSL + /* glsl */`
uniform float uT, uVH, uK, uA; uniform vec3 uCam, uBox, uAmb, uSun; uniform vec2 uMix; uniform vec4 uL[NL]; attribute vec4 aSeed; attribute vec3 aCol; varying vec4 vC; varying vec4 vQ;
void main() {
  float w = aSeed.w, sz = aCol.x, k = uBox.x < 50.0 ? 1.0 : uBox.x < 200.0 ? 1.15 : 2.1;   // 大片的箱子里走快一点，看起来才像同一阵雪
  vec3 b = aSeed.xyz * uBox; float g1 = sin(uT * 0.21 + 1.3) * 0.5 + sin(uT * 0.083) * 0.5;
  b.y -= uT * (0.58 + w * 0.45) * k; b.x += uT * (0.28 + 0.24 * fract(w * 7.3)) * k; b.z += uT * 0.12 * k;
  vec3 p = mod(b - uCam + 0.5 * uBox, uBox) - 0.5 * uBox, q = p + uCam;
  float ph = w * 43.0, gs = sin(q.x * 0.11 + q.z * 0.07 + uT * 0.6) + 0.6 * sin(q.z * 0.23 - q.y * 0.19 + uT * 0.9);   // 一阵一阵的风：附近的雪一起偏
  p.x += (gs * 0.22 + 0.3 * g1 + 0.13 * sin(uT * (1.1 + w) + ph)) * k; p.z += (gs * 0.16 + 0.12 * cos(uT * (0.9 + 0.7 * w) + ph * 1.7)) * k; p.y += 0.06 * sin(uT * 1.7 + ph) * k;
  vec3 wp = p + uCam; vec4 mv = viewMatrix * vec4(wp, 1.0); float dz = -mv.z; vec3 e = abs(p) / (0.5 * uBox);
  float edge = 1.0 - smoothstep(0.72, 1.0, max(e.x, max(e.y, e.z)));
  float px = sz * 0.5 * projectionMatrix[1][1] * uVH / uPxK / max(dz, 0.05), mn = 1.7, s = max(px, mn) / max(px, 1e-4), al = min(1.0, pow(px / mn, 1.4));   // 太小的撑到一点多个像素、同时变淡，远处才不会一闪一闪
  float nr = 1.0 - smoothstep(1.2, 2.8, dz); s *= 1.0 + 0.3 * nr; al *= mix(1.0, 0.25, nr) * smoothstep(0.9, 2.0, dz) * (1.0 - 0.72 * smoothstep(13.0, 38.0, px * s));   // 贴到眼前：变大、变淡
  gl_Position = projectionMatrix * mv; gl_PointSize = min(px * s * 1.35 * uPxK, 160.0);
  vec3 c = uAmb * uMix.x + uSun * uMix.y;
#if LIT == 1
  for (int i = 0; i < NL; i++) { vec3 d = uL[i].xyz - wp; float r2 = dot(d, d); c += vec3(1.0, 0.6, 0.26) * uL[i].w / (1.1 + r2 * 0.42) * (1.0 - smoothstep(50.0, 110.0, r2)); } c /= 1.0 + 0.45 * max(c.r - 0.7, 0.0);
#endif
  vC = vec4(c * aCol.z, al * edge * uA * uK); float a = aCol.y + uT * (0.5 - w); vQ = vec4(cos(a), sin(a), smoothstep(6.0, 18.0, px * s), 1.0);
}`,
      fragmentShader: /* glsl */`
varying vec4 vC; varying vec4 vQ;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0; p = mat2(vQ.x, vQ.y, -vQ.y, vQ.x) * p; float r = length(p); if (r > 1.0) discard; float t = atan(p.y, p.x), rr = r * (1.0 + vQ.z * (0.1 * sin(t * 3.0 + 1.0) + 0.05 * sin(t * 7.0)));   // 近的看得出是一小团绒毛，不是圆球
  float a = vC.a * mix(1.0 - smoothstep(0.1, 1.0, r), (1.0 - smoothstep(0.24, 0.98, rr)) * (0.7 + 0.3 * smoothstep(0.7, 0.0, rr)), vQ.z); if (a < 0.012) discard; gl_FragColor = vec4(vC.rgb, a);
}`,
      transparent: true, depthWrite: false, fog: false, toneMapped: true,
    });
    const mesh = new THREE.Points(g, m); mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 5; mesh.name = 'snow'; group.add(mesh);
  }
  let look = LOOK.day, near = 0; const best = [];
  return {
    group, U,
    set(name, sun, amb) { look = LOOK[name] || LOOK.day; U.uK.value = look[0]; U.uMix.value.set(look[1], look[2]); if (sun) U.uSun.value.copy(sun); if (amb) U.uAmb.value.copy(amb); this.night = name === 'night' ? 1 : name === 'dusk' ? 0.35 : 0; near = 0; },
    gain(g) { U.uK.value = look[0] * g; },
    night: 0,
    update(t, camera, vh) {
      U.uT.value = t; U.uCam.value.copy(camera.position); U.uVH.value = vh;
      const now = performance.now(); if (now < near || !lamps) return; near = now + 180;   // 最近的十二盏灯：0.18 秒找一次
      const c = camera.position, P = lamps(); best.length = 0; if (this.night > 0) for (const h of P) { const dx = h[0] - c.x, dy = h[1] - c.y, dz = h[2] - c.z, d = dx * dx + dy * dy + dz * dz; if (d < 2600 && (best.length < NL || d < best[best.length - 1][0])) { let i = best.length; while (i > 0 && best[i - 1][0] > d) i--; best.splice(i, 0, [d, h]); if (best.length > NL) best.length = NL; } }
      U.uL.value.forEach((v, i) => { const b = best[i]; if (b) v.set(b[1][0], b[1][1], b[1][2], this.night * 1.0 * (1 - Math.min(1, Math.max(0, (Math.sqrt(b[0]) - 34) / 16)))); else v.set(0, -999, 0, 0); });
    },
    probe: () => ({ n: group.children.map((m) => m.geometry.attributes.position.count), k: U.uK.value, lamps: U.uL.value.filter((v) => v.w > 0).length }),
  };
}
