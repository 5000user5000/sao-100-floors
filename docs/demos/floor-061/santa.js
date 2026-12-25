// 第 61 层：天上飞过的圣诞老人（2026-12-24 用户「我要抬头就可以看到圣诞老人 跟要大一点」）
//   形状＝先在电脑上雕好（_local/r14/keep10/santa/a/：kit.py、deer.py、santaman.py、sleigh.py、main.py → pack.mjs），存成 textures/santa.bin；全部自己算的，没有外面的模型和图
//   每个点存：位置、朝向、颜色、材质（粗糙、金属、毛茸茸、发光）、跟着什么动（四个数）、「哪个方向被挡住」九个数、天空看得到几成、提灯照到多少
//     → 太阳／月亮从哪边来，肚子、腿内侧、雪橇底下就自己有软软的影子，不用影子贴图
//   两级（2026-12-24 接进真地图时省面）：近看 5.8 万面（领头两只鹿 d、后面四只 m、雪橇＋圣诞老人 s），150 米外换 1.4 万面（鹿 f、雪橇 g），点阵交叉淡入淡出；
//     重出形状：keep10/santa/3d/src/（main.py 出 d,m,f,s,g 五份 → pack.mjs）
//   近看四次绘制：领头两只鹿、后面四只鹿（同一个网格画几份，腿在顶点着色器里摆）、雪橇＋圣诞老人＋礼物＋缰绳、星尘和灯的光晕；远看三次。不在画面里整队不画
//   本地座标：+x 往前飞、+y 上、+z 右手边，单位米，原点在整队中间，长约 12.6 米；放大、飞哪里由外面决定（外面整个等比放大就好）
import * as THREE from 'three';
import { loadGround } from './groundbin.js';

let BIN = null; export const SANTA_READY = loadGround([new URL('./textures/santa.bin', import.meta.url).href]).then((d) => { BIN = d; if (!d) console.warn('圣诞老人的形状档没载到，这次天上没有圣诞老人'); return !!d; });

const f1 = (v) => Number(v).toFixed(4), W = 6.4;   // W＝跑步的快慢（一秒一大步左右）
// 点阵淡入淡出（跟 props.js 的 fadeGLSL 同一套）
const FADE = '{ float fdN = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (uK < 0.999 && fdN >= uK) discard; if (uL.x < 0.999 && (uL.y > 0.0 ? fdN : 0.99999 - fdN) >= uL.x) discard; }';   // uK＝整队几成；uL＝这一级几成、用哪一半格子

const NOISE = `
float saH(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float saN(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(saH(i), saH(i + vec3(1, 0, 0)), f.x), mix(saH(i + vec3(0, 1, 0)), saH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(saH(i + vec3(0, 0, 1)), saH(i + vec3(1, 0, 1)), f.x), mix(saH(i + vec3(0, 1, 1)), saH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;

export async function buildSanta({ half = false, frame = async () => {} } = {}) {   // frame＝等一格（分几格做，才不会顿）
  const obj = new THREE.Object3D(); obj.name = 'santa'; if (!BIN) return { obj, update() {}, len: 12.6, tris: 0 };
  const M = BIN.meta, U = { uT: { value: 0 }, uK: { value: 1 }, uPx: { value: 0.0007 }, uEy: { value: 0 } }, S = new THREE.Sphere(new THREE.Vector3(), 7.9), D = M.deer, lin = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const v = i / 1024; lin[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }
  const geo = (k) => {
    const g = new THREE.BufferGeometry(), a = (n, v, s) => g.setAttribute(n, new THREE.BufferAttribute(v, s)), c = BIN[k + '_c'], C = new Float32Array(c.length), q = BIN[k + '_s'], l = BIN[k + '_l'], n = q.length / 10, s0 = new Float32Array(n * 4), s1 = new Float32Array(n * 4), s2 = new Float32Array(n * 4);
    for (let i = 0; i < c.length; i++) C[i] = lin[Math.min(1024, Math.max(0, Math.round(c[i] * 1024)))];
    for (let i = 0; i < n; i++) { for (let j = 0; j < 4; j++) { s0[i * 4 + j] = q[i * 10 + j]; s1[i * 4 + j] = q[i * 10 + 4 + j]; s2[i * 4 + j] = j < 2 ? q[i * 10 + 8 + j] : l[i * 2 + j - 2]; } }
    a('position', BIN[k + '_p'], 3); a('normal', BIN[k + '_n'], 3); a('color', C, 3); a('aM', BIN[k + '_m'], 4); a('aA', BIN[k + '_a'], 4); a('aS0', s0, 4); a('aS1', s1, 4); a('aS2', s2, 4); g.setIndex(new THREE.BufferAttribute(new Uint32Array(BIN[k + '_i']), 1)); g.boundingSphere = S.clone(); return g;
  };
  const UL = [{ value: new THREE.Vector2(1, 1) }, { value: new THREE.Vector2(0, -1) }], ph = D.map((d) => d[5]), PH = `float saPh(int i) { return ${[0, 1, 2, 3, 4].map((i) => 'i == ' + i + ' ? ' + f1(ph[i])).join(' : ')} : ${f1(ph[5])}; }`;
  const COMMON = `
uniform float uT, uPx; attribute vec4 aM, aA, aS0, aS1, aS2; varying vec4 vM; varying vec4 vX; varying vec3 vPo; varying vec2 vSV; vec3 gP;
#if NUM_DIR_LIGHTS > 0
struct DirectionalLight { vec3 direction; vec3 color; };
uniform DirectionalLight directionalLights[NUM_DIR_LIGHTS];
#endif
${PH}
float saBob(int i) { return 0.045 * sin(uT * ${f1(W)} + saPh(i) + 0.6); }
float saSway() { return 0.030 * sin(uT * 1.7) + 0.012 * sin(uT * 3.1 + 1.0); }
void saRot(inout vec2 p, inout vec2 n, vec2 c, float a) { float s = sin(a), k = cos(a); mat2 m = mat2(k, s, -s, k); p = c + m * (p - c); n = m * n; }
float saVis(vec3 d) {
  float v = aS0.x * 0.282095 + 0.488603 * (aS0.y * d.y + aS0.z * d.z + aS0.w * d.x) + 1.092548 * (aS1.x * d.x * d.y + aS1.y * d.y * d.z + aS1.w * d.x * d.z) + 0.315392 * aS1.z * (3.0 * d.z * d.z - 1.0) + 0.546274 * aS2.x * (d.x * d.x - d.y * d.y);
  return smoothstep(0.22, 0.80, v);
}`;
  const SUN = (inst) => `
{ vec2 sv = vec2(1.0); mat3 oM = ${inst ? 'mat3(modelViewMatrix) * mat3(instanceMatrix)' : 'mat3(modelViewMatrix)'};
#if NUM_DIR_LIGHTS > 0
  sv.x = saVis(normalize(directionalLights[0].direction * oM));
#endif
#if NUM_DIR_LIGHTS > 1
  sv.y = saVis(normalize(directionalLights[1].direction * oM));
#endif
  vSV = sv; vM = aM; vPo = position; }`;
  const L = M.lant, LG = `
float saLamp(vec3 p, vec3 n) { float r = 0.0; vec3 d; float q; ${L.map((c) => `d = vec3(${c.map(f1).join(', ')}) - p; q = dot(d, d); r += 0.16 * max(0.0, 0.3 + 0.7 * dot(d, n) / sqrt(q)) / (q * 0.24 + 0.03);`).join(' ')} return r; }`;
  const deerV = `
{ vec3 p = position, n = objectNormal; if (aM.w > 0.5 && aM.w < 1.5 && iD.z > 0.5) p += (p - vec3(1.262, 0.300, 0.0)) * 0.38; float ph = uT * ${f1(W)} + iD.x, id = aA.x, w1 = aA.y, w2 = aA.z, w3 = aA.w;
  if (id < 3.5) {
    bool fr = id < 1.5; float sd = mod(id, 2.0), lp = ph + (sd > 0.5 ? 0.0 : -0.75) + (fr ? 0.0 : 2.75), s = sin(lp), c = cos(lp);
    if (fr) { float b = 0.5 + 0.5 * sin(lp + 1.75); saRot(p.xy, n.xy, vec2(0.366, -0.790), -(0.25 + 0.65 * b) * w3); saRot(p.xy, n.xy, vec2(0.380, -0.545), -(0.12 + 1.15 * b * b) * w2); saRot(p.xy, n.xy, vec2(0.385, -0.090), (0.42 + 0.60 * s) * w1); }
    else { float b = 0.5 + 0.5 * sin(lp + 1.35); saRot(p.xy, n.xy, vec2(-0.612, -0.790), (-0.45 + 0.30 * s) * w3); saRot(p.xy, n.xy, vec2(-0.668, -0.490), (-0.30 + 0.95 * b * b) * w2); saRot(p.xy, n.xy, vec2(-0.500, -0.020), (-0.20 + 0.52 * s) * w1); }
  } else if (id < 4.5) saRot(p.xy, n.xy, vec2(0.52, 0.05), 0.055 * sin(ph + 2.2) * w1);
  else { saRot(p.xy, n.xy, vec2(-0.76, 0.13), (0.10 + 0.16 * sin(ph * 2.0)) * w1); p.z += 0.02 * w1 * sin(ph + 1.0); }
  saRot(p.xy, n.xy, vec2(0.0), 0.040 * sin(ph - 0.7)); p.y += 0.045 * sin(ph + 0.6);
  gP = p; objectNormal = n; vNy = n.y; vec3 gp = (instanceMatrix * vec4(p, 1.0)).xyz, gn = normalize(mat3(instanceMatrix) * n);
  vX = vec4(aS2.y, saLamp(gp, gn) * aS2.y + aS2.w, aS2.z * iD.z, id < 3.5 ? w1 : id < 4.5 ? 0.55 * w1 : 0.0); vTn = iD.y; vNo = iD.z; }`;
  const sleighV = `
{ vec3 p = position, n = objectNormal; float k = aA.x;
  if (k > 0.5 && k < 1.5) {   // 挥手：平常手放低一点，隔一阵子举起来摇几下
    float c = mod(uT, 9.0), w = smoothstep(0.6, 1.5, c) * (1.0 - smoothstep(5.4, 6.6, c)); vec3 e = vec3(${M.arm[0].map(f1).join(', ')}), s = vec3(${M.arm[1].map(f1).join(', ')});
    saRot(p.zy, n.zy, e.zy, ((0.30 * sin(uT * 7.0) - 0.16) * w - 0.12 * (1.0 - w)) * aA.z); saRot(p.zy, n.zy, s.zy, (0.06 * w - 0.34 * (1.0 - w)) * aA.y);
  } else if (k > 1.5 && k < 2.5) { vec3 h = vec3(${f1(M.hook[0])}, ${f1(M.hook[1])}, aA.y * ${f1(M.hook[2])}); saRot(p.zy, n.zy, h.zy, 0.09 * sin(uT * 2.3 + aA.y)); saRot(p.xy, n.xy, h.xy, -0.10 + 0.08 * sin(uT * 1.9 + aA.y * 2.0)); }
  else if (k > 3.5 && k < 4.5) { p.z += aA.y * (0.030 * sin(uT * 4.3) + 0.012 * sin(uT * 9.1)); p.y += aA.y * 0.022 * sin(uT * 5.1 + 1.0); }
  float sw = saSway(), pt = 0.006 * sin(uT * 1.7 + 0.8);
  if (k > 2.5 && k < 3.5) {   // 缰绳：两头跟着鹿和雪橇一起上下，中间自己轻轻晃
    float u = clamp(aA.y, 0.0, 2.999), fu = fract(u); int i = int(u), b = aA.z > 0.0 ? 0 : 1; float y0 = saBob(i * 2 + b), y1 = i < 2 ? saBob(i * 2 + 2 + b) : sw;
    float me = -(modelViewMatrix * vec4(p, 1.0)).z * uPx / length(modelMatrix[0].xyz); p += n * max(0.0, me * (aM.y > 0.3 ? 1.55 : 1.20) - (aM.y > 0.3 ? 0.026 : 0.0143));   // me＝一个像素等于几米；绳子直径至少将近三个像素
    p.y += mix(y0, y1, fu) + aA.w * sin(uT * 7.3 + p.x * 2.6 + aA.z); p.z += aA.w * 0.7 * sin(uT * 5.2 + p.x * 1.9);
  } else { saRot(p.xy, n.xy, vec2(${f1(M.sleigh[0])}, 0.0), pt); p.y += sw; }
  gP = p; objectNormal = n; vNy = n.y; vX = vec4(aS2.y, aS2.z, 0.0, 1.0); vTn = 1.0; vNo = k > 2.5 && k < 3.5 && aM.y < 0.3 ? -1.0 : 0.0; }`;   // vNo＝-1：缰绳拉绳（夜里要有一条细亮边）
  let LU = null; const v2 = new THREE.Vector2(), px = (r, _s, cam) => { const rt = r.getRenderTarget(), h = rt ? rt.height : r.getDrawingBufferSize(v2).y; U.uPx.value = 2 / (cam.projectionMatrix.elements[5] * Math.max(1, h)); };   // 一个像素在一米远的地方有多宽
  const mk = (inst, lv) => {
    const m = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.8, metalness: 0, vertexColors: true }); m.name = inst ? 'santadeer' : 'santasleigh';
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U); sh.uniforms.uL = UL[lv]; if (inst) LU = sh.uniforms;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + COMMON + (inst ? '\nattribute vec4 iD;' + LG : '') + '\nvarying float vTn, vNo, vNy;')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + SUN(inst) + (inst ? deerV : sleighV)).replace('#include <begin_vertex>', 'vec3 transformed = gP;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uT, uK; uniform vec2 uL; varying vec4 vM, vX; varying vec3 vPo; varying vec2 vSV; varying float vTn, vNo, vNy; float saF = 0.0, saEy = 1.0;${NOISE}`)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + FADE)
        .replace('#include <color_fragment>', `#include <color_fragment>
  float saFz = clamp(vM.z, 0.0, 1.0), saPx = max(length(dFdx(vPo)), length(dFdy(vPo))), saHt = 0.0;
  { vec3 q = vPo; float d1 = 1.0 - smoothstep(0.012, 0.05, saPx), d2 = 1.0 - smoothstep(0.005, 0.02, saPx);
    // 毛：顺着长的方向的短毛（座标先轻轻揉弯、斜一点点，才不会一格一格像拉长的贴图）；远看只剩很柔的深浅
    float d0 = 1.0 - smoothstep(0.030, 0.10, saPx), wa = saN(q * 5.0) - 0.5, wb = saN(q * 5.0 + 11.0) - 0.5; vec3 qb = vec3(q.x + 0.30 * q.y, q.y - 0.30 * q.x, q.z) + vec3(wb, wa, wb) * 0.10, qd = q + vec3(wa, wb, wa) * 0.045;
    float a = mix(0.55 * saN(qb * vec3(15.0, 52.0, 52.0)) + 0.45 * saN(qb.xzy * vec3(23.0, 71.0, 71.0) + 7.0), saN(qd * vec3(34.0, 9.0, 34.0) + 7.0), vX.w), b = d2 > 0.0 ? mix(saN(qb * vec3(38.0, 150.0, 150.0) + 3.0), saN(qd * vec3(96.0, 24.0, 96.0) + 5.0), vX.w) : 0.5;
    float h = (a - 0.5) * d1 * mix(0.80, 1.0, vX.w) + (b - 0.5) * 0.75 * d2; saHt = h * saFz * mix(0.0050, 0.0095, vX.w); h += (wa + wb) * 0.30 * d0 * saFz * (1.0 - vX.w); diffuseColor.rgb *= 1.0 + h * mix(0.10, 0.62, saFz) * (1.0 - clamp(vM.y, 0.0, 1.0));
    diffuseColor.rgb *= mix(1.0, vTn, step(0.95, saFz)); }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vM.x, 0.05, 1.0);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(vM.y, 0.0, 1.0);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float sc = length(dx) / max(1e-6, length(dFdx(vPo))), hx = dFdx(saHt) * sc, hy = dFdy(saHt) * sc; vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float dt = dot(dx, r1); vec3 g = sign(dt) * (hx * r1 + hy * r2); g *= min(1.0, 1.1 * abs(dt) / max(1e-12, length(g))); if (saFz > 0.05 && abs(dt) > 1e-10) normal = normalize(max(abs(dt), 1e-9) * normal - g); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float fl = 0.93 + 0.05 * sin(uT * 7.1) + 0.03 * sin(uT * 17.3), ey = 1.0; vec3 warm = vec3(1.0, 0.50, 0.17); bool nose = vM.w > 0.5 && vM.w < 1.3 && vNo > 0.5;
#if NUM_DIR_LIGHTS > 0
    ey = 1.0 - smoothstep(0.8, 2.2, dot(directionalLights[0].color, vec3(0.3, 0.6, 0.1)));   // 太阳越弱，灯照出来的光看起来越亮（眼睛适应暗处）
#endif
    warm *= mix(${inst ? '0.75' : '0.42'}, 1.75, ey); saEy = ey;
    float lq0 = vX.y * 1.9; lq0 /= 1.0 + 0.62 * max(0.0, lq0 - 0.45); totalEmissiveRadiance += diffuseColor.rgb * warm * (lq0 * fl);   // 提灯照到的地方（先算好哪里照得到）
    totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.07, 0.03) * vX.z * 0.7;   // 红鼻子照到自己的脸
    if (vM.y > 0.4) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.62, 0.26) * (0.13 * ey);   // 夜里金线自己微微发亮，花纹才认得出来
    if (nose) { diffuseColor.rgb = vec3(0.62, 0.008, 0.008); totalEmissiveRadiance += vec3(1.0, 0.012, 0.010) * (mix(0.22, 0.70, ey) + 0.2 * ey * sin(uT * 2.4)); } else if (vNo > -0.5 && vM.w > ${inst ? '1.5' : '0.5'}) totalEmissiveRadiance += vec3(1.0, 0.47, 0.13) * (vM.w * 1.25) * fl;
    if (vM.x < 0.10) { vec3 sn = normalize(normal); totalEmissiveRadiance += vec3(1.0, 0.86, 0.66) * mix(0.30, 0.75, ey) * smoothstep(0.86, 0.95, dot(sn, normalize(vec3(0.30, 0.62, 0.72)))); }   // 眼睛里的一点小亮光
  }`)
        .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= UNROLLED_LOOP_INDEX == 0 ? vSV.x : vSV.y;') + `
#if NUM_DIR_LIGHTS > 0
  { // 毛茸茸的边：光从后面来，轮廓的毛会透亮一圈
    float rf = pow(1.0 - clamp(dot(normal, geometryViewDir), 0.0, 1.0), 3.0); saF = rf * saFz * step(-0.5, vNo); float bk = smoothstep(-0.2, 0.9, dot(-geometryViewDir, directionalLights[0].direction));
    reflectedLight.directDiffuse += directionalLights[0].color * (diffuseColor.rgb * 0.8 + 0.06) * (saF * bk * 0.42 * vSV.x); }
#endif`)
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
  { float ao = clamp(vX.x, 0.0, 1.0); reflectedLight.indirectDiffuse *= mix(vec3(1.0), vec3(1.15, 0.80, 0.55), max(step(vNo, -0.5), 0.8 * step(0.03, vM.y) * step(vM.y, 0.08)) * saEy) * mix(0.26, 1.0, ao) * (1.0 + 0.7 * saF + (0.25 + 0.85 * saEy) * pow(1.0 - clamp(dot(normal, geometryViewDir), 0.0, 1.0), 2.5)); reflectedLight.indirectSpecular *= mix(0.16, 1.0, ao * ao) * (1.0 - 0.92 * step(vNo, -0.5));
    float lq = step(0.03, vM.y) * step(vM.y, 0.08), rp = step(vNo, -0.5), nv = 1.0 - clamp(dot(normal, geometryViewDir), 0.0, 1.0); vec3 ds = reflectedLight.directSpecular; ds *= mix(vec3(1.0), vec3(0.22, 0.07, 0.04), rp); float dm = max(ds.r, max(ds.g, ds.b));   // 绳子的高光几乎拿掉：边缘的像素才不会一点一点亮，看起来像虚线
   
    reflectedLight.directSpecular = ds / (1.0 + dm / mix(0.24, 3.0, clamp(vM.y * 1.6, 0.0, 1.0))) * mix(vec3(1.0), diffuseColor.rgb / max(0.02, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))), 0.45 * lq);   // 高光压一压：漆面是一道看得出红漆的亮，不会死白一片
#if NUM_HEMI_LIGHTS > 0
    vec3 sk = vec3(dot(hemisphereLights[0].skyColor, vec3(0.4, 0.4, 0.2))), cool = sk * vec3(0.86, 1.0, 1.32); float nv2 = nv * nv, ao5 = 0.35 + 0.65 * ao;
    float cv = exp(-pow((vNy + 0.42) / 0.20, 2.0)), ant = ${inst ? 'step(0.53, vM.x) * step(vM.x, 0.57) * step(vM.z, 0.02)' : '0.0'}, wd = step(0.01, vM.y) * step(vM.y, 0.03);
    reflectedLight.indirectSpecular += cool * mix(vec3(1.0), vec3(1.05, 0.88, 0.72), lq) * saEy * (ao5 * lq * (0.10 * nv2 * nv2 + 0.034 * cv + 0.11 * cv * nv2) + wd * ao5 * (0.022 * smoothstep(0.1, 0.9, abs(vNy)) + 0.10 * nv2 * nv) + ant * (0.05 * nv + 0.34 * nv2 * nv) + ${inst ? '0.10 * saF' : '0.34 * nv2 * nv * step(0.28, saFz) * step(-0.5, vNo)'} * (0.4 + 0.6 * ao));   // 夜里：漆面往下弯的地方、滑板、鹿角外缘、手套和白毛的边，各有一条细细的月光
    reflectedLight.indirectSpecular += rp * saEy * vec3(1.0, 0.40, 0.15) * (0.022 + 0.085 * smoothstep(0.0, 0.95, vNy));   // 绳子上缘一条细细的暖光
#endif
  }`);
      m.userData.ok = ['vSV.x : vSV.y', 'mix(0.0050, 0.0095', 'lq0 = vX.y * 1.9', 'roughnessFactor = clamp(vM.x', '0.85 * saEy'].every((s) => sh.fragmentShader.includes(s)) && sh.vertexShader.includes('transformed = gP');   // 检查用
    };
    m.customProgramCacheKey = () => 'santa3' + (inst ? 'd' : 's'); return m;
  };
  // 近看：领头两只（红鼻子那只最显眼）细一点、后面四只省一点；远看：六只同一份
  const md = mk(true, 0), ms = mk(false, 0), fd = mk(true, 1), fs = mk(false, 1), mt = new THREE.Matrix4(), qt = new THREE.Quaternion(), ax = new THREE.Vector3(0, 0, 1), LV = [[], []], tri = [0, 0];
  const put = (o, lv, n) => { o.castShadow = o.receiveShadow = false; o.onBeforeRender = px; obj.add(o); LV[lv].push(o); tri[lv] += o.geometry.index.count / 3 * n; };
  const herd = (k, m, L0, lv) => {
    const g = geo(k), im = new THREE.InstancedMesh(g, m, L0.length), id = new Float32Array(L0.length * 4);
    L0.forEach((q, i) => { const d = D[q]; qt.setFromAxisAngle(ax, d[3] * Math.PI / 180); im.setMatrixAt(i, mt.compose(new THREE.Vector3(d[0], d[1], d[2]), qt, new THREE.Vector3(d[4], d[4], d[4]))); id.set([d[5], d[6], d[7], 0], i * 4); });
    g.setAttribute('iD', new THREE.InstancedBufferAttribute(id, 4)); im.boundingSphere = S.clone(); im.name = 'santadeer'; put(im, lv, L0.length);
  };
  if (half) herd('m', md, [0, 1, 2, 3, 4, 5], 0); else { herd('d', md, [0, 1], 0); await frame(); herd('m', md, [2, 3, 4, 5], 0); } await frame(); herd('f', fd, [0, 1, 2, 3, 4, 5], 1); await frame();
  { const a = new THREE.Mesh(geo('s'), ms); await frame(); const b = new THREE.Mesh(geo('g'), fs); await frame(); a.name = b.name = 'santasleigh'; put(a, 0, 1); put(b, 1, 1); for (const o of LV[1]) o.visible = false; }
  // 星尘尾巴＋提灯和红鼻子的光晕（一次画完）：aQ＝[从哪里出来 xyz, 种类]，aR＝四个乱数
  let sd = 61; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, N0 = half ? 1000 : 2700, NS = 9, N = N0 + 3 + NS, aQ = new Float32Array(N * 4), aR = new Float32Array(N * 4);
  for (let i = 0; i < N0; i++) {
    const r = rnd(), hf = r > 0.86; let x, y, z; if (hf) { const d = D[Math.floor(rnd() * 6)], f = rnd() < 0.5; x = d[0] + (f ? 0.55 : -0.95) + 0.3 * rnd(); y = d[1] - 0.80; z = d[2] + (rnd() < 0.5 ? -0.12 : 0.12); } else if (r < 0.75) { x = M.sleigh[0] - 1.60; y = M.sleigh[1] - 0.86; z = rnd() < 0.5 ? -0.45 : 0.45; } else { x = M.sleigh[0] - 1.55; y = M.sleigh[1] - 0.66 + 0.50 * rnd(); z = (rnd() - 0.5) * 0.8; }   // 大半从两条滑板尾端出来，一部分从车尾，蹄子下各一小撮
    aQ.set([x, y, z, hf ? 1 : 0], i * 4); aR.set([rnd(), rnd(), rnd(), rnd()], i * 4); if (r < 0.75 && i % 8 === 0) aQ[i * 4 + 3] = 0.25;
  }
  [[...L[0], 2], [...L[1], 2], [D[0][0] + 1.262 * Math.cos(0.122) - 0.30 * Math.sin(0.122), D[0][1] + 1.272 * Math.sin(0.122) + 0.30 * Math.cos(0.122), D[0][2], 3]].forEach((q, i) => aQ.set(q, (N0 + i) * 4));
  for (let i = 0; i < NS; i++) { const j = N0 + 3 + i; aQ.set([M.sleigh[0] - 1.60, M.sleigh[1] - 0.80, i % 2 ? -0.40 : 0.40, 0.5], j * 4); aR.set([i / NS + 0.05 * rnd(), rnd(), rnd(), rnd()], j * 4); }   // 九颗大的四角闪星，平均散在带子上
  const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); gp.setAttribute('aQ', new THREE.BufferAttribute(aQ, 4)); gp.setAttribute('aR', new THREE.BufferAttribute(aR, 4)); gp.boundingSphere = new THREE.Sphere(new THREE.Vector3(-4, 0, 0), 12);
  const mp = new THREE.PointsMaterial({ color: '#FFFFFF', size: 1, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, fog: false }); mp.name = 'santadust';
  mp.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uEy; attribute vec4 aQ, aR; varying vec4 vC; varying float vKd; float gS;').replace('#include <begin_vertex>', `
  vec3 transformed = aQ.xyz; float kd = aQ.w; vKd = kd;
  if (kd < 1.5) {
    bool hf = kd > 0.75, st = kd > 0.4 && !hf, pf = kd > 0.1 && kd < 0.4; float lf = fract(aR.x + uT * (hf ? 0.50 : st ? 0.075 : 0.080 + 0.045 * aR.y)), d = hf ? 1.25 * lf : 9.6 * pow(lf, st ? 1.15 : 1.65), a = aR.w * 6.2832, w = sqrt(aR.z), sp = hf ? 0.05 + 0.26 * lf : 0.05 + 0.88 * smoothstep(-0.12, 1.15, lf) * (pf ? 0.75 : 1.0);   // 前三分之一挤在一起连成带子，再慢慢散开
    transformed.x -= d; transformed.yz += vec2(sin(a), cos(a)) * w * sp; transformed.z *= hf ? 1.0 : 1.0 - 0.30 * lf;
    transformed.y += hf ? -0.30 * lf * lf : -0.050 * d - 0.004 * d * d + 0.30 * lf * sin(d * 0.85 - uT * 1.3); transformed.z += hf ? 0.0 : 0.26 * lf * cos(d * 0.70 - uT * 1.1);   // 整条带子慢慢打转
    float big = step(0.982, aR.y), tw = 0.5 + 0.5 * sin(uT * (3.0 + 6.0 * aR.z) + aR.w * 40.0), day = 1.0 - uEy; gS = (0.060 + 0.060 * aR.w * aR.w + 0.15 * big) * (1.0 - 0.35 * lf) * (1.0 + 0.45 * day);
    float al = smoothstep(0.0, 0.03, lf) * pow(1.0 - lf, hf ? 0.9 : 1.15) * mix(0.62 + 0.38 * tw * tw, 0.70 + 0.30 * tw, day); vec3 co = mix(mix(vec3(1.0, 0.39, 0.010), vec3(0.95, 0.24, 0.004), 0.45 * lf + 0.55 * aR.z), mix(vec3(1.0, 0.41, 0.045), vec3(1.0, 0.27, 0.018), lf * 0.4 + 0.6 * aR.z), uEy) * (mix(0.74, 0.62, uEy) + 0.12 * big);
    if (pf) { gS = 0.42 + 1.15 * lf; al = mix(0.18, 0.120, uEy) * smoothstep(0.0, 0.04, lf) * pow(1.0 - lf, 1.7); co = mix(vec3(1.0, 0.34, 0.012) * 0.72, vec3(0.60, 0.235, 0.030), uEy); }
    if (st) { gS = 0.72 + 0.25 * aR.y; al = smoothstep(0.0, 0.08, lf) * (1.0 - smoothstep(0.70, 1.0, lf)) * (0.72 + 0.28 * sin(uT * (1.6 + aR.z) + aR.w * 20.0)); co = mix(vec3(1.0, 0.56, 0.10) * 1.7, vec3(1.0, 0.47, 0.075) * 1.10, uEy); }
    vC = vec4(co, al);
  } else if (kd < 2.5) { gS = 1.35; vC = vec4(vec3(1.0, 0.52, 0.17) * mix(0.20, 0.30, uEy), 0.95 + 0.05 * sin(uT * 7.1)); }
  else { gS = 0.62; vC = vec4(vec3(1.0, 0.05, 0.02) * mix(0.06, 0.34, uEy), 0.9 + 0.1 * sin(uT * 2.4)); }`)
      .replace('gl_PointSize = size;', 'float oS = length(modelMatrix[0].xyz), pw = gS * oS * projectionMatrix[1][1] * scale / max(0.1, -mvPosition.z); if (vKd < 1.5) { vC.a *= min(1.0, pw * pw / 2.4); pw = max(pw, 1.8); } if (vKd > 0.4 && vKd < 0.75) pw = max(pw, 9.0); gl_PointSize = pw * size; mvPosition.xyz *= 1.0 - (vKd > 1.5 ? 0.35 * oS : 0.0) / max(1.0, length(mvPosition.xyz)); gl_Position = projectionMatrix * mvPosition;')
      .replace('#ifdef USE_SIZEATTENUATION', '#ifdef SA_NO');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uK; varying vec4 vC; varying float vKd;').replace('#include <color_fragment>', `#include <color_fragment>
  { vec2 q = gl_PointCoord * 2.0 - 1.0; float r2 = dot(q, q); if (r2 > 1.0) discard; float e = 1.0 - r2, g; if (vKd < 1.5) { float st = max(0.0, 1.0 - abs(q.x) * 14.0) * (1.0 - abs(q.y)) + max(0.0, 1.0 - abs(q.y) * 14.0) * (1.0 - abs(q.x)); g = vKd > 0.1 && vKd < 0.4 ? exp(-r2 * 3.0) * e : vKd > 0.4 && vKd < 0.75 ? min(1.0, 1.5 * exp(-r2 * 38.0) + 0.10 * exp(-r2 * 6.0) + 1.1 * (pow(max(0.0, 1.0 - abs(q.x) * 9.0), 1.5) * pow(1.0 - abs(q.y), 2.0) + pow(max(0.0, 1.0 - abs(q.y) * 9.0), 1.5) * pow(1.0 - abs(q.x), 2.0))) : min(1.0, 1.7 * exp(-r2 * 7.0) * e + 0.45 * st * e); } else { float r = sqrt(r2); g = (0.10 / (r + 0.10) - 0.0909) * e * 1.1; }
    diffuseColor = vec4(vC.rgb * (1.0 + 0.45 * g * g * g * step(vKd, 1.5)), g * vC.a * uK); }`)
      .replace('#include <premultiplied_alpha_fragment>', 'gl_FragColor.rgb *= gl_FragColor.a; gl_FragColor.a *= vKd < 1.5 ? 1.0 : 0.0;');   // 加亮，但星尘自己也遮掉一点后面的天：白天才看得出是金色、不会一片白
    mp.userData.ok = sh.vertexShader.includes('pw * size') && sh.fragmentShader.includes('g * vC.a * uK');
  };
  mp.customProgramCacheKey = () => 'santadust3'; const pt = new THREE.Points(gp, mp); pt.name = 'santadust'; pt.renderOrder = 5; obj.add(pt);
  pt.onBeforeRender = () => { const c = LU && LU.directionalLights && LU.directionalLights.value && LU.directionalLights.value[0] && LU.directionalLights.value[0].color; if (c) { const v = Math.min(1, Math.max(0, (c.r * 0.3 + c.g * 0.6 + c.b * 0.1 - 0.8) / 1.4)); U.uEy.value = 1 - v * v * (3 - 2 * v); } };   // 跟鹿用同一个「现在多暗」：白天、黄昏的星尘要深一点、实一点才看得到
  // 换级：far＝离镜头几米（外面给的真的距离）；150 米外换省面的那份、回到 138 米内才换回来，0.45 秒交叉淡过去
  const R1 = half ? 95 : 150; let want = 0, mixv = 0, last = -1;
  const update = ({ t = 0, k = 1, far = 0 } = {}) => {
    const dt = last < 0 ? 9 : Math.min(0.1, Math.max(0, t - last)); last = t; U.uT.value = t % 5400; U.uK.value = k; obj.visible = k > 0.004; if (!obj.visible) { last = -1; return; }
    want = far > R1 ? 1 : far < R1 * 0.92 ? 0 : want; mixv += Math.max(-dt / 0.45, Math.min(dt / 0.45, want - mixv));
    UL[0].value.x = 1 - mixv; UL[1].value.x = mixv; for (const o of LV[0]) o.visible = mixv < 0.999; for (const o of LV[1]) o.visible = mixv > 0.001;
  };
  // 先传进显卡：一次只画一件、每个点都丢掉（看不见），分摊到好几格，他第一次飞出来时才不会卡一下。回 false＝全部传完了
  const ALL = [...LV[0], ...LV[1], pt], warm = (i) => { const on = i < ALL.length; U.uK.value = 0; ALL.forEach((o, j) => { o.visible = on ? j === i : o === pt; o.frustumCulled = !on; }); obj.visible = on; last = -1; return on; };
  const all = () => { U.uK.value = 0; for (const o of ALL) o.visible = true; obj.visible = true; };   // 开启时跟整座城一起先画一次（看不见）
  return { obj, update, warm, all, len: 12.6, tris: tri[0], trisFar: tri[1], lv: () => [+mixv.toFixed(2), LV[0][0].visible, LV[1][0].visible], mats: [md, ms, mp, fd, fs] };
}
