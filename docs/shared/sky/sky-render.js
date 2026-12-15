/**
 * SAO 100 Floors — Aincrad Shared Sky · Render module（全塔共用天空：渲染）
 *
 * three.js WebGLRenderer (WebGL2), plain GLSL ShaderMaterials — works with or without
 * docs/demos/floor-001/aincrad-lighting.js (that pipeline renders linear HDR then grades).
 *
 *   await loadStarData();                                                // once (real catalogue)
 *   const sky = new AincradSky({ renderer, scene, camera, preset });     // preset = JSON object
 *   const clock = new AincradClock();                                    // real time, JST
 *   // every frame:  sky.update(clock.tick(dt), dt);  sky.applyLighting({ sun, hemi, fog });
 *
 * One sky for the whole tower (RFC #305): the dome and the open sky past the rim show the
 * SAME sun, moon and stars. A floor's preset only adds its own tone, weather and special
 * phenomena inside its projection areas, and those fade out toward the open sky
 * (dome.edgeFeatherM) so walking to the rim never shows a seam.
 *
 * What the sky module does NOT draw: the physical underside of the floor above, other
 * floors, the rim. A floor declares where its overhead is projection and where it is
 * blocked by structure (dome.areas); the floor draws that structure itself.
 * createBlockedProxy() gives a plain placeholder for prototypes.
 *
 * No magic: the dome is the system's projection; aurora and a blood moon are things the
 * projection shows. Past the rim is the real sky.
 */

import * as THREE from 'three';
import {
  getStarCatalog, resolvePreset, skyState, skyRadiance, sunTransmittance, validatePreset,
  loadStarCatalog, skyTransformFor, raDecToVec, mul3, meteorsBetween, celestialMatrix,
  GALACTIC_POLE, GALACTIC_CENTER
} from './sky-core.js';

const D2R = Math.PI / 180;
const MAX_AREAS = 8;
const MAX_METEORS = 24;

export const SKY_QUALITY = {
  // steps/lightSteps run only in the small sky-view LUT, so they are cheap on every tier
  high: { steps: 20, lightSteps: 8, lut: [256, 128], octaves: 5, auroraSteps: 24, starMag: 99, weather: 9000, pixelRatioCap: 2, post: true },
  medium: { steps: 16, lightSteps: 6, lut: [256, 128], octaves: 4, auroraSteps: 16, starMag: 99, weather: 5000, pixelRatioCap: 1.5, post: true },
  low: { steps: 12, lightSteps: 5, lut: [192, 96], octaves: 3, auroraSteps: 10, starMag: 5.8, weather: 2500, pixelRatioCap: 1, post: false },
  mobile: { steps: 10, lightSteps: 4, lut: [128, 64], octaves: 3, auroraSteps: 8, starMag: 5.0, weather: 1200, pixelRatioCap: 1, post: false }
};

/** Pick a quality tier from the device. Floors may override. */
export function detectQuality(renderer) {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const mobile = /Android|iPhone|iPad|Mobile/i.test(ua) || (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches);
  if (mobile) return 'mobile';
  let gpu = '';
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  } catch { /* privacy-restricted browsers */ }
  if (/Intel|UHD|Iris|Mali|Adreno|PowerVR|Apple GPU|SwiftShader|llvmpipe/i.test(gpu)) return 'medium';
  return 'high';
}

/** Load the real star catalogue that ships with the module (call once, before or after creating skies). */
export function loadStarData(url = new URL('./data/bsc5.bin', import.meta.url).href) {
  return loadStarCatalog(url);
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
// the one sky (real) and this floor's projection of it (dome; same unless the hour is locked)
uniform vec3 uSunDome, uMoonDome, uSunReal, uMoonReal;
uniform float uMoonIllumDome, uMoonIllumReal;
uniform mat3 uCelDome, uCelReal;
uniform vec3 uSunLightDome, uSunLightReal;   // sunlight after the atmosphere (0..1)
uniform vec3 uAmbDome, uAmbReal;             // sky ambient (zenith radiance)
uniform float uNightDome, uNightReal;        // 0 day … 1 full night
uniform float uStarFadeDome, uStarFadeReal;
// where the floor's projection is (areas on the plane y = uDomeH)
uniform float uDomeH, uFeather, uAreaCount;
uniform vec4 uAreaA[${MAX_AREAS}];   // kind (1 disk, 2 ring, 3 rect), cx, cz, target (1 projection, 0 blocked)
uniform vec4 uAreaB[${MAX_AREAS}];   // disk: r · ring: rin, rout · rect: half w, half d, rotation
// shared edge view
uniform float uDeckY, uSeaY, uAlt;
// floor overrides (projection only)
uniform float uExposure, uGradMix, uHaze, uSeams;
uniform vec3 uTint, uGradZen, uGradHor, uFogDome, uFogReal;
uniform float uCloudCov, uCloudDen, uCloudAlt;
uniform vec2 uCloudOff, uDeckOff;
uniform vec3 uCloudColor;
uniform float uStarBright, uMilky;
uniform vec3 uSunTint, uMoonTint;
uniform float uSunScale, uSunInt, uMoonScale, uMoonGlow;
uniform float uAurora, uAuroraSpeed;
uniform vec3 uAuroraA, uAuroraB;
// tower-equatorial galactic frame (turned with the star field)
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

// signed distance (m, negative inside) from a point on the dome plane to area i
float areaSd(int i, vec2 q) {
  vec4 a = uAreaA[i], b = uAreaB[i];
  vec2 d = q - a.yz;
  if (a.x < 1.5) return length(d) - b.x;
  if (a.x < 2.5) { float r = length(d); return max(b.x - r, r - b.y); }
  float c = cos(b.z), s = sin(b.z);
  vec2 l = abs(vec2(c * d.x + s * d.y, -s * d.x + c * d.y)) - b.xy;
  return length(max(l, 0.0)) + min(max(l.x, l.y), 0.0);
}
// how much of the floor's projection a view ray sees: 0 = open sky, 1 = projection
float domeWeight(vec3 ro, vec3 rd, out vec2 q) {
  q = vec2(0.0);
  if (uAreaCount < 0.5 || rd.y <= 1e-4 || ro.y >= uDomeH) return 0.0;
  q = ro.xz + rd.xz * ((uDomeH - ro.y) / rd.y);
  float w = 0.0;
  for (int i = 0; i < ${MAX_AREAS}; i++) {
    if (float(i) >= uAreaCount) break;
    float cov = 1.0 - smoothstep(-0.5 * uFeather, 0.5 * uFeather, areaSd(i, q));
    w = mix(w, uAreaA[i].w, cov);
  }
  return w;
}

// cloud cover of the floor's projected cloud layer for a direction — shared with the stars
float domeCloudAlpha(vec3 rd) {
  if (rd.y < 0.01 || uCloudCov <= 0.001) return 0.0;
  vec2 p = (uCam.xz + rd.xz * (uCloudAlt / rd.y) + uCloudOff) / 1900.0;
  float d = smoothstep(1.0 - uCloudCov - 0.12, 1.0 - uCloudCov + 0.3, fbm3(p)) * uCloudDen;
  return (1.0 - exp(-d * 2.4)) * smoothstep(0.01, 0.1, rd.y);
}
// the shared high deck above floors 1–75, seen from below
float deckAlphaAbove(vec3 rd) {
  if (uDeckY <= uCam.y || rd.y <= 0.0) return 0.0;
  float t = (uDeckY - uCam.y) / rd.y;
  vec2 p = (uCam.xz + rd.xz * t + uDeckOff) / 6000.0 * vec2(1.0, 0.35);
  float n = fbm3(p);
  return smoothstep(0.45, 0.8, n) * 0.5 * exp(-t / 90000.0);
}
`;

const SKY_FRAG = /* glsl */ `
varying vec3 vDir;
uniform sampler2D uLutDome, uLutReal;

vec3 skyLut(vec3 rd, bool dome) {
  float el = asin(clamp(rd.y, 0.0, 1.0));
  float v = sqrt(el / (0.5 * PI));
  float u = fract(atan(rd.x, -rd.z) / (2.0 * PI));
  vec2 uv = vec2(u, v * (126.0 / 128.0) + 1.0 / 128.0);
  return dome ? texture2D(uLutDome, uv).rgb : texture2D(uLutReal, uv).rgb;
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
    float h = 1.0 + fi * 1.6;
    vec2 p = rd.xz / rd.y * h + uCam.xz * 0.0002;
    vec2 w = p * vec2(0.55, 0.9) + vec2(tt, -tt * 0.6);
    float warp = vnoise(w * 0.7) * 3.0;
    float v = vnoise(vec2(p.x * 0.9 + warp, p.y * 0.35 + warp * 0.5 + tt));
    float curtain = pow(1.0 - abs(v * 2.0 - 1.0), 9.0);
    float rays = 0.55 + 0.45 * vnoise(vec2(p.x * 9.0 + warp * 2.0, tt * 30.0));
    acc += mix(uAuroraA, uAuroraB, smoothstep(0.25, 1.0, fi)) * curtain * rays * exp(-fi * 2.2);
  }
  return acc / float(AURORA_STEPS) * uAurora * 0.55 * smoothstep(0.02, 0.2, rd.y);
}

vec3 sunDisc(vec3 rd, vec3 sd, vec3 light, vec3 tint, float scale, float intensity) {
  float r = 0.0047 * scale;
  float ang = acos(clamp(dot(rd, sd), -1.0, 1.0));
  float disc = 1.0 - smoothstep(r * 0.92, r * 1.06, ang);
  float limb = sqrt(max(0.0, 1.0 - pow(ang / r, 2.0)));
  return light * tint * intensity * (disc * (0.55 + 0.45 * limb) * 60.0 + exp(-ang / (r * 2.2)) * 1.2 + exp(-ang / 0.04) * 0.35 + exp(-ang / 0.25) * 0.06);
}

vec3 moonDisc(vec3 rd, vec3 md, vec3 sd, float illum, float night, vec3 tint, float scale, float glowK) {
  float r = 0.0046 * scale;
  vec3 right = normalize(cross(md, abs(md.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, md);
  vec3 dv = rd - md * dot(rd, md);
  vec2 uv = vec2(dot(dv, right), dot(dv, up)) / r;
  float ang = acos(clamp(dot(rd, md), -1.0, 1.0));
  float halo = exp(-ang / (r * 3.5)) * 0.05 + exp(-ang / 0.12) * 0.012;
  vec3 glow = tint * (0.15 + illum) * halo * glowK * (0.3 + 0.7 * night);
  if (dot(rd, md) < 0.0) return vec3(0.0);
  float d = length(uv);
  float mask = 1.0 - smoothstep(0.96, 1.04, d);
  if (mask <= 0.0) return glow;
  float z = sqrt(max(0.0, 1.0 - d * d));
  vec3 n = normalize(right * uv.x + up * uv.y - md * z);
  float lit = smoothstep(-0.04, 0.12, dot(n, sd));
  float maria = 0.62 + 0.38 * smoothstep(0.35, 0.65, vnoise(uv * 2.2 + 3.0) * 0.7 + vnoise(uv * 6.0) * 0.3);
  float crater = 1.0 - 0.18 * smoothstep(0.75, 0.95, vnoise(uv * 14.0));
  return tint * maria * crater * (lit * 2.4 + 0.035) * mask * (0.45 + 0.55 * night) + glow;
}

vec3 nightBase(vec3 rd, vec3 md, float illum, float night) {
  vec3 base = vec3(0.0050, 0.0085, 0.019) * (1.0 + 1.1 * (1.0 - clamp(rd.y, 0.0, 1.0)));
  base += vec3(0.010, 0.020, 0.042) * smoothstep(-0.1, 0.3, md.y) * illum * (0.45 + 0.55 * pow(max(dot(rd, md), 0.0), 3.0));
  return base * night;
}

vec4 shadeClouds(float n, float n2, vec3 rd, vec3 sd, vec3 sunL, vec3 amb, float density, float cov) {
  float d = smoothstep(1.0 - cov - 0.12, 1.0 - cov + 0.3, n) * density;
  float a = 1.0 - exp(-d * 2.4);
  float shade = clamp(0.55 + (n - n2) * 3.0, 0.15, 1.0);
  float silver = pow(max(dot(rd, sd), 0.0), 10.0) * 2.5 * (1.0 - a * 0.6);
  return vec4(sunL * (shade * 1.25 + silver) * smoothstep(-0.12, 0.08, sd.y) + amb * (0.75 - 0.25 * d), a);
}
// cloud decks seen from above (the sea under the rim): lit tops, blue shadowed valleys
vec4 shadeTop(float n, float n2, vec3 rd, vec3 sd, vec3 sunL, vec3 amb, float density, float cov) {
  float d = smoothstep(1.0 - cov - 0.12, 1.0 - cov + 0.3, n) * density;
  float a = 1.0 - exp(-d * 2.4);
  float relief = clamp(0.5 + (n - n2) * 4.0, 0.0, 1.0);
  float direct = (0.18 + 1.5 * max(sd.y, 0.0)) * (0.35 + 0.9 * relief) * smoothstep(-0.06, 0.03, sd.y);
  return vec4(sunL * direct * (1.0 + pow(max(dot(rd, sd), 0.0), 6.0) * 1.5) + amb * (1.6 + 0.6 * relief) + vec3(0.004, 0.006, 0.012), a);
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

// ── the one sky of the tower (also what the rim shows) ──
vec3 realSky(vec3 ro, vec3 rd) {
  vec3 sd = uSunReal, md = uMoonReal;
  vec3 col;
  if (rd.y >= 0.0) {
    vec3 r = rd;
    col = skyLut(r, false);
    col += nightBase(r, md, uMoonIllumReal, uNightReal);
    col += milkyWay(r, uCelReal) * uStarFadeReal;
    col += sunDisc(r, sd, uSunLightReal, vec3(1.0), 1.0, 1.0);
    col += moonDisc(r, md, sd, uMoonIllumReal, uNightReal, vec3(1.0), 1.0, 1.0);
    // shared high deck overhead (floors 1–75): thin cirrostratus
    float tD = (uDeckY - ro.y) / max(rd.y, 1e-4);
    if (uDeckY > ro.y) {
      vec2 pD = ro.xz + rd.xz * tD + uDeckOff;
      vec2 sp = pD / 6000.0 * vec2(1.0, 0.35);
      vec4 deck = shadeClouds(fbm(sp), fbm(sp + sd.xz * 0.1), rd, sd, uSunLightReal, uAmbReal, 0.5, 0.45);
      deck.rgb = mix(deck.rgb, col, 0.35);
      col = mix(col, deck.rgb, deck.a * exp(-tD / 90000.0));
    }
  } else {
    // the void below the tower: dark blue depth fading up into the horizon haze
    float depth = smoothstep(0.0, -0.55, rd.y);
    col = mix(uFogReal, vec3(0.006, 0.010, 0.022) + uAmbReal * 0.15, depth);
    // the cloud sea under Floor 1
    float tS = (uSeaY - ro.y) / rd.y;
    vec2 sp = (ro.xz + rd.xz * tS) / 9000.0 + uDeckOff / 20000.0;
    float big = fbm3(sp * 0.23 + 5.0);
    vec4 sea = shadeTop(fbm(sp) * 0.75 + big * 0.35, fbm(sp + sd.xz * 0.06) * 0.75 + big * 0.35, rd, sd, uSunLightReal, uAmbReal, 1.8, 0.82);
    col = mix(col, sea.rgb, sea.a * exp(-tS / 260000.0));
    // the high deck from above (floors 76+): a white sea right under the rim
    if (uDeckY < ro.y) {
      float tD = (uDeckY - ro.y) / rd.y;
      vec2 pD = (ro.xz + rd.xz * tD + uDeckOff) / 2600.0;
      vec4 deck = shadeTop(fbm(pD), fbm(pD + sd.xz * 0.1), rd, sd, uSunLightReal, uAmbReal, 1.6, 0.84);
      col = mix(col, deck.rgb, deck.a * exp(-tD / 140000.0));
    }
  }
  float hz = 0.35 * exp(-abs(rd.y) * 14.0);
  return mix(col, uFogReal, hz * 0.85);
}

// ── the same sky as this floor's projection shows it (tone, weather, specials) ──
vec3 domeSky(vec3 ro, vec3 rd, vec2 q, vec2 fw) {
  vec3 sd = uSunDome, md = uMoonDome;
  vec3 r = normalize(vec3(rd.x, max(rd.y, 0.0), rd.z));
  vec3 col = skyLut(r, true) * uExposure;
  col += nightBase(r, md, uMoonIllumDome, uNightDome);
  col = mix(col, mix(uGradHor, uGradZen, pow(clamp(r.y, 0.0, 1.0), 0.45)), uGradMix);
  col += milkyWay(r, uCelDome) * uMilky * uStarFadeDome;
  col += aurora(r);
  col += sunDisc(r, sd, uSunLightDome, uSunTint, uSunScale, uSunInt);
  col += moonDisc(r, md, sd, uMoonIllumDome, uNightDome, uMoonTint, uMoonScale, uMoonGlow);
  if (r.y > 0.01 && uCloudCov > 0.001) {
    vec2 p = (uCam.xz + r.xz * (uCloudAlt / r.y) + uCloudOff) / 1900.0;
    vec4 cl = shadeClouds(fbm(p), fbm(p + sd.xz * 0.12), r, sd, uSunLightDome, uAmbDome, uCloudDen, uCloudCov);
    cl.rgb *= uCloudColor;
    cl.rgb += uMoonTint * uMoonIllumDome * uNightDome * smoothstep(-0.05, 0.2, md.y) * (0.012 + 0.08 * pow(max(dot(r, md), 0.0), 6.0));
    col = mix(col, cl.rgb, cl.a * smoothstep(0.01, 0.1, r.y));
  }
  col = mix(col, uFogDome, uHaze * exp(-r.y * 9.0));
  // projector panels (a look, e.g. Act VI 天穹人工光盤)
  if (uSeams > 0.001) {
    vec4 hx = hexCell(q / 42.0);
    float ed = hexEdgeDist(hx.xy) * 42.0;
    float pw = max(fw.x, fw.y);
    float seam = (1.0 - smoothstep(0.15, 0.15 + 1.5 * pw, ed)) * (1.0 - smoothstep(2.0, 7.0, pw));
    col *= (1.0 + (hash12(hx.zw) - 0.5) * 0.06 * uSeams) * (1.0 - seam * uSeams * 0.28);
  }
  return col * uTint;
}

void main() {
  vec3 rd = normalize(vDir);
  vec3 ro = uCam;
  // derivatives in uniform control flow
  vec2 qAll = ro.xz + rd.xz * ((uDomeH - ro.y) / max(abs(rd.y), 1e-4));
  vec2 fw = fwidth(qAll);
  vec2 q;
  float w = domeWeight(ro, rd, q);
  vec3 col = vec3(0.0);
  if (w < 0.999) col = realSky(ro, rd);
  if (w > 0.001) col = mix(col, domeSky(ro, rd, q, fw), w);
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
uniform float uAlt, uLutTurb, uLutRayl;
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
  vec3 br = BR * uLutRayl;
  float bm = BM * uLutTurb, bme = BME * uLutTurb;
  float odR = 0.0, odM = 0.0, odO = 0.0;
  vec3 sR = vec3(0.0), sM = vec3(0.0);
  for (int i = 0; i < SKY_STEPS; i++) {
    vec3 p = ro + rd * ((float(i) + 0.5) * ds);
    float hgt = length(p) - RE;
    float hr = exp(-hgt / 8000.0) * ds;
    float hm = exp(-hgt / 1200.0) * ds;
    odR += hr; odM += hm; odO += max(0.0, 1.0 - abs(hgt - 25000.0) / 15000.0) * ds;
    if (raySphere(p, sd, RE).x > 0.0) continue;
    float dl = raySphere(p, sd, RA).y / float(SKY_LIGHT_STEPS);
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

// stars: drawn twice — the projection's (weight w) and the open sky's (weight 1 − w).
// Unless a floor locks its hour, both land on the same pixels and add up: no seam.
const STAR_VERT = /* glsl */ `
attribute vec3 aCol;
attribute vec2 aInfo;   // x: magnitude
attribute vec2 aTw;     // x: ω, y: φ
uniform float uMode;    // 0 = projection, 1 = open sky
uniform float uPxScale;
varying vec3 vCol;
void main() {
  mat3 cel = uMode < 0.5 ? uCelDome : uCelReal;
  vec3 dir = normalize(cel * position);
  vec2 q;
  float w = domeWeight(uCam, dir, q);
  float vis;
  if (uMode < 0.5) vis = w * (1.0 - domeCloudAlpha(dir)) * uStarFadeDome * uStarBright;
  else vis = (1.0 - w) * uStarFadeReal * (1.0 - deckAlphaAbove(dir));
  vis *= smoothstep(-0.04, 0.03, dir.y);
  float m = aInfo.x;
  float el = max(dir.y, 0.03);
  m += min(1.5, 0.25 * (1.0 / el - 1.0));                   // atmospheric extinction
  float L = 0.05 * pow(10.0, -0.3 * (m - 6.5));
  float tw = 0.0;                                            // only bright stars low in the sky
  if (aInfo.x < 3.0 && dir.y < 0.643) {
    float a = 0.18 * (1.0 - dir.y / 0.643);
    tw = a * (0.6 * sin(aTw.x * uTime + aTw.y) + 0.4 * sin(1.7 * aTw.x * uTime + 2.3 * aTw.y));
  }
  L *= (1.0 + tw) * vis;
  // keep colour in bright stars: cap the core, spend the rest on a wider glow
  vCol = aCol * min(L, 1.3);
  float size = clamp(1.6 + 0.55 * (4.5 - aInfo.x), 1.6, 5.2) * (1.0 + 0.45 * max(0.0, log2(max(L, 1.0)))) * uPxScale;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * dir * 100.0, 1.0);
  p.z = p.w * 0.99999;
  bool on = vis > 0.0005;
  gl_Position = on ? p : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = on ? size : 0.0;
}
`;

const STAR_FRAG = /* glsl */ `
varying vec3 vCol;
void main() {
  vec2 pc = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(pc, pc);
  gl_FragColor = vec4(vCol * (exp(-r2 * 6.0) * 2.0 + exp(-r2 * 2.0) * 0.35), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

// overlay lines (constellations) and meteors: directions on the sky, drawn at infinity
const SKYLINE_VERT = /* glsl */ `
attribute float aAlpha;
uniform mat3 uLineCel;
uniform float uUseCel;
varying float vA;
void main() {
  vec3 dir = normalize(uUseCel > 0.5 ? uLineCel * position : position);
  vA = aAlpha;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * dir * 100.0, 1.0);
  p.z = p.w * 0.99998;
  gl_Position = p;
  gl_PointSize = 3.0;
}
`;
const SKYLINE_FRAG = /* glsl */ `
uniform vec3 uLineColor;
uniform float uLineOpacity;
varying float vA;
void main() {
  gl_FragColor = vec4(uLineColor * vA, vA * uLineOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const WEATHER_VERT = /* glsl */ `
attribute vec4 aSeed;
uniform vec3 uCam;
uniform float uDomeH;
uniform float uBox, uKind, uSpeed, uPxScale;
uniform float uWTime;
varying float vA;
void main() {
  vec3 vel = uKind < 1.5 ? vec3(0.6, -9.0, 0.3) : vec3(0.35, -1.1, 0.15);
  vec3 p = position + vel * uWTime * uSpeed;
  if (uKind > 1.5) {
    p.x += sin(uWTime * 0.7 + aSeed.x * 6.28) * 0.6;
    p.z += cos(uWTime * 0.6 + aSeed.y * 6.28) * 0.6;
  }
  p = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5 + uCam;
  if (uKind < 1.5 && aSeed.w > 0.5) p -= vel * 0.045;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vA = smoothstep(uBox * 0.5, uBox * 0.25, length(p - uCam)) * (0.5 + 0.5 * aSeed.z);
  vA *= step(p.y, uDomeH) * step(0.0, p.y + 2.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uKind > 1.5 ? clamp((2.0 + aSeed.z * 3.0) * uPxScale * 18.0 / max(-mv.z, 1.0), 1.0, 9.0) : 1.0;
}
`;

const WEATHER_FRAG = /* glsl */ `
uniform float uKind;
uniform vec3 uWColor;
uniform float uWIntensity;
varying float vA;
void main() {
  float a = vA * uWIntensity;
  if (uKind > 1.5) a *= smoothstep(1.0, 0.2, length(gl_PointCoord * 2.0 - 1.0));
  else a *= 0.35;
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
function smoothstep(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function slerpDir(a, b, t) {
  const d = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const om = Math.acos(d);
  if (om < 1e-6) return a;
  const s = Math.sin(om), k0 = Math.sin((1 - t) * om) / s, k1 = Math.sin(t * om) / s;
  return [a[0] * k0 + b[0] * k1, a[1] * k0 + b[1] * k1, a[2] * k0 + b[2] * k1];
}

/**
 * Plain placeholder meshes for a preset's 'blocked' areas (e.g. Floor 81's underside over
 * Floor 80). Floors replace this with their real structure; the sky never needs it.
 */
export function createBlockedProxy(preset, { color = 0x6a6d72 } = {}) {
  const p = preset.act ? preset : resolvePreset(preset);
  const group = new THREE.Group();
  group.name = 'SkyBlockedProxy';
  // lit from below only by bounce light, so give the placeholder a faint emissive floor
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.1, emissive: 0x24272c, side: THREE.DoubleSide });
  for (const a of p.dome.areas.filter((x) => x.show === 'blocked')) {
    let geo;
    if (a.shape === 'disk') geo = new THREE.CircleGeometry(a.radiusM, 128);
    else if (a.shape === 'ring') geo = new THREE.RingGeometry(a.innerM, a.outerM, 128);
    else geo = new THREE.PlaneGeometry(a.size[0], a.size[1]);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = Math.PI / 2;
    if (a.shape === 'rect') m.rotation.z = -(a.rotationDeg || 0) * D2R;
    m.position.set(a.center[0], p.dome.heightM, a.center[1]);
    m.receiveShadow = true;
    group.add(m);
  }
  return group;
}

// ─── The sky ──────────────────────────────────────────────────────────────────
export class AincradSky {
  /**
   * @param {object} o
   * @param {THREE.WebGLRenderer} o.renderer
   * @param {THREE.Scene} o.scene
   * @param {THREE.Camera} o.camera
   * @param {object} o.preset   floor preset JSON (see sky-preset.schema.json)
   * @param {'auto'|'high'|'medium'|'low'|'mobile'} [o.quality]
   * @param {'aincrad'|'earth'} [o.starMode]  'earth' = untouched real sky, for comparison only
   */
  constructor({ renderer, scene, camera, preset, quality = 'auto', starMode = 'aincrad' }) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.group = new THREE.Group();
    this.group.name = 'AincradSky';
    scene.add(this.group);
    this.elapsed = 0;
    this.cloudOffset = new THREE.Vector2();
    this.deckOffset = new THREE.Vector2();
    this.starMode = starMode;
    this.meteorRateScale = 1;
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
    this._buildOverlays();
    this.setPreset(preset || { floor: 1 });
  }

  _makeUniforms() {
    const V = () => ({ value: new THREE.Vector3() });
    const F = (x = 0) => ({ value: x });
    const u = {
      uCam: V(), uTime: F(),
      uSunDome: V(), uMoonDome: V(), uSunReal: V(), uMoonReal: V(),
      uMoonIllumDome: F(), uMoonIllumReal: F(),
      uCelDome: { value: new THREE.Matrix3() }, uCelReal: { value: new THREE.Matrix3() },
      uSunLightDome: V(), uSunLightReal: V(), uAmbDome: V(), uAmbReal: V(),
      uNightDome: F(), uNightReal: F(), uStarFadeDome: F(), uStarFadeReal: F(),
      uDomeH: F(380), uFeather: F(250), uAreaCount: F(0),
      uAreaA: { value: Array.from({ length: MAX_AREAS }, () => new THREE.Vector4()) },
      uAreaB: { value: Array.from({ length: MAX_AREAS }, () => new THREE.Vector4()) },
      uDeckY: F(), uSeaY: F(), uAlt: F(2000),
      uExposure: F(1), uGradMix: F(0), uHaze: F(0.3), uSeams: F(0),
      uTint: V(), uGradZen: V(), uGradHor: V(), uFogDome: V(), uFogReal: V(),
      uCloudCov: F(0.3), uCloudDen: F(0.8), uCloudAlt: F(1800),
      uCloudOff: { value: new THREE.Vector2() }, uDeckOff: { value: new THREE.Vector2() }, uCloudColor: V(),
      uStarBright: F(1), uMilky: F(1),
      uSunTint: V(), uMoonTint: V(), uSunScale: F(1), uSunInt: F(1), uMoonScale: F(1), uMoonGlow: F(1),
      uAurora: F(0), uAuroraSpeed: F(1), uAuroraA: V(), uAuroraB: V(),
      uGalPole: V(), uGalE1: V(), uGalE2: V(),
      uPxScale: F(1),
      uLutDome: { value: null }, uLutReal: { value: null }
    };
    return u;
  }

  _setGalacticFrame() {
    const T = skyTransformFor(this.starMode);
    const pole = v3(mul3(T, raDecToVec(GALACTIC_POLE.raDeg, GALACTIC_POLE.decDeg)));
    const gc = v3(mul3(T, raDecToVec(GALACTIC_CENTER.raDeg, GALACTIC_CENTER.decDeg)));
    this.uniforms.uGalPole.value.copy(pole);
    this.uniforms.uGalE1.value.copy(gc);
    // keep the band's handedness with the transform (a mirror flips it)
    this.uniforms.uGalE2.value.crossVectors(pole, gc).normalize();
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
    this.uniforms.uLutReal.value = this.lutReal.texture;
    this.uniforms.uLutDome.value = this.lutDome.texture;
    if (!this.lutMaterial) {
      this.lutMaterial = new THREE.ShaderMaterial({
        name: 'AincradSkyViewLut',
        uniforms: { uLutSun: { value: new THREE.Vector3(0, 1, 0) }, uAlt: this.uniforms.uAlt, uLutTurb: { value: 1 }, uLutRayl: { value: 1 } },
        vertexShader: LUT_VERT, fragmentShader: LUT_FRAG,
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

  _renderLut(target, sunDir, turb, rayl) {
    const r = this.renderer;
    const prev = r.getRenderTarget();
    const lu = this.lutMaterial.uniforms;
    lu.uLutSun.value.set(sunDir[0], sunDir[1], sunDir[2]);
    lu.uLutTurb.value = turb;
    lu.uLutRayl.value = rayl;
    r.setRenderTarget(target);
    r.render(this.lutScene, this.lutCamera);
    r.setRenderTarget(prev);
  }

  _buildSky() {
    this.skyMaterial = new THREE.ShaderMaterial({
      name: 'AincradSkyDome', uniforms: this.uniforms, defines: this._defines(),
      vertexShader: SKY_VERT, fragmentShader: COMMON_GLSL + SKY_FRAG,
      side: THREE.BackSide, depthWrite: false, fog: false
    });
    this.skyMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.skyMaterial);
    this.skyMesh.frustumCulled = false;
    this.skyMesh.renderOrder = -100;
    this.group.add(this.skyMesh);
  }

  _buildStars() {
    if (this.starMeshes) for (const s of this.starMeshes) { this.group.remove(s); s.material.dispose(); }
    this.starGeometry?.dispose();
    const cat = getStarCatalog({ mode: this.starMode });
    this.catalog = cat;
    this._setGalacticFrame();
    const keep = [];
    for (let i = 0; i < cat.count; i++) if (cat.mag[i] <= this.quality.starMag) keep.push(i);
    const n = keep.length;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), info = new Float32Array(n * 2), tw = new Float32Array(n * 2);
    keep.forEach((i, j) => {
      for (let k = 0; k < 3; k++) { pos[j * 3 + k] = cat.pos[i * 3 + k]; col[j * 3 + k] = cat.rgb[i * 3 + k]; }
      info[j * 2] = cat.mag[i];
      tw[j * 2] = cat.twinkle[i * 2]; tw[j * 2 + 1] = cat.twinkle[i * 2 + 1];
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aInfo', new THREE.BufferAttribute(info, 2));
    geo.setAttribute('aTw', new THREE.BufferAttribute(tw, 2));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.starGeometry = geo;
    this.starMeshes = [0, 1].map((mode) => {
      const mat = new THREE.ShaderMaterial({
        name: mode ? 'AincradStarsOpen' : 'AincradStarsProjection',
        uniforms: { ...this.uniforms, uMode: { value: mode } }, defines: this._defines(),
        vertexShader: COMMON_GLSL + STAR_VERT, fragmentShader: STAR_FRAG,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
      });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      pts.renderOrder = -90;
      this.group.add(pts);
      return pts;
    });
    this.starCount = n;
    this.starSource = cat.source;
    if (this._lineSets) for (const [key, v] of this._lineSets) this.setConstellations(v.defs, { ...v.opts, key });
  }

  _buildWeather() {
    const n = this.quality.weather, box = 70;
    let s = 0x5eed;
    const rng = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const pos = new Float32Array(n * 6), seed = new Float32Array(n * 8);
    for (let i = 0; i < n; i++) {
      const x = (rng() - 0.5) * box, y = (rng() - 0.5) * box, z = (rng() - 0.5) * box, sd = [rng(), rng(), rng()];
      for (let e = 0; e < 2; e++) { pos.set([x, y, z], (i * 2 + e) * 3); seed.set([sd[0], sd[1], sd[2], e], (i * 2 + e) * 4); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const wu = {
      uCam: this.uniforms.uCam, uDomeH: this.uniforms.uDomeH, uPxScale: this.uniforms.uPxScale,
      uBox: { value: box }, uKind: { value: 0 }, uSpeed: { value: 1 }, uWTime: { value: 0 },
      uWColor: { value: new THREE.Vector3(1, 1, 1) }, uWIntensity: { value: 0 }
    };
    this.weatherUniforms = wu;
    const mat = new THREE.ShaderMaterial({ name: 'AincradWeather', uniforms: wu, vertexShader: WEATHER_VERT, fragmentShader: WEATHER_FRAG, transparent: true, depthWrite: false, fog: false });
    this.rain = new THREE.LineSegments(geo, mat);
    this.snow = new THREE.Points(geo, mat);
    for (const o of [this.rain, this.snow]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 10; this.group.add(o); }
  }

  _lineMaterial(color, opacity, useCel) {
    return new THREE.ShaderMaterial({
      uniforms: { uLineCel: this.uniforms.uCelReal, uUseCel: { value: useCel ? 1 : 0 }, uLineColor: { value: new THREE.Color(color) }, uLineOpacity: { value: opacity } },
      vertexShader: SKYLINE_VERT, fragmentShader: SKYLINE_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
  }

  _buildOverlays() {
    // meteors: CPU-updated directions (world space), drawn at infinity
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_METEORS * 2 * 3), 3));
    mGeo.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(MAX_METEORS * 2), 1));
    mGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.meteorLines = new THREE.LineSegments(mGeo, this._lineMaterial(0xfff4e0, 1, false));
    this.meteorLines.frustumCulled = false;
    this.meteorLines.renderOrder = -80;
    this.group.add(this.meteorLines);
    this.activeMeteors = [];
  }

  /**
   * Constellation lines: an optional aid. The sky never draws lines or names on its own;
   * a floor decides when to show them (a star-chart UI, a story scene) and calls
   * showConstellations(key, true). Names/labels are the floor's UI, not the sky's.
   * @param {Array} defs  constellation defs with stars[].hr and lines (see sky-core resolveConstellation)
   */
  setConstellations(defs, { key = 'default', visible = false, color = 0x7fe3ff, opacity = 0.55 } = {}) {
    this._lineSets = this._lineSets || new Map();
    this.constellationLines = this.constellationLines || new Map();
    this._lineSets.set(key, { defs, opts: { visible, color, opacity } });
    const old = this.constellationLines.get(key);
    if (old) { this.group.remove(old); old.geometry.dispose(); old.material.dispose(); }
    const cat = this.catalog;
    const pts = [], alpha = [];
    for (const d of defs) {
      const idx = d.stars.map((s) => cat.byHr.get(s.hr));
      for (const [a, b] of d.lines) {
        const ia = idx[a], ib = idx[b];
        if (ia == null || ib == null) continue;
        const A = [cat.pos[ia * 3], cat.pos[ia * 3 + 1], cat.pos[ia * 3 + 2]], B = [cat.pos[ib * 3], cat.pos[ib * 3 + 1], cat.pos[ib * 3 + 2]];
        // shorten each segment a little so the stars stay clean
        pts.push(...slerpDir(A, B, 0.06), ...slerpDir(A, B, 0.94));
        alpha.push(1, 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    geo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(alpha, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const lines = new THREE.LineSegments(geo, this._lineMaterial(color, opacity, true));
    lines.frustumCulled = false;
    lines.renderOrder = -85;
    lines.visible = visible;
    this.group.add(lines);
    this.constellationLines.set(key, lines);
    return lines;
  }

  /** Show or hide a line set added with setConstellations(). */
  showConstellations(key, on = true) {
    const lines = this.constellationLines?.get(key);
    if (lines) lines.visible = on;
    const set = this._lineSets?.get(key);
    if (set) set.opts.visible = on;
  }

  /** 'aincrad' (the tower's sky) or 'earth' (the untouched real catalogue, to compare). */
  setStarMode(mode) {
    if (mode === this.starMode) return;
    this.starMode = mode;
    this._buildStars();
  }

  /** Switch floor preset (JSON object). Time keeps running. */
  setPreset(json) {
    const errs = validatePreset(json);
    if (errs.length) console.warn('[sky] preset', json?.id, errs.join('; '));
    const p = resolvePreset(json);
    this.preset = p;
    const u = this.uniforms;
    u.uDomeH.value = p.dome.heightM;
    u.uFeather.value = Math.max(1, p.dome.edgeFeatherM);
    const areas = p.dome.areas.slice(0, MAX_AREAS);
    u.uAreaCount.value = areas.length;
    areas.forEach((a, i) => {
      const kind = a.shape === 'disk' ? 1 : a.shape === 'ring' ? 2 : 3;
      u.uAreaA.value[i].set(kind, a.center[0], a.center[1], a.show === 'projection' ? 1 : 0);
      if (kind === 1) u.uAreaB.value[i].set(a.radiusM, 0, 0, 0);
      else if (kind === 2) u.uAreaB.value[i].set(a.innerM, a.outerM, 0, 0);
      else u.uAreaB.value[i].set(a.size[0] / 2, a.size[1] / 2, (a.rotationDeg || 0) * D2R, 0);
    });
    u.uDeckY.value = p.edge.highDeckY;
    u.uSeaY.value = p.edge.lowSeaY;
    u.uAlt.value = p.edge.altitudeM;
    u.uSeams.value = p.dome.seams;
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
    this._domeAtmosphereDiffers = p.atmosphere.turbidity !== 1 || p.atmosphere.rayleigh !== 1;
    const w = p.weather;
    this.rain.visible = w.type === 'rain' && w.intensity > 0 && p.hasProjection;
    this.snow.visible = w.type === 'snow' && w.intensity > 0 && p.hasProjection;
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
    this.skyMaterial.defines = this._defines();
    this.skyMaterial.needsUpdate = true;
    this._buildStars();
    for (const o of [this.rain, this.snow]) this.group.remove(o);
    this.rain.geometry.dispose(); this.rain.material.dispose();
    this._buildWeather();
    this.setPreset(this.preset);
  }

  /**
   * Per-frame update.
   * @param {number} ms   tower clock (AincradClock.tick()), real epoch milliseconds
   * @param {number} dt   real seconds since last frame
   * @param {{previewSpeed?: number}} [o]  meteors are only drawn near real-time speed
   */
  update(ms, dt = 0.016, { previewSpeed = 1 } = {}) {
    dt = Math.min(dt, 0.05);
    this.elapsed += dt;
    const u = this.uniforms;
    const p = this.preset;
    const st = skyState(ms, p);
    this.state = st;
    this.ms = ms;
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
    const fadeOf = (s) => 1 - smoothstep(-0.2, 0.02, s.sun.dir[1]);
    u.uNightDome.value = nightOf(st.dome);
    u.uNightReal.value = nightOf(st.real);
    u.uStarFadeDome.value = fadeOf(st.dome);
    u.uStarFadeReal.value = fadeOf(st.real);
    u.uAurora.value = this._auroraBase * (this._auroraNightOnly ? u.uNightDome.value : 1);

    const wind = p.clouds.windDeg * D2R, sp = 12 * p.clouds.speed * dt * 60;
    this.cloudOffset.x += Math.sin(wind) * sp;
    this.cloudOffset.y -= Math.cos(wind) * sp;
    u.uCloudOff.value.copy(this.cloudOffset);
    this.deckOffset.x += 25 * dt * 60; // the shared decks drift with the tower-wide westerlies
    u.uDeckOff.value.copy(this.deckOffset);
    this.weatherUniforms.uWTime.value = this.elapsed;

    // sky-view LUTs: the real sky always; the projection's only when there is one and it differs
    this._renderLut(this.lutReal, st.real.sun.dir, 1, 1);
    const shareLut = !p.hasProjection || (st.sameMoment && !this._domeAtmosphereDiffers);
    if (!shareLut) this._renderLut(this.lutDome, st.dome.sun.dir, p.atmosphere.turbidity, p.atmosphere.rayleigh);
    u.uLutDome.value = shareLut ? this.lutReal.texture : this.lutDome.texture;

    this._updateMeteors(ms, previewSpeed);

    this._lightTimer -= dt;
    if (this._lightTimer <= 0) { this._lightTimer = 0.1; this._updateLight(st); }
  }

  _updateMeteors(ms, previewSpeed) {
    const geo = this.meteorLines.geometry;
    const pos = geo.attributes.position.array, al = geo.attributes.aAlpha.array;
    pos.fill(0); al.fill(0);
    const night = this.uniforms.uStarFadeReal.value;
    if (Math.abs(previewSpeed) <= 4 && night > 0.05) {
      const list = meteorsBetween(ms, ms, { rateScale: this.meteorRateScale }).slice(0, MAX_METEORS);
      const C = this.state.real.celestial;
      list.forEach((m, i) => {
        const t = (ms - m.startMs) / m.durationMs;
        if (t < 0 || t > 1) return;
        const head = mul3(C, slerpDir(m.from, m.to, t));
        const tail = mul3(C, slerpDir(m.from, m.to, Math.max(0, t - 0.35)));
        const b = Math.pow(10, -0.4 * (m.mag - 1)) * Math.sin(Math.PI * Math.min(1, t * 1.2)) * night;
        pos.set(head, i * 6); pos.set(tail, i * 6 + 3);
        al[i * 2] = Math.min(4, b * 2.5); al[i * 2 + 1] = 0;
      });
      this.activeMeteors = list;
    } else this.activeMeteors = [];
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aAlpha.needsUpdate = true;
  }

  _sunLightFor(s, turb, rayl) {
    const T = sunTransmittance(s.sun.dir, { altitude: this.preset.edge.altitudeM, turbidity: turb, rayleigh: rayl });
    const h = smoothstep(-0.03, 0.04, s.sun.dir[1]);
    return new THREE.Vector3(T[0] * h, T[1] * h, T[2] * h);
  }
  _ambientFor(s, turb, rayl, exposure) {
    const z = skyRadiance([0, 1, 0], s.sun.dir, { altitude: this.preset.edge.altitudeM, turbidity: turb, rayleigh: rayl, steps: 8, lightSteps: 4 });
    const night = 1 - smoothstep(-0.16, 0.06, s.sun.dir[1]);
    const moon = Math.max(0, smoothstep(-0.1, 0.3, s.moon.dir[1])) * s.moon.illumination;
    return new THREE.Vector3(z[0] * exposure + (0.006 + 0.012 * moon) * night, z[1] * exposure + (0.010 + 0.022 * moon) * night, z[2] * exposure + (0.020 + 0.045 * moon) * night);
  }
  _horizonFor(s, turb, rayl, exposure) {
    const opt = { altitude: this.preset.edge.altitudeM, turbidity: turb, rayleigh: rayl, steps: 8, lightSteps: 4 };
    const acc = [0, 0, 0];
    for (const da of [0, 90, 180, 270]) {
      const el = 4 * D2R, az = (s.sun.az + da) * D2R;
      const r = skyRadiance([Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)], s.sun.dir, opt);
      for (let k = 0; k < 3; k++) acc[k] += r[k] / 4;
    }
    const night = 1 - smoothstep(-0.16, 0.06, s.sun.dir[1]);
    return new THREE.Vector3(acc[0] * exposure + 0.011 * night, acc[1] * exposure + 0.018 * night, acc[2] * exposure + 0.04 * night);
  }

  _updateLight(st) {
    const u = this.uniforms, p = this.preset, at = p.atmosphere;
    u.uSunLightReal.value.copy(this._sunLightFor(st.real, 1, 1));
    u.uSunLightDome.value.copy(this._sunLightFor(st.dome, at.turbidity, at.rayleigh));
    u.uAmbReal.value.copy(this._ambientFor(st.real, 1, 1, 1));
    u.uAmbDome.value.copy(this._ambientFor(st.dome, at.turbidity, at.rayleigh, at.exposure));

    if (this._grad) {
      const g = this._grad, y = st.dome.sun.dir[1];
      const day = g.day || g.dusk || g.night, dusk = g.dusk || day, night = g.night || dusk;
      const tDusk = 1 - smoothstep(0.05, 0.3, y), tNight = 1 - smoothstep(-0.16, 0.02, y);
      u.uGradZen.value.copy(day[0]).lerp(dusk[0], tDusk).lerp(night[0], tNight);
      u.uGradHor.value.copy(day[1]).lerp(dusk[1], tDusk).lerp(night[1], tNight);
    }

    const fogReal = this._horizonFor(st.real, 1, 1, 1);
    u.uFogReal.value.copy(fogReal);
    let fogDome = this._horizonFor(st.dome, at.turbidity, at.rayleigh, at.exposure);
    if (this._grad) fogDome.lerp(u.uGradHor.value, u.uGradMix.value);
    if (p.fog.color) fogDome = hexToLinear(p.fog.color).multiplyScalar(st.dome.sun.dir[1] > -0.1 ? 1 : 0.6);
    fogDome.multiply(u.uTint.value);
    u.uFogDome.value.copy(fogDome);

    // lighting hand-off for floor geometry
    const litDome = st.lit === st.dome && p.hasProjection;
    const lit = st.lit;
    const sunL = litDome ? u.uSunLightDome.value : u.uSunLightReal.value;
    const amb = litDome ? u.uAmbDome.value : u.uAmbReal.value;
    const fog = litDome ? fogDome : fogReal;
    const sunUp = Math.max(0, lit.sun.dir[1]);
    const night = 1 - smoothstep(-0.16, 0.06, lit.sun.dir[1]);
    const L = this.lighting;
    L.sunDir.copy(v3(lit.sun.dir));
    L.night = night;
    const moonUp = smoothstep(-0.02, 0.1, lit.moon.dir[1]) * (0.25 + 0.75 * lit.moon.illumination);
    const tint = litDome ? hexToLinear(p.sun.tint) : new THREE.Vector3(1, 1, 1);
    const cloudDim = litDome ? 1 - 0.75 * Math.min(1, p.clouds.coverage * p.clouds.density) : 1;
    if (lit.sun.dir[1] > -0.02 || moonUp < 0.01) {
      L.isMoon = false;
      const sd = v3(lit.sun.dir);
      L.keyDir.copy(sd.y < 0.02 ? sd.setY(0.02).normalize() : sd);
      L.keyColor.setRGB(sunL.x * tint.x, sunL.y * tint.y, sunL.z * tint.z);
      L.keyIntensity = 3.2 * smoothstep(-0.02, 0.06, lit.sun.dir[1]) * cloudDim * (litDome ? p.sun.intensity : 1);
    } else {
      L.isMoon = true;
      L.keyDir.copy(v3(lit.moon.dir));
      const mt = litDome ? hexToLinear(p.moon.tint) : new THREE.Vector3(1, 1, 1);
      L.keyColor.setRGB(0.55 * mt.x, 0.65 * mt.y, 0.95 * mt.z);
      L.keyIntensity = 0.35 * moonUp * night * (0.5 + 0.5 * cloudDim) * Math.min(2, litDome ? p.moon.glow : 1);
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
    this.weatherUniforms.uWColor.value.set(
      L.hemiSky.r * 0.8 + L.keyColor.r * L.keyIntensity * 0.2,
      L.hemiSky.g * 0.8 + L.keyColor.g * L.keyIntensity * 0.2,
      L.hemiSky.b * 0.8 + L.keyColor.b * L.keyIntensity * 0.2
    );
  }

  /** Push the current sky light into a floor's lights and fog. */
  applyLighting({ sun, hemi, fog, distance = 300, target } = {}) {
    const L = this.lighting;
    if (sun) {
      const t = target || sun.target.position;
      sun.position.copy(t).addScaledVector(L.keyDir, distance);
      sun.color.copy(L.keyColor);
      sun.intensity = L.keyIntensity;
      sun.target.updateMatrixWorld();
    }
    if (hemi) { hemi.color.copy(L.hemiSky); hemi.groundColor.copy(L.hemiGround); hemi.intensity = L.hemiIntensity; }
    if (fog) { fog.color.copy(L.fogColor); if ('density' in fog) fog.density = L.fogDensity; }
  }

  /** Screen position (NDC) of a tower-equatorial direction, for labels. null if behind. */
  projectEq(eq) {
    const d = v3(mul3(celestialMatrix(this.ms), eq));
    const p = d.multiplyScalar(1000).add(this.camera.position).project(this.camera);
    return p.z < 1 ? p : null;
  }

  /** Short human-readable summary of the moment (for HUDs). */
  describe() {
    const s = this.state;
    if (!s) return {};
    const hhmm = (t) => `${String(t.hh).padStart(2, '0')}:${String(t.mm).padStart(2, '0')}`;
    return {
      floor: this.preset.floor, act: this.preset.act,
      iso: s.real.time.iso, realTime: hhmm(s.real.time), domeTime: hhmm(s.dome.time),
      locked: this.preset.time.lock != null, aincradDay: s.real.time.aincradDay,
      sunAz: s.lit.sun.az, sunEl: s.lit.sun.el,
      moonPhase: s.real.moon.phase, moonIllum: s.real.moon.illumination,
      meteors: s.meteors.map((m) => `${m.zh} ${Math.round(m.rate)}/h`), meteorsNow: this.activeMeteors.length
    };
  }

  dispose() {
    this.lutDome.dispose(); this.lutReal.dispose(); this.lutMaterial.dispose();
    this.scene.remove(this.group);
    this.group.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
  }
}
