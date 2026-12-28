// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M24 城內配置：唯一資料來源（純函式，不依賴 three，Node 可直接載入）。human_reviewed: false
// 依據 floors/floor-038/M23_CITY_PLAN_01.svg（層主 2026-12-26 定案）與其產生器。座標＝城軸 (u 由城門往洞內, v 左右，右為正)，公尺；高度＝世界 y（洞口地面 +30）。
// 內容：街道 STREETS、廣場 SQUARES、洞內平台 REGIONS（重疊時取高者）、階梯 STAIRS、洞內小路 LANES、公共空間 COURTS、建物 lots、樹、識別物。
// 遊戲（m24-world／m24-build／m135-city／m23-city）與驗證（m24-verify.mjs）都讀這一份；同一個 SEED 兩次結果完全相同。
// 和定案圖不同的地方（都寫在 NOTES）：工坊街留在原位、墩位旁三條街微調、橫台前多兩道中段岩棚、平台內少量 1.5–1.8 m 高低差。
export const SEED = 2438;
export const MAIN = { hw: 4, clear: 6.3 }; // 主道：車道半寬 4 m（定案圖），建物線離中線 6.3 m＝淨寬約 12.6 m（原主街淨寬 14 m）

export const NOTES = [
  '工坊街（M13，12 棟）留在東北原位：它的街道與草帶長 71 m、寬 92 m，西南街區在 u 70 有坡度轉折且被三條街切開，搬過去會拆掉已認可的配置。周圍兩條次要街改道繞過。',
  '引水道墩位旁三條街各移開 5–8 m，墩不落在路中央。',
  '中央低台（+36）到橫台（+68）高差 32 m：中間加一道中段岩棚（+52，深 12 m），左右各一道（+57），正中做兩折雙向大階梯。',
  '平台內另有 8 塊 1.5–1.8 m 的小高差（定案說明允許 ±2 m），讓屋群高低錯落。',
];

// ---------------------------------------------------------------- 小工具
export function mulberry(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const smooth = (P, k = 5) => { // Catmull-Rom（與定案圖產生器同式）
  if (P.length < 3) return P.map((p) => p.slice()); const out = [];
  for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]; for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((a) => 0.5 * (2 * p1[a] + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3))); } }
  out.push(P[P.length - 1].slice()); return out;
};
export const inPoly = (u, v, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (((P[i][1] > v) !== (P[j][1] > v)) && (u < ((P[j][0] - P[i][0]) * (v - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0])) c = !c; return c; };
export const segD = (u, v, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = x * x + y * y || 1, t = Math.max(0, Math.min(1, ((u - a[0]) * x + (v - a[1]) * y) / l)); return [Math.hypot(u - a[0] - t * x, v - a[1] - t * y), t]; };
const lineD = (u, v, P) => { let m = 1e9; for (let i = 1; i < P.length; i++) m = Math.min(m, segD(u, v, P[i - 1], P[i])[0]); return m; };
const resample = (P, st) => { const out = [P[0].slice()]; let carry = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let d = st - carry; while (d <= l) { out.push([a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l]); d += st; } carry = l - (d - st); } return out; };

// ---------------------------------------------------------------- 平原街道 [名稱, 半寬, 控制點]（● 與定案圖不同）
const ST0 = [
  ['主道', 4, [[0, 0], [61, 0], [110, 6], [170, -6], [215, 4], [252, 0]]],
  ['水池北街', 2.4, [[61, -8], [67, -60], [64, -100], [60, -160], [52, -228]]],
  ['車馬街', 2.4, [[61, 8], [52, 95], [42, 160], [55, 230]]],
  ['井亭街', 2.4, [[120, -236], [128, -170], [112, -100], [118, -40], [112, 4]]],
  ['市場街', 2.4, [[112, 6], [124, 60], [110, 130], [120, 200], [118, 238]]],
  ['西北街', 2.4, [[190, -232], [188.5, -196], [200, -150], [186, -80], [196, -4]]], // ●
  ['東北街', 2.4, [[196, -2], [190, 62], [196, 121]]], // ●
  ['井亭縱街', 2.2, [[64, -100], [90, -112], [112, -100], [150, -90], [186, -80], [242, -96]]],
  ['西縱街', 2.2, [[60, -160], [100, -176], [128, -170], [165, -158], [200, -150], [241, -164]]],
  ['市場縱街', 2.2, [[52, 95], [88, 82], [124, 60], [160, 72], [190, 62], [243, 78]]],
  ['東縱街', 2.2, [[42, 160], [80, 168], [117, 166], [146, 165], [164, 175.5]]], // ● 接工坊街西口
  ['城牆內巷西', 2, [[16, -236], [20, -150], [15, -95]]], ['城牆內巷東', 2, [[16, 236], [20, 150], [15, 95]]],
  ['主道西巷', 2, [[150, -90], [158, -45], [150, -8]]], ['主道東巷', 2, [[160, 72], [152, 35], [158, 4]]],
  ['井亭小巷', 2, [[90, -112], [81, -126], [84, -150], [100, -176]]], ['市場小巷', 2, [[88, 82], [80, 120], [80, 168]]], // ●
  ['岩肩巷', 2, [[190, -232], [219, -222], [219, -196], [231, -178], [241, -164]]], // ●
  ['工坊街北巷', 2, [[196, 121], [222, 128], [238, 132], [239, 175.5]]], ['工坊街東巷', 2, [[230, 175.5], [239, 175.5], [239, 214]]], // ●
  ['工坊街西巷', 2, [[196, 121], [172, 131], [161, 142], [160, 175.5], [162, 212], [150, 236]]], // ●
  ['洞前橫街左', 2.2, [[236, -8], [240, -60], [242, -96], [241, -164]]], ['洞前橫街右', 2.2, [[236, 8], [240, 50], [243, 78], [241, 110], [238, 132]]], // ●
];
export const SQUARES = [
  { id: 'gate', n: '城門廣場', r: [7, 61, -33, 33] }, { id: 'pool', n: '水池', r: [16, 56, -84, -36], pool: true }, { id: 'well', n: '井亭小廣場', c: [115, -100], rad: 13 },
  { id: 'market', n: '市場廣場', c: [124, 60], rad: 15 }, { id: 'shadeL', n: '樹蔭小廣場（西）', c: [200, -150], rad: 9 }, { id: 'shadeR', n: '樹蔭小廣場（東）', c: [196, 121], rad: 9 }, { id: 'fore', n: '洞前廣場', c: [234, 0], rad: 20 },
];
export const M13R = [166, 229, 134, 230]; // 工坊街（含門前草帶、庭園）整塊保留；只有街道兩端開口
const PIER = [[227, -211], [211, -211], [194, -198], [177, -186], [108, -136], [91, -124], [74, -112], [56, -99]], AQ = [[243, -210], [212, -210], [40, -86]];

// ---------------------------------------------------------------- 洞內平台：[id, 高, 名稱, 多邊形]。重疊時取最高，所以低台可以往高台底下多延伸；看得到的邊＝高台的邊
const X = 240, RG0 = [
  ['F', 30, '洞口地面', [[248, -X], [248, X], [532, X], [532, -X]]],
  ['E', 33, '入洞階', [[257, -64], [257, 64], [272, 64], [272, -64]]],
  ['A', 36, '中央低台', [[268, -62], [268, 62], [263, 62], [263, 108], [356, 108], [356, -108], [263, -108], [263, -62]]],
  ['Lf', 40, '左前台', [[260, -100], [274, -100], [274, -156], [260, -156]]],
  ['Rf', 40, '右前台', [[260, 100], [274, 100], [274, 156], [260, 156]]],
  ['L1', 46, '左二', [[272, -104], [280, -104], [280, -99], [306, -99], [306, -103], [325, -103], [325, -98], [356, -98], [356, -160], [272, -160]]],
  ['R1', 46, '右二', [[272, 103], [284, 103], [284, 98.5], [311, 98.5], [311, 104], [322, 104], [322, 99], [356, 99], [356, 160], [272, 160]]],
  ['Lg', 43, '左外前台', [[262, -152], [276, -152], [276, -X], [262, -X]]],
  ['Rg', 43, '右外前台', [[262, 152], [276, 152], [276, X], [262, X]]],
  ['L2', 56, '左三', [[274, -155], [284, -155], [284, -149], [312, -149], [312, -153], [321, -153], [321, -148], [356, -148], [356, -X], [274, -X]]],
  ['R2', 56, '右三', [[274, 154], [288, 154], [288, 149], [317, 149], [317, 153], [325, 153], [325, 148.5], [356, 148.5], [356, X], [274, X]]],
  ['M0', 52, '中段岩棚', [[352, -98], [352, -86], [349, -86], [349, -62], [352, -62], [352, 60], [349, 60], [349, 82], [352, 82], [352, 99], [370, 99], [370, -98]]],
  ['ML', 57, '左岩棚', [[352, -98], [352, -152], [370, -152], [370, -98]]],
  ['MR', 57, '右岩棚', [[352, 99], [352, 152], [370, 152], [370, 99]]],
  ['B', 68, '橫台', [[364, -58], [364, 58], [367, 58], [367, 96], [364, 96], [364, 150], [353, 150], [353, X], [422, X], [422, -X], [353, -X], [353, -150], [364, -150], [364, -96], [367, -96], [367, -58]]],
  ['C', 82, '上台', [[416, -X], [416, -152], [412, -152], [412, -106], [417, -106], [417, -45], [413, -45], [413, 20], [417, 20], [417, 70], [412, 70], [412, 116], [416, 116], [416, X], [472, X], [472, -X]]],
  ['D', 96, '匠人頂', [[466, -X], [466, -61], [462, -61], [462, -22], [466, -22], [466, -10], [463, -10], [463, 46], [467, 46], [467, X], [532, X], [532, -X]]],
  // 平台內的小高差（1.5–1.8 m）
  ['A1', 37.6, '低台西角', [[277, -86], [303, -86], [303, -58], [277, -58]]], ['A2', 37.5, '低台東角', [[313, 57], [339, 57], [339, 84], [313, 84]]],
  ['L3', 57.7, '左三貼壁', [[286, -191], [346, -194], [346, -X], [286, -X]]], ['R3', 57.6, '右三貼壁', [[282, 193], [340, 190], [340, X], [282, X]]],
  ['B1', 69.8, '武器店後坡', [[395, -106], [422, -106], [422, -52], [395, -52]]], ['B2', 69.6, '拓本坊後坡', [[394, 26], [422, 26], [422, 66], [394, 66]]],
  ['C1', 83.7, '鍛造後坡', [[443, -X], [443, -112], [472, -112], [472, -X]]], ['C2', 83.6, '修復後坡', [[440, 108], [440, X], [472, X], [472, 108]]],
];
// ---------------------------------------------------------------- 階梯：path＝[u, v, y]…（最後一段平的是梯頂平台），w＝寬。全部蓋在低的一側，坡度 0.5（規格上限 0.7）
const S0 = 0.5, along = (id, n, ax, at, w, s0, y0, y1, dir, land = 3.6) => { const run = (y1 - y0) / S0, p = (s, y) => (ax === 'v' ? [at, s, y] : [s, at, y]); return { id, n, w, y0, y1, path: [p(s0, y0), p(s0 + dir * run, y1), p(s0 + dir * (run + land), y1)] }; };
const perp = (id, n, a, b, y0, y1, w) => ({ id, n, w, y0, y1, path: [[...a, y0], [...b, y1]], perp: true });
export const STAIRS = [
  perp('e1', '入洞階（下）', [251, 0], [257, 0], 30, 33, 44), perp('e2', '入洞階（上）', [262, 0], [268, 0], 33, 36, 40),
  // 左側：低台→左二 2 條、低台→左前台、洞口→左前台、左前台→左二、左二→左三 2 條、左前台→左外前台→左三
  along('l1a', '低台→左二（前）', 'u', -96.9, 4.2, 282, 36, 46, 1), along('l1b', '低台→左二（後）', 'u', -95.9, 4.2, 350, 36, 46, -1), perp('lf1', '低台→左前台', [267.5, -91.6], [267.5, -100], 36, 40, 4),
  along('lf0', '洞口→左前台', 'v', 257.9, 4.2, -106, 30, 40, -1), along('lf2', '左前台→左二', 'v', 269.9, 4.2, -137, 40, 46, 1), perp('lg1', '左前台→左外前台', [265.5, -146], [265.5, -152], 40, 43, 4),
  along('l2a', '左二→左三（前）', 'u', -146.9, 4.2, 309, 46, 56, -1), along('l2b', '左二→左三（後）', 'u', -145.9, 4.2, 325, 46, 56, 1), along('lg2', '左外前台→左三', 'v', 271.9, 4.2, -161, 43, 56, -1),
  // 右側：同樣的關係，位置錯開
  along('r1a', '低台→右二（前）', 'u', 96.4, 4.2, 287, 36, 46, 1), along('r1b', '低台→右二（後）', 'u', 96.9, 4.2, 350, 36, 46, -1), perp('rf1', '低台→右前台', [268, 91.6], [268, 100], 36, 40, 4),
  along('rf0', '洞口→右前台', 'v', 257.9, 4.2, 128, 30, 40, -1), along('rf2', '右前台→右二', 'v', 269.9, 4.2, 118, 40, 46, 1), perp('rg1', '右前台→右外前台', [265, 146], [265, 152], 40, 43, 4),
  along('r2a', '右二→右三（前）', 'u', 146.9, 4.2, 291, 46, 56, 1), along('r2b', '右二→右三（後）', 'u', 146.4, 4.2, 351, 46, 56, -1), along('rg2', '右外前台→右三', 'v', 271.9, 4.2, 160, 43, 56, 1),
  // 正中大階梯：低台→岩棚→橫台，左右對稱兩折
  along('m0a', '大階梯下段（左）', 'v', 349.7, 4.6, -7, 36, 52, -1), along('m0b', '大階梯下段（右）', 'v', 349.7, 4.6, 7, 36, 52, 1), along('b0a', '大階梯上段（左）', 'v', 361.8, 4.4, -41, 52, 68, 1), along('b0b', '大階梯上段（右）', 'v', 361.8, 4.4, 41, 52, 68, -1),
  // 岩棚與側台上橫台
  perp('mla', '岩棚→左岩棚', [355, -88], [355, -98], 52, 57, 3.8), perp('mra', '岩棚→右岩棚', [355, 89], [355, 99], 52, 57, 3.8),
  along('mlb', '左二→左岩棚', 'v', 349.9, 4.2, -108, 46, 57, -1), along('mrb', '右二→右岩棚', 'v', 349.9, 4.2, 134, 46, 57, -1),
  along('blm', '左岩棚→橫台', 'v', 361.9, 4.2, -146, 57, 68, 1), along('brm', '右岩棚→橫台', 'v', 361.9, 4.2, 146, 57, 68, -1),
  along('bl', '左三→橫台', 'v', 350.9, 4.2, -157, 56, 68, -1), along('br', '右三→橫台', 'v', 350.9, 4.2, 158, 56, 68, 1),
  // 橫台→上台 4 條、上台→匠人頂 4 條
  along('c1', '橫台→上台（中）', 'v', 410.8, 4.4, -10, 68, 82, -1), along('c2', '橫台→上台（右）', 'v', 409.9, 4.2, 74, 68, 82, 1), along('c3', '橫台→上台（左）', 'v', 409.9, 4.2, -148, 68, 82, 1), along('c4', '橫台→上台（右外）', 'v', 413.9, 4.2, 154, 68, 82, -1),
  along('d1', '上台→匠人頂（中）', 'v', 460.8, 4.4, 4, 82, 96, 1), along('d2', '上台→匠人頂（左）', 'v', 459.9, 4.2, -26, 82, 96, -1), along('d3', '上台→匠人頂（右）', 'v', 464.9, 4.2, 102, 82, 96, -1), along('d4', '上台→匠人頂（左外）', 'v', 463.9, 4.2, -106, 82, 96, 1),
  // 小高差
  perp('t1', '低台西角小階', [290, -54.4], [290, -58], 36, 37.6, 5), perp('t2', '低台東角小階', [326, 53.6], [326, 57], 36, 37.5, 5), perp('t3', '左三小階', [300, -188], [300, -191.8], 56, 57.7, 4), perp('t4', '左三小階二', [334, -189.6], [334, -193.4], 56, 57.7, 4),
  perp('t5', '右三小階', [298, 188.4], [298, 192.2], 56, 57.6, 4), perp('t6', '右三小階二', [328, 187], [328, 190.7], 56, 57.6, 4), perp('t7', '武器店小階', [391.2, -79], [395, -79], 68, 69.8, 5), perp('t8', '拓本坊小階', [390.6, 47], [394, 47], 68, 69.6, 5),
  perp('t9', '鍛造小階', [439.4, -128], [443, -128], 82, 83.7, 4), perp('ta', '修復小階', [436.6, 128], [440, 128], 82, 83.6, 4),
];
export const COURTS = [
  { id: 'cA', n: '下城大廣場', c: [306, 0], ru: 34, rv: 45, y: 36 }, { id: 'cB', n: '橫台中庭', c: [385, 0], ru: 16, rv: 42, y: 68 }, { id: 'cC', n: '鍛造場', c: [437, -62], ru: 12, rv: 21, y: 82 }, { id: 'cD', n: '井口平台', c: [482, 0], ru: 11, rv: 26, y: 96 },
];
// 洞內小路（建物沿小路、擋牆腳與平台邊緣排；hw 1.5）
const LN0 = [
  [[251.5, -205], [252.5, -120], [252, -60], [253, 0], [252, 60], [252.5, 120], [251.5, 205]], [[260, -58], [259.5, 0], [260, 58]],
  // 低台：前巷、中巷、後巷、兩側牆腳巷
  [[271.5, -93], [271, -50], [272, 0], [271, 50], [271.5, 93]], [[306, -44], [307, -70], [305, -92]], [[307, 44], [306, 70], [308, 92]], [[343, -92], [341, -62], [344, -20], [344, 20], [341, 60], [343, 92]],
  [[271.5, -92], [290, -91.5], [318, -92], [345, -91]], [[271.5, 92], [288, 91.5], [318, 92], [345, 92]], [[288, -52], [290, -56]], [[326, 50], [326, 55]],
  // 左二／右二
  [[277, -128], [300, -125], [323, -127], [346, -123]], [[277, 127], [300, 129], [323, 125], [346, 128]], [[303, -101], [301, -125]], [[329, -100], [327, -126]], [[308, 100], [306, 128]], [[329, 101], [331, 126]], [[311, -143], [312, -126]], [[324, -143], [323, -127]], [[290, 144], [291, 128]], [[350, 142], [346, 128]], [[274, -122], [277, -128]], [[274, 133], [277, 127]],
  // 左三／右三
  [[279, -176], [300, -184], [325, -182], [347, -186], [348, -156]], [[279, 180], [300, 184], [325, 183], [347, 186], [348, 157]], [[287, -152], [288, -178]], [[347, -150], [346, -170]], [[312, 152], [311, 184]], [[329, 151], [328, 183]], [[276, -190], [282, -178]], [[276, 188], [282, 181]], [[300, -194], [334, -196]], [[298, 195], [328, 193]],
  // 前台
  [[264, -103], [264, -148]], [[264, 103], [264, 148]], [[266, -155], [267, -205]], [[266, 155], [267, 205]],
  // 岩棚
  [[355.3, -88], [355.6, -40], [355.6, 0], [355.6, 40], [355.3, 88]], [[355, -101], [355.4, -148]], [[355, 102], [355.4, 148]],
  // 橫台：前緣、主街、後巷
  [[380, -196], [385, -150], [380, -100], [384, -42]], [[384, 42], [380, 100], [386, 150], [380, 196]], [[366, -7], [370, 0], [366, 7]], [[366, 0], [385, 0]], [[366, -121], [381, -112]], [[366, 121], [382, 112]], [[356, -186], [380, -190]], [[356, 187], [380, 190]], [[404, -190], [405, -150], [402, -112]], [[404, 190], [406, 150], [404, 74]], [[381, -79], [390, -79]], [[381, 47], [389, 47]], [[403, -48], [404, -10], [405, 22]], [[385, -140], [405, -149]], [[384, 80], [404, 74]],
  // 上台
  [[436, -152], [438, -118], [437, -84]], [[438, -42], [436, 0], [438, 60], [435, 108], [434, 148]], [[415, -39], [437, -30]], [[415, 105], [436, 104]], [[414, -117], [437, -112]], [[418, 121], [435, 122]], [[454, -108], [455, -60], [456, -20], [456, 40], [458, 104]], [[437, 10], [456, 8]], [[456, -100], [438, -108]], [[458, 100], [437, 96]],
  // 匠人頂
  [[465.6, -8], [465.4, 0], [465.6, 2.5]], [[466, 0], [473, 0]], // 匠人頂觀景口
  [[486, -104], [483, -60], [483, -24]], [[483, 24], [484, 60], [486, 104]], [[466, 34], [480, 22]], [[465, -57], [482, -50]], [[469, 70], [484, 66]], [[468, -74], [483, -72]],
];

export function makePlan(W2, base) { // base＝原 M10.SOL 裡要沿用的量體（工坊街、岩肩、墩）
  const { cityFloor, caveHW, caveCeil, frontBase, CITY } = W2, R = mulberry(SEED), rr = (a, b) => a + (b - a) * R(), pick = (a) => a[Math.floor(R() * a.length) % a.length];
  // ================================================================ 高度
  const regions = RG0.map(([id, y, name, P]) => ({ id, y, name, P, bb: [Math.min(...P.map((p) => p[0])), Math.max(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[1]))] })).sort((a, b) => b.y - a.y);
  const stairs = STAIRS.map((s) => { const P = s.path, h = s.w / 2 + 0.01; return { ...s, bb: [Math.min(...P.map((p) => p[0])) - h, Math.max(...P.map((p) => p[0])) + h, Math.min(...P.map((p) => p[1])) - h, Math.max(...P.map((p) => p[1])) + h] }; });
  const regionAt = (u, v) => { for (const r of regions) if (u >= r.bb[0] && u <= r.bb[1] && v >= r.bb[2] && v <= r.bb[3] && inPoly(u, v, r.P)) return r; return regions[regions.length - 1]; };
  const stairY = (s, u, v) => { if (u < s.bb[0] || u > s.bb[1] || v < s.bb[2] || v > s.bb[3]) return null; let y = null; for (let i = 1; i < s.path.length; i++) { const a = s.path[i - 1], b = s.path[i], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z), t = ((u - a[0]) * x + (v - a[1]) * z) / l, d = Math.abs(-(u - a[0]) * z + (v - a[1]) * x) / l; if (t < 0 || t > l || d > s.w / 2) continue; const q = a[2] + ((b[2] - a[2]) * t) / l; if (y === null || q > y) y = q; } return y; };
  const SG = new Map(); for (const s of stairs) for (let a = Math.floor(s.bb[0] / 12); a <= Math.floor(s.bb[1] / 12); a++) for (let b = Math.floor(s.bb[2] / 12); b <= Math.floor(s.bb[3] / 12); b++) { const k = a * 1000 + b; if (!SG.has(k)) SG.set(k, []); SG.get(k).push(s); }
  const stairAt = (u, v) => { const l = SG.get(Math.floor(u / 12) * 1000 + Math.floor(v / 12)); let best = null; if (l) for (const s of l) { const y = stairY(s, u, v); if (y !== null && (!best || y > best[1])) best = [s, y]; } return best; };
  const baseY = (u, v) => (u < 250 ? cityFloor(u) : regionAt(u, v).y);
  const ground = (u, v) => { if (u < 250) return cityFloor(u); const y = regionAt(u, v).y, s = stairAt(u, v); return s && s[1] > y ? s[1] : y; };
  // 岩面以內的可走半寬：洞壁網格每 10 m 一環取直線，再退 1.5 m
  const NS = []; for (let u = 250; u <= 510; u += 10) NS.push(u); NS.push(516, 520);
  const half = (u) => { let i = 0; while (i < NS.length - 2 && NS[i + 1] < u) i++; const t = Math.max(0, Math.min(1, (u - NS[i]) / (NS[i + 1] - NS[i]))), h = Math.min(caveHW(u), caveHW(NS[i]) * (1 - t) + caveHW(NS[i + 1]) * t); return h * 0.9955 - 1.5; };
  const UB = 502; // 洞底岩壁自 u 504 起收圓，可走到 502
  const ceil = (u, v) => (u < 253 ? Math.min(frontBase(v), caveCeil(u, v)) : caveCeil(u, v));
  const clearance = (u, v) => ceil(u, v) - ground(u, v), MINH = 6;

  // ================================================================ 街道與巷弄
  const streets = ST0.map(([name, h, P]) => ({ name, h, P: smooth(P), clear: h === 4 ? MAIN.clear : h + 0.4 }));
  const inRect = (u, v, r, m = 0) => u > r[0] - m && u < r[1] + m && v > r[2] - m && v < r[3] + m;
  const inSq = (u, v, m = 0) => SQUARES.some((q) => (q.r ? inRect(u, v, q.r, m) : Math.hypot(u - q.c[0], v - q.c[1]) < q.rad + m));
  const nMain = streets.length;
  for (let k = 0; k < 900 && streets.length < nMain + 40; k++) { // 巷弄：由次要街岔出；能接到下一條街就接通，否則為 18–34 m 的死巷
    const S = streets[1 + Math.floor(R() * 10)], i = 2 + Math.floor(R() * (S.P.length - 4)), a = S.P[i], b = S.P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, sd = R() < 0.5 ? 1 : -1, n = [(-(b[1] - a[1]) / l) * sd, ((b[0] - a[0]) / l) * sd], bend = rr(-0.16, 0.16), stop = rr(18, 34), P = [a.slice()];
    if (streets.some((T) => T.alley && Math.hypot(T.P[0][0] - a[0], T.P[0][1] - a[1]) < 15)) continue;
    let ok = true, thru = false, dx = n[0], dy = n[1], q = a;
    for (let s = 0; s < 60 && ok && !thru; s += 3) {
      const c = Math.cos(bend * 0.22 * Math.sin(s / 9 + k)), sn = Math.sin(bend * 0.22 * Math.sin(s / 9 + k)); [dx, dy] = [dx * c - dy * sn, dx * sn + dy * c]; q = [q[0] + dx * 3, q[1] + dy * 3]; P.push(q);
      if (q[0] < 12 || q[0] > 244 || Math.abs(q[1]) > 238 || inRect(q[0], q[1], M13R, 4) || inSq(q[0], q[1], 3) || PIER.some((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 3)) ok = false;
      for (const T of streets) { if (T === S) continue; const d = lineD(q[0], q[1], T.P); if (d < T.h + 1.4) { if (s > 14 && !T.alley && T.h < 4) { thru = true; break; } ok = false; break; } if (s > 6 && d < 8 && T.alley) { ok = false; break; } }
      if (s > 10 && lineD(q[0], q[1], S.P) < 9) ok = false;
      if (ok && !thru && s > stop && R() < 0.35) break;
    }
    if (!ok || P.length < 7) continue;
    streets.push({ name: `巷弄 ${streets.length - nMain + 1}`, h: 1.2, P, alley: true, thru, clear: 1.65 });
  }
  const lanes = LN0.map((P) => ({ h: 1.5, P: smooth(P, 4), clear: 1.7 })); lanes.push({ h: 1.5, P: [[414.5, 0], [436, 0], [459, 0]], clear: 5 }); // 上台中軸小街（定案圖的正中直路）：兼作匠人頂回望洞口的視線走廊

  // ---------------------------------------------------------------- 淨空點（每 1 m 一點，半徑＝建物線）；建物外框到點的距離必須 ≥ 半徑
  const CG = new Map(), cg = (u, v) => Math.floor(u / 10) * 4096 + Math.floor((v + 300) / 10);
  const keep = (u, v, r) => { const k = cg(u, v); if (!CG.has(k)) CG.set(k, []); CG.get(k).push([u, v, r]); };
  for (const s of [...streets, ...lanes]) for (const p of resample(s.P, 1)) keep(p[0], p[1], s.clear);
  for (let i = 1; i < AQ.length; i++) for (const p of resample([AQ[i - 1], AQ[i]], 1)) keep(p[0], p[1], 2.6); // 引水道正下方留成窄巷
  for (const s of stairs) { const P = s.path, a = P[0], b = P[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], hw = s.w / 2; // 梯腳前、梯頂後各留 2.4 m；側面梯腳 2 m 內可進出
    for (const e of [-0.4, 0.8, 2]) for (let o = -hw; o <= hw + 0.01; o += Math.max(0.8, hw / 6)) keep(a[0] - t[0] * e - t[1] * o, a[1] - t[1] * e + t[0] * o, 1.0);
    if (s.perp) for (const e of [0.4, 1.6, 2.4]) for (let o = -hw; o <= hw + 0.01; o += Math.max(0.8, hw / 6)) keep(b[0] + t[0] * e - t[1] * o, b[1] + t[1] * e + t[0] * o, 0.9);
    else { const c = [(P[1][0] + P[2][0]) / 2, (P[1][1] + P[2][1]) / 2]; for (const sd of [-1, 1]) for (const e of [hw + 0.8, hw + 2, hw + 3]) for (const o of [-1.2, 0, 1.2]) { const q = [c[0] - t[1] * e * sd + t[0] * o, c[1] + t[0] * e * sd + t[1] * o]; if (Math.abs(baseY(q[0], q[1]) - s.y1) < 0.1) keep(q[0], q[1], 0.9); } } }

  // ================================================================ 建物
  const lots = [], LG = new Map(), lgk = (a, b) => a * 256 + b;
  const cornersOf = (c, t, w, d, m = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [c[0] + t[0] * a * (w / 2 + m) - t[1] * b * (d / 2 + m), c[1] + t[1] * a * (w / 2 + m) + t[0] * b * (d / 2 + m)]);
  const localD = (L, u, v) => { const x = u - L.c[0], y = v - L.c[1], a = Math.abs(x * L.t[0] + y * L.t[1]) - L.w / 2, b = Math.abs(-x * L.t[1] + y * L.t[0]) - L.d / 2; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(0, Math.max(a, b)); };
  const sat = (A, B, gap) => { for (const [P, t] of [[A, A.t], [B, B.t]]) for (const ax of [t, [-t[1], t[0]]]) { const pr = (L) => { const c = L.c[0] * ax[0] + L.c[1] * ax[1], r = (Math.abs(L.t[0] * ax[0] + L.t[1] * ax[1]) * L.w + Math.abs(-L.t[1] * ax[0] + L.t[0] * ax[1]) * L.d) / 2; return [c, r]; }; const [c0, r0] = pr(A), [c1, r1] = pr(B); if (Math.abs(c0 - c1) > r0 + r1 + gap) return false; } return true; };
  const near = (L, f) => { const r = Math.hypot(L.w, L.d) / 2 + 1, seen = new Set(); for (let a = Math.floor((L.c[0] - r) / 16); a <= Math.floor((L.c[0] + r) / 16); a++) for (let b = Math.floor((L.c[1] - r + 320) / 16); b <= Math.floor((L.c[1] + r + 320) / 16); b++) for (const o of LG.get(lgk(a, b)) || []) if (!seen.has(o)) { seen.add(o); if (f(o)) return true; } return false; };
  const index = (L) => { const r = Math.hypot(L.w, L.d) / 2 + 0.5; for (let a = Math.floor((L.c[0] - r) / 16); a <= Math.floor((L.c[0] + r) / 16); a++) for (let b = Math.floor((L.c[1] - r + 320) / 16); b <= Math.floor((L.c[1] + r + 320) / 16); b++) { const k = lgk(a, b); if (!LG.has(k)) LG.set(k, []); LG.get(k).push(L); } };
  const AX = [1, 0], fixed = base.filter((s) => s.kind !== 'tree').map((s) => ({ c: [(s.u0 + s.u1) / 2, (s.v0 + s.v1) / 2], t: AX, w: s.u1 - s.u0, d: s.v1 - s.v0, fixed: true, id: s.id }));
  for (const f of fixed) index(f);
  function free(L, o = {}) { // 能不能蓋：不撞屋、不壓街道廣場階梯、同一高度、不出城牆與洞壁
    const cave = L.c[0] > 250, C = cornersOf(L.c, L.t, L.w, L.d), r = Math.hypot(L.w, L.d) / 2;
    if (!cave) { for (const p of C) if (p[0] < 9 || p[0] > 247.5 || Math.abs(p[1]) > 244.5 || inRect(p[0], p[1], M13R)) return false; if (inRect(L.c[0], L.c[1], M13R)) return false;
      for (const q of SQUARES) { if (q.r) { if (sat(L, { c: [(q.r[0] + q.r[1]) / 2, (q.r[2] + q.r[3]) / 2], t: AX, w: q.r[1] - q.r[0], d: q.r[3] - q.r[2] }, q.pool ? 2.4 : 0.6)) return false; } else if (localD(L, q.c[0], q.c[1]) < q.rad + 0.4) return false; } }
    else { const y = regionAt(L.c[0], L.c[1]).y; L.g = y; const m = cornersOf(L.c, L.t, L.w, L.d, 0.12), E = []; for (let i = 0; i < 4; i++) { const a = m[i], b = m[(i + 1) % 4], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.6); for (let j = 0; j < n; j++) E.push([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]); }
      for (const p of E) { if (p[0] < 252 || p[0] > UB || Math.abs(p[1]) > half(p[0]) + 0.6) return false; if (Math.abs(ground(p[0], p[1]) - y) > 0.01) return false; if (ceil(p[0], p[1]) - y < (o.top || 9) + 8.5) return false; }
      for (const q of COURTS) for (const p of E) if (((p[0] - q.c[0]) / (q.ru + 0.6)) ** 2 + ((p[1] - q.c[1]) / (q.rv + 0.6)) ** 2 < 1) return false; }
    for (let a = Math.floor((L.c[0] - r - 7) / 10); a <= Math.floor((L.c[0] + r + 7) / 10); a++) for (let b = Math.floor((L.c[1] - r - 7 + 300) / 10); b <= Math.floor((L.c[1] + r + 7 + 300) / 10); b++) for (const k of CG.get(a * 4096 + b) || []) if (localD(L, k[0], k[1]) < k[2]) return false;
    return !near(L, (O) => sat(L, O, O.fixed ? 1.1 : o.gap ?? 0.3));
  }
  let nid = 0;
  const add = (L, o) => { Object.assign(L, { id: o.id || `p${nid++}`, zone: 'plain', kind: 'house', fl: 2, tag: '' }, o); if (L.g === undefined || L.c[0] < 250) { const f = [L.c[0] + L.t[1] * L.d * 0.5, L.c[1] - L.t[0] * L.d * 0.5]; L.g = cityFloor(L.c[0]) * 0.4 + cityFloor(f[0]) * 0.6; } L.front = [L.c[0] + L.t[1] * (L.d / 2), L.c[1] - L.t[0] * (L.d / 2)]; L.out = [L.t[1], -L.t[0]]; lots.push(L); index(L); return L; };
  // 局部框：t＝沿正面；深度方向 (−t1, t0) 一律背向街道，所以正面是局部 −b 側
  const face = (c, nu, nv, w, d) => { const l = Math.hypot(nu, nv) || 1; return { c, t: [nv / l, -nu / l], w, d }; }; // (nu, nv)＝背向街道的方向

  // ---- 1 指定建築（地標）：在目標附近找第一個放得下、面朝指定點的位置
  const NAMED = [ // [id, 名稱, 目標 u, v, 面朝 u, v, 寬, 深, 牆高, 屋頂]
    ['guild', '冒險者公會', 84, -17, 88, 3, 24, 15, 11.5, 3], ['hall', '市政廳', 182, 15, 180, -5, 28, 20, 12, 3], ['chapel', '禮拜堂', 214, -141, 200, -150, 11, 17, 10, 4], ['belfry', '鐘塔', 211, -160, 200, -150, 7, 7, 21, 5], ['bath', '浴場', 82, -72, 62, -72, 22, 16, 7, 2.5],
    ['inn', '旅館', 104, 78, 122, 62, 18, 11, 9, 2.6], ['tavern', '酒館', 140, 78, 126, 62, 14, 10, 7.5, 2.6], ['ware1', '倉庫（集散）', 34, 60, 52, 60, 20, 11, 8, 3], ['ware2', '倉庫', 30, 120, 46, 122, 26, 13, 8, 3], ['ware3', '車馬行', 64, 118, 48, 122, 22, 12, 6.5, 2.8], ['ware4', '倉庫', 66, 190, 48, 190, 24, 13, 8, 3],
    ['vault', '公會石室', 325, -56, 312, -40, 13, 11, 8, 2], ['antique', '古物店', 296, 60, 304, 44, 12, 9, 6.6, 1.8], ['library', '圖書館', 402, 92, 384, 96, 20, 12, 9, 2.4], ['rubbing', '拓本坊', 403, 46, 384, 46, 15, 10, 6.4, 2], ['institute', '研究院', 447, 72, 437, 62, 18, 11, 9, 2.4], ['restore', '修復坊', 426, 78, 437, 76, 14, 9, 6.4, 2.2],
    ['craft1', '大鍛冶場', 424, -76, 437, -72, 16, 9.5, 7, 2.6], ['craft2', '鍛冶場', 451, -78, 440, -74, 13, 9, 6.4, 2.4], ['craft3', '挖掘工坊', 492, -40, 483, -36, 14, 9, 6.6, 2.4], ['craft4', '挖掘工坊', 492, 44, 484, 40, 13, 9, 6.4, 2.4], ['inn2', '洞內旅館', 334, -58, 341, -58, 14, 9, 8.6, 1.8], ['gear', '武器店', 368, -74, 380, -74, 13, 8, 7, 1.8],
  ];
  const missing = [];
  for (const [id, name, u, v, fu, fv, w, d, h, roof] of NAMED) {
    let best = null; for (let r = 0; r < 26 && !best; r += 1) for (let k = 0; k < (r ? 14 : 1) && !best; k++) { const a = (k / 14) * 6.2832 + r, c = [u + r * Math.cos(a), v + r * Math.sin(a)]; let bs = 1e9, bt = null; const S = c[0] < 250 ? streets : lanes; for (const s of S) if (!s.alley) for (let i = 1; i < s.P.length; i++) { const e = segD(c[0], c[1], s.P[i - 1], s.P[i])[0]; if (e < bs) { bs = e; bt = [s.P[i - 1], s.P[i]]; } }
      const T = [bt[1][0] - bt[0][0], bt[1][1] - bt[0][1]], l = Math.hypot(...T); let n = [-T[1] / l, T[0] / l]; if ((c[0] - fu) * n[0] + (c[1] - fv) * n[1] < 0) n = [-n[0], -n[1]]; if (bs > d / 2 + 13) n = [c[0] - fu, c[1] - fv];
      const L = face(c, n[0], n[1], w, d); if (free(L, { gap: 0.8, top: h + roof })) best = L; }
    if (best) add(best, { id, name, kind: 'named', zone: best.c[0] < 250 ? 'plain' : regionAt(...best.c).id, h, roof, tag: 'named' }); else missing.push(id);
  }

  // ---- 2 擋牆腳的多層屋：背靠擋牆蓋在低的一側，樓層一路疊到接近上一台的地面
  const edges = []; // 高台邊：[a, b, 法線（朝低側）, 高差]
  for (const r of regions) { if (r.id === 'F') continue; const n = r.P.length; let A = 0; for (let i = 0; i < n; i++) { const p = r.P[i], q = r.P[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; }
    for (let i = 0; i < n; i++) { const a = r.P[i], b = r.P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.1) continue; const s = A > 0 ? 1 : -1, nu = ((b[1] - a[1]) / l) * s, nv = (-(b[0] - a[0]) / l) * s; edges.push({ r, a, b, l, n: [nu, nv] }); } }
  const cliffH = (e, s) => { const u = e.a[0] + ((e.b[0] - e.a[0]) * s) / e.l, v = e.a[1] + ((e.b[1] - e.a[1]) * s) / e.l; if (regionAt(u - e.n[0] * 0.3, v - e.n[1] * 0.3) !== e.r) return 0; return e.r.y - regionAt(u + e.n[0] * 0.3, v + e.n[1] * 0.3).y; };
  const caveKind = (id, v) => (id === 'B' || id === 'B1' || id === 'B2' ? (Math.abs(v) < 150 ? 0.5 : 0.2) : id[0] === 'C' ? 0.3 : id === 'D' ? 0.35 : id === 'M0' || id === 'ML' || id === 'MR' ? 0.4 : id[0] === 'A' ? 0.4 : 0.22);
  for (const e of edges) { let s = 0.6 + 2 * R(), run = 3 + Math.floor(R() * 5);
    while (s < e.l - 4) { const w = rr(5.4, 8.8), d = rr(5, 6.8), m = s + w / 2, H = cliffH(e, m); if (m + w / 2 > e.l + 0.5) break; if (H < 5) { s += 1.5; continue; }
      const c = [e.a[0] + ((e.b[0] - e.a[0]) * m) / e.l + e.n[0] * (d / 2 + 0.35), e.a[1] + ((e.b[1] - e.a[1]) * m) / e.l + e.n[1] * (d / 2 + 0.35)], L = face(c, -e.n[0], -e.n[1], w, d), q = R(); let h = Math.min(15.4, q < 0.5 ? H - rr(1.2, 1.9) : q < 0.72 ? H + rr(1.6, 3.2) : rr(5.6, Math.max(6, H - 2.5)));
      if ((e.r.id === 'D' || e.r.id === 'C') && Math.abs(c[1]) < 34) h = Math.min(h, H - 4.2); // 匠人頂回望洞口的視線走廊：城軸兩側壓低
      if (h > 4.4 && free(L, { gap: 0.15, top: h + 2 })) { const id = regionAt(...c).id; add(L, { zone: id, kind: h < 9 && R() < caveKind(id, c[1]) ? 'shop' : 'house', h, fl: Math.round(h / 2.9), roof: 1.6, terrace: R() < 0.72 && !((e.r.id === 'D' || e.r.id === 'C') && Math.abs(c[1]) < 34), tag: 'cliff' }); s = m + w / 2 + rr(0.2, 0.7); if (--run <= 0) { s += rr(2.6, 6.5); run = 3 + Math.floor(R() * 5); } } else s += 1.2; } }

  // ---- 3 沿街成排：第一排貼街，後排往外找最近的空位（緊貼前一排），每 3–6 棟留一道 2.2 m 左右的防火巷
  function rows(P, o) {
    const RP = resample(P, 1), n = RP.length;
    for (const sd of R() < 0.5 ? [1, -1] : [-1, 1]) { const cuts = []; for (let s = rr(14, 34); s < n; s += rr(20, 42)) cuts.push([s, s + rr(2.2, 2.8)]);
      for (let row = 0; row < o.rows; row++) { let s = 0.4 + R() * 1.5; while (s < n - 2) {
        const w = rr(o.w[0], o.w[1]) * (row ? 0.95 : 1), d = rr(o.d[0], o.d[1]), m = s + w / 2, i = Math.min(n - 1, Math.round(m)); if (m > n + 1) break;
        const cut = cuts.find((q) => s < q[1] && s + w > q[0]); if (cut) { s = cut[1]; continue; }
        const a = RP[Math.max(0, i - 2)], b = RP[Math.min(n - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nu = (-(b[1] - a[1]) / l) * sd, nv = ((b[0] - a[0]) / l) * sd, ja = row ? rr(-0.07, 0.07) : rr(-0.02, 0.02), c0 = Math.cos(ja), s0 = Math.sin(ja), mu = nu * c0 - nv * s0, mv = nu * s0 + nv * c0;
        let hit = null; const o0 = o.clear + d / 2 + (row ? row * (o.d[0] + 0.4) - 1 : rr(0, 0.35)), o1 = row ? o0 + 7 : o0 + 0.8, h = o.h(row), roof = rr(1.7, 2.5);
        if (!(row && R() < o.skip[row - 1])) for (let f = o0; f <= o1 && !hit; f += 0.35) { const L = face([RP[i][0] + nu * f, RP[i][1] + nv * f], mu, mv, w, d); if (free(L, { gap: o.gap ?? 0.3, top: h + roof })) hit = L; }
        if (hit) { const cave = hit.c[0] > 250, low = hit.c[0] > 412 && hit.c[0] < 466 && Math.abs(hit.c[1]) < 26, id = cave ? regionAt(...hit.c).id : 'plain'; add(hit, { zone: id, kind: R() < o.shop(row, id, hit.c[1]) ? 'shop' : 'house', h: low ? Math.min(h, 5.8) : h, fl: Math.round(((low ? Math.min(h, 5.8) : h) + 0.4) / 3.1), roof, terrace: cave && R() < 0.42 && !low, tag: o.tag, row }); s = m + w / 2 + rr(0.3, 0.75); } else s += 1.1; } } }
  }
  const h2 = () => rr(5.7, 7.1), h3 = () => rr(8.5, 9.7);
  rows(streets[0].P, { rows: 3, skip: [0.12, 0.5], w: [8, 12.5], d: [8.5, 11.5], clear: MAIN.clear, h: (r) => (r ? h2() : R() < 0.45 ? h3() : h2()), shop: (r) => (r ? 0.05 : 0.82), tag: 'main' });
  for (const s of streets.slice(1, nMain)) rows(s.P, { rows: 3, skip: [0.14, 0.55], w: [6.6, 10.6], d: [7, 9.8], clear: s.clear, h: (r) => (R() < 0.13 ? h3() : h2()), shop: (r) => (r ? 0 : s.name === '市場街' || s.name === '市場縱街' ? 0.3 : 0.08), tag: 'street' });
  for (const s of streets.slice(nMain)) rows(s.P, { rows: 2, skip: [0.35], w: [6, 9], d: [6.4, 8.6], clear: s.clear, h: () => h2(), shop: () => 0, tag: 'alley' });
  for (const q of SQUARES) if (q.c) { const P = []; for (let k = 0; k <= 24; k++) P.push([q.c[0] + q.rad * Math.cos(k * 0.2618), q.c[1] + q.rad * Math.sin(k * 0.2618)]); rows(P, { rows: 1, w: [6, 9], d: [6.5, 8.5], clear: 0.5, h: h2, shop: () => 0.35, tag: 'square' }); }
  { const g = SQUARES[0].r; for (const P of [[[g[1] - 1, g[3]], [g[0] + 3, g[3]]], [[12, -33], [12, -92]], [[59, -86], [14, -86]]]) rows(P, { rows: 2, skip: [0.3], w: [6.5, 9.5], d: [7, 9], clear: 0.9, h: h2, shop: (r) => (r ? 0 : 0.4), tag: 'square' }); }
  rows([[250.6 - 4, -196], [246.6, 215]], { rows: 1, w: [5.6, 8], d: [5, 5.6], clear: -5.4, h: h2, shop: () => 0, tag: 'fill' });
  for (const s of lanes) rows(s.P, { rows: 3, skip: [0.16, 0.55], w: [5.8, 9.4], d: [5.6, 8], clear: s.clear, h: (r) => (R() < 0.22 ? h3() : rr(5.2, 6.8)), shop: (r, id, v) => (r ? 0.04 : caveKind(id, v) * 1.5), tag: 'lane', gap: 0.25 });
  for (const q of COURTS) { const P = []; for (let k = 0; k <= 40; k++) P.push([q.c[0] + (q.ru + 0.7) * Math.cos(k * 0.15708), q.c[1] + (q.rv + 0.7) * Math.sin(k * 0.15708)]); rows(P, { rows: 1, w: [5.6, 8], d: [5.4, 7], clear: 0.4, h: () => rr(5.6, 7), shop: () => 0.55, tag: 'court' }); }
  // ---- 4 補空：剩下夠大的空地沿最近街道的方向補屋（只補背街，不貼街）
  for (const [u0, u1, S, sz] of [[12, 247, streets, [5.6, 7.6]], [262, 500, lanes, [5, 6.8]]]) for (let u = u0; u < u1; u += 3.1) for (let v = -243; v < 243; v += 3.1) { const c = [u + rr(-1, 1), v + rr(-1, 1)]; if (u < 250 && inRect(c[0], c[1], M13R)) continue; let bs = 1e9, bt = null; for (const s of S) for (let i = 1; i < s.P.length; i += 2) { const e = segD(c[0], c[1], s.P[i - 1], s.P[i])[0]; if (e < bs) { bs = e; bt = [s.P[i - 1], s.P[i]]; } }
    const w = rr(...sz), d = rr(...sz), T = [bt[1][0] - bt[0][0], bt[1][1] - bt[0][1]], l = Math.hypot(...T) || 1; let n = [-T[1] / l, T[0] / l]; const mid = [(bt[0][0] + bt[1][0]) / 2, (bt[0][1] + bt[1][1]) / 2]; if ((c[0] - mid[0]) * n[0] + (c[1] - mid[1]) * n[1] < 0) n = [-n[0], -n[1]]; const L = face(c, n[0], n[1], w, d), h = rr(5.4, 6.8); if (R() < 0.55 && free(L, { gap: 0.7, top: h + 2 })) add(L, { zone: u < 250 ? 'plain' : regionAt(...c).id, kind: 'house', h, fl: 2, roof: rr(1.7, 2.3), terrace: u > 250 && R() < 0.4, tag: 'infill' }); }

  // ---- 5 相鄰面標記：緊貼鄰棟的牆不開窗（省面數，也不會有窗對牆）
  for (const L of lots) { L.mask = 0; for (let sd = 0; sd < 4; sd++) { const [x, y] = [[-1, 0], [1, 0], [0, -1], [0, 1]][sd], r = 1.1; if (sd === 2) continue; const k = [-0.3, 0.3].map((o) => { const a = x ? x * (L.w / 2 + r) : o * L.w, b = y ? y * (L.d / 2 + r) : o * L.d; return [L.c[0] + L.t[0] * a - L.t[1] * b, L.c[1] + L.t[1] * a + L.t[0] * b]; }); if (k.every((p) => near(L, (O) => O !== L && localD(O, p[0], p[1]) < 0.35)) || (L.tag === 'cliff' && sd === 3)) L.mask |= 1 << sd; } }
  for (const L of lots) { const C = cornersOf(L.c, L.t, L.w, L.d); L.u0 = Math.min(...C.map((p) => p[0])); L.u1 = Math.max(...C.map((p) => p[0])); L.v0 = Math.min(...C.map((p) => p[1])); L.v1 = Math.max(...C.map((p) => p[1])); }

  // ================================================================ 識別物與樹（公共空間先留空，只放最少量）
  const trees = [], props = [];
  const tree = (u, v, h, tone) => trees.push({ u, v, h, tone, g: ground(u, v) });
  tree(201.5, -147.5, 13, 0.9); tree(194.5, 123.5, 12.5, 0.7); // 樹蔭廣場各一棵大樹
  const P0 = (kind, u, v, rot = 0, r = 1.2, o = {}) => props.push({ kind, u, v, rot, r, g: ground(u, v), ...o });
  P0('well', 115, -103.5, 0.3, 1.9); P0('stall', 118, 66, 0.4, 0, { s: 0 }); P0('stall', 129, 68, -0.5, 0, { s: 1 }); P0('stall', 131, 54.5, 0.9, 0, { s: 2 }); P0('stall', 117.5, 52, -0.8, 0, { s: 3 });
  P0('forge', 441, -66, 0.2, 1.7); P0('anvil', 438.2, -63.5, 0.5, 0.7); P0('trough', 437.6, -69.4, 1.2, 1.0); P0('shaft', 486.5, 0, 0, 2.6); P0('obelisk', 318, 0, 0, 2.1);
  for (const [u, v, a] of [[196.5, -155.5, 0.7], [191.6, 116.8, -0.6], [109, -108.5, 0.8], [221, -12.5, 0.4], [221, 12.5, -0.4], [290, -30, 0.9], [290, 30, -0.9], [385, -30, 1.57], [385, 30, 1.57]]) P0('bench', u, v, a, 0.8);
  // 燈：主道兩側人行帶、次要街建物牆角、洞內平台與梯口
  const lamps = [], lampAt = (u, v, o = {}) => { if (near({ c: [u, v], t: AX, w: 0.7, d: 0.7 }, (O) => localD(O, u, v) < 0.5)) return false; if (u > 250 && (Math.abs(ground(u + 0.8, v) - ground(u, v)) + Math.abs(ground(u - 0.8, v) - ground(u, v)) + Math.abs(ground(u, v + 0.8) - ground(u, v)) + Math.abs(ground(u, v - 0.8) - ground(u, v)) > 0.05)) return false; lamps.push({ u, v, g: ground(u, v), h: 3.3, ...o }); return true; };
  for (const sd of [-1, 1]) { const P = resample(streets[0].P, 1); for (let i = 66 + (sd > 0 ? 7 : 0); i < P.length - 24; i += Math.round(rr(17, 25))) { const a = P[i - 1], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); lampAt(P[i][0] - ((b[1] - a[1]) / l) * 4.9 * sd, P[i][1] + ((b[0] - a[0]) / l) * 4.9 * sd, { h: 3.6, main: true }); } }
  for (const s of streets.slice(1, nMain)) { const P = resample(s.P, 1); let sd = 1; for (let i = 9; i < P.length - 4; i += Math.round(rr(20, 32))) { const a = P[i - 1], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), q = [P[i][0] - ((b[1] - a[1]) / l) * (s.h - 0.1) * sd, P[i][1] + ((b[0] - a[0]) / l) * (s.h - 0.1) * sd]; if (!inRect(q[0], q[1], M13R) && !inSq(q[0], q[1], -1)) lampAt(q[0], q[1]); sd = -sd; } }
  for (const s of lanes) { const P = resample(s.P, 1); let sd = 1; for (let i = 5; i < P.length - 2; i += Math.round(rr(15, 24))) { const a = P[i - 1], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = [P[i][0] - ((b[1] - a[1]) / l) * 1.35 * sd, P[i][1] + ((b[0] - a[0]) / l) * 1.35 * sd]; if (!COURTS.some((c) => ((q[0] - c.c[0]) / c.ru) ** 2 + ((q[1] - c.c[1]) / c.rv) ** 2 < 0.9)) lampAt(q[0], q[1]); sd = -sd; } }
  for (const q of COURTS) { const n = Math.max(6, Math.round((q.ru + q.rv) / 7)); for (let k = 0; k < n; k++) { const a = ((k + 0.5) / n) * 6.2832; lampAt(q.c[0] + q.ru * 0.95 * Math.cos(a), q.c[1] + q.rv * 0.95 * Math.sin(a)); } }

  // ================================================================ 碰撞
  const PG = new Map(); for (const p of [...props.filter((p) => p.r).map((p) => [p.u, p.v, p.r + 0.35]), ...props.filter((p) => p.kind === 'stall').flatMap((p) => [-0.8, 0.8].map((o) => [p.u + Math.cos(p.rot) * o, p.v + Math.sin(p.rot) * o, 1.55])), ...trees.map((t) => [t.u, t.v, 1.1]), ...lamps.map((l) => [l.u, l.v, 0.32])]) for (let a = Math.floor((p[0] - 4) / 16); a <= Math.floor((p[0] + 4) / 16); a++) for (let b = Math.floor((p[1] - 4 + 320) / 16); b <= Math.floor((p[1] + 4 + 320) / 16); b++) { const k = lgk(a, b); if (!PG.has(k)) PG.set(k, []); PG.get(k).push(p); }
  const lotAt = (u, v, pad = 0.4) => { for (const L of LG.get(lgk(Math.floor(u / 16), Math.floor((v + 320) / 16))) || []) { const x = u - L.c[0], y = v - L.c[1]; if (Math.abs(x * L.t[0] + y * L.t[1]) < L.w / 2 + pad && Math.abs(-x * L.t[1] + y * L.t[0]) < L.d / 2 + pad) return L; } return null; };
  const propAt = (u, v) => { for (const p of PG.get(lgk(Math.floor(u / 16), Math.floor((v + 320) / 16))) || []) if (Math.hypot(u - p[0], v - p[1]) < p[2]) return true; return false; };

  const nP = lots.filter((L) => L.zone === 'plain').length;
  return { streets, lanes, nMain, squares: SQUARES, courts: COURTS, regions, stairs, edges, lots, fixed, trees, props, lamps, missing, ground, baseY, regionAt, stairAt, half, UB, ceil, clearance, MINH, lotAt, propAt, localD, cornersOf, sat, cliffH, resample, inSq, inRect, stat: { lots: lots.length, plain: nP, cave: lots.length - nP, shops: lots.filter((L) => L.kind === 'shop').length, named: lots.filter((L) => L.kind === 'named').length, alleys: streets.length - nMain, thru: streets.filter((s) => s.thru).length, lamps: lamps.length, missing } };
}
