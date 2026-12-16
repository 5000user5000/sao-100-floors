/**
 * 艾恩葛朗特共用天空系統（Shared Sky System）— Global Core
 * 職責：統一世界時鐘、太陽/月亮軌跡、星穹、大氣散射天空 shader、
 *       FBM 雲層與地平線雲海、特殊天象（極光/血月/濃霧）、晝夜光照與霧效。
 * 架構：「共用底座 + 樓層覆寫」— 本檔三層完全相同（未來抽到 docs/shared/），
 *       每層差異只寫在 js/sky-preset.js 的 SKY_PRESET（色調/霧/天氣/天象/區域）。
 * 世界觀：1–99 層天空是上一層地板底部的擬真天幕投影，故全塔共用同一套
 *       時鐘與天體軌跡；色調、天氣、天象由各層天幕獨立覆寫。
 * 相容：接管既有 skyUni/skyU uniforms 與 nightT/nightTarget/toggleNight，
 *       BGM 晝夜連動、NPC 作息、白龍夜行、露露搖籃曲介面不變。
 * URL 參數：?time=18.5（起始時刻）&lockTime=midnight|21.5&timescale=240
 *           &sky=aurora,bloodMoon,fog（強制天象，截圖/測試用）
 */

import { snowFogAt } from "../utils/fog.js";

// ───────────────────────── 純函數核心（Node 可測，無 DOM/Three 依賴） ─────────────────────────

export const SKY_DEFAULTS = {
  floor: 0,
  startHour: 10.2,          // 全塔統一開局時刻（sessionStorage 跨層同步）
  dayLengthSec: 1800,       // 一個遊戲日 = 30 分鐘真實時間
  lockTime: null,           // null | 小時數 | "midnight" | "noon" | "dusk" | "dawn"
  latitude: 35,             // 太陽軌跡緯度（決定正午仰角與晝長感）
  steelCeiling: 0.4,        // 上一層鋼鐵底盤在天頂的隱約可見度 0..1（幕數越高越明顯）
  palette: {                // 色調覆寫：五個時段的關鍵色（hex）
    day:   { top: 0x2f6fb8, mid: 0x8ec3e8, bot: 0xf2ddc0, fog: 0xcfe4ee, sun: 0xfff0d4 },
    dusk:  { top: 0x3a4a7d, mid: 0xd97a6a, bot: 0xf2b06a, fog: 0xe0b49a, sun: 0xffb070 },
    night: { top: 0x0a1428, mid: 0x1c2c4c, bot: 0x3a3a5c, fog: 0x141e30, sun: 0xa8c4e8 },
  },
  light: { sunI: 2.9, moonI: 0.55, hemiDay: 0.6, hemiNight: 0.16, expDay: 1.12, expNight: 0.98, envDay: 0.5, envNight: 0.16 },
  fog: { nearDay: 90, farDay: 340, nearNight: 55, farNight: 240 },
  clouds: { cover: 0.35, tint: 0xffffff, speed: 1, height: 1 },
  weather: { type: "none", intensity: 0 },   // none | snow | petal | rain | dust（粒子由各層既有系統，雲/霧由此驅動）
  special: { aurora: 0, bloodMoon: false, denseFog: 0, meteors: 1, starBright: 1, moonScale: 1 },
  zones: [],                // 區域覆寫 [{x,z,r,fogNear,fogFar,fog,cover,label}]
  shafts: [],               // 光束 [{x,y,z,len,rad}]（巨樹林間光等）
  clock: { suffixDay: "", suffixNight: "" },
};

const clamp01 = v => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hexRgb = h => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const mixRgb = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** 深合併 preset（樓層只寫要覆寫的欄位）。 */
export function mergePreset(base, over) {
  if (!over) return structuredClone(base);
  const out = structuredClone(base);
  const walk = (dst, src) => {
    for (const k of Object.keys(src)) {
      if (src[k] && typeof src[k] === "object" && !Array.isArray(src[k]) && dst[k] && typeof dst[k] === "object") walk(dst[k], src[k]);
      else dst[k] = src[k];
    }
  };
  walk(out, over);
  return out;
}

/** 解析 URL 參數（time/lockTime/timescale/sky）。 */
export function parseSkyParams(search = "") {
  const q = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const out = {};
  if (q.has("time")) { const v = parseFloat(q.get("time")); if (Number.isFinite(v)) out.startHour = ((v % 24) + 24) % 24; }
  if (q.has("lockTime")) out.lockTime = q.get("lockTime");
  if (q.has("timescale")) { const v = parseFloat(q.get("timescale")); if (v > 0) out.dayLengthSec = 86400 / v; }
  if (q.has("sky")) {
    out.special = {};
    for (const s of q.get("sky").split(",")) {
      if (s === "aurora") out.special.aurora = 1;
      else if (s === "bloodMoon") out.special.bloodMoon = true;
      else if (s === "fog") out.special.denseFog = 1;
      else if (s === "meteors") out.special.meteors = 3;
    }
  }
  return out;
}

export function resolveLockHour(lock) {
  if (lock == null || lock === "") return null;
  if (typeof lock === "number") return ((lock % 24) + 24) % 24;
  const named = { midnight: 0, noon: 12, dusk: 18.4, dawn: 5.9, morning: 9, evening: 19.5 };
  if (lock in named) return named[lock];
  const v = parseFloat(lock);
  return Number.isFinite(v) ? ((v % 24) + 24) % 24 : null;
}

/**
 * 太陽方向（世界座標：北 = -Z、東 = +X、上 = +Y）。
 * 全塔共用同一軌跡：6 時東升、12 時南中天、18 時西落，仰角由緯度決定。
 */
export function sunDirAt(hour, latitude = 35) {
  const t = ((hour - 6) / 12) * Math.PI;                    // 日出 0 → 日落 π
  const maxElev = (90 - Math.abs(latitude - 12)) * Math.PI / 180; // 正午仰角
  const elev = Math.sin(t) * maxElev;
  const azim = t;                                            // 東(0) → 南(π/2) → 西(π)
  const ce = Math.cos(elev);
  return { x: Math.cos(azim) * ce, y: Math.sin(elev), z: Math.sin(azim) * ce, elev, azim };
}

/** 月亮方向：約與太陽反相，phase 0=新月 0.5=滿月，滿月午夜中天。 */
export function moonDirAt(hour, phase = 0.5, latitude = 35) {
  const moonHour = (hour - phase * 24 + 24) % 24;            // 月亮的「太陽時」
  return sunDirAt(moonHour, latitude - 6);
}

/** 月相（依真實日期，朔望月 29.53 天；全塔同一顆月亮）。 */
export function moonPhaseAt(dateMs = Date.now()) {
  const synodic = 29.53058867, knownNew = Date.UTC(2026, 0, 18, 19, 52);
  const age = ((dateMs - knownNew) / 86400000) % synodic;
  return ((age + synodic) % synodic) / synodic;
}

/** 夜晚程度 0（白天）..1（深夜），由太陽仰角平滑推導，供 BGM/NPC/怪物共用。 */
export function nightFactorAt(hour, latitude = 35) {
  const { y } = sunDirAt(hour, latitude);
  return 1 - sstep(-0.14, 0.10, y);
}

/** 依太陽仰角在 day/dusk/night 調色盤間插值，回傳 RGB 陣列組。 */
export function paletteAt(preset, hour) {
  const { y } = sunDirAt(hour, preset.latitude);
  const duskW = Math.exp(-Math.pow((y - 0.02) / 0.16, 2));        // 地平線附近的黃昏帶
  const nightW = 1 - sstep(-0.16, 0.06, y);
  const P = preset.palette, out = {};
  for (const key of ["top", "mid", "bot", "fog", "sun"]) {
    let c = mixRgb(hexRgb(P.day[key]), hexRgb(P.dusk[key]), clamp01(duskW));
    c = mixRgb(c, hexRgb(P.night[key]), nightW);
    out[key] = c;
  }
  out.duskW = duskW; out.nightW = nightW; out.sunElev = y;
  return out;
}

export function formatClock(hour) {
  const total = Math.round(((hour % 24) + 24) % 24 * 60) % 1440;
  const h = Math.floor(total / 60), m = total % 60;
  return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
}

// ───────────────────────── 天空 Shader（大氣散射 + 星穹 + FBM 雲 + 雲海 + 天象） ─────────────────────────

function skyFragment(octaves) {
  return /* glsl */`
    varying vec3 vDir;
    uniform vec3 uTop,uMid,uBot,uSunDir,uSunCol,uMoonDir,uCloudTint,uFogCol;
    uniform float uNight,uTime,uMoonPhase,uCloudCover,uCloudSpeed,uAurora,uBloodMoon,
                  uSteel,uStarBright,uMeteor,uDusk,uMoonScale;
    float hash21(vec2 p){ p=fract(p*vec2(234.34,435.345)); p+=dot(p,p+34.23); return fract(p.x*p.y); }
    float hash31(vec3 p){ p=fract(p*vec3(443.897,441.423,437.195)); p+=dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
    float noise2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 p){ float v=0.,a=.55; for(int i=0;i<${octaves};i++){ v+=a*noise2(p); p=p*2.13+vec2(17.3,9.1); a*=.5; } return v; }

    vec3 starLayer(vec3 d, float scale, float thresh, float bright){
      vec3 cell = floor(d*scale);
      float h = hash31(cell);
      if(h < thresh) return vec3(0.);
      vec3 c = (cell + .5 + (vec3(hash31(cell+1.7),hash31(cell+3.1),hash31(cell+5.3))-.5)*.7) / scale;
      float dist = length(normalize(c) - d);
      float mag = pow((h-thresh)/(1.-thresh), 2.2);                    // 星等分布：亮星稀少
      float tw = .72 + .28*sin(uTime*(2.+h*5.) + h*90.);               // 閃爍
      vec3 tint = mix(vec3(.75,.85,1.), vec3(1.,.88,.72), hash31(cell+9.4));
      return tint * smoothstep(.012,.0,dist) * mag * tw * bright;
    }

    void main(){
      vec3 d = normalize(vDir);
      float h = d.y;
      // 大氣散射漸層（地平線暖、天頂深）
      vec3 col = mix(uBot, uMid, smoothstep(-.05,.16,h));
      col = mix(col, uTop, pow(smoothstep(.10,.72,h), .82));
      float sd = max(dot(d,uSunDir), 0.);
      // 太陽盤 + 光暈 + 前向散射（黃昏帶加強）
      col += uSunCol * (pow(sd,900.)*4.5 + pow(sd,160.)*1.1 + pow(sd,18.)*.30 + pow(sd,3.5)*(.10+.22*uDusk));
      // 上一層鋼鐵底盤：天頂隱約的同心環與鋼板接縫（擬真天幕的破綻美）
      if(uSteel > .01 && h > .45){
        float r = length(d.xz) / max(h,.2);
        float rings = smoothstep(.06,.0,abs(fract(r*3.2)-.5)-.42);
        float seams = smoothstep(.05,.0,abs(fract(atan(d.z,d.x)*4.775)-.5)-.44);
        float plate = .82 + .18*hash21(floor(vec2(r*3.2, atan(d.z,d.x)*4.775)));
        vec3 steel = vec3(.30,.34,.40) * plate * (0.35 + 0.65*max(uSunDir.y,0.));
        col = mix(col, steel, uSteel * smoothstep(.45,.92,h) * (.35+.65*max(rings,seams)) * .55);
      }
      // 星穹：三層星 + 銀河帶
      if(uNight > .01 && h > -.02){
        float fade = uNight * smoothstep(-.02,.22,h) * uStarBright;
        vec3 stars = starLayer(d,150.,.986,1.5) + starLayer(d,300.,.994,1.0) + starLayer(d,520.,.9975,.6);
        float band = exp(-pow(dot(d, normalize(vec3(.42,.30,-.86))),2.)*7.);   // 銀河平面
        float neb = fbm(d.xz/(abs(h)+.35)*2.4 + 4.7);
        stars += vec3(.62,.70,.92) * band * (.10+.30*neb) * fade;
        col += stars * fade;
        // 流星：程序化週期劃過
        if(uMeteor > .01){
          float cyc = floor(uTime/7.); float ft = fract(uTime/7.);
          if(hash21(vec2(cyc,3.7)) < .55*uMeteor && ft < .14){
            vec3 m0 = normalize(vec3(hash21(vec2(cyc,1.))-0.5, .55+hash21(vec2(cyc,2.))*.3, hash21(vec2(cyc,4.))-0.5));
            vec3 mdir = normalize(cross(m0, vec3(.3,1.,.2)));
            vec3 mp = normalize(m0 + mdir*ft*2.4);
            float trail = pow(max(dot(d,mp),0.), 1400.) + pow(max(dot(d,normalize(m0+mdir*(ft*2.4-.05))),0.),700.)*.5;
            col += vec3(.9,.95,1.) * trail * (1.-ft/.14) * fade;
          }
        }
        // 極光簾幕
        if(uAurora > .01){
          float az = atan(d.z,d.x);
          float curtain = smoothstep(.06,.30,h) * smoothstep(.85,.38,h);
          float wave = fbm(vec2(az*2.6 + uTime*.05, h*3.2 - uTime*.03));
          float rays = .55 + .45*sin(az*46. + wave*9. + uTime*.35);
          vec3 aur = mix(vec3(.10,.95,.55), vec3(.45,.30,.95), smoothstep(.15,.65,h));
          col += aur * curtain * smoothstep(.38,.78,wave) * rays * uAurora * uNight * .8;
        }
      }
      // 月亮：盤面 + 月相明暗界線 + 海（maria）斑紋 + 光暈；血月覆寫
      float md = dot(d,uMoonDir);
      if(md > .90){
        vec3 mRight = normalize(cross(vec3(0.,1.,0.), uMoonDir));
        vec3 mUp = cross(uMoonDir, mRight);
        vec2 mp = vec2(dot(d,mRight), dot(d,mUp)) / (.026*uMoonScale);   // 月盤座標 -1..1
        float r2 = dot(mp,mp);
        if(r2 < 1.){
          float limb = sqrt(1.-r2);
          float phaseAng = (uMoonPhase-.5)*6.28318;                       // 滿月全亮、新月全暗
          float lit = smoothstep(-.12,.12, mp.x*sin(phaseAng) + limb*cos(phaseAng));
          float maria = .78 + .22*fbm(mp*3.4+8.2);
          vec3 moonCol = mix(vec3(.86,.90,1.), vec3(.85,.22,.12), uBloodMoon);
          col = mix(col, moonCol*maria*(.25+.75*lit), smoothstep(1.,.92,r2)*(.35+.65*uNight+.35*(1.-uNight)));
        }
        vec3 halo = mix(vec3(.55,.65,.9), vec3(.8,.25,.15), uBloodMoon);
        col += halo * (pow(max(md,0.),320.)*.9 + pow(max(md,0.),36.)*.14) * (.25+.75*uNight);
      }
      // FBM 雲層：兩層視差 + 受光銀邊 + 雲底陰影
      if(h > -.04 && uCloudCover > .01){
        vec2 base = d.xz/(abs(h)+.20);
        vec2 drift = vec2(uTime*.0045, uTime*.0016)*uCloudSpeed;
        float c1 = fbm(base*1.25 + drift);
        float c2 = fbm(base*3.1 - drift*1.7 + 7.3);
        float dens = c1*.72 + c2*.42;
        float cover = smoothstep(1.02-uCloudCover*.85, 1.30-uCloudCover*.85, dens) * smoothstep(-.03,.13,h);
        float litEdge = smoothstep(.45,.95,fbm(base*1.25 + drift + uSunDir.xz*.14));
        vec3 cloudCol = uCloudTint * mix(.52, 1.06, c2) * mix(1., .16, uNight);
        cloudCol += uSunCol * (pow(sd,5.)*.42 + litEdge*.16) * (1.-uNight*.9);
        cloudCol = mix(cloudCol, uFogCol, smoothstep(.16,.02,h)*.65);
        col = mix(col, cloudCol, cover*.88);
      }
      // 地平線雲海：浮游城邊緣外的雲與虛空
      if(h < .10){
        vec2 sea = d.xz/(abs(h)+.10);
        float s = fbm(sea*1.8 + vec2(uTime*.0035,0.));
        vec3 seaCol = mix(uFogCol*1.04, vec3(.92,.94,.97)*mix(1.,.18,uNight), .45+.4*s);
        seaCol += uSunCol * pow(sd,6.) * .30 * (1.-uNight);
        col = mix(col, seaCol, smoothstep(.10,-.05,h)*.92);
      }
      gl_FragColor = vec4(col, 1.);
    }`;
}

// ───────────────────────── 執行期（kernel 模組介面，與既有模組相同） ─────────────────────────

let kernel = null;
let S = null;   // sky state

function playerPos() {
  return (kernel.player && kernel.player.pos) || (kernel.P && kernel.P.pos) || { x: 0, y: 0, z: 0 };
}

function buildUniforms(THREE, existing) {
  const u = existing || {};
  const V3 = kernel.V3 || THREE.Vector3;
  const set = (k, v) => { if (!u[k]) u[k] = { value: v }; };
  set("uTop", new THREE.Color(0x2f6fb8)); set("uMid", new THREE.Color(0x8ec3e8));
  set("uBot", new THREE.Color(0xf2ddc0)); set("uSunDir", new V3(0, 1, 0));
  set("uSunCol", new THREE.Color(0xfff0d4)); set("uNight", 0); set("uTime", 0);
  set("uMoonDir", new V3(0, 1, 0)); set("uMoonPhase", 0.5);
  set("uCloudCover", 0.35); set("uCloudSpeed", 1); set("uCloudTint", new THREE.Color(0xffffff));
  set("uAurora", 0); set("uBloodMoon", 0); set("uSteel", 0.4);
  set("uStarBright", 1); set("uMeteor", 1); set("uDusk", 0);
  set("uFogCol", new THREE.Color(0xcfe4ee)); set("uMoonScale", 1);
  return u;
}

function overlayFrame() {
  // 共用天空（PR #308）啟用時：底座交給 sky-bridge，本模組只續行我們的新增內容
  // （zones 分區霧、shafts 光束、時鐘 HUD），nightT 由共用模組推導。
  const P = S.preset, night = kernel.__sharedNight != null ? kernel.__sharedNight : (kernel.nightT || 0);
  const pos = playerPos();
  let fogNear = lerp(P.fog.nearDay, P.fog.nearNight, night);
  let fogFar = lerp(P.fog.farDay, P.fog.farNight, night);
  let cover = P.clouds.cover;
  for (const z of P.zones || []) {
    const w = 1 - sstep(z.r * 0.55, z.r, Math.hypot(pos.x - z.x, pos.z - z.z));
    if (w <= 0) continue;
    if (z.fogNear != null) fogNear = lerp(fogNear, z.fogNear, w);
    if (z.fogFar != null) fogFar = lerp(fogFar, z.fogFar, w);
    if (z.cover != null) cover = lerp(cover, z.cover, w);
  }
  /* 雪原霧動態插值：城內 #B8C4D0 → 冷白 #DCEBF7，雪原端 near45 far180 */
  const sf = snowFogAt(pos.x, night);
  if (sf.t > 0) {
    fogNear = lerp(fogNear, sf.near, sf.t);
    fogFar = lerp(fogFar, sf.far, sf.t);
  }
  if (kernel.scene && kernel.scene.fog && "near" in kernel.scene.fog) {
    kernel.scene.fog.near = fogNear; kernel.scene.fog.far = fogFar;
    if (sf.t > 0 && kernel.scene.fog.color) {
      const cur = kernel.scene.fog.color;
      cur.setRGB(lerp(cur.r, sf.rgb[0], sf.t), lerp(cur.g, sf.rgb[1], sf.t), lerp(cur.b, sf.rgb[2], sf.t));
    }
  }
  for (const sh of S.shaftMeshes) sh.material.opacity = sh.userData.base * (1 - night) * (1 - cover * 0.7);
  kernel.nightT = night; kernel.nightTarget = night; kernel.skyNight = night;
  const clockEl = typeof document !== "undefined" && document.getElementById("clock");
  if (clockEl && kernel.skyHour != null) {
    const suffix = night > 0.5 ? (P.clock.suffixNight || "") : (P.clock.suffixDay || "");
    const txt = formatClock(kernel.skyHour) + (suffix ? "　" + suffix : "");
    if (clockEl.textContent !== txt) clockEl.textContent = txt;
  }
  const lab = typeof document !== "undefined" && document.getElementById("nightLab");
  if (lab) lab.textContent = night > 0.5 ? "天亮" : "入夜";
  const btn = typeof document !== "undefined" && document.getElementById("btnNight");
  if (btn) btn.textContent = night > 0.5 ? "迎接黎明" : "夜幕降臨";
}

function frame(nowMs) {
  if (!S) return;
  if (kernel.__skySharedActive) { overlayFrame(); return; }
  const THREE = kernel.THREE, P = S.preset;
  const dtReal = Math.min(0.1, Math.max(0, (nowMs - S.lastMs) / 1000));
  S.lastMs = nowMs;
  // 時鐘推進（鎖定 / 切換過渡 / 正常流速）
  if (S.lockHour != null) S.hour = S.lockHour;
  else if (S.transition) {
    const tr = S.transition; tr.t += dtReal / tr.dur;
    const e = tr.t >= 1 ? 1 : tr.t * tr.t * (3 - 2 * tr.t);
    S.hour = (tr.from + tr.delta * e) % 24;
    if (tr.t >= 1) S.transition = null;
  } else {
    S.hour = (S.hour + dtReal * 24 / P.dayLengthSec) % 24;
  }
  const hour = S.hour;
  const sun = sunDirAt(hour, P.latitude);
  const phase = moonPhaseAt();
  const moon = moonDirAt(hour, phase, P.latitude);
  const pal = paletteAt(P, hour);
  const night = nightFactorAt(hour, P.latitude);

  // 區域覆寫混合（依玩家位置）
  const pos = playerPos();
  let fogNear = lerp(P.fog.nearDay, P.fog.nearNight, night);
  let fogFar = lerp(P.fog.farDay, P.fog.farNight, night);
  let cover = P.clouds.cover, fogRgb = pal.fog;
  for (const z of P.zones || []) {
    const d = Math.hypot(pos.x - z.x, pos.z - z.z);
    const w = 1 - sstep(z.r * 0.55, z.r, d);
    if (w <= 0) continue;
    if (z.fogNear != null) fogNear = lerp(fogNear, z.fogNear, w);
    if (z.fogFar != null) fogFar = lerp(fogFar, z.fogFar, w);
    if (z.cover != null) cover = lerp(cover, z.cover, w);
    if (z.fog != null) fogRgb = mixRgb(fogRgb, hexRgb(z.fog), w);
  }
  if (P.special.denseFog > 0) { fogNear = lerp(fogNear, 14, P.special.denseFog); fogFar = lerp(fogFar, 95, P.special.denseFog); cover = Math.max(cover, 0.75); }
  /* 雪原霧動態插值（同 overlay）：城內 #B8C4D0 → 冷白 #DCEBF7 near45 far180 */
  const sf2 = snowFogAt(pos.x, night);
  if (sf2.t > 0) {
    fogRgb = mixRgb(fogRgb, sf2.rgb, sf2.t);
    fogNear = lerp(fogNear, sf2.near, sf2.t);
    fogFar = lerp(fogFar, sf2.far, sf2.t);
  }

  const u = S.uniforms, t = nowMs / 1000;
  u.uTop.value.setRGB(...pal.top); u.uMid.value.setRGB(...pal.mid); u.uBot.value.setRGB(...pal.bot);
  u.uSunCol.value.setRGB(...pal.sun); u.uFogCol.value.setRGB(...fogRgb);
  u.uSunDir.value.set(sun.x, sun.y, sun.z);
  u.uMoonDir.value.set(moon.x, moon.y, moon.z);
  u.uMoonPhase.value = phase;
  u.uNight.value = night; u.uDusk.value = pal.duskW; u.uTime.value = t;
  u.uCloudCover.value = cover; u.uCloudSpeed.value = P.clouds.speed;
  u.uCloudTint.value.setHex(P.clouds.tint);
  u.uAurora.value = P.special.aurora; u.uBloodMoon.value = P.special.bloodMoon ? 1 : 0;
  u.uSteel.value = P.steelCeiling; u.uStarBright.value = P.special.starBright;
  u.uMeteor.value = P.special.meteors; u.uMoonScale.value = P.special.moonScale;

  // 光照：白天太陽、夜晚月亮，方向全塔一致，影子朝向隨之統一
  const dayW = sstep(-0.06, 0.14, sun.y);
  const L = P.light;
  if (kernel.sun) {
    const dir = dayW > 0.5 ? sun : moon;
    kernel.sun.color.setRGB(...pal.sun);
    if (P.special.bloodMoon && dayW <= 0.5) kernel.sun.color.setRGB(0.85, 0.30, 0.20);
    kernel.sun.intensity = lerp(L.moonI, L.sunI, dayW) * (1 - cover * 0.28);
    if (kernel.sun.userData) kernel.sun.userData.off = (kernel.sun.userData.off || new kernel.V3()).set(dir.x * 95, Math.max(dir.y, 0.12) * 95, dir.z * 95);
    if (P.sunDirect && kernel.P && kernel.P.pos && kernel.sun.position) {  // 56：applyDayNight 原本直接定位
      kernel.sun.position.copy(kernel.P.pos).addScaledVector(new kernel.V3(dir.x, Math.max(dir.y, 0.12), dir.z).normalize(), 105);
      kernel.sun.target.position.copy(kernel.P.pos);
    }
  }
  if (kernel.hemi) kernel.hemi.intensity = lerp(L.hemiNight, L.hemiDay, dayW);
  if (kernel.rim) kernel.rim.intensity = lerp(0.22, 0.55, dayW);
  if (kernel.scene && kernel.scene.fog) {
    kernel.scene.fog.color.setRGB(...fogRgb);
    kernel.scene.fog.near = fogNear; kernel.scene.fog.far = fogFar;
  }
  if (kernel.renderer) kernel.renderer.toneMappingExposure = lerp(L.expNight, L.expDay, dayW);
  if (kernel.scene && "environmentIntensity" in kernel.scene)
    kernel.scene.environmentIntensity = lerp(L.envNight, L.envDay, dayW);
  if (kernel.cloudMesh && kernel.cloudMesh.material) {              // 47 實例雲跟著天色走
    const m = kernel.cloudMesh.material;
    m.opacity = 0.94 - night * 0.45;
    if (m.emissive) m.emissive.setRGB(...mixRgb([1, 0.95, 0.89], [0.25, 0.30, 0.45], night));
    if (m.color) m.color.setHex(P.clouds.tint);
  }
  for (const sh of S.shaftMeshes) sh.material.opacity = sh.userData.base * dayW * (1 - cover * 0.7);

  // 相容介面：既有系統讀 nightT（BGM/NPC/白龍/螢火）與時鐘 HUD
  kernel.nightT = night; kernel.nightTarget = night;
  kernel.skyHour = hour; kernel.skyNight = night;
  const clockEl = typeof document !== "undefined" && document.getElementById("clock");
  if (clockEl) {
    const suffix = night > 0.5 ? (P.clock.suffixNight || "") : (P.clock.suffixDay || "");
    const txt = formatClock(hour) + (suffix ? "　" + suffix : "");
    if (clockEl.textContent !== txt) clockEl.textContent = txt;
  }
  const lab = typeof document !== "undefined" && document.getElementById("nightLab");
  if (lab) lab.textContent = night > 0.5 ? "天亮" : "入夜";
  const btn = typeof document !== "undefined" && document.getElementById("btnNight");
  if (btn) btn.textContent = night > 0.5 ? "迎接黎明" : "夜幕降臨";
}

function toggleNight() {
  if (kernel.__skySharedActive && kernel.__sharedToggleNight) { kernel.__sharedToggleNight(); return; }
  if (!S) return;
  const toNight = nightFactorAt(S.hour, S.preset.latitude) <= 0.5;
  const target = toNight ? 21.35 : 9.7;
  let delta = (target - S.hour + 24) % 24;
  if (delta < 0.5) delta += 24;
  S.lockHour = null;
  S.transition = { from: S.hour, delta, t: 0, dur: 3.6 };
  if (kernel.toast) kernel.toast(toNight ? "夜幕降臨" : "晨光回到大地", "", 2100);
  if (kernel.Snd && kernel.Snd.ui) kernel.Snd.ui();
  else if (kernel.sfx) kernel.sfx("chime");
}

export function register(context) {
  kernel = context;
  kernel.toggleNight = toggleNight;   // 覆寫各層舊切換：改為世界時鐘快轉
}

export async function init(context) {
  kernel = context;
  const THREE = kernel.THREE;
  const { SKY_PRESET } = await import("../sky-preset.js");
  const urlOver = parseSkyParams(typeof location !== "undefined" ? location.search : "");
  const preset = mergePreset(mergePreset(SKY_DEFAULTS, SKY_PRESET), urlOver);

  // 統一世界時鐘：sessionStorage 錨點讓三層（同源）共用同一時刻
  let hour = preset.startHour;
  try {
    const key = "sao-sky-clock";
    const saved = JSON.parse(sessionStorage.getItem(key) || "null");
    const now = Date.now();
    if (saved && urlOver.startHour == null) hour = (saved.hour + (now - saved.ms) / 1000 * 24 / preset.dayLengthSec) % 24;
    sessionStorage.setItem(key, JSON.stringify({ hour, ms: now }));
    addEventListener("beforeunload", () => {
      try { sessionStorage.setItem(key, JSON.stringify({ hour: S ? S.hour : hour, ms: Date.now() })); } catch (e) {}
    });
  } catch (e) { /* 無 sessionStorage 時退回 preset 起始時刻 */ }

  const existing = kernel.skyUni || kernel.skyU;
  const uniforms = buildUniforms(THREE, existing);
  if (kernel.skyUni) kernel.skyUni = uniforms;
  if (kernel.skyU) kernel.skyU = uniforms;

  const low = kernel.SOFTWARE || kernel.LOWPOWER ||
    (typeof navigator !== "undefined" && /Android|iPhone|iPad/i.test(navigator.userAgent || ""));
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: "varying vec3 vDir;void main(){vDir=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}",
    fragmentShader: skyFragment(low ? 3 : 5),
  });
  // 接管既有天穹 mesh（以 uniforms 物件辨認），找不到就自建
  let dome = null;
  if (kernel.scene) kernel.scene.traverse(o => { if (!dome && o.isMesh && o.material && o.material.uniforms === existing) dome = o; });
  if (dome) { dome.material.dispose && dome.material.dispose(); dome.material = material; }
  else if (kernel.scene) {
    dome = new THREE.Mesh(new THREE.SphereGeometry(760, 40, 24), material);
    dome.frustumCulled = false; dome.renderOrder = -10;
    kernel.scene.add(dome);
  }

  // 光束（preset.shafts）：加色混合錐體，白天依雲量淡入淡出
  const shaftMeshes = [];
  for (const sh of preset.shafts || []) {
    const geo = new THREE.CylinderGeometry(sh.rad * 0.35, sh.rad, sh.len, 18, 1, true);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe9bb, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(sh.x, sh.y, sh.z);
    mesh.rotation.z = 0.42; mesh.rotation.x = -0.18;
    mesh.userData.base = sh.opacity != null ? sh.opacity : 0.16;
    mesh.renderOrder = 5;
    if (kernel.scene) kernel.scene.add(mesh);
    shaftMeshes.push(mesh);
  }

  kernel.__localSkyDome = dome;
  S = { preset, hour, lockHour: resolveLockHour(preset.lockTime), transition: null,
        uniforms, shaftMeshes, lastMs: performance.now() };
  kernel.SkySystem = {
    preset, frame: () => frame(performance.now()),
    get hour() { return S.hour; }, get night() { return kernel.nightT || 0; },
    setHour(h, lock) { S.hour = ((h % 24) + 24) % 24; S.lockHour = lock ? S.hour : null; S.transition = null; frame(performance.now()); },
    toggleNight,
  };
  frame(performance.now());
  const tick = () => { frame(performance.now()); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
