// AI-assisted（Claude Code）· 第 38 層 M21 下山道 blockout：世界數學（不依賴 three，Node 可直接載入）。
// 只在網址帶 road=21 時生效（W2.ROAD21）；其餘網址與 Node 預設本檔不改任何東西。
// 依層主 2026-12-22 確認的 A／B 段：開闊草坡 → 山洞 1（約 40 m）→ 臨谷岩廊（約 40 m，左側河谷、右側山壁、石柱間隙由窄到寬）
// → 山洞 2（約 25 m，往山側收）→ 沿溪下坡 → 古代石基木橋（約 28 m）→ 折回原線。木橋外移由 m2-world 的 ROAD21 路線負責。
// 本檔：地形（山壁、山脊肋、溪谷與瀑布崖）、木橋樓板、洞壁／石柱／護欄碰撞、視點、導覽、岩窗見橋的視線檢查。全部為白盒暫定值。
// 里程 d＝M8 m2road 自林口起算（與 M11 相同）；側向 o：右手為正（下山方向右手＝山側）。
import * as W1 from './m1-world.js';
import * as W2 from './m2-world.js';
import * as M8 from './m8-world.js';
import * as M11 from './m11-world.js';
import { buildAll, hitSegs } from './m21-rules.js'; // 沿路素材規則：矮牆與散件的實例清單、碰撞線段
import * as V from './m21-vista.js'; // 觀景石台 A v0.3：淺潭、雙台地、白色巨拱

const { EXT, ss, lerp, clamp, fbm, makePoly, spline } = W1;
export const ON = W2.ROAD21;
const R = M8.ROUTE.m2road;

// ---- 分段（m2road 里程）
export const Z = {
  t1: [190, 230], // 山洞 1：穿過自山體伸向河谷的山脊肋
  gal: [230, 270], // 臨谷岩廊：左側石柱與矮欄，最後一個開口（win）向前斜開
  win: [257, 268],
  t2: [270, 296], // 山洞 2：只在右側靠山，左側岩殼薄，讓岩窗視線從洞口左邊越過
  bridge: [321, 349], // 木橋（樓板）；兩端古代石造橋台，河心一座石墩
  cliff: [180, 290], // 右側山壁抬高範圍（300 m 前收完：之後路轉向東，右手變成溪谷）
};
export const ROAD_END = (() => { const g = W2.fromC(0, 0), P = R.pts; let b = 0; for (let i = 0; i < P.length; i++) if (Math.hypot(P[i][0] - g[0], P[i][1] - g[1]) < Math.hypot(P[b][0] - g[0], P[b][1] - g[1])) b = i; return P[b][3] - 20; })(); // 主路石鋪鋪到城門前 20 m（與 M14 同式）
export const HW = { tun: 3.4, galL: 4.2, deck: 1.7 }; // 洞內淨寬半寬、岩廊左側石柱線、橋面半寬

// ---- 路線取樣（與 M11.at 相同的定義，但側向距離可到 60 m）
export const at = (d) => M11.at(d);
export const SHOULDER11 = M11.SHOULDER, EAVE11 = M11.EAVE; // M11 谷側山肩（碰撞帶仍在 M11；road=21 時外觀改由 m21-build 以岩材重建）
export const off = (o, s) => M11.off(o, s);
export function lat(x, n, maxD = 60) {
  const q = R.poly.query(x, n, maxD);
  if (!q) return null;
  const P = R.pts, i = Math.min(q.i, P.length - 2), a = P[i], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { d: R.poly.at(q, 3), o: ((x - a[0]) * (b[1] - a[1]) - (n - a[1]) * (b[0] - a[0])) / l, dist: q.d };
}
// 路面高（含 ROAD21 的坡度微調）：直接讀 M2PATH 存的 roadY
export function roadAt(x, n) { const q = W2.M2PATH.query(x, n, 40); return q ? W2.M2PATH.at(q, 2) : null; }
export const roadD = (d) => { const o = at(d); return roadAt(o.p[0], o.p[1]); };
const inZ = (d, z, pad = 0) => d >= z[0] - pad && d <= z[1] + pad;

// ---- 溪流：自右側（西）瀑布崖下的水潭，向東穿過木橋河心，往河谷流下。[x, n, 水面高]
const BMID = at((Z.bridge[0] + Z.bridge[1]) / 2);
export const DECK_MID = ON ? roadD((Z.bridge[0] + Z.bridge[1]) / 2) : 0;
export const WATER_MID = DECK_MID - 13; // 橋面到溪面約 13 m
const brgT = BMID.t; // 橋軸方向；溪流大致垂直橋軸，自右（西）向左（東）
const cAt = (k, y) => [BMID.p[0] + BMID.r[0] * k, BMID.p[1] + BMID.r[1] * k, y]; // 沿橋軸右手（上游）k 公尺
export const CREEK = ON ? makePoly([
  cAt(46, WATER_MID + 2.4), cAt(34, WATER_MID + 1.8), cAt(20, WATER_MID + 1.0), cAt(8, WATER_MID + 0.3), cAt(0, WATER_MID),
  cAt(-12, WATER_MID - 1.2), cAt(-26, WATER_MID - 3.2), cAt(-42, WATER_MID - 6.5), cAt(-60, WATER_MID - 11), cAt(-80, WATER_MID - 17),
].map(([x, n, y], i, A) => { const k = [46, 34, 20, 8, 0, -12, -26, -42, -60, -80][i]; const wob = 3.2 * Math.sin(k / 9) * ss(Math.abs(k) / 10); return [x + brgT[0] * wob, n + brgT[1] * wob, y]; })) : null;
// 水潭與瀑布（層主 2026-12-22：瀑布要更大更高）：潭半徑 9 m；崖頂高出潭面約 30 m，水幕寬約 7 m
export const POOL = ON ? { c: cAt(51, 0).slice(0, 2), r: 9, y: WATER_MID + 2.4 } : null;
export const FALL = ON ? { p: cAt(69, 0).slice(0, 2), lip: cAt(60.5, 0).slice(0, 2), top: WATER_MID + 2.4 + 30, w: 7 } : null; // 瀑布崖（平頂中心 p、瀑口 lip）

// ---- 岔路（層主 2026-12-22 確認的 A／B／C，可自由取捨；白盒）。以主路 (里程, 側向) 定控制點，樣條後每 2 m 取樣
// A 觀景石台：草坡段往河谷側繞到一座填方石台，山洞 1 前接回。B 水潭：木橋南端沿溪南岸往上游到潭邊石台，原路返回。
// C 半埋柱廊：C 段往河谷側分出，穿過兩排半埋古柱與石板地，再接回古道。
const brXY = (ctrl) => { const raw = spline(ctrl.map((c) => (c.length === 2 ? off(at(c[0]), c[1]) : c)), 6), out = [raw[0]]; let acc = 0;
  for (let i = 1; i < raw.length; i++) { const a = raw[i - 1], b = raw[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); acc += l; if (i === raw.length - 1) { if (acc < 1 && out.length > 1) out.pop(); out.push(b); } else if (acc >= 2) { out.push(b); acc = 0; } }
  return out; };
const bAt = (k, t) => { const c = cAt(k, 0); return [c[0] + brgT[0] * t, c[1] + brgT[1] * t, 0]; }; // 溪岸世界座標（第三值 0 只用來和 [里程, 側向] 區分）：上游 k 公尺、往橋南 t 公尺
export const BR = ON ? [
  { id: 'r21a', key: 'A', name: '岔路 A・觀景石台', hw: 1.3, loop: true, d0: 118, d1: 182, ctrl: [[118, -2.5], [125, -8], [135, -14], [148, -17.5], [161, -15], [173, -9], [182, -2.5]], plat: { at: 148, o: -17.5, r: 6, lift: 0.4 } }, // 草坡外緣的自然肩部；不大幅填高（M18／M19 會在陡填方上長出岩壁擋視野）
  { id: 'r21b', key: 'B', name: '岔路 B・水潭與瀑布', hw: 1.2, loop: false, d0: 353, ctrl: [[353, 2.8], bAt(8, 15), bAt(18, 14), bAt(28, 13), bAt(37, 12.5), bAt(44, 12)], plat: { at: 'end', r: 4.5, lift: 0 } },
  { id: 'r21c', key: 'C', name: '岔路 C・半埋柱廊', hw: 1.5, loop: true, d0: 505, d1: 590, ctrl: [[505, -2.8], [514, -12], [527, -21], [545, -25], [563, -23], [578, -13], [590, -2.8]], colon: [0.3, 0.75] },
] : [];
const { VISTA } = V; // A 台心與主視角眼位；地形與巨拱見 m21-vista.js
export { V as VISTA21 };
// 細格地表片矩形（世界中心、半長、軸向）：m3.js 依此在實景時挖空遠近地表，m21-build 依此建 2.5 m 細格片
export const CUTS = ON ? V.PATCHES.map((P) => ({ id: P.id, c: V.xn((P.d0 + P.d1) / 2, (P.k0 + P.k1) / 2), hd: (P.d1 - P.d0) / 2, hk: (P.k1 - P.k0) / 2, D: V.Dv, K: V.Kv, P })) : [];
let BR_OFF = false; // 計算岔路縱斷面時暫停岔路整平（取自然地表）
function brGrade(x, n, m) {
  for (const b of BR) {
    if (!b.poly) continue;
    if (b.pc) { const r = Math.hypot(x - b.pc[0], n - b.pc[1]); if (r < b.plat.r + 12) m = lerp(b.py, m, ss((r - b.plat.r) / (b.py > m ? 3 + 0.5 * (b.py - m) : 4))); } // 先平台
    const q = b.poly.query(x, n, b.hw + 6); // 後步道：步道帶內恆等於縱斷面
    if (q) { const ty = b.poly.at(q, 2); m = lerp(ty, m, ss((q.d - b.hw - 0.5) / (ty > m ? 4 + 0.6 * (ty - m) : 3.5))); }
  }
  return m;
}

// ---- 地形塑形（掛在 EXT.height 最外層）
function shape21(x, n, m) {
  if (x < -2130 || x > -1880 || n < -20 || n > 420) return m;
  // 1 溪谷與水潭（先算，最後取 min）
  let carve = 1e9;
  const cq = CREEK.query(x, n, 34);
  if (cq) { const bed = CREEK.at(cq, 2) - 1.2, c = cq.d; carve = bed + (c < 2.6 ? 0 : (c - 2.6) * 1.3 + 0.012 * (c - 2.6) * (c - 2.6) * 6) + 1.5 * (fbm(x / 7, n / 7) - 0.5) * ss((c - 3) / 4); }
  { const dp = Math.hypot(x - POOL.c[0], n - POOL.c[1]); if (dp < 22) carve = Math.min(carve, POOL.y - 2 + Math.max(0, dp - POOL.r) * 9); } // 潭壁近直立，不削到瀑布崖頂
  { // 瀑布崖：水潭上游一塊平頂岩崖，面向水潭的一側由水潭削成陡壁
    const df = Math.hypot(x - FALL.p[0], n - FALL.p[1]);
    if (df < 26) m = Math.max(m, lerp(m, FALL.top + 2 * fbm(x / 6, n / 6) + 4 * ss((df - 6) / 14), 1 - ss((df - 10) / 16))); // 平頂往後略升，像山體的一層台
  }
  const L = lat(x, n, 60);
  if (L) {
    const { d, o } = L, ry = roadD(clamp(d, 0, 760));
    if (ry !== null) {
      // 2 右側山壁：路心 10 m 外抬到路面 + 26–30 m（與既有山嘴取大）
      if (o > 9 && d > Z.cliff[0] - 14 && d < Z.cliff[1] + 10) {
        const zw = ss((d - Z.cliff[0] + 14) / 16) * (1 - ss((d - Z.cliff[1]) / 10)), H = 27 + 6 * (fbm(x / 23, n / 23) - 0.5);
        const w = zw * ss((o - 9) / 13);
        if (w > 0) m = Math.max(m, lerp(m, ry + H + 2 * (fbm(x / 9, n / 9) - 0.5), w));
      }
      // 3 山洞 1 的山脊肋：左側（河谷側）也抬起，像一道伸向河谷的支稜；路心 10 m 內交給岩殼
      if (o < -9 && inZ(d, Z.t1, 10)) {
        const rw = ss((d - Z.t1[0] + 10) / 12) * (1 - ss((d - Z.t1[1] + 2) / 12));
        const w = rw * ss((-o - 9) / 5) * (1 - ss((-o - 30) / 22)), top = ry + 13 - 0.22 * Math.max(0, -o - 14) + 1.5 * (fbm(x / 8, n / 8) - 0.5);
        if (w > 0) m = Math.max(m, lerp(m, top, w));
      }
      // 3b 岩廊外側落向河谷：石柱線外 1.5 m 起往下削（只削不填；山洞 2 洞口前 12 m 收住，不碰沿溪步道）
      if (o < -5.6 && d > Z.gal[0] + 2 && d < Z.t2[0] + 12) {
        const w = ss((d - Z.gal[0] - 2) / 8) * (1 - ss((d - Z.t2[0] - 2) / 10)), dropY = ry - 2 - 9 * ss((-o - 5.6) / 8) - 0.15 * Math.max(0, -o - 13.6);
        if (w > 0 && dropY < m) m = lerp(m, dropY, w);
      }
    }
  }
  m = Math.min(m, carve);
  if (!BR_OFF) m = brGrade(x, n, m);
  // 5 視線帶：岩窗→木橋的視線下方 6 m 寬內，地表至少低於視線 2.5 m（不動路面與橋）
  if (SIGHT) {
    const sx = SIGHT.b[0] - SIGHT.a[0], sn = SIGHT.b[1] - SIGHT.a[1], L2 = sx * sx + sn * sn, t = clamp(((x - SIGHT.a[0]) * sx + (n - SIGHT.a[1]) * sn) / L2, 0, 1);
    const dd = Math.hypot(x - SIGHT.a[0] - sx * t, n - SIGHT.a[1] - sn * t);
    if (t > 0.12 && t < 0.86 && dd < 9) {
      const lim = lerp(SIGHT.a[2], SIGHT.b[2], t) - 2.5, rq = W2.M2PATH.query(x, n, 7);
      if (!rq && m > lim) m = lerp(lim, m, ss((dd - 5) / 4));
    }
  }
  return m;
}
// ---- C 段人跡（木橋→初見）：自然漸增到文明。z1 疏林只有石堆；z2 草甸古道：殘缺石板＋斷續矮牆＋石燈籠；z3 山嘴前：完整石板＋連續矮牆＋路燈＋休憩亭
// 臨谷在左（o < 0）。矮牆貼左路緣外（o −4.1），在 C 岔路兩個路口與亭子入口留缺口。
export const TRACE = { z: [350, 480, 590, 748], walls: [], lamps: [], cairns: [], miles: [], sign: null, pav: null, bb: null, kit: null };
// 沿路素材套件（m21-rules／m21-kit）：帶 art 才有畫面，所以碰撞也只在帶 art 時換；網址 kit=0 回到舊畫法
const QK = (() => { try { return new URLSearchParams((globalThis.location && globalThis.location.search) || ''); } catch (e) { return null; } })();
export const KIT = !!(ON && QK && QK.get('art') && QK.get('kit') !== '0');
export const inKit = (d) => !!TRACE.kit && d >= TRACE.kit.range[0] && d <= TRACE.kit.range[1]; // 該里程改由規則產生：舊矮牆與舊散置石板不畫也不擋
export function kitOff() { TRACE.kit = null; } // 套件載入失敗時：不畫就不擋
if (ON) {
  const T = TRACE, WO = -4.1, gaps = [[496, 514], [581, 599]], pav = { d: 618, o: -10.5, r: 4.4, w: 3.2 };
  T.pav = pav; gaps.push([pav.d - 4, pav.d + 4]);
  const free = (a, b) => !gaps.some((g) => b > g[0] && a < g[1]);
  for (let d = 484, i = 0; d < 580; i++) { // z2：斷續的殘牆，越往下越連續
    const len = 3 + 5 * W1.rnd(i, 201), gap = 2 + 7 * W1.rnd(i, 203) * (1 - (d - 480) / 110);
    if (free(d, d + len)) T.walls.push({ d0: d, d1: d + len, o: WO, h: 0.35 + 0.4 * W1.rnd(i, 205), ruin: true });
    d += len + gap;
  }
  for (const [a, b] of [[599, pav.d - 4], [pav.d + 4, 746]]) T.walls.push({ d0: a, d1: b, o: WO, h: 0.8, ruin: false });
  for (const [d, o] of [[392, -4.6], [436, -4.8], [468, -4.5]]) T.cairns.push({ d, o });
  for (const d of [528, 566]) T.lamps.push({ d, o: 4.4, kind: 'lantern' }); // 石燈籠
  for (let d = 604, k = 0; d <= 744; d += 20, k++) if (Math.abs(d - pav.d) > 6) T.lamps.push({ d, o: k % 2 ? WO : 4.4, kind: 'post' }); // 路燈（左側：舊矮牆在時立在牆頂；規則化套件的範圍內落地，見 m21-build）
  T.sign = { d: 595, o: 4.2 };
  const s0 = at(pav.d), c = off(s0, pav.o); pav.c = c; pav.y = roadD(pav.d) + 0.15; pav.t = s0.t; pav.rgt = s0.r;
  pav.posts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [c[0] + s0.t[0] * a * pav.w * 0.5 + s0.r[0] * b * pav.w * 0.5, c[1] + s0.t[1] * a * pav.w * 0.5 + s0.r[1] * b * pav.w * 0.5]);
  for (const L of T.lamps) { const p = off(at(L.d), L.o); L.x = p[0]; L.n = p[1]; }
  for (const C of T.cairns) { const p = off(at(C.d), C.o); C.x = p[0]; C.n = p[1]; }
  { const p = off(at(T.sign.d), T.sign.o); T.sign.x = p[0]; T.sign.n = p[1]; }
  if (KIT) { // 初見點的兩座里程石：位置沿用 M16（初見點前後 10.5 m、朝城一側離路心 4.65 m），改成落地有基座（m21-build）；kit=0 時仍由 M14 畫舊的
    const s = at(M11.S_RV), c = W2.fromC(120, 0), side = (c[0] - s.p[0]) * s.r[0] + (c[1] - s.p[1]) * s.r[1] > 0 ? 1 : -1;
    for (const d of [M11.S_RV - 10.5, M11.S_RV + 10.5]) { const p = off(at(d), side * 4.65); T.miles.push({ d, o: side * 4.65, x: p[0], n: p[1], r: 0.62 }); } }
  { const hw = pav.w / 2, a0 = -hw + 0.3, a1 = hw - 0.3, o0 = hw - 0.55, o1 = hw - 0.15; // 長凳（亭內靠路側，面向河谷）：亭子座標的方框
    pav.bench = { a0, a1, o0, o1 }; }
  const bb = [1e9, -1e9, 1e9, -1e9]; for (let d = 380; d <= 772; d += 4) { const p = at(d).p; bb[0] = Math.min(bb[0], p[0] - 20); bb[1] = Math.max(bb[1], p[0] + 20); bb[2] = Math.min(bb[2], p[1] - 20); bb[3] = Math.max(bb[3], p[1] + 20); }
  T.bb = bb;
}
function trace21(x, n, m) { // 亭子平台：半徑 r 內整平到路面＋0.15，往外 4 m 漸回原地形（含與路面之間的連接坡）
  const P = TRACE.pav; if (!P) return m;
  const dd = Math.hypot(x - P.c[0], n - P.c[1]); if (dd > P.r + 4) return m;
  return lerp(P.y, m, ss((dd - P.r) / 4));
}
export function traceSolid(x, n) {
  const T = TRACE; if (!T.bb || x < T.bb[0] || x > T.bb[1] || n < T.bb[2] || n > T.bb[3]) return false;
  for (const L of T.lamps) if (Math.abs(x - L.x) < 0.35 && Math.abs(n - L.n) < 0.35) return true;
  if (T.pav) for (const q of T.pav.posts) if (Math.hypot(x - q[0], n - q[1]) < 0.28) return true;
  for (const C of T.cairns) if (Math.hypot(x - C.x, n - C.n) < 0.6) return true;
  for (const q of T.miles) if (Math.hypot(x - q.x, n - q.n) < q.r) return true;
  if (T.sign && Math.abs(x - T.sign.x) < 0.3 && Math.abs(n - T.sign.n) < 0.3) return true;
  if (T.pav && T.pav.bench) { const V = T.pav, dx = x - V.c[0], dn = n - V.c[1], a = dx * V.t[0] + dn * V.t[1], o = dx * V.rgt[0] + dn * V.rgt[1], B = V.bench; if (a > B.a0 && a < B.a1 && o > B.o0 && o < B.o1) return true; }
  if (T.kit && hitSegs(T.kit, x, n)) return true; // 矮牆與塌落石堆
  const L = lat(x, n, 8); if (!L || L.o > -3.5 || L.o < -4.8) return false;
  return T.walls.some((w) => L.d >= w.d0 && L.d <= w.d1 && Math.abs(L.o - w.o) < 0.32);
}

// 岩簷兩端的崩坡（第十一步）：原本像被切平的端面，改成往外 9 m 逐級降低的岩坡，坡腳散落岩塊。外觀（m21-struct）與碰撞共用；都在路心 4.3 m 以外
export const EAVE_BLK = [];
export const EAVE_RUN = 9; // 崩坡往外延伸的長度
export const eaveOut = (d) => { const E = M11.EAVE; return d < E.d0 ? E.d0 - d : d > E.d1 ? d - E.d1 : 0; }; // 離岩簷端點多遠（0＝在岩簷里程內）
export const eaveToe = (d) => { const u = eaveOut(d) / EAVE_RUN; return 4.95 + 5.2 * u * u + 0.9 * (fbm(d / 2.2 + 3, 8.4) - 0.25) * clamp(u * 3, 0, 1); }; // 坡腳線（離路心，靠山側為正）：越往外越退離路邊
if (ON) {
  const E = M11.EAVE, F = [[1.2, 0.5, 0.95, 1.0], [2.7, 0.2, 0.6, 0.55], [4.2, 0.4, 1.25, 1.35], [5.6, -0.5, 0.45, 0.35], [6.6, 0.3, 0.9, 0.8]]; // [往外 m, 離坡腳 m, 半徑, 高]
  for (const e of [0, 1]) F.forEach(([u, k, r, h], i) => { const rr = r * (0.8 + 0.4 * W1.rnd(i, 311 + e)), hh = h * (0.8 + 0.4 * W1.rnd(i, 313 + e)), d = (e ? E.d1 : E.d0) + (e ? 1 : -1) * (u + 0.9 * (W1.rnd(i, 315 + e) - 0.5)), o = Math.max(4.35 + rr * 1.12, eaveToe(d) + k), p = off(at(d), E.side * o); EAVE_BLK.push({ d, o: E.side * o, x: p[0], n: p[1], r: rr, h: hh, e, i }); });
}
const EBB = (() => { const E = M11.EAVE, b = [1e9, -1e9, 1e9, -1e9]; for (let d = E.d0 - 12; d <= E.d1 + 12; d += 3) { const p = at(d).p; b[0] = Math.min(b[0], p[0] - 18); b[1] = Math.max(b[1], p[0] + 18); b[2] = Math.min(b[2], p[1] - 18); b[3] = Math.max(b[3], p[1] + 18); } return b; })();
const eaveSolid = (x, n) => { const E = M11.EAVE, L = lat(x, n, 17); if (!L) return false; const u = eaveOut(L.d), o = L.o * E.side; if (u >= 0 && u < EAVE_RUN - (L.d < E.d0 ? 0.6 : 1.4) && o > eaveToe(L.d) + 0.05 && o < 21 && (u > 0 || o < 9)) return true; /* 外緣與坡腳補滿到畫面上仍高出地面約 0.4 m 的地方；山洞側的坡尾較長 */ return EAVE_BLK.some((c) => c.h > 0.6 && Math.hypot(x - c.x, n - c.n) < c.r * 0.88); };

// 岩窗（最後一個開口，站在石柱線內 1 m）→ 橋心橋面上 1 m
let SIGHT = null;
if (ON) {
  const w = at((Z.win[0] + Z.win[1]) / 2), wp = off(w, -(HW.galL - 0.65)); // 貼著矮欄站（欄高 0.7 m）
  SIGHT = { a: [wp[0], wp[1], roadD(w.d) + W1.EYE], b: [BMID.p[0], BMID.p[1], DECK_MID + 1] };
}

// ---- 木橋樓板與碰撞
export const deckY = (x, n) => { const L = lat(x, n, 6); if (!L || !inZ(L.d, Z.bridge) || Math.abs(L.o) > HW.deck) return null; return roadAt(x, n); };
export const COLON = []; // 岔路 C 的半埋柱廊：{ x, n, y, r, h, kind: stand|broken|buried|fallen, dir }
// 瀑腳兩側的落石 [沿橋軸 k, 順橋軸 t, 大小]：外觀在 m21-water；潭邊崖壁旁（t > 0）的四顆走得到，要擋人
export const FALL_ROCKS = ON ? [[58.6, -5.6, 1.5], [57.2, -7.1, 0.9], [58.9, 5.3, 1.3], [56.4, 7.2, 1.7], [55.0, 7.9, 0.8], [59.4, 3.7, 0.7]].map(([k, t, s]) => { const p = bAt(k, t); return { k, t, s, x: p[0], n: p[1], r: t > 0 ? s * 0.9 : 0 }; }) : [];
export function solid21(x, n) {
  if (traceSolid(x, n) || V.vistaSolid(x, n)) return true;
  if (BR[0] && BR[0].stones) for (const q of BR[0].stones) if (Math.abs(x - q.x) < q.r && Math.abs(n - q.n) < q.r) return true; // 四角柱以外接方框近似
  if (BR[0] && BR[0].gaps) { // A 石台矮欄（r ± 0.25 的雙皮牆；碰撞 r − 0.3 到 r + 0.4）；兩個路口缺口 ±0.42 rad 可通行
    const A = BR[0], dx = x - A.pc[0], dn = n - A.pc[1], rr = Math.hypot(dx, dn);
    if (rr > A.plat.r - 0.3 && rr < A.plat.r + 0.4) { const a = Math.atan2(dn, dx); if (A.gaps.every((g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) >= 0.42)) return true; }
  }
  if (x > EBB[0] && x < EBB[1] && n > EBB[2] && n < EBB[3] && eaveSolid(x, n)) return true; // 岩簷兩端崩坡
  for (const c of FALL_ROCKS) if (c.r && Math.abs(x - c.x) < c.r && Math.hypot(x - c.x, n - c.n) < c.r) return true;
  for (const c of COLON) if (c.kind !== 'fallen' && Math.abs(x - c.x) < c.r && Math.hypot(x - c.x, n - c.n) < c.r) return true;
  if (x < -2060 || x > -1960 || n < 230 || n > 380) return false;
  const L = lat(x, n, 18);
  if (!L || Math.abs(L.o) > 17) return false;
  const { d, o } = L;
  if (inZ(d, Z.t1) || inZ(d, Z.t2)) return Math.abs(o) > HW.tun; // 洞壁
  if (inZ(d, Z.gal)) return o > HW.tun || o < -HW.galL + 0.45; // 右側岩壁；左側石柱與矮欄
  return false;
}

// ---- 視點與導覽
const G21 = 'M21 下山道 blockout';
const wv = (id, name, d, o, el, look, y) => { const s = at(d), p = off(s, o); return { id, mode: 'walk', grp: G21, name, p, ...(y !== undefined ? { y } : {}), az: look ? W2.bearingTo(p, look) : W2.bearingTo(s.p, at(d + 15).p), el }; };
export const VIEWS21 = ON ? [
  wv('r21-slope', '開闊草坡・山洞 1 入口前（約 165 m）', 165, 0, 0),
  wv('r21-tunnel', '山洞 1 內・將出岩廊（約 222 m）', 222, 0, 0),
  wv('r21-gallery', '臨谷岩廊中段・左望河谷（約 246 m）', 246, -1.5, -3, off(at(246), -40)),
  wv('r21-window', '岩廊最後開口・望木橋（約 262 m）', (Z.win[0] + Z.win[1]) / 2, -(HW.galL - 0.65), -10, BMID.p),
  wv('r21-exit', '山洞 2 出口・沿溪下坡（約 300 m）', 300, 0, -4),
  wv('r21-bridge', '木橋中央・右望瀑布（約 335 m）', (Z.bridge[0] + Z.bridge[1]) / 2, 0, -6, FALL.p, DECK_MID),
  wv('r21-back', '過橋後回望木橋與岩廊（約 372 m）', 372, 0, 4, BMID.p),
  wv('r21-meadow', '草甸古道・殘牆與石燈籠（約 520 m）', 520, 0.5, -2),
  wv('r21-lamps', '路標後・石板路與路燈（約 600 m）', 600, 0, -2),
  wv('r21-pav', '休憩亭・望河谷（約 618 m）', TRACE.pav ? TRACE.pav.d : 618, TRACE.pav ? TRACE.pav.o : 0, -4, TRACE.pav ? off(at(618), -60) : null),
] : [];
const I_A = R.pts.findIndex((p) => p[3] >= 150), I_B = R.pts.findIndex((p) => p[3] >= 420);
const I_C = R.pts.findIndex((p) => p[3] >= 350), I_D = R.pts.findIndex((p) => p[3] >= 755);
export const TOURS21 = ON ? [{ id: 'road21', name: 'M21 草坡→山洞→岩廊→山洞→沿溪→木橋（150–420 m）', pts: R.pts.slice(I_A, I_B + 1) },
  { id: 'road21c', name: 'M21 C 段：疏林→草甸古道→石板路→山嘴→初見（350–755 m）', pts: R.pts.slice(I_C, I_D + 1) }] : [];

// ---- 岩窗見橋：視線被地形高出多少（> 0 即被擋；岩殼與石柱另由 m21-build 的量體檢查）
export function sightCheck(step = 2) {
  if (!SIGHT) return null;
  const { a, b } = SIGHT, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let worst = -1e9, at_ = 0;
  for (let s = 3; s < L - 6; s += step) { const t = s / L, x = lerp(a[0], b[0], t), n = lerp(a[1], b[1], t), c = M8.groundY(x, n) - lerp(a[2], b[2], t); if (c > worst) { worst = c; at_ = s; } }
  return { from: a, to: b, dist: L, drop: a[2] - b[2], pitch: (Math.atan2(a[2] - b[2], L) * 180) / Math.PI, worst, at: at_ };
}
export const sight = () => SIGHT;

// ---- 掛接（載入即生效；只在 ON）
export const STAT = { on: ON };
if (ON && !EXT.m21) {
  EXT.m21 = true;
  const prev = EXT.height;
  V.setRoads(M8.ROUTE.e2 ? M8.ROUTE.e2.poly : null);
  EXT.height = (x, n, h) => { const b = prev ? prev(x, n, h) : h; return trace21(x, n, shape21(x, n, V.vistaY(x, n, b))); };
  // 岔路縱斷面：取自然地表（含本檔其他塑形），兩端釘在主路面，坡度上限 22%（B 沿溪 26%），平台段取平；再輕微平滑
  BR_OFF = true;
  for (const b of BR) {
    const P = brXY(b.ctrl), sl = [0];
    for (let i = 1; i < P.length; i++) sl.push(sl[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const L = sl[sl.length - 1], g = b.key === 'B' ? 0.26 : 0.22, y0 = roadAt(P[0][0], P[0][1]), y1 = b.loop ? roadAt(P[P.length - 1][0], P[P.length - 1][1]) : b.key === 'B' ? POOL.y + 1.4 : null;
    const nat = P.map((p) => M8.groundY(p[0], p[1]));
    let y = b.key === 'B' ? nat.map((v, i) => lerp(y0, y1, sl[i] / L)) : nat.slice(); // B：沿溪南岸等坡下到潭邊（削出步道）
    const pins = [[0, y0]];
    if (y1 !== null) pins.push([L, y1]);
    if (b.plat) { // 平台：中心與台面內各點釘在同一高（A 取自然地表＋墊高；B 取終點）
      const tgt = b.plat.at === 'end' ? P[P.length - 1] : off(at(b.plat.at), b.plat.o);
      const ip = P.reduce((bi, p, i) => (Math.hypot(p[0] - tgt[0], p[1] - tgt[1]) < Math.hypot(P[bi][0] - tgt[0], P[bi][1] - tgt[1]) ? i : bi), 0);
      b.pc = P[ip]; b.py = (b.plat.at === 'end' ? y1 : nat[ip]) + b.plat.lift;
      if (b.plat.at !== 'end') b.py = Math.max(b.py, y0 - g * (sl[ip] - b.plat.r - 1), y1 - g * (L - sl[ip] - b.plat.r - 1)); // 兩端都要能以坡度上限接上：不夠高就填成外突的石台
      for (let i = 0; i < P.length; i++) if (Math.hypot(P[i][0] - b.pc[0], P[i][1] - b.pc[1]) < b.plat.r + 0.5) pins.push([sl[i], b.py]);
    }
    const clampG = (v, i) => { let lo = -1e9, hi = 1e9; for (const [ps, py] of pins) { lo = Math.max(lo, py - g * Math.abs(sl[i] - ps)); hi = Math.min(hi, py + g * Math.abs(sl[i] - ps)); } return clamp(v, Math.min(lo, hi), Math.max(lo, hi)); };
    y = y.map(clampG);
    for (let it = 0; it < 3; it++) y = y.map((v, i) => (i === 0 || i === y.length - 1 ? v : (y[i - 1] + 2 * v + y[i + 1]) / 4));
    y = y.map(clampG);
    if (b.key === 'B') { b.pc = P[P.length - 1]; } // 潭邊石台
    b.pts = P.map((p, i) => [p[0], p[1], y[i], sl[i]]); b.poly = makePoly(b.pts); b.len = L;
  }
  BR_OFF = false;
  { // A 石台的兩塊古切石（世界端決定位置，碰撞與外觀共用）：貼欄內側，避開兩個路口與望谷方向（約方位 100°）
    const A = BR[0], c = A.pc, r = A.plat.r, gs = [];
    for (let i = 1; i < A.pts.length; i++) { const a = A.pts[i - 1], q = A.pts[i], da = Math.hypot(a[0] - c[0], a[1] - c[1]), dq = Math.hypot(q[0] - c[0], q[1] - c[1]); if ((da - r + 0.3) * (dq - r + 0.3) <= 0) gs.push(Math.atan2(q[1] - c[1], q[0] - c[0])); }
    const dA = (a, g) => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))), vA = ((90 - 100) * Math.PI) / 180, pick = [];
    for (let k = 0; k < 36 && pick.length < 2; k++) { const a = (k / 36) * Math.PI * 2; if (gs.every((g) => dA(a, g) > 1.0) && dA(a, vA) > 1.1 && pick.every((q) => dA(a, q) > 0.7)) pick.push(a); }
    A.gaps = gs; // 矮欄缺口（與 m21-build 的 gapsOf(A, r − 0.3) 同式）：碰撞與外觀共用
    A.stones = pick.map((a, j) => ({ x: c[0] + Math.cos(a) * (r - 1.4), n: c[1] + Math.sin(a) * (r - 1.4), r: 0.75 + 0.2 * j, h: j ? 0.7 : 1.3, j }));
  }
  { // 柱廊：C 路段 30%–75% 每 4.2 m 一對，左右離路心 3.6 m；狀態以固定亂數決定（無殘留狀態）
    const C = BR[2], [f0, f1] = C.colon;
    for (let s = f0 * C.len, i = 0; s <= f1 * C.len; s += 4.2, i++) {
      const q = C.pts.findIndex((p) => p[3] >= s), a = C.pts[Math.max(0, q - 1)], c = C.pts[Math.min(C.pts.length - 1, q + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, tx = (c[0] - a[0]) / l, tn = (c[1] - a[1]) / l;
      for (const side of [-1, 1]) {
        const r0 = W1.rnd(i * 3 + 1, side + 41), x = C.pts[q][0] + tn * side * 3.6, n = C.pts[q][1] - tx * side * 3.6;
        const kind = r0 < 0.3 ? 'stand' : r0 < 0.58 ? 'broken' : r0 < 0.8 ? 'buried' : 'fallen';
        COLON.push({ x, n, y: M8.groundY(x, n), r: 0.62, h: kind === 'stand' ? 5 + 1.2 * W1.rnd(i, side + 7) : kind === 'broken' ? 1.4 + 1.6 * W1.rnd(i, side + 9) : kind === 'buried' ? 0.7 + 0.6 * W1.rnd(i, side + 11) : 4.2, kind, dir: [tn * side, -tx * side], t: [tx, tn], i, side });
      }
    }
  }
  if (KIT) { // 沿路素材規則：排除區全部由路線與人跡資料推得，不寫死座標
    const T = TRACE, zones = [{ a: Z.bridge[0] - 6, b: Z.bridge[1] + 6, side: 0, why: '橋頭' }], add = (d, o, w, why) => zones.push({ a: d - w, b: d + w, side: Math.sign(o), why });
    for (const b of BR) for (const side of [-1, 1]) { let a = null; for (let d = 100; d <= 760; d += 0.5) { const s = at(d), hit = [3.1, 4.2, 5].some((o) => { const p = off(s, side * o); return !!b.poly.query(p[0], p[1], b.hw + 1.1); }); if (hit && a === null) a = d; if (!hit && a !== null) { zones.push({ a: a - 0.5, b: d + 0.5, side, why: `岔口 ${b.key}` }); a = null; } } }
    for (const q of M11.STRIPS) zones.push({ a: q.d0 - (q.d0 === M11.EAVE.d0 ? 7 : 3), b: q.d1 + (q.d0 === M11.EAVE.d0 ? 7 : 3), side: q.side, why: q.name });
    for (const q of T.cairns) add(q.d, q.o, 1.5, '石堆'); for (const q of T.lamps) add(q.d, q.o, 1.1, '燈'); if (T.sign) add(T.sign.d, T.sign.o, 1.6, '路標'); if (T.pav) add(T.pav.d, T.pav.o, 4, '亭前留口'); for (const q of T.miles) { add(q.d, q.o, 0.95, '里程石'); zones[zones.length - 1].wallOnly = true; }
    T.kit = buildAll({ at, zones }); T.walls = T.walls.filter((w) => w.d1 < T.kit.range[0] || w.d0 > T.kit.range[1]);
  }
  { // 瀑口：自潭心往崖頂掃，陡壁（每公尺升 > 4 m）結束處即崖緣
    const P0 = POOL.c, dx = FALL.p[0] - P0[0], dn = FALL.p[1] - P0[1], L = Math.hypot(dx, dn), g = (k) => M8.groundY(P0[0] + (dx * k) / L, P0[1] + (dn * k) / L);
    let k = POOL.r + 1; while (k < L + 8 && !(g(k) > POOL.y + 12 && g(k + 1) - g(k) < 4)) k += 0.5;
    FALL.lip = [P0[0] + (dx * k) / L, P0[1] + (dn * k) / L]; FALL.yTop = g(k); FALL.drop = FALL.yTop - POOL.y;
  }
  for (const b of BR) { // 登記為 M8 路線（天然地面型）：碰撞、步行導覽、地圖、路面帶共用；不進 M8 的 48 m 路線索引（nearRoute 看不到）
    const r = { id: b.id, name: b.name, group: 'r21', type: 'free', hw: b.hw, G: 0.26, pts: b.pts.map((p) => [p[0], p[1], M8.groundY(p[0], p[1]), p[3]]), poly: null, tentative: true, bridge: false, note: 'M21 岔路 blockout' };
    r.poly = makePoly(r.pts); M8.ROUTES.push(r); M8.ROUTE[b.id] = r; if (M8.indexRoute) M8.indexRoute(r);
  }
  // 天然路線的路面高＝最終地表（m8 在載入時算過一次，地形改了要重算）；橋段改填橋面高
  for (const p of R.pts) { const dy = deckY(p[0], p[1]); p[2] = dy !== null ? dy : M8.groundY(p[0], p[1]); }
  // 被山洞、岩廊、溪谷占用的 M11 林帶占位樹移除（150–370 m）
  for (let i = M11.TREES.length - 1; i >= 0; i--) { const t = M11.TREES[i], L = lat(t.x, t.n, 20); if (L && L.d > 175 && L.d < 370) M11.TREES.splice(i, 1); }
  for (const t of M11.TREES) t.y = M8.groundY(t.x, t.n);
  const bb = [1e9, -1e9, 1e9, -1e9];
  for (let d = Z.bridge[0] - 2; d <= Z.bridge[1] + 2; d += 1) { const p = at(d).p; bb[0] = Math.min(bb[0], p[0] - 3); bb[1] = Math.max(bb[1], p[0] + 3); bb[2] = Math.min(bb[2], p[1] - 3); bb[3] = Math.max(bb[3], p[1] + 3); }
  M8.DECKS.push({ id: 'r21-bridge', solid: false, bb, yAt: deckY });
  M8.HOOK.solids.push(solid21);
  const bv = (b, id, name, i, el, look) => { const p = b.pts[i]; return { id, mode: 'walk', grp: G21, name, p: [p[0], p[1]], az: W2.bearingTo(p, look), el }; };
  const [BA, BB, BC] = BR;
  VIEWS21.push(
    bv(BA, 'r21-a', '岔路 A・觀景石台（望巨橋與河谷）', BA.pts.findIndex((p) => p[0] === BA.pc[0] && p[1] === BA.pc[1]), 2, [-1500, 520]),
    bv(BB, 'r21-b', '岔路 B・潭邊石台（仰望瀑布）', BB.pts.length - 1, 30, FALL.lip),
    bv(BC, 'r21-c', '岔路 C・半埋柱廊入口', Math.round(BC.pts.length * 0.22), -2, BC.pts[Math.round(BC.pts.length * 0.6)]),
  );
  { // 觀景石台 A v0.3 主視角（M21_VISTA_LOOKOUT_03）：台心朝谷側 5.5 m、水平朝 D（−a.r）、俯角 18°
    const s = at(VISTA.at), p = off(s, VISTA.o + VISTA.eyeOut);
    VIEWS21.push({ id: 'r21-vista', mode: 'walk', grp: G21, name: '觀景石台 A・v0.3 主視角（錯落台地與白色巨拱）', p, az: W2.bearingTo(p, [p[0] - s.r[0], p[1] - s.r[1]]), el: -18 });
  }
  TOURS21.push(
    { id: 'r21a', name: 'M21 岔路 A：草坡→觀景石台→接回主路', pts: BA.pts },
    { id: 'r21b', name: 'M21 岔路 B：木橋南端→潭邊石台（原路返回）', pts: [...BB.pts, ...BB.pts.slice(0, -1).reverse()] },
    { id: 'r21c', name: 'M21 岔路 C：古道→半埋柱廊→接回古道', pts: BC.pts },
  );
  M8.EXTRA.views.push(...VIEWS21);
  M8.EXTRA.tours.push(...TOURS21);
  Object.assign(STAT, { deckMid: DECK_MID, waterMid: WATER_MID, sight: sightCheck(), S_RV: M11.S_RV, fall: { lip: +FALL.yTop.toFixed(1), pool: +POOL.y.toFixed(1), drop: +FALL.drop.toFixed(1) }, branches: BR.map((b) => ({ id: b.id, len: +b.len.toFixed(1), plat: b.py ? +b.py.toFixed(1) : null })) });
}
