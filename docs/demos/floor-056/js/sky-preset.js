/**
 * 第 56 層 帕尼村 — 天空樓層覆寫（Floor Preset）
 * 共用底座見 js/systems/sky-system.js；本檔只寫本層差異（填法同 47 層 preset 檔頭）。
 * Gemini 美術回饋（2026-12-15）：黃昏 #5B5EA6→#E88B8C→#FFBA70；
 * 白天保留鉛灰背光但往暖調靠，夜間保留搖籃曲星空大月亮。巨樹光束、峽谷霧 zones 覆寫。
 * Gemini 二審修正：黃昏主光 #FFBA78 強度1.65、半球光天頂#6E74B8/地面#5E463C 強度0.85、
 * 霧 #D99374 near48 far195；夜間霧 #1B2338 near35 far155。
 * 實作：數值全在本 preset，由 systems/daynight.js overlay 以 duskW/nightW 插值
 * （峰值時刻趨近上述值；17.9 時霧約 near47/far194，深夜 near35/far155）；
 * 共用天空底座（sky-system/sky-bridge，三層一致）不改，overlay 在 render 前套用。
 */
export const SKY_PRESET = {
  floor: 56,
  sunDirect: true,            // 本層 loop 不定位太陽，由天空系統直接定位
  steelCeiling: 0.55,                       // Act VI：底盤可見度約五成
  palette: {
    day:   { top: 0x55647a, mid: 0xa8a49c, bot: 0xe6c9a0, fog: 0xb8a894, sun: 0xffd9a8 }, // 鉛灰背光往暖調靠
    dusk:  { top: 0x5b5ea6, mid: 0xe88b8c, bot: 0xffba70, fog: 0xd99374, sun: 0xffba78 }, // Gemini 黃昏三段＋主光 #FFBA78/霧 #D99374
    night: { top: 0x050d1c, mid: 0x14263f, bot: 0x2c3550, fog: 0x1d273b, sun: 0x6b8fcc }, // Gemini 二包：夜霧 #1D273B、月光平行光 #6B8FCC
  },
  light: { sunI: 3.0, moonI: 0.45, hemiDay: 0.85, hemiNight: 0.55, expDay: 1.08, expNight: 1.0, // exposure 1.08 與 sky-preset.json 一致，夜間略低
    duskSunI: 1.65, hemiDusk: 0.85,                                        // Gemini 黃昏主光/半球光強度
    hemiDaySky: 0xaebfd0, hemiDayGround: 0x4c4336,                         // 既有 sky.js 半球光色（插值起點）
    hemiDuskSky: 0x6e74b8, hemiDuskGround: 0x5e463c,                       // Gemini 黃昏半球光 天頂/地面
    hemiNightSky: 0x3e5a8a, hemiNightGround: 0x1e1c28 },                   // 既有 daynight NIGHT 半球光色
  fog: { nearDay: 40, farDay: 340, nearDusk: 48, farDusk: 195, nearNight: 35, farNight: 155 }, // Gemini 黃昏/夜間霧距（白天維持遠景）
  clouds: { cover: 0.62, tint: 0xe8c9c0, speed: 1.5 },   // 快雲染黃昏粉
  // 大氣散射（2026-12-28，js/world/atmosphere.js；?atmo=0 關閉回舊天空）
  atmosphere: { enabled: true, rayleigh: 1.15, mie: 0.85, strength: 1.0,
    cloudCover: 0.55, cloudTint: 0xf2e4da },
  weather: { type: "dust", intensity: 0.4 },
  special: { aurora: 0, bloodMoon: false, denseFog: 0, meteors: 1.1, starBright: 1.25, moonScale: 1.45 },
  zones: [
    { x: -24, z: -80, r: 55, fogNear: 48, fogFar: 240, fog: 0x9aa88f, cover: 0.42, label: "巨樹古道・林間光" },
    { x: -84, z: 5,   r: 60, fogNear: 30, fogFar: 180, fog: 0x96857c, cover: 0.7,  label: "峽谷・霧" },
    { x: 100, z: -16, r: 60, fogNear: 52, fogFar: 250, fog: 0xa39a90, cover: 0.58, label: "聖龍要塞" },
  ],
  shafts: [                                  // 巨樹林間光束（白天依雲量淡入淡出）
    { x: -24, y: 26, z: -80, len: 52, rad: 7, opacity: 0.15 },
    { x: -31, y: 22, z: -72, len: 44, rad: 4.5, opacity: 0.11 },
    { x: -17, y: 22, z: -88, len: 44, rad: 4.5, opacity: 0.11 },
  ],
  clock: { suffixDay: "冷風鉛灰", suffixNight: "搖籃曲之夜" },
};
