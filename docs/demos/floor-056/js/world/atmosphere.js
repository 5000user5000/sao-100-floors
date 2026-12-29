/**
 * 第 56 層 帕尼村與巨樹古道 — 大氣散射（Atmosphere, 2026-12-28）
 * 職責：在既有天空（共用 sky-bridge / 本地 sky-system）之上疊一層大氣殼，
 *       補上 Three Geospatial（@takram/three-atmosphere + three-clouds, MIT, Beta）
 *       的方法精華，而不引入該函式庫本身：
 *         1. Rayleigh + Mie（Henyey–Greenstein）相位函數的大氣散射，
 *            依太陽方向算前向散射光暈與天頂藍移（解析近似，非 LUT 預計算）。
 *         2. 地平線霧色融合：殼層近地平線混入 scene.fog 顏色，天空與
 *            被霧吞掉的遠景地形同色銜接（空氣透視）。
 *         3. 體積感雲層：程序噪聲 fbm + domain warp 的天花板投影雲，
 *            雙層視差、自陰影取樣（往太陽方位偏移取密度）、銀邊受光。
 * 為何不直接引 Three Geospatial：該庫為 Beta、需後製鏈深度整合與
 *       地圖 tiles 生態（three-geospatial），與本層 EffectComposer 舊鏈及
 *       手機預算衝突；以單一 draw call 的殼層實作視覺收益，
 *       封裝在此模組後面，之後要換真庫只換本檔（見 skill references/20）。
 * 太陽方向單一來源：每幀讀共用天空 lighting.keyDir（無則 skyU.uSunDir，
 *       再無則 DirectionalLight 位置），霧色讀 scene.fog，夜晚程度讀 nightT，
 *       與方向光/霧/天空永遠同源，不另算一套太陽軌跡。
 * 降級：?atmo=0 完全不建殼層（回舊天空）；行動裝置/SOFTWARE 自動 low
 *       （fbm 3 octaves、關第二雲層）；?atmo=low|high 可強制（測試用）。
 * 依賴（kernel 共享）：THREE, scene, sun, skyU, nightT, SOFTWARE, LOWPOWER
 * 匯出（kernel 共享）：__atmo（驗收掛鉤）, atmoUniforms
 */
import { SKY_PRESET } from "../sky-preset.js";

let kernel;
let mesh = null;
let raf = 0;

const clamp01 = v => Math.min(1, Math.max(0, v));

/** 解析 ?atmo= 參數：0=關閉、low/high=強制品質、其他/缺省=自動。 */
export function parseAtmoParam(search = "") {
  const q = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const v = q.get("atmo");
  if (v === "0" || v === "off") return { enabled: false, quality: "off" };
  if (v === "low" || v === "high") return { enabled: true, quality: v };
  return { enabled: true, quality: "auto" };
}

/** 行動裝置/SOFTWARE 判定（與 sky-system/sky-bridge 的 low 判定一致）。 */
export function isLowPower(k, nav, win) {
  if (k && (k.SOFTWARE || k.LOWPOWER)) return true;
  const ua = (nav && nav.userAgent) || "";
  if (/Android|iPhone|iPad/i.test(ua)) return true;
  // 小螢幕 + 粗指標（觸控）視為手機；桌機窄視窗不降級
  return !!(win && win.innerWidth < 820 && win.matchMedia && win.matchMedia("(pointer: coarse)").matches);
}

function fragmentShader(octaves) {
  return /* glsl */`
    varying vec3 vDir;
    uniform vec3 uSunDir, uSunCol, uFogCol, uCloudTint;
    uniform float uTime, uNight, uDusk, uCover, uRayleigh, uMie, uStrength, uDetail;
    float hash21(vec2 p){ p=fract(p*vec2(234.34,435.345)); p+=dot(p,p+34.23); return fract(p.x*p.y); }
    float noise2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 p){ float v=0.,a=.55; for(int i=0;i<${octaves};i++){ v+=a*noise2(p); p=p*2.13+vec2(17.3,9.1); a*=.5; } return v; }

    // 雲密度：天花板投影 + domain warp 讓雲團邊緣捲曲（體積感來源）
    float cloudDensity(vec2 cp){
      vec2 warp = vec2(fbm(cp*1.4+3.1), fbm(cp*1.4+7.7)) - .5;
      float d = fbm(cp + warp*1.15);
      d = d*.78 + fbm(cp*3.4 - warp)*.34;
      return d;
    }

    void main(){
      vec3 d = normalize(vDir);
      float h = d.y;
      float mu = dot(d, uSunDir);                       // 視線與太陽夾角 cos
      float day = 1. - uNight;

      // ── 1. 大氣散射（Rayleigh + Mie 解析近似） ──
      // Rayleigh 相位 (3/16pi)(1+mu^2)：短波藍光散射，天頂偏藍
      float rayPhase = .0597 * (1. + mu*mu);
      // Mie 相位 Henyey-Greenstein g=.76：強前向散射，太陽周圍暖光暈
      float g = .76;
      float miePhase = (1.-g*g) / (12.566 * pow(1.+g*g-2.*g*mu, 1.5));
      // 空氣團：近地平線光程長，散射與消光都變強（黃昏帶）
      float airMass = 1. / (max(h, 0.) + .14);
      float horizonAmt = exp(-max(h,0.)*3.2);
      vec3 betaR = vec3(.18,.34,.72);                   // lambda^-4 的藍移權重
      vec3 inscatter = uSunCol * (betaR * rayPhase * uRayleigh
                                  + vec3(1.,.82,.62) * miePhase * uMie)
                     * (0.30 + 0.70*horizonAmt) * day;
      // 太陽低時整體轉暖（uDusk 由 JS 依太陽仰角算，與 palette 同步）
      inscatter = mix(inscatter, inscatter*vec3(1.25,.72,.48), uDusk*.75);
      float scatterAlpha = clamp((rayPhase*uRayleigh*.55 + miePhase*uMie*.9)
                                 * (0.35+0.65*horizonAmt) * day, 0., .82);
      vec3 col = inscatter / max(scatterAlpha, .001) * .62;  // 還原為混合色
      float alpha = scatterAlpha * uStrength;

      // ── 2. 體積感雲層（雙層視差 + 自陰影 + 銀邊） ──
      if(h > -.02 && uCover > .01){
        vec2 drift = vec2(uTime*.0052, uTime*.0018);
        vec2 cp = d.xz/(h+.20);
        float dens = cloudDensity(cp*1.18 + drift);
        if(uDetail > .5){                               // 遠層：較高、較慢、較淡（視差）
          float far = cloudDensity(cp*.52 - drift*.45 + 11.3);
          dens = dens*.82 + far*.30;
        }
        float cover = smoothstep(1.06-uCover*.88, 1.34-uCover*.88, dens)
                    * smoothstep(-.02,.14,h);
        if(cover > .003){
          // 自陰影：往太陽方位偏移取密度，雲腹被自己擋光而變暗
          vec2 sunOff = uSunDir.xz * .22;
          float shadowDens = cloudDensity(cp*1.18 + drift + sunOff);
          float shadow = exp(-max(shadowDens-.42,0.)*2.6);
          float belly = smoothstep(.55,1.05,dens);     // 厚處雲腹鉛灰
          vec3 cloudCol = uCloudTint * mix(1.08,.46,belly) * mix(1.,.14,uNight);
          cloudCol *= mix(.55,1.,shadow);               // 自陰影壓暗
          // 銀邊：雲緣（cover 中段）朝太陽方向受光
          float edge = cover*(1.-cover)*4.;
          cloudCol += uSunCol * pow(max(mu,0.),6.) * edge * .55 * day;
          cloudCol += uSunCol * pow(max(mu,0.),3.) * .18 * day * shadow;
          cloudCol = mix(cloudCol, uFogCol, smoothstep(.18,.02,h)*.7);
          float cloudAlpha = cover * .94;
          col = mix(col, cloudCol, cloudAlpha);
          alpha = max(alpha, cloudAlpha);
        }
      }

      // ── 3. 地平線霧色融合：天空底緣與場景霧同色，遠景不切邊 ──
      float fogBand = smoothstep(.13,-.03,h);
      col = mix(col, uFogCol, fogBand*.88);
      alpha = max(alpha, fogBand*.88*uStrength);

      gl_FragColor = vec4(col, alpha);
    }`;
}

/** 每幀同步 uniforms：太陽/霧/夜晚全部讀既有系統（單一來源）。 */
function syncUniforms(u) {
  const shared = kernel.SkyShared && kernel.SkyShared.sky && kernel.SkyShared.sky.lighting;
  if (shared && shared.keyDir) u.uSunDir.value.copy(shared.keyDir).normalize();
  else if (kernel.skyU && kernel.skyU.uSunDir) u.uSunDir.value.copy(kernel.skyU.uSunDir.value).normalize();
  else if (kernel.sun) u.uSunDir.value.copy(kernel.sun.position).sub(kernel.sun.target.position).normalize();
  if (kernel.sun) u.uSunCol.value.copy(kernel.sun.color);
  if (kernel.scene && kernel.scene.fog) u.uFogCol.value.copy(kernel.scene.fog.color);
  const night = kernel.nightT != null ? kernel.nightT
    : (kernel.skyU && kernel.skyU.uNight ? kernel.skyU.uNight.value : 0);
  u.uNight.value = clamp01(night);
  const elev = u.uSunDir.value.y;
  u.uDusk.value = Math.exp(-Math.pow((elev - 0.02) / 0.16, 2)) * (1 - u.uNight.value);
  u.uTime.value = performance.now() / 1000;
}

export function register(context) {
  kernel = context;
}

export async function init(context) {
  kernel = context;
  const search = typeof location !== "undefined" ? location.search : "";
  const param = parseAtmoParam(search);
  const preset = (SKY_PRESET && SKY_PRESET.atmosphere) || {};
  if (!param.enabled || preset.enabled === false) {
    kernel.__atmo = { enabled: false, quality: "off", drawCalls: 0 };
    return; // ?atmo=0：不建殼層，完全回舊天空
  }
  const low = param.quality === "low" ||
    (param.quality === "auto" && isLowPower(kernel, navigator, window));
  const octaves = low ? 3 : 5;
  const THREE = kernel.THREE;
  const uniforms = {
    uSunDir: { value: new THREE.Vector3(-0.72, 0.3, 0.28).normalize() },
    uSunCol: { value: new THREE.Color(0xffd9a8) },
    uFogCol: { value: new THREE.Color(0xb8a894) },
    uCloudTint: { value: new THREE.Color(preset.cloudTint != null ? preset.cloudTint : 0xf2e4da) },
    uTime: { value: 0 }, uNight: { value: 0 }, uDusk: { value: 0 },
    uCover: { value: preset.cloudCover != null ? preset.cloudCover : 0.55 },
    uRayleigh: { value: preset.rayleigh != null ? preset.rayleigh : 1.15 },
    uMie: { value: preset.mie != null ? preset.mie : 0.85 },
    uStrength: { value: preset.strength != null ? preset.strength : 1.0 },
    uDetail: { value: low ? 0 : 1 },
  };
  mesh = new THREE.Mesh(
    new THREE.SphereGeometry(600, low ? 24 : 32, low ? 12 : 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
      uniforms,
      vertexShader: "varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}",
      fragmentShader: fragmentShader(octaves),
    }));
  mesh.name = "atmo-shell-56";
  mesh.frustumCulled = false;
  mesh.renderOrder = -9; // 天穹(-10)之上、場景之下；transparent 段以 depth test 被地形遮擋
  kernel.scene.add(mesh);
  kernel.atmoUniforms = uniforms;
  kernel.__atmo = { enabled: true, quality: low ? "low" : "high", octaves, drawCalls: 1 };
  const tick = () => { syncUniforms(uniforms); raf = requestAnimationFrame(tick); };
  tick();
}
