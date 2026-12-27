// AI-assisted（Claude Code）· 第 38 層 M3b–M8 整合：全層步行／飛行用的世界數學（不依賴 three）。
// 與 M1／M2／M3 同一個世界：x 東、n 北、y 上、公尺。只 import m1-world／m2-world／m3-world。
// 本檔在 M3 的 EXT.height 外再包一層（M3.SHAPE.on 關閉時一併停用）：路塹／路堤（bench）與阿拉克涅洞室。
// M1／M2 已驗收的路面、城區與峽谷取樣點周圍不塑形（free() 權重為 0），m3 ?qa=1 的 829 點比對仍須為 0。
// 路線三種型式：bench＝依地形自動定坡並削填的山路；deck＝獨立樓板（渡口簡橋、隱蔽古階，不改地形）；free＝沿用既有天然地面。
// 全部為白盒暫定值；渡口簡橋、古階、村落輪廓都可替換，不含劇情、NPC、商店或魔獸 AI。
import * as W1 from './m1-world.js';
import * as W2 from './m2-world.js';
import * as M3 from './m3-world.js';

const { EXT, R, G, EYE, D2R, ss, lerp, clamp, rnd, spline, makePoly, fromG, toG, BRIDGE, RIVER, WPATH, EPATH, height } = W1;
const { fromC, toC, M2PATH, CITY, CAVE, bearingTo } = W2;
const { LAKE, QUARRY, MESA, HAMLET } = M3;

// 步行規則（人眼 1.62 m、垂直視角 60°）
export const WALK = { eye: EYE, fov: 60, walk: 5, run: 14, stepUp: 0.75, stepDown: 1.6, slope: 0.7, wade: 0.9, edge: 12 }; // slope：可站立的最大坡度（天階為 60%）

// ---------------------------------------------------------------- 節點
const scarpN = (x) => -1250 + 180 * Math.sin(x / 650); // 高原北緣坡頂線（與 m1-world 的高原函式相同）
const scarpPt = (x, t) => [x, scarpN(x) - 260 * t]; // t：0 坡腳、1 坡頂
function ford(px, pn) { // 渡河節點：河心最近點與兩岸橋頭（N＝水流右岸，即北／西岸）
  const q = RIVER.query(px, pn, 900), a = RIVER.pts[q.i], b = RIVER.pts[q.i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const tx = (b[0] - a[0]) / l, tn = (b[1] - a[1]) / l, c = [RIVER.at(q, 0), RIVER.at(q, 1)], w = RIVER.at(q, 3) + 90;
  return { c, wl: RIVER.at(q, 2), N: [c[0] + tn * w, c[1] - tx * w], S: [c[0] - tn * w, c[1] + tx * w] };
}
export const FU = ford(170, 200), FD = ford(-1700, -470);
const AX0 = [-60, 420]; // 波羅斯村軸線：自村西口直指上游渡口北橋頭
const AXL = Math.hypot(FU.N[0] - AX0[0], FU.N[1] - AX0[1]), AXD = [(FU.N[0] - AX0[0]) / AXL, (FU.N[1] - AX0[1]) / AXL];
const axis = (t, o = 0) => [AX0[0] + AXD[0] * t + AXD[1] * o, AX0[1] + AXD[1] * t - AXD[0] * o]; // o：右手偏移
const QX = QUARRY.x, QN = QUARRY.n;
export const ARA = { mx: -1500, mn: 1040, y: 40, brow: 18, rects: [[-1509, -1491, 1040, 1114], [-1509, -1440, 1098, 1116], [-1444, -1376, 1080, 1136]], temple: [-1396, -1376, 1084, 1132] };
const BANK = 150; // 峽谷北岸路距河心：河岸緩坡（半寬＋25＋110 m）之外的谷底平地
function mesaView() { // 孤台仰看點：台腳被台緣擋住看不到台頂殿，自北側由近而遠找第一個仰角 > 12.8° 且視線高出台緣 ≥ 1 m 的平地
  const tz = MESA.top + 20, hy = (x, n) => W2.solidY(x, n);
  for (const a of [84, 76, 92, 68, 100, 60, 108]) {
    const cx = Math.cos(a * D2R), cn = Math.sin(a * D2R);
    for (let D = 230; D <= 470; D += 4) {
      const x = MESA.x + cx * D, n = MESA.n + cn * D, e = hy(x, n) + EYE, k = (tz - e) / D;
      if (k < 0.228 || Math.hypot(hy(x + 2, n) - hy(x - 2, n), hy(x, n + 2) - hy(x, n - 2)) / 4 > 0.4) continue;
      let ok = true;
      for (let r = D - 3; ok && r >= 12; r -= 3) if (hy(MESA.x + cx * r, MESA.n + cn * r) + 1 > tz - k * r) ok = false;
      if (ok) return [x, n];
    }
  }
  return [-1745, -1975];
}

export const NODES = {
  gateStone: { name: '石門', p: WPATH.pts[0].slice(0, 2) },
  mouth: { name: '林口', p: [W1.W.x0, W1.W.n0] },
  gate: { name: '科里基昂城門前', p: fromC(-45, -8) },
  j: { name: '西南岔口', p: [-2100, -330] },
  jn: { name: '北岸岔口', p: [-1400, 510] },
  fn: { name: '林中岔口（入林前）', p: [-1500, 800] },
  poros: { name: '波羅斯村', p: axis(AXL * 0.5) },
  fuN: { name: '上游渡口北岸', p: FU.N },
  fuS: { name: '上游渡口南岸', p: FU.S },
  scarpFoot: { name: '高原北坡腳', p: scarpPt(420, -0.15) },
  hairpin: { name: '折返彎（古道岔口）', p: scarpPt(700, 0.3) },
  scarpTop: { name: '高原北緣（嶺線）', p: scarpPt(690, 1.08) },
  hv: { name: '高原村（暫稱）', p: [HAMLET.x, HAMLET.n] },
  meadow: { name: '高原草甸', p: [-750, -1900] },
  fork: { name: '西坡岔路', p: [-1500, -1620] },
  westFoot: { name: '西坡腳', p: scarpPt(-1730, -0.12) },
  fdS: { name: '下游渡口南岸', p: FD.S },
  fdN: { name: '下游渡口北岸', p: FD.N },
  araMouth: { name: '阿拉克涅洞口', p: [ARA.mx, ARA.mn] },
  araTemple: { name: '洞內神殿前', p: [-1404, 1108] },
  lakeRidge: { name: '湖東稜（首次見湖）', p: [-2300, 830] },
  lakeShore: { name: '湖東岸', p: [-2488, 826] },
  lakeNorth: { name: '湖北岸', p: [-2600, 955] },
  mesaFoot: { name: '孤台前（仰看點）', p: mesaView() },
  quarryRim: { name: '採石場坑緣', p: [QX - 264, QN] },
  quarryFloor: { name: '坑底神殿前', p: [QX, QN + 98] },
  gorgeMouth: { name: '峽谷口北岸', p: fromG(100, W1.rc(100) - BANK) },
  springFoot: { name: '山腳湧泉', p: fromG(1100, -140) },
  floor1: { name: '主殿一樓入口', p: fromG(1372, 0) },
  oldFoot: { name: '隱蔽古階下', p: fromG(-165, 420) },
  ledgeWest: { name: '岩棚西端', p: fromG(56, 306) },
  oldRoad: { name: '並橋古道（M1 起點）', p: EPATH.pts[0].slice(0, 2) },
  hall: { name: '主殿二樓前廊', p: fromG(G.L + 5, 170) },
};
const P = (id) => NODES[id].p;

// ---------------------------------------------------------------- 路線
function resample(pts, step) {
  const out = [[pts[0][0], pts[0][1]]];
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    let ax = pts[i - 1][0], an = pts[i - 1][1];
    const bx = pts[i][0], bn = pts[i][1];
    let L = Math.hypot(bx - ax, bn - an);
    while (L > 1e-9 && acc + L >= step) { const t = (step - acc) / L; ax += (bx - ax) * t; an += (bn - an) * t; out.push([ax, an]); L = Math.hypot(bx - ax, bn - an); acc = 0; }
    acc += L;
  }
  const e = pts[pts.length - 1], l = out[out.length - 1];
  if (Math.hypot(e[0] - l[0], e[1] - l[1]) > 1) out.push([e[0], e[1]]); else if (out.length > 1) out[out.length - 1] = [e[0], e[1]];
  return out;
}
const cum = (pts) => { const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return s; };
function envelope(t, sl, Gm) { // lo＝不低於地形的最小限坡曲線（全填）；hi＝不高於地形的最大限坡曲線（全挖）
  const k = t.length, lo = t.slice(), hi = t.slice();
  for (let i = 1; i < k; i++) { const g = Gm * (sl[i] - sl[i - 1]); lo[i] = Math.max(lo[i], lo[i - 1] - g); hi[i] = Math.min(hi[i], hi[i - 1] + g); }
  for (let i = k - 2; i >= 0; i--) { const g = Gm * (sl[i + 1] - sl[i]); lo[i] = Math.max(lo[i], lo[i + 1] - g); hi[i] = Math.min(hi[i], hi[i + 1] + g); }
  return { lo, hi };
}
const PAD = 10; // 節點與急折彎前後的平台長度（不計坡）：交會處各路同高，折返兩腿在彎口不產生高差
function gradeLen(pts, sl, ends) { // 可計坡的累計長度（平台段不前進）
  const k = pts.length, flats = ends ? [0, sl[k - 1]] : [];
  for (let i = 1; i < k - 1; i++) {
    const ax = pts[i][0] - pts[i - 1][0], an = pts[i][1] - pts[i - 1][1], bx = pts[i + 1][0] - pts[i][0], bn = pts[i + 1][1] - pts[i][1];
    if (ax * bx + an * bn < 0.5 * Math.hypot(ax, an) * Math.hypot(bx, bn)) flats.push(sl[i]); // 轉向超過 60°
  }
  const sg = [0];
  for (let i = 1; i < k; i++) { const mid = (sl[i] + sl[i - 1]) / 2; sg.push(sg[i - 1] + (flats.some((c) => Math.abs(mid - c) < PAD) ? 0 : sl[i] - sl[i - 1])); }
  return sg;
}
function profileBench(pts, Gm, pa, pb, freeEnd) { // 挖填平衡的限坡縱坡；兩端以限坡錐夾到節點高（不再疊加端點修正坡），freeEnd＝終點高由縱坡自定
  const k = pts.length, sl = cum(pts), sg = gradeLen(pts, sl, true), S = sg[k - 1], t = pts.map((p) => height(p[0], p[1]));
  if (pa != null) t[0] = pa;
  if (pb != null) t[k - 1] = pb;
  const { lo, hi } = envelope(t, sg, Gm), y0 = t[0], y1 = freeEnd && pb == null ? null : t[k - 1];
  const Ge = y1 === null ? Gm : Math.max(Gm, (Math.abs(y1 - y0) / Math.max(1, S)) * 1.001);
  const pin = (v, i) => {
    let a = y0 - Ge * sg[i], b = y0 + Ge * sg[i];
    if (y1 !== null) { a = Math.max(a, y1 - Ge * (S - sg[i])); b = Math.min(b, y1 + Ge * (S - sg[i])); }
    return v < a ? a : v > b ? b : v;
  };
  let y = lo.map((v, i) => pin((v + hi[i]) / 2, i));
  for (let pass = 0; pass < 3; pass++) y = y.map((v, i) => (i === 0 || i === k - 1 ? v : (y[i - 1] + 2 * v + y[i + 1]) / 4));
  return y.map(pin);
}
function profileLand(pts, ya) { // 接縫平台：自前一段樓板的端點高（ya）直線落到終點的天然地面，中途不低於中線地形
  const sl = cum(pts), k = pts.length, L = sl[k - 1] || 1, e = height(pts[k - 1][0], pts[k - 1][1]) + 0.05;
  return pts.map((p, i) => Math.max(lerp(ya ?? e, e, sl[i] / L), height(p[0], p[1]) + 0.05));
}
function profileDeck(pts, Gm, hw, flatEnd) { // 樓板型：永遠不低於板寬內的地形（靠山側不被埋、靠谷側成擋牆）；flatEnd＝終點前 PAD 公尺為水平平台
  const k = pts.length, sl = cum(pts), t = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(k - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, rx = ((b[1] - a[1]) / l) * hw, rn = (-(b[0] - a[0]) / l) * hw;
    return Math.max(height(p[0], p[1]), height(p[0] + rx, p[1] + rn), height(p[0] - rx, p[1] - rn)) + 0.12;
  });
  const g0 = gradeLen(pts, sl, false), sg = [0]; // 折返彎口為水平平台
  for (let i = 1; i < k; i++) sg.push(sg[i - 1] + (flatEnd && (sl[i] + sl[i - 1]) / 2 > sl[k - 1] - PAD ? 0 : g0[i] - g0[i - 1]));
  return envelope(t, sg, Gm).lo;
}
function profileBridge(pts, arch) {
  const k = pts.length, sl = cum(pts), a = height(pts[0][0], pts[0][1]) + 0.1, b = height(pts[k - 1][0], pts[k - 1][1]) + 0.1, L = sl[k - 1] || 1;
  return pts.map((p, i) => { const f = sl[i] / L; return lerp(a, b, f) + arch * 4 * f * (1 - f); });
}
const NODE_Y = new Map(), pinKey = (p) => `${Math.round(p[0])},${Math.round(p[1])}`;
export const ROUTES = [], ROUTE = {};
function addRoute(id, name, group, type, ctrl, o = {}) {
  const raw = o.lin ? ctrl : spline(ctrl.map((p) => [p[0], p[1]]), 24);
  const pts = resample(raw, 5), k = pts.length, hw = o.hw || (type === 'deck' ? 2.2 : 2.5), Gm = o.G || 0.2;
  const ka = pinKey(pts[0]), kb = pinKey(pts[k - 1]);
  let y = null;
  if (type === 'bench') y = profileBench(pts, Gm, NODE_Y.get(ka), NODE_Y.get(kb), o.freeEnd);
  else if (type === 'deck') y = o.arch ? profileBridge(pts, o.arch) : o.land ? profileLand(pts, NODE_Y.get(ka)) : profileDeck(pts, Gm, hw, o.flatEnd);
  if (y) { if (!NODE_Y.has(ka)) NODE_Y.set(ka, y[0]); if (!NODE_Y.has(kb)) NODE_Y.set(kb, y[k - 1]); }
  const sl = cum(pts), full = pts.map((p, i) => [p[0], p[1], y ? y[i] : 0, sl[i]]);
  const r = { id, name, group, type, hw, G: Gm, pts: full, poly: makePoly(full), tentative: !!o.tentative, bridge: !!o.arch, note: o.note || '' };
  ROUTES.push(r); ROUTE[id] = r;
  return r;
}
const gorgeBank = [];
for (let s = 100; s <= 1060; s += 20) gorgeBank.push(fromG(s, W1.rc(s) - BANK)); // 北岸乾地：距河心 150 m（110 m 處仍在河岸坡上，橫坡近 70%）
gorgeBank.push(fromG(1085, -140), fromG(1100, -140));
const ledge = [fromG(56, 306)];
for (let s = 80; s <= 440; s += 20) ledge.push(fromG(s, 306));
ledge.push(EPATH.pts[0].slice(0, 2));
const vIdx = WPATH.pts.findIndex((p) => Math.hypot(p[0] - W1.W.x0, p[1] - W1.W.n0) < 0.01);
const spiral = [];
for (let k = 0; k <= 9; k++) { const a = Math.PI + (k * Math.PI) / 6, r = lerp(264, 98, k / 9); spiral.push([QX + r * Math.cos(a), QN + r * Math.sin(a)]); }
const LIN = { lin: true };
// 樓板型先建（節點高由樓板決定，山路再對齊）
addRoute('e5', '上游渡口簡橋（暫定）', 'loop', 'deck', [P('fuN'), P('fuS')], { lin: true, arch: 3, hw: 2.5, tentative: true, note: '可替換的白盒通道；渡河技術方案未定' });
addRoute('e12', '下游渡口簡橋（暫定）', 'loop', 'deck', [P('fdS'), P('fdN')], { lin: true, arch: 3, hw: 2.5, tentative: true, note: '可替換的白盒通道；渡河技術方案未定' });
addRoute('o2', '隱蔽古階（峽谷口南肩）', 'oldroad', 'deck', [P('oldFoot'), fromG(-90, 700), fromG(-30, 400), fromG(-5, 660), fromG(30, 420), P('ledgeWest')], { lin: true, G: 0.42, hw: 2.2, flatEnd: true, tentative: true, note: '折返石階；入口遮蔽（林木、岩肩）屬環境美術，未做' });
addRoute('o2b', '古階頂接縫平台（疊在岩棚西端 44 m 上）', 'oldroad', 'deck', [P('ledgeWest'), fromG(100, 306)], { lin: true, land: true, hw: 2.2, tentative: true, note: '古階頂（水平平台）以緩坡板落到岩棚天然地面；岩棚西端陡坡不改地形，o3 該段走在板上，雙向同一套碰撞' });
// 城鎮環線（順向：主城→波羅斯→渡河→高原村→草甸→西坡岔路→下游渡口→主城）
addRoute('e1', '城門—西南岔口', 'loop', 'bench', [P('gate'), ...[[-40, -60], [-45, -120], [-90, -175], [-170, -185], [-260, -130], [-340, -60]].map(([u, v]) => fromC(u, v)), P('j')], { note: '城區內不塑形：自城門沿城牆前繞過 M2 下山路路堤的外側（原線直穿 30 m 高路堤）' });
addRoute('e2', '西南岔口—北岸岔口', 'loop', 'bench', [P('j'), [-1800, -150], [-1640, 120], [-1560, 400], P('jn')]);
addRoute('e3', '北岸岔口—波羅斯村', 'loop', 'bench', [P('jn'), [-1260, 600], [-900, 540], [-600, 610], [-260, 520], AX0, P('poros')]);
addRoute('e4', '波羅斯村—渡口', 'loop', 'bench', [P('poros'), P('fuN')], LIN);
addRoute('e6', '渡口南岸—高原北坡腳', 'loop', 'bench', [P('fuS'), [320, -80], [400, -600], P('scarpFoot')]);
addRoute('e7a', '高原北坡折返路（坡腳—折返彎）', 'loop', 'bench', [P('scarpFoot'), P('hairpin')], { lin: true, note: '保留斷崖，三折上坡＋局部削坡' });
addRoute('e7b', '高原北坡折返路（折返彎—北緣）', 'loop', 'bench', [P('hairpin'), scarpPt(360, 0.69), P('scarpTop')], { lin: true, note: '保留斷崖，三折上坡＋局部削坡' });
addRoute('e8', '高原北緣—高原村', 'loop', 'bench', [P('scarpTop'), [520, -1520], P('hv')]);
addRoute('e9', '高原村—草甸—西坡岔路', 'loop', 'bench', [P('hv'), [-150, -1830], P('meadow'), [-1250, -1780], P('fork')]);
addRoute('e10', '西坡折返路', 'loop', 'bench', [P('fork'), scarpPt(-1760, 0.613), scarpPt(-1480, 0.387), P('westFoot')], { lin: true, note: '保留斷崖，三折下坡＋局部削坡' });
addRoute('e11', '西坡腳—下游渡口', 'loop', 'bench', [P('westFoot'), [-1700, -900], [-1650, -700], P('fdS')]);
addRoute('e13', '下游渡口—西南岔口', 'loop', 'bench', [P('fdN'), [-1930, -370], P('j')]);
// 衛星神殿支線
addRoute('s1', '北岸岔口—林中岔口', 'spur', 'bench', [P('jn'), [-1460, 660], P('fn')]);
addRoute('s2', '林中岔口—阿拉克涅洞口', 'spur', 'bench', [P('fn'), [-1490, 930], [-1500, 1010], P('araMouth')], { freeEnd: true, note: '洞口前為路塹：洞底高由 20% 縱坡決定，不硬接陡坡地表' });
addRoute('s3', '林中岔口—湖東稜—湖東岸（經橋下）', 'spur', 'bench', [P('fn'), [-1620, 1010], [-1900, 1065], [-2175, 1017], [-2223, 911], P('lakeRidge'), [-2400, 828], P('lakeShore')], { G: 0.3 });
addRoute('s3b', '湖東岸—湖北岸', 'spur', 'bench', [P('lakeShore'), [-2496, 880], [-2540, 925], P('lakeNorth')], { hw: 1.8 });
addRoute('s4', '西坡岔路—孤台下', 'spur', 'bench', [P('fork'), P('mesaFoot')], LIN);
addRoute('s5', '高原村—採石場坑緣', 'spur', 'bench', [P('hv'), [640, -1640], [880, -1560], P('quarryRim')]);
addRoute('s6', '採石場坑道（坑緣—坑底）', 'spur', 'bench', spiral);
// 主殿雙進路
addRoute('r1', '波羅斯村—峽谷口北岸', 'river', 'bench', [P('poros'), [300, 500], [620, 400], fromG(-60, -200), P('gorgeMouth')]); // 末段離 M1 峽谷斷面取樣點（d −120）25 m 以上，路面才塑得到
addRoute('o1', '折返彎岔口—峽谷口南肩', 'oldroad', 'bench', [P('hairpin'), scarpPt(860, 0.15), scarpPt(1000, -0.1), [1080, -600], [1110, -250], P('oldFoot')]);
// 天然地面（不塑形）
addRoute('s2in', '洞內：洞口—轉角—神殿', 'spur', 'free', [P('araMouth'), [-1500, 1105], [-1445, 1107], P('araTemple')], LIN);
addRoute('r2', '峽谷北岸（河谷—湧泉）', 'river', 'free', gorgeBank, LIN);
addRoute('r3', '溯河天階（湧泉—主殿一樓）', 'river', 'free', [P('springFoot'), fromG(1160, -150), fromG(1215, -85), fromG(1258, -12), fromG(1268, 0), P('floor1')], LIN);
addRoute('o3', '南岸岩棚（西端—M1 古道起點）', 'oldroad', 'free', ledge, LIN);
addRoute('o4', '並橋古道（M1）—前庭—二樓前廊', 'oldroad', 'free', [...EPATH.pts.map((p) => [p[0], p[1]]), fromG(1385, 170), P('hall')], LIN);
addRoute('west', '石門—林口（M1）', 'm1m2', 'free', WPATH.pts.slice(0, vIdx + 1).map((p) => [p[0], p[1]]), LIN);
addRoute('m2road', '林口—下山路—初見—城門—水池廣場（M2）', 'm1m2', 'free', W1.ROUTES.m2.map((w) => w.p), LIN);
ARA.y = ROUTE.s2.pts[ROUTE.s2.pts.length - 1][2];

// 空間索引（48 m 格）
const CELL = 48, key = (x, n) => (Math.floor(x / CELL) + 128) * 512 + Math.floor(n / CELL) + 128, GRID = new Map();
export function indexRoute(r) { for (let i = 1; i < r.pts.length; i++) { // 後加的路線（例：M21 岔路）也要登記，nearRoute 與植被淨空才看得到
  const a = r.pts[i - 1], b = r.pts[i];
  for (let cx = Math.floor((Math.min(a[0], b[0]) - 40) / CELL); cx <= Math.floor((Math.max(a[0], b[0]) + 40) / CELL); cx++) for (let cn = Math.floor((Math.min(a[1], b[1]) - 40) / CELL); cn <= Math.floor((Math.max(a[1], b[1]) + 40) / CELL); cn++) {
    const kk = (cx + 128) * 512 + cn + 128;
    let l = GRID.get(kk);
    if (!l) GRID.set(kk, (l = []));
    if (!l.includes(r)) l.push(r);
  }
} }
for (const r of ROUTES) indexRoute(r);
export function nearRoute(x, n, maxD) { // 最近的路線（≤ 40 m）
  const l = GRID.get(key(x, n));
  if (!l) return null;
  let best = null;
  for (const r of l) { const q = r.poly.query(x, n, Math.min(maxD, 40)); if (q && (!best || q.d < best.d)) best = { r, d: q.d, q }; }
  return best;
}
export const SCREEN = (() => { // 古道岔口遮擋（白盒）：o1 起點後 20–90 m 兩側的岩肩與林木；離任何路面邊緣 ≥ 半徑＋1.5 m，不封路
  const r = ROUTE.o1, out = [];
  for (const [s, side, type, rad, h] of [[22, 1, 'rock', 4.5, 5], [31, -1, 'rock', 5.5, 6.5], [41, 1, 'tree', 3.2, 11], [49, -1, 'tree', 3.6, 12], [58, 1, 'tree', 3, 10], [66, -1, 'rock', 4, 4.5], [76, 1, 'tree', 3.4, 12], [86, -1, 'tree', 3.2, 11]]) {
    const i = clamp(r.pts.findIndex((p) => p[3] >= s), 1, r.pts.length - 2), p = r.pts[i], a = r.pts[i - 1], c = r.pts[i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, o = side * (r.hw + rad + 2.5);
    const x = p[0] + ((c[1] - a[1]) / l) * o, n = p[1] - ((c[0] - a[0]) / l) * o, q = nearRoute(x, n, 40);
    if (!q || q.d >= q.r.hw + rad + 1.5) out.push({ type, x, n, r: rad, h });
  }
  return out;
})();

// ---------------------------------------------------------------- 地形塑形
const GD = [-300, -120, 0, 120, 300];
function free(x, n) { // 1＝可塑形；0＝M1／M2 既有場景與 m3 QA 取樣點（不動）
  let f = 1;
  if (x < -2000 && n > 540) { const rr = M3.lakeRR(x, n); if (rr < 184) f = ss((rr - 180.5) / 3); if (f <= 0) return 0; } // 湖盆不塑形：湖岸路不得把湖底墊成淺灘
  if (x < -1880 && n < 820 && n > -720) {
    const [u, v] = toC(x, n);
    const o = Math.max(-310 - u, u - 570, Math.abs(v) - 290);
    f = Math.min(f, ss(o / 30));
    if (f > 0) { const q = M2PATH.query(x, n, 30); if (q) f = Math.min(f, ss((q.d - 12) / 18)); }
  }
  if (f > 0 && x < -1700 && x > -2150 && n > 380 && n < 620) { const q = WPATH.query(x, n, 26); if (q) f = Math.min(f, ss((q.d - 10) / 16)); }
  if (f > 0 && x > 900) {
    const [s, d] = toG(x, n);
    if (s > -40 && s < 1520 && Math.abs(d) < 340) {
      const ds = s - 40 * Math.round(s / 40);
      for (const dk of GD) f = Math.min(f, ss((Math.hypot(ds, d - dk) - 14) / 10));
      if (s > 430) f = Math.min(f, ss((Math.abs(d - W1.pathD(s)) - 14) / 12));
      if (s > 1240 && d > 150) f = 0;
      if (s > G.L - 60) f = 0;
    }
  }
  return f;
}
const RQ = 30;
let sealed = false;
const caveIn = (x, n) => { let b = -1e9; for (const r of ARA.rects) b = Math.max(b, Math.min(x - r[0], r[1] - x, n - r[2], r[3] - n)); return b; }; // > 0 在洞室內
function m8Shape(x, n, h) {
  let m = h;
  const list = GRID.get(key(x, n));
  if (list) {
    let best = null, bd = RQ, sw = 0, sy = 0; // 路面高取範圍內各山路的距離反比加權：交會與折返處地表連續，不在等距線上跳階
    for (const r of list) {
      if (r.type !== 'bench') continue;
      const q = r.poly.query(x, n, RQ);
      if (!q) continue;
      const kk = ((RQ - q.d) / (RQ * (q.d + 0.75))) ** 2;
      sw += kk; sy += kk * r.poly.at(q, 2);
      if (q.d < bd) { bd = q.d; best = r; }
    }
    if (best && sw > 0) {
      const ry = sy / sw, flat = best.hw + 2, bl = clamp(5 + 1.2 * Math.abs(ry - h), 6, RQ - flat), w = 1 - ss((bd - flat) / bl);
      if (w > 0) { const f = free(x, n); if (f > 0) m = h + (ry - h) * w * f; }
    }
  }
  // 阿拉克涅：洞口岩額（封頂與開口兩種地表都有）＋洞室（只在開口地表挖開；鳥瞰與封頂蓋用封頂地表）
  if (n >= ARA.mn && n < ARA.mn + 100 && x > ARA.mx - 44 && x < ARA.mx + 150) {
    const lat = 1 - ss((Math.abs(x - ARA.mx) - 26) / 14);
    if (lat > 0) m = Math.max(m, ARA.y + ARA.brow * ss((n - ARA.mn) / 3) * lat);
    if (!sealed) { const c = caveIn(x, n); if (c > -2) m = lerp(m, ARA.y, ss((c + 2) / 2)); }
  }
  return m;
}
if (!EXT.m8) {
  const prev = EXT.height;
  EXT.height = (x, n, h) => { const b = prev ? prev(x, n, h) : h; return M3.SHAPE.on ? m8Shape(x, n, b) : b; };
  EXT.sealedY = (x, n) => { sealed = true; try { return W2.solidY(x, n); } finally { sealed = false; } };
  EXT.m8 = true;
}
export const sealedY = (x, n) => EXT.sealedY(x, n); // 兩個洞都封頂：鳥瞰、視線檢查
// M10／M11 接點（由 m10-world／m11-world 載入時填入；未載入時行為與 M8 相同）：
// ground(x,n)→洞內城地面高或 null、city(x,n)→城區是否擋住、roof(x,n)→洞頂高或 null、where(x,n)→位置名、solids＝額外量體碰撞
export const HOOK = { ground: null, city: null, roof: null, where: null, solids: [] };
export const EXTRA = { views: [], tours: [] }; // 追加的視點與導覽（不混入 M8 原清單，M8 QA 的數量判準不變）
// 步行與近景地表：科里基昂洞腹由 M10 開洞（HOOK.ground）；未掛接時封頂。阿拉克涅洞室開口
export const groundY = (x, n) => { if (HOOK.ground) { const g = HOOK.ground(x, n); if (g !== null) return g; } return W2.solidY(x, n); };
for (const r of ROUTES) if (r.type === 'free') for (const p of r.pts) p[2] = groundY(p[0], p[1]); // 天然路線的路面高＝最終地表（bench 的 p[2] 是塑形目標，不可覆寫）

// ---------------------------------------------------------------- 聚落、建物與封閉區
const mkHouse = (x, n, bearing, w, d, h, roof = 0) => { const hd = bearing * D2R; return { x, n, hd, s: Math.sin(hd), c: Math.cos(hd), w, d, h, roof }; };
const inBox = (b, x, n, pad) => { const ex = x - b.x, en = n - b.n; return Math.abs(ex * b.s + en * b.c) < b.w / 2 + pad && Math.abs(ex * b.c - en * b.s) < b.d / 2 + pad; };
export const HOUSES = { poros: [], highland: [] };
{ // 波羅斯：靠渡口的線形街村，屋脊順著通往渡口的路；岸邊一棟長船屋
  const brg = Math.atan2(AXD[0], AXD[1]) / D2R;
  for (let k = 0; k < 8; k++) for (const side of [-1, 1]) {
    if (rnd(k * 7 + 3, side + 5) < 0.22) continue;
    const t = 26 + k * 22 + 5 * (rnd(k, side + 11) - 0.5), p = axis(t, side * (17 + 3 * rnd(k + 2, side)));
    HOUSES.poros.push(mkHouse(p[0], p[1], brg, 12 + 5 * rnd(k, side + 31), 8, 4.5 + 2 * rnd(side + 9, k), k % 3 ? 0 : 1));
  }
  const bp = axis(AXL - 22, 40);
  HOUSES.poros.push(mkHouse(bp[0], bp[1], brg + 90, 26, 9, 5, 1));
}
{ // 高原村：背風圍成一圈的聚落，中央留空場；外圈幾棟畜舍
  for (const a of [80, 115, 150, 235, 270, 305, 335]) HOUSES.highland.push(mkHouse(HAMLET.x + 38 * Math.cos(a * D2R), HAMLET.n + 38 * Math.sin(a * D2R), -a, 14, 8, 4.2, a % 2));
  for (const a of [60, 100, 140, 250, 290]) HOUSES.highland.push(mkHouse(HAMLET.x + 74 * Math.cos(a * D2R), HAMLET.n + 74 * Math.sin(a * D2R), -a, 18, 9, 3.6, 1));
}
const offRoad = (b) => { // 屋身九個取樣點離任何路面邊緣 4 m 以上才保留（路口不蓋房）
  for (const a of [-1, 0, 1]) for (const c of [-1, 0, 1]) {
    const al = (a * b.w) / 2, ac = (c * b.d) / 2, q = nearRoute(b.x + al * b.s + ac * b.c, b.n + al * b.c - ac * b.s, 12);
    if (q && q.d < q.r.hw + 4) return false;
  }
  return true;
};
for (const id of ['poros', 'highland']) HOUSES[id] = HOUSES[id].filter(offRoad);
const ALL_HOUSES = [...HOUSES.poros, ...HOUSES.highland];
export const TEMPLES = { // 白盒量體的平面範圍（步行碰撞用）
  quarry: mkHouse(QX, QN, 2.2 / D2R, 52, 32, 27),
  mesa: mkHouse(MESA.x, MESA.n, 0.6 / D2R, 52, 32, 27),
};
export const SAKURA = [{ x: LAKE.isle[0] + 16, n: LAKE.isle[1] - 8 }]; // 全層唯一一棵
function cityBlocked(x, n) {
  const [u, v] = toC(x, n), av = Math.abs(v);
  if (u < -7 || u > CAVE.u0 + 8 || av > 304) return false;
  if (u >= CAVE.u0 - 1.5) return av < 300; // 洞口：內城未施工，封閉
  if (av > CITY.wallV + 3.6) return false;
  if (u > -3.6 && u < 3.6 && av > 5.4) return true; // 正面城牆（門洞淨寬約 11 m）
  if (u > -6.6 && u < 6.6 && av > 5.4 && av < 17.6) return true; // 門樓
  if (u >= 0 && av > CITY.wallV - 3.6) return true; // 側牆
  const po = CITY.pool, pl = CITY.plaza;
  if (u > po[0] && u < po[1] && v > po[2] && v < po[3]) return true; // 蓄水池
  if (u > 12 && u < 262) { // 街廓：與 m3.js buildCity 相同的格距
    const iu = Math.floor((u - 14) / 36), iv = Math.floor((v + 234) / 39), lu = u - 14 - 36 * iu, lv = v + 234 - 39 * iv;
    if (iu >= 0 && iu < 7 && iv >= 0 && iv < 12 && lu > 1.5 && lu < 30.5 && lv > 2.5 && lv < 33.5) {
      const uc = 14 + 36 * iu + 16, vc = -234 + 39 * iv + 18;
      if (!(uc > pl[0] - 4 && uc < pl[1] + 4 && vc > pl[2] - 4 && vc < pl[3] + 4) && !(uc > po[0] - 4 && uc < po[1] + 4 && vc > po[2] - 4 && vc < po[3] + 4)) return true;
    }
  }
  return false;
}
export function solidAt(x, n) {
  if (x < -2300 && x > -3120 && n > -200 && n < 570) return HOOK.city ? HOOK.city(x, n) : cityBlocked(x, n); // 科里基昂（M10：v0.2 城鎮與洞內城；未掛接時為舊街廓＋封洞）
  for (const f of HOOK.solids) if (f(x, n)) return true;
  for (const h of ALL_HOUSES) if (Math.abs(x - h.x) < 16 && Math.abs(n - h.n) < 16 && inBox(h, x, n, 0.5)) return true;
  if (x > 1700 && x < 2500 && n > 1000 && n < 1800) { const [s, d] = toG(x, n); if (s >= G.L - 24 && s < G.L + 90 && Math.abs(d) < 314.5) return true; } // 主殿量體（一樓僅到門前）
  if (Math.abs(x - QX) < 40 && Math.abs(n - QN) < 40 && inBox(TEMPLES.quarry, x, n, 0.6)) return true;
  for (const s of SCREEN) if (s.type === 'rock' && Math.hypot(x - s.x, n - s.n) < s.r) return true; // 岔口岩肩（路外）
  const t = ARA.temple;
  return x > t[0] && x < t[1] && n > t[2] && n < t[3];
}

// ---------------------------------------------------------------- 樓板（與地面分層）
export const PADS = [fromG(1150, -162), fromG(1222, -97), fromG(1262, -26)].map((p, i) => ({ id: `pad${i + 1}`, p, r: 5, y: groundY(p[0], p[1]) + 0.1 })); // 天階可停留處（白盒平台）
const bbOf = (pts, pad) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of pts) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]); } return [a - pad, b + pad, c - pad, d + pad]; };
export const HALL = { s0: G.L - 24, s1: G.L + 33.5, hd: 300, y: W1.E_Y };
export const DECKS = [];
for (const r of ROUTES) if (r.type === 'deck') DECKS.push({ id: r.id, solid: false, bb: bbOf(r.pts, r.hw), yAt: (x, n) => { const q = r.poly.query(x, n, r.hw); return q ? r.poly.at(q, 2) : null; } });
DECKS.push({ id: 'hall', solid: true, bb: bbOf([fromG(HALL.s0, -HALL.hd), fromG(HALL.s0, HALL.hd), fromG(HALL.s1, -HALL.hd), fromG(HALL.s1, HALL.hd)], 1), yAt: (x, n) => {
  const [s, d] = toG(x, n);
  if (s < HALL.s0 || s > HALL.s1 || Math.abs(d) > HALL.hd) return null;
  for (const c of W1.COLS) if (Math.hypot(x - c.c[0], n - c.c[1]) < c.r + 0.8) return null;
  return HALL.y;
} });
for (const pd of PADS) DECKS.push({ id: pd.id, solid: true, bb: [pd.p[0] - pd.r, pd.p[0] + pd.r, pd.p[1] - pd.r, pd.p[1] + pd.r], yAt: (x, n) => (Math.hypot(x - pd.p[0], n - pd.p[1]) < pd.r ? pd.y : null) });

// ---------------------------------------------------------------- 步行碰撞（手動、導覽、QA 共用）
let why = '';
export const lastWhy = () => why;
export function waterDepth(x, n, y) { // > 0：水面下的深度
  if (x < -2000 && M3.lakeRR(x, n) < 181) return LAKE.y + 0.3 - y;
  const rq = RIVER.query(x, n, 190);
  return rq ? RIVER.at(rq, 2) + 0.8 - y : -1;
}
export function slopeAt(x, n) { const gx = (groundY(x + 0.6, n) - groundY(x - 0.6, n)) / 1.2, gn = (groundY(x, n + 0.6) - groundY(x, n - 0.6)) / 1.2; return Math.hypot(gx, gn); }
export function groundInfo(x, n) { // 可站立的地面高；不可站立回傳 null 並記下原因
  if (x * x + n * n > (R - WALK.edge) * (R - WALK.edge)) { why = '樓層外緣'; return null; }
  if (solidAt(x, n)) { why = '建築、城牆或封閉區'; return null; }
  const y = groundY(x, n);
  if (waterDepth(x, n, y) > WALK.wade) { why = '深水'; return null; }
  if (slopeAt(x, n) > WALK.slope) { why = '陡坡或崖壁'; return null; }
  return y;
}
export function surfaceAt(x, n, y0, layer) { // 自 (y0, layer) 跨一步到 (x, n) 可踩的面
  let best = null, score = 1e9, solid = false;
  for (const d of DECKS) {
    if (x < d.bb[0] || x > d.bb[1] || n < d.bb[2] || n > d.bb[3]) continue;
    const y = d.yAt(x, n);
    if (y === null) continue;
    if (d.solid) solid = true;
    const dy = y - y0;
    if (dy > WALK.stepUp || dy < -WALK.stepDown) { why = '樓板高差過大'; continue; }
    const sc = d.id === layer ? -1 : Math.abs(dy) <= 0.45 ? Math.abs(dy) - 0.5 : Math.abs(dy);
    if (sc < score) { score = sc; best = { x, n, y, layer: d.id }; }
  }
  if (!solid) {
    const g = groundInfo(x, n);
    if (g !== null) {
      const dy = g - y0;
      if (dy > WALK.stepUp) why = '高差過大'; else if (dy < -WALK.stepDown) why = '落差過大（崖邊或橋緣）';
      else { const sc = layer === 'ground' ? -0.04 : Math.abs(dy); if (sc < score) best = { x, n, y: g, layer: 'ground' }; }
    }
  }
  return best;
}
const SLIDE = [0.5, -0.5, 1.0, -1.0, 1.4, -1.4];
export function tryMove(st, dx, dn) { // 被擋就沿邊滑動，滑不動回傳 null
  let r = surfaceAt(st.x + dx, st.n + dn, st.y, st.layer);
  if (r) return r;
  const w = why;
  for (const a of SLIDE) {
    const c = Math.cos(a), s = Math.sin(a), ex = (dx * c - dn * s) * c, en = (dx * s + dn * c) * c;
    r = surfaceAt(st.x + ex, st.n + en, st.y, st.layer);
    if (r) return r;
  }
  why = w;
  return null;
}
export function placeAt(x, n, y = null) { // 直接放置（視點、落地、起點）：y 為 null 時優先地面
  const c = [];
  let solid = false;
  for (const d of DECKS) { if (x < d.bb[0] || x > d.bb[1] || n < d.bb[2] || n > d.bb[3]) continue; const dy = d.yAt(x, n); if (dy !== null) { c.push({ x, n, y: dy, layer: d.id }); if (d.solid) solid = true; } }
  if (!solid) { const g = groundInfo(x, n); if (g !== null) c.push({ x, n, y: g, layer: 'ground' }); }
  if (!c.length) return null;
  if (y === null) return c.find((o) => o.layer === 'ground') || c[0];
  return c.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a));
}
export function nearestSafe(x, n) { // 最近的安全節點（開發跳轉，不算步行成功）
  const list = Object.entries(NODES).map(([id, o]) => ({ id, name: o.name, p: o.p, d: Math.hypot(o.p[0] - x, o.p[1] - n) })).sort((a, b) => a.d - b.d);
  for (const o of list) { const st = placeAt(o.p[0], o.p[1]); if (st) return { ...o, st }; }
  return null;
}
export function landBelow(x, n, y) { // 飛行鏡頭正下方落地；不可站立（水下、屋頂、巨橋、封閉區）時改落最近安全節點
  const st = placeAt(x, n, y - EYE);
  const bq = BRIDGE.query(x, n, 62), rf = HOOK.roof ? HOOK.roof(x, n) : null; // 鏡頭在洞頂之上（山體外）時不穿山落進洞內
  if (st && st.y <= y + 0.5 && !(bq && st.y > W1.BRIDGE_Y0 - 3) && !(rf !== null && y > rf)) return { st, direct: true, name: '鏡頭正下方' };
  const s = nearestSafe(x, n);
  return s ? { st: s.st, direct: false, name: s.name, why: st ? '上方' : why } : null;
}
// 沿折線實走（0.5 m 步長，與手動相同的碰撞）。from：接續上一段的狀態
export function walkPath(pts, o = {}) {
  const step = o.step || 0.5;
  let st = o.from || placeAt(pts[0][0], pts[0][1]);
  if (!st) return { ok: false, len: 0, up: 0, down: 0, at: [pts[0][0], pts[0][1]], why: `起點不可站立（${why}）` };
  let len = 0, up = 0, down = 0;
  for (let i = o.from ? 0 : 1; i < pts.length; i++) {
    const tx = pts[i][0], tn = pts[i][1];
    let guard = (Math.hypot(tx - st.x, tn - st.n) / step) * 4 + 60;
    for (;;) {
      const dx = tx - st.x, dn = tn - st.n, dist = Math.hypot(dx, dn);
      if (dist < 0.9) break;
      const k = Math.min(step, dist) / dist, r = guard-- > 0 ? tryMove(st, dx * k, dn * k) : null;
      if (!r) return { ok: false, len, up, down, at: [st.x, st.n], y: st.y, why: guard <= 0 ? `繞不過去（${why}）` : why, end: st };
      len += Math.hypot(r.x - st.x, r.n - st.n);
      if (r.y > st.y) up += r.y - st.y; else down += st.y - r.y;
      st = r;
    }
  }
  return { ok: true, len, up, down, end: st };
}
// 飛行鏡頭高度限制：在洞內（上一幀或這一幀低於洞頂）時夾在洞底與洞頂之間；其餘不鑽進封頂山體
export function flyClamp(x, n, y, yPrev) {
  const rf = HOOK.roof ? HOOK.roof(x, n) : null;
  if (rf !== null) { const g = groundY(x, n); if (rf - g > 3.4 && Math.min(y, yPrev) < rf - 1) return Math.min(Math.max(y, g + 2), rf - 1.2); }
  return Math.max(y, sealedY(x, n) + 2);
}
export const routePts = (id, rev) => { const p = ROUTE[id].pts; return rev ? p.slice().reverse() : p; };
export const surfY = (r, p) => (r.type === 'deck' ? p[2] : groundY(p[0], p[1]));
export function routeStats(r) { // 圖上長度、高差、坡度（20 m 窗）、步行／跑步耗時
  const p = r.pts, k = p.length, ys = p.map((q) => surfY(r, q));
  let up = 0, down = 0, maxG = 0, at = 0;
  for (let i = 1; i < k; i++) { const dy = ys[i] - ys[i - 1]; if (dy > 0) up += dy; else down -= dy; }
  for (let i = 4; i < k; i++) { const g = Math.abs(ys[i] - ys[i - 4]) / Math.max(1, p[i][3] - p[i - 4][3]); if (g > maxG) { maxG = g; at = i - 2; } }
  const len = r.poly.total;
  return { len, up, down, y0: ys[0], y1: ys[k - 1], avg: (ys[k - 1] - ys[0]) / Math.max(1, len), maxG, maxAt: [p[at][0], p[at][1]], tWalk: len / WALK.walk, tRun: len / WALK.run, flat: len > 1200 && up + down < 30 };
}

// ---------------------------------------------------------------- 導覽與視點
const seq = (...ids) => ids.map((id) => [id, 0]);
const rev = (segs) => segs.slice().reverse().map(([id, r]) => [id, r ? 0 : 1]);
const HALF = seq('e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7a', 'e7b', 'e8'), LOOP = [...HALF, ...seq('e9', 'e10', 'e11', 'e12', 'e13'), ['e1', 1]];
export const TOURS = [
  { id: 'entry', name: '石門→林口→下山路→科里基昂（M1／M2 原路）', segs: seq('west', 'm2road') },
  { id: 'loop-half', name: '環線前半：主城→波羅斯→渡河→高原村', segs: HALF },
  { id: 'loop', name: '城鎮環線（順向閉環）', segs: LOOP },
  { id: 'loop-rev', name: '城鎮環線（逆向閉環）', segs: rev(LOOP) },
  { id: 'arachne', name: '支線：北岸岔口→密林→阿拉克涅洞內神殿', segs: seq('s1', 's2', 's2in') },
  { id: 'lake', name: '支線：北岸岔口→山林→湖東稜→湖岸', segs: seq('s1', 's3', 's3b') },
  { id: 'mesa', name: '支線：西坡岔路→草甸→孤台下', segs: seq('s4') },
  { id: 'quarry', name: '支線：高原村→坑緣→坑底', segs: seq('s5', 's6') },
  { id: 'river', name: '主殿進路一：波羅斯→峽谷→湧泉→天階→一樓', segs: seq('r1', 'r2', 'r3') },
  { id: 'oldroad', name: '主殿進路二：坡腳→折返彎岔口→隱蔽古階→並橋古道→二樓前廊', segs: seq('e7a', 'o1', 'o2', 'o3', 'o4') },
];
export const TOUR = Object.fromEntries(TOURS.map((t) => [t.id, t]));
export const tourRev = (t) => ({ id: `${t.id}~`, name: `${t.name}（回程）`, segs: rev(t.segs) });
export function walkTour(t, o = {}) { // 逐段實走；任一段失敗即停
  const segs = [];
  let st = null, len = 0, ok = true;
  for (const [id, rv] of t.segs) {
    const r = ROUTE[id], res = walkPath(routePts(id, rv), { from: st, step: o.step });
    segs.push({ id, rev: rv, name: r.name, type: r.type, ...res });
    len += res.len;
    if (!res.ok) { ok = false; break; }
    st = res.end;
  }
  return { id: t.id, name: t.name, ok, len, segs };
}
const isleC = [LAKE.isle[0], LAKE.isle[1]], mesaC = [MESA.x, MESA.n], quarryC = [QX, QN];
const wv = (id, grp, name, node, az, el, o = {}) => ({ id, mode: 'walk', grp, name, p: Array.isArray(node) ? node : P(node), az: Array.isArray(az) ? bearingTo(Array.isArray(node) ? node : P(node), az) : az, el, ...o });
function rimView() { // 坑緣俯看點：沿坑道自坑緣往下，取第一個看得到殿前坑底（殿身全見）的路面內緣站位；外緣只見屋尖
  for (const p of ROUTE.s6.pts) {
    const d = Math.hypot(p[0] - QX, p[1] - QN) || 1, ux = (QX - p[0]) / d, un = (QN - p[1]) / d;
    for (const o of [2, 0]) {
      const x = p[0] + ux * o, n = p[1] + un * o, st = placeAt(x, n);
      if (!st) continue;
      const e = [x, n, st.y + EYE];
      if (sees(e, [QX - ux * 30, QN - un * 30, QUARRY.floor + 3], 6)) return { p: [x, n], el: Math.round(Math.atan2(QUARRY.floor + 12 - e[2], d) / D2R) };
    }
  }
  return { p: P('quarryRim'), el: -20 };
}
const RIMV = rimView(), o4p = ROUTE.o4.pts, hallBack = [...o4p].reverse().find((p) => p[3] <= o4p[o4p.length - 1][3] - 70) || o4p[0]; // 前廊外 70 m 的古道路面
const fv = (id, name, pos, az, el, o = {}) => ({ id, mode: 'fly', grp: 'M3b 飛行觀察', name, pos, az: Array.isArray(az) ? bearingTo(pos, az) : az, el, ...o });
export const VIEWS = [
  fv('f-bridge', '沿橋西端至主殿', [-3050, 1190, 545], 99, -5),
  fv('f-river', '沿河上溯', [-1750, -560, 42], [-1330, -120], -3),
  fv('f-lake', '從湖西支稜越過山林', [-3000, 700, 260], 85, -14),
  fv('f-quarry', '從南部草甸進入採石場', [450, -1850, 215], quarryC, -8),
  fv('f-isle', '湖心島與孤櫻（開發視點，步行不可達）', [LAKE.isle[0] + 80, LAKE.isle[1] - 46, LAKE.y + 16], isleC, -7, { dev: true }),
  fv('f-mesa', '孤台頂神殿（開發視點，步行不可達）', [MESA.x + 150, MESA.n + 90, MESA.top + 34], mesaC, -11, { dev: true }),
  fv('f-under', '橋下仰看（峽谷中段）', [...fromG(700, -40), 130], 50, 38, { dev: true }),
  wv('w-mouth', '原視點對照', '林口（M1 原視點）', 'mouth', 80, 3),
  wv('w-city', '原視點對照', '初見洞城（M2 原視點）', fromC(-315.4, 160), 297, -3),
  wv('w-old', '原視點對照', '古道側望（M1 原視點）', fromG(900, 300), 320, 0),
  wv('w-fwd', '原視點對照', '古道前望（M1 原視點）', fromG(800, 300), 32, 9),
  wv('w-poros', 'M4 環線', '波羅斯村（渡口聚落）', 'poros', FU.c, 0),
  wv('w-ford', 'M4 環線', '上游渡口北岸', 'fuN', FU.S, -2),
  wv('w-scarp', 'M4 環線', '高原北緣回望平原（嶺線）', 'scarpTop', P('fuS'), -8),
  wv('w-hv', 'M4 環線', '高原村（圍合聚落）', [HAMLET.x + 6, HAMLET.n - 4], 300, 2),
  wv('w-fork', 'M4 環線', '西坡岔路', 'fork', mesaC, 3),
  wv('w-fd', 'M4 環線', '下游渡口北岸', 'fdN', FD.S, -2),
  wv('w-fn', 'M5 支線', '入林前（林中岔口）', 'fn', 345, 3),
  wv('w-ara', 'M5 支線', '阿拉克涅洞口', [ARA.mx, ARA.mn - 26], 0, 6),
  wv('w-ridge', 'M5 支線', '湖東稜：首次見湖', 'lakeRidge', isleC, -5),
  wv('w-shore', 'M5 支線', '湖北岸：島、倒影與孤櫻', 'lakeNorth', isleC, -1),
  wv('w-plain', 'M6 高原', '平原仰望（西南岔口）', 'j', mesaC, 5),
  wv('w-meadow', 'M6 高原', '草甸長視距', 'meadow', mesaC, 3),
  wv('w-mesa', 'M6 高原', '孤台前仰看', 'mesaFoot', mesaC, 14),
  wv('w-rim', 'M6 高原', '採石場坑緣俯看（坑道內緣）', RIMV.p, quarryC, RIMV.el),
  wv('w-pit', 'M6 高原', '坑底神殿前', 'quarryFloor', quarryC, 6),
  wv('w-gorge', 'M7 主殿', '峽谷口北岸（跟著橋與河）', 'gorgeMouth', 50, 12),
  wv('w-spring', 'M7 主殿', '山腳湧泉：天階起點', 'springFoot', P('floor1'), 22),
  wv('w-f1', 'M7 主殿', '主殿一樓入口（天階上段仰看門廊）', fromG(1300, 0), P('floor1'), 34),
  wv('w-oldfoot', 'M7 主殿', '隱蔽古階下', 'oldFoot', P('ledgeWest'), 24),
  wv('w-hall', 'M7 主殿', '二樓前廊外（前庭看柱廊與 Boss 門）', [hallBack[0], hallBack[1]], fromG(G.L + 34, 0), 8),
];
export const VIEW = Object.fromEntries(VIEWS.map((v) => [v.id, v]));
export const viewOf = (id) => VIEW[id] || EXTRA.views.find((v) => v.id === id) || null; // 含 M10／M11 追加視點
export function tourOf(id) { // 導覽的實走折線（含追加導覽；id 尾端 ~ 為回程）
  const back = id.endsWith('~'), base = id.replace(/~$/, ''), t = TOUR[base] || EXTRA.tours.find((o) => o.id === base);
  if (!t) return null;
  const pts = [];
  if (t.pts) pts.push(...t.pts); else for (const [rid, rv] of t.segs) for (const p of routePts(rid, rv)) pts.push(p);
  if (back) pts.reverse();
  return { id: back ? `${base}~` : base, name: back ? `${t.name}（回程）` : t.name, pts };
}

// ---------------------------------------------------------------- 標記（開發圖層；預設不顯示）
const off = (pts, o) => pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] + ((b[1] - a[1]) / l) * o, p[1] - ((b[0] - a[0]) / l) * o]; });
const R3 = ROUTE.r3, r3cut = (f0, f1) => R3.pts.filter((p) => p[3] >= f0 * R3.poly.total && p[3] <= f1 * R3.poly.total);
export const STAIR = { // 溯河天階分段（沿實際路程）：C 0–20%、B 20–70%、A 70–100%（A 對齊橋軸的連續巨階，無怪）
  segs: [['C', 0, 0.2, '天然岩階與瀑霧'], ['B', 0.2, 0.7, '岩盤混合破碎古階'], ['A', 0.7, 1, '連續巨階（無怪）']],
  aS0: 1268, aS1: 1364, aHalf: 36, run: 1.2, // A 段巨階：橋軸 s 1268–1364、寬 72 m
  bPatches: [fromG(1178, -128), fromG(1206, -96), fromG(1240, -44)], // B 段殘階（順坡向）
};
export const MARKS = [
  { type: 'ram', name: '裂岩角羊活動帶 C・B（北側界線）', pts: off(r3cut(0, 0.7), -42) },
  { type: 'ram', name: '裂岩角羊活動帶 C・B（南側界線）', pts: off(r3cut(0, 0.7), 42) },
  { type: 'ram-stop', name: 'A 段無怪界線（追擊在此收止）', pts: [fromG(STAIR.aS0, -80), fromG(STAIR.aS0, 80)] },
  { type: 'flank', name: '側向接近位置（北壁緩階）', p: fromG(1195, -225) },
  { type: 'flank', name: '側向接近位置（北壁緩階）', p: fromG(1240, -170) },
  { type: 'flank', name: '側向接近位置（南側岩腳）', p: fromG(1236, 70) },
  ...PADS.map((pd, i) => ({ type: 'rest', name: `可停留處 ${i + 1}（白盒平台）`, p: pd.p })),
  { type: 'rest', name: '可停留處 4（一樓階頂平台）', p: fromG(1370, 0) },
  { type: 'hint', name: 'NPC 提示預留：波羅斯村', p: P('poros') },
  { type: 'hint', name: 'NPC 提示預留：高原村', p: P('hv') },
  { type: 'hint', name: '古道岔口（無路標；走錯岔口即入）', p: P('hairpin') },
  { type: 'door', name: 'Boss 門（二樓，+318）', p: fromG(G.L + 34, 0), y: W1.E_Y },
  { type: 'door', name: '橋頭門（三樓，+470，不可達）', p: fromG(G.L + 34, 0), y: W1.BRIDGE_Y1 },
  { type: 'door', name: 'Boss 房後升層階梯（未建，位置標記）', p: fromG(G.L + 86, 0), y: W1.E_Y },
];
export const CHAINS = (() => { // 鎖鏈占位：沿橋每 700 m 一對，向上淡出於 +830（頂端固定點不建）
  const out = [];
  for (let s = 500, i = 0; s < BRIDGE.total - 500; s += 700) {
    while (i < BRIDGE.pts.length - 2 && BRIDGE.len[i + 1] < s) i++;
    const a = BRIDGE.pts[i], b = BRIDGE.pts[i + 1], t = (s - BRIDGE.len[i]) / (BRIDGE.len[i + 1] - BRIDGE.len[i]), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const x = lerp(a[0], b[0], t), n = lerp(a[1], b[1], t), rx = (b[1] - a[1]) / l, rn = -(b[0] - a[0]) / l;
    out.push([x + rx * 50, n + rn * 50], [x - rx * 50, n - rn * 50]);
  }
  return out;
})();
export const CHAIN_TOP = 830;

// ---------------------------------------------------------------- 視線（封頂地表）
export function sees(from, to, skipEnd = 14, step = 8) {
  const dx = to[0] - from[0], dn = to[1] - from[1], dy = to[2] - from[2], L = Math.hypot(dx, dn, dy), k = Math.ceil(L / step);
  for (let i = 1; i < k; i++) {
    const t = i / k;
    if (L * (1 - t) < skipEnd) break;
    if (sealedY(from[0] + dx * t, from[1] + dn * t) > from[2] + dy * t + 0.3) return false;
  }
  return true;
}
export const eyeAt = (p) => { const st = placeAt(p[0], p[1]); return [p[0], p[1], (st ? st.y : groundY(p[0], p[1])) + EYE]; };
export const TARGETS = {
  lake: [LAKE.x + 60, LAKE.n + 70, LAKE.y + 0.3], isleRoof: [LAKE.isle[0] - 6, LAKE.isle[1] + 4, LAKE.roof], sakura: [SAKURA[0].x, SAKURA[0].n, LAKE.isleTop + 12],
  arachne: [-1386, 1108, ARA.y + 10], aeolus: [MESA.x, MESA.n, MESA.top + 20], hephaestus: [QX, QN, QUARRY.floor + 20],
  atlasGable: [...fromG(G.L, 0), 730], cityGate: [...fromC(0, 0), W2.PLAIN_Y + 8],
};

// ---------------------------------------------------------------- 紀錄：採納的布局調整、未完成分欄
export const ADOPTED = [
  '稜後湖沿用 M3 占位（林口山北麓，湖面 +77）；湖畔看得到巨橋，是否遮橋不在本輪決定。支線自湖東側外坡上稜（湖緣 +94）再下到東岸與北岸；南、西岸保留無遺跡的自然岸段，渡湖不做。',
  '並橋古道入口採「保持原東段」：+318 岩棚向西沿用到峽谷口南肩（s 56），再以五折古階（樓板型，不改地形）落到南肩西腳；岔口設在高原北坡折返彎，無路標。入口遮蔽（林木、岩肩）留待環境美術。',
  '高原北緣保留斷崖：高原村北側與西坡各用三折山路＋局部削坡（縱坡上限 20%），不改高原函式。',
  '兩處渡河先用可替換的白盒簡橋（上游約 250 m、下游約 270 m），標為暫定，不代表渡河技術方案。',
  '阿拉克涅洞口由 (−1500, 1140) 下移到主稜山腳 (−1500, 1040)，原位置坡度超過 100%；洞室為 L 形（直廊 74 m 轉東入洞廳），神殿在轉角後才看得見，洞頂封閉。',
  '孤台支線止於台北側約 370–400 m 的仰看點：台腳（距台心 163 m）被台緣擋住，看不到台頂殿。',
  '溯河線走峽谷北岸乾地（距河心 150 m）；天階沿用谷頭 60% 天然坡，只加 A 段巨階、B 段殘階與三處平台量體，不改 M1 地形。',
  '主殿一樓室內、三樓橋殿、孤台頂、湖心島皆不可步行進入（列入未施工／未決）。科里基昂洞內城已由 M10 開洞為白盒可走（建築只看外觀）。',
];
export const PENDING = {
  undecided: ['渡湖方式與湖心島上岸（湖岸止步）', '湖畔是否完全遮住巨橋', '兩處渡河的正式技術方案（簡橋為暫定）', '孤台頂神殿的登頂方式（目前只到台下仰看）', '打完 Boss 後能否上橋'],
  unbuilt: ['科里基昂全城的正式模型、材質與室內（M10 已開洞，僅白盒量體；建築不可進入）','主殿一樓室內與通往二樓的室內階梯', 'Boss 房與通往第 39 層的升層階梯（僅位置標記）', '古階入口的林木與岩肩遮蔽', '天階 C 段天然岩階與瀑霧的造型（目前為天然坡）', '鎖鏈正式數量、間隔與接橋細節（占位 淡出於 +830）'],
  devOnly: ['湖心島與孤櫻近看（飛行視點 f-isle）', '孤台頂神殿（飛行視點 f-mesa）', '巨橋橋面與三樓橋頭門（飛行）', '任何「視點」選單、回最近安全點、鏡頭下方落地：皆為開發跳轉，不列為步行成功'],
};
