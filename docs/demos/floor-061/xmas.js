// 第 61 层：会发光的大圣诞树（2026-12-24 用户「圣诞树呢？」）：大广场 16 米一棵、水门进来左边一棵、主街一棵
//   形状＝先在电脑上雕好（_local/r14/keep10/xmas/xmas_make.mjs）存成 textures/xmas.bin：一层层往下垂的冷杉枝、1050 颗暖色小灯、260 颗玻璃球、绕七圈的缎带、八角星（照城里旗子上的星）、礼物盒、脚下的雪堆
//   松针＝一根根画出来的贴图（needle_tex.py）：xmas_c.webp 颜色＋透明、xmas_n.webp 针叶朝哪边＋哪里会积雪
//   夜里每片枝叶被旁边哪几颗小灯照到多亮，也是先算好存在点上（aX.y），所以灯看起来是「藏在枝叶里往外透」的
//   开好页、画面稳了以后才在背后载；远近三份（近 2.2 万面、中 0.5 万、远 0.09 万），用网点慢慢淡接
import * as THREE from 'three';
import { PXK, PXK_GLSL } from './noise.js';
import { addNight } from './lamp.js';
import { loadGround } from './groundbin.js';

const BASE = new URL('./textures/', import.meta.url).href, H = 16;
export const TREES = [];   // [{ x, z, y, s（几倍）, yaw, zone }]：map.js 开页时填
// 开页时就要的：位置、地上的光（要在 buildLamps 之前登记）、走路会不会撞到
export function placeTrees({ PLAZA, WG, PHI_A, groundH, NIGHT, warm }) {
  const c = Math.cos(PHI_A), s = Math.sin(PHI_A), av = (t, l) => [WG.x - c * t - s * l, WG.z - s * t + c * l];   // t＝离水门几米、l＝往上坡看的左边几米
  TREES.push({ x: PLAZA.x + 14, z: PLAZA.z - 17, y: PLAZA.y, s: 1, yaw: 0.4, zone: 'plaza' }); for (const [t, l, h, yaw] of [[25.3, 9.9, 9, 2.1], [74.5, 5.9, 10, 4.0]]) { const [x, z] = av(t, l); TREES.push({ x, z, y: groundH(x, z), s: h / H, yaw }); }
  for (const T of TREES) { NIGHT.halos.push([T.x, T.y + 5.2 * T.s, T.z, 0, warm, { k: 'xtree', s: T.s, zone: T.zone }]); NIGHT.halos.push([T.x, T.y + 16.52 * T.s, T.z, 5.5 * T.s, warm, { k: 'xstar', s: T.s, zone: T.zone }]); }
  return TREES;
}
export const treeHit = (x, z, r = 0.35) => { if (TREES.off) return false; for (const T of TREES) { const dx = x - T.x, dz = z - T.z, R = 4.45 * T.s + r; if (dx * dx + dz * dz < R * R) return true; } return false; };

const U = { uXH: { value: 0 }, uXL: { value: 1 }, uXT: { value: 0 }, uPxK: PXK }, GAIN = { day: 0.2, dusk: 0.72, night: 1 }; let aim = 1;
export const treeTime = (name) => { aim = GAIN[name] ?? 1; };
const D1 = 82, D2 = 360;   // 几米换中、换远（照 16 米那棵算；小的那两棵照比例近一点）

export async function buildXmas({ groundH, vh, fog, half }) {
  const L = new THREE.TextureLoader(), tex = (n, srgb) => new Promise((ok, no) => L.load(BASE + n, (t) => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; ok(t); }, undefined, no));
  const [B, tC, tN] = await Promise.all([loadGround([BASE + 'xmas.bin']), tex('xmas_c.webp', true), tex('xmas_n.webp', false)]); if (!B) throw new Error('xmas.bin 没载到');
  U.uXH.value = half ? 1 : 0; const root = new THREE.Group(); root.name = 'xmas'; const at = (g, n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(a, k));

  // ================= 松枝 =================
  const nMat = new THREE.MeshLambertMaterial({ map: tC, alphaTest: 0.4, side: THREE.DoubleSide }); nMat.alphaToCoverage = true; nMat.name = 'xmas-needle';
  nMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { tNN: { value: tN } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aX; varying vec4 vX; varying vec3 vWp; flat varying float vFd;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvX = aX; vWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vFd = distance(cameraPosition, modelMatrix[3].xyz) / length(modelMatrix[0].xyz);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PXK_GLSL + 'uniform sampler2D tNN; uniform float uXL, uXH; varying vec4 vX; varying vec3 vWp; flat varying float vFd; vec2 xNb = vec2(0.0); float xSn = 0.0, xNr = 0.0;')
      .replace('#include <map_fragment>', `
{ float lv = floor(vX.w), ig = uXH > 0.5 ? 0.0 : fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), k1 = 1.0 - smoothstep(${D1 - 14}.0, ${D1}.0, vFd), k2 = 1.0 - smoothstep(${D2 - 60}.0, ${D2}.0, vFd);   // 换远近：两份用互补的网点接
  if (lv < 0.5 ? ig > k1 : lv < 1.5 ? ((ig <= k1 && uXH < 0.5) || 1.0 - ig > k2 + uXH) : 1.0 - ig <= k2) discard;
  vec4 fA = texture2D(map, vMapUv); vec3 nn = texture2D(tNN, vMapUv).xyz; vec2 dx = dFdx(vMapUv) * 1024.0, dy = dFdy(vMapUv) * 1024.0; float m2 = max(dot(dx, dx), dot(dy, dy)), ml = max(0.0, 0.5 * log2(m2 + 1e-8)), hu = fract(vX.w);
  xNr = 1.0 - smoothstep(0.6, 2.6, sqrt(m2) * uPxK); float nd = fA.a * smoothstep(0.02, 0.16, dot(fA.rgb, vec3(0.3, 0.6, 0.1))), sh = nn.z - (1.0 - 0.72 * vX.z) - 0.26 * nd * xNr; xSn = smoothstep(0.0, 0.34, sh); xNb = (nn.xy * 2.0 - 1.0) * (1.0 - xSn);
  vec3 g = fA.rgb * vec3(0.92, 1.0, 0.98) * mix(0.78, 1.28, hu); g = mix(g, g * vec3(1.3, 1.1, 0.7), 0.5 * smoothstep(0.75, 1.0, hu));
  diffuseColor = vec4(mix(g, vec3(0.66, 0.75, 0.90) * mix(0.42, 1.0, smoothstep(0.04, 0.5, sh)) * (0.86 + 0.28 * fract(sin(dot(floor(vMapUv * 900.0), vec2(12.9898, 78.233))) * 43758.5) * xNr), xSn), max(min(1.0, fA.a * (1.0 + 0.34 * ml)), smoothstep(0.35, 0.75, xSn))); }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
{ vec3 e0 = dFdx(-vViewPosition), e1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vMapUv), s1 = dFdy(vMapUv); float dt = s0.x * s1.y - s1.x * s0.y, sg = dt < 0.0 ? -1.0 : 1.0; vec3 T = (e0 * s1.y - e1 * s0.y) * sg, Bt = (e1 * s0.x - e0 * s1.x) * sg;
  normal = normalize(normalize(vNormal) + (normalize(T + 1e-9) * xNb.x + normalize(Bt + 1e-9) * xNb.y) * 0.75 * xNr); }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
{ float ao = mix(vX.x, 1.0, 0.25 * xSn); reflectedLight.indirectDiffuse *= ao * mix(1.0, 1.25, xSn); reflectedLight.directDiffuse *= mix(ao, 1.0, 0.45); }`);
    addNight(sh, 'vWp', 'mix(0.35, 1.0, vX.x)', 'diffuseColor.rgb', 0.3);
    // 小灯照亮旁边的枝叶（先算好的）：越靠近灯越黄白、远一点偏橘
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>').replace('#include <lights_lambert_fragment>', `{ float e = vX.y * vX.y; totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(1.0, 0.36, 0.085), vec3(1.0, 0.56, 0.2), smoothstep(0.05, 0.6, e)) * e * mix(3.6, 1.25, xSn) * uXL * mix(1.0, 0.55 + 0.9 * max(0.0, dot(normal, normalize(vViewPosition))), 0.5); }
#include <lights_lambert_fragment>`);
  };
  nMat.customProgramCacheKey = () => 'xmas-needle-1';
  const nDepth = new THREE.MeshDepthMaterial({ map: tC, alphaTest: 0.4, side: THREE.DoubleSide });
  const nG = [0, 1, 2].map((k) => { const g = new THREE.BufferGeometry(), x = B[`n${k}_x`], n = x.length / 4; for (let i = 0; i < n; i++) x[i * 4 + 3] = k + 0.98 * x[i * 4 + 3]; at(g, 'position', B[`n${k}_p`], 3); at(g, 'normal', B[`n${k}_n`], 3); at(g, 'uv', B[`n${k}_u`], 2); at(g, 'aX', x, 4); g.setIndex(new THREE.BufferAttribute(new Uint32Array(B[`n${k}_i`]), 1)); g.computeBoundingSphere(); return g; });

  // ================= 缎带、星星、礼物、雪堆 =================
  const sMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 }); sMat.name = 'xmas-solid';
  sMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aK; varying vec4 vK; varying vec3 vWp, vLp;').replace('#include <project_vertex>', '#include <project_vertex>\nvK = aK; vLp = position; vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
${PXK_GLSL}uniform float uXL, uXT; varying vec4 vK; varying vec3 vWp, vLp; float xR = 0.6, xM = 0.0, xA = 1.0; vec3 xE = vec3(0.0), xBn = vec3(0.0);
float xh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float xn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(xh(i), xh(i + vec3(1, 0, 0)), f.x), mix(xh(i + vec3(0, 1, 0)), xh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(xh(i + vec3(0, 0, 1)), xh(i + vec3(1, 0, 1)), f.x), mix(xh(i + vec3(0, 1, 1)), xh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `
{ float k = floor(vK.x + 0.5); vec3 c = vColor.rgb; float px = max(length(dFdx(vLp)), length(dFdy(vLp))) * uPxK, nr = 1.0 - smoothstep(0.004, 0.02, px); vec3 warm = vec3(1.0, 0.58, 0.24);
  if (k < 1.5) { float e = abs(vK.y), g = smoothstep(0.74, 0.78, e) * (1.0 - smoothstep(0.955, 0.985, e)), l = vColor.r * vColor.r, wv = sin(vLp.y * 620.0) * sin(vK.z * 160.0) * 0.12 * nr; float dp = mix(0.4, 1.0, vColor.g); c = mix(vec3(0.33, 0.007, 0.013) * (1.0 + wv), vec3(0.72, 0.44, 0.12), g); xR = mix(0.7, 0.34, g); xM = 0.8 * g; xA = dp; float gz = abs(normalize(vNormal).z); xE = c * warm * l * (1.5 + 0.6 * gz) * dp * uXL + vec3(0.30, 0.02, 0.02) * pow(1.0 - gz, 2.5) * 0.22 * uXL * l * dp; }   // 酒红天鹅绒缎带、金边
  else if (k < 2.5) { c = vec3(0.95, 0.66, 0.24); xR = 0.25; xM = 1.0; float sf = 0.45 + 0.75 * abs(dot(normalize(vNormal), normalize(vec3(0.35, 0.55, 0.75)))); xE = mix(vec3(1.0, 0.66, 0.28) * 1.7, vec3(1.0, 0.55, 0.18) * 0.8, vK.y) * sf * (0.6 + 0.7 * vK.z) * (0.22 + 0.78 * uXL) * (1.0 + 0.05 * sin(uXT * 1.7)); }   // 星星
  else if (k < 3.5) { float n = xn(vec3(vLp.xz * 14.0, vLp.y * 3.0)); c = mix(vec3(0.05, 0.032, 0.02), vec3(0.17, 0.115, 0.075), n); xR = 0.95; }
  else if (k < 4.5) { c = vec3(0.010, 0.017, 0.011); xR = 1.0; xE = vec3(0.012, 0.007, 0.0025) * uXL * xn(vLp * 2.3); }   // 里面的暗芯：透一点点暖光
  else if (k < 5.5) { vec2 u = vK.yz; float pt = floor(vK.w + 0.5), a = 0.0; vec3 c2 = dot(c, vec3(0.33)) > 0.3 ? vec3(0.42, 0.03, 0.03) : vec3(0.80, 0.56, 0.20);   // 包装纸：素面、斜纹、圆点、小星星、格子
    float w = px * 0.7; if (pt == 1.0) { float s = abs(fract((u.x + u.y) * 6.5) - 0.5); a = smoothstep(0.17 + w * 6.5, 0.17 - w * 6.5, s); } else if (pt == 2.0) { vec2 g = u * 9.0; g.x += 0.5 * mod(floor(g.y), 2.0); a = smoothstep(0.2 + w * 9.0, 0.2 - w * 9.0, length(fract(g) - 0.5)); }
    else if (pt == 3.0) { vec2 g = u * 5.5; g.x += 0.5 * mod(floor(g.y), 2.0); g = fract(g) - 0.5; float r = length(g), t = atan(g.y, g.x); a = smoothstep(w * 5.5 + 0.01, -w * 5.5, r - 0.12 - 0.13 * pow(abs(cos(t * 2.0)), 6.0)); } else if (pt == 4.0) { vec2 g = abs(fract(u * 4.2) - 0.5); a = 0.45 * smoothstep(0.13 + w * 4.2, 0.13 - w * 4.2, g.x) + 0.45 * smoothstep(0.13 + w * 4.2, 0.13 - w * 4.2, g.y); }
    c = mix(c, c2, a * 0.85 * (1.0 - smoothstep(0.03, 0.09, px))); c *= 0.9 + 0.2 * xn(vLp * 3.0); xR = mix(0.42, 0.3, a); xM = 0.35 * a; xA = 0.45 + 0.55 * smoothstep(0.12, 0.6, vLp.y); xE = c * warm * 0.13 * uXL * xA; float cr = xn(vLp * 11.0) - 0.5; xBn = vec3(cr, 0.0, xn(vLp.zxy * 9.0) - 0.5) * 0.12 * nr; }
  else if (k < 6.5) { xR = 0.34; xM = 0.4; c *= 0.92 + 0.12 * sin(vK.y * 9.0) * nr; xE = c * warm * 0.2 * uXL; }
  else { float n = xn(vLp * 1.7), n2 = xn(vLp * 7.0), r = length(vLp.xz); c = vec3(0.60, 0.67, 0.80) * (0.8 + 0.26 * n + 0.1 * n2); xR = 0.8; xBn = vec3(xn(vLp * 4.0 + 3.0) - 0.5, 0.0, n2 - 0.5) * 0.75 + vec3(xn(vLp * 23.0) - 0.5, 0.0, xn(vLp.zyx * 21.0) - 0.5) * 0.35 * nr; xA = mix(0.45, 1.0, smoothstep(0.6, 3.4, r)); float l = vColor.r * vColor.r; xE = c * warm * (l * 0.5 + 0.03 * (1.0 - smoothstep(2.5, 5.2, r))) * (0.55 + 0.9 * n2) * uXL;
    float sp = step(0.988, xh(floor(vWp * 90.0))) * (1.0 - smoothstep(0.002, 0.008, px)); xE += vec3(1.0, 0.86, 0.66) * sp * 0.5 * (0.3 + 0.7 * uXL) * step(0.55, fract(sin(dot(floor(vWp.xz * 90.0), vec2(12.9, 78.2))) * 43758.5 + dot(normalize(cameraPosition - vWp), vec3(7.0, 5.0, 9.0)))); }   // 雪堆：细细的闪光
  diffuseColor.rgb = c; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = xR;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = xM;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n{ float k = floor(vK.x + 0.5); if (k != 1.0 && k != 6.0) normal = normalize(vNormal); }')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + mat3(viewMatrix) * xBn);')
      .replace('#include <lights_physical_fragment>', 'totalEmissiveRadiance += xE;\n#include <lights_physical_fragment>')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= xA; reflectedLight.directDiffuse *= mix(xA, 1.0, 0.5);');
    addNight(sh, 'vWp', '1.0', 'diffuseColor.rgb', 0.25);
  };
  sMat.customProgramCacheKey = () => 'xmas-solid-1';
  const nS = B.s_p.length / 3, far = B.meta.far, sG = (T, lv) => {   // 每棵各一份：礼物、雪堆要贴着脚下的地面（主街是斜坡）
    const p = Float32Array.from(B.s_p), Q = B.s_q, c = Math.cos(T.yaw), s = Math.sin(T.yaw), memo = new Map(); if (T.zone !== 'plaza') for (let i = 0; i < nS; i++) { if (Q[i * 2] < -900) continue; const k = Q[i * 2] + ',' + Q[i * 2 + 1]; let d = memo.get(k); if (d === undefined) { const x = Q[i * 2] * T.s, z = Q[i * 2 + 1] * T.s; memo.set(k, (d = (groundH(T.x + x * c + z * s, T.z - x * s + z * c) - T.y) / T.s)); } p[i * 3 + 1] += d; }
    const g = new THREE.BufferGeometry(); at(g, 'position', p, 3); at(g, 'normal', B.s_n, 3); at(g, 'color', B.s_c, 3); at(g, 'aK', B.s_k, 4); const I = new Uint32Array(B.s_i); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); g.userData.all = I.length; return g; };

  // ================= 玻璃球：一颗一张小片，圆是在着色器里算出来的（怎么靠近都是圆的）=================
  const balls = B.ball, nb = balls.length / 7, bg = new THREE.InstancedBufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); bg.setIndex([0, 1, 2, 0, 2, 3]);
  const COL = [[0.95, 0.58, 0.16], [0.60, 0.02, 0.028], [0.05, 0.15, 0.55], [0.86, 0.80, 0.70]], bP = [], bO = [], bC = []; for (const T of TREES) { const c = Math.cos(T.yaw), s = Math.sin(T.yaw); for (let i = 0; i < nb; i++) { const [x, y, z, r, k, f, q] = balls.subarray(i * 7, i * 7 + 7), l = Math.hypot(x, z) || 1, X = x * c + z * s, Z = -x * s + z * c; bP.push(T.x + X * T.s, T.y + y * T.s, T.z + Z * T.s, r * T.s); bO.push(X / l, Z / l, f, q); bC.push(...COL[Math.round(k)]); } }
  bg.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(bP), 4)); bg.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(bO), 4)); bg.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(bC), 3)); bg.instanceCount = bP.length / 4;
  const bMat = new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 1 }); bMat.alphaToCoverage = true; bMat.name = 'xmas-ball';
  bMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aP, aO; attribute vec3 aC; varying vec2 vP; flat varying vec4 vO; flat varying vec3 vC, vXb, vYb, vZb; flat varying float vRr; varying vec3 vWp;')
      .replace('#include <begin_vertex>', 'vec3 transformed = aP.xyz;').replace('#include <project_vertex>', `vec4 mvPosition; { vec3 vc = (viewMatrix * vec4(aP.xyz, 1.0)).xyz, zb = normalize(-vc), xb = normalize(cross(viewMatrix[1].xyz, zb)), yb = cross(zb, xb); float d = length(vc); vP = vec2(position.x * 1.08, position.y < 0.0 ? position.y * 1.08 : position.y * 1.62);
  if (d > 520.0 * aP.w / 0.16) vP *= 0.0; mvPosition = vec4(vc + (xb * vP.x + yb * vP.y + zb * 0.55) * aP.w, 1.0); vXb = xb; vYb = yb; vZb = zb; vO = aO; vC = aC; vRr = aP.w; vWp = aP.xyz; gl_Position = projectionMatrix * mvPosition; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uXL, uXT; varying vec2 vP; flat varying vec4 vO; flat varying vec3 vC, vXb, vYb, vZb; flat varying float vRr; varying vec3 vWp; float bCap = 0.0, bGl = 0.0; vec3 bN = vec3(0.0, 0.0, 1.0);
float bh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
      .replace('#include <color_fragment>', `
{ float r2 = dot(vP, vP), w = fwidth(length(vP)) + 1e-4, a = 1.0 - smoothstep(1.0 - w, 1.0, sqrt(r2)); vec2 q = vP - vec2(0.0, 1.07); float cap = step(abs(q.y), 0.13) * (1.0 - smoothstep(0.27 - w, 0.27, abs(q.x))), ring = 1.0 - smoothstep(0.035, 0.035 + w, abs(length(vP - vec2(0.0, 1.32)) - 0.13)); cap = max(cap, ring);
  bCap = cap * (1.0 - a); a = max(a, cap); if (a < 0.02) discard; vec3 n = r2 < 1.0 ? vec3(vP, sqrt(1.0 - r2)) : normalize(vec3(q.x * 3.2, 0.2, 1.0)); bN = normalize(vXb * n.x + vYb * n.y + vZb * n.z);
  bGl = vO.z > 1.5 ? 1.0 : 0.0; diffuseColor = vec4(mix(vC, vec3(0.80, 0.56, 0.2), bCap), a); if (bGl > 0.5) { float g = bh(floor(bN * 46.0 / clamp(w * 18.0, 0.6, 3.0)) + vO.w * 91.0); diffuseColor.rgb *= 0.55 + 1.1 * g * g; bN = normalize(bN + (vec3(g, bh(floor(bN.yzx * 46.0)), bh(floor(bN.zxy * 46.0))) - 0.5) * 0.7); } }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vO.z < 0.5 ? 0.09 : vO.z < 1.5 ? 0.42 : 0.3, 0.3, bCap);')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = bN; vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_physical_fragment>', `{ vec3 nW = inverseTransformDirection(normal, viewMatrix), vW = normalize(cameraPosition - vWp), rW = reflect(-vW, nW); float ou = dot(rW, normalize(vec3(vO.x, 0.25, vO.y))), in1 = smoothstep(0.35, -0.55, ou), fr = 0.12 + 0.88 * pow(1.0 - max(dot(nW, vW), 0.0), 4.0);   // 球面上映出旁边一颗颗小灯；朝树那边映到的是发亮的枝叶
  vec3 g = rW * 6.0 + vO.w * 37.0, id = floor(g), f = fract(g) - 0.5; float h = bh(id), s = vO.z < 0.5 ? 0.16 : 0.34, dt = step(0.62, h) * smoothstep(s, s * 0.25, length(f - (vec3(h, fract(h * 7.0), fract(h * 13.0)) - 0.5) * 0.5)) * (vO.z < 0.5 ? 1.0 : 0.28); vec3 tint = mix(diffuseColor.rgb, vec3(1.0), 0.25 * fr);
  float mir = vO.z < 0.5 ? 1.0 : 0.0, hz = exp(-abs(rW.y + 0.03) * 9.0), dn = smoothstep(0.02, -0.12, rW.y); vec3 en = mix(vec3(1.0, 0.55, 0.22) * (0.10 + 0.34 * in1) + vec3(0.05, 0.03, 0.013), vec3(1.0, 0.6, 0.28) * (0.30 * hz * (0.4 + 0.6 * sin(atan(rW.z, rW.x) * 9.0) * sin(atan(rW.z, rW.x) * 4.0 + 1.0)) + 0.17 * dn * exp(rW.y * 1.6)) + vec3(1.0, 0.5, 0.18) * 0.42 * in1 * in1 + vec3(0.03, 0.045, 0.09) * smoothstep(-0.02, 0.5, rW.y), mir); totalEmissiveRadiance += tint * uXL * (vec3(1.0, 0.66, 0.32) * dt * mix(1.0, 3.2, in1) * mix(1.0, 1.7, mir) + en); if (bGl > 0.5) totalEmissiveRadiance += tint * vec3(1.0, 0.75, 0.42) * uXL * step(0.93, bh(floor(bN * 60.0))) * 1.6; }
#include <lights_physical_fragment>`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular *= 0.9; reflectedLight.indirectDiffuse *= 0.8;');
    addNight(sh, 'vWp', '0.6', 'diffuseColor.rgb', 0.3);
  };
  bMat.customProgramCacheKey = () => 'xmas-ball-1'; const ball = new THREE.Mesh(bg, bMat); ball.name = 'xmas-ball'; ball.frustumCulled = false; ball.layers.set(1); ball.receiveShadow = true; root.add(ball);

  // ================= 小灯：一颗亮芯＋一小团光晕；另外几团很大很淡的，像光照在雪雾里 =================
  const bulb = B.bulb, nl = bulb.length / 4, lp = [], la = []; for (const T of TREES) { const c = Math.cos(T.yaw), s = Math.sin(T.yaw), put = (x, y, z, a) => { lp.push(T.x + (x * c + z * s) * T.s, T.y + y * T.s, T.z + (-x * s + z * c) * T.s); la.push(...a); }; for (let i = 0; i < nl; i++) put(bulb[i * 4], bulb[i * 4 + 1], bulb[i * 4 + 2], [bulb[i * 4 + 3], 0.36 * T.s, 0, 1]); for (const [y, r, k] of [[2.6, 11, 0.085], [6.2, 9.5, 0.075], [10, 7, 0.06], [16.5, 4.2, 0.14]]) put(0, y, 0, [0.5, r * T.s, r * 0.36 * T.s, k]); }
  const lg = new THREE.BufferGeometry(); at(lg, 'position', new Float32Array(lp), 3); at(lg, 'aL', new Float32Array(la), 4);
  const lMat = new THREE.ShaderMaterial({ uniforms: { ...U, uVH: vh, uFog: fog }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aL; uniform float uVH, uXL, uXT, uPxK; uniform vec2 uFog; varying vec3 vC; flat varying float vB;   // aL＝随机数、几米大、往镜头挪几米、多亮（1＝小灯、更小＝大团的光雾）
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = max(-mv.z, 0.1), px = aL.y * projectionMatrix[1][1] * uVH * 0.5 / d, big = step(aL.w, 0.5), mn = 3.2, ps = clamp(px, mn, big > 0.5 ? 900.0 : 150.0);
  float tw = 1.0 + (big > 0.5 ? 0.0 : (aL.x > 0.62 ? 0.38 : 0.08) * sin(uXT * (0.9 + 2.3 * fract(aL.x * 17.0)) + aL.x * 61.0)), a = min(1.0, pow(px / mn, 1.35)) * tw * uXL * (1.0 - smoothstep(uFog.x, uFog.y, d)); a *= big > 0.5 ? aL.w * (1.0 - smoothstep(0.55, 1.3, px / uVH)) : 1.0;
  vec3 c = mix(vec3(1.0, 0.50, 0.17), vec3(1.0, 0.64, 0.30), fract(aL.x * 5.3)); vC = c * a; vB = big > 0.5 ? 2.0 : smoothstep(3.0, 9.0, px); gl_PointSize = max(ps * uPxK, 1.6); if (a < 0.0015) gl_PointSize = 0.0; gl_Position = projectionMatrix * vec4(mv.xyz * (1.0 - min(0.6, (aL.z + 0.05) / d)), 1.0); }`,
    fragmentShader: `varying vec3 vC; flat varying float vB; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float e = 1.0 - r * r; if (vB > 1.5) { gl_FragColor = vec4(vC * e * e * e, 1.0); return; }
  float core = exp(-r * r * mix(5.0, 95.0, vB)), hal = exp(-r * r * 9.0) * 0.32 + e * e * 0.05; gl_FragColor = vec4(vC * hal * mix(0.8, 1.0, vB) + mix(vC, vec3(1.0, 0.86, 0.62) * max(vC.r, 0.0), 0.65) * core * mix(1.1, 3.0, vB), 1.0); }` });
  const light = new THREE.Points(lg, lMat); light.name = 'xmas-light'; light.frustumCulled = false; light.renderOrder = 4; root.add(light);

  // ================= 一棵棵摆好 =================
  const P = TREES.map((T) => {
    const g = new THREE.Group(), ns = nG.map((q, k) => { const m = new THREE.Mesh(q, nMat); m.name = 'xmas-needle'; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = nDepth; if (k === 0) m.layers.set(1); g.add(m); return m; }), s = new THREE.Mesh(sG(T), sMat); s.name = 'xmas-solid'; s.castShadow = s.receiveShadow = true; g.add(s);
    g.position.set(T.x, T.y, T.z); g.rotation.y = T.yaw; g.scale.setScalar(T.s); g.updateMatrixWorld(true); root.add(g); return { T, g, ns, s };
  });
  let last = 0; const api = {
    obj: root, tris: { near: nG[0].index.count / 3, mid: nG[1].index.count / 3, far: nG[2].index.count / 3, solid: B.s_i.length / 3, solidFar: far / 3, balls: bg.instanceCount * 2 }, calls: 0,
    update(t, cam) {
      const dt = Math.min(0.1, Math.max(0, t - last)); last = t; U.uXT.value = t % 1000; U.uXL.value += (aim - U.uXL.value) * (1 - Math.exp(-dt * 2.2)); api.calls = 0; let any = false;
      for (const { T, ns, s } of P) {
        const d = Math.hypot(cam.x - T.x, cam.y - T.y - 7 * T.s, cam.z - T.z) / T.s; ns[0].visible = d < D1 && !half; ns[1].visible = d < D2 && (d > D1 - 14.5 || half); ns[2].visible = d > D2 - 61 && d < 3200; const nr = d < 260, G = s.geometry; s.visible = d < 1500; if (G.drawRange.count !== (nr ? G.userData.all : far)) G.setDrawRange(0, nr ? G.userData.all : far); if (d < 520) any = true;
      }
      ball.visible = any;
    },
    snap() { U.uXL.value = aim; }, probe: () => ({ xl: U.uXL.value, trees: P.map(({ T, ns, s }) => ({ s: T.s, at: [T.x, T.y, T.z].map((v) => +v.toFixed(1)), on: ns.map((m) => m.visible), solid: s.visible })) }),
  };
  return api;
}
