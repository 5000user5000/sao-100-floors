// config.js — 第7層賭場大廳增量集中數值（不含 casino.js provisional 數值）
// 依賴：無。匯出：HALL_CONFIG, SKY_PRESET_007

export const HALL_CONFIG = {
  // 室內獨立 cell：xz 沿用賭場北側，但 y=-80 沉到地形之下。
  // 原 center [0,0,-95] 正落在北脊地形場內：該 footprint 地形高約 1.0–31.1m
  // （中心約 21.6m），9m 高的大廳整間被地形 mesh 穿透，進廳即破圖。
  // 地下 cell 與地下密室（group y=-14）同手法；門口互動傳送進入，不改外觀地形。
  center: [0, -80, -95],
  door: [0, 4, -66.5],          // 賭場正門前（北移貼山後，高台頂 y=4）
  size: { w: 26, d: 20, h: 9 },
  spawnLocalZ: 6.6,        // 出生點本地 z（index HALL.spawnZ 與 BFS 測試共用，防漂移）
  boundsInset: 0.85,       // 室內可走界限內縮（index pointBlocked 與 BFS 測試共用）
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
