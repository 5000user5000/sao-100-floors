// 第 61 层的天空（2026-12-24 第十批）：以前是「一张渐层背景 ＋ 天花板上印的噪声云 ＋ 地平线一圈云 ＋ 太阳贴片 ＋ 星点」五样各画各的，
//   天花板边和白雾墙交界有一道硬边，像盖着一个罩子。现在全部是同一条「朝哪个方向看，那里是什么颜色」的公式：
//   ① 开网页时用显卡算一次云（bake）：真的 3D 云团，一步一步往里走，算出多厚、太阳照得到多少、天光照得到多少，存成两张全景图
//      （三个时间的太阳方向一次算好，换时间只是换比例，不会跳）；
//   ② 平常每个像素只查几次图：天的渐层（向阳面、背阳面各一组颜色）＋ 星月 ＋ 高空丝云 ＋ 积云；手机也便宜；
//   ③ 天花板（上一层的底）还在，照样画：颜色就是它背后的天，只多一点淡淡的梁影，越远越融进空气里 → 边消失了；
//   ④ 湖面最远那一圈、外圈支柱、雾的颜色都用同一条公式，天水之间自然过渡；环境反光也从这里拍。
// 全部用固定的数字算，每次打开都一样。
import { RES } from './res.js';
import * as THREE from 'three';
import { MILKY_GLSL, METEOR_GLSL, CEIL_Z, galMatrix, bakeNight, buildStars, buildMeteor, buildSleigh } from './night.js';   // 夜空的细节都在那边（2026-12-24 第十一批）

// 全景图：横＝方位，竖＝仰角（-2 度到 90 度，靠地平线的地方排得密一点）
const MAPV = /* glsl */`
#define EL_A 0.45
float v2el(float v) { return radians(-2.0 + 92.0 * (EL_A * v + (1.0 - EL_A) * v * v)); }
float el2v(float el) { float t = clamp((degrees(el) + 2.0) / 92.0, 0.0, 1.0); return (-EL_A + sqrt(EL_A * EL_A + 4.0 * (1.0 - EL_A) * t)) / (2.0 * (1.0 - EL_A)); }
`;
const VSQ = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// ---------- 云的材料：一块 128 见方、上下左右前后都接得起来的 3D 噪声 ----------
//   R＝一团团鼓起来的（积云的身体）、G＝细的一团团（边上啃掉的碎块）、B、A＝平滑起伏（哪里有云、丝云）
const NOISE_FS = /* glsl */`
precision highp float; precision highp int;
varying vec2 vUv; uniform float uZ;
uvec3 pcg(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 h3(ivec3 p, int per, int sd) { p = ((p % per) + per) % per; return vec3(pcg(uvec3(p) + uvec3(uint(sd) * 71u, uint(sd) * 113u, uint(sd) * 197u)) & 0xffffu) / 65535.0; }
float grad(vec3 p, int per, int sd) {   // 平滑起伏（梯度噪声）
  ivec3 i = ivec3(floor(p)); vec3 f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); float r = 0.0;
  for (int k = 0; k < 8; k++) { ivec3 o = ivec3(k & 1, (k >> 1) & 1, (k >> 2) & 1); vec3 g = normalize(h3(i + o, per, sd) * 2.0 - 1.0 + 1e-4), w = mix(1.0 - u, u, vec3(o)); r += dot(g, f - vec3(o)) * w.x * w.y * w.z; }
  return r;
}
float cell(vec3 p, int per, int sd) {   // 一颗颗的球（离最近的点多远）
  ivec3 i = ivec3(floor(p)); vec3 f = fract(p); float m = 1.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 d = vec3(x, y, z) + h3(i + ivec3(x, y, z), per, sd) - f; m = min(m, dot(d, d)); }
  return 1.0 - sqrt(m);
}
void main() {
  vec3 p = vec3(vUv, uZ);
  float w1 = cell(p * 4.0, 4, 1), w2 = cell(p * 9.0, 9, 2), w3 = cell(p * 19.0, 19, 3), w4 = cell(p * 38.0, 38, 4);
  float g1 = 0.0, g2 = 0.0, a = 0.5; int per = 4;
  for (int k = 0; k < 5; k++) { g1 += a * grad(p * float(per), per, 10 + k); g2 += a * grad(p * float(per), per, 20 + k); a *= 0.52; per *= 2; }
  gl_FragColor = vec4(clamp(w1 * 0.62 + w2 * 0.27 + w3 * 0.13 + g1 * 0.25, 0.0, 1.0), clamp(w2 * 0.55 + w3 * 0.3 + w4 * 0.2, 0.0, 1.0), clamp(g1 * 0.85 + 0.5, 0.0, 1.0), clamp(g2 * 0.85 + 0.5, 0.0, 1.0));
}`;

// ---------- 算云：单位公里。云底 1.1 公里、最高的塔 3.4 公里；头顶附近少，10~30 公里外多（站在地上看就是「低处几朵大积云」）----------
const BAKE_FS = /* glsl */`
precision highp float; precision highp sampler3D;
varying vec2 vUv; uniform sampler3D tN; uniform vec3 uL[3]; uniform float uSteps;
layout(location = 0) out vec4 oA; layout(location = 1) out vec4 oB;
${MAPV}
#define BASE 0.95
#define THICK 2.9
#define FAR 46.0
float cover(vec2 q) {
  float r = length(q), w = texture(tN, vec3(q / 60.0 + vec2(0.13, 0.41), 0.37)).b, w2 = texture(tN, vec3(q / 27.0 + 0.7, 0.81)).a;
  return smoothstep(0.5, 0.68, w * 0.45 + w2 * 0.57) * smoothstep(8.0, 15.0, r) * (1.0 - 0.4 * smoothstep(30.0, 44.0, r));
}
float dens(vec3 p, bool fine, out float h) {
  float r2 = dot(p.xz, p.xz); h = (p.y + r2 / 2600.0 - BASE) / THICK;
  if (h < 0.0 || h > 1.0) return 0.0;
  float c = cover(p.xz); if (c < 0.02) return 0.0;
  float top = (0.14 + 0.86 * c * c) * (1.0 - 0.2 * smoothstep(0.75, 0.97, -p.z / sqrt(r2)));                                   // 云越多的地方长得越高；正北那一边（岩峰后面）矮一点，不跟山抢
  float hh = h / top; if (hh > 1.0) return 0.0;
  vec3 q = p / 6.4; float b = texture(tN, q + vec3(0.0, 0.17, 0.0)).r;
  float prof = smoothstep(-0.02, 0.17, hh - 0.16 * (0.62 - b)) * sqrt(max(0.0, 1.0 - hh * hh));   // 底是平的，顶是圆的
  float d = b - (1.0 - 0.78 * prof * smoothstep(0.07, 0.57, c));
  if (d < -0.02) return 0.0;
  if (fine) { float e = texture(tN, p / 1.9).g, e2 = texture(tN, p / 0.71 + 0.3).g; d -= (0.62 - e) * 0.2 * (1.0 - 0.6 * smoothstep(0.1, 0.4, d)) + (0.6 - e2) * 0.15; }   // 边上啃出一粒粒花椰菜
  return clamp(d * 5.5, 0.0, 1.0);
}
float tau(vec3 p, vec3 l, float len) {   // 往光的方向走，路上有多少云
  float t = 0.0, s = 0.0, st = len / 14.0, h;
  for (int i = 0; i < 6; i++) { t += st; s += dens(p + l * (t - st * 0.4), i < 2, h) * st; st *= 1.45; }
  return s;
}
float energy(float x) { return 0.62 * exp(-x) + 0.27 * exp(-x * 0.24) + 0.11 * exp(-x * 0.05); }   // 光在云里弹来弹去：厚的地方也不会全黑
// 高空丝云：在 9 公里高的一层上，顺着风拉得很长的细丝；几片「鱼鳞」
float cirrus(vec3 d) {
  vec2 p = d.xz / (max(d.y, 0.0) + 0.055) * 9.0; float far = 1.0 - smoothstep(60.0, 150.0, length(p));
  float a = 0.62; p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
  p.y += 5.0 * sin(p.x / 41.0 + 0.8) + 2.6 * sin(p.x / 19.0 + p.y / 33.0) + 1.1 * sin(p.x / 8.3 - p.y / 13.0);   // 高空的风：长长的弯
  float m = smoothstep(0.44, 0.66, texture(tN, vec3(p / vec2(190.0, 80.0), 0.55)).a + 0.13 * smoothstep(0.1, 0.8, -d.z));   // 正北（岩峰上空）多一点
  float s1 = texture(tN, vec3(p / vec2(150.0, 30.0), 0.11)).b, s2 = texture(tN, vec3(p / vec2(90.0, 9.0), 0.33)).a, s3 = texture(tN, vec3(p / vec2(52.0, 3.4), 0.77)).b, s4 = texture(tN, vec3(p / vec2(30.0, 1.5), 0.21)).a;
  float f = smoothstep(0.4, 0.82, s1 * 0.38 + s2 * 0.32 + s3 * 0.22 + s4 * 0.1) * (0.22 + 0.78 * smoothstep(0.36, 0.7, texture(tN, vec3(p / vec2(44.0, 21.0), 0.63)).b));   // 一簇一簇的，不是整片头发
  float m2 = smoothstep(0.55, 0.72, texture(tN, vec3(p / 120.0 + 0.31, 0.9)).b), sc = texture(tN, vec3(p / vec2(15.0, 10.0), 0.47)).r;   // 鱼鳞
  return clamp(m * f * 1.45 + m2 * smoothstep(0.5, 0.8, sc) * 0.4, 0.0, 1.0) * far * smoothstep(0.012, 0.09, d.y);
}
void main() {
  float az = (vUv.x - 0.5) * 6.2831853, el = v2el(vUv.y); vec3 rd = vec3(cos(az) * cos(el), sin(el), sin(az) * cos(el));
  float ci = cirrus(rd);
  float T = 1.0, amb = 0.0, dst = 0.0, hgt = 0.0; vec3 E = vec3(0.0);
  float sy = rd.y, k = dot(rd.xz, rd.xz) / 2600.0;   // 高度 = t·sy + t²·k（地面是弯的）
  float t0 = (-sy + sqrt(sy * sy + 4.0 * k * BASE)) / (2.0 * k), t1 = min(FAR, (-sy + sqrt(sy * sy + 4.0 * k * (BASE + THICK))) / (2.0 * k));
  if (el > -0.012 && t0 < FAR) {
    float big = max((t1 - t0) / uSteps, 0.05), sml = min(big * 0.34, 0.09), t = t0 + big * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), h; int empty = 9;
    for (int i = 0; i < 220; i++) {
      if (t > t1 || T < 0.012) break;
      vec3 p = rd * t; bool in_ = empty < 7; float d = dens(p, in_, h);
      if (!in_) { if (d > 0.0) { float a0 = t - big, b0 = t; for (int j = 0; j < 6; j++) { float m = 0.5 * (a0 + b0); if (dens(rd * m, true, h) > 0.004) b0 = m; else a0 = m; } t = max(a0, t0); empty = 0; } else t += big; continue; }   // 空的地方大步走；碰到云就对半找出真正的云边（不然一行一行深浅不一），再改小步
      float st = sml * (1.0 + t * 0.022);
      if (d <= 0.004) { empty++; t += st; continue; }
      empty = 0;
      float a = 1.0 - exp(-d * st * 26.0), w = T * a;
      amb += w * (0.25 + 0.75 * exp(-tau(p, vec3(0.0, 1.0, 0.0), 1.1) * 3.2)) * mix(0.62, 1.0, smoothstep(0.0, 0.35, h)); dst += w * t / FAR;
      for (int j = 0; j < 3; j++) E[j] += w * energy(tau(p, uL[j], j == 1 ? 2.6 : 1.5) * 17.0) * (1.0 - 0.45 * exp(-d * 5.0)); hgt += w * h;
      T *= 1.0 - a; t += st;
    }
  }
  float o = 1.0 - T;
  oA = vec4(o, amb, ci, dst); oB = vec4(E, hgt);
}`;

// ---------- 平常画天用的公式 ----------
const BASE_GLSL = /* glsl */`
uniform vec3 uSk[10]; uniform vec3 uSunD, uGlowC, uCityC; uniform vec4 uGlowP, uCity;
// 天的底色（没有云）：d＝看的方向。前五个颜色是背太阳那边（地平线、4 度、12 度、32 度、头顶），后五个是太阳那边
vec3 skyBase(vec3 d) {
  float e = degrees(asin(clamp(d.y, -1.0, 1.0))), l = length(d.xz) + 1e-4, s = 0.5 + 0.5 * dot(d.xz / l, normalize(uSunD.xz)) * min(1.0, l * 1.25);   // 头顶附近没有「哪一边」，慢慢变一样
  s = s * s * (3.0 - 2.0 * s); s = mix(s, s * s, 0.35);
  vec4 k = vec4(smoothstep(-0.6, 5.0, e), smoothstep(2.0, 14.0, e), smoothstep(9.0, 36.0, e), smoothstep(28.0, 90.0, e));
  vec3 c = mix(uSk[0], uSk[5], s); c = mix(c, mix(uSk[1], uSk[6], s), k.x); c = mix(c, mix(uSk[2], uSk[7], s), k.y); c = mix(c, mix(uSk[3], uSk[8], s), k.z); c = mix(c, mix(uSk[4], uSk[9], s), k.w);
  float a = degrees(acos(clamp(dot(d, uSunD), -1.0, 1.0)));   // 离太阳（月亮）几度
  c += uGlowC * (uGlowP.x * exp(-a / uGlowP.y) + uGlowP.z * exp(-a / uGlowP.w));
  float cg = 0.5 + 0.5 * dot(d.xz / l, uCity.xy);   // 城的灯光把低处的雾映暖一点点
  c += uCityC * uCity.z * exp(-max(e, 0.0) / 3.2) * mix(uCity.w, 1.0, pow(cg, 14.0));
  return c;
}
`;
const SKY_GLSL = /* glsl */`
precision highp sampler3D;
uniform sampler2D tA, tB, tD; uniform vec4 uDrift, uCuP, uCiP, uStar, uRib; uniform vec3 uW, uAmbC, uAmbB, uLitA, uLitB, uCiA, uCiB, uDiscC; uniform vec4 uDisc; uniform float uDiscK, uCloud, uT; uniform sampler2D tMoon;
${BASE_GLSL}
${MAPV}
vec4 pano(sampler2D t, vec2 uv, vec4 g) { return textureGrad(t, uv, g.xy, g.zw); }
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
${MILKY_GLSL}
${METEOR_GLSL}
vec3 skyColor(vec3 d, vec3 cam, float px) {
  float el = asin(clamp(d.y, -1.0, 1.0)), az = atan(d.z, d.x), e = degrees(el), cs = dot(d, uSunD);
  vec3 c = skyBase(d), hz = c; float up = smoothstep(0.0, 9.0, e);   // hz＝没有星星、没有太阳月亮圆盘的天色：远的云往这个颜色融（以前先加了星星再存，云的前面会透出星星和月亮）
  float uv0 = az / 6.2831853 + 0.5; vec2 uv = vec2(uv0, el2v(el)), u2 = vec2(fract(uv.x + 0.5) - 0.5, uv.y);   // 正西那条接缝：两种写法挑没有跳的那个算「一个像素多大」
  vec2 gx = dFdx(uv), gy = dFdy(uv), hx = dFdx(u2), hy = dFdy(u2); if (abs(hx.x) + abs(hy.x) < abs(gx.x) + abs(gy.x)) { gx = hx; gy = hy; } vec4 g = vec4(gx, gy);
  // ---- 夜空：银河（一张烤好的图，再加一层细的颗粒）、流星；星星是另外画的点（night.js）----
  if (uStar.y > 0.001 && e > 0.3) {
    vec3 mw = milky(d); float mg = texture2D(tD, d.xz * 2.3 + d.y * 1.7).g, m2 = texture2D(tD, d.zx * 5.1 - d.y * 3.9).r;
    c += mw * (0.72 + 0.34 * mg + 0.24 * m2) * uStar.y * smoothstep(1.0, 13.0, e) * (1.0 - 0.75 * exp(-degrees(acos(clamp(cs, -1.0, 1.0))) / 12.0)) * (uDiscK > 0.01 && uDiscK < 0.5 ? 0.8 : 1.0);
  }
  if (uMeA.w > 0.001) c += meteor(d, px);
  if (uDisc.y > 0.01 && e < 7.0) {   // 夜里贴着湖面的薄雾：一层一层横着的，有深有浅（不然地平线上是一整条单色）
    float f1 = textureLod(tD, vec2(uv0 * 7.0 + uDrift.x * 3.0, e * 0.052), 0.0).b, f2 = textureLod(tD, vec2(uv0 * 23.0 + 0.3, e * 0.17 + 0.4), 0.0).r, k = uDisc.y * smoothstep(7.0, 1.0, e);
    c *= mix(1.0, 0.62 + 0.62 * smoothstep(0.3, 0.72, f1 * 0.62 + f2 * 0.38), k) * mix(1.0, 1.0 - 0.22 * smoothstep(-0.5, 2.4, e), k); hz = c;
  }
  // ---- 太阳、月亮 ----
  float ang = degrees(acos(clamp(cs, -1.0, 1.0)));
  if (uDiscK > 0.0 && ang < uDisc.x * 1.6) {
    float w = max(degrees(px) * 1.2, 0.02), m = 1.0 - smoothstep(uDisc.x - w, uDisc.x + w, ang);
    vec3 rx = normalize(cross(uSunD, vec3(0.0, 1.0, 0.0))), ry = cross(rx, uSunD); vec2 q = vec2(dot(d, rx), dot(d, ry)) / radians(uDisc.x);
    c = mix(c, uDiscC * mix(vec3(1.0), texture2D(tMoon, q / 2.04 + 0.5).rgb, uDisc.y), m * uDiscK);
  }
  // ---- 高空丝云 ----
  float sA = pow(max(cs, 0.0), 5.0), sW = 0.5 + 0.5 * cs;
  if (uCiP.x * uCloud > 0.001) {
    vec2 q = uv + vec2(uDrift.y, 0.0); float ci = pano(tA, q, g).b, f = texture2D(tD, vec2(uv.x * 22.0 + uDrift.y * 22.0, uv.y * 9.0)).g;
    ci = clamp(ci * (0.84 + 0.32 * f), 0.0, 1.0); ci = smoothstep(uCiP.y, 1.0, ci) * uCiP.x * uCloud;
    if (uDisc.y > 0.01) { float hr = ang - 22.0; c += uGlowC * uDisc.y * (hr < 0.0 ? exp(-hr * hr / 0.7) : exp(-hr / 2.6)) * (0.007 + 0.045 * ci) * vec3(1.06, 1.0, 0.97); }
    c = mix(c, mix(uCiB, uCiA, smoothstep(0.35, 0.95, sW)) * (1.0 + uCiP.z * sA) + c * uCiP.w, ci);
  }
  // ---- 天花板（上一层的底）：隔着很厚的空气，只看得到一点点大梁的影子，越远越淡 ----
  #ifdef CEILING
  if (uRib.x > 0.0 && d.y > 0.01) {
    vec2 p = cam.xz + d.xz * ((vWP.y - cam.y) / d.y) - vec2(${'${FCX}'}, ${'${FCZ}'}); float r = length(p), w = r * px / max(d.y, 0.05) + 4.0;
    float ph = (atan(p.y, p.x) + 1.5707963 + 0.063) / 6.2831853 * 22.0, arc = abs(fract(ph + 0.5) - 0.5) * 6.2831853 / 22.0 * r, ring = abs(fract(r / 420.0) - 0.5) * 420.0;
    float rb = max(1.0 - smoothstep(9.0, 9.0 + w * 2.0, arc), 1.0 - smoothstep(6.0, 6.0 + w * 2.0, ring)) * exp(-length(p - (cam.xz - vec2(${'${FCX}'}, ${'${FCZ}'}))) / uRib.y) * smoothstep(250.0, 1100.0, r);
    c *= 1.0 - uRib.x * rb;
  }
  #endif
  // ---- 积云 ----
  if (uCuP.x * uCloud > 0.001 && e > -1.0) {
    vec2 q = uv + vec2(uDrift.x, 0.0); vec4 A = pano(tA, q, g), B = pano(tB, q, g); float o = A.r;
    if (o > 0.004) {
      float iv = 1.0 / o, n = texture2D(tD, vec2(q.x * 34.0, q.y * 13.0)).r * 0.6 + texture2D(tD, vec2(q.x * 96.0, q.y * 37.0)).b * 0.4 - 0.5;   // 贴图放大以后边会糊：用细噪声把边啃碎一点
      float a = clamp(o + n * 1.5 * o * (1.0 - o) * 1.7, 0.0, 1.0); a = smoothstep(uCuP.y, 0.94, a) * uCuP.x * uCloud;
      float amb = min(A.g * iv, 1.0), sn = min(dot(B.rgb, uW) * iv, 1.0), dist = A.a * iv * 46.0, h = B.a * iv;
      sn = pow(sn, 1.35) * (1.0 + n * 0.2); amb *= 1.0 + n * 0.2;
      vec3 lit = mix(uLitB, uLitA, smoothstep(0.15, 0.95, sW));
      vec3 cc = mix(uAmbB, uAmbC, amb) * (0.35 + 0.65 * amb) + lit * sn * (1.0 + uCuP.z * sA * (1.0 - 0.6 * o)) + lit * uCuP.w * pow(max(cs, 0.0), 14.0) * (1.0 - a);   // 天光 ＋ 太阳 ＋ 薄的边透光
      cc += uCityC * uCity.z * 0.55 * (1.0 - smoothstep(0.0, 0.3, h)) * exp(-dist / 14.0);
      float hzK = 1.0 - exp(-dist / uDrift.z); cc = mix(cc, hz, hzK * mix(1.0, 0.8, smoothstep(2.0, 12.0, e)));   // 越远越融进空气
      c = mix(c, cc, a * smoothstep(-0.3, 2.2, e));
    }
  }
  return c;
}
`;

// ---------- 三个时间的颜色（色调映射之前的亮度：hex × 倍数）----------
const C = (hex, k = 1) => { const c = new THREE.Color(hex).multiplyScalar(k); return [c.r, c.g, c.b]; };
const P = {
  day: {
    // 背太阳 / 向太阳：地平线、4 度、12 度、32 度、头顶
    sk: [C('#B9D3F0', 0.96), C('#9CC3EE', 0.92), C('#6EA4E2', 0.86), C('#437ECD', 0.8), C('#2C5FB2', 0.74), C('#CFE1F2', 1.0), C('#B2D0F0', 0.97), C('#88B4E8', 0.91), C('#5A93DA', 0.86), C('#3A72C2', 0.8)],
    glowC: C('#FFF3DC'), glowP: [0.4, 9, 0.1, 28], disc: [0.75, 0, 0, 0], discC: C('#FFF6E4', 7),
    w: [1, 0, 0], ambC: C('#B4CBEA', 0.62), ambB: C('#6E86AE', 0.52), litA: C('#FFF4E2', 1.02), litB: C('#FFF1DE', 0.98), cu: [1, 0.05, 0.5, 0.5], ci: [0.5, 0.03, 0.6, 0.1], ciA: C('#FFFFFF', 0.95), ciB: C('#EEF4FC', 0.88),
    star: [0, 0, 0.5, 11], rib: [0.045, 1500, 0, 0], cityC: [0, 0, 0], city: [0, 0], hz: 34, fogK: 0.6,
  },
  dusk: {
    sk: [C('#EE9E5E', 0.82), C('#DC7C4C', 0.76), C('#A44E58', 0.48), C('#57385E', 0.38), C('#302C58', 0.4), C('#FFB066', 0.9), C('#FF934A', 0.9), C('#E46E4C', 0.75), C('#9C4C64', 0.48), C('#4C4270', 0.42)],
    glowC: C('#FFBC70'), glowP: [1.0, 4.5, 0.36, 20], disc: [0.85, 0, 0, 0], discC: C('#FFE3B0', 7),
    w: [0, 1, 0], ambC: C('#7A5068', 0.36), ambB: C('#4A2A40', 0.32), litA: C('#FFB050', 1.7), litB: C('#FF8840', 1.2), cu: [1, 0.04, 0.8, 1.0], ci: [0.95, 0.02, 1.0, 0.1], ciA: C('#FFB468', 1.2), ciB: C('#F07C4C', 0.78),
    star: [0.16, 0, 24, 52], rib: [0.045, 1500, 0, 0], cityC: C('#FF9A4A'), city: [0.04, 0.3], hz: 38, fogK: 0.55,
  },
  night: {
    // 天顶深而干净的靛蓝 → 中段带一点紫 → 低处一层青色的气辉 → 地平线薄薄一层灰蓝的雾光（城那边再加暖光）
    sk: [C('#33496E', 0.86), C('#1C3450', 0.74), C('#182A4A', 0.66), C('#101A3C', 0.58), C('#090D28', 0.54), C('#486592', 0.94), C('#2A4870', 0.84), C('#1D355B', 0.72), C('#132045', 0.62), C('#0B112E', 0.56)],
    glowC: C('#B4C6EE'), glowP: [0.42, 2.6, 0.085, 13], disc: [0.8, 1, 0, 0], discC: C('#F8F4EA', 1.7),
    w: [0, 0, 1], ambC: C('#2A395C', 0.62), ambB: C('#11192E', 0.62), litA: C('#C2D2F6', 0.74), litB: C('#8FA6DA', 0.34), cu: [0.9, 0.1, 1.7, 1.5], ci: [0.42, 0.04, 1.6, 0.25], ciA: C('#A3B6E2', 0.26), ciB: C('#5A6E9C', 0.16),
    star: [1, 0.15, 0.5, 12], rib: [0.05, 1500, 0, 0.72], cityC: C('#FF9A4C'), city: [0.04, 0.14], hz: 30, fogK: 0.5,   // star＝[星星多亮, 银河多亮, 从几度开始看得到, 到几度全亮]
  },
};

export const earlySky = () => [[VSQ, NOISE_FS, { toneMapped: false }], [VSQ, BAKE_FS, { toneMapped: false, glslVersion: THREE.GLSL3 }]];   // 提早编译的清单
export function buildSky({ renderer, half = false, dirs, floor, noise = null, noCloud = false, prof = null }) {
  const t00 = performance.now(), V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]), V4 = (a) => new THREE.Vector4(a[0], a[1], a[2] || 0, a[3] || 0);
  const W = half ? 2048 : 4096, H = half ? 512 : 1024;
  const sun = {}; for (const n in P) sun[n] = V3(dirs[n].sun).normalize();
  // ---- 拍云 ----
  const cam = new THREE.Camera(), scn = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scn.add(quad);
  const keep = [renderer.getRenderTarget(), renderer.toneMapping, renderer.autoClear], gl = renderer.getContext(); renderer.autoClear = false;
  const draw = (mat, rt, layer) => { quad.material = mat; renderer.setRenderTarget(rt, layer); renderer.render(scn, cam); };
  const NS = half ? 64 : 128, n3 = new THREE.WebGL3DRenderTarget(NS, NS, NS, { depthBuffer: false }); Object.assign(n3.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const nm = new THREE.ShaderMaterial({ vertexShader: VSQ, fragmentShader: NOISE_FS, uniforms: { uZ: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false });
  for (let k = 0; k < NS; k++) { nm.uniforms.uZ.value = (k + 0.5) / NS; draw(nm, n3, k); }
  gl.flush(); if (prof) prof('noise');
  const rt = new THREE.WebGLRenderTarget(W, H, { count: 2, depthBuffer: false, wrapS: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 }), [tA, tB] = rt.textures;
  const bm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VSQ, fragmentShader: BAKE_FS, uniforms: { tN: { value: n3.texture }, uL: { value: ['day', 'dusk', 'night'].map((n) => V3(dirs[n].light || dirs[n].sun).normalize()) }, uSteps: { value: half ? 60 : 96 } }, depthTest: false, depthWrite: false, toneMapped: false });
  // 分成一条条画（一次画整张的话，慢的显卡会以为当掉了）；最后一条画完才做缩小图
  const bands = half ? 4 : 12; rt.scissorTest = true;
  for (let i = 0; i < bands; i++) { tA.generateMipmaps = tB.generateMipmaps = i === bands - 1; const y0 = Math.floor((H * i) / bands), y1 = Math.floor((H * (i + 1)) / bands); rt.scissor.set(0, y0, W, y1 - y0); draw(bm, rt); gl.flush(); if (prof) prof('band' + i); }
  rt.scissorTest = false;
  // 细噪声（边上的碎块、星河、月亮上的暗斑）：没给的话自己从 3D 噪声切一片
  let tD = noise; if (!tD) { const r = new THREE.WebGLRenderTarget(256, 256, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); const m = new THREE.ShaderMaterial({ vertexShader: VSQ, fragmentShader: 'precision highp sampler3D; uniform sampler3D t; varying vec2 vUv; void main() { vec4 a = texture(t, vec3(vUv * 2.0, 0.23)), b = texture(t, vec3(vUv, 0.61)); gl_FragColor = vec4(a.b, a.g, b.a, a.r); }', uniforms: { t: { value: n3.texture } }, depthTest: false, depthWrite: false, toneMapped: false }); draw(m, r); m.dispose(); tD = r.texture; }

  const NT = bakeNight({ draw, tN: n3.texture, half }); if (prof) prof('night');
  // ---- 画天用的数字（天、天花板、湖面、支柱共用同一份）----
  const U = { tMW: { value: NT.mw }, tMoon: { value: NT.moon }, uGal: { value: galMatrix() }, uMeA: { value: new THREE.Vector4() }, uMeB: { value: new THREE.Vector3(0, 1, 0) }, uStP: { value: new THREE.Vector4(1, 1, 1, 0) }, tA: { value: tA }, tB: { value: tB }, tD: { value: tD }, uSk: { value: Array.from({ length: 10 }, () => new THREE.Vector3()) }, uSunD: { value: new THREE.Vector3(0, 1, 0) }, uGlowC: { value: new THREE.Vector3() }, uGlowP: { value: new THREE.Vector4() }, uCityC: { value: new THREE.Vector3() }, uCity: { value: new THREE.Vector4(1, 0, 0, 0) },
    uDrift: { value: new THREE.Vector4(0, 0, 30, 0) }, uCuP: { value: new THREE.Vector4() }, uCiP: { value: new THREE.Vector4() }, uStar: { value: new THREE.Vector4() }, uRib: { value: new THREE.Vector4() }, uW: { value: new THREE.Vector3() }, uAmbC: { value: new THREE.Vector3() }, uAmbB: { value: new THREE.Vector3() }, uLitA: { value: new THREE.Vector3() }, uLitB: { value: new THREE.Vector3() }, uCiA: { value: new THREE.Vector3() }, uCiB: { value: new THREE.Vector3() },
    uDiscC: { value: new THREE.Vector3() }, uDisc: { value: new THREE.Vector4() }, uDiscK: { value: 1 }, uCloud: { value: noCloud ? 0 : 1 }, uT: { value: 0 } };
  const MAP = [['glowC', 'uGlowC'], ['glowP', 'uGlowP'], ['disc', 'uDisc'], ['discC', 'uDiscC'], ['w', 'uW'], ['ambC', 'uAmbC'], ['ambB', 'uAmbB'], ['litA', 'uLitA'], ['litB', 'uLitB'], ['cu', 'uCuP'], ['ci', 'uCiP'], ['ciA', 'uCiA'], ['ciB', 'uCiB'], ['star', 'uStar'], ['rib', 'uRib'], ['cityC', 'uCityC']];
  let cityK = 0, fogK = 0.5;
  // 从时间 a 走到时间 b 的 e 成（换时间时慢慢变；平常 e＝1）
  function mix(a, b, e) {
    const x = P[a], y = P[b], L = (p, q) => p + (q - p) * e;
    x.sk.forEach((c, i) => U.uSk.value[i].set(L(c[0], y.sk[i][0]), L(c[1], y.sk[i][1]), L(c[2], y.sk[i][2])));
    for (const [k, u] of MAP) U[u].value.fromArray(x[k].map((v, i) => L(v, y[k][i])));
    U.uSunD.value.copy(sun[a]).lerp(sun[b], e).normalize(); U.uDrift.value.z = L(x.hz, y.hz); cityK = L(x.city[0], y.city[0]); U.uCity.value.w = L(x.city[1], y.city[1]); fogK = L(x.fogK, y.fogK);
    U.uCity.value.z = cityK;
  }
  mix('day', 'day', 1);
  const GL = SKY_GLSL.split('${FCX}').join(floor.x.toFixed(1)).split('${FCZ}').join(floor.z.toFixed(1));
  const FS = 'varying vec3 vWP;' + GL + /* glsl */`
void main() {
  #ifdef CEILING
  vec3 v = vWP - cameraPosition;
  #else
  vec3 v = vWP;
  #endif
  vec3 d = normalize(v); float px = max(length(dFdx(d)), length(dFdy(d)));
  gl_FragColor = vec4(skyColor(d, cameraPosition, px), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
  const domeMat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, depthWrite: false, fog: false, fragmentShader: FS,
    vertexShader: 'varying vec3 vWP; void main() { vWP = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }' });   // 永远在最远处、跟着镜头走
  const ceilMat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, fog: false, defines: { CEILING: 1 }, fragmentShader: FS,
    vertexShader: 'varying vec3 vWP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; if (cameraPosition.y < w.y) gl_Position.z = gl_Position.w * ' + CEIL_Z + '; }' });
  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(100, 3), domeMat); dome.frustumCulled = false; dome.renderOrder = 60;   // 排在所有实心的东西后面画：被山、房子挡住的地方不用算
  const ST = buildStars(U, half), meteor = buildMeteor(U), sleigh = buildSleigh(U); dome.add(ST.pts); if (sleigh) dome.add(sleigh.mesh);
  const RM = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null, still = () => (RM && RM.matches) || document.body.classList.contains('still'), dbs = new THREE.Vector2();   // 减少动态：星星不闪、没有流星、鹿的腿不动

  // ---- 环境反光用的全景（上半是天，下半是地面反上来的颜色）----
  const envs = {}, em = new THREE.ShaderMaterial({ uniforms: { ...U, uGr: { value: new THREE.Vector3() }, uK: { value: 1 }, uMoE: { value: new THREE.Vector4(0, 1, 0, 0) } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VSQ,
    fragmentShader: 'varying vec2 vUv; uniform vec3 uGr; uniform float uK; uniform vec4 uMoE;' + GL + /* glsl */`
void main() { float az = (vUv.x - 0.5) * 6.2831853, el = (vUv.y - 0.5) * 3.14159265; vec3 d = vec3(cos(az) * cos(el), sin(el), sin(az) * cos(el));
  vec3 up = min(skyColor(vec3(d.x, max(d.y, 0.0), d.z), vec3(0.0), 0.006), vec3(6.0)); if (uMoE.w > 0.0) { float ma = degrees(acos(clamp(dot(d, uMoE.xyz), -1.0, 1.0))); up += vec3(0.62, 0.76, 1.08) * uMoE.w * (exp(-ma * ma / 260.0) + 0.16 * exp(-ma / 34.0)); } gl_FragColor = vec4(mix(up, uGr, smoothstep(0.0, 0.25, -d.y)) * uK, 1.0); }` });
  let now = 'day';
  function env(name, ground, k = 1) {
    if (envs[name]) return envs[name].texture;
    const rt = new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, depthBuffer: false }); rt.texture.mapping = THREE.EquirectangularReflectionMapping;
    const cur = [renderer.getRenderTarget(), renderer.autoClear], dk = U.uDiscK.value; mix(name, name, 1); U.uDiscK.value = 0; U.uCity.value.z = 0; em.uniforms.uGr.value.set(ground[0], ground[1], ground[2]); em.uniforms.uK.value = k; const mk = dirs[name].key; if (mk) { const q = V3(mk).normalize(); em.uniforms.uMoE.value.set(q.x, q.y, q.z, dirs[name].keyK || 1); } else em.uniforms.uMoE.value.w = 0;
    renderer.autoClear = false; draw(em, rt); renderer.setRenderTarget(cur[0]); renderer.autoClear = cur[1]; mix(now, now, 1); U.uDiscK.value = dk;
    return (envs[name] = rt).texture;
  }
  renderer.setRenderTarget(keep[0]); renderer.autoClear = keep[2]; bm.dispose(); nm.dispose(); n3.dispose();

  // ---- 每一帧：云慢慢飘、城在哪个方向 ----
  const v = new THREE.Vector3(), f = new THREE.Vector3(), tmp = new THREE.Color(); let clock = 0;
  const S5 = (x) => { const s = x * x * (3 - 2 * x); return s + (s * s - s) * 0.35; };
  return {
    U, dome, ceilMat, BASE_GLSL, env, freeEnv() { for (const n in envs) envs[n].dispose(); em.dispose(); },   // 环境反光做好以后，拍出来的全景图就不用留在显卡里了
    mix(a, b, e) { now = b; mix(a, b, e); }, setTime(n) { now = n; mix(n, n, 1); },
    ms: performance.now() - t00, size: [W, H],
    // dt 秒；camera＝镜头；cx, cz＝城在哪里
    update(dt, camera, cx, cz) {
      clock += dt; const calm = still(); if (!calm) U.uT.value = clock % 3600;
      const sOn = U.uStar.value.x > 0.004; ST.pts.visible = sOn;
      if (sOn) { renderer.getDrawingBufferSize(dbs); U.uStP.value.set(Math.min(2.6, Math.max(0.95, dbs.y * RES.s / 880)), Math.min(1.5, Math.max(0.72, Math.pow(0.5 * camera.projectionMatrix.elements[5], 0.4))), calm ? 0 : 1, 0); }   // 点多大（跟着画面高度）、镜头拉近时暗星亮一点
      meteor(clock, camera, !calm && U.uStar.value.x > 0.8);
      if (sleigh) { renderer.getDrawingBufferSize(dbs); sleigh.update(calm, camera, dbs.y * RES.s); }
      U.uDrift.value.x = 0.07 * Math.sin(clock / 260); U.uDrift.value.y = 0.075 + 0.05 * Math.sin(clock / 170 + 0.6);   // 云飘：来回慢慢转（一直同方向转的话，烤好的明暗会跟太阳对不上）
      v.set(cx - camera.position.x, 0, cz - camera.position.z); const l = v.length(); v.divideScalar(l || 1);
      U.uCity.value.x = v.x; U.uCity.value.y = v.z; U.uCity.value.z = cityK * (0.55 + 0.45 * Math.min(1, l / 700));
    },
    // 雾的颜色：朝哪边看，就用那边地平线的颜色（黄昏向阳金、背阳粉紫），跟这个时间原来的雾色混着用
    fog(out, camera, base) {
      camera.getWorldDirection(f); const l = Math.hypot(f.x, f.z) || 1, sd = U.uSunD.value, sl = Math.hypot(sd.x, sd.z) || 1, s = S5(0.5 + 0.5 * (f.x * sd.x + f.z * sd.z) / (l * sl)), K = U.uSk.value;
      const m = (i) => { const a = K[i], b = K[i + 5]; return [a.x + (b.x - a.x) * s, a.y + (b.y - a.y) * s, a.z + (b.z - a.z) * s]; }, p = m(0), q = m(1);
      return out.copy(base).lerp(tmp.setRGB((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2), fogK);
    },
    sleigh, probe: () => ({ stars: ST.st.src, starsOn: ST.pts.visible, sleigh: sleigh ? sleigh.probe() : null, clock, drift: U.uDrift.value.toArray(), cloud: U.uCloud.value, city: U.uCity.value.toArray() }),
  };
}
