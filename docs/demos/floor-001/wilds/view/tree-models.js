// 三種植物的立體模型：橡樹、冷杉、灌木。
import { LEG_ID } from '../legs/current.js';
import { MeshBuilder } from '../lib/mesh-builder.js';
import { TAU, hash, lerp, smoothstep } from '../lib/math.js';
import { FOLIAGE_CELLS } from './textures.js';

const CELL_COUNT = 3;
const INSET = 0.004;

function cellUv(cell, u, v) {
  return [(cell + lerp(INSET, 1 - INSET, u)) / CELL_COUNT, lerp(INSET, 1 - INSET, v)];
}

const barkUv = repeat => (around, up) => cellUv(FOLIAGE_CELLS.bark, around, up * repeat);
const BARK_COLOR = [0.86, 0.84, 0.78]; // 偏藍灰：每棵樹還會染一次深淺，偏黃的那些樹幹才不會變橘

// 一片葉簇。法線從枝梢往外，避免正反面像紙片
function addLeafCard(builder, { centre, size, flatness = 1, turn, tilt, roll = 0, cell, crown, shade }) {
  const ct = Math.cos(turn);
  const st = Math.sin(turn);
  const cl = Math.cos(tilt);
  const sl = Math.sin(tilt);
  const right = [ct, 0, st];
  const up = [-st * sl, cl, ct * sl];
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const corner = (i, j) =>
    centre.map((value, k) => value + (right[k] * (i * cr - j * sr) + up[k] * (i * sr + j * cr) * flatness) * size);
  const outward = point => {
    const d = [point[0] - crown.x, (point[1] - crown.y) * 0.9 + crown.lift, point[2] - crown.z];
    const length = Math.hypot(...d) || 1;
    return d.map(value => value / length);
  };
  builder.quad(
    [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)],
    [cellUv(cell, 0, 0), cellUv(cell, 1, 0), cellUv(cell, 1, 1), cellUv(cell, 0, 1)],
    outward,
    shade,
  );
}

// 同一格樹永遠選同一副枝架；不借用控制遠近疏密的順位。
export function crownIndex({ x, y, kind, form }) {
  // 地圖點名的樹與行道樹沒有 form，保留直幹讓平台和鞦韆穿過。
  if (kind === 'oak' && form === undefined) return 0;
  return Math.floor(hash(Math.round(x * 4), Math.round(y * 4), 827) * 4);
}

export function treeTurn(tree) {
  // 北路的風往同一邊吹，保留各株些許偏角。座標、體型和碰撞不參與這個旋轉。
  if (LEG_ID === 'north-road' && tree.kind === 'oak') return .39 * Math.sin(tree.turn) - .31;
  return tree.turn;
}

// 根、腰、叉口；貼近看時的樹皮也沿這條線。
export function trunkAt(h, variant) {
  if (h <= .54) return [0, h, 0];
  const elbow = [0.08, -0.18, 0.14, -0.26][variant];
  const shoulder = [0.18, 0.22, 0.46, -0.38][variant];
  const t = Math.max(0, (h - 0.54) / 1.46);
  return h < 2 ? [elbow * t, h, .09 * t] : [lerp(elbow, shoulder, (h - 2) / 1.5), h, .09 - .14 * (h - 2)];
}

export function buildOak({ cards, sides, salt, variant = 0, habit = 'open' }) {
  const builder = new MeshBuilder();
  const at = h => trunkAt(h, variant);
  const fine = cards > 20;
  // 出城時最先遇見的兩副枝架：側枝收短，厚葉向主梢圍起；另兩副仍然開展。
  const round = habit === 'meadow' && variant >= 2;
  const willow = habit === 'willow';
  const bare = habit === 'snag';
  const rings = Math.min(sides, fine ? 5 : 4);
  const limb = (a, b, r, end, n = 3) => builder.limb(a, b, r, end, n, barkUv(.84), BARK_COLOR);
  // 相鄰段共用水平截面，轉折處不露天。根盤沿輪廓交錯鼓起。
  const ring = (h, r, i) => {
    const a = TAU * i / rings;
    const [x, , z] = at(h);
    const radius = h < 0 ? r + .18 * Math.sin(a * 2 + variant) : r;
    return [x + radius * Math.cos(a), h, z + radius * Math.sin(a)];
  };
  for (const [lo, hi, r, t] of [[-.65,.54,.89,.37], [.54,2,.37,.31], [2,3.5,.31,.22]]) {
    for (let i = 0; i < rings; i++) {
      const uv = barkUv(.86);
      const a = TAU * (i + .5) / rings;
      builder.quad([ring(lo,r,i), ring(hi,t,i), ring(hi,t,i+1), ring(lo,r,i+1)],
        [uv(i/rings,0), uv(i/rings,1), uv((i+1)/rings,1), uv((i+1)/rings,0)],
        () => [Math.cos(a), .09, Math.sin(a)], () => BARK_COLOR);
    }
  }

  const tips = [];
  const count = bare ? (fine ? 5 : 3) : fine ? 6 : 4;
  const roll = (i, j) => hash(i, salt + variant * 17, j);
  for (let i = 0; i < count; i++) {
    const angle = 2.4 * i + .74 * roll(i, 1);
    const reach = (1.94 + 1.04 * roll(i, 2)) * (i === count - 1 ? .31 : 1);
    const root = at(i === 0 ? 2.12 : i === 1 ? 2.76 : 3.46);
    const peak = round ? 6.86 : willow ? 6.24 : 7.17;
    const rise = i === count - 1 ? peak : 4.22 + i * .36 + roll(i, 3) * .92;
    // 林內爭光，北路背風面伸得更遠，河灘上的側枝往上收。
    const out = (a, r, y) => {
      const push = habit === 'wind' ? .43 * (y - 3.2) : 0;
      const width = round ? .71 : habit === 'river' ? .76 : habit === 'wind' ? .86 : 1;
      const lift = habit === 'wood' ? .53 : habit === 'river' ? .32 : 0;
      return [root[0] + Math.cos(a) * r * width + push, y + lift, root[2] + Math.sin(a) * r * width];
    };
    const tip = out(angle, reach, rise);
    const knee = out(angle + .32, reach * .63, lerp(root[1], rise, .48));
    if (bare || i < (fine ? 2 : 1)) {
      limb(root, knee, .19, .117);
      limb(knee, tip, .127, .037);
      const spur = out(angle + .73, reach * .92, rise - .39);
      if (bare) {
        limb(knee, spur, .078, .023);
        if (fine) limb(spur, out(angle + .85, reach, rise + .33), .034, .01);
        continue;
      }
      const uv = barkUv(.63);
      builder.quad([knee, [knee[0], knee[1]+.16, knee[2]], spur, [spur[0], spur[1]-.035, spur[2]]],
        [uv(0,0), uv(1,0), uv(1,1), uv(0,1)], () => [Math.sin(angle), .2, -Math.cos(angle)], () => BARK_COLOR);
    } else limb(root, tip, .155, .038);
    tips.push(tip);
  }

  // 每撮葉子繞自己那根枝的末端，不用整頂樹冠共用一個球面法線。
  const sprays = bare ? 0 : Math.min(cards, fine ? 37 : 14);
  for (let i = 0; i < sprays; i++) {
    const [x,y,z] = tips[i % count];
    const layer = Math.floor(i / count);
    const az = roll(i % count, 4) * TAU + layer * 2.4;
    const spread = layer ? .41 + .54 * roll(i, 5) : 0;
    const centre = [x + spread * Math.cos(az), y + spread * (roll(i, 6) - .38), z + spread * Math.sin(az)];
    if (round) {
      // 外層收攏，內側補滿低枝和主梢之間的空檔。仍用同樣多的葉片。
      centre[0] *= .92;
      centre[2] *= .92;
      centre[1] += .18 * Math.sin(az) + (i % count === count - 1 ? 0 : .24);
    }
    // 垂枝的上端埋在葉冠，下面留出長短不同的柳絲。
    const pendant = willow && layer > 0 && (layer > 1 || i % count !== count - 1);
    if (pendant) centre[1] -= .71 + .59 * roll(i, 12);
    const light = .78 + .28 * roll(i, 7);
    addLeafCard(builder, {
      centre, size: pendant ? .49 + roll(i, 8) * .27 : (1.16 + .42 * roll(i, 8)) * (fine ? 1 : 1.28),
      flatness: round ? 1.36 : pendant ? 2.48 : habit === 'river' ? 1.12 : .72 + .27 * roll(i, 9),
      turn: az, tilt: pendant ? .11 : (roll(i, 10) - .47) * 1.9,
      roll: pendant ? 0 : .72 * (roll(i, 11) - .5), cell: FOLIAGE_CELLS.leaf,
      crown: { x: x * .84, y, z: z * .84, lift: .37 },
      shade: p => {
        const value = light * (.26 + .34 * smoothstep(3, 8, p[1]) + .28 * smoothstep(y - 1, y + 1, p[1]));
        return [value * .4, value * .52, value * .225];
      },
    });
  }
  // 遠照寬 10.8 m；只收進伸出框外的葉片尖角。
  const p = builder.positions;
  for (let i = 0; i < p.length; i += 3) {
    const r = Math.hypot(p[i], p[i+2]);
    p[i+1] = Math.min(p[i+1], 9.71);
    if (r > 5.32) {
      p[i] *= 5.32 / r;
      p[i+2] *= 5.32 / r;
    }
  }
  return builder.build();
}

// 冷杉：一層層往下垂的枝條裙，上面那層蓋住下面那層的頭；裡面一個暗的實心錐，從哪裡看都沒有洞。
// 頂端收成一個尖。層數少的裝置每一層高一點，輪廓一樣是尖塔
export function buildFir({ tiers, panels, trunkSides, variant = 0 }) {
  const builder = new MeshBuilder();
  const [foot, peak, wide] = [0.95, 10.75, 2.15];
  const radiusAt = y => wide * Math.max(0, (peak - y) / (peak - foot)) ** 0.88;
  builder.limb([0, -0.6, 0], [0, 4, 0], 0.3, 0.16, trunkSides, barkUv(1.4), BARK_COLOR);
  const shadeBy = (inner, outer) => point => {
    const light =
      lerp(inner, outer, Math.min(1, Math.hypot(point[0], point[2]) / (radiusAt(point[1]) + 0.25))) +
      0.14 * smoothstep(2, 10, point[1]);
    return [light * 0.4, light * 0.58, light * 0.38];
  };
  const outward = lift => point => {
    const reach = Math.hypot(point[0], point[2]) || 1;
    const normal = [point[0] / reach, lift, point[2] / reach];
    const length = Math.hypot(...normal);
    return normal.map(value => value / length);
  };
  // 實心的裡面：用裙片最密的上緣那一段貼圖
  const core = 5;
  for (let k = 0; k < core; k++) {
    const at = (i, y, share) => [Math.cos((i / core) * TAU) * radiusAt(y) * share, y, Math.sin((i / core) * TAU) * radiusAt(y) * share];
    const uvs = [
      cellUv(FOLIAGE_CELLS.skirt, 0.1, 0.02),
      cellUv(FOLIAGE_CELLS.skirt, 0.9, 0.02),
      cellUv(FOLIAGE_CELLS.skirt, 0.5, 0.96),
      cellUv(FOLIAGE_CELLS.skirt, 0.5, 0.96),
    ];
    const top = [0, peak - 0.7, 0];
    builder.quad([at(k, foot + 0.48*hash(k,701), 0.32), at(k + 1, foot + 0.48*hash((k+1)%core,701), 0.32), top, top], uvs, outward(0.3), shadeBy(0.1, 0.16));
  }
  // 向下搭接樹幹的斜枝，枝端交錯伸到最下層裙片以下。
  const hanging=Math.min(5,panels);
  for (let j=0;j<hanging;j++) {
    const a=TAU*(j+.32)/hanging, c=Math.cos(a), s=Math.sin(a);
    const low=.39+1.06*hash(j,815);
    const tail=(r,y,w)=>[c*r-s*w,y,s*r+c*w];
    builder.quad([tail(1.58,low,-.57),tail(1.57,low+.23,.56),tail(.17,2.05,.22),tail(.17,2.15,-.24)],
      [[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>cellUv(FOLIAGE_CELLS.skirt,u,v)),outward(.43),shadeBy(.21,.54));
  }
  const step = (peak - foot) / (tiers + 0.35);
  for (let tier = 0; tier < tiers; tier++) {
    const low = foot + tier * step;
    const isTip = tier === tiers - 1;
    const high = isTip ? peak : Math.min(peak - 0.15, low + step * 1.85);
    const turn = tier * 2.4 + variant * .57;
    // 每根枝條垂得不一樣長，邊緣才會是鋸齒，不是一個整齊的圈
    const ring = Array.from({ length: panels }, (_, i) => {
      const angle = turn + ((i + 0.35 * (hash(i, tier, 52) - 0.5)) / panels) * TAU;
      const reach = radiusAt(low) * (0.77 + 0.39 * hash(i, tier, 53 + variant)) + 0.08;
      const drop = tier ? 0.52 * step * hash(i,tier,54 + variant) : 0.06 + 0.62*hash(i,0,802);
      return { angle, foot: [Math.cos(angle) * reach, low - drop, Math.sin(angle) * reach] };
    });
    for (let i = 0; i < panels; i++) {
      // 把每層拆成偏長偏短的枝，給上一層枝梢留一線天空。
      const [a, b] = [ring[i], ring[(i + 1) % panels]];
      const gap = .09 + .34 * hash(i, tier, 89 + variant);
      const edge = b.foot.map((v, k) => lerp(v, a.foot[k], gap));
      const inner = isTip ? 0 : radiusAt(high) * 0.5;
      const head = ({ angle }) => [Math.cos(angle) * inner, high, Math.sin(angle) * inner];
      const [from, to] = i % 2 ? [1, 0] : [0, 1]; // 隔一塊左右反過來，看不出重複
      builder.quad(
        [a.foot, edge, head(b), head(a)],
        [
          cellUv(FOLIAGE_CELLS.skirt, from, 0),
          cellUv(FOLIAGE_CELLS.skirt, to, 0),
          cellUv(FOLIAGE_CELLS.skirt, to, 1),
          cellUv(FOLIAGE_CELLS.skirt, from, 1),
        ],
        outward(0.55),
        shadeBy(0.2, 0.56),
      );
    }
  }
  // 內錐和樹尖的四邊形只有第一個三角形有面積。
  const geometry=builder.build();
  // 主梢尋光，低處仍和樹皮同心。
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = smoothstep(2.7, peak, pos.getY(i));
    pos.setX(i, pos.getX(i) + t * [.28, -.49, .57, -.12][variant]);
    pos.setZ(i, pos.getZ(i) + t * Math.sin(variant + t * 4) * .26);
  }
  const idx=[];
  const first=trunkSides*6, tip=geometry.attributes.position.count-panels*6;
  for (let i=0;i<geometry.attributes.position.count;i+=6){
    idx.push(i,i+1,i+2);
    if(i<first || (i>=first+core*6 && i<tip))idx.push(i+3,i+4,i+5);
  }
  geometry.setIndex(idx);
  return geometry;
}

// 灌木：幾股往外長、高低不一，不是一顆球
export function buildShrub({ cards }) {
  const builder = new MeshBuilder();
  const stems = 4;
  for (let i = 0; i < cards; i++) {
    const stem = i % stems;
    const angle = (stem / stems) * TAU + hash(stem, 61) * 1.4;
    const reach = 0.25 + 0.95 * hash(stem, 62);
    const height = 0.45 + 0.95 * hash(stem, 63);
    addLeafCard(builder, {
      centre: [
        Math.cos(angle) * reach + (hash(i, 64) - 0.5) * 0.8,
        height * (0.55 + 0.6 * hash(i, 65)),
        Math.sin(angle) * reach + (hash(i, 66) - 0.5) * 0.8,
      ],
      size: 0.52 + 0.34 * hash(i, 67),
      turn: hash(i, 68) * TAU,
      tilt: (hash(i, 69) - 0.5) * 1.2,
      roll: hash(i, 70) * TAU,
      cell: FOLIAGE_CELLS.leaf,
      crown: { x: 0, y: 0.2, z: 0, lift: 0.3 },
      shade: point => {
        const light = 0.24 + 0.46 * smoothstep(0, 1.6, point[1]);
        return [light * 0.5, light * 0.6, light * 0.29];
      },
    });
  }
  return builder.build();
}
