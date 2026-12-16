// F-10c：天空（共用天空接線 F-3s、雲噪聲、雲海與體積光材質）。從 index.html 原樣搬來。
import * as THREE from "three";
import { AincradClock, jstToMs } from "../../shared/sky/sky-core.js";
import { AincradSky, loadStarData, loadPreset } from "../../shared/sky/sky-render.js";
import { TD_FREEZE, TD_FREEZE_T, camera, ctx, moodUniforms, postGeo, renderer, scene, state } from "./core/ctx.js?v=f10f";
import { TD_F81_VIS_GLSL, TD_LIGHT, applyWeatherMood, cloudBounceLight, hemiLight, setDayNight, sunLight, weatherTint } from "./lighting.js?v=f10f";
import { CLOUD_PRESETS, cloudUniforms, compositeMat, sceneRT } from "./core/post.js?v=f10f";

// ───────────────────────── F-3s：接入共用天空（docs/shared/sky/，不改共用檔案）─────────────────────────
// 方向、太陽、月亮、星星、天空盒全部由 AincradSky／AincradClock 提供；第 80 層自己負責第 81 層底盤、腳下雲海、曝光、霧濃度，
// 並用 f80SkyApply() 把共用光照換算成本層已校準的亮度（參考時刻 D28／NIGHT 的數值和接入前完全一樣）。
const F80_SKY_Q = { off: "low", low: "low", medium: "medium", high: "high" };
const F80_SKY_T = {
  D28: jstToMs(2026, 6, 21, 7, 17), D18: jstToMs(2026, 6, 21, 6, 26), D14: jstToMs(2026, 6, 21, 6, 6), D10: jstToMs(2026, 6, 21, 5, 45),
  DUSK: jstToMs(2026, 6, 21, 18, 40), NIGHT: jstToMs(2026, 11, 25, 19, 30), STAR: jstToMs(2026, 11, 6, 21, 0),
};
await loadStarData(); // 先載星表，否則會退回程序星表
const f80SkyPreset = await loadPreset("../../shared/sky/presets/floor-080.json");
const f80Clock = new AincradClock(); // 預設＝現實時間（JST）
const f80Sky = new AincradSky({ renderer, scene, camera, preset: f80SkyPreset, quality: "medium" });
state.f80SkyLocked = false;
// 星座：先登記、預設隱藏（連線／名稱屬於 F-3b）
try {
  const f80Con = await (await fetch("../../shared/sky/constellations/floor-080.sample.json")).json();
  f80Sky.setConstellations(f80Con.constellations, { key: "f080" });
} catch (err) { console.warn("[f80Sky] constellations:", err); }
let sunElevationDeg = 28; // 唯讀顯示用（由天空更新）

// 校準：參考時刻 D28（day）／NIGHT（night）的共用光照值（sky-core 0.2.0，用 _updateLight 的公式在 Node 算出）
const F80_SKY_REF = {
  day: { K: [3.2 * 0.9489, 3.2 * 0.8745, 3.2 * 0.8308], H: [0.0921, 0.1706, 0.3722], F: [0.2522, 0.4589, 0.7960] },
  night: { K: [0.3474 * 0.55, 0.3474 * 0.65, 0.3474 * 0.95], H: [0.0837, 0.1304, 0.2437], F: [0.0110, 0.0180, 0.0400] },
};
// 第 80 層現行線性值（接入前 setDayNight／雲海 shader／composite 的數字）
const _c = (hex) => { const k = new THREE.Color(hex); return [k.r, k.g, k.b]; };
const F80_SKY_BASE = {
  day: {
    sunCol: [1.0, 0.96, 0.90], sunInt: 2.2, hemiCol: _c(0xb9c1c9), hemiInt: 0.34, cloudSun: [1.0, 0.94, 0.84], cloudAmb: [0.42, 0.54, 0.72],
    bounceCol: _c(0xb4c0cc), bounceInt: 0.22, haze: [0.36 * 0.72, 0.41 * 0.72, 0.48 * 0.72], hazeSun: [1.0 * 0.60, 0.86 * 0.60, 0.66 * 0.60],
  },
  night: {
    sunCol: _c(0xb8c4d8), sunInt: 1.05, hemiCol: _c(0x46546a), hemiInt: 0.72, cloudSun: [0.22 * 3.2, 0.28 * 3.2, 0.42 * 3.2], cloudAmb: [0.16, 0.20, 0.27],
    bounceCol: _c(0x8090a8), bounceInt: 0.52, haze: [0.020, 0.026, 0.040], hazeSun: [0.020, 0.026, 0.040],
  },
};
const _f80R = (cur, ref) => cur.map((v, i) => Math.min(3, Math.max(0, v / Math.max(ref[i], 1e-6))));
function f80SkyRatios() {
  const L = f80Sky.lighting, mode = state.isDayMode ? "day" : "night", ref = F80_SKY_REF[mode];
  const K = [L.keyColor.r * L.keyIntensity, L.keyColor.g * L.keyIntensity, L.keyColor.b * L.keyIntensity];
  return {
    mode, K, H: [L.hemiSky.r, L.hemiSky.g, L.hemiSky.b], F: [L.fogColor.r, L.fogColor.g, L.fogColor.b],
    RK: _f80R(K, ref.K), RH: _f80R([L.hemiSky.r, L.hemiSky.g, L.hemiSky.b], ref.H), RF: _f80R([L.fogColor.r, L.fogColor.g, L.fogColor.b], ref.F),
  };
}
function f80SkyApply() {
  const L = f80Sky.lighting;
  f80Sky.applyLighting({ sun: sunLight, distance: 1800, target: sunLight.target.position });
  const q = f80SkyRatios(), B = F80_SKY_BASE[q.mode];
  const mul = (base, R) => base.map((v, i) => v * R[i]);
  sunLight.color.setRGB(...mul(B.sunCol, q.RK)); sunLight.intensity = B.sunInt;
  hemiLight.color.setRGB(...mul(B.hemiCol, q.RH)); hemiLight.intensity = B.hemiInt;
  const yR = (0.2126 * q.K[0] + 0.7152 * q.K[1] + 0.0722 * q.K[2]) / Math.max(0.2126 * F80_SKY_REF[q.mode].K[0] + 0.7152 * F80_SKY_REF[q.mode].K[1] + 0.0722 * F80_SKY_REF[q.mode].K[2], 1e-6);
  cloudBounceLight.color.setRGB(...B.bounceCol); cloudBounceLight.intensity = B.bounceInt * Math.min(3, Math.max(0, yR));
  cloudUniforms.uCloudSunCol.value.set(...mul(B.cloudSun, q.RK));
  cloudUniforms.uCloudAmbCol.value.set(...mul(B.cloudAmb, q.RH));
  compositeMat.uniforms.uHazeCol.value.set(...mul(B.haze, q.RF));
  compositeMat.uniforms.uHazeSunCol.value.set(...mul(B.hazeSun, q.mode === "day" ? q.RK : q.RF));
  cloudUniforms.uSunDir.value.copy(L.keyDir);
  sunElevationDeg = (Math.asin(Math.min(1, Math.max(-1, L.sunDir.y))) * 180) / Math.PI;
  state.duskT = Math.max(0, Math.min(1, (26 - sunElevationDeg) / 21));
  // F-2a：天氣的色溫偏移（晴天 tint 是 null，上面寫好的顏色原封不動）
  const tint = weatherTint(f80SunKelvin());
  if (tint) {
    const k = new THREE.Vector3(...tint);
    sunLight.color.setRGB(sunLight.color.r * k.x, sunLight.color.g * k.y, sunLight.color.b * k.z);
    cloudUniforms.uCloudSunCol.value.multiply(k);
    compositeMat.uniforms.uHazeSunCol.value.multiply(k);
  }
  compositeMat.uniforms.uGodRayStrength.value = 0.24 + 0.42 * state.duskT;
}
// ───────── F-2a：天氣狀態（晴天＝倍率全 1、色溫偏移 0，畫面和沒有天氣時完全一樣）─────────
// shear＝environment.yaml weather_cycle 的 shear_gale_front；windMps 取 speed_m_s_range 上限（聲音、HUD 之後才讀；晴天 null＝沿用各區風速）
const F80_WEATHER = {
  clear: { state: "clear", fogMul: 1, skyMul: 1, satMul: 1, kelvinShift: 0, windMps: null },
  shear: { state: "shear", fogMul: 1.8, skyMul: 0.75, satMul: 0.70 / 0.78, kelvinShift: 800, windMps: 26 },
};
ctx.weather = { ...F80_WEATHER.clear };
// 目前時刻的名目色溫：白天 6800 K → 黃昏 3100 K（environment.yaml lighting），月光用 6800 K
function f80SunKelvin() { return state.isDayMode ? 6800 + (3100 - 6800) * state.duskT : 6800; }
function f80SetWeather(name) {
  if (!Object.hasOwn(F80_WEATHER, name)) return false;
  Object.assign(ctx.weather, F80_WEATHER[name]);
  compositeMat.uniforms.uSkyMul.value = ctx.weather.skyMul;
  applyWeatherMood();
  f80SkyApply();
  return true;
}
// __td.look()：F-2.0 表的參數目前值
function f80Look() {
  const u = compositeMat.uniforms;
  return {
    isDay: state.isDayMode,
    weather: { ...ctx.weather },
    toneMappingExposure: renderer.toneMappingExposure,
    hazeSigma: u.uHazeSigma.value,
    environmentIntensity: scene.environmentIntensity,
    sat: moodUniforms.uSat.value,
    godRayStrength: u.uGodRayStrength.value,
    skyMul: u.uSkyMul.value,
    sunKelvin: f80SunKelvin() + ctx.weather.kelvinShift,
    sunColor: sunLight.color.toArray(),
    duskT: state.duskT,
  };
}
function f80SkyLock(key) {
  if (!F80_SKY_T[key]) return false;
  f80Clock.setMs(F80_SKY_T[key]); f80Clock.setSpeed(0);
  f80Sky.meteorRateScale = 0; state.f80SkyLocked = true;
  setDayNight(!(key === "NIGHT" || key === "STAR"), true);
  f80Sky._lightTimer = 0;
  if (TD_FREEZE) f80Sky.elapsed = TD_FREEZE_T; // F-10a：共用天空的 elapsed（星閃、極光、抖動相位）每次載入頁面都不同，freeze 時固定
  if (TD_FREEZE) { f80Sky.deckOffset.set(75, 0); f80Sky.cloudOffset.set(78.89862008886624, 6.902734825614532); } // F-10a：共用天空的雲海漂移在開機鎖定前累加的幀數不固定，freeze 時釘在 F10_base 拍攝時的值（3 幀）
  f80Sky.update(F80_SKY_T[key], 0);
  f80SkyApply();
  return true;
}

// ───────────────────────── T-34：程序化 3D Worley-Perlin FBM 體積雲紋理（WebGL2） ─────────────────────────
function buildCloud3DNoiseTexture(size = 64) {
  const data = new Uint8Array(size * size * size * 4);
  const hash3 = (ix, iy, iz, period) => {
    const x = ((ix % period) + period) % period;
    const y = ((iy % period) + period) % period;
    const z = ((iz % period) + period) % period;
    let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
    h = (h ^ (h >> 13)) * 1274126177;
    return ((h ^ (h >> 16)) >>> 0) / 4294967296;
  };
  const vnoise3 = (px, py, pz, period) => {
    const fx = px * period, fy = py * period, fz = pz * period;
    const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
    const tx = fx - ix, ty = fy - iy, tz = fz - iz;
    const ux = tx * tx * (3 - 2 * tx), uy = ty * ty * (3 - 2 * ty), uz = tz * tz * (3 - 2 * tz);
    const c000 = hash3(ix, iy, iz, period), c100 = hash3(ix + 1, iy, iz, period);
    const c010 = hash3(ix, iy + 1, iz, period), c110 = hash3(ix + 1, iy + 1, iz, period);
    const c001 = hash3(ix, iy, iz + 1, period), c101 = hash3(ix + 1, iy, iz + 1, period);
    const c011 = hash3(ix, iy + 1, iz + 1, period), c111 = hash3(ix + 1, iy + 1, iz + 1, period);
    const x00 = c000 + (c100 - c000) * ux, x10 = c010 + (c110 - c010) * ux;
    const x01 = c001 + (c101 - c001) * ux, x11 = c011 + (c111 - c011) * ux;
    const y0 = x00 + (x10 - x00) * uy, y1 = x01 + (x11 - x01) * uy;
    return y0 + (y1 - y0) * uz;
  };
  const worley3 = (px, py, pz, cells) => {
    const fx = px * cells, fy = py * cells, fz = pz * cells;
    const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
    let minD2 = 9.0;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const cx = ix + dx, cy = iy + dy, cz = iz + dz;
          const jx = cx + hash3(cx, cy, cz, cells);
          const jy = cy + hash3(cx + 17, cy + 31, cz + 47, cells);
          const jz = cz + hash3(cx + 59, cy + 71, cz + 83, cells);
          const ddx = fx - jx, ddy = fy - jy, ddz = fz - jz;
          const d2 = ddx * ddx + ddy * ddy + ddz * ddz;
          if (d2 < minD2) minD2 = d2;
        }
      }
    }
    return 1.0 - Math.min(1.0, Math.sqrt(minD2));
  };
  let ptr = 0;
  for (let z = 0; z < size; z++) {
    const pz = z / size;
    for (let y = 0; y < size; y++) {
      const py = y / size;
      for (let x = 0; x < size; x++) {
        const px = x / size;
        const pFbm = 0.625 * vnoise3(px, py, pz, 4) + 0.25 * vnoise3(px, py, pz, 8) + 0.125 * vnoise3(px, py, pz, 16);
        const w1 = worley3(px, py, pz, 4);
        const w2 = worley3(px, py, pz, 8);
        const w3 = worley3(px, py, pz, 16);
        const base = Math.max(0, Math.min(1, pFbm * 0.65 + w1 * 0.35));
        data[ptr++] = Math.round(base * 255);
        data[ptr++] = Math.round(w2 * 255);
        data[ptr++] = Math.round(w3 * 255);
        data[ptr++] = 255;
      }
    }
  }
  const tex = new THREE.Data3DTexture(data, size, size, size);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}

const cloudNoise3D = buildCloud3DNoiseTexture(64);

const cloudRayMat = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  depthTest: false,
  depthWrite: false,
  uniforms: {
    uNoise3D: { value: cloudNoise3D },
    uDepthTex: { value: sceneRT.depthTexture },
    uPrevCloudTex: { value: state.cloudPrevRT.texture },
    uInvProj: { value: new THREE.Matrix4() },
    uCamWorld: { value: new THREE.Matrix4() },
    uCamPos: { value: new THREE.Vector3() },
    uSunDir: cloudUniforms.uSunDir,
    uCloudSunCol: cloudUniforms.uCloudSunCol,
    uCloudAmbCol: cloudUniforms.uCloudAmbCol,
    uCloudOffset: cloudUniforms.uCloudOffset,
    uIsDay: cloudUniforms.uIsDay,
    uFar: { value: camera.far },
    uFrame: { value: 0.0 },
    uSteps: { value: CLOUD_PRESETS.medium.steps },
    uLightSteps: { value: CLOUD_PRESETS.medium.lightSteps },
    uTemporalBlend: { value: 0.45 },
    uShadowMap: { value: null },
    uShadowMatrix: { value: new THREE.Matrix4() },
    uHasShadow: { value: 0.0 },
    uShaftSteps: { value: CLOUD_PRESETS.medium.shaftSteps },
    uShaftMax: { value: 200.0 },
    uShaftStrength: { value: 0.035 },
    uTdF81On: TD_LIGHT.uTdF81On,
    uHazeH: { value: 180.0 },
    uHazeY0: { value: 0.0 },
  },
  vertexShader: `
    out vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    precision highp float;
    precision highp sampler3D;
    in vec2 vUv;
    out vec4 fragColor;

    uniform sampler3D uNoise3D;
    uniform sampler2D uDepthTex;
    uniform sampler2D uPrevCloudTex;
    uniform mat4 uInvProj;
    uniform mat4 uCamWorld;
    uniform vec3 uCamPos;
    uniform vec3 uSunDir;
    uniform vec3 uCloudSunCol;
    uniform vec3 uCloudAmbCol;
    uniform vec2 uCloudOffset;
    uniform float uIsDay;
    uniform float uFar;
    uniform float uFrame;
    uniform int uSteps;
    uniform int uLightSteps;
    uniform float uTemporalBlend;
    uniform sampler2D uShadowMap;
    uniform mat4 uShadowMatrix;
    uniform float uHasShadow;
    uniform int uShaftSteps;
    uniform float uShaftMax, uShaftStrength, uTdF81On, uHazeH, uHazeY0;

    ${TD_F81_VIS_GLSL("tdShaftF81Vis")}

    float evalShaftShadow(vec3 wp) {
      if (uHasShadow < 0.5) return 1.0;
      vec4 sc = uShadowMatrix * vec4(wp, 1.0);
      vec3 p = sc.xyz / sc.w;
      if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
      const vec4 UnpackFactors4 = vec4(1.0 / (256.0 * 256.0 * 256.0), 1.0 / (256.0 * 256.0), 1.0 / 256.0, 1.0);
      float dMap = dot(texture(uShadowMap, p.xy), UnpackFactors4);
      return (p.z - 0.0025 <= dMap) ? 1.0 : 0.0;
    }

    float ign(vec2 p) {
      return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
    }

    float hgPhase(float cosTheta, float g) {
      float g2 = g * g;
      return (1.0 - g2) / (4.0 * 3.14159265 * pow(max(0.001, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
    }

    float sampleCloudDensity(vec3 p) {
      float hNorm = clamp((p.y + 400.0) / 250.0, 0.0, 1.0);
      float heightMask = smoothstep(0.0, 0.22, hNorm) * (1.0 - smoothstep(0.58, 1.0, hNorm));
      if (heightMask <= 0.001) return 0.0;
      vec3 uvw = vec3(p.x * 0.00055 + uCloudOffset.x, hNorm * 0.85, p.z * 0.00055 + uCloudOffset.y);
      vec4 n = texture(uNoise3D, uvw);
      float detail = texture(uNoise3D, uvw * 2.4 + vec3(0.17, 0.0, 0.31)).g;
      float d = n.r * 0.72 + n.g * 0.28 - (1.0 - detail) * 0.22;
      float radialFade = 1.0 - smoothstep(4500.0, 12500.0, length(p.xz));
      return clamp((d - 0.34) * 2.1, 0.0, 1.0) * heightMask * radialFade;
    }

    float marchLight(vec3 p) {
      float optical = 0.0;
      float stepL = 42.0;
      for (int i = 0; i < 5; i++) {
        if (i >= uLightSteps) break;
        vec3 lp = p + uSunDir * (float(i) + 0.5) * stepL;
        if (lp.y > -145.0) break;
        optical += sampleCloudDensity(lp) * stepL;
      }
      return exp(-optical * 0.018);
    }

    void main() {
      vec4 clip = vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
      vec4 viewPos = uInvProj * clip;
      vec3 rayView = normalize(viewPos.xyz / viewPos.w);
      vec3 rayDir = normalize((uCamWorld * vec4(rayView, 0.0)).xyz);

      float rawD = texture(uDepthTex, vUv).r;
      float sceneMaxT = 22000.0;
      if (rawD < 0.99995) {
        float viewZ = pow(uFar + 1.0, rawD) - 1.0;
        sceneMaxT = viewZ / max(0.001, -rayView.z);
      }

      float jitter = ign(gl_FragCoord.xy + fract(uFrame * 0.6180339) * 64.0);
      float cosTheta = dot(rayDir, uSunDir);

      vec3 accum = vec3(0.0);
      float trans = 1.0;
      if (abs(rayDir.y) >= 0.0005) {
        float tTop = (-150.0 - uCamPos.y) / rayDir.y;
        float tBot = (-400.0 - uCamPos.y) / rayDir.y;
        float tMin = max(0.0, min(tTop, tBot));
        float tMax = min(sceneMaxT, min(14000.0, max(tTop, tBot)));
        if (tMax > tMin) {
          float stepLen = (tMax - tMin) / float(uSteps);
          float t = tMin + jitter * stepLen;
          float phase = mix(hgPhase(cosTheta, 0.65), hgPhase(cosTheta, -0.25), 0.35);
          vec3 sunCol = uCloudSunCol;
          vec3 ambCol = uCloudAmbCol;

          for (int i = 0; i < 64; i++) {
            if (i >= uSteps || trans < 0.02) break;
            vec3 p = uCamPos + rayDir * t;
            float dens = sampleCloudDensity(p);
            if (dens > 0.003) {
              float lightT = marchLight(p);
              float powder = 1.0 - exp(-dens * 2.2);
              vec3 sampleCol = ambCol + sunCol * lightT * (0.45 + 1.35 * phase) * (0.55 + 0.45 * powder);
              float alpha = 1.0 - exp(-dens * stepLen * 0.022);
              accum += trans * sampleCol * alpha;
              trans *= (1.0 - alpha);
            }
            t += stepLen;
          }
        }
      }

      vec4 cur = vec4(accum, 1.0 - trans);
      vec4 prev = texture(uPrevCloudTex, vUv);
      fragColor = mix(cur, prev, uTemporalBlend);
    }
  `,
});

const cloudQuadScene = new THREE.Scene();
cloudQuadScene.add(new THREE.Mesh(postGeo, cloudRayMat));

// TD-4b3：獨立體積光束 pass（24 步／120 m、逐幀黃金比例 IGN、重投影累積＋3×3 夾住）
const shaftMat = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  depthTest: false,
  depthWrite: false,
  uniforms: {
    uDepthTex: { value: sceneRT.depthTexture },
    uPrevShaftTex: { value: state.shaftPrevRT.texture },
    uInvProj: { value: new THREE.Matrix4() },
    uCamWorld: { value: new THREE.Matrix4() },
    uPrevViewProj: { value: new THREE.Matrix4() },
    uCamPos: { value: new THREE.Vector3() },
    uSunDir: cloudUniforms.uSunDir,
    uIsDay: cloudUniforms.uIsDay,
    uFar: { value: camera.far },
    uFrame: { value: 0.0 },
    uShadowMap: { value: null },
    uShadowMatrix: { value: new THREE.Matrix4() },
    uHasShadow: { value: 0.0 },
    uShaftSteps: { value: CLOUD_PRESETS.medium.shaftSteps },
    uShaftMax: { value: CLOUD_PRESETS.medium.shaftMax },
    uShaftStrength: { value: 0.035 },
    uShaftBlend: { value: 0.90 },
    uShaftTexel: { value: new THREE.Vector2(1 / 320, 1 / 180) },
    uTdF81On: TD_LIGHT.uTdF81On,
    uHazeH: { value: 180.0 },
    uHazeY0: { value: 0.0 },
  },
  vertexShader: `
    out vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    precision highp float;
    in vec2 vUv;
    out vec4 fragColor;

    uniform sampler2D uDepthTex;
    uniform sampler2D uPrevShaftTex;
    uniform sampler2D uShadowMap;
    uniform mat4 uInvProj, uCamWorld, uPrevViewProj, uShadowMatrix;
    uniform vec3 uCamPos, uSunDir;
    uniform vec2 uShaftTexel;
    uniform float uIsDay, uFar, uFrame, uHasShadow, uShaftMax, uShaftStrength, uShaftBlend, uTdF81On, uHazeH, uHazeY0;
    uniform int uShaftSteps;

    ${TD_F81_VIS_GLSL("tdShaftF81Vis")}
    float evalShaftShadow(vec3 wp) {
      if (uHasShadow < 0.5) return 1.0;
      vec4 sc = uShadowMatrix * vec4(wp, 1.0);
      vec3 p = sc.xyz / sc.w;
      if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
      const vec4 UnpackFactors4 = vec4(1.0 / (256.0 * 256.0 * 256.0), 1.0 / (256.0 * 256.0), 1.0 / 256.0, 1.0);
      float dMap = dot(texture(uShadowMap, p.xy), UnpackFactors4);
      return (p.z - 0.0025 <= dMap) ? 1.0 : 0.0;
    }
    float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
    float hgPhase(float cosTheta, float g) {
      float g2 = g * g;
      return (1.0 - g2) / (4.0 * 3.14159265 * pow(max(0.001, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
    }

    void main() {
      if (uIsDay < 0.5 || uShaftSteps <= 0) {
        fragColor = vec4(0.0);
        return;
      }
      vec4 clip = vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
      vec4 viewPos = uInvProj * clip;
      vec3 rayView = normalize(viewPos.xyz / viewPos.w);
      vec3 rayDir = normalize((uCamWorld * vec4(rayView, 0.0)).xyz);

      float rawD = texture(uDepthTex, vUv).r;
      float sceneMaxT = 22000.0;
      if (rawD < 0.99995) {
        float viewZ = pow(uFar + 1.0, rawD) - 1.0;
        sceneMaxT = viewZ / max(0.001, -rayView.z);
      }

      float sEnd = min(sceneMaxT, uShaftMax);
      float sStep = sEnd / float(uShaftSteps);
      float sj = fract(ign(gl_FragCoord.xy) + float(uFrame) * 0.61803398875);
      float st = sj * sStep;
      float shaft = 0.0;
      for (int i = 0; i < 32; i++) {
        if (i >= uShaftSteps) break;
        vec3 wp = uCamPos + rayDir * st;
        float vis = evalShaftShadow(wp) * tdShaftF81Vis(wp, uSunDir);
        float hDens = exp(-max(0.0, wp.y - uHazeY0) / uHazeH);
        float fade = smoothstep(uShaftMax, uShaftMax - 20.0, st);
        shaft += vis * hDens * fade;
        st += sStep;
      }
      float cosTheta = dot(rayDir, uSunDir);
      float curShaft = (shaft / float(uShaftSteps)) * hgPhase(cosTheta, 0.55) * uShaftStrength * 8.0;

      // 重投影＋3×3 鄰域 min/max 夾住
      float blendW = uShaftBlend;
      if (blendW > 0.001) {
        vec3 wpReproj = uCamPos + rayDir * min(sceneMaxT, uShaftMax);
        vec4 prevClip = uPrevViewProj * vec4(wpReproj, 1.0);
        vec2 prevUv = (prevClip.xy / prevClip.w) * 0.5 + 0.5;
        if (prevClip.w > 0.0 && prevUv.x >= 0.0 && prevUv.x <= 1.0 && prevUv.y >= 0.0 && prevUv.y <= 1.0) {
          // 🟡 BF-1：移除對 uPrevShaftTex 自己做 3×3 clamp 的無效取樣，改對 curShaft 設容差夾限防殘影拖尾
          float prevS = texture(uPrevShaftTex, prevUv).r;
          prevS = clamp(prevS, curShaft * 0.5 - 0.02, curShaft * 1.5 + 0.02);
          curShaft = mix(curShaft, prevS, blendW);
        }
      }
      fragColor = vec4(curShaft, 0.0, 0.0, 1.0);
    }
  `,
});
const shaftQuadScene = new THREE.Scene();
shaftQuadScene.add(new THREE.Mesh(postGeo, shaftMat));

export { F80_SKY_Q, F80_SKY_REF, F80_SKY_T, cloudQuadScene, cloudRayMat, f80Clock, f80Look, f80SetWeather, f80Sky, f80SkyApply, f80SkyLock, f80SkyRatios, shaftMat, shaftQuadScene, sunElevationDeg };
