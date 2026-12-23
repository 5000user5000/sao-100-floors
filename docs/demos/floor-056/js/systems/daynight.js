/**
 * 第 56 層 帕尼村與巨樹古道 — 晝夜
 * 職責：天色、燈光與夜間氛圍切換
 * 來源：原單檔 index.html 第 6686–6690 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：MAT, P, V3, discMat, fireLights, glowBig, glowSmall, hemi, lerp, night, renderer, rim, scene, skyU, sun
 * 匯出（kernel 共享）：applyDayNight
 * Gemini 二審 overlay：黃昏/夜間光霧數值寫在 sky-preset.js，本檔在共用天空
 * （sky-system/sky-bridge，三層一致不改）算完後、render 前套本層覆寫：
 * 黃昏主光 #FFBA78×1.65、半球光 #6E74B8/#5E463C×0.85、霧 #D99374 near48 far195；
 * 夜霧 #1B2338 near35 far155。zones 分區霧沿用 preset 混合。
 */
import { paletteAt } from "./sky-system.js";
import { SKY_PRESET } from "../sky-preset.js";

let kernel;
let DAY, NIGHT;
let _hemiTmp = null;

const clamp01 = v => Math.min(1, Math.max(0, v));
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** 本層光霧 overlay（preset 驅動；共用天空底座不動）。 */
function applyFloorLightOverlay() {
  const P = (kernel.SkySystem && kernel.SkySystem.preset) || SKY_PRESET;
  if (!P.light || P.light.duskSunI == null || kernel.skyHour == null) return;
  const pal = paletteAt(P, kernel.skyHour);
  const L = P.light, lerp = kernel.lerp;
  const dayW = sstep(-0.06, 0.14, pal.sunElev);
  const duskW = clamp01(pal.duskW * (1 - pal.nightW));
  // zones 分區混合（與 sky-system overlay 同式）：霧距/霧色/雲量
  const pos = (kernel.P && kernel.P.pos) || { x: 0, z: 0 };
  let fogNear = lerp(lerp(P.fog.nearDay, P.fog.nearDusk, pal.duskW), P.fog.nearNight, pal.nightW);
  let fogFar = lerp(lerp(P.fog.farDay, P.fog.farDusk, pal.duskW), P.fog.farNight, pal.nightW);
  let cover = P.clouds.cover, fogRgb = pal.fog;
  for (const z of P.zones || []) {
    const w = 1 - sstep(z.r * 0.55, z.r, Math.hypot(pos.x - z.x, pos.z - z.z));
    if (w <= 0) continue;
    if (z.fogNear != null) fogNear = lerp(fogNear, z.fogNear, w);
    if (z.fogFar != null) fogFar = lerp(fogFar, z.fogFar, w);
    if (z.cover != null) cover = lerp(cover, z.cover, w);
    if (z.fog != null) {
      const zc = [((z.fog >> 16) & 255) / 255, ((z.fog >> 8) & 255) / 255, (z.fog & 255) / 255];
      fogRgb = fogRgb.map((v, i) => lerp(v, zc[i], w));
    }
  }
  if (kernel.scene && kernel.scene.fog) {
    kernel.scene.fog.color.setRGB(fogRgb[0], fogRgb[1], fogRgb[2]);
    if ("near" in kernel.scene.fog) { kernel.scene.fog.near = fogNear; kernel.scene.fog.far = fogFar; }
  }
  if (kernel.sun) {
    kernel.sun.color.setRGB(pal.sun[0], pal.sun[1], pal.sun[2]);
    // 黃昏峰值趨近 preset 定值 1.65（雲量衰減只套日/夜底值，不再二次打折黃昏值）
    kernel.sun.intensity = lerp(lerp(L.moonI, L.sunI, dayW) * (1 - cover * 0.28), L.duskSunI, duskW);
  }
  if (kernel.hemi) {
    kernel.hemi.intensity = lerp(lerp(L.hemiNight, L.hemiDay, dayW), L.hemiDusk, duskW);
    if (!_hemiTmp) _hemiTmp = new kernel.THREE.Color();
    const mix3 = (day, dusk, nightC, target) => {
      target.setHex(day);
      target.lerp(_hemiTmp.setHex(dusk), clamp01(pal.duskW));
      target.lerp(_hemiTmp.setHex(nightC), pal.nightW);
    };
    mix3(L.hemiDaySky, L.hemiDuskSky, L.hemiNightSky, kernel.hemi.color);
    mix3(L.hemiDayGround, L.hemiDuskGround, L.hemiNightGround, kernel.hemi.groundColor);
  }
}

function applyDayNight(time){
  // 天空/光照/霧底座由共用天空系統接管（sky-system.js + sky-preset.js），
  // 本函數保留本層夜間發光物件與火光，並套 Gemini 本層光霧 overlay。
  if(kernel.SkySystem)kernel.SkySystem.frame();
  applyFloorLightOverlay();
  const n=kernel.night;
  kernel.MAT.window.emissiveIntensity=kernel.lerp(.8,1.6,n); // Gemini 二包：燈籠 #FFB95A 夜間強度 1.6
  kernel.MAT.crystal.emissiveIntensity=kernel.lerp(.38,1.2,n);
  kernel.glowSmall.m.opacity=kernel.lerp(.42,.95,n);
  kernel.glowBig.m.opacity=kernel.lerp(.55,1,n);
  kernel.discMat.color.copy(DAY.disc).lerp(NIGHT.disc,n);
  kernel.fireLights.forEach((L,i)=>{
    L.intensity=(kernel.lerp(11,34,n))*(1+Math.sin(time*11+i*7)*.14+Math.sin(time*23+i*3)*.09)});
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.applyDayNight = applyDayNight;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

/* ══════════ day / night ══════════ */
DAY = {fog:new kernel.THREE.Color(0x93a2b0),sun:new kernel.THREE.Color(0xffd7a8),sunPos:new kernel.V3(-.72,.42,.3),
  hemiS:new kernel.THREE.Color(0xaebfd0),hemiG:new kernel.THREE.Color(0x4c4336),disc:new kernel.THREE.Color(0x828f9c)};

NIGHT = {fog:new kernel.THREE.Color(0x1d273b),sun:new kernel.THREE.Color(0x6b8fcc),sunPos:new kernel.V3(.55,.72,-.42), // 夜霧 #1B2338（權威值在 sky-preset.js）
  hemiS:new kernel.THREE.Color(0x3e5a8a),hemiG:new kernel.THREE.Color(0x1e1c28),disc:new kernel.THREE.Color(0x39465a)};
}
