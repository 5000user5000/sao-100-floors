// AI-assisted（Claude Code）· 第 38 層 M3a 全層立體地形圖：世界數學與單一地標清單（不依賴 three）。
// 與 M1／M2 同一個世界：x 東、n 北、y 上，1 單位 = 1 m，零點 = 西南寬河段常水面；three 內為 (x, y, −n)。
// 只 import m1-world／m2-world。不載入 m1.js、m1-build、m2-build：不會追加 BUILD_STEPS，也不會啟動第二個 render loop。
// 本檔在 EXT.height 外再包一層（只在載入本檔的頁面生效，m1.html／m2.html 不受影響）：
// 稜後湖、古代採石場、風蝕孤台、高原村凹地四處粗塑形。M1／M2 已驗收的路面、視點與城區不在塑形範圍內（?qa=1 逐點比對）。
// 未建地點全部是「可調占位」，按地形落地，不是正式設定。區域相對高度（A2 §05 以城區地面為零）只在這裡換算一次：+12 m。
import * as W1 from './m1-world.js';
import * as W2 from './m2-world.js';

const { EXT, R, G, ss, lerp, clamp, fbm, spline, fromG, fromW, BRIDGE, RIVER, WPATH, EPATH, height } = W1;
const { fromC, M2PATH } = W2;
export const CITY_DATUM = W2.PLAIN_Y; // 城區地面高出世界零點的差值（暫 +12）

// ---- M3 粗塑形（占位）
export const LAKE = { x: -2700, n: 800, a: 210, b: 150, y: 65 + CITY_DATUM, isle: [-2715, 792], isleR: 36, isleTop: 84, roof: 100 + CITY_DATUM };
export const QUARRY = { x: 1250, n: -1500, rTop: 260, rFloor: 105, floor: 75 + CITY_DATUM, benches: 5 };
export const MESA = { x: -1850, n: -2100, rTop: 95, rBase: 175, top: 210 + CITY_DATUM };
export const HAMLET = { x: 350, n: -1650, r: 120, y: 130 + CITY_DATUM };
export const POROS = [40, 350];
export const lakeRR = (x, n) => 180 * Math.hypot((x - LAKE.x) / LAKE.a, (n - LAKE.n) / LAKE.b); // 等效半徑：< 180 為水面
const mesaD = (x, n) => { const ex = x - MESA.x, en = n - MESA.n, th = Math.atan2(en, ex); return Math.hypot(ex, en) / (1 + 0.16 * Math.sin(3 * th + 1) + 0.08 * Math.sin(7 * th)); };
export { mesaD };

function m3Shape(x, n, h) {
  let m = h;
  // 1 稜後湖：林口山北麓的懸谷。湖盆直接取代地表，湖岸外只把低地墊高成緩岸（n ≤ 540 不動，避開洞城）
  if (x < -2000 && n > 540 && n < 1400) {
    const rr = lakeRR(x, n);
    if (rr < 180) {
      m = LAKE.y - 1 - 7 * (1 - (rr / 180) * (rr / 180));
      const di = Math.hypot(x - LAKE.isle[0], n - LAKE.isle[1]);
      if (di < LAKE.isleR + 14) m = Math.max(m, lerp(LAKE.y - 3, LAKE.isleTop, 1 - ss((di - LAKE.isleR * 0.5) / (LAKE.isleR * 0.5 + 14))));
    } else if (rr < 600) {
      const T = LAKE.y + 1.5 + 0.1 * (rr - 180) + (fbm(x / 60, n / 60) - 0.5) * 3;
      if (T > m) m = lerp(m, T, (1 - ss((rr - 330) / 250)) * ss((n - 540) / 70));
    }
  }
  // 2 古代採石場：高原上的階狀露天坑，坑緣沿用原地形高
  if (x > 950 && x < 1550 && n < -1200 && n > -1800) {
    const d = Math.hypot(x - QUARRY.x, n - QUARRY.n);
    if (d < QUARRY.rTop) {
      const t = clamp((d - QUARRY.rFloor) / (QUARRY.rTop - QUARRY.rFloor), 0, 1) * QUARRY.benches, k = Math.floor(t), f = t - k;
      const st = Math.min(1, (k + ss((f - 0.72) / 0.28)) / QUARRY.benches);
      m = Math.min(m, lerp(QUARRY.floor, Math.max(m, QUARRY.floor + 60), st));
    }
  }
  // 3 風蝕孤台：陡壁、平頂與崖錐
  if (x > -2150 && x < -1550 && n < -1800 && n > -2400) {
    const d = mesaD(x, n);
    if (d < MESA.rBase) {
      const cap = MESA.top - 5 * fbm(x / 30, n / 30);
      const talus = 26 * (1 - ss((d - MESA.rTop) / (MESA.rBase - MESA.rTop)));
      m = Math.max(m, lerp(m + talus, cap, 1 - ss((d - MESA.rTop) / 34)));
    }
  }
  // 4 高原村：背風的淺凹地
  const dv = Math.hypot(x - HAMLET.x, n - HAMLET.n);
  if (dv < HAMLET.r + 180) m = lerp(HAMLET.y + (fbm(x / 50, n / 50) - 0.5) * 3, m, ss((dv - HAMLET.r) / 180));
  return m;
}

// ---- 註冊：包在既有 EXT.height（M2）之外，只註冊一次；baseHeight() 可取回未塑形的 M1＋M2 地形供比對
// SHAPE.on：M3 與其後各層（m8-world 的路塹與洞室）共用的塑形開關；baseHeight() 關掉後即為未塑形的 M1＋M2 地形
export const SHAPE = { on: true };
if (!EXT.m3) {
  const prev = EXT.height;
  EXT.height = (x, n, h) => { const b = prev ? prev(x, n, h) : h; return SHAPE.on ? m3Shape(x, n, b) : b; };
  EXT.m3 = true;
}
export function baseHeight(x, n) { SHAPE.on = false; try { return height(x, n); } finally { SHAPE.on = true; } }
// 鳥瞰用地表：洞腹不開口（山體封頂，洞口另以立面表示）。其餘與 height() 相同。
// m8-world 載入後改走 EXT.sealedY（連阿拉克涅洞室一併封頂）；未載入時行為與 M3a 相同。
export const atlasY = (x, n) => (EXT.sealedY ? EXT.sealedY(x, n) : W2.solidY(x, n));

// ---- 四個分區
export const ZONES = [
  { id: 'nw', name: '西北・原始山林', label: [-1150, 1900] },
  { id: 'plain', name: '中西・河谷平原', label: [-700, -420] },
  { id: 'south', name: '南方・高原台地', label: [-250, -2380] },
  { id: 'east', name: '東側・巨構峽谷', label: [2150, 250] },
];
export const ZONE_NAME = Object.fromEntries(ZONES.map((z) => [z.id, z.name]));
const NW_POLY = [[-3700, 380], [-2600, 400], [-2150, 300], [-1800, 330], [-1500, 650], [-900, 900], [-300, 1150], [300, 1500], [500, 3400], [-3700, 3400]];
const southEdge = (x) => -1210 + 180 * Math.sin(x / 650); // 高原北緣坡腳
const eastX = (n) => (n < 700 ? 750 : n < 1500 ? lerp(750, 300, (n - 700) / 800) : lerp(300, 500, (n - 1500) / 1900));
function inPoly(poly, x, n) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > n) !== (b[1] > n) && x < ((b[0] - a[0]) * (n - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
export function zoneOf(x, n) {
  if (inPoly(NW_POLY, x, n)) return 'nw';
  if (n < southEdge(x)) return 'south';
  return x > eastX(n) ? 'east' : 'plain';
}
// 分區界線（畫面上再裁到圓盤內）
export const ZONE_LINES = (() => {
  const nw = [], so = [], ea = [];
  for (let i = 0; i < 8; i++) for (let k = 0; k < 12; k++) nw.push([lerp(NW_POLY[i][0], NW_POLY[i + 1][0], k / 12), lerp(NW_POLY[i][1], NW_POLY[i + 1][1], k / 12)]);
  for (let x = -3150; x <= 3150; x += 50) so.push([x, southEdge(x)]);
  for (let n = southEdge(750); n <= 3150; n += 50) ea.push([eastX(n), n]);
  return [nw, so, ea];
})();

// ---- 單一地標清單
const snapRiver = (x, n) => { const q = RIVER.query(x, n, 900); return [RIVER.at(q, 0), RIVER.at(q, 1), RIVER.at(q, 2)]; };
function bridgeRim() { // 橋中線由外向內穿過圓盤邊界的位置
  const p = BRIDGE.pts;
  for (let i = 0; i < p.length - 1; i++) {
    const r0 = Math.hypot(p[i][0], p[i][1]), r1 = Math.hypot(p[i + 1][0], p[i + 1][1]);
    if (r0 > R && r1 <= R) { const t = (r0 - R) / (r0 - r1); return { i, p: [lerp(p[i][0], p[i + 1][0], t), lerp(p[i][1], p[i + 1][1], t)] }; }
  }
  return { i: 0, p: p[0].slice(0, 2) };
}
export const BRIDGE_RIM = bridgeRim();
const BRIDGE_WEST = BRIDGE.pts[Math.max(0, BRIDGE_RIM.i - 3)];
const FU = snapRiver(170, 200), FD = snapRiver(-1700, -470), BEND = snapRiver(-1390, 150);
const ST = { v1: '已驗收（M1 實走）', v2: '已驗收（M2 實走）', ex: '既有幾何（未實走）', ph: '占位（可調）' };
const lm = (id, name, zone, p, y, kind, src, status, o = {}) => ({ id, name, zone, x: p[0], n: p[1], yDecl: y, kind, src, status, pri: 2, ...o });
// kind：ground＝基準高即地表；water＝水面；deck＝結構樓板（不與地表比對）
const RAW = [
  // 西北・原始山林
  lm('stone-gate', '石門', 'nw', W1.ENTRY20 ? W1.ENTRY20.vp : fromW(-164, 18 + (W1.ENTRY_DB || 0)), null, 'ground', 'm1-world VIEWPOINTS.gate／WPATH 起點', ST.v1),
  lm('forest-mouth', '林口', 'nw', [W1.W.x0, W1.W.n0], W1.W.y, 'ground', 'm1-world W（+152）', ST.v1, { pri: 1 }),
  lm('arachne', '阿拉克涅深林洞穴', 'nw', [-1500, 1040], null, 'ground', 'M3 占位：西北主稜南麓山腳（M5 由 n 1140 下移 100 m，原位置坡度過陡）', ST.ph, { temple: 'sat', pri: 1, note: '洞口朝南。自平原北岸穿林、經橋下進入；與科里基昂洞城分屬兩座山。' }),
  lm('ridge-lake', '稜後湖泊', 'nw', [LAKE.x + 60, LAKE.n + 70], LAKE.y, 'water', 'M3 粗塑形（A2 §05 湖面 +65，加城區基準 +12）', ST.ph, { note: '林口山北麓的懸谷湖。北岸距巨橋邊緣約 70 m，位置待層主確認。' }),
  lm('narcissus', '納西瑟斯湖心島', 'nw', LAKE.isle, LAKE.isleTop, 'ground', 'M3 粗塑形；M1 測試點 (−2650, −150) 已被 M2 外城平原佔用', ST.ph, { temple: 'sat', pri: 1, note: '全層唯一一棵櫻花樹在此。殿頂暫 +112。渡湖方式未定。' }),
  // 中西・河谷平原
  lm('corycion', '科里基昂（外城城門）', 'plain', fromC(0, 0), W2.PLAIN_Y, 'ground', 'm2-world C 原點（+12）', ST.v2, { pri: 1, note: '外城在平原、內城沿洞腹上升。M1 的主城測試點已由此取代。' }),
  lm('first-sight', '山嘴初見點', 'plain', W2.RV, W2.RV_Y, 'ground', 'm2-world RV（+68）', ST.v2, { pri: 3 }),
  lm('poros', '波羅斯村', 'plain', POROS, null, 'ground', 'M3 占位：河曲內側北岸', ST.ph, { pri: 1 }),
  lm('river-bend', '厄利達諾斯河曲', 'plain', BEND, BEND[2], 'water', 'm1-world RIVER（林口正對的長河灣）', ST.ex),
  lm('ford-upper', '波羅斯渡口（上游）', 'plain', FU, FU[2], 'water', 'm1-world RIVER 最近點（A2 水面約 +8）', ST.ph),
  lm('ford-lower', '下游渡口', 'plain', FD, FD[2], 'water', 'm1-world RIVER 最近點', ST.ph),
  // 南方・高原台地
  lm('highland-village', '高原村（暫稱）', 'south', [HAMLET.x, HAMLET.n], HAMLET.y, 'ground', 'M3 粗塑形（A2 §05 村落 +130，加 +12）', ST.ph, { pri: 1 }),
  lm('meadow', '高原草甸', 'south', [-750, -1900], null, 'ground', 'm1-world 南方高原原地形（A2 草甸約 +162）', ST.ex),
  lm('west-fork', '西坡岔路', 'south', [-1500, -1620], null, 'ground', 'M3 占位', ST.ph, { pri: 3 }),
  lm('aeolus', '埃俄羅斯風蝕孤台', 'south', [MESA.x, MESA.n], null, 'ground', 'M3 粗塑形（A2 §05 台頂 +210，加 +12）', ST.ph, { temple: 'sat', pri: 1 }),
  lm('hephaestus', '赫菲斯托斯古代採石場', 'south', [QUARRY.x, QUARRY.n], QUARRY.floor, 'ground', 'M3 粗塑形（A2 §05 坑底 +75，加 +12）', ST.ph, { temple: 'sat', pri: 1, note: '坑緣沿用原地形高（約 +180 至 +200），A2 試值為 +167。' }),
  // 東側・巨構峽谷
  lm('bifrost', '空橋・比夫羅斯特（禁止上橋）', 'east', fromG(380, 0), W1.BRIDGE_Y1, 'deck', 'm1-world BRIDGE／TIERS（橋底 +335、橋面 +470）', ST.ex, { pri: 1, zoom: 3200 }),
  lm('bridge-west', '巨橋西端（越界）', 'nw', BRIDGE_WEST, W1.BRIDGE_Y1, 'deck', 'm1-world BRIDGE 西段', ST.ex, { outside: true, zoom: 2600 }),
  lm('gorge-mouth', '峽谷口', 'east', [G.x0, G.n0], 45, 'water', 'm1-world G 原點（水面 +45）', ST.ex, { pri: 3 }),
  lm('gorge', '厄利達諾斯峽谷', 'east', fromG(600, W1.rc(600)), W1.wlS(600), 'water', 'm1-world wlS／rc', ST.ex, { zoom: 2400 }),
  lm('spring', '山腳湧泉', 'east', fromG(W1.SPRING_S, W1.rc(W1.SPRING_S)), 105, 'water', 'm1-world SPRING_S（+105）', ST.ex, { pri: 3 }),
  lm('sky-stair', '溯河天階', 'east', fromG(1250, 0), null, 'ground', 'm1-world 谷頭坡（湧泉 +105 → 一樓 +235）', ST.ex),
  lm('old-road', '並橋古道', 'east', fromG(900, 300), W1.E_Y, 'ground', 'm1-world EPATH／VIEWPOINTS.side（+318）', ST.v1, { pri: 1 }),
  lm('atlas', '阿特拉斯主殿', 'east', fromG(G.L + 20, 0), W1.E_Y, 'deck', 'm1-world G.L／COLS：一樓 +235、二樓 +318、三樓接橋 +470', ST.v1, { temple: 'main', pri: 1, zoom: 2200 }),
];
export const LANDMARKS = RAW.map((l) => { const ground = atlasY(l.x, l.n); return { ...l, ground, y: l.yDecl == null ? ground : l.yDecl }; });
export const REQUIRED = RAW.map((l) => l.id);

// ---- 路線。kind：walked＝M1／M2 已實走；road＝既有可走路面；plan＝規劃（未建，占位虛線）
const sp = (pts, sub = 8) => spline(pts.map((p) => [p[0], p[1]]), sub);
const GATE = fromC(0, 0), GATE_FRONT = fromC(-60, 0), J = [-2100, -330], JN = [-1400, 510], FN = [-1500, 800], FORK = [-1500, -1620], HV = [HAMLET.x, HAMLET.n];
const gorge = [];
for (let s = 100; s <= 1060; s += 80) gorge.push(fromG(s, W1.rc(s) - 45));
export const ROUTES3 = [
  { id: 'walk-west', layer: 'walked', kind: 'walked', name: '石門—林口—下山口（M1 實走）', pts: WPATH.pts },
  { id: 'walk-m2', layer: 'walked', kind: 'walked', name: '下山路—初見—城門—水池廣場（M2 實走）', pts: M2PATH.pts },
  { id: 'walk-east', layer: 'walked', kind: 'walked', name: '並橋古道—前庭（M1 實走）', pts: EPATH.pts },
  { id: 'loop', layer: 'loop', kind: 'plan', name: '城鎮環線', pts: sp([J, [-1800, -150], [-1640, 120], [-1560, 400], JN, [-1260, 600], [-900, 540], [-600, 610], [-260, 520], POROS, FU, [320, -80], [400, -600], [420, -1150], HV, [-150, -1830], [-750, -1900], [-1250, -1780], FORK, [-1640, -1320], [-1730, -900], FD, [-1900, -420], J]) },
  { id: 'loop-gate', layer: 'loop', kind: 'plan', name: '環線—城門', pts: sp([GATE, GATE_FRONT, [-2380, -230], J]) },
  { id: 'spur-forest', layer: 'spur', kind: 'plan', name: '林中支線（共用段）', pts: sp([JN, [-1460, 660], FN]) },
  { id: 'spur-arachne', layer: 'spur', kind: 'plan', name: '往阿拉克涅深洞', pts: sp([FN, [-1490, 930], [-1500, 1040]]) },
  { id: 'spur-lake', layer: 'spur', kind: 'plan', name: '往稜後湖（經橋下）', pts: sp([FN, [-1620, 1010], [-1900, 1060], [-2150, 1010], [-2330, 900], [-2440, 840], [-2480, 815]]) },
  { id: 'spur-aeolus', layer: 'spur', kind: 'plan', name: '往風蝕孤台', pts: sp([FORK, [-1640, -1880], [-1740, -2000]]) },
  { id: 'spur-quarry', layer: 'spur', kind: 'plan', name: '往古代採石場', pts: sp([HV, [700, -1620], [965, -1540]]) },
  { id: 'river-route', layer: 'river', kind: 'plan', name: '溯河天階（至主殿一樓）', pts: sp([POROS, [300, 500], [620, 400], [860, 560], ...gorge, fromG(1090, -30), fromG(1150, 0), fromG(1260, 0), fromG(1364, 0)]) },
  { id: 'oldroad-plan', layer: 'oldroad', kind: 'plan', name: '並橋古道（高原岔口至岩棚）', pts: sp([HV, [620, -1330], [850, -1050], [900, -450], fromG(-300, 300), fromG(-100, 300), fromG(100, 300), fromG(300, 300), EPATH.pts[0]]) },
  { id: 'oldroad-east', layer: 'oldroad', kind: 'road', name: '並橋古道（至主殿二樓）', pts: [...EPATH.pts, fromG(1385, 170), fromG(G.L + 25, 170)] },
];

// ---- QA 用：共用錨點的預期高度與 M1／M2 既有取樣點
export const ANCHORS = [
  { name: '外城城門', p: fromC(0, 0), expect: 12, tol: 1.5 },
  { name: '林口', p: [W1.W.x0, W1.W.n0], expect: 152, tol: 1 },
  { name: '初見路面', p: W2.RV, expect: 68, tol: 1.5 },
  { name: '東段古道（s 900）', p: fromG(900, 300), expect: 318, tol: 1.5 },
  { name: '二樓前庭', p: fromG(1300, 230), expect: 318, tol: 1.5 },
  { name: '一樓階頂（谷頭）', p: fromG(1364, 0), expect: 235, tol: 8 },
];
export function sharedPoints() {
  const pts = [];
  for (const v of W1.VIEWPOINTS) pts.push([v.x, v.n]);
  for (const v of W2.VPS) pts.push([v.x, v.n]);
  for (const poly of [WPATH, M2PATH, EPATH]) for (const p of poly.pts) pts.push([p[0], p[1]]);
  for (const c of W1.COLS) pts.push(c.c);
  for (let u = -300; u <= 540; u += 40) for (let v = -280; v <= 280; v += 40) pts.push(fromC(u, v)); // 城前、外城與洞腹
  for (let s = 0; s <= 1460; s += 40) for (const d of [-300, -120, 0, 120, 300]) pts.push(fromG(s, d)); // 峽谷斷面
  return pts;
}

// ---- 最值得層主確認的三處布局取捨（頁面與 QA 都顯示）
export const TRADEOFFS = [
  { title: '稜後湖放哪裡', body: 'M1 的湖心測試點 (−2650, −150) 現在落在 M2 外城城牆正前方，已不能用。占位改放林口山北麓 (−2700, 800)：林口看不到，但北岸距巨橋邊緣約 70 m，湖徑得從平原北岸繞行、在橋下走約 600 m（林口左側的巨岩壁擋住直接北行）。選項：A 沿用占位，接受湖畔看得到橋；B 移到西北主稜北側，完全遮橋但離城超過 3 km；C 調整外城範圍或城軸，把湖放回城南。' },
  { title: '並橋古道的入口', body: '既有 +318 岩棚向西延伸，自然落在峽谷口南肩（約 x 960、n 60），離溯河路只有約 420 m，兩條攻略路幾乎在同一處分岔。A2 希望由高原邊緣岔入並藏在山肩後。選項：A 沿用占位（高原東北緣下平原再上山肩）；B 在南岸山體另開高位鞍部直通高原，需改 M1 山稜；C 入口維持不變，用樹林與岩肩遮住路口。' },
  { title: '高原北緣怎麼上下', body: '高原北緣在約 260 m 內落差 140 m（坡度約 54%），環線在高原村北側與西坡岔路兩處直上直下，目前只是虛線。高原村凹地 +142、採石場坑緣沿用原地形（約 +180 至 +200，A2 試值 +167）。選項：A 在兩處坡口削出緩坡道（改高原函式）；B 保留斷崖，改畫之字路並拉長環線；C 高原村北移到坡口，縮短爬升。' },
];
