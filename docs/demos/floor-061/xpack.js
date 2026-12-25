// 第 61 层：圣诞市集（2026-12-24 用户「雪松 雪人也要」「你挑适合的来用」）
//   东西都来自仓库共用的 docs/shared/winter-christmas-pack/（第 90 层《蒼穹迴廊》层主 Km，CC BY-SA 4.0；AI 协作 Tripo＋Blender）——只照相对路径载，不复制进本层
//   ① 大广场：六个木摊摆成两段弧、雪松高高低低一组一组、花环灯柱、火盆、雪人、双人雪橇；② 主街：水门里面跨街的松枝灯拱门、路边几棵小雪松、一个雪人、内城门前一对大雪松
//   怎么省：全部的贴图拼成两张合图、全部的形状装进两个 BatchedMesh → 不管摆几件都只多画两次（加上地上的雪和暗影一共四次）；镜头外的 three.js 自己跳过；
//     每件东西有近、中、远二到三级（远的那级是 lod_make.mjs 事先算好的省面版），用点阵慢慢淡换
//     最远那级连贴图都不用，每个点自己带颜色（lod_color.py 取好的）
//   档案在背后一件一件载（开好页以后），每件只拿要用的那一段（形状＋法线＋底图，最后面那张粗糙度不要）；近看版的雪松走近了才载；载好一件、淡进来一件
//   位置、挡路、灯、站着的人都在开页时就算好（xpackPlan），不用等档案
import * as THREE from 'three';
import { NZ_U, NZ_GLSL } from './noise.js';

const PACK = new URL('../../shared/winter-christmas-pack/props/', import.meta.url).href, { sin, cos, PI, min, max, hypot, atan2, abs } = Math, RAD = PI / 180;
// 档名、拿到第几个 byte（近看版的雪松只要形状）、几个点、哪一张合图（0 小东西、1 两款大雪松）、放合图哪一格 [x, y, 边长]（一格＝1024）、几个索引
const F = {
  bushy0: ['alpine_pine_bushy', 838028, 22376, 1, [0, 0, 1], 60000], bushy1: ['alpine_pine_bushy_lod1', 854870, 7889, 1, [0, 0, 1], 14400], wide0: ['alpine_pine_wide', 860584, 23081, 1, [1, 0, 1], 60000], wide1: ['alpine_pine_wide_lod1', 982918, 8064, 1, [1, 0, 1], 14400],
  old0: ['alpine_pine_old', 415544, 11061, 0, [0, 0, 1], 29814], old1: ['alpine_pine_old_lod1', 448818, 5856, 0, [0, 0, 1], 11400], young0: ['alpine_pine_young', 315908, 7952, 0, [1, 0, 1], 29742], young1: ['alpine_pine_young_lod1', 318510, 3990, 0, [1, 0, 1], 11397],
  red: ['stall_red', 247174, 4219, 0, [2, 0, 1], 13500], green: ['stall_green', 285810, 4976, 0, [3, 0, 1], 13500], blue: ['stall_blue', 257042, 4236, 0, [0, 1, 1], 13500], blue2: ['stall_blue_b', 303810, 4147, 0, [1, 1, 1], 13500], warm: ['stall_warm', 282626, 4173, 0, [2, 1, 1], 13500], warm2: ['stall_warm_b', 270728, 4198, 0, [3, 1, 1], 13500],
  arch: ['festive_arch', 515512, 7008, 0, [0, 2, 1], 22500], post: ['garland_pillar', 404588, 5762, 0, [1, 2, 1], 13500], sleigh: ['horse_sleigh', 317698, 4456, 0, [2, 2, 0.5], 13500], fire: ['brazier_tripod', 429106, 5160, 0, [2.5, 2, 0.5], 13500], man: ['snowman', 233342, 3225, 0, [3, 2, 0.5], 13497], holly: ['snow_bush_c', 340220, 2705, 0, [3.5, 2, 0.5], 6591],
  barrel: ['barrel_planter_b', 336520, 3481, 0, [2, 2.5, 0.5], 13500], trough: ['planter_box_a', 293920, 3258, 0, [2.5, 2.5, 0.5], 13500], bench: ['bench_armrest', 294010, 3869, 0, [3, 2.5, 0.5], 13500],
};
// 省面版（textures/xpack_lod.bin 里照这个顺序，跟 lod_make.mjs 的 LIST 一样）：名字去掉最后一个字＝从哪一件来；雪松的远看版从中看版来
const LODS = ['bushy2', 'wide2', 'old2', 'young2', 'red1', 'green1', 'blue1', 'blue21', 'warm1', 'warm21', 'arch1', 'post1', 'post2', 'sleigh1', 'fire1', 'fire2', 'man1', 'holly1', 'holly2', 'barrel1', 'trough1', 'bench1'], PINE2 = new Set(LODS.slice(0, 4));
// 雪堆：素材包的四款近看像石板，这里自己捏三种圆顺的 [半宽, 半深, 高, 乱数]
const MOUND = { bankB: [1.75, 1.0, 0.5, 1.7], bankC: [1.45, 1.15, 0.44, 4.1], bankD: [2.5, 1.7, 0.72, 7.9] };
const SHAPE = new Set(['bushy0', 'wide0', 'old0', 'young0']);   // 只拿形状的（贴图跟远看版是同一张）
// 雪松另外长的针叶片：几片、多长（整棵高＝1）、树冠斜度（越远的越少越大，只求轮廓不是一整块）
const NEEDLE = { bushy0: [4400, 0.03, 0.31], wide0: [4400, 0.031, 0.32], old0: [3600, 0.025, 0.33], young0: [2600, 0.052, 0.4], bushy1: [900, 0.05, 0.31], wide1: [900, 0.052, 0.32], old1: [800, 0.042, 0.33], young1: [480, 0.085, 0.4], bushy2: [420, 0.062, 0.31], wide2: [420, 0.064, 0.32], old2: [380, 0.052, 0.33], young2: [260, 0.1, 0.4] };
// 每一种：g＝[近, 中, 远]、at＝几米换下一级、c＝种类（0 一般、0.25 雪橇、0.4 有松枝花环的、1 蓝绿雪松、2 橄榄绿雪松、3 整个是雪）、e＝贴图里的灯多亮（负的＝颜色比较淡的那种灯）、far＝多远以外不画
const KIND = {
  bushy: { g: ['bushy0', 'bushy1', 'bushy2'], at: [20, 54], c: 1, far: 420 }, wide: { g: ['wide0', 'wide1', 'wide2'], at: [20, 54], c: 1, far: 420 }, old: { g: ['old0', 'old1', 'old2'], at: [18, 56], c: 2, far: 420 }, young: { g: ['young0', 'young1', 'young2'], at: [12, 42], c: 2, far: 230 },
  red: { g: ['red', 'red1'], at: [15], e: 1, far: 330 }, green: { g: ['green', 'green1'], at: [15], e: 1, far: 330 }, blue: { g: ['blue', 'blue1'], at: [15], e: 1, far: 330 }, blue2: { g: ['blue2', 'blue21'], at: [15], e: 1, far: 330 }, warm: { g: ['warm', 'warm1'], at: [15], e: 1, far: 330 }, warm2: { g: ['warm2', 'warm21'], at: [15], e: 1, far: 330 },
  arch: { g: ['arch', 'arch1'], at: [38], c: 0.4, e: -1, far: 360 }, post: { g: ['post', 'post1', 'post2'], at: [12, 36], c: 0.4, e: 1, far: 260 }, sleigh: { g: ['sleigh', 'sleigh1'], at: [13], c: 0.25, e: 1, far: 170 }, fire: { g: ['fire', 'fire1', 'fire2'], at: [10, 32], e: 0.4, far: 190 }, man: { g: ['man', 'man1'], at: [11], far: 200 },
  holly: { g: ['holly', 'holly1', 'holly2'], at: [9, 34], far: 120 }, barrel: { g: ['barrel', 'barrel1'], at: [9], far: 110 }, trough: { g: ['trough', 'trough1'], at: [9], far: 120 }, bench: { g: ['bench', 'bench1'], at: [10], far: 120 }, bankB: { g: ['bankB'], c: 3, far: 190 }, bankC: { g: ['bankC'], c: 3, far: 190 }, bankD: { g: ['bankD'], c: 3, far: 190 },
};
const STALLS = ['red', 'green', 'blue', 'blue2', 'warm', 'warm2'], PHONE = new Set(['bushy', 'wide', 'old', 'young', 'man', 'red', 'warm', 'bankB', 'bankC', 'bankD']);

// ================= 摆在哪（开页时就算好）=================
//   av(t, s)：主街座标：离水门 t 米往上坡、往左（西）s 米；pz(角度, 半径)：广场座标：0 度＝正东、往南为正
//   XTREE：三棵大圣诞树（xmas.js 画的，这里只留位置）：广场 [往东, 往南, 占多大]、主街 [t, s, 占多大]
export const XTREE = { plaza: [14, -17, 5.4], gate: [25.3, 9.9, 3], street: [74.5, 5.9, 3.3] };
export function xpackPlan({ WG, PHI_A, PLAZA, topY, half = false, none = false, trees = true }) {   // none＝不摆市集（省内存的画法不载，碰撞、灯、摊主也都不要）；trees＝有没有圣诞树
  const d = [cos(PHI_A), sin(PHI_A)], n = [-d[1], d[0]], av = (t, s = 0) => [WG.x - d[0] * t + n[0] * s, WG.z - d[1] * t + n[1] * s], pz = (a, r) => [PLAZA.x + cos(a * RAD) * r, PLAZA.z + sin(a * RAD) * r], pq = (x, z) => [PLAZA.x + x, PLAZA.z + z], PY = PLAZA.y + 0.02;
  const items = [], films = [], solids = [], lamps = [], folk = [], block = [], to = (a, b) => atan2(b[0] - a[0], b[1] - a[1]);
  if (none) return { items, films, solids, lamps, folk, block: trees ? [XTREE.gate, XTREE.street].map((q) => [...av(q[0], q[1]), q[2]]) : [], zones: { plaza: [PLAZA.x, PLAZA.z], street: av(120) } };
  // k＝哪一种、p＝[x, z]、yaw＝正面朝哪、s＝放大几倍、o＝{ sink 埋下去几米, zone, y0 }
  const put = (k, p, yaw, s, o = {}) => {
    if (half && !PHONE.has(k)) return null; const zone = o.zone || 'plaza', y0 = zone === 'plaza' ? PY : o.y0 ?? topY(p[0], p[1]); let tilt = null;
    if (zone !== 'plaza' && KIND[k].c === 3) { const e = 0.7; tilt = [topY(p[0] + e, p[1]) - topY(p[0] - e, p[1]), topY(p[0], p[1] + e) - topY(p[0], p[1] - e)].map((v) => max(-0.35, min(0.35, v / (2 * e)))); }   // 雪堆跟着坡歪
    const it = { k, x: p[0], y: y0 - (o.sink ?? 0.03), z: p[1], yaw, s, zone, tilt }; items.push(it); return it;
  };
  const film = (p, r, zone = 'plaza') => films.push([p[0], p[1], r, zone]);   // 地上一圈薄雪（中间厚、边上散开）
  const ring = (p, r) => solids.push([2, p[0], p[1], r]), bar = (p, yaw, h, r) => { const c = cos(yaw), s = sin(yaw); solids.push([1, p[0] - c * h, p[1] + s * h, p[0] + c * h, p[1] - s * h, r]); };   // bar：沿着东西自己的左右方向
  const lamp = (p, y, h, k, o = {}) => lamps.push([p[0], y, p[1], h, '#FFB45A', { k, ...o }]);

  // ---- 大广场 ----
  const C = [PLAZA.x, PLAZA.z], Z = { zone: 'plaza' };
  const pine = (k, a, r, h, bank = 'bankC', bk = 1.15, off = 26) => {
    const p = pz(a, r), y = (abs(a) * 7.3) % 6.283; put(k, p, y, h, { sink: 0.02 * h }); ring(p, (k === 'young' ? 0.3 : 0.23) * h); film(pz(a, r - 0.05 * h), 0.36 * h + 1.3);
    if (bank) { const b = pz(a + (off / r) * 4, r - 0.17 * h); put(bank, b, to(b, C) + 0.6 * sin(a), bk, { sink: 0.1 }); }
  };
  // 六个木摊：两段弧，正面都朝中间，角度微微不一样；每个摊子里站一个老板
  const stall = (k, a, r, h, j, b, w) => {
    const p = pz(a, r), y = to(p, C) + j, f = [sin(y), cos(y)]; if (!put(k, p, y, h, { sink: 0.02 })) return; bar(p, y, 0.27 * h, 0.33 * h); film([p[0] - f[0] * 0.4, p[1] - f[1] * 0.4], 0.95 * h);
    lamp([p[0] + f[0] * 0.68 * h, p[1] + f[1] * 0.68 * h], PY + 0.5 * h, 0, 'stall', Z); if (!half) lamp([p[0] - f[0] * 0.06 * h, p[1] - f[1] * 0.06 * h], PY + 0.66 * h, 0, 'stallin', Z);
    folk.push({ x: p[0] - f[0] * b * h, y: PY + 0.1, z: p[1] - f[1] * b * h, yaw: y, w });   // 脚下垫一块木板
  };
  const W = (type, pose, w) => ({ type, pose, w });
  stall('warm', 33, 30, 3.35, 0.05, 0.01, W(0, 'front', ['baker', 'm3', 'bcap', '', 'work'])); stall('red', 50, 30.8, 3.5, -0.07, 0.09, W(1, 'listen', ['bodice', 'f2', 'coif', '', 'dame'])); stall('blue2', 67, 29.8, 3.3, 0.08, 0.11, W(0, 'hips', ['vest', 'm2', 'knit', '', 'fish']));
  stall('green', -77, 30.4, 3.45, -0.05, -0.11, W(1, 'front', ['kirtle', 'f1', '', '', 'dame'])); stall('warm2', -96, 29.8, 3.3, 0.07, 0.2, W(0, 'cross', ['apron', 'm4', 'coif', '', 'work'])); stall('blue', -115, 30.6, 3.4, -0.06, 0.15, W(1, 'rest', ['shawl', 'fo', 'kerchief', '', 'old']));
  // 雪松：圣诞树背后三棵高的当衬底，木摊中间两三棵，高矮错开；西边一组小的
  pine('bushy', -36.5, 34, 12.2, 'bankD', 0.9); pine('wide', -51, 35, 10.4, 'bankC'); pine('old', -63.5, 34, 13.6, 'bankD', 0.95, -24);
  pine('wide', 41.5, 34, 11.4, 'bankC', 1.2); pine('bushy', 58.6, 34.2, 9.6, 'bankB', 1.0, -20); pine('old', 76.5, 33.2, 13, 'bankD', 0.95); pine('young', 84.5, 30.6, 4.9, 'bankB', 0.85);
  pine('wide', -86.5, 34.2, 9.8, 'bankC', 1.1); pine('bushy', -105.6, 34.2, 11.2, 'bankC', 1.2); pine('old', -125, 33.2, 12.6, 'bankD', 0.9); pine('young', -132, 30.4, 4.4, null);
  pine('young', 22.4, 32.4, 5.2, 'bankB', 0.8); pine('young', -22, 32.6, 4.7, 'bankB', 0.8, -20); pine('bushy', 160, 34, 11.8, 'bankD', 0.95); pine('young', 152, 31.8, 4.6, null); pine('wide', -163, 34.2, 10.2, 'bankC', 1.2, -22); pine('young', -154.5, 31.8, 4.1, 'bankB', 0.8, -20);
  // 花环灯柱：沿着木摊前面那一圈走道
  for (const [a, r] of [[24.2, 24.6], [41.6, 24.8], [58.6, 24.6], [-24.2, 24.8], [-70, 25.8], [-86.5, 25.2], [-105.6, 24.8]]) { const p = pz(a, r); if (!put('post', p, to(p, C), 1.06, { sink: 0.02 })) continue; ring(p, 0.62); lamp(p, PY + 3.22, 2.1, 'xpost', Z); }
  // 火盆、雪人、雪橇、长椅、花
  for (const [x, z] of [[13.6, 14.9], [-2.4, -21.8]]) { const p = pq(x, z); if (!put('fire', p, 0.4 + x, 0.98, { sink: 0.02 })) continue; ring(p, 0.72); lamp(p, PY + 1.62, 2.6, 'xfire', Z); }
  { const p = pq(18.6, -9.8); put('man', p, to(p, pq(-14, 1)), 1.16, { sink: 0.03 }); ring(p, 0.5); film(p, 1.7); }
  { const p = pq(20.6, 12.1); put('man', p, to(p, pq(-12, -4)) + 0.25, 0.86, { sink: 0.02 }); ring(p, 0.4); film(p, 1.35); }
  { const p = pq(6.2, -21.4), y = -1.15; if (put('sleigh', p, y, 1.14, { sink: 0.01 })) { const c = cos(y), s = sin(y); solids.push([1, p[0] - s * 0.75, p[1] - c * 0.75, p[0] + s * 0.75, p[1] + c * 0.75, 0.74]); lamp([p[0] + s * 1.4, p[1] + c * 1.4], PY + 1.2, 0, 'stallin', Z); film(p, 2.1); } }
  for (const [a, r, j] of [[41.5, 29.3, 0], [-105.6, 29.4, 0.05]]) { const p = pz(a, r), y = to(p, C) + j; if (put('bench', p, y, 1.02, { sink: 0.01 })) bar(p, y, 0.62, 0.44); }
  for (const [a, r, s] of [[37.4, 28.7, 1.05], [62.9, 28.3, 0.98], [-81.6, 29, 1.0], [-91.6, 28.3, 0.95], [-110.4, 29, 1.06], [71.8, 28.7, 0.9]]) { const p = pz(a, r); if (put('holly', p, a, s, { sink: 0.03 })) ring(p, 0.62 * s); }
  for (const [a, r, j] of [[45.7, 28.6, 0.2], [28.4, 28.1, -0.2], [-72.4, 28.4, 0.1], [-101, 28, 0]]) { const p = pz(a, r), y = to(p, C) + j; if (put('barrel', p, y, 1.04, { sink: 0.01 })) ring(p, 0.52); }
  for (const [a, r, j] of [[54.8, 28.7, 0], [-120, 28.9, 0]]) { const p = pz(a, r), y = to(p, C) + j; if (put('trough', p, y, 1.05, { sink: 0.01 })) bar(p, y, 0.44, 0.44); }
  for (const [a, r, k, s, j] of [[36.4, 32, 'bankB', 0.95, 0.4], [53.6, 32.6, 'bankC', 1.05, 1.2], [63.4, 32, 'bankB', 0.9, -0.3], [-80.4, 32.4, 'bankC', 1, 0.2], [-92.2, 32, 'bankB', 0.95, 0.7], [-111, 32.7, 'bankC', 1, 0.1]]) { const p = pz(a, r); put(k, p, to(p, C) + j, s, { sink: 0.1 }); }

  // ---- 主街 ----
  const S = (o) => ({ zone: 'street', ...o }), down = to(av(10), av(0));
  { const p = av(13), k = 1.22; if (put('arch', p, down, k, S({ sink: 0.05, y0: min(...[12, 14].flatMap((t) => [-6, 6].map((s) => topY(...av(t, s))))) }))) {   // 跨街松枝灯拱门：柱脚踩在两边的卵石上，中间八米多宽走得过去
    for (const s of [-1, 1]) { const a = av(13, s * 5.55), b = av(13, s * 6.45); solids.push([1, a[0], a[1], b[0], b[1], 1.42]); block.push([...av(13, s * 6), 1.95]); const l = av(13, s * 2.36 * k); lamp(l, topY(...l) + 4.21 * k, 1.5, 'xarch'); } const l = av(13); lamp(l, topY(...l) + 4.81 * k, 1.5, 'xarch'); } }
  const tree = (k, t, s, h, bank) => { const p = av(t, s); put(k, p, t * 1.7, h, S({ sink: 0.03 * h })); ring(p, (k === 'young' ? 0.27 : 0.2) * h); film(p, 0.3 * h + 0.5, 'street'); if (bank) { const b = av(t + bank[1], s + bank[2]); put(bank[0], b, down + bank[3], bank[4], S({ sink: 0.13 })); } };
  { const p = av(28.6, 7.0); put('man', p, to(p, av(8, 1)), 1.1, S({ sink: 0.03 })); ring(p, 0.48); }   // 雪人：在水门口那棵圣诞树右边，朝着走进来的人
  tree('young', 64.3, 9.6, 4.1, ['bankB', -0.8, -0.7, 0.4, 0.7]); tree('young', 147.6, 9.6, 4.0, null); tree('young', 153.4, 10.2, 3.3, null); tree('young', 136.0, -9.8, 3.7, null);
  tree('young', 292.6, 12.4, 5.4, null); tree('wide', 292.6, -12.2, 8.4, ['bankC', -1.7, 1.4, -0.2, 1.0]); tree('young', 288.8, -14.6, 3.8, null);   // 内城门前：左边原来就有一棵开花的树，只补一棵小的在后面
  for (const [t, s, k] of [[62.9, 8.7, 0.9], [146.2, 8.8, 0.88], [291.0, 9.6, 0.95], [291.2, -9.8, 0.95]]) { const p = av(t, s); if (put('holly', p, t, k, S({ sink: 0.06 }))) ring(p, 0.58 * k); }

  // 圣诞树占的地方：主街上的人绕着走
  for (const q of [XTREE.gate, XTREE.street]) block.push([...av(q[0], q[1]), q[2]]);
  return { items, films, solids, lamps, folk, block, zones: { plaza: [PLAZA.x, PLAZA.z], street: av(120) } };
}
// 行人绕开挡路的东西：路上每一处记 { s：沿着路几米, c：偏路中线几米, R：多大 }；往近的那一边让，前后两三米慢慢让、慢慢回来
export function roadBlocks(rd, block) {
  const L = []; for (const [x, z, r] of block) {
    let best = null; for (let k = 0; k < rd.n - 1; k++) { const a = rd.P[k], b = rd.P[k + 1], ex = b[0] - a[0], ez = b[1] - a[1], q = ex * ex + ez * ez || 1, t = max(0, min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / q)), dx = x - a[0] - ex * t, dz = z - a[1] - ez * t, D = hypot(dx, dz); if (!best || D < best.D) best = { D, s: rd.cum[k] + Math.sqrt(q) * t, c: (dx * -ez + dz * ex) / Math.sqrt(q) }; }
    if (best && best.D < r + 0.5 + rd.half) L.push({ s: best.s, c: best.c, R: r + 0.5 });
  } return L.length ? L : null;
}
export function dodge(rd, s, po) {   // 让得越多、越早开始让（不然看起来像横着滑）
  const W = rd.half - 0.35; for (const o of rd.ob) {
    const e = abs(s - o.s), lo = o.c - o.R, hi = o.c + o.R; if (po <= lo || po >= hi || e > o.R + 12) continue; const left = lo > -W && (po - lo < hi - po || hi > W), d = (left ? lo : hi) - po, t = (e - o.R * 0.75) / (o.R * 0.25 + 2.2 + 1.7 * abs(d)); if (t >= 1) continue; po += d * (t <= 0 ? 1 : 1 - t * t * (3 - 2 * t));
  } return max(-W, min(W, po));
}

// ================= 着色器 =================
const VS_H = 'uniform highp sampler2D uXI; varying vec4 vXI; varying vec3 vXw, vXo, vXc; varying float vXs;';
const VS_M = '{ int xi = int(getIndirectIndex(gl_DrawID)); vXI = texelFetch(uXI, ivec2(xi, 0), 0); vXo = position; vXs = length(batchingMatrix[1].xyz); vXw = (modelMatrix * batchingMatrix * vec4(transformed, 1.0)).xyz; vXc = vec3(0.0); if (uv.x < -4.0) { float q = uv.y, b = floor(q / 65536.0), g = floor((q - b * 65536.0) / 256.0); vec3 k = vec3(q - b * 65536.0 - g * 256.0, g, b) / 255.0; vXc = mix(k / 12.92, pow((k + 0.055) / 1.055, vec3(2.4)), step(0.04045, k)); vMapUv = vNormalMapUv = vec2(-10.0, 0.0); } }';
const FS_H = 'varying vec4 vXI; varying vec3 vXw, vXo, vXc; varying float vXs; float xSn = 0.0, xHot = 0.0, xRg = 0.85, xAo = 1.0; vec3 xB = vec3(0.0);';
// vXI＝[露出来几成, 点阵用正的还是反的（相邻两级一正一反）, 种类, 灯多亮]；uv 的 x：＞5＝针叶片、＜-4＝最远那级（不用贴图，每个点自己带颜色 vXc）
const FS_C = `
{
  float ig = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (vXI.x < 0.996 && (vXI.y < 0.5 ? ig > vXI.x : ig < 1.0 - vXI.x)) discard;   // 近看版、远看版用互补的点阵：换级时加起来刚好一整棵
  bool fp = vMapUv.x < -4.0; if (fp) diffuseColor.rgb = clamp(vXc, 0.0, 1.0); vec3 c = max(diffuseColor.rgb, vec3(0.0)); float kd = vXI.z, px = max(length(dFdx(vXw)), length(dFdy(vXw))) * uPxK, nr = 1.0 - smoothstep(0.008, 0.04, px), n0 = nzN(vXw.xz * 0.9 + vXw.y * 0.7), n1 = nzN(vXw.xz * 6.3 + vXw.y * vec2(5.1, 6.7)), n2 = nr > 0.0 ? nzN(vXw.xz * 41.0 + vXw.y * vec2(37.0, 29.0)) : 0.5; bool pine = kd > 0.5 && kd < 2.5;
  float nd = 0.5, nf = 0.5, rr = 1.0, sb = 0.0; bool card = vMapUv.x > 5.0;
  if (card) {   // 针叶片：中间一根细枝、两边一根根针往前斜；远一点看不清一根根时，改成毛毛的一片
    float cu = vMapUv.x - 10.0, ck = floor(cu * 0.5), x = abs(cu - ck * 2.0 - 0.5), v = vMapUv.y, t = (v - x * 0.62) * 17.0, fw = fwidth(vMapUv.y) * 17.0, far = smoothstep(0.3, 0.85, fw), h = fract(sin(floor(t) * 12.9898 + ck * 4.1) * 43758.5453), env = 0.47 * smoothstep(-0.04, 0.12, v) * sqrt(max(0.0, 1.0 - v * v * 0.94)) * (0.72 + 0.28 * h);
    if (x > 0.03 + 0.4 * fw / 17.0 && (x > env || (ig > far ? abs(fract(t) - 0.5) > 0.34 - 0.24 * x / max(env, 0.05) : nzN(vMapUv * vec2(9.0, 7.0) + ck * 3.7) < 0.46))) discard;
    rr = length(vXo.xz) / ((kd < 1.5 ? 0.31 : 0.36) * (1.03 - vXo.y) + 0.02); c = mix(vec3(0.045, 0.082, 0.034), vec3(0.115, 0.165, 0.066), v * v) * (0.8 + 0.4 * fract(ck * 0.37)); if (x < 0.035 && v < 0.8) c = vec3(0.09, 0.06, 0.035); xSn = ck > 4.5 ? smoothstep(0.42, 0.62, nzN(vXw.xz * 23.0 + vXw.y * 17.0)) * 0.9 : 0.0;
  } else if (fp && pine) { rr = length(vXo.xz) / ((kd < 1.5 ? 0.31 : 0.36) * (1.03 - vXo.y) + 0.02); nd = nf = n1; }
  else if (pine) {   // 针叶：一根根往外长的细纹（粗、细两层）
    float R = (kd < 1.5 ? 0.31 : 0.36) * (1.03 - vXo.y) + 0.02, m0 = length(vXo.xz), a = atan(vXo.z, vXo.x), m = m0 * vXs; rr = m0 / R; nd = nzN(vec2(a * m * 26.0, m * 5.0 + vXw.y * 9.0)); nf = nzN(vec2(a * m * 71.0 + 3.0, m * 13.0 + vXw.y * 21.0)); sb = (nd * 0.6 + nf * 0.4 - 0.5) * 0.3 * nr;
    float ndv = abs(dot(normalize(vNormal), normalize(vViewPosition))), fr = (1.0 - smoothstep(0.02, 0.5, ndv)) * (1.0 - smoothstep(0.006, 0.022, px)); if (nd * 0.45 + nf * 0.55 < fr * 0.6) discard;   // 近看：枝叶的边缘挖成一根根针，不是一整块
  }
  if (kd > 2.5) xSn = 1.0;
  else if (!card) xSn = max(smoothstep(0.26 + sb, 0.48 + sb, c.g) * smoothstep(-0.03, 0.05, c.b - c.r), smoothstep(0.54 + sb, 0.7 + sb, c.g) * smoothstep(-0.34, -0.2, c.b - c.r));
  float lm = dot(c, vec3(0.3, 0.55, 0.15));
  // 雪：不要死白——带一点蓝灰、有起伏的深浅，凹下去的地方暗；近看有细细的颗粒
  vec3 sw = vec3(0.60, 0.645, 0.71) * (kd > 2.5 ? 1.0 : mix(0.72, 1.06, smoothstep(0.35, 0.85, lm))) * (0.9 + 0.12 * n0 + 0.1 * (n1 - 0.5)) * (1.0 + 0.2 * (n2 - 0.5) * nr);
  if (card) xAo = mix(0.5, 1.0, smoothstep(0.3, 0.9, rr)); else if (pine) {   // 雪松：贴图是一整片涂上去的绿，补上一丛丛的明暗、里面暗外面亮，颜色从蓝绿 / 橄榄拉回真的冷杉绿
    bool wood = c.r > c.g * 1.02; vec3 g = kd < 1.5 ? c * vec3(2.5, 1.5, 0.95) : c * vec3(1.35, 1.55, 1.15); g = mix(g, vec3(0.115, 0.17, 0.068), 0.5);
    float k = mix(0.9, (0.38 + 0.8 * nd) * (0.68 + 0.7 * nf), 0.9 * (1.0 - smoothstep(0.01, 0.06, px))); c = wood ? c * (0.9 + 0.7 * nd) : g * k; xAo = mix(0.5, 1.0, smoothstep(0.35, 0.9, rr)); xB = vec3(nd - 0.5, 0.0, nf - 0.5) * 0.7 * nr * (1.0 - xSn); sw *= mix(0.86, 1.08, nd * 0.6 + nf * 0.4);
  } else {
    c = mix(c, sqrt(c) * 0.62, 0.35);   // 木头、石头、布棚：贴图的暗部太黑，提一点（亮的不动）
    float br = smoothstep(1.15, 1.45, c.r / max(c.g, 0.001)) * (1.0 - smoothstep(0.3, 0.5, c.r)) * nr; c *= 1.0 + 0.26 * (n2 - 0.5) * nr;
    if (kd > 0.3 && vXI.w < 0.0 && vXo.y > 2.4 && br > 0.01 && diffuseColor.r < diffuseColor.g * 2.7) { vec2 q = vec2(vXo.x, vXo.y - 1.4); float R = length(q), a = atan(q.y, q.x) * 6.0, g1 = nzN(vec2(a * 1.6, R * 46.0 + vXo.z * 31.0)), g2 = nzN(vec2(a * 0.6 + 7.0, R * 13.0 + vXo.z * 9.0)); c *= 1.0 + br * ((g1 - 0.5) * 0.7 + (g2 - 0.5) * 0.6); xB += vec3(0.0, g1 - 0.5, g2 - 0.5) * 0.4 * br; }   // 拱门的弯木头：木纹顺着弯走
    if (vXs > 2.5) br *= (1.0 - smoothstep(0.17, 0.27, diffuseColor.r)) * (1.0 - step(0.5, vXo.y) * smoothstep(0.08, 0.13, diffuseColor.r));   // 红布棚、面包不是木头
    if (vXs > 2.5 && br > 0.01) {   // 木摊的木头：补木纹（横的板子横着走、两边的柱子直着走）
      vec3 q = vXo * vXs; float gv = step(0.355, abs(vXo.x)), g1 = nzN(mix(vec2(q.x * 3.1 + q.z * 2.0, q.y * 58.0 + q.z * 41.0), vec2(q.y * 3.3, (q.x + q.z) * 62.0), gv)), g2 = nzN(mix(vec2(q.x * 0.9 + 5.0, q.y * 17.0 + q.z * 13.0), vec2(q.y + 3.0, (q.x + q.z) * 19.0), gv)); c *= 1.0 + br * ((g1 - 0.5) * 0.75 + (g2 - 0.5) * 0.6); xB += (gv > 0.5 ? vec3(g1 - 0.5, 0.0, g2 - 0.5) : vec3(0.0, g1 - 0.5, g2 - 0.5)) * 0.5 * br;
    }
    if (kd > 0.3 && kd < 0.5 && diffuseColor.g > diffuseColor.r * 1.03 && diffuseColor.g > diffuseColor.b * 1.05 && diffuseColor.g < 0.3) {   // 松枝花环：一样挖成针叶边、补细纹
      nd = nzN(vXw.xy * vec2(38.0, 60.0) + vXw.z * 47.0); nf = nzN(vXw.zy * vec2(90.0, 70.0) + vXw.x * 83.0); float nr2 = 1.0 - smoothstep(0.006, 0.022, px), ndv = abs(dot(normalize(vNormal), normalize(vViewPosition))); if (nd * 0.45 + nf * 0.55 < (1.0 - smoothstep(0.05, 0.62, ndv)) * nr2 * 0.6) discard;
      c = mix(c, vec3(0.085, 0.125, 0.05), 0.5) * mix(0.9, (0.42 + 0.8 * nd) * (0.68 + 0.7 * nf), nr2); xB = vec3(nd - 0.5, nf - 0.5, 0.0) * 0.8 * nr2;
    }
  }
  if (abs(vXI.w) > 0.01) { vec3 q = diffuseColor.rgb; xHot = (vXI.w > 0.0 ? smoothstep(0.5, 0.8, q.r) * smoothstep(0.12, 0.3, q.g) * smoothstep(0.26, 0.46, q.r - q.b) : smoothstep(0.3, 0.55, q.r) * smoothstep(0.2, 0.36, q.g) * smoothstep(0.14, 0.3, q.r - q.b) * step(3.6, vXo.y) * (1.0 - step(5.2, vXo.y))) * abs(vXI.w); if (kd > 0.1 && kd < 0.4) xHot *= step(0.88, vXo.y) * step(0.4, abs(vXo.x)); }   // 雪橇只有两盏灯会亮，金边不会
  if (xSn > 0.05 && nr > 0.01 && !card) { float e = 0.05, b0 = nzN(vXw.xz * 5.0 + vXw.y * 3.0), bx = nzN(vec2(vXw.x + e, vXw.z) * 5.0 + vXw.y * 3.0), bz = nzN(vec2(vXw.x, vXw.z + e) * 5.0 + vXw.y * 3.0); xB += vec3(b0 - bx, 0.0, b0 - bz) * 1.5 * xSn * nr + vec3(n2 - 0.5, 0.0, n1 - 0.5) * 0.16 * xSn * nr; }   // 雪面：看得出软软的起伏
  xSn *= 1.0 - min(1.0, xHot); c = mix(c, sw, xSn); xRg = mix(0.84, 0.62, xSn); diffuseColor.rgb = c;
}`;
const FS_N = `vec3 xN0 = normal;
#include <normal_fragment_maps>
if (vMapUv.x > 5.0 || vMapUv.x < -4.0) normal = xN0; else if (vXI.z > 2.5) { float a0 = nzN(vXw.xz * 2.3), a1 = nzN(vXw.xz * 2.3 + vec2(0.25, 0.0)), a2 = nzN(vXw.xz * 2.3 + vec2(0.0, 0.25)); normal = normalize(xN0 + mat3(viewMatrix) * vec3(a0 - a1, 0.0, a0 - a2) * 0.55); }
normal = normalize(normal + mat3(viewMatrix) * xB);`;
const FS_L = `#include <lights_physical_fragment>
if (xHot > 0.001) totalEmissiveRadiance += vec3(1.0, 0.47, 0.13) * xHot * mix(0.3, 1.0, clamp(uNGOn, 0.0, 1.0)) * (0.8 + 4.6 * diffuseColor.g * diffuseColor.g);`;
// 地上的薄雪（半透明）：vE＝离最近那一圈的中心几成（1＝圈的边），边上靠杂讯散开
const GV_H = 'attribute float aE; varying float vE; varying vec3 vXw;';
const GF_H = 'varying float vE; varying vec3 vXw; uniform float uXIn;';
const GF_C = `
{
  float px = max(length(dFdx(vXw)), length(dFdy(vXw))) * uPxK, nr = 1.0 - smoothstep(0.008, 0.04, px), n0 = nzN(vXw.xz * 0.9), n1 = nzN(vXw.xz * 4.3), n2 = nzN(vXw.xz * 19.0), n3 = nr > 0.0 ? nzN(vXw.xz * 73.0) : 0.5, e = vE + (n0 - 0.5) * 0.5 + (n1 - 0.5) * 0.34 + (n2 - 0.5) * 0.14 + (n3 - 0.5) * 0.1 * nr, w = 0.07 + 0.1 * (1.0 - nr);
  float a = 1.0 - smoothstep(0.7 - w, 0.7 + w, e); a = max(a * (0.9 + 0.1 * n1), 0.42 * (1.0 - smoothstep(0.7, 1.0, e)) * smoothstep(0.42, 0.62, n2)) * (1.0 - smoothstep(0.96, 1.02, vE)) * uXIn * (1.0 - smoothstep(150.0, 200.0, length(vViewPosition))); if (a < 0.004) discard;
  diffuseColor = vec4(vec3(0.60, 0.645, 0.71) * (0.88 + 0.14 * n0 + 0.1 * (n1 - 0.5)) * (1.0 + 0.22 * (n3 - 0.5) * nr), a);
}`;
// 每件东西脚下的暗影：aB＝半宽、半深、几成
const AO_VS = 'attribute vec3 aB; varying vec2 vQ; flat varying vec3 vB; varying float vD; void main() { vQ = uv; vB = aB; vec4 p = modelViewMatrix * vec4(position, 1.0); vD = length(p.xyz); gl_Position = projectionMatrix * p; }';
const AO_FS = 'uniform float uXIn; varying vec2 vQ; flat varying vec3 vB; varying float vD; void main() { vec2 q = max(abs(vQ) - vB.xy, 0.0); float a = 0.62 * vB.z * exp(-dot(q, q) * 7.0) * uXIn * (1.0 - smoothstep(150.0, 200.0, vD)); if (a < 0.004) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, a); }';
const FOOT = { man: [0.24, 0.24], post: [0.5, 0.5], fire: [0.42, 0.42], sleigh: [0.5, 1.05], holly: [0.4, 0.4], barrel: [0.34, 0.26], trough: [0.66, 0.34], bench: [0.86, 0.3], bushy: [0.07, 0.07], wide: [0.07, 0.07], old: [0.07, 0.07], young: [0.08, 0.08], arch: [1.2, 1.15] };   // 脚下多大（1 倍时，半宽、半深）

// ================= 载进来、画 =================
const fileOf = (g) => (F[g] || MOUND[g] ? g : g.slice(0, -1) + (PINE2.has(g) ? '1' : ''));   // 省面版从哪个档来
export async function buildXpack({ renderer, plan, topY, night, half = false, small = half }) {
  const Q = small ? 512 : 1024, SIZE = [[4, 3], [2, 1]], NQ = [0.5, 1], group = new THREE.Group(); group.name = 'xpack';
  // 远看用的省面版：只有「留下哪些三角面」（最远那级再加颜色），顶点照原档（keep10/xpack/lod_make.mjs、lod_color.py 算的）
  const lod = {}; { const q = new Uint16Array(await (await fetch(new URL('./textures/xpack_lod.bin', import.meta.url))).arrayBuffer()); let at = 0; for (const k of LODS) { const n = q[at] * 3, m = q[at + 1], c = q[at + 2]; at += 3; const L = (lod[k] = { ord: q.subarray(at, at + m), ix: Uint32Array.from(q.subarray(at + m, at + m + n)), uv: null }); at += m + n; if (c) { L.uv = new Float32Array(m * 2); for (let i = 0; i < m; i++) { L.uv[i * 2] = -10; L.uv[i * 2 + 1] = q[at + i * 2] + q[at + i * 2 + 1] * 65536; } at += m * 2; } } }   // 自己带颜色的：uv 的 x＝-10 当记号、y＝红＋绿×256＋蓝×65536
  // 每一件东西在批次里占几格：近、中、远各一格
  const per = [[], []], use = new Set();
  for (const it of plan.items) { const K = (it.K = KIND[it.k]), cut = half && K.g.length === 3 && F[K.g[0]] && SHAPE.has(K.g[0]) ? 1 : 0; it.at = (K.at || []).slice(cut); it.sl = K.g.slice(cut).map((g, i) => { const at = MOUND[g] ? 0 : F[fileOf(g)][3], s = { it, g, at, par: i & 1, on: false, id: -1, v: -1, k: 0 }; per[at].push(s); use.add(g); return s; }); it.lv = it.sl.length - 1; it.born = 0; }
  // 合图：先开成「可以画上去的贴图」让显卡自己清空（用一般贴图的话，第一次填一小格时浏览器要先补传整张的零，会卡 70 毫秒），图到了再一格一格填
  const sheet = (w, h, srgb) => new THREE.WebGLRenderTarget(w, h, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8, depthBuffer: false, stencilBuffer: false });
  const atlas = (T, sl, b) => { const uv = new Float32Array(T.length), [w, h] = SIZE[b], e = 1.5 / Q; for (let i = 0; i < T.length; i += 2) { uv[i] = (sl[0] + min(sl[2] - e, max(e, T[i] * sl[2]))) / w; uv[i + 1] = (sl[1] + min(sl[2] - e, max(e, T[i + 1] * sl[2]))) / h; } return uv; };
  const join = (A, C) => { const r = new Float32Array(A.length + C.length); r.set(A); r.set(C, A.length); return r; };
  const geoOf = (P, N, uv, ix, more = null) => { if (more) { const q = new Uint32Array(ix.length + more.ix.length); q.set(ix); q.set(more.ix, ix.length); P = join(P, more.p); N = join(N, more.nr); uv = join(uv, more.uv); ix = q; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(ix instanceof Uint32Array ? ix : new Uint32Array(ix), 1)); return g; };
  // 针叶片：在枝叶的外侧和下面（积雪以外的地方）随机撒，朝外、微微下垂；uv 的 x 加 10 当记号（着色器看到就画成一根小枝）
  const needles = (P, I, [n, len, slope]) => {
    let seed = 7919, sum = 0; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, tri = [], acc = [], p = new Float32Array(n * 12), nr = new Float32Array(n * 12), uv = new Float32Array(n * 8), ix = new Uint32Array(n * 6), o0 = P.length / 3;
    for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = hypot(x, y, z); if (l < 1e-10) continue;
      const cx = (P[a] + P[b] + P[c]) / 3, cy = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, cz = (P[a + 2] + P[b + 2] + P[c + 2]) / 3; if (cy < 0.09 || y / l > 0.4 || hypot(cx, cz) < 0.4 * (slope * (1.03 - cy) + 0.02)) continue; sum += l; tri.push([a, b, c, x / l, y / l, z / l]); acc.push(sum); }
    for (let k = 0; k < n && tri.length; k++) {
      const u = rnd() * sum; let lo = 0, hi = acc.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (acc[m] < u) lo = m + 1; else hi = m; } const [a, b, c, nx, ny, nz] = tri[lo]; let r1 = rnd(), r2 = rnd(); if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; }
      const q = [0, 1, 2].map((i) => P[a + i] + (P[b + i] - P[a + i]) * r1 + (P[c + i] - P[a + i]) * r2), R = hypot(q[0], q[2]) || 1, rx = q[0] / R, rz = q[2] / R, dx = rx * 0.85 + nx * 0.35 + (rnd() - 0.5) * 0.7, dy = ny * 0.25 - 0.32 + (rnd() - 0.5) * 0.4, dz = rz * 0.85 + nz * 0.35 + (rnd() - 0.5) * 0.7, dl = hypot(dx, dy, dz) || 1, d = [dx / dl, dy / dl, dz / dl];
      const e = [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], sx = d[1] * e[2] - d[2] * e[1], sy = d[2] * e[0] - d[0] * e[2], sz = d[0] * e[1] - d[1] * e[0], sl = hypot(sx, sy, sz) || 1, L = len * (0.75 + 0.6 * rnd()), w = (len * (0.24 + 0.1 * rnd())) / sl, mx = nx * 0.45 + rx * 0.5, my = ny * 0.3 + 0.4, mz = nz * 0.45 + rz * 0.5, ml = hypot(mx, my, mz) || 1, kk = 10 + 2 * Math.floor(rnd() * 8);
      for (let i = 0; i < 4; i++) { const sd = i & 1 ? 1 : -1, v = i >> 1, at = k * 12 + i * 3, h = (v - 0.16) * L; p[at] = q[0] + d[0] * h + sx * w * sd; p[at + 1] = q[1] + d[1] * h + sy * w * sd; p[at + 2] = q[2] + d[2] * h + sz * w * sd; nr[at] = mx / ml; nr[at + 1] = my / ml; nr[at + 2] = mz / ml; uv[k * 8 + i * 2] = kk + (i & 1); uv[k * 8 + i * 2 + 1] = v; }
      ix.set([0, 1, 2, 2, 1, 3].map((i) => o0 + k * 4 + i), k * 6);
    } return { p, nr, uv, ix };
  };
  // 雪堆：一圈一圈的圆顶，边上贴平、外形不规则
  const MR = 7, MN = 26, mound = ([hx, hz, H, sd], b) => {
    const P = [0, H, 0], I = [], wob = (a) => 1 + 0.13 * sin(2 * a + sd) + 0.08 * sin(3 * a + sd * 2.3) + 0.045 * sin(7 * a + sd * 5.1);
    for (let i = 1; i <= MR; i++) { const r = i / MR; for (let j = 0; j < MN; j++) { const a = (j / MN) * 2 * PI, x = cos(a) * r * hx * wob(a), z = sin(a) * r * hz * wob(a), l = 1 + 0.2 * sin(x * 2.1 + sd) * cos(z * 2.6 + sd * 1.7) + 0.07 * sin(x * 5.3 + z * 4.1 + sd); P.push(x, H * (1 - r * r) ** 1.35 * l - 0.03 * r, z); } }
    for (let j = 0; j < MN; j++) { const k = (j + 1) % MN; I.push(0, 1 + k, 1 + j); for (let i = 0; i < MR - 1; i++) { const a = 1 + i * MN; I.push(a + j, a + k, a + MN + j, a + k, a + MN + k, a + MN + j); } }
    const n = P.length / 3, g = geoOf(new Float32Array(P), new Float32Array(P.length), atlas(new Float32Array(n * 2).fill(0.5), [3.5, 2.5, 0.5], b), I); g.computeVertexNormals(); return g;
  };
  const B = [0, 1].map((b) => {
    const nI = max(1, per[b].length), xi = new THREE.DataTexture(new Float32Array(nI * 4), nI, 1, THREE.RGBAFormat, THREE.FloatType); xi.minFilter = xi.magFilter = THREE.NearestFilter; xi.needsUpdate = true;
    let nv = 3 * (1 + MR * MN), ni = 3 * (MN * 3 + (MR - 1) * MN * 6); for (const g of use) if (!MOUND[g] && F[fileOf(g)][3] === b) { const q = NEEDLE[g] ? NEEDLE[g][0] : 0, L = lod[g]; nv += (L ? L.ord.length : F[g][2]) + q * 4; ni += (L ? L.ix.length : F[g][5]) + q * 6; }
    const mapT = sheet(SIZE[b][0] * Q, SIZE[b][1] * Q, true), norT = sheet(SIZE[b][0] * Q * NQ[b], SIZE[b][1] * Q * NQ[b], false), map = mapT.texture, nor = norT.texture, mat = new THREE.MeshStandardMaterial({ map, normalMap: nor, roughness: 0.85, metalness: 0 }); mat.normalScale.set(1, -1); mat.name = 'xpack';
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, NZ_U, { uXI: { value: xi } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VS_H).replace('#include <project_vertex>', '#include <project_vertex>\n' + VS_M);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NZ_GLSL + FS_H).replace('#include <map_fragment>', '#include <map_fragment>\n' + FS_C).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = xRg;').replace('#include <normal_fragment_maps>', FS_N)
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= xAo; reflectedLight.indirectSpecular *= xAo; reflectedLight.directDiffuse *= mix(1.0, xAo, 0.6);');
      night(sh, 'vXw', 'xAo', 'diffuseColor.rgb', 0.3); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', FS_L);
      mat.userData.ok = sh.fragmentShader.includes('= xRg;') && sh.fragmentShader.includes('clamp(uNGOn') && sh.vertexShader.includes('vXs = length');   // 检查用
    };
    mat.customProgramCacheKey = () => 'xpack-11';
    const m = new THREE.BatchedMesh(nI, nv, ni, mat); m.name = 'xpack-' + b; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.layers.set(1); m.visible = false; m.raycast = () => {}; group.add(m);   // 第 1 层：湖面倒影那一趟不画
    return { m, map, nor, rts: [mapT, norT], xi, gid: Object.fromEntries(Object.entries(MOUND).map(([k, q]) => [k, m.addGeometry(mound(q, b))])) };
  });
  // ---- 把一件东西放进批次（形状到了才放）----
  const M4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), ps = new THREE.Vector3(), sc = new THREE.Vector3();
  const place = (s) => {
    if (s.id >= 0) return; const b = B[s.at], it = s.it; s.id = b.m.addInstance(b.gid[s.g]); qt.setFromAxisAngle(UP, it.yaw); if (it.tilt) { v3.set(-it.tilt[0], 1, -it.tilt[1]).normalize(); q2.setFromUnitVectors(UP, v3); qt.premultiply(q2); }
    M4.compose(ps.set(it.x, it.y, it.z), qt, sc.setScalar(it.s)); b.m.setMatrixAt(s.id, M4); b.m.setVisibleAt(s.id, false); b.xi.image.data.set([0, s.par, it.K.c || 0, it.K.e || 0], s.id * 4); b.xi.needsUpdate = true;
  };
  // ---- 下载一个档：只拿前面要用的那一段（伺服器不支援就整个拿）----
  const kb = { n: 0 }, log = [], slow = []; let doing = ''; const run = (nm, f) => { doing = nm; const t = performance.now(), r = f(), d = performance.now() - t; if (d > 8) slow.push(nm + ' ' + d.toFixed(0)); return r; };
  async function grab(g) {
    const [name, want, , at, sl] = F[g], url = PACK + 'f090_' + name + '.glb'; let u8 = null;
    for (const part of [true, false]) { const r = await fetch(url, part ? { headers: { Range: 'bytes=0-' + (want - 1) } } : {}); if (!r.ok) continue; u8 = new Uint8Array(await r.arrayBuffer()); if (u8.length >= want) break; u8 = null; } if (!u8) throw new Error('载不到 ' + name); kb.n += u8.length;
    const n = new DataView(u8.buffer).getUint32(12, true), J = JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + n))), O = 28 + n, p = J.meshes[0].primitives[0], T3 = { SCALAR: 1, VEC2: 2, VEC3: 3 }, CT = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array };
    const rd = (i) => { const A = J.accessors[i], o = O + (J.bufferViews[A.bufferView].byteOffset || 0) + (A.byteOffset || 0), C = CT[A.componentType]; return new C(u8.slice(o, o + A.count * T3[A.type] * C.BYTES_PER_ELEMENT).buffer); };
    const pic = (t, size) => { const T = J.textures[t.index], im = J.images[T.extensions && T.extensions.EXT_texture_webp ? T.extensions.EXT_texture_webp.source : T.source], v = J.bufferViews[im.bufferView]; return createImageBitmap(new Blob([u8.subarray(O + v.byteOffset, O + v.byteOffset + v.byteLength)], { type: im.mimeType }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: size, resizeHeight: size, resizeQuality: 'high' }); };
    const mt = J.materials[0], base = mt.pbrMetallicRoughness.baseColorTexture, px = sl[2] * Q; return { at, sl, P: rd(p.attributes.POSITION), N: rd(p.attributes.NORMAL), T: rd(p.attributes.TEXCOORD_0), I: rd(p.indices), im: SHAPE.has(g) ? [] : await Promise.all([pic(base, px), pic(mt.normalTexture, px * NQ[at])]) };
  }
  const pick3 = (A, ord) => { const r = new Float32Array(ord.length * 3); ord.forEach((v, i) => { r[i * 3] = A[v * 3]; r[i * 3 + 1] = A[v * 3 + 1]; r[i * 3 + 2] = A[v * 3 + 2]; }); return r; }, pick2 = (A, ord) => { const r = new Float32Array(ord.length * 2); ord.forEach((v, i) => { r[i * 2] = A[v * 2]; r[i * 2 + 1] = A[v * 2 + 1]; }); return r; };
  // 一次一件：底图一格、法线一格、每一级形状一格，分开几帧传给显卡，不会顿
  const frame = () => new Promise((r) => requestAnimationFrame(() => r())), box = new THREE.Vector2(), got = new Map();
  const need = (g) => {
    if (got.has(g)) return got.get(g); const job = (async () => {
      const q = await grab(g), b = B[q.at]; for (let i = 0; i < q.im.length; i++) { await frame(); run(g + (i ? ' 法线' : ' 底图'), () => { const t = new THREE.Texture(q.im[i]); t.flipY = false; box.set(q.sl[0] * Q, q.sl[1] * Q).multiplyScalar(i ? NQ[q.at] : 1); renderer.copyTextureToTexture(t, i ? b.nor : b.map, null, box); q.im[i].close(); }); }
      for (const k of [...LODS.filter((k) => use.has(k) && fileOf(k) === g), g]) { if (!use.has(k)) continue; await frame(); run(k + ' 形状', () => {   // 先放省面的那级
        const L = lod[k], P = L ? pick3(q.P, L.ord) : q.P, ix = L ? L.ix : q.I, uv = L && L.uv ? L.uv : atlas(L ? pick2(q.T, L.ord) : q.T, q.sl, q.at); b.gid[k] = b.m.addGeometry(geoOf(P, L ? pick3(q.N, L.ord) : q.N, uv, ix, NEEDLE[k] ? needles(P, ix, NEEDLE[k]) : null)); for (const s of per[q.at]) if (s.g === k) place(s); }); }
      log.push(g); return true;
    })().catch((e) => { console.warn('圣诞素材没载到', g, e); return false; }); got.set(g, job); return job;
  };
  // ---- 地上：薄雪（所有圆圈合成一张格子网，每个地方只画一次）＋每件东西脚下的暗影 ----
  const uIn = { value: 0 }, floor = (P, attr, I, mat, name, order) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); for (const [k, a, n] of attr) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(I); mat.name = name; const m = new THREE.Mesh(g, mat); m.name = name; m.layers.set(1); m.frustumCulled = false; m.visible = false; m.renderOrder = order; m.raycast = () => {}; group.add(m); return m; };
  const film = (() => {
    const P = [], E = [], N = [], I = [], part = {}; for (const zone of Object.keys(plan.zones)) {
      const i0 = I.length;
      const L = plan.films.filter((f) => f[3] === zone), S = zone === 'plaza' ? 1.1 : 0.8, V = new Map(), done = new Set(), at = (i, j) => { const k = i + ',' + j; let v = V.get(k); if (v) return v; const x = i * S, z = j * S; let e = 9; for (const f of L) e = min(e, hypot(x - f[0], z - f[1]) / f[2]); v = { o: P.length / 3, e }; P.push(x, topY(x, z, zone) + 0.014, z); E.push(e); N.push(0, 1, 0); V.set(k, v); return v; };
      for (const [x, z, r] of L) for (let i = Math.floor((x - r) / S); i <= (x + r) / S; i++) for (let j = Math.floor((z - r) / S); j <= (z + r) / S; j++) { const k = i + ',' + j; if (done.has(k)) continue; done.add(k); if (L.every((f) => hypot((i + 0.5) * S - f[0], (j + 0.5) * S - f[1]) > f[2] + S * 0.75)) continue; const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); I.push(a.o, c.o, b.o, b.o, c.o, d.o); }
      part[zone] = [i0, I.length - i0];
    }
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, NZ_U, { uXIn: uIn }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + GV_H).replace('#include <project_vertex>', '#include <project_vertex>\nvE = aE; vXw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NZ_GLSL + GF_H).replace('#include <map_fragment>', GF_C); night(sh, 'vXw', '1.0', 'diffuseColor.rgb', 0.3); mat.userData.ok = sh.fragmentShader.includes('uXIn * (1.0') && sh.vertexShader.includes('vE = aE');
    };
    mat.customProgramCacheKey = () => 'xpack-g3'; const m = floor(P, [['aE', E, 1], ['normal', N, 3]], I, mat, 'xpack-film', -3); m.receiveShadow = true; m.userData.part = part; return m;
  })();
  const ao = (() => {
    const P = [], T = [], X = [], I = [], part = {}; for (const it of plan.items) { const f = FOOT[it.k] || (STALLS.includes(it.k) ? [0.44, 0.31] : null); if (!f) continue; const hx = f[0] * it.s, hz = f[1] * it.s, w = hx + 0.75, h = hz + 0.75, c = cos(it.yaw), s = sin(it.yaw), n = it.zone === 'plaza' ? 1 : 3, kk = SHAPE.has(it.K.g[0]) ? 0.8 : 1;
      for (const q of it.k === 'arch' ? [-4.92 * it.s, 4.92 * it.s] : [0]) { const o = P.length / 3, cx = it.x + q * c, cz = it.z - q * s; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const a = (i / n) * 2 * w - w, b = (j / n) * 2 * h - h, x = cx + a * c + b * s, z = cz - a * s + b * c; P.push(x, topY(x, z, it.zone) + 0.026, z); T.push(a, b); X.push(hx, hz, kk); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = o + j * (n + 1) + i; I.push(v, v + n + 1, v + 1, v + 1, v + n + 1, v + n + 2); } } const q = part[it.zone] || (part[it.zone] = [I.length, 0]); if (q[1] < 0) q[1] = 0; q[2] = I.length; }
    for (const k in part) part[k] = k === Object.keys(part)[0] ? [0, part[k][2]] : [part[Object.keys(part)[0]][1], part[k][2] - part[Object.keys(part)[0]][1]];
    const m = floor(P, [['uv', T, 2], ['aB', X, 3]], I, new THREE.ShaderMaterial({ uniforms: { uXIn: uIn }, vertexShader: AO_VS, fragmentShader: AO_FS, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 }), 'xpack-ao', -2); m.userData.part = part; return m;
  })();
  // 画影子时 three.js 用另一支着色器（整批画＋有贴图＋只画背面）：做一个一样配方的替身给 xpackGo 先编译，不用真的画
  const deep = Object.create(B[0].m); deep.material = new THREE.MeshDepthMaterial({ side: THREE.BackSide, map: B[0].map });
  let zoneOn = '', last = 0, all = false, done = false, started = false, shown = 0, pend = false, tS = 0, gap = [0, ''], cx = 0, cz = 0; const vis = [false, false], DBG /* 检查用：a b f o＝藏小东西、大雪松、薄雪、暗影 */ = (typeof window !== 'undefined' && (window.__xpackDbg = window.__xpackDbg || {})) || {};
  const api = {
    group, plan, deep, onChange: null, probe: () => ({ kb: Math.round(kb.n / 1024), got: log.slice(), shown, items: plan.items.length, all: done, ok: [...B.map((b) => b.m), film].map((m) => m.material.userData.ok), nv: B.map((b) => b.m.geometry.attributes.position.count), film: film.geometry.index.count / 3, slow: slow.slice(), gap: gap.slice() }),
    // 开始载：先载离镜头近的那一区；近看版的雪松走近了才载（见 update）
    async start(cam) {
      if (started) return; started = true; const Z = Object.entries(plan.zones).map(([k, q]) => [hypot(cam.x - q[0], cam.z - q[1]), k]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
      for (const b of B) for (const t of b.rts) { await frame(); run('合图', () => { const r0 = renderer.getRenderTarget(); renderer.setRenderTarget(t); renderer.clear(); renderer.setRenderTarget(r0); }); } for (const s of per[0]) if (MOUND[s.g]) place(s); all = true;   // 地上的雪先铺好
      for (const z of Z) for (const it of plan.items) if (it.zone === z && !MOUND[it.k]) await need(fileOf(it.sl[it.sl.length - 1].g)); done = true; doing = '载完';
    },
    // 每一帧：远近、淡进淡出
    update(cam) {
      const now = performance.now(), raw = now - last, dt = min(0.1, raw / 1000), jump = hypot(cam.x - cx, cam.z - cz) > 25; if (started && !done && last && raw > gap[0]) gap = [Math.round(raw), doing]; last = now; cx = cam.x; cz = cam.z; shown = 0; vis[0] = vis[1] = false;
      for (const it of plan.items) {
        const D = hypot(it.x - cam.x, it.y - cam.y, it.z - cam.z), K = it.K, n = it.sl.length, out = 1 - min(1, max(0, (D - K.far * 0.86) / (K.far * 0.14))); let l = it.lv; while (l < n - 1 && D > it.at[l] * 1.07) l++; while (l > 0 && D < it.at[l - 1] * 0.95) l--; it.lv = l;
        if (started && SHAPE.has(it.sl[0].g) && D < it.at[0] + 26) need(it.sl[0].g); let p = -1; for (const q of [l, l + 1, l + 2, l - 1, l - 2]) if (q >= 0 && q < n && it.sl[q].id >= 0) { p = q; break; } if (p < 0) continue;
        const first = !it.born; if (first) { it.born = now; pend = true; } const age = min(1, (now - it.born) / 1400); if (age === 1 && !it.full) { it.full = pend = true; }
        for (let i = 0; i < n; i++) {
          const s = it.sl[i]; if (s.id < 0) continue; const tg = i === p ? 1 : 0; s.k = first || jump ? tg : s.k + max(-dt / 0.9, min(dt / 0.9, tg - s.k)); const b = B[s.at], f = min(out, age, s.k), on = f > 0.003;
          if (on !== s.on) { s.on = on; b.m.setVisibleAt(s.id, on); } if (f !== s.v) { s.v = f; b.xi.image.data[s.id * 4] = f; b.xi.needsUpdate = true; } if (on) { vis[s.at] = true; shown++; }
        }
      }
      { let zb = '', db = 1e9; for (const k in plan.zones) { const q = hypot(cam.x - plan.zones[k][0], cam.z - plan.zones[k][1]); if (q < db) { db = q; zb = k; } } if (zb !== zoneOn) { zoneOn = zb; for (const m of [film, ao]) m.geometry.setDrawRange(...(m.userData.part[zb] || [0, 0])); } }   // 广场和主街隔两公里，只会看到一边
      if (all) uIn.value = min(1, uIn.value + dt / 1.6); B[0].m.visible = vis[0] && !DBG.a; B[1].m.visible = vis[1] && !DBG.b; film.visible = uIn.value > 0 && shown > 0 && !DBG.f; ao.visible = uIn.value > 0 && shown > 0 && !DBG.o;
      if (pend && now - tS > 900 && api.onChange) { pend = false; tS = now; api.onChange(); }   // 影子：最多零点九秒重画一次
    },
  };
  return api;
}
