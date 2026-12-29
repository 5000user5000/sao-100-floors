// AI-assisted（Claude Code）· 第 38 層 M2 第一段：科里基昂空間白盒幾何。全部程序生成，沿用 M1 的累加器與材質，
// 只新增 3 個合批網格：外城（城牆、塔、門、街廓、水池、引水道、下山路面、道旁石）、洞腹城區（階地、屋、階梯、拱廊、洞頂、落石）、洞口岩殼。
import * as THREE from 'three';
import { Acc, shade, lefts, withBounce, terrainMaterial, BUILD_STEPS } from './m1-build.js';
import { rnd, fbm, lerp, clamp, biome } from './m1-world.js';
import {
  C, fromC, CITY, CAVE, cityFloor, caveFloor, groundY, caveHW, caveApex, caveBase, caveCeil, tierTop, FRONT, frontTop, frontU, frontBase,
  M2PATH, M2_PATH_HW, IDX_RV, IDX_GATE, solidY,
} from './m2-world.js';

const K = (hex) => new THREE.Color(hex);
const WHITE = K('#efe9dc'), WHITE2 = K('#e6dfcf'), STONE = K('#d8d0bc'), STONE_D = K('#c2b79d'), DARK = K('#5f5548');
const WALLS = ['#efe9dc', '#e9dfca', '#ead7b4', '#e2c8a2', '#f1e4d2'].map(K); // 0–2 偏白、2–4 偏暖赭
const ROOFS = ['#b5523a', '#c4623c', '#a8482f', '#cf7a45', '#bb6b40', '#d08a4a'].map(K); // 瓦紅、磚橘、土色
const TERR = ['#b9a27c', '#ab9270', '#c2ad88', '#9f8767'].map(K); // 階地擋土牆與階梯（土石色，不用白）
const GREENS = ['#3f7d4c', '#4c8d55', '#356f47'].map(K);
const WATER = K('#3c9a98'), FALL = K('#e4f1f4'), PAVE = K('#d9cfb4'), DIRT = K('#c8b991');
const ROCK_IN = K('#66788c'), ROCK_G = K('#8a8478'), WIN_D = K('#4a3d33'), WIN_L = K('#ffc86e'), DOOR = K('#6b4a32'), FLAG = K('#b3262b');
export const KF = 8; // 洞口岩額正面的列數（瀑布沿同一組高度貼岩）
// QA 取樣點：實際建出的實體表面（牆頂走道、塔頂蓋板、屋脊中點）。世界 [x, n, y]
export const PROBES = { outer: [], cave: [] };
export const STATS = { houses: 0, caveHouses: 0, tris: 0 };

// 城軸座標 → three：局部 (u, y, v)
const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(C.ux, 0, -C.un), new THREE.Vector3(0, 1, 0), new THREE.Vector3(C.vx, 0, -C.vn)).setPosition(C.x0, 0, -C.n0);
const I4 = new THREE.Matrix4();
const P3 = (u, y, v) => { const p = fromC(u, v); return [p[0], y, -p[1]]; };
const _v = new THREE.Vector3(), _r = new THREE.Matrix4();
const local = (u, y, v, rot) => new THREE.Matrix4().multiplyMatrices(M, _r.makeRotationY(rot).setPosition(u, y, v));
let seed = 1;
const rr = () => rnd(seed++, 9173);
const roofCol = () => ROOFS[Math.floor(rr() * 6) % 6];
const wallCol = (b = 0) => shade(WALLS[((b < 0 ? 2 : 0) + Math.floor(rr() * (b ? 3 : 5))) % 5], 0.93 + 0.08 * rr()); // b<0 偏暖、b>0 偏白

// 雙坡屋頂：屋脊沿局部 x
function gable(acc, L, w, d, y, rh, roof, end, e = 0.6) {
  const P = (x, yy, z) => { _v.set(x, yy, z).applyMatrix4(L); return [_v.x, _v.y, _v.z]; };
  const a = P(-w / 2 - e, y, -d / 2 - e), b = P(w / 2 + e, y, -d / 2 - e), c = P(w / 2 + e, y, d / 2 + e), dd = P(-w / 2 - e, y, d / 2 + e);
  const r0 = P(-w / 2 - e, y + rh, 0), r1 = P(w / 2 + e, y + rh, 0);
  acc.quad(a, b, r1, r0, roof); acc.quad(c, dd, r0, r1, shade(roof, 0.94)); acc.tri(a, r0, dd, end); acc.tri(b, c, r1, end);
}
// 獨棟屋：朝城門面（局部 -z）開門窗、朝 +v 的側面開窗；lit＝洞內暖窗。回傳屋頂最高點相對 y0 的高度
function house(acc, u, v, y0, w, d, h, rot, wall, roof, flat, lit) {
  const L = local(u, y0, v, rot);
  acc.box(-w / 2, w / 2, -4, h, -d / 2, d / 2, wall, L);
  const P = (x, y, z) => { _v.set(x, y, z).applyMatrix4(L); return [_v.x, _v.y, _v.z]; };
  const zf = -d / 2 - 0.06, xs = -w / 2 - 0.06, nx = Math.max(2, Math.floor(w / 2.6)), ns = h > 6.6 ? 2 : 1, dj = Math.floor(rr() * nx) % nx;
  const wc = () => (lit && rr() < 0.55 ? WIN_L : WIN_D);
  for (let s = 0; s < ns; s++) {
    const y = 1.3 + 3.1 * s;
    for (let i = 0; i < nx; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / nx, door = s === 0 && i === dj, y0w = door ? 0 : y, y1w = door ? 2.2 : y + 1.2, hw = door ? 0.6 : 0.42;
      acc.quad(P(x - hw, y0w, zf), P(x + hw, y0w, zf), P(x + hw, y1w, zf), P(x - hw, y1w, zf), door ? DOOR : wc());
    }
    for (let z = -d / 2 + 1.6; z < d / 2 - 1; z += 2.8) acc.quad(P(xs, y, z - 0.42), P(xs, y + 1.2, z - 0.42), P(xs, y + 1.2, z + 0.42), P(xs, y, z + 0.42), wc());
  }
  if (flat) { acc.box(-w / 2 - 0.3, w / 2 + 0.3, h, h + 0.7, -d / 2 - 0.3, d / 2 + 0.3, roof, L); return h + 0.7; }
  gable(acc, L, w, d, h, d * 0.26, roof, wall);
  return h + d * 0.26;
}
const CONE = new THREE.ConeGeometry(1.9, 11, 6), BALL = new THREE.IcosahedronGeometry(3.2, 0), ICO = new THREE.IcosahedronGeometry(1, 0);
const cypress = (acc, u, v, s, y = groundY(u)) => acc.geo(CONE.clone().scale(s, s, s).translate(u, y + 5.5 * s - 0.6, v), M, GREENS[seed % 3]);
const olive = (acc, u, v, s, y = groundY(u)) => acc.geo(BALL.clone().scale(s, s * 0.8, s).translate(u, y + 2.5 * s, v), M, GREENS[(seed + 1) % 3]);
const column = (acc, u, v, y, r, h) => acc.geo(new THREE.CylinderGeometry(r * 0.88, r, h, 8).translate(u, y + h / 2, v), M, WHITE);
const boulder = (acc, mtx, x, y, z, sx, sy, sz, col) => acc.geo(ICO.clone().scale(sx, sy, sz).rotateY(rr() * 6).translate(x, y, z), mtx, col);

// 引水道：左側岩腳蓄水池（瀑布落點）→ 斜穿街廓 → 水池遠側落水
const AQ = { a: [212, -210], b: [40, -86], y0: 36, y1: 20 };
function aqDist(u, v) {
  const du = AQ.b[0] - AQ.a[0], dv = AQ.b[1] - AQ.a[1], t = clamp(((u - AQ.a[0]) * du + (v - AQ.a[1]) * dv) / (du * du + dv * dv), 0, 1);
  return Math.hypot(AQ.a[0] + du * t - u, AQ.a[1] + dv * t - v);
}

// ---- 外城
function buildOuter(stone) {
  const acc = new Acc(), W = CITY.wallV, GY = 12, TOP = GY + CITY.wallH;
  const bx = (u0, u1, y0, y1, v0, v1, c) => acc.box(u0, u1, y0, y1, v0, v1, c, M);
  // 下山路面（到城門內側），與 M1 林徑同樣高出地形 0.25 m
  const RP = M2PATH.pts.slice(0, IDX_GATE + 3), RL = lefts(RP);
  {
    const at = (i, off) => [RP[i][0] + RL[i][0] * off, RP[i][2] + 0.25, -(RP[i][1] + RL[i][1] * off)];
    for (let i = 0; i < RP.length - 1; i++) acc.quad(at(i, M2_PATH_HW), at(i, -M2_PATH_HW), at(i + 1, -M2_PATH_HW), at(i + 1, M2_PATH_HW), shade(DIRT, 0.95 + 0.08 * rnd(i, 5)));
  }
  // 初見點前景：下山彎道兩側的道旁石與矮灌木（石 ≤ 1.2 m、灌木 ≤ 2.2 m 且離初見點 ≥ 55 m，頂面低於初見眼位到城區的視線）
  for (let k = 3; k <= 30; k++) {
    const i = IDX_RV + k, p = RP[i];
    for (const sd of [-1, 1]) {
      if (rr() < 0.35) continue;
      const off = sd * (4.3 + 1.6 * rr()), x = p[0] + RL[i][0] * off, z = -(p[1] + RL[i][1] * off), s = 0.5 + 0.6 * rr();
      if (k >= 7 && rr() < 0.45) acc.geo(BALL.clone().scale(0.42 * s + 0.2, 0.3 * s + 0.12, 0.42 * s + 0.2).translate(x, p[2] + 0.7, z), I4, GREENS[k % 3]);
      else boulder(acc, I4, x, p[2] + 0.3, z, 1.1 * s, 0.75 * s, 0.9 * s, shade(STONE_D, 0.75 + 0.2 * rr()));
    }
  }
  // 水池前小廣場鋪面（可走）
  const PZ = CITY.plaza;
  acc.quad(P3(PZ[0], GY + 0.25, PZ[2]), P3(PZ[1], GY + 0.25, PZ[2]), P3(PZ[1], GY + 0.25, PZ[3]), P3(PZ[0], GY + 0.25, PZ[3]), PAVE);
  // 城牆：正面兩段＋兩側沿坡分段，頂有雉堞；牆腰一道亮線腳。塔頂四角垛收在蓋板範圍內（不外懸）
  const tower = (u, v, size, h) => {
    const g = groundY(u), s = size / 2, e = s + 0.8;
    bx(u - s, u + s, g - 3, g + h, v - s, v + s, WHITE2);
    bx(u - e, u + e, g + h, g + h + 1.5, v - e, v + e, WHITE);
    for (const a of [-1, 1]) for (const b of [-1, 1]) bx(u + a * (e - 1.3) - 1.3, u + a * (e - 1.3) + 1.3, g + h + 1.5, g + h + 3.3, v + b * (e - 1.3) - 1.3, v + b * (e - 1.3) + 1.3, WHITE);
    PROBES.outer.push([...fromC(u, v), g + h + 1.5]); // 蓋板頂面
  };
  for (const sd of [-1, 1]) {
    const v0 = sd > 0 ? 16 : -W, v1 = sd > 0 ? W : -16;
    bx(-2.5, 2.5, GY - 6, TOP, v0, v1, STONE); bx(-2.9, -2.5, TOP - 3.6, TOP - 3, v0, v1, WHITE);
    bx(-2.5, -1.7, TOP, TOP + 1.1, v0, v1, STONE);
    for (let v = v0 + 1; v < v1 - 2; v += 4) bx(-2.5, -1.7, TOP + 1.1, TOP + 2.5, v, v + 2, STONE);
    for (let v = v0 + 30; v < v1 - 20; v += 60) PROBES.outer.push([...fromC(0, v), TOP]); // 牆頂走道
    for (let s = 0; s < 10; s++) { // 側牆
      const u0 = s * 25 + (s ? 0 : -2.5), u1 = s === 9 ? 262 : (s + 1) * 25, t = cityFloor(u0 + 12) + CITY.wallH, vv = sd * W;
      bx(u0, u1, cityFloor(u0) - 6, t, vv - 2.5, vv + 2.5, STONE);
      for (let u = u0 + 1; u < u1 - 2; u += 4) bx(u, u + 2, t, t + 1.4, vv + sd * 1.7, vv + sd * 2.5, STONE);
    }
    for (const v of [62.5, 125, 187.5, 250]) tower(0, sd * v, 11, 15);
    for (const u of [62.5, 125, 187.5]) tower(u, sd * W, 11, 15);
    tower(0, sd * 10, 12, 19); // 門塔
    bx(-3, 3, GY + 6.6, GY + 9, sd * 2.4, sd * 4, STONE_D); // 拱肩
    bx(-6.3, -6.05, GY + 7.5, GY + 16, sd * 10 - 1.3, sd * 10 + 1.3, FLAG); // 門塔垂旗
  }
  bx(-3.2, 3.2, GY + 9, GY + 13.5, -4, 4, STONE); bx(-3.8, 3.8, GY + 13.5, GY + 14.7, -5, 5, WHITE); // 門楣與簷
  // 水池（緊鄰廣場左緣）、引水道末端的導水槽與落水
  const PL = CITY.pool;
  bx(PL[0], PL[1], GY - 1, GY + 0.5, PL[2], PL[3], STONE_D);
  for (const [a, b, c, d] of [[PL[0], PL[0] + 1.2, PL[2], PL[3]], [PL[1] - 1.2, PL[1], PL[2], PL[3]], [PL[0], PL[1], PL[2], PL[2] + 1.2], [PL[0], PL[1], PL[3] - 1.2, PL[3]]]) bx(a, b, GY, GY + 0.95, c, d, WHITE);
  acc.quad(P3(PL[0] + 1.2, GY + 0.8, PL[2] + 1.2), P3(PL[1] - 1.2, GY + 0.8, PL[2] + 1.2), P3(PL[1] - 1.2, GY + 0.8, PL[3] - 1.2), P3(PL[0] + 1.2, GY + 0.8, PL[3] - 1.2), WATER);
  {
    const [bu, bv] = AQ.b;
    bx(bu - 1.9, bu + 1.9, GY - 1, AQ.y1, bv - 3.2, bv, STONE);
    bx(bu - 1.1, bu + 1.1, AQ.y1 - 1.3, AQ.y1, bv, bv + 4.6, WHITE2); bx(bu - 0.7, bu + 0.7, AQ.y1, AQ.y1 + 0.2, bv, bv + 4.6, WATER);
    bx(bu - 0.9, bu + 0.9, GY + 0.8, AQ.y1, bv + 4.3, bv + 4.6, FALL); // 落入水池
  }
  // 引水道（連拱）
  {
    const du = AQ.b[0] - AQ.a[0], dv = AQ.b[1] - AQ.a[1], len = Math.hypot(du, dv), n = 17, L = local(AQ.a[0], 0, AQ.a[1], Math.atan2(-dv, du));
    for (let i = 0; i <= n; i++) {
      const x = (i / n) * len, g = groundY(AQ.a[0] + (du * x) / len), d = lerp(AQ.y0, AQ.y1, Math.min(1, (i + 0.5) / n));
      acc.box(x - 1.3, x + 1.3, g - 3, d - 1.4, -1.6, 1.6, STONE, L);
      acc.box(x - 3.3, x + 3.3, d - 3.2, d - 1.5, -1.5, 1.5, STONE_D, L);
      if (i === n) break;
      acc.box(x, x + len / n, d - 1.6, d, -1.9, 1.9, WHITE2, L); acc.box(x, x + len / n, d, d + 0.25, -0.8, 0.8, WATER, L);
    }
  }
  // 蓄水池（左側岩腳）與沿岩面落下的細瀑布（與岩殼同一組列高，貼岩 1.1 m）
  bx(212, 248, 22, AQ.y0, -246, -204, STONE_D);
  for (const [a, b, c, d] of [[212, 213.2, -246, -204], [212, 248, -246, -244.8], [212, 248, -205.2, -204]]) bx(a, b, AQ.y0, AQ.y0 + 1, c, d, WHITE);
  acc.quad(P3(213.2, AQ.y0 + 0.5, -244.8), P3(266, AQ.y0 + 0.5, -244.8), P3(266, AQ.y0 + 0.5, -205.2), P3(213.2, AQ.y0 + 0.5, -205.2), WATER);
  {
    const fv = -236, yb = frontBase(fv), yf = frontTop(fv);
    let prev = null;
    for (let k = 1; k <= KF; k++) {
      const y = lerp(yb, yf, (k - 1) / (KF - 1)), u = frontU(fv, y, yb) - 1.1, row = [P3(u, y, fv - 1.3), P3(u, y, fv + 1.3)];
      if (prev) acc.quad(prev[0], prev[1], row[1], row[0], FALL);
      prev = row;
    }
  }
  // 街廓：主街（城軸）、兩條縱街、三條橫街；每個街廓沿街兩排屋、中留院，各街廓墊高與色調不同；另有花園、公共廣場與神殿
  const UB = [[10, 62], [72, 124], [136, 184], [196, 238]], VB = [[-240, -172], [-160, -96], [-84, -14], [14, 84], [96, 160], [172, 240]];
  let hc = 0;
  function block(u0, u1, v0, v1, lift, tone) {
    const depth = u1 - u0;
    const row = (uc0, dmax, face, dens, boost) => {
      let v = v0;
      while (v < v1 - 5) {
        let w = 6.5 + 5.5 * rr();
        if (v + w > v1 - 2) w = v1 - v;
        const d = Math.min(dmax, 7.5 + 4.5 * rr()), r = rr(), h = 4 + (r < 0.45 ? 3.2 : 0) + (r < 0.15 ? 3.2 : 0) + 2 * rr() + boost + (r > 0.94 && u1 < 190 ? 5 : 0);
        const uc = face > 0 ? uc0 + d / 2 : uc0 - d / 2, vc = v + w / 2, far = aqDist(uc, vc);
        if (rr() < dens && far > 11) {
          const y0 = cityFloor(uc) + lift, top = house(acc, uc, vc, y0, w - 0.8, d, h, Math.PI / 2, wallCol(tone), roofCol(), rr() < 0.22, false);
          STATS.houses++;
          if (++hc % 5 === 0) PROBES.outer.push([...fromC(uc, vc), y0 + top]); // 屋脊（或平頂）中點
        } else if (far > 6 && rr() < 0.6) cypress(acc, uc, vc, 0.8 + 0.5 * rr());
        v += w;
      }
    };
    row(u0, depth / 2 - 4, 1, 0.9, 0); row(u1, depth / 2 - 4, -1, 0.9, 1.4);
    if (depth >= 50) row(u0 + depth / 2 - 4.5, 9, 1, 0.4, 0);
  }
  UB.forEach(([u0, u1], bi) => VB.forEach(([v0, v1], vi) => {
    const key = `${bi},${vi}`;
    if (key === '3,0') return; // 蓄水池
    if (key === '0,2') { for (const u of [12, 60]) cypress(acc, u, -90, 1); olive(acc, 62, -40, 0.8); return; } // 水池周邊留空，不擋廣場視線
    if (key === '1,1') { // 花園（引水道從上方跨過）
      for (let u = u0 + 5; u < u1; u += 9) for (let v = v0 + 5; v < v1; v += 9) {
        const ju = u + (rr() - 0.5) * 5, jv = v + (rr() - 0.5) * 5;
        if (aqDist(ju, jv) > 6 && rr() < 0.7) (rr() < 0.6 ? olive : cypress)(acc, ju, jv, 0.8 + 0.5 * rr());
      }
      return;
    }
    if (key === '2,3') { // 公共廣場與神殿（山牆朝城門）
      const g = cityFloor(169);
      bx(156, 182, g - 4, g + 2.2, 28, 70, STONE); bx(162, 180, g + 2.2, g + 10.2, 35, 63, WHITE);
      for (let j = 0; j < 6; j++) column(acc, 158.5, 31.5 + j * 7, g + 2.2, 0.95, 8);
      gable(acc, local(169, g + 10.2, 49, 0), 26, 40, 0, 9, ROOFS[0], WHITE);
      bx(138, 154, cityFloor(146) - 3, cityFloor(146) + 0.4, 18, 80, PAVE);
      for (const v of [18, 80]) for (let u = 140; u < 182; u += 10) cypress(acc, u, v, 0.9);
      PROBES.outer.push([...fromC(169, 49), g + 19]);
      return;
    }
    block(u0, u1, key === '0,3' ? 42 : v0, v1, [0, 2.2, 0, 3.4, 1.2, 2.6][(bi * 5 + vi * 3) % 6], ((bi + vi) % 3) - 1);
  }));
  // 主街兩側柱廊（沿坡分三段）與城門、廣場的樹
  for (const [u0, u1] of UB.slice(1)) for (const sd of [-1, 1]) {
    const beam = cityFloor(u1) + 5.4;
    for (let u = u0; u <= u1; u += 5.2) bx(u - 0.5, u + 0.5, cityFloor(u) - 1.5, beam, sd * 11.5 - 0.5, sd * 11.5 + 0.5, WHITE);
    bx(u0 - 0.8, u1 + 0.8, beam, beam + 0.9, sd * 11.5 - 0.8, sd * 11.5 + 0.8, WHITE2);
  }
  for (const sd of [-1, 1]) {
    for (const u of [-24, -12]) cypress(acc, u, sd * 10, 1);
    if (sd > 0) for (let u = 12; u <= 60; u += 12) cypress(acc, u, 37, 0.9); // 水池側不種，留出視線
  }
  STATS.tris += acc.tris;
  return acc.mesh(stone, 'city');
}

// ---- 洞腹城區：七層階地朝上堆疊。左側較高較前、偏暖赭；右側較低較深、偏白；中央二至五層留一道缺口露出洞深，
// 主階梯在缺口內逐層錯位（土石色），不再是貫頂的白線。洞頂拱殼與洞口落石併入同一批
function buildCave(mat) {
  const acc = new Acc(), N = CAVE.tierN, R = CAVE.tierR;
  const bx = (u0, u1, y0, y1, v0, v1, c) => acc.box(u0, u1, y0, y1, v0, v1, c, M);
  acc.quad(P3(246, 30.3, -200), P3(298, 30.3, -200), P3(298, 30.3, 200), P3(246, 30.3, 200), shade(PAVE, 0.82)); // 洞口前庭
  // 洞頂：沿洞深收窄、降低的半橢圓拱殼，末端封底；冷灰藍、大塊深淺
  {
    const NI = 20, NJ = 22, P = [];
    for (let i = 0; i <= NI; i++) {
      const u = CAVE.u0 + (i / NI) * CAVE.depth, hw = caveHW(u), yb = caveBase(u), ap = caveApex(u), row = [];
      for (let j = 0; j <= NJ; j++) {
        const ph = (Math.PI * j) / NJ, k = i > 0 && j > 0 && j < NJ ? 1 + 0.08 * (fbm(i * 0.9 + 3, j * 0.7) - 0.5) : 1;
        row.push(P3(i ? u : u - 3, yb + (ap - yb) * Math.sin(ph) * k, -hw * Math.cos(ph) * k));
      }
      P.push(row);
    }
    for (let i = 0; i < NI; i++) for (let j = 0; j < NJ; j++) acc.quad(P[i][j], P[i][j + 1], P[i + 1][j + 1], P[i + 1][j], shade(ROCK_IN, (0.45 + 0.4 * (1 - i / NI)) * (0.7 + 0.6 * fbm(i * 0.33 + 1.7, j * 0.38)) * (0.94 + 0.12 * rnd(i, j + 40))));
    const ue = CAVE.u0 + CAVE.depth, ce = P3(ue, (caveBase(ue) + caveApex(ue)) / 2, 0);
    for (let j = 0; j < NJ; j++) acc.tri(P[NI][j], P[NI][j + 1], ce, shade(ROCK_IN, 0.4));
  }
  // 洞口兩腳的大小落石（右腳只放在 v ≥ 203、頂 ≤ +44，不擋初見視線）
  for (const [u, v, s] of [[246, -218, 16], [240, -198, 9], [252, -232, 22], [243, -178, 5], [236, -206, 6], [247, 219, 12], [253, 233, 19], [241, 208, 5]]) boulder(acc, M, u, 28 + 0.55 * s, v, s, 0.8 * s, 0.9 * s, shade(ROCK_G, 0.7 + 0.3 * rr()));
  // 各層的側向階梯位置先定（上一層的後排屋要讓開）
  const tiers = [];
  for (let k = 0; k < N; k++) {
    const uF = CAVE.tierU + CAVE.tierD * k, vmax = caveHW(uF + CAVE.tierD) - 12, arcade = k % 2 === 0 && k < 6, arcEnd = arcade ? Math.min(vmax - 34, 120) : 0;
    const stairs = [-1, 1].map(() => { const a0 = arcade ? arcEnd + 6 : 16 + rr() * Math.max(0, vmax - 60); return a0 + 22 < vmax - 4 ? [a0, a0 + 22] : null; });
    tiers.push({ uF, vmax, arcade, arcEnd, stairs, top: tierTop(k), prev: k ? tierTop(k - 1) : 30 });
  }
  const NOTCH = [7, 7, 18, 32, 42, 28, 7], SC = [0, 0, -9, 12, -20, 10, 0]; // 中央缺口半寬、主階梯中心（逐層錯位）
  let hc = 0;
  tiers.forEach((T, k) => {
    const { uF, vmax, prev } = T, next = tiers[k + 1], nA = NOTCH[k], c = SC[k], cn = k < N - 1 ? SC[k + 1] : c, gb = caveFloor(uF - 21) - 2;
    if (nA === 7) { // 中軸平台
      bx(uF - 5, uF + (k === N - 1 ? 40 : 36), prev - 9, T.top, -7, 7, TERR[1]);
      PROBES.cave.push([...fromC(uF + 2, 0), T.top]); // 平台頂面
    } else { // 缺口：只留階梯平台，其餘露出洞底斜坡與深處
      bx(uF - 5, uF + 9, gb, T.top, Math.min(c, cn) - 4.5, Math.max(c, cn) + 4.5, TERR[3]);
      for (const sv of [-1, 1]) if (rr() < 0.8) cypress(acc, uF + 14 + 8 * rr(), sv * (nA - 5 - 8 * rr()), 0.9 + 0.5 * rr(), caveFloor(uF + 18) - 0.5);
    }
    const sb = nA === 7 && NOTCH[Math.max(0, k - 1)] === 7 ? prev - 2 : gb;
    for (let j = 0; j < 10; j++) bx(uF - 21 + 1.6 * j, uF - 5, sb, prev + ((j + 1) * R) / 10, c - 3.5, c + 3.5, TERR[j % 2 ? 0 : 2]);
    [-1, 1].forEach((sd, si) => {
      // 階地：分段錯開進退與高低；左右兩側基準不同
      const dTop = k ? (sd < 0 ? 4 : -2) : 0, dF = sd < 0 ? -3 : 6;
      let a = nA;
      while (a < vmax - 8) {
        let w = Math.min(20 + 24 * rr(), vmax - a);
        if (vmax - (a + w) < 10) w = vmax - a;
        const top = T.top + dTop + clamp((rr() - 0.4) * 6, -2, 3.5), front = uF + dF + (rr() - 0.5) * 10, back = uF + CAVE.tierD + 6;
        if (caveCeil(uF + 18, a + w) < top + 4) break;
        const v0 = sd > 0 ? a : -(a + w), v1 = v0 + w;
        bx(front, back, prev - 9, top, v0, v1, shade(TERR[(k + si * 2 + Math.floor(rr() * 2)) % 4], 0.9 + 0.14 * rr()));
        if (rr() < 0.35) bx(front - 0.3, front + 0.5, top, top + 1, v0, v1, STONE); // 少數段有欄牆
        const clash = (S, lo, hi) => S && hi > S[0] - 2 && lo < S[1] + 2;
        // 後排：較高的屋，部分墊高半層
        for (let v = v0 + 1; v < v1 - 5;) {
          let hw = 6 + 4.5 * rr();
          if (v + hw > v1 - 1) hw = v1 - 1 - v;
          if (hw < 4.5) break;
          const hd = 6.5 + 3.5 * rr(), r = rr(), hh = 4.5 + (r < 0.45 ? 3.5 : 0) + 2.5 * rr() + (sd < 0 ? 1.2 : 0), y0 = top + (rr() < 0.3 ? 3.2 : 0);
          const uc = back - 7 - hd / 2 - 3 * rr(), vc = v + hw / 2, lo = Math.abs(vc) - hw / 2, hi = Math.abs(vc) + hw / 2;
          if (rr() < 0.86 && !(next && clash(next.stairs[si], lo, hi)) && y0 + hh + hd * 0.26 < caveCeil(uc, vc) - 4) {
            const t = house(acc, uc, vc, y0, hw - 0.7, hd, hh, Math.PI / 2, wallCol(sd), roofCol(), false, true);
            STATS.caveHouses++;
            if (++hc % 5 === 0) PROBES.cave.push([...fromC(uc, vc), y0 + t]); // 屋脊中點
          }
          v += hw;
        }
        // 前排：較矮的屋與平頂露台，空位散植柏樹／橄欖
        for (let v = v0 + 2; v < v1 - 6;) {
          const hw = 5.5 + 4 * rr(), hd = 5.5 + 2.5 * rr(), hh = 3.6 + 2 * rr(), uc = front + 3.2 + hd / 2, vc = v + hw / 2, lo = Math.abs(vc) - hw / 2, hi = Math.abs(vc) + hw / 2;
          const fits = v + hw < v1 - 1 && !clash(T.stairs[si], lo, hi), q = rr();
          if (fits && q < 0.6 && top + hh + 2.5 < caveCeil(uc, vc) - 4) { house(acc, uc, vc, top, hw - 0.7, hd, hh, Math.PI / 2, wallCol(sd), roofCol(), rr() < 0.4, true); STATS.caveHouses++; }
          else if (fits && q < 0.8 && top + 13 < caveCeil(uc, vc)) (rr() < 0.5 ? cypress : olive)(acc, uc, vc, 0.6 + 0.4 * rr(), top);
          v += hw + 1.5 * rr();
        }
        a += w;
      }
      // 側向階梯：貼擋土牆斜上，各層方向交錯
      const S = T.stairs[si];
      if (S && S[0] >= nA) for (let j = 0; j < 7; j++) {
        const jj = k % 2 ? 6 - j : j, s0 = S[0] + jj * (22 / 7), v0 = sd > 0 ? s0 : -(s0 + 22 / 7);
        bx(uF - 8.6, uF + 7, prev - 6, prev + ((j + 1) * R) / 7, v0, v0 + 22 / 7, TERR[j % 2 ? 0 : 2]);
      }
      // 拱廊：只在一、三層正面，柱列＋楣＋深色凹面＋廊頂露台
      if (T.arcade && k < 3 && T.arcEnd > nA + 25) {
        const i0 = Math.max(10, nA + 3), b0 = sd > 0 ? i0 : -T.arcEnd, b1 = sd > 0 ? T.arcEnd : -i0;
        for (let v = b0; v <= b1 + 0.1; v += 5) bx(uF - 6.9, uF - 5.7, prev - 1, prev + 7.5, v - 0.6, v + 0.6, WALLS[2]);
        bx(uF - 7.1, uF - 5.5, prev + 7.5, prev + 9, b0 - 0.6, b1 + 0.6, WALLS[1]);
        bx(uF - 5.4, uF - 5.1, prev - 1, prev + 7.5, b0, b1, DARK);
        bx(uF - 7.1, uF + 5.5, prev + 9, prev + 9.6, b0 - 0.6, b1 + 0.6, TERR[2]);
      }
    });
  });
  // 頂層小神殿（洞深處的視覺終點）
  {
    const T6 = tierTop(N - 1), u0 = CAVE.tierU + CAVE.tierD * (N - 1);
    bx(u0 + 14, u0 + 38, T6 - 2, T6 + 2, -15, 15, STONE); bx(u0 + 20, u0 + 37, T6 + 2, T6 + 10, -11, 11, WHITE);
    for (let j = 0; j < 6; j++) column(acc, u0 + 16.5, -12.5 + j * 5, T6 + 2, 0.8, 8);
    gable(acc, local(u0 + 26, T6 + 10, 0, 0), 25, 32, 0, 8.3, ROOFS[1], WHITE);
    PROBES.cave.push([...fromC(u0 + 14, 0), T6 + 16]);
  }
  STATS.tris += acc.tris;
  return acc.mesh(mat, 'cave');
}

// ---- 洞口岩殼：高度場做不出洞頂上方的岩層，這裡補一塊「岩簷底面＋岩額正面＋頂面」的殼，材質、配色與層岩同地形。
// 每欄（沿 v）：第 0 列接洞頂拱殼前緣 → 第 1 列為下垂且外突的岩唇 → 向上到岩額頂 → 頂面向後接回不扣洞腹的山體；
// 兩翼正面後退埋入山壁，邊欄與末列下沉。
function buildShell() {
  const VS = FRONT.vs, KT = 13, NR = KF + 1 + KT, UEND = CAVE.u0 + CAVE.depth + 70, vs = [-236, -CAVE.hw, CAVE.hw];
  for (let v = -VS; v <= VS; v += 12) vs.push(v);
  vs.sort((a, b) => a - b);
  const pos = [], colr = [], str = [], idx = [], col = new THREE.Color();
  const put = (u, v, y, slope) => {
    const [x, n] = fromC(u, v), bc = biome(x, n, y, slope);
    col.setRGB(bc[0], bc[1], bc[2], THREE.SRGBColorSpace);
    pos.push(x, y, -n); colr.push(col.r, col.g, col.b); str.push(bc[3]);
  };
  vs.forEach((v, j) => {
    const edge = j === 0 || j === vs.length - 1, yb = frontBase(v), yf = frontTop(v), inA = Math.abs(v) < CAVE.hw;
    put(inA ? CAVE.u0 - 3 : frontU(v, yb, yb), v, inA ? caveCeil(CAVE.u0, v) : yb, 2);
    for (let k = 1; k <= KF; k++) { const y = lerp(yb, yf, (k - 1) / (KF - 1)); put(frontU(v, y, yb), v, y, 2); }
    const uc = frontU(v, yf, yb);
    for (let m = 1; m <= KT; m++) {
      const u = lerp(uc, UEND, m / KT), s = solidY(...fromC(u, v));
      put(u, v, edge || m === KT ? s - 10 : Math.max(s + 2.5, yf), m < 3 ? 0.9 : 0.3);
    }
  });
  for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < NR - 1; i++) { const a = j * NR + i, b = a + NR; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.setAttribute('strata', new THREE.Float32BufferAttribute(str, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const mat = terrainMaterial();
  mat.side = THREE.DoubleSide; // 平面著色＋雙面：從洞內外看都成立，也正確投影
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true; m.receiveShadow = true; m.userData.cat = 'terrain'; m.userData.m2 = 'shell';
  STATS.tris += idx.length / 3;
  return m;
}

BUILD_STEPS.push(
  ['科里基昂外城', (ctx) => ctx.add(buildOuter(ctx.stone))],
  ['洞腹城區與洞口岩層', (ctx) => {
    // 洞內全在岩影裡：建築用較強的暖白環境反光保持明亮可讀，洞頂岩面以較深的冷色頂點色維持明暗對比
    const caveMat = withBounce(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 1.7);
    ctx.add(buildCave(caveMat), buildShell());
    ctx.stats.m2 = STATS;
  }],
);
