// AI-assisted（Claude Code）· 第 38 層 M10 科里基昂 v0.2 雙核心城鎮：世界數學（不依賴 three，可在 Node 直接載入）。
// 與 M1／M2／M3／M8 同一個世界；城軸座標沿用 m2-world 的 fromC(u, v)：u 進深向山、v 左右（右為正）、公尺。
// 本檔只透過 m8-world 的 HOOK／EXTRA 掛接：洞腹地面（七層階地＋平滑步行坡面的階梯）、城鎮碰撞、洞頂、視點與導覽。
// 全部是白盒量體的平面配置與碰撞；不含室內、NPC、任務、戰鬥或美術選型。所有建築只看外觀，不可進入。
import * as W1 from './m1-world.js';
import * as W2 from './m2-world.js';
import * as M8 from './m8-world.js';

const { lerp, rnd, fbm } = W1;
const { fromC, toC, CITY, CAVE, cityFloor, caveHW, caveCeil, frontBase, frontTop, tierTop, bearingTo } = W2;

// ---------------------------------------------------------------- 洞腹地面：前庭 +30、七層階地 +44…+128、階梯＝平滑坡面
export const U0 = CAVE.u0, TU = CAVE.tierU, TD = CAVE.tierD, TN = CAVE.tierN, FORE_Y = 30, HEAD = 3.4; // HEAD：可通行的最小淨高
export const tierY = (k) => (k < 0 ? FORE_Y : tierTop(k));
export const tierOf = (u) => (u < TU ? -1 : Math.min(TN - 1, Math.floor((u - TU) / TD)));
export const tierFront = (k) => TU + TD * k;
export const prom = (k) => tierFront(k) + (k === 2 ? 14 : 5); // 各層主要步道的 u（第三層為老街中線）
export const RAMPS = [], STAIRS = [], STAIR = {};
const RBT = Array.from({ length: TN + 1 }, () => []);
const ramp = (id, k, u0, u1, v0, v1, ax, ya, yb, kind) => { const r = { id, k, u0, u1, v0, v1, ax, ya, yb, kind }; RAMPS.push(r); RBT[k + 1].push(r); };
const RUN = 27, RW = 6, LAND = 4; // 每梯：水平 27 m 升 14 m（坡度 52%）、寬 6 m、梯頂平台 4 m
for (const [id, vc, nm] of [['inL', -34, '入洞左梯'], ['inR', 46, '入洞右梯']]) {
  ramp(id, -1, 265, TU, vc - 7, vc + 7, 'u', FORE_Y, tierY(0), 'ramp');
  STAIRS.push({ id, name: nm, k: -1, pts: [[261, vc], [TU + 4, vc]], y0: FORE_Y, y1: tierY(0) });
}
// 層間階梯（沿擋牆橫向上升）：[下層 k, 梯腳 v, 上升方向]；左右錯落、第三層另有中梯
[[0, -150, 1], [0, 160, -1], [1, -60, -1], [1, 70, 1], [2, -160, 1], [2, -10, 1], [2, 165, -1], [3, -75, -1], [3, 60, 1], [4, -140, 1], [4, 130, -1], [5, -50, -1], [5, 40, 1]].forEach(([k, va, dir], i, all) => {
  const id = `s${k}${'abc'[all.slice(0, i).filter((o) => o[0] === k).length]}`, back = tierFront(k + 1), vb = va + dir * RUN, ve = vb + dir * LAND;
  ramp(id, k, back - RW, back, Math.min(va, vb), Math.max(va, vb), 'v', dir > 0 ? tierY(k) : tierY(k + 1), dir > 0 ? tierY(k + 1) : tierY(k), 'ramp');
  ramp(`${id}p`, k, back - RW, back, Math.min(vb, ve), Math.max(vb, ve), 'v', tierY(k + 1), tierY(k + 1), 'land');
  STAIRS.push({ id, name: `第 ${k + 1}→${k + 2} 層階梯（v ${va}）`, k, va, vb, ve, dir, y0: tierY(k), y1: tierY(k + 1), pts: [[back - 3, va - 3 * dir], [back - 3, va], [back - 3, vb + 2 * dir], [back + 4, vb + 2 * dir]] });
});
for (const s of STAIRS) STAIR[s.id] = s;
export function caveGroundUV(u, v) { // u ≥ U0：洞內地面（階地階差為直壁，由坡度與高差規則擋住）
  const k = tierOf(u);
  let y = tierY(k);
  for (const r of RBT[k + 1]) if (u >= r.u0 && u <= r.u1 && v >= r.v0 && v <= r.v1) { const ry = lerp(r.ya, r.yb, r.ax === 'u' ? (u - r.u0) / (r.u1 - r.u0) : (v - r.v0) / (r.v1 - r.v0)); if (ry > y) y = ry; }
  return y;
}
export const groundUV = (u, v) => (u < U0 ? cityFloor(u) : caveGroundUV(u, v));
export const maskIn = (u, v) => u > 232 && u < 534 && Math.abs(v) < (u < U0 ? 226 : caveHW(u) + 6); // 地表在此範圍內由 M10 樓板取代（與 m3.js 著色器遮罩同式）
export const roofUV = (u, v) => (u < U0 + 3 ? Math.min(frontBase(v), caveCeil(u, v)) : caveCeil(u, v));
export function walkLim(k) { // 第 k 層（−1＝前庭）兩緣都有淨高的最大 |v|
  const us = k < 0 ? [U0 + 0.5, TU - 0.5] : [tierFront(k) + 0.5, tierFront(k) + TD - 0.5], y = tierY(k);
  let v = 0;
  while (v < 230 && us.every((u) => v + 1 < caveHW(u) - 0.5 && roofUV(u, v + 1) - y >= HEAD + 0.8)) v++;
  return v;
}
export const LIM = Array.from({ length: TN + 1 }, (_, i) => walkLim(i - 1)); // LIM[k + 1]

// ---------------------------------------------------------------- 公共空間（道路、廣場；量體一律避開）[u0, u1, v0, v1, 名稱]
export const OPEN = [
  [7, 61, -33, 33, '入城廣場'], [6, 15, -243, 243, '城牆內環街'], [6, 19, 33, 236, '運貨街（城門內右轉）'], [12, 61, -90, -33, '水池周邊'],
  [61, 68, -243, 243, '橫街一'], [69, 126, -36, 38, '中央廣場'], [61, 250, -7, 7, '主街'], [68, 113, 38, 98, '市場'], [113, 127, 64, 72, '市場東口'],
  [127, 135, -152, 243, '橫街二'], [146, 153, -243, -152, '浴場側街'], [112, 146, -160, -152, '浴場前'], [160, 168, -243, 243, '橫街三'], [158, 175, 12, 56, '市政廳前庭'],
  [241, 250, -196, 216, '洞口前橫街'], [231, 250, -64, 64, '洞口前庭'],
  [61, 245, -84, -75, '公會後街'], [6, 245, -152, -145, '左二街'], [6, 236, -243, -236, '左牆街'],
  [127, 245, 56, 63, '市政廳後街'], [135, 190, 80, 87, '劇場前街'], [6, 198, 108, 118, '倉庫街'], [6, 245, 172, 179, '工坊街'], [6, 237, 234, 243, '右牆街'],
  [190, 241, 82, 142, '劇場'], [187, 219, -92, -84, '禮拜堂庭院'], [170, 228, -143, -113, '公園'], [24, 58, 122, 168, '集散場'],
];
export const OPEN_C = [
  [U0, TU, -64, 64, '洞內前庭'], [U0, 261, -214, 214, '洞口內橫街'], [277, TU, -205, 205, '首層擋牆下巷'],
  [TU, TU + TD, -45, 54, '首層階地廣場（回望台）'], [301, 316, -64, -45, '研究庭院'],
];
for (let k = 0; k < TN; k++) {
  const f = tierFront(k), L = LIM[k + 1], nm = `第 ${k + 1} 層`;
  if (k === 2) OPEN_C.push([f, f + 3, -L, L, `${nm}外緣步道`], [f + 10, f + 17.5, -L, L, `${nm}老街`], [f + 23.5, f + TD, -L, L, `${nm}後巷`]);
  else OPEN_C.push([f, f + 9.5, -L, L, `${nm}前街`], [f + 23, f + TD + (k === TN - 1 ? 8 : 0), -L, L, `${nm}後巷`]);
}
for (const s of STAIRS) if (s.k >= 0) {
  const f = tierFront(s.k), a = s.va - 6 * s.dir;
  OPEN_C.push([f, f + TD, Math.min(a, s.va) - 0.5, Math.max(a, s.va) + 0.5, `${s.name}梯腳巷`], [f + TD, f + TD + 10, Math.min(s.vb, s.ve) - 3, Math.max(s.vb, s.ve) + 3, `${s.name}梯頂`]);
}

// ---------------------------------------------------------------- 量體（城軸對齊的矩形；g＝落地高、h＝牆高、y1＝含屋頂的最高點）
export const SOL = []; // 全部有碰撞的量體
const addBox = (id, name, kind, u0, u1, v0, v1, g, h, o = {}) => { const b = { id, name, kind, u0, u1, v0, v1, g, h, y1: g + h + (o.roof ?? 0), tier: o.tier ?? null, tone: o.tone ?? 0, roof: o.roof ?? 0 }; SOL.push(b); return b; };
const gAt = (u0, u1) => cityFloor((u0 + u1) / 2);
export const NAMED = [ // 外城指定建築
  ['guild', '冒險者公會（面東，門朝中央廣場）', 76, 122, -74, -36, 13], ['inn', '旅館', 72, 100, -106, -86, 9], ['gear', '裝備店', 104, 124, -104, -86, 7], ['tavern', '酒館', 137, 157, -72, -46, 8],
  ['hall', '市政廳', 175, 217, 16, 52, 14], ['chapel', '禮拜堂', 187, 212, -111, -92, 11], ['belfry', '鐘塔', 212, 219, -111, -92, 24], ['bath', '浴場', 115, 143, -198, -160, 7],
  ['stage', '劇場舞台', 200, 204, 98, 126, 7],
  ['ware1', '倉庫（集散）', 70, 124, 122, 168, 9], ['ware2', '倉庫', 24, 58, 182, 230, 8], ['ware3', '倉庫', 70, 96, 182, 230, 8],
  ['work1', '工坊', 100, 124, 182, 230, 7], ['work2', '工坊', 137, 157, 122, 168, 7], ['work3', '工坊', 137, 157, 182, 230, 7],
  ['rockL', '洞口左岩肩（小瀑）', 236, 250, -246, -198, 16], ['rockR', '洞口右岩肩', 238, 250, 218, 246, 11],
].map(([id, name, u0, u1, v0, v1, h]) => addBox(id, name, id.startsWith('rock') ? 'rock' : 'named', u0, u1, v0, v1, gAt(u0, u1), h, { roof: id.startsWith('rock') || id === 'stage' ? 0 : id === 'belfry' ? 5 : 3 }));
export const NAMED_C = [ // 洞內指定建築 [層, id, 名稱, u0, u1, v0, v1, h]
  [0, 'library', '圖書館', 302.5, 315, -112, -66, 9], [0, 'rubbing', '拓本坊', 302.5, 314, 58, 84, 6], [0, 'antique', '古物店', 302.5, 313, 90, 112, 6],
  [1, 'institute', '研究院', 332.5, 344, -112, -66, 9], [1, 'restore', '修復坊', 332.5, 343, -50, -22, 6], [1, 'inn2', '洞內旅館', 332.5, 345, 18, 58, 9],
  [3, 'vault', '公會石室', 392.5, 405, -52, -22, 8], [3, 'craft1', '傳統工坊', 392.5, 404, 26, 50, 6], [3, 'craft2', '傳統工坊', 392.5, 403, 64, 88, 6], [3, 'craft3', '傳統工坊', 392.5, 404, -112, -86, 7],
].map(([k, id, name, u0, u1, v0, v1, h]) => addBox(id, name, 'named', u0, u1, v0, v1, tierY(k), h, { tier: k, roof: 2 }));
export const THEATER = { u: 208, v: 112, r0: 10, r1: 27, h: 8 }; // 半圓階座：u > 208 的半環為量體，圓心平地（樂池）可走
export const POOL = CITY.pool;
export const AQ = { pts: [[243, -210, 37], [212, -210, 36], [40, -86, 20]], hw: 1.1 }; // 岩壁小瀑 → M2 引水道（a 212,−210 → b 40,−86）→ 水池；全程架空
export const PIERS = [];
export const TREES = [];

const ex = (r, m) => [r[0] - m, r[1] + m, r[2] - m, r[3] + m];
const hit = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2];
function fit(r, obs) { // 把候選基地縮到不碰任何障礙；縮到任一邊 < 5 m 就放棄
  for (let pass = 0; pass < 3; pass++) for (const o of obs) {
    if (!hit(r, o)) continue;
    let best = null, ba = 0;
    for (const q of [[r[0], Math.min(r[1], o[0]), r[2], r[3]], [Math.max(r[0], o[1]), r[1], r[2], r[3]], [r[0], r[1], r[2], Math.min(r[3], o[2])], [r[0], r[1], Math.max(r[2], o[3]), r[3]]]) {
      const a = (q[1] - q[0]) * (q[3] - q[2]);
      if (q[1] - q[0] >= 5 && q[3] - q[2] >= 5 && a > ba) { ba = a; best = q; }
    }
    if (!best) return null;
    r = best;
  }
  return obs.some((o) => hit(r, o)) ? null : r;
}
const aqPts = (step) => { const out = []; for (let i = 1; i < AQ.pts.length; i++) { const a = AQ.pts[i - 1], b = AQ.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.ceil(L / step); for (let j = 0; j <= k; j++) out.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k), lerp(a[2], b[2], j / k)]); } return out; };
const AQ3 = aqPts(3);
{ // 外城：樹、引水道墩、二三層住宅與院落（抖動格點、隨機留空，不成整排）
  for (const [u, v] of [[178, -120], [186, -134], [197, -121], [205, -136], [214, -122], [222, -133], [230, -226], [226, -232], [232, -204], [233, 224], [228, 229], [236, 212]]) TREES.push(addBox(`tree${TREES.length}`, '樹', 'tree', u - 0.7, u + 0.7, v - 0.7, v + 0.7, cityFloor(u), 11, { tone: rnd(u, v) }));
  const obs = [...OPEN.map((o) => ex(o, 0.8)), ...NAMED.map((b) => ex([b.u0, b.u1, b.v0, b.v1], 1.5)), ex(POOL, 2), ...TREES.slice(6).map((t) => ex([t.u0, t.u1, t.v0, t.v1], 2))];
  for (const p of aqPts(22)) { // 墩：不落在公共空間、指定建築與水池內
    const r = [p[0] - 0.7, p[0] + 0.7, p[1] - 0.7, p[1] + 0.7];
    if (p[0] > 241 || obs.some((o) => hit(r, o)) || PIERS.some((b) => hit(r, [b.u0, b.u1, b.v0, b.v1]))) continue;
    PIERS.push(addBox(`pier${PIERS.length}`, '引水道墩', 'pier', ...r, cityFloor(p[0]), p[2] - 0.9 - cityFloor(p[0])));
  }
  obs.push(...PIERS.map((b) => ex([b.u0, b.u1, b.v0, b.v1], 1)));
  let nb = 0;
  for (let iu = 0; iu < 13; iu++) for (let iv = 0; iv < 30; iv++) {
    const cu = 28.5 + iu * 17 + 3 * (rnd(iu, iv) - 0.5), cv = -226 + iv * 16 + 3 * (rnd(iv + 40, iu) - 0.5);
    if (rnd(iu + 7, iv + 3) < 0.2 || fbm(cu / 60 + 3, cv / 60 + 8) < 0.36) continue; // 空地
    const du = 8 + 5 * rnd(iu, iv + 90), dv = 7 + 5 * rnd(iu + 90, iv), r = fit([cu - du / 2, cu + du / 2, cv - dv / 2, cv + dv / 2], obs);
    if (!r || r[1] > 239 || r[0] < 19.5 || Math.abs(r[2]) > 235 || Math.abs(r[3]) > 235) continue;
    if (AQ3.some((p) => p[0] > r[0] - 3 && p[0] < r[1] + 3 && p[1] > r[2] - 3 && p[1] < r[3] + 3)) continue; // 引水道下方留空
    const h = 6.2 + 3.4 * rnd(iu + 31, iv + 17), tone = rnd(iu + 3, iv + 71), id = `h${nb++}`;
    if (rnd(iu + 55, iv + 9) < 0.22 && r[1] - r[0] >= 10) { // 院落：屋身＋矮牆圍院
      const um = lerp(r[0], r[1], 0.58);
      addBox(id, '住宅', 'house', r[0], um, r[2], r[3], gAt(r[0], um), h, { tone, roof: 2.2 });
      addBox(`${id}y`, '院落', 'yard', um, r[1], r[2], r[3], gAt(um, r[1]), 1.8, { tone });
    } else addBox(id, '住宅', 'house', r[0], r[1], r[2], r[3], gAt(r[0], r[1]), h, { tone, roof: 2.2 });
  }
  // 市場攤棚：四象限，中央十字走道（u 87–94、v 64–72）保持可穿
  for (const qu of [71, 96]) for (const qv of [42, 76]) for (const a of [0, 8]) for (const c of [0, 10]) if (rnd(qu + a, qv + c) > 0.14) addBox(`stall${qu + a}_${qv + c}`, '市場攤棚', 'stall', qu + a, qu + a + 6, qv + c, qv + c + 6, cityFloor(qu + a + 3), 2.8, { tone: rnd(qv + c, qu + a) });
}
{ // 洞內：前庭兩翼一列、各層一至兩列；逐棟檢查不碰公共空間、梯與洞頂
  const obs = [...OPEN_C.map((o) => ex(o, 0.6)), ...NAMED_C.map((b) => ex([b.u0, b.u1, b.v0, b.v1], 1.2)), ...RAMPS.map((r) => ex([r.u0, r.u1, r.v0, r.v1], 0.8))];
  const row = (k, ua, ub, hmin, hmax, seed, kind) => {
    const L = LIM[k + 1] - 3, y = tierY(k), j = ub - ua > 8 ? 1 : 0.25; // 淺列（老街）少抖動
    let v = -L + 4 * rnd(seed, 1);
    for (let i = 0; v < L - 6; i++) {
      const w = 7 + 6 * rnd(seed + i, 3), gap = 1.6 + 4.5 * rnd(seed + i, 5) * rnd(seed + i, 6), r = rnd(seed + i, 7) < 0.16 ? null : fit([ua + 1.5 * j * rnd(seed + i, 11), ub - 2.5 * j * rnd(seed + i, 9), v, Math.min(v + w, L)], obs);
      v += w + gap;
      if (!r || r[1] - r[0] < 3 || r[3] - r[2] < 4) continue;
      let h = lerp(hmin, hmax, rnd(seed + i, 13));
      const room = Math.min(...[[r[0], r[2]], [r[0], r[3]], [r[1], r[2]], [r[1], r[3]]].map(([cu, cw]) => (Math.abs(cw) < caveHW(cu) - 2 ? roofUV(cu, cw) - y : -1)));
      if (room < 7.5) continue; // 貼洞壁處不放
      h = Math.min(h, room - 3.5);
      addBox(`c${k + 1}_${seed}_${i}`, kind, k === 2 ? 'shop' : 'house', r[0], r[1], r[2], r[3], y, h, { tier: k, tone: rnd(seed + i, 17), roof: 1.6 });
    }
  };
  row(-1, 262.5, 276, 5.5, 8.5, 100, '洞口住宅');
  row(0, 302.5, 314, 5.5, 8.5, 200, '住宅'); row(1, 332.5, 344, 5.5, 8.5, 300, '住宅');
  row(2, 355.8, 361.2, 3.8, 5.2, 400, '老街舖面'); row(2, 370.3, 374.7, 4.5, 6.5, 450, '老街舖面');
  row(3, 392.5, 404, 5, 7.5, 500, '工坊'); row(4, 422.5, 434, 5, 8, 600, '住宅'); row(5, 452.5, 464, 5, 8, 700, '住宅'); row(6, 482.5, 494, 4.5, 7, 800, '住宅');
}
export const BLD = SOL.filter((s) => s.kind !== 'tree' && s.kind !== 'pier');

// 空間索引（16 m 格）
const GC = 16, gk = (u, v) => Math.floor((u + 32) / GC) * 64 + Math.floor((v + 320) / GC), GRID = new Map();
for (const s of SOL) for (let a = Math.floor((s.u0 + 31) / GC); a <= Math.floor((s.u1 + 33) / GC); a++) for (let c = Math.floor((s.v0 + 319) / GC); c <= Math.floor((s.v1 + 321) / GC); c++) { const kk = a * 64 + c; let l = GRID.get(kk); if (!l) GRID.set(kk, (l = [])); l.push(s); }
const SEATS = { id: 'seats', name: '劇場階座', kind: 'seats', y1: cityFloor(THEATER.u + 14) + THEATER.h };
export function solidUV(u, v, pad = 0.4) { // 所在的量體（含 0.4 m 外擴）；沒有則 null
  const l = GRID.get(gk(u, v));
  if (l) for (const s of l) if (u > s.u0 - pad && u < s.u1 + pad && v > s.v0 - pad && v < s.v1 + pad) return s;
  if (u > THEATER.u && u < THEATER.u + THEATER.r1 + 1) { const r = Math.hypot(u - THEATER.u, v - THEATER.v); if (r > THEATER.r0 && r < THEATER.r1) return SEATS; }
  return null;
}
export const inPool = (u, v) => u > POOL[0] && u < POOL[1] && v > POOL[2] && v < POOL[3];
export function blockedUV(u, v) { // 城區與洞內的碰撞（城牆規則沿用 M8）
  const av = Math.abs(v);
  if (u < -7 || u > 540 || av > 304) return false;
  if (u >= U0 - 1.5) { // 洞口與洞腹：洞壁、淨高不足處、量體
    if (av >= 300) return false;
    const uu = Math.max(u, U0);
    if (uu > 524 || av >= caveHW(uu) - 0.5) return true;
    if (roofUV(uu, v) - caveGroundUV(uu, v) < HEAD) return true;
    return !!solidUV(u, v);
  }
  if (av > CITY.wallV + 3.6) return false;
  if (u > -3.6 && u < 3.6 && av > 5.4) return true; // 正面城牆（門洞淨寬約 11 m）
  if (u > -6.6 && u < 6.6 && av > 5.4 && av < 17.6) return true; // 門樓
  if (u >= 0 && av > CITY.wallV - 3.6) return true; // 側牆
  if (u < 0) return false;
  return inPool(u, v) || !!solidUV(u, v);
}
const inBox = (x, n) => x < -2300 && x > -3120 && n > -200 && n < 570;
export const blocked = (x, n) => { const [u, v] = toC(x, n); return blockedUV(u, v); };
export function ground(x, n) { // 步行與近景地表：外城＝cityFloor（與 M2 地形同式）、洞內＝階地；其餘 null（沿用原地形）
  if (!inBox(x, n)) return null;
  const [u, v] = toC(x, n), av = Math.abs(v);
  if (u < 0 || u > 534) return null;
  if (u < U0) return av <= 250 ? cityFloor(u) : null;
  return av < caveHW(u) + 6 ? caveGroundUV(u, v) : null;
}
export function roof(x, n) { // 洞頂高（洞腹平面範圍外為 null）
  if (!inBox(x, n)) return null;
  const [u, v] = toC(x, n);
  return u >= U0 && u < 524 && Math.abs(v) < caveHW(u) ? roofUV(u, v) : null;
}
export function where(x, n) {
  if (!inBox(x, n)) return null;
  const [u, v] = toC(x, n);
  if (u < -7 || u > 530 || Math.abs(v) > 250) return null;
  const o = (u < U0 ? OPEN : OPEN_C).find((r) => u >= r[0] && u <= r[1] && v >= r[2] && v <= r[3]);
  if (u >= U0) return `洞內城・${o ? o[4] : tierOf(u) < 0 ? '前庭區' : `第 ${tierOf(u) + 1} 層`}（+${caveGroundUV(u, v).toFixed(0)}）`;
  return `科里基昂外城・${o ? o[4] : u < 0 ? '城門' : '街坊'}`;
}

// ---------------------------------------------------------------- 視線：封頂山體＋洞口岩額＋洞拱＋（預設）量體
export function los(from, to, o = {}) {
  const dx = to[0] - from[0], dn = to[1] - from[1], dy = to[2] - from[2], L = Math.hypot(dx, dn, dy), k = Math.ceil(L / (o.step || 2)), skip = o.skipEnd ?? 3;
  for (let i = 1; i < k; i++) {
    const t = i / k;
    if (L * (1 - t) < skip) break;
    const x = from[0] + dx * t, n = from[1] + dn * t, y = from[2] + dy * t;
    if (!inBox(x, n)) { if (M8.sealedY(x, n) > y + 0.3) return false; continue; }
    const [u, v] = toC(x, n), av = Math.abs(v);
    if (u >= U0 && u < 524 && av < 300) {
      const inside = av < caveHW(u) && y <= roofUV(u, v);
      if (inside) { if (y < caveGroundUV(u, v) - 0.2) return false; } else if (y < M8.sealedY(x, n) + 0.3 || (u < U0 + 95 && y < frontTop(v))) return false; // 山體、岩額與岩簷
    } else if (M8.sealedY(x, n) > y + 0.3) return false;
    if (o.solids !== false && u > -7) { const s = solidUV(u, v, 0); if (s && y < s.y1) return false; }
  }
  return true;
}
export const eyeUV = (u, v) => { const p = fromC(u, v); return [p[0], p[1], groundUV(u, v) + W1.EYE]; };

// ---------------------------------------------------------------- 節點、導覽與快速視點
const P = (u, v) => fromC(u, v), uvs = (a) => a.map(([u, v]) => fromC(u, v));
export const NODES10 = {
  c10gate: ['城門內', 12, 0], c10plaza: ['入城廣場', 34, 0], c10guild: ['公會前', 99, -30], c10central: ['中央廣場', 98, 0], c10market: ['市場中央', 90.5, 68],
  c10hall: ['市政廳前庭', 166, 34], c10theater: ['劇場樂池', 207, 112], c10chapel: ['禮拜堂庭院', 203, -88], c10bath: ['浴場前', 129, -156], c10depot: ['集散場', 40, 145],
  c10fore: ['洞口前庭', 245, 0], c10t1: ['首層階地廣場', 300, 5], c10t2: ['第 2 層前街', prom(1), 0], c10t3: ['第 3 層老街', prom(2), 0], c10t4: ['第 4 層前街', prom(3), 0],
  c10t5: ['第 5 層前街', prom(4), 0], c10t6: ['第 6 層前街', prom(5), 0], c10t7: ['最高階地（第 7 層）', prom(6), 0],
};
function climb(ids) { // 依序走過指定階梯：前街 → 梯腳巷 → 梯 → 梯頂 → 上層前街
  const out = [];
  for (const id of ids) { const s = STAIR[id]; out.push([prom(s.k), s.pts[0][1]], ...s.pts, [prom(s.k + 1), s.pts[3][1]]); }
  return out;
}
export const LOOP_UV = [[-20, 0], [12, 0], [34, -30], [58.5, -31], [72, -30], [99, -30], [124, -20], [130, 0], [245, 0], [258, -20], [261, -34], [296, -34], [305, -34], [305, 46], [296, 46], [261, 46], [247, 50], [245, 59.5], [245, 83.5], [131, 83.5], [131, 68], [64.5, 68], [64.5, 36], [58, 20], [20, 0], [0, 0], [-20, 0]];
export const TOP_UV = [[245, 0], [258, -20], [261, -34], [296, -34], [prom(0), -34], ...climb(['s0a', 's1a', 's2b', 's3b', 's4b', 's5b']), [prom(6), 0]];
export const TOURS10 = [
  { id: 'town-loop', name: 'M10 城鎮環線：城外→水池旁→公會→主街→左梯→階地廣場→右梯→劇場旁→市場→城門', pts: uvs(LOOP_UV) },
  { id: 'town-top', name: 'M10 登頂線：洞口前庭→左梯→逐層錯落階梯→最高階地', pts: uvs(TOP_UV) },
];
const G10 = 'M10 科里基昂';
const wv = (id, name, u, v, tu, tv, el) => ({ id, mode: 'walk', grp: G10, name, p: P(u, v), az: bearingTo(P(u, v), P(tu, tv)), el });
const fv = (id, name, u, v, y, tu, tv, el) => ({ id, mode: 'fly', grp: G10, name, pos: [...P(u, v), y], az: bearingTo(P(u, v), P(tu, tv)), el, dev: true });
export const VIEWS10 = [
  wv('c-gate', '城門內（主街直望洞口）', 12, 0, 250, 0, 5), wv('c-pool', '水池旁（引水道與小瀑）', 34, -30, 200, -200, 6), wv('c-guild', '冒險者公會前', 99, -20, 99, -55, 12),
  wv('c-main', '主街中段（洞口視線）', 130, 0, 250, 0, 10), wv('c-market', '市場西口', 64.5, 68, 113, 68, 2), wv('c-hall', '市政廳前庭', 163, 34, 196, 34, 12),
  wv('c-theater', '劇場樂池', 205.5, 112, 230, 112, 10), wv('c-chapel', '鐘塔與禮拜堂', 200, -88, 215, -101, 28), wv('c-bath', '浴場前', 129, -156, 129, -180, 8),
  wv('c-fore', '洞口前庭（仰看拱洞與雙梯）', 225, 0, 292, 6, 10), wv('c-t1', '首層階地廣場回望', 296, 5, 0, 5, -6), wv('c-old', '第 3 層老街', prom(2), 0, prom(2), 120, 0),
  wv('c-top', '最高階地回望全城', prom(6), 0, 0, 0, -12),
  fv('f-half', '洞外斜看：半城在洞內', -150, 190, 120, 260, 0, -10), fv('f-town', '外城上空', 60, -40, 190, 250, 0, -32), fv('f-cave', '洞內高處回望洞口', 455, 0, 158, 250, 0, -14),
];

// ---------------------------------------------------------------- 掛接到 M8（載入本檔即生效）
if (!M8.HOOK.city) {
  Object.assign(M8.HOOK, { ground, city: blocked, roof, where });
  for (const [id, [name, u, v]] of Object.entries(NODES10)) M8.NODES[id] = { name: `科里基昂・${name}`, p: P(u, v) };
  M8.EXTRA.views.push(...VIEWS10);
  M8.EXTRA.tours.push(...TOURS10);
}
export const NOTES = [
  '環線實走長度以 QA 實測為準（建議值約 820 m；水池旁、公會前與劇場旁都走到時略長）。',
  '階梯為 52% 平滑步行坡面＋階狀輪廓量體；階地擋牆與階地邊緣由共用坡度／高差規則擋住，未另降全域坡度上限。',
  '住宅為抖動格點＋隨機留空的白盒量體（部分帶矮牆院落）；街廓內部的空地不保證與街道連通，公共道路與廣場以 OPEN／OPEN_C 清單為準。',
  '洞頂沿用 M2 的半橢圓拱（頂高 +195→+177），最高階地中央淨高約 50 m。',
];
