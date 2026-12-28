// 第 61 层：先算好的光（2026-12-24 用户「渲染要电影质感的」「听说网页版可以使用光追了是吗？」）
// 浏览器还不能用显卡光追，所以先在电脑上用光线追踪算好（_local/r14/keep10/gi/gi_bake.py）：主岛切成 1.25 米一格、三个高度，
//   每一格记着「看得到多少天空、偏哪边」和「白天 / 黄昏的阳光从地面、墙上弹过来多少、什么颜色」，存成四张小图。
// 以前：天光到处一样亮，窄巷、屋檐底下、两栋楼中间跟空地一样亮，所以看起来平平的、像模型。
// 现在：每个材质算天光时查这几张图——窄巷暗、广场亮、晒到太阳的石板把暖光弹到对面的墙上。
// 图载好以前照旧（uGi.x＝0），载好后一秒左右淡进来；载不到就一直照旧。
import * as THREE from 'three';
import { PXK } from './noise.js';

const X0 = -640, Z0 = -1360, SPAN = 1280, HL = [0.8, 4.5, 13];   // 跟 gi_bake.py 一样
const GLSL = (cx, cz) => `
uniform sampler2D tGi; uniform vec4 uGi; uniform vec3 uGiSun; uniform vec2 uGiW; uniform vec4 uMoD, uKy, uKf, uKs; uniform vec3 uKw, uKc, uKu; float giH = 9.0, giO = 1.0;   // uKy＝天光最亮的那一边、几成；uKw / uKc / uKu＝朝那边、背着、朝天的面各乘什么颜色；uKf＝墙根压暗、窄处压暗、太阳的亮部收多少、檐下压暗；uKs＝石板映出天边的光。uMoD＝月光从哪来、多强（只有夜里）
vec4 giS(vec2 p, float l) { return texture2D(tGi, vec2((l + p.x) / 3.0, (0.5 + p.y) / 1.5)); }   // 天空（上面三分之二：三个高度横着排）
vec4 giB(vec2 p, float l) { return texture2D(tGi, vec2((l + p.x) / 6.0, p.y / 3.0)); }           // 弹光（下面三分之一的左半边）、第 4 格＝地面和房子多高
// P、N、R＝世界座标的位置、法线、反射方向；irr＝天光、ibl＝环境图的漫射、rad＝环境图的反光
void giLight(vec3 P, vec3 N, vec3 R, vec3 sky, vec3 grd, inout vec3 irr, inout vec3 ibl, inout vec3 rad) {
  vec2 p = (P.xz + N.xz * 1.1 - vec2(${X0}.0, ${Z0}.0)) / ${SPAN}.0, q = min(p, 1.0 - p); float k = uGi.x * smoothstep(0.0, 0.03, min(q.x, q.y)) * smoothstep(92.0, 122.0, distance(P.xz, vec2(${cx.toFixed(1)}, ${cz.toFixed(1)})));   // 城堡自己有算好的明暗，这里让开
  if (k <= 0.001) return;
  p = clamp(p, vec2(0.0012), vec2(0.9988)); vec2 gh = giB(p, 3.0).rg * vec2(90.0, 127.5); float h = P.y + N.y * 0.4 - gh.x; giH = h; float tp = max(${HL[2]}.0, gh.y + 0.6), l = h < ${HL[1]} ? clamp((h - ${HL[0]}) / ${(HL[1] - HL[0]).toFixed(2)}, 0.0, 1.0) : 1.0 + clamp((h - ${HL[1]}) / (tp - ${HL[1]}), 0.0, 1.0), i = min(1.0, floor(l)), f = l - i;
  k *= (1.0 - smoothstep(tp + 4.0, tp + 30.0, h)) * (1.0 - smoothstep(58.0, 84.0, gh.x)); if (k <= 0.001) return;   // 很高的塔尖、山上：看得到整片天，照旧
  vec4 a = mix(giS(p, i), giS(p, i + 1.0), f), b = mix(giB(p, i), giB(p, i + 1.0), f); vec3 d = (a.yzw - 0.5) / 0.75; b *= b;
  float S = clamp(a.x + dot(d, N), 0.0, 1.0); giO = mix(1.0, S, k); S *= mix(1.0, clamp(0.42 + S * 1.25, 0.0, 1.2), uKf.y); float up = 0.5 + 0.5 * N.y, Sr = clamp((a.x + dot(d, R)) / max(0.12, 0.5 + 0.5 * R.y), 0.0, 1.0);
  vec3 bn = (b.rgb * 0.5 * uGiW.x + vec3(1.0, 0.86, 0.7) * b.a * 0.4 * uGiW.y) * uGiSun * (1.0 - 0.6 * N.y);
  irr += (sky * S + grd * uGi.y * (1.0 - S) + bn * uGi.z - mix(grd, sky, up)) * k;
  irr = max(irr, vec3(0.0)); ibl *= mix(1.0, clamp(S / max(up, 0.1), 0.0, 1.1), k); rad *= mix(1.0, 0.1 + 0.9 * Sr, k);
}`;
// 积雪：朝天、看得到天空的面盖一层薄雪（uFro.x＝几成）；一片片厚薄不一样，不会整面一样白
const FROST_GLSL = `
uniform vec4 uFro; uniform float uFpK;
float frH(vec2 q) { vec3 p = fract(vec3(q.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float frN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(frH(i), frH(i + vec2(1.0, 0.0)), f.x), mix(frH(i + vec2(0.0, 1.0)), frH(i + vec2(1.0, 1.0)), f.x), f.y); }`;
const FROST = `
if (uFro.x > 0.001) {
  vec3 fP = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz; float fpx = max(length(dFdx(fP)), length(dFdy(fP))) * uFpK; vec3 fN = normalize((vec4(normal, 0.0) * viewMatrix).xyz); float up = fN.y, wd = 0.0;
#if GI_STONE == 0 && !defined(FROST_GROUND)
  { vec3 gN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); up *= mix(0.72 * smoothstep(0.0, 0.035, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)), 1.0, smoothstep(0.25, 0.7, abs((vec4(gN, 0.0) * viewMatrix).y))); }   // 叶子、布：法线是假的（往上凸），改看真的那一片
#endif
#ifdef FROST_GROUND
  float fG = 1.0;   // 真的草（hill.js）：一律当草地
#elif defined(FROST_GRK)
  float fG = clamp(FROST_GRK, 0.0, 1.0);   // 地面：这一点几成是草地（grass.js 的 grK）
#else
  float fG = 0.0;
#endif
  if (up > 0.0) up = mix(up, 1.0, 0.4 * fG);   // 草坡陡一点也盖得匀
  if (up > 0.02) {
    float far = smoothstep(90.0, 380.0, length(vViewPosition)), hx = length(fN.xz), sl = smoothstep(0.32, 0.5, hx); vec2 tg = vec2(-fN.z, fN.x) / max(hx, 1e-3); tg = floor(tg * 6.0 + 0.5) / 6.0; vec2 fq = mix(fP.xz, vec2(dot(fP.xz, tg), fP.y * 1.35), step(0.5, sl)); wd = dot(fN.xz, vec2(0.62, -0.42)) * 0.2;
    float n1 = frN(fq * 0.42 + 3.0), n2 = mix(frN(fq * 1.9 + 7.0), 0.5, smoothstep(0.13, 0.36, fpx)), n3 = far > 0.99 ? 0.5 : mix(frN(fq * vec2(7.0, 9.0)), 0.5, smoothstep(0.025, 0.075, fpx)), n = n1 * 0.46 + n2 * 0.32 + n3 * 0.22, S = 1.0, h = 9.0;
    vec2 p = (fP.xz - vec2(${X0}.0, ${Z0}.0)) / ${SPAN}.0, q = min(p, 1.0 - p); float in1 = uGi.x * smoothstep(0.0, 0.02, min(q.x, q.y));
    if (in1 > 0.0) { p = clamp(p, vec2(0.0012), vec2(0.9988)); vec2 gh = giB(p, 3.0).rg * vec2(90.0, 127.5); h = fP.y - gh.x; float Sf = mix(0.5, 1.0, smoothstep(0.8, 4.0, h)); if (far > 0.99) S = Sf; else { float l = h < ${HL[1]} ? clamp((h - ${HL[0]}) / ${(HL[1] - HL[0]).toFixed(2)}, 0.0, 1.0) : 1.0 + clamp((h - ${HL[1]}) / ${(HL[2] - HL[1]).toFixed(2)}, 0.0, 1.0), i = min(floor(l), 1.0); vec4 a = mix(giS(p, i), giS(p, i + 1.0), l - i); S = clamp(a.x + (a.z - 0.5) / 0.75, 0.0, 1.0); S = mix(S, Sf, smoothstep(0.6, 0.99, far)); } if (h > gh.y + 0.2) S = 1.0; S = mix(1.0, S, in1); if (gh.x > 58.0) h = max(h, 2.0); }
    float s = smoothstep(0.30, 0.60, up + wd + (n - 0.5) * 0.6 + (dot(diffuseColor.rgb, vec3(0.33)) - 0.12) * 0.35 * (1.0 - far)) * smoothstep(0.30, 0.66, S), gr = smoothstep(0.0, 0.035, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)), st = 1.0 - smoothstep(0.3, 1.0, h);
    gr = max(gr, fG);   // 草地：草根之间的土也一样盖雪（夜里草的颜色收得很灰，看颜色会被当成石板）
    if (in1 < 1.0) st = max(st, (1.0 - in1) * smoothstep(0.012, 0.045, diffuseColor.r - diffuseColor.b) * (1.0 - gr) * smoothstep(0.80, 0.94, up) * (1.0 - smoothstep(15.0, 24.0, fP.y)));
#ifdef FROST_RK
    st *= 1.0 - clamp(FROST_RK, 0.0, 1.0);   // 岩石上没人走，雪不会被踩掉
#endif
    s *= mix(1.0, mix(0.85 * smoothstep(0.56, 0.74, n + 0.10 * (1.0 - S)), mix(0.82, 0.88, fG), gr), st);   // 街上：人踩掉了，只剩几片；草地照样盖着
#ifdef FROST_GROUND
    s *= FROST_GROUND;
#endif
    s *= uFro.x; vec3 fw = vec3(0.66, 0.74, 0.87) * (0.84 + 0.26 * n2);
#ifdef FROST_DIM
    fw *= FROST_DIM;
#endif
    diffuseColor.rgb = mix(diffuseColor.rgb, fw, s);
#ifdef STANDARD
    roughnessFactor = mix(roughnessFactor, 0.85, s); metalnessFactor *= 1.0 - s;
#endif
  }
}
`;
const CALL = `
#if defined( RE_IndirectDiffuse ) && ( NUM_HEMI_LIGHTS > 0 )
{ vec3 giN = normalize((vec4(geometryNormal, 0.0) * viewMatrix).xyz), giP = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz, giR = (vec4(reflect(-geometryViewDir, geometryNormal), 0.0) * viewMatrix).xyz;
  vec3 giRad = vec3(0.0);
  #if defined( RE_IndirectSpecular )
    giRad = radiance;
  #endif
  giLight(giP, giN, giR, hemisphereLights[0].skyColor, hemisphereLights[0].groundColor, irradiance, iblIrradiance, giRad);
  { float kd = clamp(0.5 + 0.5 * dot(giN, uKy.xyz), 0.0, 1.0), ku = smoothstep(0.5, 0.95, giN.y); vec3 kt = mix(mix(uKc, uKw, kd * kd * (3.0 - 2.0 * kd)), uKu, ku);
    kt *= mix(1.0 - uKf.x, 1.0, max(smoothstep(-0.2, 2.7, giH), ku)) * (1.0 - uKf.w * smoothstep(0.15, 0.85, -giN.y)); kt = mix(vec3(1.0), kt, uKy.w * (1.0 - 0.68 * smoothstep(110.0, 480.0, length(vViewPosition)))); irradiance *= kt; iblIrradiance *= kt; }
  #if defined( RE_IndirectSpecular )
    radiance = giRad;
  #endif
}
#endif
#include <lights_fragment_end>
#if NUM_HEMI_LIGHTS > 0
{ float dm = max(reflectedLight.directDiffuse.r, reflectedLight.directDiffuse.g), dn = uKf.z * (1.0 - 0.7 * smoothstep(110.0, 480.0, length(vViewPosition))); reflectedLight.directDiffuse *= (1.0 - 0.17 * dn * smoothstep(0.35, 1.2, dm)) / (1.0 + dn * max(dm - 0.3, 0.0)); }   // 夕阳正照的浅色墙：太亮的收一点，石纹才看得见
if (uKs.w > 0.001 && GI_STONE > 0) { vec3 sN = normalize((vec4(normal + geometryNormal * 1.5, 0.0) * viewMatrix).xyz); float su = smoothstep(0.55, 0.9, sN.y);   // 石板斜着看：映出天边的晚霞（朝夕阳是金的、另一边是紫蓝的）
  if (su > 0.0) { vec3 sV = normalize((vec4(vViewPosition, 0.0) * viewMatrix).xyz), sR = reflect(-sV, sN); float sf = 0.62 * (1.0 - exp(-1.6 * pow(1.0 - clamp(dot(sN, sV), 0.0, 1.0), 4.0))), sw = clamp(0.5 + 0.5 * dot(normalize(sR.xz + 1e-4), normalize(uKy.xz)), 0.0, 1.0);
    reflectedLight.indirectSpecular += mix(vec3(0.07, 0.085, 0.2), uKs.rgb, sw * sw) * (uKs.w * su * sf * (1.0 - smoothstep(30.0, 130.0, length(vViewPosition))) * smoothstep(0.1, 0.75, giO) * (1.0 - smoothstep(1.03, 1.25, diffuseColor.g / max(diffuseColor.r, 0.01)))); } }   // 草地不映
if (uMoD.w > 0.001) { vec3 mN = normalize((vec4(normal, 0.0) * viewMatrix).xyz), mV = normalize((vec4(vViewPosition, 0.0) * viewMatrix).xyz);
  float mW = clamp(0.5 + 0.5 * dot(mN, uMoD.xyz), 0.0, 1.0), mU = smoothstep(-0.1, 0.65, mN.y) * (1.0 - 0.8 * smoothstep(0.88, 0.98, mN.y)), mF = pow(1.0 - clamp(abs(dot(mN, mV)), 0.0, 1.0), 3.0), mO = uGi.x > 0.5 ? clamp(dot(irradiance, vec3(4.0)), 0.15, 1.0) : 1.0; mW *= mW;
  reflectedLight.indirectSpecular += vec3(0.46, 0.70, 1.16) * uMoD.w * mO * mix(0.55, 1.45, smoothstep(0.015, 0.16, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)))) * (mU * (0.0065 + 0.036 * mW * mW) + mF * (0.006 + 0.05 * mW) * (0.25 + 0.75 * mU)); }
#endif`;
// 环境光的造型（2026-12-24 第十三批）：dir＝天最亮的那一边；w / c / u＝朝那边、背着、朝天的面各乘什么颜色；f＝[墙根压暗, 窄处压暗, 太阳亮部收多少, 檐下压暗]；s＝石板映天边 [颜色, 多亮]
const FORM = {
  day: { dir: [-0.3, 0.25, 0.9], w: [1.2, 1.09, 0.95], c: [0.7, 0.8, 1.0], u: [1.02, 1.06, 1.12], f: [0.46, 0.6, 0.1, 0.45], s: [0.5, 0.6, 0.8, 0.12] },
  dusk: { dir: [0.9, 0.22, 0.42], w: [1.72, 1.06, 0.62], c: [0.55, 0.62, 0.86], u: [0.82, 0.92, 1.05], f: [0.5, 0.7, 1.9, 0.5], s: [1.0, 0.46, 0.16, 0.26] },
  night: { dir: [-0.78, 0.35, -0.2], w: [1.46, 1.58, 1.74], c: [1.12, 0.95, 0.9], u: [0.95, 1.05, 1.18], f: [0.36, 0.35, 0, 0.35], s: [0.12, 0.2, 0.4, 0.0] },
};
// 三种时间：[地面色还留几成（没有阳光直接照到的那一份）, 弹光几倍, 白天那张几成, 黄昏那张几成]
const TIME = { day: [0.42, 1.7, 1, 0], dusk: [0.55, 1.9, 0, 1], night: [1.15, 0, 0, 0] };

export function buildGI({ renderer, sun, castle, params, half, moon = [0, 1, 0] }) {
  const fr = params && params.get('frost'), noFrost = /people|xmas|santa|home|glass|ball/i;
  const px = (v) => { const t = new THREE.DataTexture(new Uint8Array(v), 1, 1); t.needsUpdate = true; return t; }, U = { uFpK: PXK, uFro: { value: new THREE.Vector4(fr !== null && fr !== undefined ? +fr : 1, 0, 0, 0) }, tGi: { value: px([128, 128, 128, 0]) }, uGi: { value: new THREE.Vector4(0, 0.42, 1.25, 0) }, uGiSun: { value: new THREE.Color(0, 0, 0) }, uGiW: { value: new THREE.Vector2(1, 0) }, uMoD: { value: new THREE.Vector4(0, 1, 0, 0) }, uKy: { value: new THREE.Vector4(0, 1, 0, 0) }, uKw: { value: new THREE.Vector3(1, 1, 1) }, uKc: { value: new THREE.Vector3(1, 1, 1) }, uKu: { value: new THREE.Vector3(1, 1, 1) }, uKf: { value: new THREE.Vector4() }, uKs: { value: new THREE.Vector4() } };
  const FT = {}; for (const [n, F] of Object.entries(FORM)) { const l = Math.hypot(...F.dir); FT[n] = [[U.uKy.value, new THREE.Vector4(F.dir[0] / l, F.dir[1] / l, F.dir[2] / l, 1)], [U.uKw.value, new THREE.Vector3(...F.w)], [U.uKc.value, new THREE.Vector3(...F.c)], [U.uKu.value, new THREE.Vector3(...F.u)], [U.uKf.value, new THREE.Vector4(...F.f)], [U.uKs.value, new THREE.Vector4(...F.s)]]; } let form = FT.day;
  const off = params && params.get('nogi') !== null, G = GLSL(castle.x, castle.z), done = new WeakSet(); let ready = false, moT = 0, tgt = TIME.day, last = 0, first = true, ms = 0;
  // 把这一段光接到一棵东西底下每个受光的材质上（要在第一次编译以前叫；同一个材质只接一次）
  function attach(root) {
    if (off) return 0; let n = 0;
    const walk = (o) => { if (o.userData.noGI) return; for (const c of o.children) walk(c); if (!o.isMesh) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || done.has(m) || m.userData.noGI || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) continue; done.add(m); n++; const leafy = m.alphaTest > 0 || m.transparent || (m.side === THREE.DoubleSide && !m.onBeforeCompile.toString().includes('addNight')) || !m.isMeshStandardMaterial;   // 叶子、布、草：不映天边的光
      const f0 = m.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey'), k0 = m.customProgramCacheKey, src = f0.toString();
      m.onBeforeCompile = function (sh, r) {
        f0.call(this, sh, r); if (sh.fragmentShader.includes('uPxK')) sh.uniforms.uPxK = PXK; if (!sh.fragmentShader.includes('#include <lights_fragment_end>') || !sh.fragmentShader.includes('#include <common>')) return;
        Object.assign(sh.uniforms, U); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n#define GI_STONE ' + (leafy ? 0 : 1) + '\n' + G + FROST_GLSL).replace('#include <lights_fragment_end>', CALL); if (!noFrost.test(m.name) && !m.userData.noFrost) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', FROST + '#include <emissivemap_fragment>');
      };
      m.customProgramCacheKey = function () { return (own ? k0.call(this) : src) + '|gi2' + (leafy ? 'l' : ''); };
    } }; walk(root); return n;
  }
  // 四张小图 → 显卡里合成一张（上半：天空多少＋方向；下半：弹光）和一张地面高度
  async function load() {
    if (off) return; const BASE = new URL('./textures/', import.meta.url).href, L = new THREE.TextureLoader(), get = (n, near) => new Promise((ok) => L.load(BASE + n, (t) => { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.flipY = false; t.minFilter = t.magFilter = near ? THREE.NearestFilter : THREE.LinearFilter; ok(t); }, undefined, () => ok(null)));
    const [a, b, c, h] = await Promise.all([get('gi_a.webp'), get('gi_b.webp'), get('gi_c.webp'), get('gi_h.webp', true)]); if (!a || !b || !c || !h) { console.warn('先算好的光没载到，照旧'); return; } const t0 = performance.now();
    const rt = (w, h, type, format) => new THREE.WebGLRenderTarget(w, h, { type, format, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false }), A = rt(half ? 1536 : 3072, half ? 768 : 1536, THREE.UnsignedByteType, THREE.RGBAFormat);
    const pass = (fs, u) => new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: fs }), u = { a: { value: a }, b: { value: b }, c: { value: c }, h: { value: h } };
    // 图的第一行在最上面（flipY＝false → 贴图座标 v 小＝图的上面）；合成后：v＝0~⅓ 弹光（左半边三格）＋高度（第四格）、⅓~1 天空三格；每一格里 v 大＝往南（z 大）
    const mA = pass('varying vec2 v; uniform sampler2D a, b, c, h; void main() {' +
      'if (v.y > 1.0 / 3.0) { vec2 p = vec2(v.x, (v.y * 1.5 - 0.5) * 0.5), q = p + vec2(0.0, 0.5); gl_FragColor = vec4(texture2D(a, p).g, texture2D(b, p).g, texture2D(a, q).g, texture2D(b, q).g); }' +
      'else if (v.x < 0.5) { vec2 p = vec2(v.x * 2.0, v.y * 1.5), q = p + vec2(0.0, 0.5); gl_FragColor = vec4(texture2D(c, p).rgb, texture2D(c, q).g); }' +
      'else { vec3 t = texture2D(h, vec2(min(1.0, (v.x - 0.5) * 6.0), v.y * 3.0)).rgb * 255.0; gl_FragColor = vec4((floor(t.r + 0.5) * 256.0 + floor(t.g + 0.5)) / 64.0 / 90.0, t.b / 255.0, 0.0, 1.0); } }', u);
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mA), s = new THREE.Scene(), cam = new THREE.Camera(), old = renderer.getRenderTarget(), ac = renderer.autoClear, sh = renderer.shadowMap.autoUpdate; q.frustumCulled = false; s.add(q); renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(A); renderer.render(s, cam); renderer.setRenderTarget(old); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sh;
    for (const t of [a, b, c, h]) t.dispose(); mA.dispose(); q.geometry.dispose(); U.tGi.value = A.texture; ready = true; ms = performance.now() - t0;
  }
  return {
    U, attach, load, has: (m) => done.has(m), setTime(n) { tgt = TIME[n] || TIME.day; form = FT[n] || FT.day; moT = n === 'night' ? 1 : 0; const l = Math.hypot(...moon); U.uMoD.value.set(moon[0] / l, moon[1] / l, moon[2] / l, U.uMoD.value.w); },
    update(now) {   // 每帧：图载好就慢慢淡进来；换时间跟着慢慢变；太阳多亮、什么颜色直接看那盏太阳
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; U.uGiSun.value.copy(sun.color).multiplyScalar(sun.intensity); const g = U.uGi.value, w = U.uGiW.value, e = first ? 1 : 1 - Math.exp(-dt * 2.2);
      g.x = ready ? Math.min(1, g.x + dt / 0.9) : 0; g.y += (tgt[0] - g.y) * e; g.z += (tgt[1] - g.z) * e; w.x += (tgt[2] - w.x) * e; w.y += (tgt[3] - w.y) * e; U.uMoD.value.w += (moT - U.uMoD.value.w) * e; if (!this.hold) for (const [v, t] of form) v.lerp(t, e); first = false;
    },
    force() { if (ready) U.uGi.value.x = 1; }, probe: () => ({ ready, k: U.uGi.value.x, ms: Math.round(ms) }),
  };
}
