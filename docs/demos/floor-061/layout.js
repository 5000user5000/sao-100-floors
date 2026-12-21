// 第 61 层 赛尔姆堡：地形与城市布局生成器（2026-12-19 照原作动画 / 设定集重做，方案 A）
// 不依赖 three.js：地图页（index.html）和以后的 3D 世界共用这一份，保证两边长得一样。
// 坐标：1 单位 = 1 米，x 向东、z 向南、y 向上，湖面 y = 0；原点是旧版广场的位置，现在只是参考点。
// 整层排法（2026-12-19 用户自己画的，照 5 张原作图对过）：
//   - 主岛在整层正中间：又尖又陡的岩山占北半边，城在南半边朝南、一栋贴一栋往上叠，水门在南岸；
//   - 转移门广场在西边、快到整层边缘：马蹄拱大门朝东、两边弧形拱廊，前面只有一段 4 盏灯的等船码头，不连主岛（坐船）；
//   - 迷宫区在东边、快到整层边缘：一根顶到天花板的大柱子，从广场朝东看正好在岛后面、岩峰右边；
//   - 远景那张（从南往北看）柱子在画面右边外面，所以看不到。
// 同一个种子永远生成同一座城（确定性），改布局只要改这里的参数。

// 天花板高度按视角换（2026-12-19 用户「在传送区看相迷宫区的时候就1300 正面看主岛就450」）：
//   原作两种画面本身对不上——远景（从南往北看）天花板的边只在山尖 0.58 倍高的地方（约 450 m）；
//   从转移门广场看迷宫区，柱子比岩峰高、比岩峰粗，要约 1300 m。
//   所以像拍电影搭景一样分两套：low＝450 m（远景和其他视角），high＝1300 m（广场、拱门视角，和站在广场附近的自订机位）。
//   迷宫区的小岛、柱子、柱脚平台、岛上的树各有两套（ISLETS 里 v: 'low' / 'high'），map.js 切视角时换着显示。
// 预览用：网址加 ?ceil=900 把两套都临时换成 900（不改默认值；node 里没有 location 就用默认）
const CEIL_Q = typeof location !== 'undefined' ? Number(new URLSearchParams(location.search).get('ceil')) : 0;
const CEIL_OK = CEIL_Q >= 200 && CEIL_Q <= 3000;
export const CEIL = { low: CEIL_OK ? CEIL_Q : 450, high: CEIL_OK ? CEIL_Q : 1300 };
export const CEILING = CEIL.low;   // 默认那一套（远景）
export const FLOOR_C = { x: 0, z: -720 };    // 整层圆心＝主岛中心（主岛在正中间）
export const FLOOR_EDGE = 2600;              // 整层半径（外圈支柱）

// ---------- 随机数与噪声 ----------
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(ix, iz, seed) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const fade = (t) => t * t * (3 - 2 * t);
export function noise2(x, z, seed = 1) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
  const u = fade(fx), v = fade(fz);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, z, seed = 1, oct = 4) {
  let s = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) { s += amp * noise2(x * f, z * f, seed + i * 17); norm += amp; f *= 2; amp *= 0.5; }
  return s / norm; // 0..1
}
// 山脊噪声：一条条尖尖的岩脊（0..1）
export function ridged(x, z, seed = 1, oct = 4) {
  let s = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(2 * noise2(x * f, z * f, seed + i * 31) - 1); s += amp * n * n; norm += amp; f *= 2.1; amp *= 0.5; }
  return s / norm;
}
export const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const smax = (a, b, k) => { const h = Math.min(1, Math.max(0, 0.5 + (0.5 * (b - a)) / k)); return a + (b - a) * h + k * h * (1 - h); };

// ---------- 赛尔姆堡岛：岸边缓坡 + 一座尖岩峰 ----------
export const IC = { x: 0, z: -720 };         // 岛的中心（岸线按这里量）
export const PEAK = { x: -60, z: -890 };     // 岩峰（岛中间偏西、偏北：从西边看山尖离北岸约三分之一）
const MOUNT = { low: 28, mid: 0.58 };        // 城那面的两段：缓坡抬高几米、城区坡度（约 30 度）
const TIP = { x: PEAK.x - 22, z: PEAK.z - 12 };
// 整座山＝一座大岩峰（2026-12-19 用户「山就是岩峰 你仔细的照Selmburg做」，又在远景图上描了轮廓线）：
//   从南边看整座岛是一个大三角形。山脊东西走向穿过尖顶，脊高照用户描的线逐点量（离尖顶多远 m, 多高 m）：
//   东：右边从尖顶一路斜着下到东岸，城就盖在这条斜坡上；西：上半段陡、下面一小段缓坡到西岸
//   北面陡崖（每走 1 m 降 1.35 m）下到湖；南面尖顶附近 1.6（城堡以上），往东西两头放缓到 0.6（约 31 度，跟城区一样）
//   （1.0＝45 度时等高线街只隔 16 m，中间塞不下房子，远景里露出一道道光秃秃的路）
const ROCK = {
  east: [[0, 344], [124, 232], [250, 148], [355, 109], [472, 52], [622, 0]],
  west: [[0, 344], [60, 274], [123, 218], [198, 99], [299, 77], [437, 0]],
  n: 1.35, sTop: 1.6, sEnd: 0.6,
  nSh: 0.7, nShP: 0.6,   // 北面山肩：最高是山脊的几倍、往北岸降的曲线（越小越像「一路高、到岸边才陡崖」）
};
// 点在山脊的北边还是南边、离多远（负数＝北边）：山脊东西走向穿过尖顶，两头往南弯、对准岛的东西两个尖头
//   （岛是圆的，脊线直直往东走会在半路碰到往回收的岸边，斜坡就到不了岛的最东头），再左右弯一点
export function ridgePZ(x, z) {
  const dx = x - TIP.x, reach = dx >= 0 ? ROCK.east[ROCK.east.length - 1][0] : ROCK.west[ROCK.west.length - 1][0];
  const bend = (IC.z - TIP.z) * Math.pow(Math.min(1, Math.abs(dx) / reach), 1.3);
  return z - TIP.z - bend - 14 * (fbm(dx * 0.006, 3.3, 43, 3) - 0.5) * smoothstep(40, 200, Math.abs(dx));
}
function ridgeH(prof, d) {   // 照逐点表插值；超出表就是 0 以下
  if (d >= prof[prof.length - 1][0]) return -0.5 * (d - prof[prof.length - 1][0]);
  let k = 1; while (d > prof[k][0]) k++;
  const [x0, h0] = prof[k - 1], [x1, h1] = prof[k];
  return h0 + ((h1 - h0) * (d - x0)) / (x1 - x0);
}

// 某个方向上的海岸线半径（从岛中心量）：东西长、南北短
export function shoreR(th) {
  // 接近圆形（用户画的主岛是圆的；原作从西边看、从南边看岛都很宽）：东西约 1080 m、南北约 920 m
  return 500 + 40 * Math.cos(2 * th) + 30 * Math.sin(3 * th + 0.7) + 18 * Math.sin(5 * th + 2.1) + 10 * Math.sin(9 * th + 0.3);
}
function polarIC(x, z) {
  const dx = x - IC.x, dz = z - IC.z, r = Math.hypot(dx, dz), th = Math.atan2(dz, dx);
  return { r, th, t: r / shoreR(th) };
}
export function islandT(x, z) { return polarIC(x, z).t; }

// 没有削平城堡平台之前的自然地形
function rawH(x, z) {
  const { t } = polarIC(x, z);
  const base = 34 * Math.pow(Math.max(0, 1 - t), 1.15) + 5 * (1 - smoothstep(0.88, 1.0, t)) - 27 * smoothstep(1.0, 1.2, t);
  const dp = Math.hypot(x - PEAK.x, z - PEAK.z);
  // 山伸到湖边就变成陡崖：岸外把山压到 -40（不然山脚外面的湖底会被抬到 0，变成一片浅滩）
  const s = smoothstep(0.93, 1.12, t);
  // 照动画的山形，从岸边往山顶分三段（u＝离岩峰的距离，朝城那面不缩、背面缩成 0.6 倍＝更陡）：
  //   u 400→250 主街那段缓坡（约 12 度）；u 250→115 城区一层层往上叠（约 30 度）；u <115 城堡上面又尖又陡的岩峰（约 55 度）
  const a = Math.atan2(z - PEAK.z, x - PEAK.x), side = 0.8 + 0.2 * Math.cos(a - 1.2);
  const u = dp / side;
  const sp = (v, w) => w * Math.log1p(Math.exp(v / w));   // 圆滑的 max(0, v)
  const ribs = ridged(Math.cos(a) * 6 + 40 + dp * 0.004, Math.sin(a) * 6 + 40 - dp * 0.004, 7);   // 一条条往下的岩沟
  // 城那面的坡（主街缓坡 + 城区一层层往上叠）
  let m0 = u < 420 ? MOUNT.low * (1 - smoothstep(250, 400, u)) + MOUNT.mid * sp(250 - u, 25)
    + 30 * ribs * smoothstep(260, 60, u) + 10 * ridged(x * 0.02, z * 0.02, 5) * smoothstep(420, 200, u) : 0;
  // 大岩峰：东西走向的山脊（脊高照用户描的轮廓线），往北陡崖、往南城往上爬
  {
    const dx = x - TIP.x;
    const pz = ridgePZ(x, z);
    const hr = ridgeH(dx >= 0 ? ROCK.east : ROCK.west, Math.abs(dx));
    const kS = ROCK.sTop + (ROCK.sEnd - ROCK.sTop) * smoothstep(80, 260, Math.abs(dx));
    let rock = hr - (pz < 0 ? ROCK.n : kS) * Math.abs(pz);
    if (pz < 0) {
      // 北半边全是山（2026-12-19 用户「主岛按我之前圈的北边都是山」）：陡崖下面接一大片岩石山肩，一路斜到北岸、岸边陡崖进湖。
      //   q＝从山脊往北岸走了几成（用岛的半径比例 t 量）；山肩最高是山脊的 nSh 倍＝从南边看藏在山脊后面（蓝线轮廓不变）
      const tr = islandT(x, z - pz), q = Math.min(1, Math.max(0, (t - tr) / Math.max(0.05, 1 - tr)));
      // 直接取高的（不用 smax：平滑合并会在接缝鼓出几米，东头山脊很矮，从南边远景看得到——2026-12-19 天际线检查抓到的）
      rock = Math.max(rock, ROCK.nSh * Math.max(0, hr) * Math.pow(1 - q, ROCK.nShP));
    }
    // 岩面上一条条往下的岩沟和棱（不是一层层的台阶）
    rock += 24 * ribs * smoothstep(0, 150, rock) + 10 * ridged(x * 0.03, z * 0.03, 19) * smoothstep(0, 60, rock);
    if (rock > 2) m0 = smax(m0, rock, 14);   // 只在真的有山的地方合进去（softplus 坑：别把低处垫高）
  }
  // 一层层的岩壁（台地 + 陡坎）：城堡以上全部做，城外的山坡 45 米以上也做；层高加了噪声，不会是一圈圈同心圆
  const inSector = a >= -0.15 && a <= 2.99;   // ＝PHI0~PHI1，城那半边（这里还不能用后面的常量，改的时候两处一起改）
  const wT = 0.35 * Math.max(smoothstep(115, 140, m0), inSector ? 0 : smoothstep(45, 75, m0));   // 只留一点点台坎（太重会像梯田，原作是整面岩壁）
  if (wT > 0) {
    const T = 15, nT = (fbm(x * 0.018, z * 0.018, 31) - 0.5) * 14, q = (m0 + nT) / T, fq = Math.floor(q);
    m0 += ((fq + smoothstep(0.45, 1, q - fq)) * T - nT - m0) * wT;
  }
  const m = m0 * (1 - s) - 40 * s;
  let h = base > 0 && m > 0 ? smax(base, m, 16) : Math.max(base, m);
  h += (fbm(x * 0.011, z * 0.011, 9) - 0.5) * 5;
  return h;
}

// 沿着「从岩峰往外」的一条射线，找地面高度刚好等于 e 的距离（等高线用）
function rayR(phi, e, guess = null) {
  const c = Math.cos(phi), s = Math.sin(phi);
  const f = (r) => rawH(PEAK.x + c * r, PEAK.z + s * r) - e;
  let lo, hi;
  if (guess != null) {
    lo = guess - 3; hi = guess + 3;
    for (let i = 0; i < 40 && f(lo) < 0; i++) lo -= 6;
    for (let i = 0; i < 40 && f(hi) >= 0; i++) hi += 6;
    if (f(lo) < 0 || f(hi) >= 0) return rayR(phi, e, null);
  } else {
    let r = 8;
    if (f(r) < 0) return null;
    while (r < 1000 && f(r) >= 0) r += 5;
    if (r >= 1000) return null;
    lo = r - 5; hi = r;
  }
  for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (f(mid) >= 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
function rayPoint(phi, e) { const r = rayR(phi, e); return { x: PEAK.x + Math.cos(phi) * r, z: PEAK.z + Math.sin(phi) * r }; }

// 水门：长堤登岛的地方（岛的正南）
export const WG = (() => { const r = shoreR(Math.PI / 2) * 0.955; return { x: IC.x, z: IC.z + r }; })();
// 城的扇形范围（从岩峰量的角度）：东南到西南，正好朝着广场
// 城占岛的南半边：从岩峰看东北偏东（-0.15）一直到西北偏西（2.99），山脚以南全部盖（北半边是山）
export const PHI0 = -0.15, PHI1 = 2.99;
export const PHI_A = Math.atan2(WG.z - PEAK.z, WG.x - PEAK.x);   // 主街方向
// 城堡：主街尽头、半山腰
export const CASTLE_Y = 112, CASTLE_R = 46;
export const CASTLE = (() => { const p = rayPoint(PHI_A, CASTLE_Y); return { x: p.x, z: p.z, r: CASTLE_R, y: CASTLE_Y }; })();
export const CG = { x: CASTLE.x + Math.cos(PHI_A) * CASTLE_R, z: CASTLE.z + Math.sin(PHI_A) * CASTLE_R };   // 城堡大门
const CITY_TOP = 104;                         // 民房最高盖到这个高度
// 主街：水门往上 300 米是一道城门（动画夜景里街尽头那道亮着的拱门），再往上是又陡又宽的天阶接到城堡
// 宽度：拿动画夜景里的人当尺子量是路面约 10 米，但用户看了觉得太窄（2026-12-19「主街太窄了」）→ 16 米（楼到楼约 18 米）
// 长度：2026-12-19 用户「主街太短了」：150 → 300 m。沿线天然地面 0~300 m 只从 4.5 升到约 31 m（缓），再往上才陡；天阶剩约 116 m
export const AV_W = 16, AV_LEN = 300;
export const UG = { x: WG.x - Math.cos(PHI_A) * AV_LEN, z: WG.z - Math.sin(PHI_A) * AV_LEN };
export const E_GATE = rawH(UG.x, UG.z);

// 最终地形：城堡平台削平、水门前留一块平地
export function islandH(x, z) {
  let h = rawH(x, z);
  const dc = Math.hypot(x - CASTLE.x, z - CASTLE.z);
  if (dc < CASTLE_R + 26) h += (CASTLE_Y - h) * smoothstep(CASTLE_R + 26, CASTLE_R + 2, dc);
  // 主街那段（水门 → 城门）修成一条平顺的坡；城门前留一块平地
  const ux = UG.x - WG.x, uz = UG.z - WG.z, tt = ((x - WG.x) * ux + (z - WG.z) * uz) / (ux * ux + uz * uz);
  if (tt > -0.1 && tt < 1.1) {
    const dperp = Math.hypot(x - (WG.x + ux * tt), z - (WG.z + uz * tt)), tc = Math.min(1, Math.max(0, tt));
    const w = smoothstep(AV_W / 2 + 12, AV_W / 2 + 1, dperp) * smoothstep(-0.1, 0, tt) * smoothstep(1.1, 1.0, tt);
    if (w > 0) h += (4.5 + (E_GATE - 4.5) * tc - h) * w;
  }
  const dg = Math.hypot(x - UG.x, z - UG.z);
  if (dg < 30) h += (E_GATE - h) * smoothstep(30, 14, dg);
  const dw = Math.hypot(x - WG.x, z - WG.z);
  if (dw < 34) h += (4.5 - h) * smoothstep(34, 18, dw);
  return h;
}

// ---------- 转移门广场（西边湖上）和等船码头 ----------
// 广场：在主岛正西、快到整层边缘；大拱门在广场东边，朝着岛
export const PLAZA = { x: -2150, z: -720, r: 40, y: 3, face: 0 };   // face＝大拱门朝向（0＝朝东 +x）
// 码头：从大拱门往东伸出去一段，左手边（北侧）4 盏等船灯；不连主岛
export const PIER = { x0: PLAZA.x + PLAZA.r - 2, len: 50, z: PLAZA.z, w: 20, y: 2.6 };

// ---------- 其他岛 ----------
// 原作：整层几乎全是湖，只有少数小岛，全是山；最大的两座＝赛尔姆堡、迷宫区。
// 夕暮沙滩、岩拱参考手游 SAOIF；针叶岛是用户自己的点子（湖中针叶林小岛木屋）。
export const ISLETS = [
  { id: 'labyrinth', v: 'low', name: '迷宮區', x: 2050, z: -560, R: 380, H: 120, seed: 13, kind: 'rock' },   // 天花板 450 m 那一套（1300 m 那套在最后面）
  { id: 'beach', name: '夕暮沙灘', x: -1700, z: -150, R: 170, H: 12, seed: 15, kind: 'sand' },
  { id: 'conifer', name: '針葉島', x: 900, z: -240, R: 110, H: 55, seed: 14, kind: 'forest' },
  { id: 'rock-a', x: -1150, z: -1350, R: 70, H: 30, seed: 21, kind: 'rock' },   // 别挡在广场看岛、看柱子那条线上
  { id: 'rock-b', x: 900, z: -1700, R: 85, H: 40, seed: 22, kind: 'rock' },
  { id: 'rock-c', x: -1400, z: -1500, R: 60, H: 34, seed: 23, kind: 'rock' },
  { id: 'rock-d', x: 1450, z: -1550, R: 65, H: 30, seed: 24, kind: 'rock' },
  { id: 'rock-e', x: 650, z: 450, R: 40, H: 16, seed: 25, kind: 'rock' },
  { id: 'rock-f', x: -750, z: 620, R: 50, H: 20, seed: 26, kind: 'rock' },
  { id: 'rock-g', x: -250, z: -2400, R: 75, H: 36, seed: 27, kind: 'rock' },
  { id: 'rock-h', x: 1650, z: 150, R: 55, H: 26, seed: 28, kind: 'rock' },
  // 天花板 1300 m 那一套迷宫区：柱子粗到柱脚半径三百多米，小岛放大才放得下柱脚和平台（放最后面：前面各岛的树照旧不变）；
  //   这套的柱子也往西挪 150 m（PILLAR_HI）：原来的位置离整层边缘太近，岛要够大才放得下柱脚，够大又出界（_local/pillar_numbers.mjs 查）
  { id: 'labyrinth', v: 'high', name: '迷宮區', x: 1900, z: -560, R: 450, H: 60, seed: 13, kind: 'rock' },
];
export const PILLAR_HI = { x: 1970, z: -560 };   // 天花板 1300 m 那套的柱子（从广场看近了 150 m，大小只差约 3.7%）
export const PILLAR = { x: 2120, z: -560 };   // 迷宫柱（顶到天花板）；在主岛正东：从广场朝东看在岛后面、岩峰右边一点，柱脚被城挡住（照原作）
// 夕暮沙滩东头的天然岩拱，拱面朝着广场
export const ARCH = (() => { const x = -1550, z = -120; return { x, z, yaw: Math.atan2(PLAZA.z - z, PLAZA.x - x) + Math.PI / 2, span: 46, h: 30 }; })();

export function isletShoreR(isl, theta) {
  return isl.R * (1 + 0.13 * Math.sin(3 * theta + isl.seed) + 0.07 * Math.sin(5 * theta + isl.seed * 2.3));
}
export function isletH(isl, x, z) {
  const dx = x - isl.x, dz = z - isl.z;
  const t = Math.hypot(dx, dz) / isletShoreR(isl, Math.atan2(dz, dx));
  if (isl.kind === 'sand') {   // 低低的沙洲
    return isl.H * Math.pow(Math.max(0, 1 - t), 0.7) + 2.5 * (1 - smoothstep(0.8, 1, t)) - 22 * smoothstep(1, 1.3, t) + (fbm(x * 0.03, z * 0.03, isl.seed) - 0.5) * 3 * (1 - smoothstep(0.85, 1.05, t));
  }
  const p = isl.kind === 'rock' ? 1.4 : 2.2;
  let h = isl.H * Math.pow(Math.max(0, 1 - t), p) + 3 * (1 - smoothstep(0.85, 1, t)) - 22 * smoothstep(1, 1.25, t);
  h += (ridged(x * 0.03, z * 0.03, isl.seed) - 0.4) * (isl.kind === 'rock' ? 14 : 7) * (1 - smoothstep(0.85, 1.1, t));
  // 迷宫柱脚下垫一圈平台（比柱脚宽 40 m），外圈岩石斜坡（每走 1 m 降 0.9 m）接回原来的地形：
  //   柱脚的喇叭口张到柱身的 2 倍多，小岛的地往外是斜的，不垫的话喇叭口的边是悬空的
  if (isl.foot) {   // isl.foot＝迷宫柱脚下的平台（下面算完柱子尺寸才填；填之前是原来的地形）
    const e = Math.hypot(x - isl.foot.x, z - isl.foot.z) - isl.foot.rb;
    if (e <= 0) h = isl.foot.top;   // 平台以内整片削平 / 垫平（2026-12-19：小岛山顶就在柱脚旁边，以前只垫不削，门楼和整队平台被土包围着）
    else {
      const nz = (ridged(x * 0.04, z * 0.04, 61) - 0.4) * 10 * smoothstep(0, 25, e);
      h = Math.min(Math.max(h, isl.foot.top - 0.9 * e + nz), isl.foot.top + 0.9 * e + Math.abs(nz));   // 低的垫斜坡、高的削斜坡
    }
  }
  return h;
}
// 迷宫柱的样子（2026-12-19 用户发设定稿线稿「注意迷宫区的形状」）：
//   一根上下几乎一样粗的直柱子，高约是直径的 4 倍（设定稿量的：宽 82 px、高 323 px），顶端直接接天花板，没有斜石块；
//   柱脚左右对称、像喇叭口一样张开（用户描红线「是左右对称的」，左边只是被岛和城挡住了）：
//   从离地约 42% 高开始张，越往下张得越快，到地面半径是柱身的 2.1 倍；最顶上 25% 慢慢粗 5%（接天花板）
//   两套天花板各一根：柱子高、粗都跟着天花板（半径＝柱高的 1/8），形状一样
export const labIslet = (v) => ISLETS.find((i) => i.id === 'labyrinth' && i.v === v);
function pillarShape(v) {
  const { x, z } = v === 'high' ? PILLAR_HI : PILLAR;
  const ceil = CEIL[v], yb = isletH(labIslet(v), x, z) - 12, H = ceil - yb, r = H / 8;   // yb＝柱底（埋进地里 12 m）
  return { v, x, z, ceil, yb, H, r, ground: yb + 12, flareK: 1.11, flareF: 0.42, flareP: 1.7 };
}
export const PILLARS = { low: pillarShape('low'), high: pillarShape('high') };
export const PILLAR_SHAPE = PILLARS.low;
// 迷宫柱在高度 y 的半径（左右对称；theta 留着不用，方便以后改）；P＝哪一套（默认天花板 450 m 那套）
export function pillarR(y, theta = 0, P = PILLAR_SHAPE) {
  const f = Math.min(1, Math.max(0, (y - P.ground) / (P.ceil - P.ground)));   // 离地高度占柱高的比例
  return P.r * (1 + P.flareK * Math.pow(Math.max(0, 1 - f / P.flareF), P.flareP) + 0.05 * smoothstep(0.75, 1, f));
}
for (const v of ['low', 'high']) { const P = PILLARS[v]; labIslet(v).foot = { x: P.x, z: P.z, top: P.ground, rb: pillarR(P.ground, 0, P) + 40 }; }

// 任意一点的地面高度（主岛和各小岛取最高）
export function groundH(x, z) {
  let h = islandH(x, z);
  // 天花板 1300 m 那套迷宫区不算：湖上的船、标签都照远景那套摆（那套只在广场看，柱脚被主岛挡住）
  for (const isl of ISLETS) if (isl.v !== 'high' && Math.abs(x - isl.x) < isl.R * 1.5 && Math.abs(z - isl.z) < isl.R * 1.5) h = Math.max(h, isletH(isl, x, z));
  return h;
}

// ---------- 地区（地图上的标签、底栏顺序） ----------
export const ASUNA_T = rayPoint(0.72, 60);    // 亚丝娜的家：东边高处，窗外看得到湖和城的灯
const LAKESIDE = rayPoint(0.5, 8);
export const DISTRICTS = [
  { id: 'plaza', no: '01', name: '轉移門廣場', x: PLAZA.x, z: PLAZA.z },
  { id: 'pier', no: '02', name: '等船碼頭', x: PIER.x0 + PIER.len / 2, z: PIER.z },
  { id: 'water-gate', no: '03', name: '水門', x: WG.x, z: WG.z },
  { id: 'lakeside', no: '04', name: '湖濱街', x: LAKESIDE.x, z: LAKESIDE.z },
  { id: 'avenue', no: '05', name: '主街', x: (WG.x + UG.x) / 2, z: (WG.z + UG.z) / 2 },
  { id: 'gate', no: '06', name: '城門・天階', x: UG.x, z: UG.z },
  { id: 'castle', no: '07', name: '城堡・尖塔群', x: CASTLE.x, z: CASTLE.z },
  { id: 'asuna', no: '08', name: '亞絲娜的家', x: ASUNA_T.x, z: ASUNA_T.z },
  { id: 'peak', no: '09', name: '岩峰', x: PEAK.x, z: PEAK.z },
  { id: 'labyrinth', no: '10', name: '迷宮區', x: PILLAR.x, z: PILLAR.z },
  { id: 'beach', no: '11', name: '夕暮沙灘・岩拱', x: ARCH.x, z: ARCH.z },
  { id: 'conifer', no: '12', name: '針葉島', x: 900, z: -240 },
];

// ---------- 道路小工具 ----------
function lineBetween(a, b, step = 3) {
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
  const out = [];
  for (let k = 0; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * (k / n), a[1] + (b[1] - a[1]) * (k / n)]);
  return out;
}
// 一条等高线（只取城的扇形里那一段）；碰到湖边、城堡平台就断开
const CONTOURS = [7, 13, 21, 31, 43, 57, 73, 91];
function contourSegments(e) {
  const segs = [];
  let cur = [], prev = null;
  for (let phi = PHI0; phi <= PHI1 + 1e-9; phi += 0.006) {
    const r = rayR(phi, e, prev);
    if (r == null) { if (cur.length > 2) segs.push(cur); cur = []; prev = null; continue; }
    prev = r;
    const x = PEAK.x + Math.cos(phi) * r, z = PEAK.z + Math.sin(phi) * r;
    const bad = islandT(x, z) > 0.935 || Math.hypot(x - CASTLE.x, z - CASTLE.z) < CASTLE_R + 10 || westSlope(x, z);
    if (bad) { if (cur.length > 2) segs.push(cur); cur = []; continue; }
    cur.push([x, z, phi]);
  }
  if (cur.length > 2) segs.push(cur);
  return segs;
}

// ---------- 占地格子（1 米一格，防止房子、路、城堡互相压到） ----------
const GRID = 1;
const GX0 = -700, GZ0 = -1150, GW = 1400, GH = 840;   // 覆盖 x -700..700、z -1150..-310
function cell(x, z) {
  const i = Math.floor((x - GX0) / GRID), j = Math.floor((z - GZ0) / GRID);
  if (i < 0 || j < 0 || i >= GW || j >= GH) return -1;
  return j * GW + i;
}
function markDisc(grid, x, z, r, v = 1) {
  const i0 = Math.max(0, Math.floor((x - r - GX0) / GRID)), i1 = Math.min(GW - 1, Math.floor((x + r - GX0) / GRID));
  const j0 = Math.max(0, Math.floor((z - r - GZ0) / GRID)), j1 = Math.min(GH - 1, Math.floor((z + r - GZ0) / GRID));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const cx = GX0 + (i + 0.5) * GRID - x, cz = GZ0 + (j + 0.5) * GRID - z;
    if (cx * cx + cz * cz > r * r) continue;
    const c = j * GW + i; grid[c] = Math.max(grid[c], v);
  }
}
function markPolyline(grid, pts, half, v = 1) {
  for (let k = 0; k < pts.length - 1; k++) {
    const [x0, z0] = pts[k], [x1, z1] = pts[k + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.8));
    for (let s = 0; s <= n; s++) markDisc(grid, x0 + (x1 - x0) * (s / n), z0 + (z1 - z0) * (s / n), half, v);
  }
}
// 矩形里的格子是不是都空（连排房：沿街方向两头各缩 1.1 米，才能一栋贴一栋）
function rectFree(grid, cx, cz, yaw, w, d) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (let a = -w / 2; a <= w / 2 + 1e-6; a += 0.7) for (let b = -d / 2; b <= d / 2 + 1e-6; b += 0.7) {
    const k = cell(cx + a * c - b * s, cz + a * s + b * c);
    if (k < 0 || grid[k]) return false;
  }
  return true;
}
function rectMark(grid, cx, cz, yaw, w, d) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (let a = -w / 2; a <= w / 2 + 1e-6; a += 0.5) for (let b = -d / 2; b <= d / 2 + 1e-6; b += 0.5) {
    const k = cell(cx + a * c - b * s, cz + a * s + b * c);
    if (k >= 0) grid[k] = 2;
  }
}
const phiOf = (x, z) => Math.atan2(z - PEAK.z, x - PEAK.x);
// 西边那段缓坡（岩壁脚往西）30 m 以上不算城里：原作那里是暗绿色长树的山坡，城从岩壁脚往东才开始
const WEST_SLOPE_X = TIP.x - 200, WEST_SLOPE_H = 30;
// 交界线左右弯（±35 m 的噪声），高度门槛也带一点噪声，不然从上面看是一条直线、一圈等高线
export const westSlope = (x, z) => {
  const bx = WEST_SLOPE_X + 70 * (fbm(z * 0.012, 5.5, 47, 3) - 0.5);
  if (x >= bx + 20 || ridgePZ(x, z) < -20) return false;   // 只管山脊南边（北边是山，2026-12-19）
  const h = rawH(x, z), k = smoothstep(bx + 20, bx - 20, x);   // 交界附近慢慢过渡：越往西门槛越低
  return h > WEST_SLOPE_H + 40 * (1 - k) + 10 * (fbm(x * 0.02, z * 0.02, 53, 2) - 0.5);
};
// 山脊北边不盖房子（北半边是山，2026-12-19 用户「主岛按我之前圈的北边都是山」）
export function inCity(x, z) { const p = phiOf(x, z); return p >= PHI0 && p <= PHI1 && islandT(x, z) < 0.93 && rawH(x, z) < CITY_TOP && !westSlope(x, z) && ridgePZ(x, z) > -15; }

// 城里几块小公园（原作：城里到处有绿树）
const PARKS = [rayPoint(0.45, 28), rayPoint(1.85, 36), rayPoint(1.1, 66), rayPoint(0.85, 18), rayPoint(2.3, 30)].map((p, i) => ({ ...p, r: [22, 20, 18, 16, 18][i] }));

// ---------- 生成整座城 ----------
export function buildLayout(seed = 61) {
  const R = rng(seed);
  const grid = new Uint8Array(GW * GH);
  const roads = [];

  // 1) 不能盖民房的地方：城堡平台、水门前空地、公园
  markDisc(grid, CASTLE.x, CASTLE.z, CASTLE_R + 8, 3);
  markDisc(grid, WG.x, WG.z, 24, 3);
  markDisc(grid, UG.x, UG.z, 18, 3);
  for (const p of PARKS) markDisc(grid, p.x, p.z, p.r, 3);

  // 2) 主街：水门一路往上到城堡大门（宽、带台阶）
  roads.push({ kind: 'avenue', width: AV_W, name: '主街', pts: lineBetween([WG.x, WG.z], [UG.x, UG.z], 3) });
  roads.push({ kind: 'grandstair', width: 10, name: '天階', pts: lineBetween([UG.x, UG.z], [CG.x, CG.z], 2) });

  // 3) 顺着等高线的街（最低那条就是湖滨街）
  const contourList = CONTOURS.map((e, i) => {
    const segs = contourSegments(e);
    for (const s of segs) roads.push({ kind: i === 0 ? 'lakeside' : 'street', width: i === 0 ? 7 : 5, e, pts: s.map((p) => [p[0], p[1]]) });
    return segs;
  });

  // 4) 上下两条街之间的小台阶巷（每隔约 55 米一条，上下错开）
  const nearestOnContour = (segs, phi) => {
    let best = null, bd = 1e9;
    for (const s of segs) for (const p of s) { const d = Math.abs(p[2] - phi); if (d < bd) { bd = d; best = p; } }
    return bd < 0.02 ? best : null;
  };
  for (let i = 0; i < contourList.length - 1; i++) {
    for (const seg of contourList[i]) {
      let acc = 0, next = 20 + R() * 30;
      for (let k = 1; k < seg.length; k++) {
        acc += Math.hypot(seg[k][0] - seg[k - 1][0], seg[k][1] - seg[k - 1][1]);
        if (acc < next) continue;
        next = acc + 48 + R() * 20;
        if (Math.abs(angDiff(seg[k][2], PHI_A)) < 0.06) continue;   // 主街旁边不用再开巷
        const up = nearestOnContour(contourList[i + 1], seg[k][2] + (R() - 0.5) * 0.02);
        if (!up) continue;
        roads.push({ kind: 'stair', width: 3, pts: lineBetween([seg[k][0], seg[k][1]], [up[0], up[1]], 2) });
      }
    }
  }

  for (const rd of roads) markPolyline(grid, rd.pts, rd.width / 2, 1);
  const SETBACK = 1.2;   // 房子离路边的人行道

  // 5) 沿街盖连排楼：第一排面向街、一栋贴一栋；后面再塞一排
  const houses = [];
  const stats = { tried: 0, edge: 0, occupied: 0, steep: 0, low: 0 };
  const tryHouse = (cx, cz, yaw, w, d, kind, floors, relax = false) => {
    stats.tried++;
    const okEdge = relax ? (() => { const p = phiOf(cx, cz); return p >= PHI0 && p <= PHI1 && islandT(cx, cz) < 0.99 && rawH(cx, cz) < CITY_TOP && !westSlope(cx, cz) && ridgePZ(cx, cz) > -15; })() : inCity(cx, cz);
    if (!okEdge) { stats.edge++; return false; }
    if (!rectFree(grid, cx, cz, yaw, Math.max(2, w - 2.2), d)) { stats.occupied++; return false; }
    const c = Math.cos(yaw), s = Math.sin(yaw);
    let lo = 1e9, hi = -1e9;
    for (const [a, b] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, 0]]) {
      const y = islandH(cx + a * c - b * s, cz + a * s + b * c); lo = Math.min(lo, y); hi = Math.max(hi, y);
    }
    if (hi - lo > 15) { stats.steep++; return false; }
    if (lo < 1.5) { stats.low++; return false; }
    rectMark(grid, cx, cz, yaw, w, d);
    const roofR = R();
    houses.push({
      x: cx, z: cz, yaw, w, d, base: lo - 0.8, top: hi + floors * 3.4, floors, kind,
      roof: roofR < 0.2 ? 'flat' : 'hip',
      roofTone: roofR < 0.2 ? 0 : roofR < 0.82 ? 1 : roofR < 0.93 ? 2 : 3,   // 1 石板蓝灰 2 赤陶 3 铜绿
      wallTone: Math.floor(R() * 4),
    });
    return true;
  };
  // 5a) 主街两边：照动画夜景，一整排笔直的连排楼——同一条前沿线、同样进深、一栋贴一栋，只在横街穿过的地方断开
  {
    const ax = (UG.x - WG.x) / AV_LEN, az = (UG.z - WG.z) / AV_LEN, yawA = Math.atan2(az, ax);
    const D1 = 12, o1 = AV_W / 2 + SETBACK + D1 / 2;
    for (const side of [-1, 1]) {
      const nx = -az * side, nz = ax * side;
      let s = 26;
      while (s < AV_LEN - 16) {
        // 先试正常宽度；碰到横街放不下，就换窄一点的楼把横街前面那一小段补满（最窄 6 米）
        let placed = false;
        for (const w of [9 + R() * 4, 8, 7, 6]) {
          if (s + w > AV_LEN - 16) continue;
          const sc = s + w / 2, bx = WG.x + ax * sc, bz = WG.z + az * sc;
          if (!tryHouse(bx + nx * o1, bz + nz * o1, yawA, w, D1, 'avenue', R() < 0.7 ? 4 : 3, true)) continue;
          const d2 = 9 + R() * 2, o2 = o1 + D1 / 2 + 0.6 + d2 / 2;   // 背靠背的第二排，跟前排一样宽、对齐
          tryHouse(bx + nx * o2, bz + nz * o2, yawA, w, d2, 'house', 3, true);
          s += w + 0.3; placed = true; break;
        }
        if (!placed) s += 1;   // 连 6 米都放不下＝正好在横街上：往前挪 1 米再试，横街那里留出一条缝
      }
    }
  }
  const order = [...roads].filter((r) => r.kind !== 'stair' && r.kind !== 'grandstair' && r.kind !== 'avenue');
  for (const rd of order) {
    const av = rd.kind === 'avenue';
    const pts = rd.pts;
    let acc = 0, next = R() * 3;
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, z0] = pts[k], [x1, z1] = pts[k + 1];
      const seg = Math.hypot(x1 - x0, z1 - z0); if (seg < 1e-3) continue;
      const tx = (x1 - x0) / seg, tz = (z1 - z0) / seg, nx = -tz, nz = tx;
      while (next <= acc + seg) {
        const u = next - acc, px = x0 + tx * u, pz = z0 + tz * u;
        const w = av ? 12 + R() * 4 : 7.5 + R() * 4.5;
        const yaw = Math.atan2(tz, tx);
        const hiTown = islandH(px, pz) > 45;
        for (const side of [-1, 1]) {
          const d1 = av ? 13 + R() * 2 : 9 + R() * 3;
          const f1 = av ? 3 + (R() < 0.5 ? 1 : 0) : 3 + (R() < (hiTown ? 0.6 : 0.3) ? 1 : 0);   // 动画主街两边是 3~4 层
          const o1 = rd.width / 2 + SETBACK + d1 / 2;
          tryHouse(px + nx * o1 * side, pz + nz * o1 * side, yaw, w, d1, av ? 'avenue' : 'house', f1);
          if (R() < 0.65) {   // 背靠背的第二排
            const d2 = 8 + R() * 3, o2 = o1 + d1 / 2 + 0.6 + d2 / 2;
            tryHouse(px + nx * o2 * side, pz + nz * o2 * side, yaw, 7 + R() * 4, d2, 'house', 3);
          }
        }
        next += w + 0.3;   // 连排：只留 0.3 米
      }
      acc += seg;
    }
  }
  // 补空地：街区中间还空着的地方，朝向跟着等高线；普通大小放不下就换一栋小的
  // （原作的城挤得满满的；在格子里随便撒点比沿射线找等高快很多）
  for (let k = 0; k < 24000; k++) {
    const cx = GX0 + R() * GW * GRID, cz = GZ0 + R() * GH * GRID;
    if (!inCity(cx, cz)) continue;
    const yaw = phiOf(cx, cz) + Math.PI / 2;
    if (!tryHouse(cx, cz, yaw, 7 + R() * 4, 8 + R() * 3, 'house', 3)) tryHouse(cx, cz, yaw, 6, 6.5, 'house', 2);
  }
  // 5c) 哪里真的盖了房子（4 米一格）：路只留房子旁边那几段，地面只在房子和路旁边铺石板
  //     （太陡盖不了房子的地方原来只剩一条条光秃秃的路，远景里像一道道台阶；原作那里是成片暗绿的树）
  const BC = 4, BW = Math.ceil((GW * GRID) / BC), BH = Math.ceil((GH * GRID) / BC);
  const bIdx = (x, z) => { const i = Math.floor((x - GX0) / BC), j = Math.floor((z - GZ0) / BC); return i < 0 || j < 0 || i >= BW || j >= BH ? -1 : j * BW + i; };
  const dilate = (src, n) => {   // 往外扩 n 格（上下左右）
    let a = src;
    for (let it = 0; it < n; it++) {
      const b = new Uint8Array(BW * BH);
      for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) {
        const k = j * BW + i;
        if (a[k] || (i > 0 && a[k - 1]) || (i < BW - 1 && a[k + 1]) || (j > 0 && a[k - BW]) || (j < BH - 1 && a[k + BW])) b[k] = 1;
      }
      a = b;
    }
    return a;
  };
  const hMask = new Uint8Array(BW * BH);
  for (const h of houses) {
    const c = Math.cos(h.yaw), s = Math.sin(h.yaw);
    for (const [a, b] of [[0, 0], [-h.w / 2, -h.d / 2], [h.w / 2, -h.d / 2], [-h.w / 2, h.d / 2], [h.w / 2, h.d / 2]]) {
      const k = bIdx(h.x + a * c - b * s, h.z + a * s + b * c); if (k >= 0) hMask[k] = 1;
    }
  }
  const nearH = dilate(hMask, 3);   // 房子 12 米以内
  const nearHouse = (x, z) => { const k = bIdx(x, z); return k >= 0 && nearH[k] === 1; };
  {
    // 街和巷切成「旁边有房子」的几段；中间空不到 30 米的照样连着；主街、天阶、湖滨街整条留着
    const kept = [];
    for (const rd of roads) {
      if (rd.kind === 'avenue' || rd.kind === 'grandstair' || rd.kind === 'lakeside') { kept.push(rd); continue; }
      let run = [], gap = [], gapLen = 0;
      const flush = () => { if (run.length > 2) kept.push({ ...rd, pts: run }); run = []; };
      for (const p of rd.pts) {
        if (nearHouse(p[0], p[1])) {
          if (gap.length) { if (run.length && gapLen < 30) run.push(...gap); else flush(); }
          gap = []; gapLen = 0; run.push(p);
        } else {
          const prev = gap.length ? gap[gap.length - 1] : run[run.length - 1];
          if (prev) gapLen += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
          gap.push(p);
        }
      }
      flush();
    }
    roads.length = 0; roads.push(...kept);
  }
  const pMask = hMask.slice();
  // 路按整个宽度记（只记中线的话，16 米宽的主街两边边缘会漏掉，树就种到路面上）
  for (const rd of roads) {
    const half = rd.width / 2, P = rd.pts;
    for (let k = 0; k < P.length; k++) {
      const q = P[Math.min(k + 1, P.length - 1)], o = P[Math.max(k - 1, 0)];
      let tx = q[0] - o[0], tz = q[1] - o[1]; const Ln = Math.hypot(tx, tz) || 1; tx /= Ln; tz /= Ln;
      for (let s = -half; s <= half + 1e-6; s += 2) { const kk = bIdx(P[k][0] - tz * s, P[k][1] + tx * s); if (kk >= 0) pMask[kk] = 1; }
    }
  }
  const paved = dilate(pMask, 1);
  const pavedAt = (x, z) => { const k = bIdx(x, z); return k >= 0 && paved[k] === 1; };

  // 亚丝娜的家：离目标点最近的那栋民房
  let asuna = null, bd = 1e9;
  for (const h of houses) { if (h.kind !== 'house') continue; const d = Math.hypot(h.x - ASUNA_T.x, h.z - ASUNA_T.z); if (d < bd) { bd = d; asuna = h; } }
  if (asuna) Object.assign(asuna, { kind: 'asuna', roof: 'hip', roofTone: 1, wallTone: 4, top: asuna.base + 0.8 + 3 * 3.4 + (asuna.top - asuna.base - asuna.floors * 3.4 - 0.8), floors: 3 });

  // 6) 临湖城墙（只围城那一面）与塔楼；水门处开口
  const wall = [], towers = [];
  const nW = 360, thWG = Math.PI / 2;
  let lastTower = -1e9, run = 0;
  for (let k = 0; k < nW; k++) {
    const th0 = (k / nW) * Math.PI * 2 - Math.PI, th1 = ((k + 1) / nW) * Math.PI * 2 - Math.PI;
    const a = [IC.x + Math.cos(th0) * shoreR(th0) * 0.955, IC.z + Math.sin(th0) * shoreR(th0) * 0.955];
    const b = [IC.x + Math.cos(th1) * shoreR(th1) * 0.955, IC.z + Math.sin(th1) * shoreR(th1) * 0.955];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], p = phiOf(mid[0], mid[1]);
    if (p < PHI0 - 0.12 || p > PHI1 + 0.12) continue;
    run += Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (Math.abs(angDiff((th0 + th1) / 2, thWG)) < 0.035) continue;   // 水门（另外画）
    wall.push({ a, b });
    if (run - lastTower > 58) { towers.push({ x: a[0], z: a[1], r: 4.2, h: 14 }); lastTower = run; }
  }

  // 7) 树：公园里密、城外的山脚（西边、北边）成片、城堡平台边几棵
  const trees = [];
  const roadMask = new Uint8Array(GW * GH);   // 留下来的路（每边多 1.5 米）：树不种在路面上
  for (const rd of roads) markPolyline(roadMask, rd.pts, rd.width / 2 + 1.5, 1);
  const onRoad = (x, z) => { const c = cell(x, z); return c >= 0 && roadMask[c] === 1; };
  for (const p of PARKS) for (let k = 0; k < p.r * 1.8; k++) {
    const a = R() * Math.PI * 2, rr = Math.sqrt(R()) * (p.r - 2), x = p.x + Math.cos(a) * rr, z = p.z + Math.sin(a) * rr, s = 2.4 + R() * 2.2;
    if (!onRoad(x, z)) trees.push({ x, z, s, type: 'round' });   // 街穿过公园的地方不种
  }
  for (let k = 0; k < 14000; k++) {
    const x = -680 + R() * 1360, z = -1140 + R() * 820;
    const t = islandT(x, z); if (t > 0.97) continue;
    if (inCity(x, z)) continue;
    const h = islandH(x, z); if (h < 2 || h > 80) continue;   // 树只长到 80 米，上面是光秃秃的岩石
    const slope = Math.hypot(islandH(x + 2, z) - islandH(x - 2, z), islandH(x, z + 2) - islandH(x, z - 2)) / 4;
    if (slope > 0.75 || R() > 0.75 - h / 250) continue;   // 岩壁上不长树
    if (ridgePZ(x, z) < -20 && R() > 0.3) continue;      // 山脊北边是岩石山，树只剩三成（2026-12-19）
    const c = cell(x, z); if (c >= 0 && grid[c]) continue;
    trees.push({ x, z, s: 2.2 + R() * 2.6, type: R() < 0.6 ? 'conifer' : 'round' });
  }
  // 7b) 城里没盖房子的空地、西边那段山坡：密密的暗色树（原作岩壁脚下、城的缝里都是成片暗绿）
  for (let k = 0; k < 40000; k++) {
    const x = -680 + R() * 1360, z = -1140 + R() * 820;
    if (islandT(x, z) > 0.95) continue;
    if (!inCity(x, z) && !westSlope(x, z)) continue;
    if (pavedAt(x, z)) continue;
    const c = cell(x, z); if ((c >= 0 && grid[c] >= 2) || onRoad(x, z)) continue;   // 房子、城堡平台、公园、水门前、路面
    const h = islandH(x, z); if (h < 3 || h > 125) continue;
    const slope = Math.hypot(islandH(x + 2, z) - islandH(x - 2, z), islandH(x, z + 2) - islandH(x, z - 2)) / 4;
    if (slope > 1.05 || R() > 0.8) continue;   // 太陡的岩壁不长
    trees.push({ x, z, s: 2.6 + R() * 2.4, type: R() < 0.45 ? 'conifer' : 'round', dark: true });
  }
  for (let k = 0; k < 160; k++) {
    const a = R() * Math.PI * 2, rr = CASTLE_R + 3 + R() * 18;
    const x = CASTLE.x + Math.cos(a) * rr, z = CASTLE.z + Math.sin(a) * rr;
    const c = cell(x, z); if (c < 0 || grid[c] === 1 || grid[c] === 2 || onRoad(x, z)) continue;
    trees.push({ x, z, s: 2 + R() * 1.8, type: 'round' });
  }

  return { roads, houses, wall, towers, trees, parks: PARKS, asuna, stats, grid, gridInfo: { GRID, GX0, GZ0, GW, GH }, pavedAt };
}

// ---------- 小岛上的东西 ----------
export function buildIslets(seed = 610) {
  const R = rng(seed);
  const out = [];
  for (const isl of ISLETS) {
    const trees = [], huts = [];
    const dens = isl.kind === 'forest' ? 0.016 : isl.kind === 'sand' ? 0.0012 : 0.004;
    const nT = Math.round(isl.R * isl.R * dens);
    for (let k = 0; k < nT; k++) {
      const a = R() * Math.PI * 2, rr = Math.sqrt(R()) * isletShoreR(isl, a) * 0.9;
      const x = isl.x + Math.cos(a) * rr, z = isl.z + Math.sin(a) * rr;
      if (isletH(isl, x, z) < 1.5) continue;
      const PV = PILLARS[isl.v];
      if (isl.id === 'labyrinth' && Math.hypot(x - PV.x, z - PV.z) < pillarR(PV.ground, Math.atan2(z - PV.z, x - PV.x), PV) + 30) continue;   // 柱脚外 30 m 以内不长树
      trees.push({ x, z, s: 2.4 + R() * 2.6, type: isl.kind === 'sand' ? 'round' : R() < 0.8 ? 'conifer' : 'round' });
    }
    const toCity = Math.atan2(IC.z - isl.z, IC.x - isl.x);
    const edge = (ang, f) => { const r = isletShoreR(isl, ang) * f; return [isl.x + Math.cos(ang) * r, isl.z + Math.sin(ang) * r]; };
    if (isl.id === 'labyrinth') {   // 迷宫柱脚下朝南的整队平台
      const PV = PILLARS[isl.v], a = Math.atan2(IC.z - PV.z, IC.x - PV.x);
      const rp = pillarR(PV.ground, a, PV) + 22;   // 紧贴柱脚
      huts.push({ x: PV.x + Math.cos(a) * rp, z: PV.z + Math.sin(a) * rp, w: 34, d: 24, yaw: a + Math.PI / 2, kind: 'platform' });
    }
    if (isl.id === 'conifer') {     // 湖边小木屋 + 小码头
      const [x, z] = edge(toCity, 0.62); huts.push({ x, z, w: 11, d: 9, yaw: toCity + Math.PI / 2, kind: 'cabin' });
      const [dx, dz] = edge(toCity, 1.02); huts.push({ x: dx, z: dz, w: 3, d: 14, yaw: toCity + Math.PI / 2, kind: 'dock' });
    }
    out.push({ ...isl, trees, huts });
  }
  return out;
}

// ---------- 船：湖上的帆船、等船码头和水门港口系着的小船 ----------
export function buildBoats(seed = 616) {
  const R = rng(seed), out = [];
  let tries = 0;
  while (out.filter((b) => b.sail).length < 18 && tries++ < 4000) {
    const a = R() * Math.PI * 2, rr = 250 + R() * 1900;
    const x = FLOOR_C.x + Math.cos(a) * rr, z = FLOOR_C.z + Math.sin(a) * rr;
    if (Math.hypot(x - FLOOR_C.x, z - FLOOR_C.z) > FLOOR_EDGE - 150) continue;
    if (Math.hypot(x - PLAZA.x, z - PLAZA.z) < 160) continue;   // 广场、码头旁边不放帆船
    if ([[0, 0], [18, 0], [-18, 0], [0, 18], [0, -18]].some(([ox, oz]) => groundH(x + ox, z + oz) > -5)) continue;
    out.push({ x, z, yaw: R() * Math.PI * 2, s: 0.9 + R() * 0.7, sail: true });
  }
  for (let k = 0; k < 6; k++) {   // 等船码头两边靠着的小船（船头朝东）
    const side = k % 2 ? 1 : -1, along = 14 + Math.floor(k / 2) * 14;
    out.push({ x: PIER.x0 + along, z: PIER.z + side * (PIER.w / 2 + 4), yaw: 0, s: 0.75, sail: k === 4 });
  }
  for (let k = 0; k < 12; k++) {  // 水门两边的小港
    const side = k % 2 ? 1 : -1, along = 30 + Math.floor(k / 2) * 12;
    const x = WG.x + side * along, z = WG.z + 16 + R() * 6;
    if (groundH(x, z) > -1) continue;
    out.push({ x, z, yaw: Math.PI / 2 + (R() - 0.5) * 0.3, s: 0.75, sail: R() < 0.4 });
  }
  return out;
}
