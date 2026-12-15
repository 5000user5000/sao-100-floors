/**
 * SAO 100 Floors — Aincrad Shared Sky · Render module（全塔共用天空：渲染）
 *
 * three.js WebGLRenderer (WebGL2), plain GLSL ShaderMaterials — works with or without
 * docs/demos/floor-001/aincrad-lighting.js (its pipeline renders linear HDR then grades).
 *
 *   const sky = new AincradSky({ renderer, scene, camera, preset });   // preset = JSON object
 *   const clock = new AincradClock();
 *   // every frame:  sky.update(clock.tick(dt), dt);  sky.applyLighting({ sun, hemi });
 *
 * What one draw of the sky does, per pixel (ray from the camera):
 *   1. trace the tower: the underside of the floor above (radius R(N+1) at the ceiling
 *      height), the stacked floors above seen past the rim, the floors below;
 *   2. ceiling hit → the artificial dome: the projected sky (dome time, preset look),
 *      projector seams, girders showing through, the steel lip at its edge;
 *   3. no hit → the real sky past the rim (tower clock), the shared cloud decks and void;
 *   4. stars are a separate Points draw (2 calls: dome stars + real stars) that runs the
 *      same tower trace per vertex, so girders, slabs and clouds hide them correctly.
 *
 * No magic: the dome is the system's projection; aurora and the blood moon are things
 * the projection shows. Past the rim is the real sky.
 */

import * as THREE from 'three';
import {
  getStarCatalog, resolvePreset, skyState, skyRadiance, sunTransmittance,
  floorRadiusM, validatePreset, GALACTIC_POLE, GALACTIC_CENTER
} from './sky-core.js';

const D2R = Math.PI / 180;

export const SKY_QUALITY = {
  // steps/lightSteps run only in the 256×128 sky-view LUT, so they are cheap on every tier
  high: { steps: 20, lightSteps: 8, lut: [256, 128], octaves: 5, auroraSteps: 24, starScale: 1.0, weather: 9000, pixelRatioCap: 2, post: true },
  medium: { steps: 16, lightSteps: 6, lut: [256, 128], octaves: 4, auroraSteps: 16, starScale: 1.0, weather: 5000, pixelRatioCap: 1.5, post: true },
  low: { steps: 12, lightSteps: 5, lut: [192, 96], octaves: 3, auroraSteps: 10, starScale: 0.75, weather: 2500, pixelRatioCap: 1, post: false },
  mobile: { steps: 10, lightSteps: 4, lut: [128, 64], octaves: 3, auroraSteps: 8, starScale: 0.5, weather: 1200, pixelRatioCap: 1, post: false }
};

/** Pick a quality tier from the device. Floors may override. */
export function detectQuality(renderer) {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const mobile = /Android|iPhone|iPad|Mobile/i.test(ua) || (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches);
  if (mobile) return 'mobile';
  const gl = renderer.getContext();
  let gpu = '';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  } catch { /* privacy-restricted browsers */ }
  if (/Intel|UHD|Iris|Mali|Adreno|PowerVR|Apple GPU|SwiftShader|llvmpipe/i.test(gpu)) return 'medium';
  return 'high';
}

/** Fetch a preset JSON; warns (never throws) on schema problems so a floor still loads. */
export async function loadPreset(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`sky preset ${url}: HTTP ${res.status}`);
  const json = await res.json();
  const errs = validatePreset(json);
  if (errs.length) console.warn(`[sky] ${url}:`, errs.join('; '));
  return json;
}

// ─── GLSL ─────────────────────────────────────────────────────────────────────
const COMMON_GLSL = /* glsl */ `
#define PI 3.14159265359
uniform vec3 uCam;
uniform float uTime;
// celestial (dome = this floor's projection, real = tower clock past the rim)
uniform vec3 uSunDome, uMoonDome, uSunReal, uMoonReal;
uniform float uMoonIllumDome, uMoonIllumReal;
uniform mat3 uCelDome, uCelReal;
uniform vec3 uSunLightDome, uSunLightReal;   // sunlight colour after the atmosphere (0..1)
uniform vec3 uAmbDome, uAmbReal;             // sky ambient (zenith radiance)
uniform float uNightDome, uNightReal;        // 0 day … 1 full night
// tower geometry (metres, floor centre = origin, ground y = 0)
uniform float uHasCeil, uCeilH, uSlab, uStep, uR0;
uniform vec4 uRUp;      // radii of floors N+1..N+4
uniform vec3 uRDown;    // radii of floors N-1..N-3
uniform float uDeckY, uSeaY, uAlt;
// preset
uniform float uProj, uSteel, uSeams, uTurb, uRayl, uExposure, uGradMix, uHaze;
uniform vec3 uTint, uGradZen, uGradHor, uFogColor;
uniform float uCloudCov, uCloudDen, uCloudAlt;
uniform vec2 uCloudOff;
uniform vec3 uCloudColor;
uniform float uStarBright, uMilky, uStarFadeDome, uStarFadeReal;
uniform vec3 uSunTint, uMoonTint;
uniform float uSunScale, uSunInt, uMoonScale, uMoonGlow;
uniform float uAurora, uAuroraSpeed;
uniform vec3 uAuroraA, uAuroraB;
uniform vec3 uBounce;    // light reaching the underside of the floor above
uniform float uLamps;    // underside work-lamps (0..1)
uniform vec3 uGalPole, uGalE1, uGalE2;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < SKY_OCTAVES; i++) { s += a * vnoise(p); p = r * p * 2.03 + 17.1; a *= 0.5; }
  return s;
}
float fbm3(vec2 p) {
  float s = 0.0, a = 0.5;
  mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = r * p * 2.03 + 17.1; a *= 0.5; }
  return s;
}

// ── tower trace ──
// kind: 0 nothing (open sky) · 1 ceiling (dome) · 2 upper bottom · 3 upper side · 4 lower top
struct TowerHit { float t; int kind; int k; vec3 p; };

float cylEnter(vec3 ro, vec3 rd, float R) {
  float a = dot(rd.xz, rd.xz);
  if (a < 1e-8) return -1.0;
  float b = dot(ro.xz, rd.xz);
  float c = dot(ro.xz, ro.xz) - R * R;
  if (c < 0.0) return -1.0;
  float h = b * b - a * c;
  if (h < 0.0) return -1.0;
  return (-b - sqrt(h)) / a;
}

TowerHit traceTower(vec3 ro, vec3 rd) {
  TowerHit h; h.t = 1e9; h.kind = 0; h.k = 0; h.p = vec3(0.0);
  if (uHasCeil < 0.5) return h;
  for (int k = 0; k < 4; k++) {
    float R = uRUp[k];
    if (R <= 1.0) break;
    float yb = uCeilH + float(k) * uStep;
    if (rd.y > 1e-5) {
      float t = (yb - ro.y) / rd.y;
      vec3 p = ro + rd * t;
      if (t > 0.0 && t < h.t && dot(p.xz, p.xz) < R * R) { h.t = t; h.kind = k == 0 ? 1 : 2; h.k = k; h.p = p; }
    }
    float tc = cylEnter(ro, rd, R);
    if (tc > 0.0 && tc < h.t) {
      vec3 p = ro + rd * tc;
      if (p.y > yb && p.y < yb + uStep) { h.t = tc; h.kind = 3; h.k = k; h.p = p; }
    }
  }
  if (rd.y < -1e-5) {
    for (int k = 0; k < 3; k++) {
      float R = uRDown[k];
      if (R <= 1.0) break;
      float yt = -float(k + 1) * uStep;
      float t = (yt - ro.y) / rd.y;
      vec3 p = ro + rd * t;
      float r2 = dot(p.xz, p.xz);
      if (t > 0.0 && t < h.t && r2 < R * R) { h.t = t; h.kind = 4; h.k = k; h.p = p; }
    }
  }
  return h;
}

// ── underside structure (diagonal trusses, 斜交桁架) ──
float beamLines(vec2 q, float spacing, float halfW) {
  vec2 d = abs(fract(q / spacing + 0.5) - 0.5) * spacing;
  return 1.0 - step(halfW, min(d.x, d.y));
}
float line1(float x, float spacing, float halfW) {
  return 1.0 - step(halfW, abs(fract(x / spacing + 0.5) - 0.5) * spacing);
}
vec2 rot45(vec2 q) { return vec2(q.x + q.y, q.y - q.x) * 0.70710678; }
float girderMask(vec2 q) { return beamLines(rot45(q), 56.0, 1.8); }

// cloud cover of the projected (dome) cloud layer for a direction — shared with the stars
float domeCloudAlpha(vec3 rd) {
  if (rd.y < 0.01) return 0.0;
  float t = uCloudAlt / rd.y;
  vec2 p = (uCam.xz + rd.xz * t + uCloudOff) / 1900.0;
  float n = fbm3(p);
  float d = smoothstep(1.0 - uCloudCov - 0.12, 1.0 - uCloudCov + 0.3, n) * uCloudDen;
  return (1.0 - exp(-d * 2.4)) * smoothstep(0.01, 0.1, rd.y);
}

float deckCover(vec2 xz, float scale, float cov) {
  float n = fbm3(xz / scale);
  return smoothstep(1.0 - cov - 0.1, 1.0 - cov + 0.25, n);
}
`;

const SKY_FRAG = /* glsl */ `
varying vec3 vDir;

uniform sampler2D uLutDome, uLutReal;

// sky-view LUT lookup (absolute azimuth × elevation², rendered once per frame)
vec3 skyLut(vec3 rd, bool projected) {
  float el = asin(clamp(rd.y, 0.0, 1.0));
  float v = sqrt(el / (0.5 * PI));
  float u = fract(atan(rd.x, -rd.z) / (2.0 * PI));
  vec2 uv = vec2(u, v * (126.0 / 128.0) + 1.0 / 128.0);
  return projected ? texture2D(uLutDome, uv).rgb : texture2D(uLutReal, uv).rgb;
}

vec3 milkyWay(vec3 rd, mat3 cel) {
  vec3 e = transpose(cel) * rd;
  float b = asin(clamp(dot(e, uGalPole), -1.0, 1.0));
  float l = atan(dot(e, uGalE2), dot(e, uGalE1));
  float sig = 0.105 * (1.0 + 0.7 * max(0.0, cos(l)));
  float band = exp(-b * b / (2.0 * sig * sig));
  float bulge = 1.0 + 1.8 * pow(max(0.0, cos(l)), 3.0);
  vec2 uv = vec2(l * 9.0, b * 16.0);
  float tex = 0.35 + 1.1 * fbm3(uv * 2.1) * fbm3(uv * 0.7 + 3.0) * 2.0;
  float dust = smoothstep(0.4, 0.7, fbm3(uv * 1.9 + 7.0)) * exp(-b * b / (2.0 * 0.035 * 0.035));
  vec3 col = mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.9, 0.75), clamp(bulge - 1.0, 0.0, 1.0));
  return col * band * bulge * tex * (1.0 - 0.85 * dust) * 0.0075;
}

vec3 aurora(vec3 rd) {
  if (uAurora <= 0.0 || rd.y < 0.02) return vec3(0.0);
  vec3 acc = vec3(0.0);
  float tt = uTime * 0.02 * uAuroraSpeed;
  for (int i = 0; i < AURORA_STEPS; i++) {
    float fi = float(i) / float(AURORA_STEPS);
    float h = 1.0 + fi * 1.6;                       // curtain from 1.0 to 2.6 (in sky units)
    vec2 p = rd.xz / rd.y * h + uCam.xz * 0.0002;
    vec2 w = p * vec2(0.55, 0.9) + vec2(tt, -tt * 0.6);
    float warp = vnoise(w * 0.7) * 3.0;
    float v = vnoise(vec2(p.x * 0.9 + warp, p.y * 0.35 + warp * 0.5 + tt));
    float curtain = pow(1.0 - abs(v * 2.0 - 1.0), 9.0);
    float rays = 0.55 + 0.45 * vnoise(vec2(p.x * 9.0 + warp * 2.0, tt * 30.0));
    vec3 c = mix(uAuroraA, uAuroraB, smoothstep(0.25, 1.0, fi));
    acc += c * curtain * rays * exp(-fi * 2.2);
  }
  return acc / float(AURORA_STEPS) * uAurora * 0.55 * smoothstep(0.02, 0.2, rd.y);
}

vec3 sunDisc(vec3 rd, vec3 sd, vec3 light) {
  float r = 0.0047 * uSunScale;
  float c = dot(rd, sd);
  float ang = acos(clamp(c, -1.0, 1.0));
  float disc = 1.0 - smoothstep(r * 0.92, r * 1.06, ang);
  float limb = sqrt(max(0.0, 1.0 - pow(ang / r, 2.0)));
  vec3 col = light * uSunTint * uSunInt;
  return col * (disc * (0.55 + 0.45 * limb) * 60.0 + exp(-ang / (r * 2.2)) * 1.2 + exp(-ang / 0.04) * 0.35 + exp(-ang / 0.25) * 0.06);
}

vec3 moonDisc(vec3 rd, vec3 md, vec3 sd, float illum, float night) {
  float r = 0.0046 * uMoonScale;
  vec3 right = normalize(cross(md, abs(md.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, md);
  vec3 dv = rd - md * dot(rd, md);
  vec2 uv = vec2(dot(dv, right), dot(dv, up)) / r;
  float ang = acos(clamp(dot(rd, md), -1.0, 1.0));
  float halo = exp(-ang / (r * 3.5)) * 0.05 + exp(-ang / 0.12) * 0.012;
  vec3 glow = uMoonTint * (0.15 + illum) * halo * uMoonGlow * (0.3 + 0.7 * night);
  if (dot(rd, md) < 0.0) return vec3(0.0);
  float d = length(uv);
  float mask = 1.0 - smoothstep(0.96, 1.04, d);
  if (mask <= 0.0) return glow;
  float z = sqrt(max(0.0, 1.0 - d * d));
  vec3 n = normalize(right * uv.x + up * uv.y - md * z);
  float lit = smoothstep(-0.04, 0.12, dot(n, sd));
  float maria = 0.62 + 0.38 * smoothstep(0.35, 0.65, vnoise(uv * 2.2 + 3.0) * 0.7 + vnoise(uv * 6.0) * 0.3);
  float crater = 1.0 - 0.18 * smoothstep(0.75, 0.95, vnoise(uv * 14.0));
  vec3 surf = uMoonTint * maria * crater * (lit * 2.4 + 0.035);
  return surf * mask * (0.45 + 0.55 * night) + glow;
}

vec3 gradientSky(vec3 rd) {
  return mix(uGradHor, uGradZen, pow(clamp(rd.y, 0.0, 1.0), 0.45));
}

vec3 nightBase(vec3 rd, vec3 md, float illum, float night) {
  vec3 base = vec3(0.0050, 0.0085, 0.019) * (1.0 + 1.1 * (1.0 - clamp(rd.y, 0.0, 1.0)));
  float m = smoothstep(-0.1, 0.3, md.y) * illum;
  base += vec3(0.010, 0.020, 0.042) * m * (0.45 + 0.55 * pow(max(dot(rd, md), 0.0), 3.0));
  return base * night;
}

// clouds lit by a sun; returns rgb + alpha
vec4 shadeClouds(float n, float n2, vec3 rd, vec3 sd, vec3 sunL, vec3 amb, float density, float cov) {
  float d = smoothstep(1.0 - cov - 0.12, 1.0 - cov + 0.3, n) * density;
  float a = 1.0 - exp(-d * 2.4);
  float shade = clamp(0.55 + (n - n2) * 3.0, 0.15, 1.0);
  float mu = max(dot(rd, sd), 0.0);
  float silver = pow(mu, 10.0) * 2.5 * (1.0 - a * 0.6);
  vec3 c = sunL * (shade * 1.25 + silver) * smoothstep(-0.12, 0.08, sd.y) + amb * (0.75 - 0.25 * d);
  return vec4(c, a);
}

// cloud decks seen from above (the sea under the rim): lit tops, blue shadowed valleys
vec4 shadeTop(float n, float n2, vec3 rd, vec3 sd, vec3 sunL, vec3 amb, float density, float cov) {
  float d = smoothstep(1.0 - cov - 0.12, 1.0 - cov + 0.3, n) * density;
  float a = 1.0 - exp(-d * 2.4);
  float relief = clamp(0.5 + (n - n2) * 4.0, 0.0, 1.0);          // sun-facing slopes of the billows
  float mu = max(dot(rd, sd), 0.0);
  float direct = (0.18 + 1.5 * max(sd.y, 0.0)) * (0.35 + 0.9 * relief) * smoothstep(-0.06, 0.03, sd.y);
  vec3 c = sunL * direct * (1.0 + pow(mu, 6.0) * 1.5) + amb * (1.6 + 0.6 * relief) + vec3(0.004, 0.006, 0.012);
  return vec4(c, a);
}

vec4 projectedClouds(vec3 rd, vec3 sd, vec3 sunL, vec3 amb) {
  if (rd.y < 0.01 || uCloudCov <= 0.001) return vec4(0.0);
  float t = uCloudAlt / rd.y;
  vec2 p = (uCam.xz + rd.xz * t + uCloudOff) / 1900.0;
  float n = fbm(p);
  float n2 = fbm(p + sd.xz * 0.12);
  vec4 c = shadeClouds(n, n2, rd, sd, sunL, amb, uCloudDen, uCloudCov);
  c.rgb *= uCloudColor;
  c.a *= smoothstep(0.01, 0.1, rd.y);
  return c;
}

vec3 hazeColor(vec3 rd) {
  return uFogColor;
}

// the sky a floor's dome projects (dome time, preset look) — or the true sky on Floor 100
vec3 domeSky(vec3 rd, bool projected) {
  vec3 sd = projected ? uSunDome : uSunReal;
  vec3 md = projected ? uMoonDome : uMoonReal;
  mat3 cel = projected ? uCelDome : uCelReal;
  float night = projected ? uNightDome : uNightReal;
  float illum = projected ? uMoonIllumDome : uMoonIllumReal;
  vec3 sunL = projected ? uSunLightDome : uSunLightReal;
  vec3 amb = projected ? uAmbDome : uAmbReal;
  float starFade = projected ? uStarFadeDome : uStarFadeReal;
  vec3 r = normalize(vec3(rd.x, max(rd.y, 0.0), rd.z));
  vec3 col = skyLut(r, projected) * uExposure;
  col += nightBase(r, md, illum, night);
  col = mix(col, gradientSky(r), uGradMix);
  col += milkyWay(r, cel) * uMilky * starFade;
  col += aurora(r);
  col += sunDisc(r, sd, sunL);
  col += moonDisc(r, md, sd, illum, night);
  // the floor's own cloud layer is part of its projection; past the rim only the shared decks exist
  if (projected || uHasCeil < 0.5) {
    vec4 cl = projectedClouds(r, sd, sunL, amb);
    // moonlit cloud edges at night
    cl.rgb += uMoonTint * illum * night * smoothstep(-0.05, 0.2, md.y) * (0.012 + 0.08 * pow(max(dot(r, md), 0.0), 6.0));
    col = mix(col, cl.rgb, cl.a);
  }
  float haze = uHaze * exp(-max(rd.y, 0.0) * 9.0);
  col = mix(col, uFogColor, haze);
  return col * uTint;
}

// underside of the floor above: riveted plates, purlins and diagonal girders, with parallax
vec3 underside(vec3 ro, vec3 rd, vec2 fw, out float cover) {
  float tB = (uCeilH - 9.0 - ro.y) / rd.y;
  vec2 qB = ro.xz + rd.xz * tB;
  float tP = (uCeilH - ro.y) / rd.y;
  vec2 qP = ro.xz + rd.xz * tP;
  float aa = clamp(length(fw) / 6.0, 0.0, 1.0);     // pattern detail fades with distance
  float gB = girderMask(qB);
  float gP = girderMask(qP);
  vec3 steel = vec3(0.30, 0.31, 0.33);
  float rust = fbm3(qP / 23.0);
  vec3 plateAlb = mix(steel, vec3(0.36, 0.24, 0.17), smoothstep(0.55, 0.8, rust) * 0.6);
  vec2 cell = floor(qP / 7.0);
  plateAlb *= 0.88 + 0.18 * hash12(cell);
  vec2 f = abs(fract(qP / 7.0) - 0.5) * 7.0;
  float seam = 1.0 - smoothstep(0.05, 0.12 + 2.0 * aa, min(3.5 - f.x, 3.5 - f.y));
  float rivet = step(min(3.5 - f.x, 3.5 - f.y), 0.45) * step(0.85, fract((f.x + f.y) * 1.6));
  float purlin = beamLines(qP, 14.0, 0.45) * (1.0 - aa);
  vec3 col;
  float lampDist = 1e3;
  if (gB > 0.5) {
    // girder bottom flange — nearest to the floor, catches the most bounce light
    vec2 g = rot45(qB) / 56.0;
    vec2 node = (floor(g + 0.5)) * 56.0;
    lampDist = length(rot45(qB) - node);
    float web = beamLines(rot45(qB), 56.0, 0.5);
    col = steel * (0.78 + 0.12 * web) * uBounce * (0.9 + 0.25 * fbm3(qB / 9.0));
    cover = 1.0;
  } else if (gP > 0.5) {
    col = steel * 0.7 * uBounce * (0.6 + 0.4 * abs(rd.y));     // girder web seen from the side
    cover = 1.0;
  } else {
    col = plateAlb * uBounce * (0.62 - 0.22 * seam + 0.12 * rivet) * (1.0 - purlin * 0.35);
    cover = 0.0;
  }
  // work lamps under the girder nodes (warm), visible as glow at night
  vec2 g2 = rot45(qB) / 56.0;
  vec2 nearest = (floor(g2 + 0.5)) * 56.0;
  float ld = length(rot45(qB) - nearest);
  float lamp = exp(-ld * ld / 1.2) * 2.2 + exp(-ld / 7.0) * 0.05;
  col += vec3(1.0, 0.72, 0.42) * lamp * uLamps;
  // far away: converge to the average tone (no moiré)
  vec3 avg = steel * uBounce * 0.62 + vec3(1.0, 0.72, 0.42) * 0.02 * uLamps;
  col = mix(col, avg, smoothstep(0.35, 1.0, aa));
  cover = mix(cover, 0.18, smoothstep(0.35, 1.0, aa));
  return col;
}

vec4 hexCell(vec2 p) {
  const vec2 s = vec2(1.0, 1.7320508);
  vec4 hC = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
  vec4 h = vec4(p - hC.xy * s, p - (hC.zw + 0.5) * s);
  return dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, hC.xy) : vec4(h.zw, hC.zw + 0.5);
}
float hexEdgeDist(vec2 h) {
  const vec2 s = vec2(1.0, 1.7320508);
  h = abs(h);
  return 0.5 - max(dot(h, s * 0.5), h.x);
}

vec3 dome(vec3 ro, vec3 rd, TowerHit h, vec2 fw) {
  float r = length(h.p.xz);
  float lip = smoothstep(uRUp.x - 70.0, uRUp.x - 62.0, r);
  float cover;
  vec3 steelCol = underside(ro, rd, fw, cover);
  vec3 col = steelCol;
  if (uProj > 0.001) {
    vec3 proj = domeSky(rd, true);
    // projector panels (hexagons, 42 m), Act VI "天穹人工光盤"
    vec2 hp = h.p.xz / 42.0;
    vec4 hx = hexCell(hp);
    float ed = hexEdgeDist(hx.xy) * 42.0;
    float pw = max(fw.x, fw.y);
    float seam = (1.0 - smoothstep(0.15, 0.15 + 1.5 * pw, ed)) * (1.0 - smoothstep(2.0, 7.0, pw));
    float panelVar = (hash12(hx.zw) - 0.5) * 0.06 * uSeams;
    proj *= (1.0 + panelVar) * (1.0 - seam * uSeams * 0.28);
    // the projection feathers out before the lip (the screen has an edge)
    float feather = smoothstep(uRUp.x - 40.0, uRUp.x - 160.0, r);
    proj = mix(proj * 0.55 + uFogColor * 0.25, proj, feather);
    float structure = clamp(uSteel * cover * 0.75, 0.0, 1.0);
    col = mix(proj, steelCol, max(1.0 - uProj, structure));
  }
  // steel lip of the floor above: radial ribs, a ring of riveted plates and a lamp line
  float arc = atan(h.p.z, h.p.x) * uRUp.x;
  float rr = uRUp.x - r;
  float ribs = line1(arc, 9.0, 0.7);
  float rings = line1(rr, 14.0, 0.6);
  float plate = 0.85 + 0.2 * hash12(floor(vec2(arc / 9.0, rr / 14.0)));
  vec3 lipCol = vec3(0.26, 0.26, 0.28) * plate * uBounce * (0.75 + 0.35 * ribs - 0.2 * rings);
  float lampLine = (1.0 - smoothstep(0.6, 1.6, abs(rr - 21.0))) * step(0.5, fract(arc / 18.0));
  lipCol += vec3(1.0, 0.78, 0.5) * lampLine * (0.15 + 0.85 * uNightDome) * 0.6 * float(uHasCeil);
  col = mix(col, lipCol, lip);
  return col;
}

vec3 sideOfUpperFloor(vec3 rd, TowerHit h) {
  float yb = uCeilH + float(h.k) * uStep;
  float local = h.p.y - yb;
  vec3 n = normalize(vec3(h.p.x, 0.0, h.p.z));
  float lambert = max(dot(n, uSunReal), 0.0);
  float ang = atan(h.p.z, h.p.x) * uRUp[h.k];
  float rib = line1(ang, 24.0, 1.2);
  if (local < uSlab) {
    vec3 alb = mix(vec3(0.34, 0.33, 0.32), vec3(0.22, 0.22, 0.24), rib);
    alb *= 0.9 + 0.2 * vnoise(vec2(ang / 30.0, local / 6.0));
    return alb * (uSunLightReal * lambert * 1.1 + uAmbReal * 0.9 + vec3(0.004));
  }
  // the open band of that floor: looking into its air, with its dome glowing faintly
  float f = (local - uSlab) / max(1.0, uStep - uSlab);
  vec3 inside = mix(uFogColor * 0.75, uFogColor * 1.05, f);
  float post = line1(ang, 60.0, 1.5) * (1.0 - smoothstep(0.0, 0.12, f - 0.02));
  vec3 lights = vec3(1.0, 0.7, 0.4) * step(0.985, hash12(floor(vec2(ang / 6.0, local / 3.0)))) * uNightReal * 0.35;
  return mix(inside + lights, vec3(0.2) * uAmbReal, post * 0.6);
}

vec3 lowerFloorTop(vec3 rd, TowerHit h) {
  vec2 q = h.p.xz;
  float n = fbm3(q / 160.0);
  float m = fbm3(q / 37.0 + 11.0);
  vec3 grass = vec3(0.075, 0.11, 0.045), forest = vec3(0.035, 0.065, 0.032), stone = vec3(0.22, 0.2, 0.18);
  vec3 alb = mix(grass, forest, smoothstep(0.45, 0.6, n));
  alb = mix(alb, stone, smoothstep(0.62, 0.7, m) * 0.8);
  float r = length(q);
  float rim = smoothstep(uRDown[h.k] - 8.0, uRDown[h.k] - 3.0, r);
  alb = mix(alb, vec3(0.3, 0.3, 0.31), rim);
  vec3 col = alb * (uSunLightReal * max(uSunReal.y, 0.0) * 1.3 + uAmbReal * 1.1 + vec3(0.003));
  float town = step(0.992, hash12(floor(q / 5.0))) * smoothstep(0.5, 0.7, m);
  col += vec3(1.0, 0.68, 0.38) * town * uNightReal * 0.6;
  return col;
}

// the real sky past the rim: shared cloud decks, the void below
vec3 exterior(vec3 ro, vec3 rd) {
  vec3 col;
  vec3 sd = uSunReal;
  if (rd.y >= 0.0 || uHasCeil < 0.5) {
    col = domeSky(rd, false);
  } else {
    col = vec3(0.0);
  }
  if (rd.y < 0.0) {
    // the void: dark blue depth fading up into the horizon haze
    float depth = smoothstep(0.0, -0.55, rd.y);
    vec3 voidCol = mix(uFogColor, vec3(0.006, 0.010, 0.022) + uAmbReal * 0.15, depth);
    col = voidCol;
    // low cloud sea under Floor 1
    float tS = (uSeaY - ro.y) / rd.y;
    vec2 pS = ro.xz + rd.xz * tS;
    vec2 sp = pS / 9000.0 + uCloudOff / 20000.0;
    float big = fbm3(sp * 0.23 + 5.0);
    float nS = fbm(sp) * 0.75 + big * 0.35;
    vec4 sea = shadeTop(nS, fbm(sp + sd.xz * 0.06) * 0.75 + big * 0.35, rd, sd, uSunLightReal, uAmbReal, 1.8, 0.82);
    sea.a *= exp(-tS / 260000.0);
    col = mix(col, sea.rgb, sea.a);
  }
  // high deck between Floors 75 and 76 — below us on Act VIII+, a ceiling of cirrus below that
  float tD = (uDeckY - ro.y) / rd.y;
  if (tD > 0.0) {
    vec2 pD = ro.xz + rd.xz * tD + uCloudOff * 0.5;
    bool below = uDeckY < ro.y;
    float scale = below ? 2600.0 : 6000.0;
    float n = fbm(pD / scale * (below ? vec2(1.0) : vec2(1.0, 0.35)));
    float n2 = fbm(pD / scale + sd.xz * 0.1);
    vec4 deck = below ? shadeTop(n, n2, rd, sd, uSunLightReal, uAmbReal, 1.6, 0.84)
                      : shadeClouds(n, n2, rd, sd, uSunLightReal, uAmbReal, 0.5, 0.45);
    if (!below) deck.rgb = mix(deck.rgb, col, 0.35);
    float fade = exp(-tD / (below ? 140000.0 : 90000.0));
    deck.a *= fade;
    col = mix(col, deck.rgb, deck.a);
  }
  // aerial perspective toward the horizon
  float hz = uHaze * exp(-abs(rd.y) * 14.0);
  col = mix(col, uFogColor, hz * 0.85);
  return col;
}

void main() {
  vec3 rd = normalize(vDir);
  vec3 ro = uCam;
  // derivatives must be taken in uniform control flow
  float ty = (uCeilH - ro.y) / max(abs(rd.y), 1e-4);
  vec2 qC = ro.xz + rd.xz * ty;
  vec2 fw = fwidth(qC);
  TowerHit h = traceTower(ro, rd);
  vec3 col;
  if (h.kind == 1) col = dome(ro, rd, h, fw);
  else if (h.kind == 0) col = exterior(ro, rd);
  else {
    if (h.kind == 3) col = sideOfUpperFloor(rd, h);
    else if (h.kind == 4) col = lowerFloorTop(rd, h);
    else col = uFogColor * 0.9 + vec3(0.25) * uAmbReal;
    float T = exp(-h.t / mix(26000.0, 9000.0, uHaze));
    col = mix(uFogColor, col, T);
  }
  gl_FragColor = vec4(max(col, 0.0), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // triangular dither: dark gradients must not band on 8-bit outputs
  vec2 dp = gl_FragCoord.xy + fract(uTime * 7.31) * 61.0;
  gl_FragColor.rgb += (hash12(dp) + hash12(dp + 13.7) - 1.0) / 255.0;
}
`;

const LUT_FRAG = /* glsl */ `
varying vec2 vUv;
uniform vec3 uLutSun;
uniform float uAlt, uTurb, uRayl;
#define PI 3.14159265359
const float RE = 6360e3;
const float RA = 6420e3;
const vec3 BR = vec3(5.802e-6, 13.558e-6, 33.1e-6);
const float BM = 3.996e-6;
const float BME = 4.4e-6;
const vec3 BO = vec3(0.650e-6, 1.881e-6, 0.085e-6);
vec2 raySphere(vec3 ro, vec3 rd, float r) {
  float b = dot(ro, rd);
  float c = dot(ro, ro) - r * r;
  float h = b * b - c;
  if (h < 0.0) return vec2(-1.0);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}

// single scattering (twin of skyRadiance() in sky-core.js)
vec3 atmosphere(vec3 rd, vec3 sd) {
  vec3 ro = vec3(0.0, RE + uAlt, 0.0);
  float tMax = raySphere(ro, rd, RA).y;
  vec2 g = raySphere(ro, rd, RE);
  if (g.x > 0.0) tMax = g.x;
  float ds = tMax / float(SKY_STEPS);
  float mu = dot(rd, sd);
  float phR = 3.0 / (16.0 * PI) * (1.0 + mu * mu);
  float gg = 0.76;
  float phM = 3.0 / (8.0 * PI) * ((1.0 - gg * gg) * (1.0 + mu * mu)) / ((2.0 + gg * gg) * pow(1.0 + gg * gg - 2.0 * gg * mu, 1.5));
  vec3 br = BR * uRayl;
  float bm = BM * uTurb, bme = BME * uTurb;
  float odR = 0.0, odM = 0.0, odO = 0.0;
  vec3 sR = vec3(0.0), sM = vec3(0.0);
  for (int i = 0; i < SKY_STEPS; i++) {
    vec3 p = ro + rd * ((float(i) + 0.5) * ds);
    float hgt = length(p) - RE;
    float hr = exp(-hgt / 8000.0) * ds;
    float hm = exp(-hgt / 1200.0) * ds;
    odR += hr; odM += hm; odO += max(0.0, 1.0 - abs(hgt - 25000.0) / 15000.0) * ds;
    if (raySphere(p, sd, RE).x > 0.0) continue;
    float tl = raySphere(p, sd, RA).y;
    float dl = tl / float(SKY_LIGHT_STEPS);
    float lR = 0.0, lM = 0.0, lO = 0.0;
    for (int j = 0; j < SKY_LIGHT_STEPS; j++) {
      vec3 q = p + sd * ((float(j) + 0.5) * dl);
      float hl = length(q) - RE;
      lR += exp(-hl / 8000.0) * dl;
      lM += exp(-hl / 1200.0) * dl;
      lO += max(0.0, 1.0 - abs(hl - 25000.0) / 15000.0) * dl;
    }
    vec3 att = exp(-(br * (odR + lR) + bme * (odM + lM) + BO * (odO + lO)));
    sR += hr * att;
    sM += hm * att;
  }
  return 20.0 * (sR * br * phR + sM * bm * phM);
}

void main() {
  float v = clamp((vUv.y - 1.0 / 128.0) * (128.0 / 126.0), 0.0, 1.0);
  float el = v * v * 0.5 * PI;
  float az = vUv.x * 2.0 * PI;
  vec3 rd = vec3(cos(el) * sin(az), sin(el), -cos(el) * cos(az));
  gl_FragColor = vec4(atmosphere(rd, normalize(uLutSun)), 1.0);
}
`;

const LUT_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 100.0, 1.0);
  p.z = p.w * 0.999999;
  gl_Position = p;
}
`;

const STAR_VERT = /* glsl */ `
attribute vec3 aCol;
attribute vec2 aInfo;   // x: magnitude, y: band flag
attribute vec2 aTw;     // x: ω, y: φ
uniform float uMode;    // 0 = stars the dome projects, 1 = real stars past the rim
uniform float uPxScale;
varying vec3 vCol;
void main() {
  mat3 cel = uMode < 0.5 ? uCelDome : uCelReal;
  vec3 dir = normalize(cel * position);
  TowerHit h = traceTower(uCam, dir);
  float vis = 0.0;
  if (uMode < 0.5) {
    if (h.kind == 1) {
      float g = girderMask(h.p.xz);
      vis = uProj * (1.0 - uSteel * g) * (1.0 - domeCloudAlpha(dir)) * uStarFadeDome;
      float r = length(h.p.xz);
      vis *= smoothstep(uRUp.x - 40.0, uRUp.x - 160.0, r);
    }
  } else {
    if (h.kind == 0) {
      vis = uStarFadeReal * smoothstep(-0.04, 0.03, dir.y);
      if (uHasCeil < 0.5) vis *= 1.0 - domeCloudAlpha(dir);
      if (uDeckY > uCam.y && dir.y > 0.0) {
        float tD = (uDeckY - uCam.y) / dir.y;
        vis *= 1.0 - 0.9 * deckCover(uCam.xz + dir.xz * tD + uCloudOff * 0.5, 6000.0, 0.45) * exp(-tD / 90000.0);
      }
    }
  }
  float m = aInfo.x;
  float el = max(dir.y, 0.03);
  m += min(1.5, 0.25 * (1.0 / el - 1.0));                  // atmospheric extinction
  float L = 0.05 * pow(10.0, -0.3 * (m - 6.5)) * uStarBright;
  if (aInfo.y > 0.5) L *= uMilky;
  // scintillation: only bright stars low in the sky, brightness only
  float tw = 0.0;
  if (aInfo.x < 3.0 && dir.y < 0.643) {
    float a = 0.18 * (1.0 - dir.y / 0.643);
    tw = a * (0.6 * sin(aTw.x * uTime + aTw.y) + 0.4 * sin(1.7 * aTw.x * uTime + 2.3 * aTw.y));
  }
  L *= 1.0 + tw;
  vCol = aCol * L * vis;
  float size = clamp(1.6 + 0.55 * (4.5 - aInfo.x), 1.6, 4.8) * uPxScale;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * dir * 100.0, 1.0);
  p.z = p.w * 0.99999;
  gl_Position = vis > 0.0005 ? p : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = vis > 0.0005 ? size : 0.0;
}
`;

const STAR_FRAG = /* glsl */ `
varying vec3 vCol;
void main() {
  vec2 pc = gl_PointCoord * 2.0 - 1.0;
  float g = exp(-dot(pc, pc) * 4.0);
  gl_FragColor = vec4(vCol * g * 2.2, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const WEATHER_VERT = /* glsl */ `
attribute vec4 aSeed;
uniform vec3 uCam;
uniform float uCeilH;
uniform float uBox, uKind, uSpeed, uPxScale;
uniform float uWTime;
varying float vA;
void main() {
  // kind 1 rain (streaks: two vertices per drop), 2 snow (points)
  vec3 vel = uKind < 1.5 ? vec3(0.6, -9.0, 0.3) : vec3(0.35, -1.1, 0.15);
  vec3 p = position + vel * uWTime * uSpeed;
  if (uKind > 1.5) {
    p.x += sin(uWTime * 0.7 + aSeed.x * 6.28) * 0.6;
    p.z += cos(uWTime * 0.6 + aSeed.y * 6.28) * 0.6;
  }
  p = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5 + uCam;
  if (uKind < 1.5 && aSeed.w > 0.5) p -= vel * 0.045;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float dist = -mv.z;
  vA = smoothstep(uBox * 0.5, uBox * 0.25, length(p - uCam)) * (0.5 + 0.5 * aSeed.z);
  // under the steel of the floor above there is no "sky" for flakes to fall from
  vA *= step(p.y, uCeilH) * step(0.0, p.y + 2.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uKind > 1.5 ? clamp((2.0 + aSeed.z * 3.0) * uPxScale * 18.0 / max(dist, 1.0), 1.0, 9.0) : 1.0;
}
`;

const WEATHER_FRAG = /* glsl */ `
uniform float uKind;
uniform vec3 uWColor;
uniform float uWIntensity;
varying float vA;
void main() {
  float a = vA * uWIntensity;
  if (uKind > 1.5) {
    vec2 pc = gl_PointCoord * 2.0 - 1.0;
    a *= smoothstep(1.0, 0.2, length(pc));
  } else {
    a *= 0.35;
  }
  gl_FragColor = vec4(uWColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// ─── helpers ──────────────────────────────────────────────────────────────────
const tmpColor = new THREE.Color();
function hexToLinear(hex, fallback = '#ffffff') {
  tmpColor.set(hex || fallback); // three converts sRGB hex → linear working space
  return new THREE.Vector3(tmpColor.r, tmpColor.g, tmpColor.b);
}
function v3(a) { return new THREE.Vector3(a[0], a[1], a[2]); }
function lerp3(out, a, b, t) { return out.copy(a).lerp(b, t); }
function smoothstep(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

// ─── The sky ──────────────────────────────────────────────────────────────────
export class AincradSky {
  /**
   * @param {object} o
   * @param {THREE.WebGLRenderer} o.renderer
   * @param {THREE.Scene} o.scene
   * @param {THREE.Camera} o.camera
   * @param {object} o.preset   floor preset JSON (see sky-preset.schema.json)
   * @param {'auto'|'high'|'medium'|'low'|'mobile'} [o.quality]
   */
  constructor({ renderer, scene, camera, preset, quality = 'auto' }) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.group = new THREE.Group();
    this.group.name = 'AincradSky';
    scene.add(this.group);
    this.elapsed = 0;
    this.cloudOffset = new THREE.Vector2();
    this.lighting = {
      sunDir: new THREE.Vector3(0, 1, 0), keyDir: new THREE.Vector3(0, 1, 0),
      keyColor: new THREE.Color(), keyIntensity: 1, isMoon: false,
      hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), hemiIntensity: 1,
      fogColor: new THREE.Color(), fogDensity: 0.0004, night: 0
    };
    this.uniforms = this._makeUniforms();
    this.qualityName = quality === 'auto' ? detectQuality(renderer) : quality;
    this.quality = SKY_QUALITY[this.qualityName];
    this._buildLut();
    this._buildSky();
    this._buildStars();
    this._buildWeather();
    this.setPreset(preset || { floor: 1 });
  }

  _makeUniforms() {
    const u = {};
    const V = () => ({ value: new THREE.Vector3() });
    const F = (x = 0) => ({ value: x });
    Object.assign(u, {
      uCam: V(), uTime: F(),
      uSunDome: V(), uMoonDome: V(), uSunReal: V(), uMoonReal: V(),
      uMoonIllumDome: F(), uMoonIllumReal: F(),
      uCelDome: { value: new THREE.Matrix3() }, uCelReal: { value: new THREE.Matrix3() },
      uSunLightDome: V(), uSunLightReal: V(), uAmbDome: V(), uAmbReal: V(),
      uNightDome: F(), uNightReal: F(),
      uHasCeil: F(1), uCeilH: F(380), uSlab: F(40), uStep: F(420), uR0: F(4000),
      uRUp: { value: new THREE.Vector4() }, uRDown: V(),
      uDeckY: F(), uSeaY: F(), uAlt: F(2000),
      uProj: F(1), uSteel: F(0), uSeams: F(0), uTurb: F(1), uRayl: F(1), uExposure: F(1), uGradMix: F(0), uHaze: F(0.3),
      uTint: V(), uGradZen: V(), uGradHor: V(), uFogColor: V(),
      uCloudCov: F(0.3), uCloudDen: F(0.8), uCloudAlt: F(1800), uCloudOff: { value: new THREE.Vector2() }, uCloudColor: V(),
      uStarBright: F(1), uMilky: F(1), uStarFadeDome: F(0), uStarFadeReal: F(0),
      uSunTint: V(), uMoonTint: V(), uSunScale: F(1), uSunInt: F(1), uMoonScale: F(1), uMoonGlow: F(1),
      uAurora: F(0), uAuroraSpeed: F(1), uAuroraA: V(), uAuroraB: V(),
      uBounce: V(), uLamps: F(0),
      uGalPole: V(), uGalE1: V(), uGalE2: V(),
      uPxScale: F(1)
    });
    const eq = (raDeg, decDeg) => {
      const ra = raDeg * D2R, dec = decDeg * D2R;
      return new THREE.Vector3(Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec));
    };
    u.uGalPole.value.copy(eq(GALACTIC_POLE.raDeg, GALACTIC_POLE.decDeg));
    u.uGalE1.value.copy(eq(GALACTIC_CENTER.raDeg, GALACTIC_CENTER.decDeg));
    u.uGalE2.value.crossVectors(u.uGalPole.value, u.uGalE1.value).normalize();
    return u;
  }

  _defines() {
    const q = this.quality;
    return { SKY_STEPS: q.steps, SKY_LIGHT_STEPS: q.lightSteps, SKY_OCTAVES: q.octaves, AURORA_STEPS: q.auroraSteps };
  }

  _buildLut() {
    const [w, h] = this.quality.lut;
    const mk = () => new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping
    });
    this.lutDome?.dispose(); this.lutReal?.dispose();
    this.lutDome = mk();
    this.lutReal = mk();
    this.uniforms.uLutDome = this.uniforms.uLutDome || { value: null };
    this.uniforms.uLutReal = this.uniforms.uLutReal || { value: null };
    this.uniforms.uLutReal.value = this.lutReal.texture;
    this.uniforms.uLutDome.value = this.lutDome.texture;
    if (!this.lutMaterial) {
      this.lutMaterial = new THREE.ShaderMaterial({
        name: 'AincradSkyViewLut',
        uniforms: { uLutSun: { value: new THREE.Vector3(0, 1, 0) }, uAlt: this.uniforms.uAlt, uTurb: this.uniforms.uTurb, uRayl: this.uniforms.uRayl },
        vertexShader: LUT_VERT,
        fragmentShader: LUT_FRAG,
        depthTest: false, depthWrite: false, toneMapped: false
      });
      this.lutScene = new THREE.Scene();
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.lutMaterial);
      quad.frustumCulled = false;
      this.lutScene.add(quad);
      this.lutCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    this.lutMaterial.defines = this._defines();
    this.lutMaterial.needsUpdate = true;
  }

  _renderLut(target, sunDir) {
    const r = this.renderer;
    const prev = r.getRenderTarget();
    const prevXr = r.xr.enabled;
    r.xr.enabled = false;
    this.lutMaterial.uniforms.uLutSun.value.set(sunDir[0], sunDir[1], sunDir[2]);
    r.setRenderTarget(target);
    r.render(this.lutScene, this.lutCamera);
    r.setRenderTarget(prev);
    r.xr.enabled = prevXr;
  }

  _buildSky() {
    this.skyMaterial = new THREE.ShaderMaterial({
      name: 'AincradSkyDome',
      uniforms: this.uniforms,
      defines: this._defines(),
      vertexShader: SKY_VERT,
      fragmentShader: COMMON_GLSL + SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    });
    this.skyMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.skyMaterial);
    this.skyMesh.frustumCulled = false;
    this.skyMesh.renderOrder = -100;
    this.group.add(this.skyMesh);
  }

  _buildStars() {
    const cat = getStarCatalog();
    const keep = [];
    const scale = this.quality.starScale;
    for (let i = 0; i < cat.total; i++) {
      // on low tiers drop only the faintest stars (deterministic)
      if (scale < 1 && cat.mag[i] > 6.5 - (1 - scale) * 6) continue;
      keep.push(i);
    }
    const n = keep.length;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), info = new Float32Array(n * 2), tw = new Float32Array(n * 2);
    keep.forEach((i, j) => {
      for (let k = 0; k < 3; k++) { pos[j * 3 + k] = cat.pos[i * 3 + k]; col[j * 3 + k] = cat.rgb[i * 3 + k]; }
      info[j * 2] = cat.mag[i]; info[j * 2 + 1] = cat.band[i];
      tw[j * 2] = cat.twinkle[i * 2]; tw[j * 2 + 1] = cat.twinkle[i * 2 + 1];
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aInfo', new THREE.BufferAttribute(info, 2));
    geo.setAttribute('aTw', new THREE.BufferAttribute(tw, 2));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.starMeshes = [0, 1].map((mode) => {
      const mat = new THREE.ShaderMaterial({
        name: mode ? 'AincradStarsReal' : 'AincradStarsDome',
        uniforms: { ...this.uniforms, uMode: { value: mode } },
        defines: this._defines(),
        vertexShader: COMMON_GLSL + STAR_VERT,
        fragmentShader: STAR_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false
      });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      pts.renderOrder = -90;
      this.group.add(pts);
      return pts;
    });
    this.starCount = n;
  }

  _buildWeather() {
    const n = this.quality.weather;
    const box = 70;
    const rng = (() => { let s = 0x5eed; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();
    // rain: line segments (2 vertices per drop); snow: points. Same buffers, different draw.
    const pos = new Float32Array(n * 2 * 3), seed = new Float32Array(n * 2 * 4);
    for (let i = 0; i < n; i++) {
      const x = (rng() - 0.5) * box, y = (rng() - 0.5) * box, z = (rng() - 0.5) * box;
      const s = [rng(), rng(), rng()];
      for (let e = 0; e < 2; e++) {
        const j = i * 2 + e;
        pos.set([x, y, z], j * 3);
        seed.set([s[0], s[1], s[2], e], j * 4);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const wu = {
      uCam: this.uniforms.uCam, uCeilH: this.uniforms.uCeilH, uPxScale: this.uniforms.uPxScale,
      uBox: { value: box }, uKind: { value: 0 }, uSpeed: { value: 1 }, uWTime: { value: 0 },
      uWColor: { value: new THREE.Vector3(1, 1, 1) }, uWIntensity: { value: 0 }
    };
    this.weatherUniforms = wu;
    const mat = new THREE.ShaderMaterial({
      name: 'AincradWeather', uniforms: wu,
      vertexShader: WEATHER_VERT, fragmentShader: WEATHER_FRAG,
      transparent: true, depthWrite: false, fog: false
    });
    this.rain = new THREE.LineSegments(geo, mat);
    this.snow = new THREE.Points(geo, mat);
    for (const o of [this.rain, this.snow]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 10; this.group.add(o); }
  }

  /** Switch floor preset (JSON object). Time keeps running. */
  setPreset(json) {
    const errs = validatePreset(json);
    if (errs.length) console.warn('[sky] preset', json?.id, errs.join('; '));
    const p = resolvePreset(json);
    this.preset = p;
    const u = this.uniforms;
    const N = p.floor;
    u.uHasCeil.value = p.dome.ceiling ? 1 : 0;
    u.uCeilH.value = p.dome.ceiling ? p.dome.heightM : 1e5;
    u.uSlab.value = p.dome.slabM;
    u.uStep.value = p.stepM;
    u.uR0.value = p.radiusM;
    u.uRUp.value.set(floorRadiusM(N + 1), floorRadiusM(N + 2), floorRadiusM(N + 3), floorRadiusM(N + 4));
    u.uRDown.value.set(N > 1 ? floorRadiusM(N - 1) : 0, N > 2 ? floorRadiusM(N - 2) : 0, N > 3 ? floorRadiusM(N - 3) : 0);
    u.uDeckY.value = p.edge.highDeckY;
    u.uSeaY.value = p.edge.lowSeaY;
    u.uAlt.value = p.edge.altitudeM;
    u.uProj.value = p.dome.ceiling ? p.dome.projection : 0;
    u.uSteel.value = p.dome.steel;
    u.uSeams.value = p.dome.seams;
    u.uTurb.value = p.atmosphere.turbidity;
    u.uRayl.value = p.atmosphere.rayleigh;
    u.uExposure.value = p.atmosphere.exposure;
    u.uTint.value.copy(hexToLinear(p.atmosphere.tint));
    u.uHaze.value = p.fog.horizonHaze;
    u.uCloudCov.value = p.clouds.coverage;
    u.uCloudDen.value = p.clouds.density;
    u.uCloudAlt.value = p.clouds.altitudeM;
    u.uCloudColor.value.copy(hexToLinear(p.clouds.color));
    u.uStarBright.value = p.stars.brightness;
    u.uMilky.value = p.stars.milkyWay;
    u.uSunTint.value.copy(hexToLinear(p.sun.tint));
    u.uSunScale.value = p.sun.scale;
    u.uSunInt.value = p.sun.intensity;
    u.uMoonTint.value.copy(hexToLinear(p.moon.tint));
    u.uMoonScale.value = p.moon.scale;
    u.uMoonGlow.value = p.moon.glow;
    const au = p.specials.aurora;
    this._auroraBase = au ? au.intensity ?? 1 : 0;
    this._auroraNightOnly = au ? au.nightOnly !== false : true;
    u.uAuroraSpeed.value = au?.speed ?? 1;
    u.uAuroraA.value.copy(hexToLinear(au?.colorA || '#2dff9a'));
    u.uAuroraB.value.copy(hexToLinear(au?.colorB || '#b04dff'));
    const g = p.atmosphere.gradient;
    u.uGradMix.value = g ? g.mix ?? 0.4 : 0;
    this._grad = g ? {
      day: g.day ? [hexToLinear(g.day.zenith), hexToLinear(g.day.horizon)] : null,
      dusk: g.dusk ? [hexToLinear(g.dusk.zenith), hexToLinear(g.dusk.horizon)] : null,
      night: g.night ? [hexToLinear(g.night.zenith), hexToLinear(g.night.horizon)] : null
    } : null;
    // weather
    const w = p.weather;
    this.rain.visible = w.type === 'rain' && w.intensity > 0;
    this.snow.visible = w.type === 'snow' && w.intensity > 0;
    this.weatherUniforms.uKind.value = w.type === 'rain' ? 1 : 2;
    this.weatherUniforms.uWIntensity.value = w.intensity;
    this._lightTimer = -1;
    return p;
  }

  setQuality(name) {
    if (!SKY_QUALITY[name] || name === this.qualityName) return;
    this.qualityName = name;
    this.quality = SKY_QUALITY[name];
    this._buildLut();
    for (const m of [this.skyMaterial, ...this.starMeshes.map((s) => s.material)]) {
      m.defines = this._defines();
      m.needsUpdate = true;
    }
    for (const s of this.starMeshes) { s.geometry.dispose(); this.group.remove(s); s.material.dispose(); }
    this._buildStars();
    for (const o of [this.rain, this.snow]) { o.geometry.dispose(); this.group.remove(o); }
    this.rain.material.dispose();
    this._buildWeather();
    this.setPreset(this.preset);
  }

  /**
   * Per-frame update.
   * @param {number} absDays  tower clock (AincradClock.tick())
   * @param {number} dt       real seconds since last frame (clamped)
   */
  update(absDays, dt = 0.016) {
    dt = Math.min(dt, 0.05);
    this.elapsed += dt;
    const u = this.uniforms;
    const p = this.preset;
    const st = skyState(absDays, p);
    this.state = st;
    u.uTime.value = this.elapsed;
    u.uCam.value.copy(this.camera.position);
    const db = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    u.uPxScale.value = db.y / 720;

    u.uSunDome.value.copy(v3(st.dome.sun.dir));
    u.uMoonDome.value.copy(v3(st.dome.moon.dir));
    u.uSunReal.value.copy(v3(st.real.sun.dir));
    u.uMoonReal.value.copy(v3(st.real.moon.dir));
    u.uMoonIllumDome.value = st.dome.moon.illumination;
    u.uMoonIllumReal.value = st.real.moon.illumination;
    u.uCelDome.value.fromArray(st.dome.celestial);
    u.uCelReal.value.fromArray(st.real.celestial);
    const nightOf = (s) => 1 - smoothstep(-0.16, 0.06, s.sun.dir[1]);
    u.uNightDome.value = nightOf(st.dome);
    u.uNightReal.value = nightOf(st.real);
    const starFade = (s) => 1 - smoothstep(-0.2, 0.02, s.sun.dir[1]);
    u.uStarFadeDome.value = starFade(st.dome);
    u.uStarFadeReal.value = starFade(st.real);
    const auroraNight = this._auroraNightOnly ? u.uNightDome.value : 1;
    u.uAurora.value = this._auroraBase * auroraNight;

    // clouds drift with the preset wind (m/s ≈ 12 × speed)
    const wind = p.clouds.windDeg * D2R;
    const sp = 12 * p.clouds.speed * dt * 60;
    this.cloudOffset.x += Math.sin(wind) * sp;
    this.cloudOffset.y -= Math.cos(wind) * sp;
    u.uCloudOff.value.copy(this.cloudOffset);

    this.weatherUniforms.uWTime.value = this.elapsed;

    // sky-view LUTs: the real sky always; the dome's only when its time differs
    this._renderLut(this.lutReal, st.real.sun.dir);
    const same = Math.abs(st.dome.time.absDays - st.real.time.absDays) < 1e-9;
    if (!same) this._renderLut(this.lutDome, st.dome.sun.dir);
    u.uLutDome.value = same ? this.lutReal.texture : this.lutDome.texture;

    // sky-derived light & fog colours — cheap CPU twin of the shader, 10× per second
    this._lightTimer -= dt;
    if (this._lightTimer <= 0) {
      this._lightTimer = 0.1;
      this._updateLight(st);
    }
  }

  _sunLightFor(s) {
    const T = sunTransmittance(s.sun.dir, { altitude: this.preset.edge.altitudeM, turbidity: this.preset.atmosphere.turbidity, rayleigh: this.preset.atmosphere.rayleigh });
    const h = smoothstep(-0.03, 0.04, s.sun.dir[1]);
    return new THREE.Vector3(T[0] * h, T[1] * h, T[2] * h);
  }

  _ambientFor(s) {
    const opt = { altitude: this.preset.edge.altitudeM, turbidity: this.preset.atmosphere.turbidity, rayleigh: this.preset.atmosphere.rayleigh, steps: 8, lightSteps: 4 };
    const z = skyRadiance([0, 1, 0], s.sun.dir, opt);
    const e = this.preset.atmosphere.exposure;
    const night = 1 - smoothstep(-0.16, 0.06, s.sun.dir[1]);
    const moon = Math.max(0, smoothstep(-0.1, 0.3, s.moon.dir[1])) * s.moon.illumination;
    return new THREE.Vector3(
      z[0] * e + (0.006 + 0.012 * moon) * night,
      z[1] * e + (0.010 + 0.022 * moon) * night,
      z[2] * e + (0.020 + 0.045 * moon) * night
    );
  }

  _horizonFor(s) {
    const opt = { altitude: this.preset.edge.altitudeM, turbidity: this.preset.atmosphere.turbidity, rayleigh: this.preset.atmosphere.rayleigh, steps: 8, lightSteps: 4 };
    const acc = [0, 0, 0];
    const az0 = s.sun.az;
    for (const da of [0, 90, 180, 270]) {
      const el = 4 * D2R, az = (az0 + da) * D2R;
      const r = skyRadiance([Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)], s.sun.dir, opt);
      for (let k = 0; k < 3; k++) acc[k] += r[k] / 4;
    }
    const e = this.preset.atmosphere.exposure;
    const night = 1 - smoothstep(-0.16, 0.06, s.sun.dir[1]);
    return new THREE.Vector3(acc[0] * e + 0.011 * night, acc[1] * e + 0.018 * night, acc[2] * e + 0.04 * night);
  }

  _updateLight(st) {
    const u = this.uniforms;
    const p = this.preset;
    u.uSunLightDome.value.copy(this._sunLightFor(st.dome));
    u.uSunLightReal.value.copy(this._sunLightFor(st.real));
    u.uAmbDome.value.copy(this._ambientFor(st.dome));
    u.uAmbReal.value.copy(this._ambientFor(st.real));

    // preset gradient keyed by the dome sun
    const domeSunY = st.dome.sun.dir[1];
    if (this._grad) {
      const g = this._grad;
      const day = g.day || g.dusk || g.night, dusk = g.dusk || day, night = g.night || dusk;
      const tDusk = 1 - smoothstep(0.05, 0.3, domeSunY);
      const tNight = 1 - smoothstep(-0.16, 0.02, domeSunY);
      const zen = new THREE.Vector3(), hor = new THREE.Vector3();
      lerp3(zen, day[0], dusk[0], tDusk); lerp3(hor, day[1], dusk[1], tDusk);
      zen.lerp(night[0], tNight); hor.lerp(night[1], tNight);
      u.uGradZen.value.copy(zen); u.uGradHor.value.copy(hor);
    }

    // fog colour: preset override, else the dome's horizon
    const litDome = p.dome.ceiling && p.dome.lightingFrom !== 'real';
    const lit = litDome ? st.dome : st.real;
    let fog = this._horizonFor(st.dome.time ? (p.dome.ceiling && p.dome.projection > 0.2 ? st.dome : st.real) : st.real);
    if (this._grad) fog.lerp(u.uGradHor.value, u.uGradMix.value);
    if (p.fog.color) fog = hexToLinear(p.fog.color).multiplyScalar(lit.sun.dir[1] > -0.1 ? 1 : 0.6);
    fog.multiply(u.uTint.value);
    u.uFogColor.value.copy(fog);

    // light reaching the underside of the floor above (ground bounce + sky)
    const sunL = litDome ? u.uSunLightDome.value : u.uSunLightReal.value;
    const amb = litDome ? u.uAmbDome.value : u.uAmbReal.value;
    const sunUp = Math.max(0, lit.sun.dir[1]);
    const night = 1 - smoothstep(-0.16, 0.06, lit.sun.dir[1]);
    u.uLamps.value = p.dome.ceiling ? (1 - p.dome.projection) * (0.35 + 0.65 * night) : 0;
    u.uBounce.value.set(
      sunL.x * sunUp * 0.35 + amb.x * 0.9 + 0.012,
      sunL.y * sunUp * 0.33 + amb.y * 0.85 + 0.012,
      sunL.z * sunUp * 0.30 + amb.z * 0.8 + 0.014
    );

    // lighting hand-off for floor geometry
    const L = this.lighting;
    const sunDir = v3(lit.sun.dir);
    const moonDir = v3(lit.moon.dir);
    L.sunDir.copy(sunDir);
    L.night = night;
    const moonUp = smoothstep(-0.02, 0.1, lit.moon.dir[1]) * (0.25 + 0.75 * lit.moon.illumination);
    const tint = hexToLinear(p.sun.tint);
    const cloudDim = 1 - 0.75 * Math.min(1, p.clouds.coverage * p.clouds.density) * (p.dome.ceiling ? p.dome.projection : 1);
    if (lit.sun.dir[1] > -0.02 || moonUp < 0.01) {
      L.isMoon = false;
      L.keyDir.copy(sunDir.y < 0.02 ? sunDir.clone().setY(0.02).normalize() : sunDir);
      L.keyColor.setRGB(sunL.x * tint.x, sunL.y * tint.y, sunL.z * tint.z);
      L.keyIntensity = 3.2 * smoothstep(-0.02, 0.06, lit.sun.dir[1]) * cloudDim * p.sun.intensity;
    } else {
      L.isMoon = true;
      L.keyDir.copy(moonDir);
      const mt = hexToLinear(p.moon.tint);
      L.keyColor.setRGB(0.55 * mt.x, 0.65 * mt.y, 0.95 * mt.z);
      L.keyIntensity = 0.35 * moonUp * night * (0.5 + 0.5 * cloudDim) * Math.min(2, p.moon.glow);
    }
    L.hemiSky.setRGB(amb.x * 3.0 + 0.03, amb.y * 3.0 + 0.035, amb.z * 3.0 + 0.05);
    L.hemiGround.setRGB(sunL.x * sunUp * 0.25 + amb.x * 0.6 + 0.01, sunL.y * sunUp * 0.22 + amb.y * 0.6 + 0.01, sunL.z * sunUp * 0.18 + amb.z * 0.6 + 0.012);
    L.hemiIntensity = 1.0;
    L.fogColor.setRGB(fog.x, fog.y, fog.z);
    let density = p.fog.density;
    if (p.weather.type === 'fog') density += 0.004 * p.weather.intensity;
    if (p.weather.type === 'snow') density += 0.0012 * p.weather.intensity;
    if (p.weather.type === 'rain') density += 0.0008 * p.weather.intensity;
    L.fogDensity = density;
    // particles are lit by the ambient
    const wl = this.weatherUniforms.uWColor.value;
    wl.set(L.hemiSky.r * 0.8 + L.keyColor.r * L.keyIntensity * 0.2, L.hemiSky.g * 0.8 + L.keyColor.g * L.keyIntensity * 0.2, L.hemiSky.b * 0.8 + L.keyColor.b * L.keyIntensity * 0.2);
  }

  /**
   * Push the current sky light into a floor's lights and fog.
   * @param {{sun?: THREE.DirectionalLight, hemi?: THREE.HemisphereLight, fog?: THREE.FogExp2, distance?: number, target?: THREE.Vector3}} o
   */
  applyLighting({ sun, hemi, fog, distance = 300, target } = {}) {
    const L = this.lighting;
    if (sun) {
      const t = target || sun.target.position;
      sun.position.copy(t).addScaledVector(L.keyDir, distance);
      sun.color.copy(L.keyColor);
      sun.intensity = L.keyIntensity;
      sun.target.updateMatrixWorld();
    }
    if (hemi) {
      hemi.color.copy(L.hemiSky);
      hemi.groundColor.copy(L.hemiGround);
      hemi.intensity = L.hemiIntensity;
    }
    if (fog) {
      fog.color.copy(L.fogColor);
      if ('density' in fog) fog.density = L.fogDensity;
    }
  }

  /** Short human-readable summary of the moment (for HUDs). */
  describe() {
    const s = this.state;
    if (!s) return {};
    const f = (t) => `${String(t.hh).padStart(2, '0')}:${String(t.mm).padStart(2, '0')}`;
    return {
      floor: this.preset.floor,
      act: this.preset.act,
      realTime: f(s.real.time),
      domeTime: f(s.dome.time),
      locked: this.preset.time.lock != null,
      day: s.real.time.dayIndex,
      sunAz: s.lit.sun.az, sunEl: s.lit.sun.el,
      moonPhase: s.real.moon.phase,
      moonIllum: s.real.moon.illumination
    };
  }

  dispose() {
    this.lutDome.dispose(); this.lutReal.dispose(); this.lutMaterial.dispose();
    this.scene.remove(this.group);
    this.group.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
  }
}
