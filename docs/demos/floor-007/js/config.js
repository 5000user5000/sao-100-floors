// config.js — 第7層賭場大廳增量集中數值（不含 casino.js provisional 數值）
// 依賴：無。匯出：HALL_CONFIG, SKY_PRESET_007
export const HALL_CONFIG = {
  center: [0, 0, -95],          // 室內獨立空間，位於賭場建築北側，門口互動傳送進入
  door: [0, 4, -46.5],          // 賭場正門前（高台頂 y=4）
  size: { w: 26, d: 20, h: 9 },
  interactRadius: 2.6,
  maxDeltaY: 1.8,
  npcCount: 9,
};
export const SKY_PRESET_007 = {
  name: 'floor-007-eternal-summer',
  note: '常夏：高太陽角、湛藍天、淺金熱浪霧；原作錨點，數值為原創擴充',
  atmosphere: { zenith: '#1f6fd6', horizon: '#cfeeff', fog: '#f2e2b8', fogNear: 70, fogFar: 320 },
  clouds: { cover: 0.35, color: '#ffffff' },
  sun: { elevationDeg: 68 },
  specials: { aurora: 0 },
};
