// AI-assisted（Claude Code）· 第 38 層 M2 第一段「科里基昂初見」：世界數學（不依賴 three）。
// 沿用 M1 的單一世界、地形函式與碰撞；本檔只透過 m1-world.js 的 EXT 擴充點加上：
// 下山路（林口下山口 → 山嘴 → 初見 → 外城城門 → 水池前小廣場）、遮城的山嘴、城前平原、洞山與洞腹。全部為白盒試值。
// 城軸座標：原點 = 外城城門，u 沿城軸朝洞內（方位 315°，西北），v 為右手（東北）；左側（瀑布側）為 v < 0。
import {
  EXT, D2R, W, ss, lerp, clamp, fbm, spline, makePoly, fromW, WPATH, TERRACE, height, ROUTES,
} from './m1-world.js';

const CHD = 315 * D2R;
export const C = { x0: -2533.35, n0: 11.35, ux: Math.sin(CHD), un: Math.cos(CHD), vx: Math.cos(CHD), vn: -Math.sin(CHD), heading: 315 };
export const toC = (x, n) => { const ex = x - C.x0, en = n - C.n0; return [ex * C.ux + en * C.un, ex * C.vx + en * C.vn]; };
export const fromC = (u, v) => [C.x0 + u * C.ux + v * C.vx, C.n0 + u * C.un + v * C.vn];
export const bearingTo = (p, t) => (Math.atan2(t[0] - p[0], t[1] - p[1]) / D2R + 360) % 360;

// ---- 暫定數值
export const PLAIN_Y = 12; // 城門地面＝平原：相對世界零點（A2：西南平原寬河段常水面）+12 m
export const RV_Y = 68; // 初見點地面（高出平原 56 m）
export const RV = fromC(-318, 160); // 城軸右前方：斜角俯看外城屋頂與洞口
export const CITY = { wallV: 250, wallH: 9, gateHW: 4, backU: 250, plaza: [7, 61, -33, 33], pool: [16, 56, -84, -36] };
export const CAVE = { u0: 250, depth: 270, hw: 220, apex0: 195, apex1: 177, tierU: 292, tierD: 30, tierN: 7, tierY: 44, tierR: 14 };
export const cityFloor = (u) => PLAIN_Y + 18 * clamp((u - 70) / 170, 0, 1); // 外城前低後高：+12 → +30
export const caveFloor = (u) => Math.max(30, 24 + (CAVE.tierR / CAVE.tierD) * (u - CAVE.tierU)); // 洞內階地下方的斜坡（階地頂面高出 6 m）
export const groundY = (u) => (u < CAVE.u0 ? cityFloor(u) : caveFloor(u));
export const caveTau = (u) => (u - CAVE.u0) / CAVE.depth;
export const caveHW = (u) => { const t = clamp(caveTau(u), 0, 1); return CAVE.hw * Math.sqrt(Math.max(0.0008, 1 - t * t * t)); };
export const caveApex = (u) => lerp(CAVE.apex0, CAVE.apex1, clamp(caveTau(u), 0, 1));
export const caveBase = (u) => caveFloor(u) - 6;
// 洞頂（半橢圓拱）在 (u, v) 的高度；拱腳外回傳拱腳高
export const caveCeil = (u, v) => { const hw = caveHW(u), k = 1 - (v / hw) * (v / hw); return k <= 0 ? caveBase(u) : caveBase(u) + (caveApex(u) - caveBase(u)) * Math.sqrt(k); };
export const tierTop = (k) => CAVE.tierY + CAVE.tierR * k;
// 洞口正面岩額：頂緣高、兩翼後退量、岩面凹凸（m2-build 的岩殼與瀑布共用）
export const FRONT = { vs: 300 };
// 頂緣左高右低並起伏（v = 0 維持 240）；洞緣岩唇參差下垂（右側多一道岩扶壁）；岩簷在洞緣上方向外突出、大尺度凹凸破平面
export const frontTop = (v) => { const av = Math.abs(v); return 240 - 28 * (v / FRONT.vs) * (v / FRONT.vs) + ss(av / 60) * ((v < 0 ? 12 : -16) * ss(av / 220) + 18 * (fbm(v / 70 + 5.2, 0.4) - 0.5)); };
const lipJag = (v) => 12 * clamp(1.7 * fbm(v / 22 + 11.7, 2.3) - 0.35, 0, 1) + 12 * ss((v - 150) / 60);
export const frontBase = (v) => (Math.abs(v) < CAVE.hw ? Math.max(22, caveCeil(CAVE.u0, v) - lipJag(v)) : 22);
export const frontU = (v, y, yb) => {
  const av = Math.abs(v), up = y - yb;
  const lip = (8 + 16 * fbm(v / 45 + 2.2, 0.9)) * (1 - ss(up / 38)) * (1 - ss((av - 180) / 40));
  return CAVE.u0 + 75 * ss((av - 250) / 50) - lip + 22 * (fbm(v / 85 + 1.3, y / 70 + 0.6) - 0.5) * ss(up / 25) + 6 * fbm(v / 28 + 3.1, y / 22) * ss(up / 12);
};

// ---- 下山路：自 M1 西段林徑終點（下山口）接續。[x, n, 路面高, 里程]
const DPT = fromW(-85, 72), DPREV = fromW(-40, 40), D_Y = 142.5;
// 末段沿城軸垂直方向（-v）直行，右手是山嘴與路旁岩脊；過岩脊末端即初見點，之後右彎下坡、繞到城門正前方
// ROAD21（M21 下山道 blockout，只在網址帶 road=21 時）：山洞→臨谷岩廊→山洞之後，路往河谷側擺到溪岸，木橋比原線外移約 30 m 再折回原線；其餘網址與 Node 預設＝原路
const QS21 = (() => { try { return new URLSearchParams((globalThis.location && globalThis.location.search) || ''); } catch (e) { return null; } })();
export const ROAD21 = !!(QS21 && QS21.get('road') === '21');
const UPPER = ROAD21
  ? [DPT, [-2000, 382], [-2018, 330], [-2017, 274], [-2019, 260], [-2010, 248], [-1996.6, 243.4], [-1993.2, 234], [-1989.8, 224.6], [-1986.4, 215.2], [-1983, 205.8], [-1994, 189], [-2018, 168], [-2046, 142], [-2042, 95], [-2058, 38], [-2088, -12], fromC(-327, 245), fromC(-322, 195)]
  : [DPT, [-2000, 382], [-2018, 330], [-2010, 270], [-2022, 210], [-2046, 155], [-2042, 95], [-2058, 38], [-2088, -12], fromC(-327, 245), fromC(-322, 195)];
const LOWER = [[-318, 160], [-275, 110], [-240, 55], [-218, -8], [-190, -68], [-140, -108], [-90, -88], [-66, -42], [-45, -8], [-22, 0], [0, 0], [30, 0]].map(([u, v]) => fromC(u, v));
const SUB = 8;
const road2d = spline([DPREV, ...UPPER, ...LOWER], SUB).slice(SUB); // 第一段只用來讓下山口切線連續，捨去
export const IDX_RV = UPPER.length * SUB, IDX_GATE = (UPPER.length + LOWER.length - 2) * SUB;
const rlen = [0];
for (let i = 1; i < road2d.length; i++) rlen.push(rlen[i - 1] + Math.hypot(road2d[i][0] - road2d[i - 1][0], road2d[i][1] - road2d[i - 1][1]));
export const L_RV = rlen[IDX_RV], L_GATE = rlen[IDX_GATE], L_END = rlen[rlen.length - 1];
const ease = (t) => (t < 0.8 ? t / 0.9 : 1 - ((1 - t) * (1 - t)) / 0.36); // 等坡，末 20% 收平
// ROAD21：岩廊段墊高 1 m、第二段山洞到木橋多降 2.5 m（讓岩窗越過沿溪步道看見木橋），過橋後於 420 m 前收回原坡。s21＝自林口起的里程（下山口在林口後約 117 m）
const dip21 = (s) => { if (!ROAD21) return 0; const r = s + 117; return 1.0 * ss((r - 170) / 40) * (1 - ss((r - 268) / 34)) - 2.5 * ss((r - 268) / 34) * (1 - ss((r - 355) / 65)); };
export const roadY = (s) => dip21(s) + (s <= L_RV ? D_Y - (D_Y - RV_Y) * (s / L_RV) : s < L_GATE - 25 ? RV_Y - (RV_Y - PLAIN_Y) * ease((s - L_RV) / (L_GATE - 25 - L_RV)) : PLAIN_Y);
export const M2PATH = makePoly(road2d.map((p, i) => [p[0], p[1], roadY(rlen[i]), rlen[i]]));
export const M2_PATH_HW = 3;
export const idxAt = (s) => { let i = 0; while (i < rlen.length - 1 && rlen[i] < s) i++; return i; };

// ---- 山嘴（遮城的支稜）：沿下山路右手約 50 m 的稜線，末端在初見點落到路面高。[x, n, 稜高, 半寬]
export const SPUR = makePoly(spline([
  [-2062, 388, 184, 100], [-2068, 330, 186, 105], [-2062, 268, 184, 105], [-2074, 205, 178, 105], [-2097, 152, 170, 105],
  [-2093, 95, 160, 105], [-2108, 34, 150, 100], [...fromC(-290, 262), 128, 80], [...fromC(-296, 226), 106, 55], [...fromC(-302, 200), 88, 36], // 山嘴末端收窄，止於初見點右後方
], 4));
// 路旁岩脊：下山路末段右手 18 m 的岩稜（疊加在整坡後的地形上，高出路面 11–16 m），止於初見點前 23 m。[x, n, 岩高, 半寬]
export const ROCK = makePoly(spline([[...fromC(-309, 258), 16, 15], [...fromC(-306, 225), 16, 15], [...fromC(-304, 200), 16, 15], [...fromC(-303, 183), 16, 15]], 4));

// ---- 地形修改（掛在 M1 height() 末端）
let skipHole = false;
// 洞腹在高度場上的開口權重：拱腳外再留 14 m，讓 8 m 網格的陡坡三角形全部落在拱殼外側
export function holeW(u, v) {
  if (u < CAVE.u0 || u > CAVE.u0 + CAVE.depth + 16) return 0;
  return (1 - ss((Math.abs(v) - caveHW(u) - 14) / 10)) * (1 - ss((u - CAVE.u0 - CAVE.depth - 4) / 10));
}
function m2Height(x, n, h) {
  if (x > -1890 || n > 800 || n < -700) return h;
  const [u, v] = toC(x, n);
  let m = h;
  // 1 城前平原與外城地面：切開湖西支稜北端，讓外城落在開闊平地上
  const wC = ss((u + 460) / 110) * (1 - ss((u - CAVE.u0) / 40)) * (1 - ss(v > 0 ? (v - 285) / 110 : (-v - 300) / 120));
  if (wC > 0) m = lerp(m, cityFloor(u) + (fbm(x / 300, n / 300) - 0.5) * 5 * ss((-u - 20) / 60), wC);
  // 2 洞山：洞口平面之後整片抬高（洞口正面不前凸，由岩殼補上岩額）
  const dm = ss((u - CAVE.u0) / 80) * (1 - ss((u - 560) / 200)) * (1 - ss((Math.abs(v) - 380) / 220));
  if (dm > 0) m = Math.max(m, PLAIN_Y + (300 + 40 * (fbm(x / 140, n / 140) - 0.5)) * dm);
  // 3 山嘴：M1 林徑 18 m 內不動
  const sq = SPUR.query(x, n, 110);
  if (sq) {
    const t = sq.d / SPUR.at(sq, 3);
    if (t < 1) {
      const g = (1 - t * t) * (1 - t * t), sy = PLAIN_Y + (SPUR.at(sq, 2) - PLAIN_Y) * g + (fbm(x / 45, n / 45) - 0.5) * 6 * g;
      if (sy > m) { const wq = WPATH.query(x, n, 50); m = lerp(m, sy, wq ? ss((wq.d - 18) / 30) : 1); }
    }
  }
  // 4 洞腹
  if (!skipHole && u >= CAVE.u0) { const wH = holeW(u, v); if (wH > 0) m = lerp(m, caveFloor(u), wH); }
  // 5 下山路：路心 7 m 內整平，外側依填挖高差放坡（填方緩、挖方陡）
  const rq = M2PATH.query(x, n, 135);
  if (rq) {
    const ry = M2PATH.at(rq, 2), dl = ry - m, bw = dl > 0 ? 14 + 1.25 * dl : 25 - 0.45 * dl, t = ss((rq.d - 7) / bw);
    if (t < 1) m = lerp(ry, m, t);
  }
  // 5b 路旁岩脊：路心 6 m 內不動，14 m 外全高
  const kq = ROCK.query(x, n, 16);
  if (kq) {
    const t = kq.d / ROCK.at(kq, 3);
    if (t < 1) m += ROCK.at(kq, 2) * (1 - t * t) * (1 - t * t) * ss(((rq ? rq.d : 99) - 6) / 8) * (0.85 + 0.3 * fbm(x / 9, n / 9));
  }
  if (m === h) return h; // 本檔沒有動到的地方（含林口平台與 M1 鏡位前景）與 M1 逐位元相同
  // 6 M1 林徑保持原樣（與 westDesign 相同的整平）
  const wq = WPATH.query(x, n, 14);
  if (wq && !(wq.i === WPATH.pts.length - 2 && wq.t >= 1)) m = lerp(m, WPATH.at(wq, 2), 1 - ss((wq.d - 4.5) / 6)); // 林徑終點之外交給下山路
  return m;
}
// 不扣洞腹的山體頂面（洞口上方岩殼沿用，與周圍地形同一函式）
export function solidY(x, n) { skipHole = true; try { return height(x, n); } finally { skipHole = false; } }

// ---- 可走範圍：M1 西段林徑與林口平台 ＋ 下山路 ＋ 水池前小廣場
function insideM2(x, n) {
  if (WPATH.query(x, n, 2.3) || M2PATH.query(x, n, M2_PATH_HW)) return true;
  if (Math.hypot(x - TERRACE.c[0], n - TERRACE.c[1]) <= TERRACE.r) return true;
  const [u, v] = toC(x, n), P = CITY.plaza;
  return u >= P[0] && u <= P[1] && v >= P[2] && v <= P[3];
}

// ---- 視點與自走路線
const vp = (id, key, name, p, bearing, pitch) => ({ id, key, name, seg: 'm2', x: p[0], n: p[1], bearing, pitch });
const iBend = idxAt(L_RV - 95), pBend = M2PATH.pts[iBend], pWall = M2PATH.pts[IDX_GATE - 2 * SUB];
export const POOL_PT = fromC(14, -29); // 廣場靠水池一角：水池在腳前，引水道斜向遠去，盡頭是左側岩面的細瀑布
export const VPS = [
  vp('mouth', '1', '林口', [W.x0, W.n0], 80, 3), // 與 M1 同一鏡位
  vp('bend', '2', '山嘴轉角', pBend, bearingTo(pBend, M2PATH.pts[iBend + 4]), -2),
  vp('city', '3', '初見洞城', fromC(-315.4, 160), 297, -3), // 站在路面外緣（仍在可走範圍內），斜角俯看
  vp('wall', '4', '外城城門', pWall, bearingTo(pWall, fromC(0, 0)), 9),
  vp('pool', '5', '水池前廣場', POOL_PT, 265, 3),
];
const vIdx = WPATH.pts.findIndex((p) => Math.hypot(p[0] - W.x0, p[1] - W.n0) < 0.01);
const route = [{ p: [W.x0, W.n0] }, { p: [W.x0, W.n0], hold: 2.5, look: [80, 3], name: '林口（M1 鏡位）' }];
WPATH.pts.slice(vIdx + 1).forEach((p) => route.push({ p }));
M2PATH.pts.forEach((p, i) => {
  if (i === 0) return;
  if (i === IDX_RV) route.push({ p, hold: 6, look: [297, -3], name: '繞過山嘴・初見科里基昂' });
  else route.push({ p });
});
route.push({ p: POOL_PT, hold: 4, look: [265, 3], name: '水池前小廣場' });
ROUTES.m2 = route;

// ---- 地表配色、局部加密、不長樹範圍
const DUST = [0.80, 0.75, 0.62], PAVE = [0.82, 0.78, 0.66], CAVEF = [0.70, 0.64, 0.52];
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function tint(x, n, h, c) {
  if (x > -1890 || n > 800 || n < -700) return c;
  const q = M2PATH.query(x, n, 9);
  if (q) c = mix(c, DUST, 0.6 * (1 - ss((q.d - 3.5) / 5)));
  const [u, v] = toC(x, n);
  if (u > 0 && u < CAVE.u0 + 2 && Math.abs(v) < CITY.wallV && h < 60) c = mix(c, PAVE, 0.7);
  else if (u >= CAVE.u0 && h < caveFloor(u) + 3 && holeW(u, v) > 0.5) c = mix(c, CAVEF, 0.85); // 只染洞底，不染洞頂上方的岩殼
  return c;
}
function refine(cx, cn) {
  if (cx > -1900) return 0;
  if (M2PATH.query(cx, cn, 40) || SPUR.query(cx, cn, 34)) return 10; // 路面與稜線 4 m
  const [u, v] = toC(cx, cn);
  return u > -70 && u < 600 && (u < 300 ? v > -430 && v < 400 : Math.abs(v) < 330) ? 5 : 0; // 城區與洞口 8 m
}
function noTree(x, n) {
  if (x > -1900) return false;
  if (M2PATH.query(x, n, 7)) return true;
  const [u, v] = toC(x, n), av = Math.abs(v);
  if (u > -335 && u <= -10 && v < 195 + 0.3 * (u + 318) && v > 120 - 1.45 * (u + 318)) return true; // 初見視野（斜向）與城前
  if (u > -10 && u < CAVE.u0 + 12 && av < CITY.wallV + 20) return true; // 外城
  return u >= CAVE.u0 && u < CAVE.u0 + CAVE.depth + 30 && av < CAVE.hw + 40; // 洞腹與岩額
}

// ---- QA 用：視線被解析地形高出多少（> 0 即被擋）。終點前 skipEnd 公尺不計（目標本身立在地上）
export function clearance(from, to, step = 8, skipEnd = 15) {
  const dx = to[0] - from[0], dn = to[1] - from[1], dy = to[2] - from[2], L = Math.hypot(dx, dn, dy), k = Math.ceil(L / step);
  let best = -1e9, at = 0;
  for (let i = 1; i < k; i++) {
    const t = i / k;
    if (L * (1 - t) < skipEnd) break;
    const c = height(from[0] + dx * t, from[1] + dn * t) - (from[2] + dy * t);
    if (c > best) { best = c; at = L * t; if (c > 6) break; }
  }
  return { clr: best, at };
}
// 視線穿過洞口平面時是否落在拱內（洞內目標用）
export function throughArch(from, to) {
  const [u0, v0] = toC(from[0], from[1]), [u1, v1] = toC(to[0], to[1]);
  if (u1 <= CAVE.u0 || u0 >= CAVE.u0) return true;
  const t = (CAVE.u0 - u0) / (u1 - u0), v = v0 + (v1 - v0) * t, y = from[2] + (to[2] - from[2]) * t;
  return Math.abs(v) < CAVE.hw && y < frontBase(v) && y > 30; // 以實際岩唇下緣為準
}

// ---- 註冊擴充點（載入本檔即生效；m2.js 之後才載入 m1.js）
const SH_C = fromC(120, 0);
Object.assign(EXT, {
  height: m2Height, tint, refine, noTree,
  viewpoints: VPS, defaultVp: 'city', autoSpeed: 18, tag: '白盒 M2', qa: './m2-qa.js',
  autoLabel: () => '自走中（林口→下山路→山嘴→初見→外城城門→水池前小廣場）',
  // 進入城區 560 m 內：陰影範圍固定對準城軸（外城、洞口與洞腹同時入圖）；其餘沿用 M1 跟人
  shadowCenter: (st, c) => { if (Math.hypot(st.x - SH_C[0], st.n - SH_C[1]) > 560) return false; c.set(SH_C[0], 80, -SH_C[1]); return true; },
  where: (st) => { const q = M2PATH.query(st.x, st.n, 8), [u, v] = toC(st.x, st.n); return q ? `下山路 ${M2PATH.at(q, 3).toFixed(0)}/${L_GATE.toFixed(0)} m` : `城軸 u${u.toFixed(0)} v${v.toFixed(0)}`; },
  map: ({ line, lab }) => {
    line(M2PATH.pts, '#ff9a3c', 2.2);
    const w = CITY.wallV;
    line([fromC(CAVE.u0, -w), fromC(0, -w), fromC(0, w), fromC(CAVE.u0, w)], '#ffffff', 1.6);
    lab('1 林口', W.x0, W.n0, 8, -8); lab('3 初見', RV[0], RV[1], 8, 8); lab('科里基昂', ...fromC(300, 0), -70, -6);
  },
});
EXT.segs.m2 = { inside: insideM2, walkY: (x, n) => height(x, n) + 0.25 };
