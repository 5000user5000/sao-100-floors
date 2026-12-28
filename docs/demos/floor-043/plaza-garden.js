import { T, pi, tau, sin, cos, random, canvas, Batch, stone as marble, matte, metal, wood, post, round, ball, iron, sigils } from './kit.js';
import { bronze, brass, azur } from './artisan.js';
import { crown, spray, green, pink, thinLeaf } from './grove.js';
import { vineMat, blossomMat } from './garden.js';
import { canopy, lamp } from './market.js';
import { chestnut } from './joinery.js';
import { spill } from './glow.js';
import { step, point } from './layout.js';

// 五葉花園。每片花瓣朝向一片花海，用那片花海的顏色；每條街口的旗幟標示通往的五行世界。
// 站在轉移門就能看出五個方向，廣場本身就是一張地圖。
const FLOOR = 0.07;
// 依序為東北、東南、南、西南、西北，對應淺藍、淺紫、淺白、淺橙、粉色花海。
const hues = [
  [0x86c4ff, 0xbfe2ff, 0xffffff],
  [0xb285f2, 0xdcbfff, 0xfff4ff],
  // 花蕊的橙色很濃，白花要調亮一些才顯得白。
  [new T.Color(1.3, 1.5, 1.62), 0xfff6c8, 0xffe9f0],
  [0xff983a, 0xffc470, 0xfff2d2],
  [0xff86b6, 0xffc2da, 0xffffff],
];
// 花瓣的中軸角度、內外兩端的半徑和最寬處的一半。北側兩片避開原有的店屋。
const petals = [
  { a: step * 0.75, r0: 50, r1: 106, w: 8.6 },
  { a: step * 1.5, r0: 27, r1: 105, w: 19.5 },
  { a: step * 2.5, r0: 27, r1: 105, w: 24.5 },
  { a: step * 3.5, r0: 27, r1: 105, w: 21.5 },
  { a: step * 4.3, r0: 46, r1: 105, w: 9.6 },
];
const greens = [0x5d8a34, 0x86a93a, 0x6d9634, 0x4e7a30];

// 不共用原有的亂數列，既有景物的花色不受影響。
const rand = random(43110);
const between = (a, b) => a + (b - a) * rand();
const pick = (list) => list[Math.floor(rand() * list.length)];

const M = new T.Matrix4(),
  Q = new T.Quaternion(),
  E3 = new T.Euler(),
  P = new T.Vector3(),
  S = new T.Vector3(),
  hue = new T.Color();
function pose(x, y, z, w = 1, h = w, d = w, ry = 0, rx = 0, rz = 0) {
  return new T.Matrix4().compose(
    P.set(x, y, z),
    Q.setFromEuler(E3.set(rx, ry, rz, 'YXZ')),
    S.set(w, h, d),
  );
}

// 把許多小片併成一個網格。一叢花只算一個物件，遠比逐片擺放省。
function fuse(items) {
  const sum = (f) => items.reduce((n, q) => n + f(q), 0),
    size = sum((q) => q.geo.attributes.position.count),
    colored = items.some((q) => q.color !== undefined);
  const pos = new Float32Array(size * 3),
    nor = new Float32Array(size * 3),
    uv = new Float32Array(size * 2),
    col = colored && new Float32Array(size * 3),
    index = new Uint32Array(sum((q) => q.geo.index.count));
  const v = new T.Vector3(),
    turn = new T.Matrix3();
  let at = 0,
    k = 0;
  for (const { geo, matrix, color, lift = 0 } of items) {
    const { position, normal, uv: map } = geo.attributes;
    turn.getNormalMatrix(matrix);
    if (colored) hue.set(color);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix).toArray(pos, (at + i) * 3);
      v.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
      // 葉片的受光略偏向天空，整叢花不會一半全黑。
      if (lift) v.lerp(S.set(0, 1, 0), lift).normalize();
      v.toArray(nor, (at + i) * 3);
      uv[(at + i) * 2] = map.getX(i);
      uv[(at + i) * 2 + 1] = map.getY(i);
      if (colored) hue.toArray(col, (at + i) * 3);
    }
    for (let i = 0; i < geo.index.count; i++) index[k++] = geo.index.array[i] + at;
    at += position.count;
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(nor, 3));
  out.setAttribute('uv', new T.BufferAttribute(uv, 2));
  if (colored) out.setAttribute('color', new T.BufferAttribute(col, 3));
  out.setIndex(new T.BufferAttribute(index, 1));
  return out;
}
function bent(n, x2, y2, lift = 0) {
  const g = new T.PlaneGeometry(1, 1, n, n),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, lift - x2 * p.getX(i) ** 2 - y2 * p.getY(i) ** 2);
  g.computeVertexNormals();
  return g;
}
const sprig = bent(2, -0.35, 0.45),
  blade = bent(2, 0.43, 0.57, 0.12);

// ---------------------------------------------------------------------------
// 花草。每種只做一兩個樣本，擺放時各自轉向、縮放、換色。
// ---------------------------------------------------------------------------
function plants() {
  const leaves = (n, make) => fuse(Array.from({ length: n }, (_, i) => ({ geo: sprig, lift: 0.45, matrix: make(i) })));
  const bed = [0, 1].map(() => ({
    leaf: leaves(13, (i) => {
      const s = between(0.5, 0.74);
      return pose(between(-0.6, 0.6), 0.2 + (i % 3) * 0.05, between(-0.5, 0.5), s, s, s, rand() * tau, between(-0.6, 0.2));
    }),
    bloom: leaves(11, (i) => {
      const s = between(0.46, 0.66);
      return pose(between(-0.6, 0.6), 0.36 + 0.24 * rand(), between(-0.52, 0.52), s, s, s, i * 2.4, between(-1.25, -0.5), rand() * tau);
    }),
  }));
  const around = (n, r, size, tip) =>
    leaves(n, (i) => {
      const y = 1 - (2 * (i + 0.5)) / n,
        a = i * 2.39996,
        k = Math.sqrt(1 - y * y);
      return pose(r * k * sin(a), r * y, r * k * cos(a), size, size, size, a, -Math.asin(y) + tip, rand() * tau);
    });
  const topiary = { leaf: around(46, 0.43, 0.46, 0), bloom: around(9, 0.57, 0.3, 0) };
  // 貼著球心再鋪一層深色的葉，縫隙裡看到的是枝葉，不是光滑的球面。自備亂數，不影響其他花木的位置。
  const own = random(4371);
  topiary.deep = leaves(84, (i) => {
    const y = 1 - (2 * (i + 0.5)) / 84,
      a = i * 2.39996 + 0.7,
      k = Math.sqrt(1 - y * y),
      s = 0.27 + 0.1 * own(),
      r = 0.425 + 0.035 * own();
    return pose(r * k * sin(a), r * y, r * k * cos(a), s, s, s, a + 0.5 * (own() - 0.5), -Math.asin(y) + 0.6 * (own() - 0.5), own() * tau);
  });
  // 垂掛的藤花，上緣在原點。
  const drape = {
    leaf: leaves(18, (i) => {
      const s = between(0.44, 0.66);
      return pose(between(-0.5, 0.5), -0.08 - 0.052 * i, between(-0.08, 0.1), s, s, s, between(-0.6, 0.6), between(-0.1, 0.4), pi + between(-0.5, 0.5));
    }),
    bloom: leaves(10, (i) => {
      const s = between(0.32, 0.5);
      return pose(between(-0.48, 0.48), 0.06 - 0.075 * i, between(0.04, 0.2), s, s, s, between(-0.5, 0.5), between(-0.2, 0.3), rand() * tau);
    }),
  };
  return { bed, topiary, drape };
}

// 行道樹沿用轉移門旁那幾棵的長法，整棵併成三個網格。葉片格數較少，遠近看都是同樣的輪廓。
const leafage = thinLeaf(Object.assign(green.clone(), { vertexColors: true })),
  blossoming = thinLeaf(Object.assign(pink.clone(), { vertexColors: true }), true);
const stick = new T.CylinderGeometry(0.42, 1, 1, 5, 1, true);
function arbor(h, want, flower) {
  // 樹形由座標決定。找一個能長出指定樹種的座標。
  let x = 0.013;
  while (Math.abs(Math.round(x * 193.43 + h * 401.4)) % 6 !== want) x += 0.0052;
  const raw = new Batch();
  crown(raw, x, 0, h, flower);
  const parts = new Map(),
    shift = new T.Matrix4().makeTranslation(-x, 0, 0);
  for (const { geo, mat, items } of raw.data.values()) {
    const foliage = geo === spray,
      as = foliage ? (mat === pink ? blossoming : leafage) : mat;
    if (!parts.has(as)) parts.set(as, { foliage, tone: items.tone(0), list: [] });
    const shape = foliage ? blade : geo.parameters?.radialSegments === 7 ? stick : geo;
    for (const [m, color] of items)
      parts.get(as).list.push({ geo: shape, matrix: m.premultiply(shift), ...(foliage && { color, lift: 0.18 }) });
  }
  return [...parts].map(([mat, q]) => ({ mat, tone: q.foliage ? 0xffffff : q.tone, geo: fuse(q.list) }));
}

// ---------------------------------------------------------------------------
// 擺放。樣本先在原點做好，再整件搬到位置上。
// ---------------------------------------------------------------------------
class Yard extends Batch {
  put(geo, mat, color, matrix) {
    this.rows(geo, mat).push([matrix, color]);
  }
  stamp(proto, matrix, swap = {}) {
    for (const { geo, mat, items } of proto.data.values())
      for (const [m, color] of items)
        this.put(geo, mat, swap[color] ?? color, new T.Matrix4().multiplyMatrices(matrix, m));
  }
}
const CLOTH = 0xe0a246;

function archway(drape) {
  const b = new Yard();
  for (const s of [-1, 1])
    for (const d of [-0.55, 0.55]) {
      b.b(marble, 0xf1d8af, s * 1.9, 0.26, d, 0.5, 0.52, 0.5);
      b.b(marble, 0xffe9c4, s * 1.9, 0.55, d, 0.6, 0.1, 0.6);
      b.add(post, azur, 0x6fae9d, s * 1.9, 1.5, d, 0.07, 1.9, 0.07);
      for (const y of [0.68, 1.45, 2.36]) b.add(post, metal, brass, s * 1.9, y, d, 0.105, 0.07, 0.105);
    }
  for (const d of [-0.55, 0.55])
    for (let i = 0; i < 14; i++) {
      const a = (pi * (i + 0.5)) / 14;
      b.b(azur, 0x6fae9d, 1.9 * cos(a), 2.42 + 1.9 * sin(a), d, 0.11, 0.45, 0.11, 0, 0, a);
    }
  for (let i = 0; i <= 8; i++) {
    const a = (pi * i) / 8;
    b.b(bronze, brass, 1.9 * cos(a), 2.42 + 1.9 * sin(a), 0, 0.055, 0.055, 1.16);
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) b.b(chestnut, 0x9a5c30, s * 1.9, 0.9 + i * 0.42, 0, 0.05, 0.05, 1.1);
  b.add(ball, metal, brass, 0, 4.5, 0, 0.15, 0.17, 0.15);
  // 藤花沿拱頂攀爬，兩側垂得較長。
  for (let i = 0; i < 9; i++) {
    const a = pi * (0.03 + 0.94 * (i / 8)),
      side = Math.abs(cos(a));
    for (const f of [-1, 1]) {
      const m = pose(2 * cos(a), 2.5 + 2 * sin(a), f * 0.56, 0.95, 0.62 + 0.75 * side, 1, f > 0 ? 0 : pi);
      b.put(drape.leaf, vineMat, pick(greens), m);
      b.put(drape.bloom, blossomMat, i % 3 ? 'main' : 'soft', m);
    }
  }
  return b;
}
function pergola(drape) {
  const b = new Yard(),
    long = 10.4;
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1]) {
      const x = -4.5 + 3 * i,
        z = s * 1.35;
      b.b(marble, 0xf1d8af, x, 0.34, z, 0.62, 0.68, 0.62);
      b.b(marble, 0xffe9c4, x, 0.72, z, 0.74, 0.1, 0.74);
      b.b(chestnut, 0x9b5e33, x, 1.78, z, 0.2, 2.05, 0.2);
      for (const y of [0.83, 2.7]) b.b(metal, brass, x, y, z, 0.27, 0.07, 0.27);
      for (const k of [-1, 1]) b.beam(chestnut, 0x8a4f2a, [x, 2.25, z], [x + k * 0.62, 2.84, z], 0.09);
    }
  for (const s of [-1, 1]) {
    b.b(chestnut, 0x8f5530, 0, 2.93, s * 1.35, long, 0.24, 0.17);
    for (const k of [-1, 1]) b.add(ball, metal, brass, (k * long) / 2, 2.93, s * 1.35, 0.1, 0.12, 0.1);
  }
  for (let i = 0; i < 15; i++) b.b(chestnut, i % 2 ? 0xa3683a : 0x935731, -4.76 + i * 0.68, 3.12, 0, 0.12, 0.17, 3.7);
  for (let i = 0; i < 12; i++)
    for (const s of [-1, 1]) {
      const m = pose(-4.7 + i * 0.855 + between(-0.12, 0.12), 3.2, s * 1.72, 1.05, between(0.5, 1.05), 1, s > 0 ? 0 : pi);
      b.put(drape.leaf, vineMat, pick(greens), m);
      b.put(drape.bloom, blossomMat, i % 3 ? 'main' : 'soft', m);
      b.put(drape.leaf, vineMat, pick(greens), pose(-4.7 + i * 0.855, 3.27, s * 0.8, 1.15, 0.8, 1, rand() * tau, -1.35));
    }
  // 兩張長椅背對背坐，前後都看得到花園。
  for (const x of [-3, 0, 3]) {
    for (let k = 0; k < 4; k++) b.b(chestnut, k % 2 ? 0xa86a3a : 0x99592f, x, 0.47, -0.36 + k * 0.24, 2.1, 0.06, 0.19);
    b.b(chestnut, 0x8f5530, x, 0.8, 0, 2.1, 0.3, 0.07);
    for (const s of [-1, 1]) b.b(metal, iron, x + s * 0.85, 0.3, 0, 0.07, 0.4, 0.84);
  }
  for (const x of [-1.5, 1.5]) lamp(b, x, 2.45, 0, 0.62);
  return b;
}
// 市集攤位。四種貨物，棚布按街道換色。
function booth(goods) {
  const b = new Yard();
  for (const s of [-1, 1]) {
    b.b(chestnut, 0x7f4826, s * 1.62, 1.45, -0.95, 0.13, 2.9, 0.13);
    b.b(chestnut, 0x7f4826, s * 1.62, 1.22, 0.95, 0.13, 2.44, 0.13);
    for (const [y, z] of [[2.7, -0.95], [2.2, 0.95]]) b.b(metal, brass, s * 1.62, y, z, 0.18, 0.06, 0.18);
    b.beam(chestnut, 0x8a4f2a, [s * 1.62, 1.75, 0.95], [s * 1.62, 2.6, -0.4], 0.075);
  }
  canopy(b, 0, 2.62, -0.95, 3.7, 2.05, CLOTH);
  for (let j = 0; j < 15; j++) b.b(chestnut, j % 2 ? 0x98552c : 0x85441c, (j - 7) * 0.205, 0.5, 0.86, 0.19, 0.8, 0.05);
  b.b(chestnut, 0x7a4425, 0, 0.5, 0.42, 3.05, 0.84, 0.84);
  b.b(chestnut, 0xb0713d, 0, 0.95, 0.42, 3.3, 0.09, 1.1);
  for (const y of [0.13, 0.86]) b.b(metal, brass, 0, y, 0.892, 3.1, 0.05, 0.03);
  b.b(chestnut, 0x85441c, 0, 1.5, -0.88, 3.1, 0.06, 0.4);
  for (let i = 0; i < 4; i++) {
    const x = -1.16 + i * 0.775;
    b.b(wood, 0xa3683a, x, 1.08, 0.46, 0.66, 0.16, 0.78, 0, 0.14);
    b.b(wood, 0x5f3a20, x, 1.15, 0.47, 0.58, 0.05, 0.7, 0, 0.14);
    goods(b, x, 1.2, 0.46, i);
    // 後方層架的陶罐。
    b.add(round, matte, [0xb5653b, 0x4f8f86, 0xd9b26b, 0x9c4a34][i], x, 1.66, -0.88, 0.13, 0.26, 0.13);
    b.add(ball, metal, brass, x, 1.81, -0.88, 0.07, 0.06, 0.07);
  }
  lamp(b, 1.28, 1.98, 0.7, 0.5);
  return b;
}
const fruit = (tones) => (b, x, y, z, i) => {
  for (let k = 0; k < 9; k++)
    b.add(ball, matte, tones[(i + (k % 4 === 0)) % tones.length], x + ((k % 3) - 1) * 0.18, y + 0.03 * (k % 2), z + (Math.floor(k / 3) - 1) * 0.21, 0.092, 0.09, 0.092, k);
};
const rolls = (tones) => (b, x, y, z, i) => {
  for (let k = 0; k < 4; k++) b.add(post, matte, tones[(i + k) % tones.length], x, y + 0.03, z - 0.27 + k * 0.18, 0.082, 0.58, 0.082, 0, 0, pi / 2);
};
const pots = (tones) => (b, x, y, z, i) => {
  for (let k = 0; k < 4; k++) {
    const X = x + (k % 2 ? 0.15 : -0.15),
      Z = z + (k < 2 ? -0.17 : 0.17);
    b.add(post, matte, 0xb5653b, X, y + 0.03, Z, 0.09, 0.16, 0.09);
    b.put(sprig, vineMat, pick(greens), pose(X, y + 0.25, Z, 0.34, 0.36, 0.3, k * 1.9, -0.3));
    b.put(sprig, blossomMat, tones[(i + k) % tones.length], pose(X, y + 0.34, Z, 0.3, 0.3, 0.3, k * 1.3, -0.95));
  }
};

// 旗幟共用一張圖，五格各畫一個五行徽記。
function pennons() {
  const cloth = [
    ['#8a5a16', '#c98f2c', '#ffe08a'],
    ['#123f66', '#2a77a8', '#a8ebff'],
    ['#1f4d25', '#4a8436', '#d8f59c'],
    ['#7c2110', '#c1481f', '#ffc06a'],
    ['#5a3a22', '#97683c', '#ffdca4'],
  ];
  const map = canvas(1024, (c, n) => {
    const w = n / 5;
    cloth.forEach(([dark, light, mark], i) => {
      c.save();
      c.translate(i * w, 0);
      const g = c.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, dark);
      g.addColorStop(0.5, light);
      g.addColorStop(1, dark);
      c.fillStyle = g;
      c.fillRect(0, 0, w, n);
      c.strokeStyle = '#f0cf8a';
      for (const [d, t] of [[12, 7], [26, 2.5]]) {
        c.lineWidth = t;
        c.strokeRect(d, d, w - 2 * d, n);
      }
      c.translate(w / 2, n * 0.36);
      c.fillStyle = mark;
      c.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k * pi) / 5,
          r = k % 2 ? 78 : 88;
        c.lineTo(r * sin(a), -r * cos(a));
      }
      c.closePath();
      c.strokeStyle = '#f0cf8a';
      c.lineWidth = 4;
      c.stroke();
      c.translate(0, i ? 0 : -10);
      c.fill(new Path2D(sigils[i]), 'evenodd');
      c.restore();
      c.save();
      c.translate(i * w + w / 2, n * 0.62);
      c.fillStyle = '#f0cf8a';
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.moveTo(0, k * 62);
        c.lineTo(17, 26 + k * 62);
        c.lineTo(0, 52 + k * 62);
        c.lineTo(-17, 26 + k * 62);
        c.fill();
      }
      c.restore();
      // 織紋。
      c.fillStyle = '#00000012';
      for (let y = 0; y < n; y += 4) c.fillRect(i * w, y, w, 1.6);
    });
  });
  const mat = new T.MeshStandardMaterial({ map, side: T.DoubleSide, roughness: 0.88 });
  const flags = cloth.map((_, i) => {
    const g = new T.PlaneGeometry(1, 1, 4, 10),
      p = g.attributes.position,
      uv = g.attributes.uv;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k),
        t = 0.5 - p.getY(k);
      // 下緣剪成燕尾，布面有直褶。
      p.setY(k, -t + (t > 0.95 ? 0.13 * (1 - 2 * Math.abs(x)) : 0));
      p.setZ(k, 0.055 * sin(x * 9 + i) * (0.25 + t) + 0.07 * sin(t * 4 + i));
      uv.setX(k, (i + uv.getX(k)) / 5);
    }
    g.computeVertexNormals();
    return g;
  });
  return { mat, flags };
}

// ---------------------------------------------------------------------------
// 整座花園。spots 為原有擺設的位置，花圃遇到它們就讓開。
// 傳回要避開的範圍，供小動物走動時使用。
// ---------------------------------------------------------------------------
export function plantGarden(parent, spots) {
  const b = new Yard(),
    glow = new Batch(),
    { bed, topiary, drape } = plants(),
    solid = [];
  const block = (x, z, r) => solid.push({ x, z, r });
  const keep = [];
  const spare = { fountains: 6.6, gazebos: 7.6, planterBenches: 2.4, benches: 1.9, lamps: 1.1, bollards: 1, noticeBoards: 2.4, signposts: 1.5, mapLecterns: 1.8, wells: 4.6, sundials: 4.2, telescopes: 1.6, pushcarts: 2.6, handcarts: 2.4, marketProps: 2, bistros: 2, mailboxes: 1.2, musicians: 2.4, urns: 1.3 };
  for (const [name, r] of Object.entries(spare)) for (const p of spots[name]) keep.push([p.x, p.z, r]);
  const lateral = (x, z) =>
    Math.min(...[0, 1, 2, 3, 4].map((i) => {
      const a = i * step;
      // 望塔街的視線更寬，花木都不擋孤塔。
      return x * sin(a) - z * cos(a) > 0 ? Math.abs(x * cos(a) + z * sin(a)) - (i === 1 ? 5 : 0) : 99;
    }));
  const housing = (x, z) =>
    z < -11 && ((x > -39.5 && x < 0) || (x >= 0 && x < Math.max(20, 38 - (z + 14) * 0.47) && z > -112));
  const free = (x, z, r) =>
    lateral(x, z) > 5.4 + r && !housing(x, z) && !keep.some(([u, v, s]) => Math.hypot(x - u, z - v) < s + r);
  const shadows = [];
  const shade = (x, z, w, d = w, ry = 0) => shadows.push(pose(x, FLOOR + 0.012, z, w, 1, d, ry));

  // 花圃。石緣、銅條、泥土，種兩層花，各段花色略有不同。
  function plot(line, tones, width = 1.75) {
    let last = null;
    const end = (x, z) => {
      b.b(marble, 0xf1d8af, x, FLOOR + 0.27, z, 0.74, 0.54, 0.74, pi / 4);
      b.b(marble, 0xffe9c4, x, FLOOR + 0.56, z, 0.86, 0.09, 0.86, pi / 4);
      const m = pose(x, FLOOR + 1.06, z, 1, 1, 1, rand() * tau);
      b.put(topiary.leaf, vineMat, pick(greens), m);
      b.put(topiary.deep, vineMat, 0x3f6a2c, m);
      b.put(topiary.bloom, blossomMat, tones[0], m);
      b.add(ball, matte, 0x35522a, x, FLOOR + 1.06, z, 0.42, 0.42, 0.42);
      block(x, z, 0.7);
    };
    for (let i = 0; i + 1 < line.length; i++) {
      const [x0, z0] = line[i],
        [x1, z1] = line[i + 1],
        x = (x0 + x1) / 2,
        z = (z0 + z1) / 2,
        r = Math.hypot(x, z);
      const open = !free(x, z, width / 2 + 0.25) || Math.abs(r - 46) < 2.4 || Math.abs(r - 82) < 2.6;
      if (open) {
        if (last) end(...last);
        last = null;
        continue;
      }
      if (!last) end(x0, z0);
      last = [x1, z1];
      const long = Math.hypot(x1 - x0, z1 - z0),
        ry = Math.atan2(-(z1 - z0), x1 - x0),
        nx = sin(ry),
        nz = cos(ry);
      for (const s of [-1, 1]) {
        const k = (s * (width - 0.26)) / 2;
        b.b(marble, [0xf6d6ad, 0xe9caa2, 0xffe3bb][i % 3], x + nx * k, FLOOR + 0.17, z + nz * k, long + 0.1, 0.34, 0.26, ry);
        b.b(marble, 0xffe9c4, x + nx * k, FLOOR + 0.375, z + nz * k, long + 0.13, 0.075, 0.35, ry);
        b.b(metal, brass, x + nx * (k + s * 0.136), FLOOR + 0.25, z + nz * (k + s * 0.136), long, 0.03, 0.014, ry);
      }
      b.b(matte, 0x54382a, x, FLOOR + 0.16, z, long + 0.02, 0.3, width - 0.5, ry);
      const kind = bed[i % 2],
        m = pose(x, FLOOR + 0.28, z, (long * between(0.92, 1.08)) / 1.2, between(0.85, 1.2), width / 1.62, ry + (rand() < 0.5 ? pi : 0));
      b.put(kind.leaf, vineMat, pick(greens), m);
      b.put(kind.bloom, blossomMat, rand() < 0.68 ? tones[0] : pick(tones), m);
      block(x, z, width / 2 + 0.12);
    }
    if (last) end(...last);
  }
  petals.forEach(({ a, r0, r1, w }, i) => {
    for (const s of [-1, 1]) {
      const fine = Array.from({ length: 240 }, (_, k) => {
        const t = 0.03 + (0.95 * k) / 239,
          [x, , z] = point(a, r0 + (r1 - r0) * t, s * w * sin(pi * t ** 0.86) ** 0.92);
        return [x, z];
      });
      const line = [fine[0]];
      for (const q of fine) if (Math.hypot(q[0] - line.at(-1)[0], q[1] - line.at(-1)[1]) >= 1.2) line.push(q);
      plot(line, hues[i]);
    }
  });
  // 噴泉和日晷外圍再圍一圈，留四個入口。
  const circle = (x, z, r, tones, gates, turn = 0) => {
    const n = Math.round((tau * r) / 1.2);
    for (let g = 0; g < gates; g++) {
      const from = (tau * g) / gates + turn + 1.5 / r,
        to = (tau * (g + 1)) / gates + turn - 1.5 / r,
        m = Math.round(n / gates);
      plotRing(
        Array.from({ length: m + 1 }, (_, k) => {
          const a = from + ((to - from) * k) / m;
          return [x + r * sin(a), z + r * cos(a)];
        }),
        tones,
      );
    }
  };
  const plotRing = (line, tones) => {
    const own = keep.splice(0);
    keep.push(...own.filter(([, , s]) => s < 4));
    plot(line, tones, 1.35);
    keep.splice(0, keep.length, ...own);
  };
  circle(spots.fountains[0].x, spots.fountains[0].z, 8.4, hues[2], 4);
  circle(spots.fountains[1].x, spots.fountains[1].z, 8.4, hues[1], 4, 0.3);
  circle(spots.sundials[0].x, spots.sundials[0].z, 6, hues[3], 3, 0.4);

  // 行道樹。木、火、土三條街兩側成排，樹下圍石座和矮花。
  const wood3 = [arbor(7.4, 0, false), arbor(6.8, 3, false), arbor(7.1, 2, false), arbor(6.9, 1, true)];
  const grow = (x, z, kind, s = 1) => {
    if (!free(x, z, 0.9)) return;
    const m = pose(x, FLOOR - 0.02, z, s, s, s, rand() * tau);
    for (const q of wood3[kind]) b.put(q.geo, q.mat, q.tone, m);
    for (let k = 0; k < 10; k++) {
      const a = (tau * k) / 10;
      b.b(marble, k % 2 ? 0xf6d6ad : 0xe9caa2, x + 1.02 * sin(a), FLOOR + 0.2, z + 1.02 * cos(a), 0.64, 0.4, 0.28, a);
      b.b(marble, 0xffe9c4, x + 1.02 * sin(a), FLOOR + 0.43, z + 1.02 * cos(a), 0.69, 0.08, 0.38, a);
    }
    b.add(round, matte, 0x54382a, x, FLOOR + 0.17, z, 0.95, 0.34, 0.95);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + rand(),
        q = pose(x + 0.42 * sin(a), FLOOR + 0.22, z + 0.42 * cos(a), 0.62, 0.6, 0.62, a);
      b.put(bed[k % 2].leaf, vineMat, pick(greens), q);
      b.put(bed[k % 2].bloom, blossomMat, kind === 3 ? 0xffd3e2 : [0xffffff, 0xfff0b8, 0xffc470][k], q);
    }
    block(x, z, 1.3);
    shade(x + 1.6, z - 1.1, 5.4 * s, 4.4 * s, 0.6);
  };
  for (const [i, kinds] of [[2, [0, 1]], [3, [2, 0]], [4, [3, 3]]])
    for (let k = 0; k < 6; k++)
      for (const s of [-1, 1]) {
        const [x, , z] = point(i * step, 33 + k * 13.6, s * 8.4);
        grow(x, z, kinds[(k + (s > 0)) % 2], between(0.92, 1.1));
      }
  // 花瓣裡的樹蔭，讓涼亭和水井附近有層次。
  for (const [i, r, x, kind] of [
    [1, 62, -9, 3], [1, 68, 9.5, 1], [1, 88, -5, 3], [2, 66, 9, 0], [2, 74, 15, 3], [2, 76, -4, 1],
    [2, 92, -8, 3], [3, 58, 11, 2], [3, 60, -13, 2], [3, 86, 9, 0], [3, 88, -7, 2], [4, 70, 0, 3], [0, 78, 0, 1], [0, 62, 0, 0],
  ]) {
    const [u, , v] = point(petals[i].a, r, x);
    grow(u, v, kind, between(0.95, 1.15));
  }

  const stand = (proto, a, r, x, ry, swap, reach) => {
    const [u, , v] = point(a, r, x);
    if (!free(u, v, 0.8)) return;
    const face = -a + ry;
    b.stamp(proto, pose(u, FLOOR, v, 1, 1, 1, face), swap);
    for (const [bx, r2] of reach) block(u + bx * cos(face), v - bx * sin(face), r2);
    return [u, v, face];
  };
  const tints = (i) => ({ main: hues[i][0], soft: hues[i][1] });
  // 花瓣兩端的花藤拱門，正對轉移門，框住裡面的噴泉、涼亭。
  const gateway = archway(drape);
  petals.forEach(({ a, r0, r1 }, i) => {
    for (const r of [r0 + 0.5, r1 - 1]) {
      const at = stand(gateway, a, r, 0, 0, tints(i), [[-1.9, 0.75], [1.9, 0.75]]);
      if (at) shade(at[0], at[1], 5.4, 2.6, at[2]);
    }
  });
  // 花架長廊，在較遠的一端給人坐下休息的地方。
  const walk = pergola(drape);
  for (const [i, r, x, ry] of [[2, 88, 0, 0], [3, 90, 3, 0], [1, 92, 4, 0], [2, 62, 13.5, pi / 2], [4, 92, 0, 0], [0, 92, 0, 0]]) {
    const at = stand(walk, petals[i].a, r, x, ry, tints(i), [-4.4, -2.9, -1.4, 0, 1.4, 2.9, 4.4].map((q) => [q, 1.6]));
    if (!at) continue;
    shade(at[0], at[1], 11.4, 4.4, at[2]);
    spill(glow, at[0], FLOOR + 0.05, at[1], 4.4);
  }
  // 木街、火街和土街兩側的市集。
  const wares = [
    booth(fruit([0xd9532e, 0xf0a42e, 0x7d9a35, 0xc23b3b])),
    booth(rolls([0xb8503a, 0x3f7f86, 0xe0b45a, 0x7a5a94])),
    booth(pots([0xffffff, 0xff9bc0, 0xffd65e, 0xbfa0ff])),
    booth(fruit([0xe8c27a, 0xb9783c, 0xf0dca8, 0x9a5a2c])),
  ];
  for (const [i, tone] of [[2, 0x5f9a52], [3, 0xc8552b], [4, 0xb07a45]])
    for (let k = 0; k < 4; k++)
      for (const s of [-1, 1]) {
        const at = stand(wares[(k + i + (s > 0)) % 4], i * step, 66.5 + k * 6.8 + (k > 1 ? 6.8 : 0), s * 12.7, s > 0 ? -pi / 2 : pi / 2, { [CLOTH]: k % 2 ? 0xe0a246 : tone }, [[-1.1, 1.2], [0, 1.3], [1.1, 1.2]]);
        if (!at) continue;
        shade(at[0], at[1], 4.6, 3.6, at[2]);
        spill(glow, at[0], FLOOR + 0.05, at[1], 3);
      }

  // 五行旗柱。每條街的入口一對、城街一端一對，抬頭就知道這條路通往哪個世界。
  const { mat: cloth, flags } = pennons();
  for (let i = 0; i < 5; i++)
    for (const [r, x] of i === 0 ? [[19.6, 5.7]] : i === 1 ? [[27, 11.4], [104, 11]] : [[27.5, 6.6], [106, 9.4]])
      for (const s of [-1, 1]) {
        const a = i * step,
          [u, , v] = point(a, r, s * x),
          y = FLOOR;
        b.b(marble, 0xf1d8af, u, y + 0.24, v, 0.86, 0.48, 0.86, -a);
        b.b(marble, 0xffe9c4, u, y + 0.52, v, 1, 0.1, 1, -a);
        b.add(post, metal, iron, u, y + 3.1, v, 0.075, 5.2, 0.075);
        for (const h of [0.64, 2, 5.55]) b.add(post, metal, brass, u, y + h, v, 0.13, 0.1, 0.13);
        b.add(ball, metal, brass, u, y + 5.88, v, 0.17, 0.2, 0.17);
        b.add(post, bronze, brass, u, y + 5.28, v, 0.045, 1.5, 0.045, -a, 0, pi / 2);
        for (const k of [-1, 1]) b.add(ball, metal, brass, u + k * 0.76 * cos(a), y + 5.28, v + k * 0.76 * sin(a), 0.075, 0.075, 0.075);
        b.put(flags[i], cloth, 0xffffff, pose(u - 0.1 * sin(a), y + 5.24, v + 0.1 * cos(a), 1.22, 2.9, 1, -a));
        block(u, v, 0.75);
        shade(u, v, 1.7);
      }

  // 橫跨市集的彩旗，兩端綁在燈柱上。
  const flag = new T.BufferGeometry();
  flag.setAttribute('position', new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0, -1, 0], 3));
  flag.setAttribute('uv', new T.Float32BufferAttribute([0, 1, 1, 1, 0.5, 0], 2));
  flag.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  flag.setIndex([0, 1, 2, 0, 2, 1]);
  for (const i of [2, 3, 4])
    for (const r of [70.2, 86.4]) {
      const a = i * step,
        reach = 10.4;
      for (const s of [-1, 1]) {
        const [u, , v] = point(a, r, s * reach);
        b.b(marble, 0xf1d8af, u, FLOOR + 0.2, v, 0.6, 0.4, 0.6, -a);
        b.add(post, metal, iron, u, FLOOR + 2.6, v, 0.06, 4.8, 0.06);
        b.add(ball, metal, brass, u, FLOOR + 5.08, v, 0.13, 0.15, 0.13);
        lamp(b, u, FLOOR + 3.9, v, 0.72);
        block(u, v, 0.55);
        shade(u, v, 1.3);
      }
      const n = 34;
      let before = null;
      for (let k = 0; k <= n; k++) {
        const x = reach * ((2 * k) / n - 1),
          [u, , v] = point(a, r, x),
          y = FLOOR + 4.85 - 0.95 * (1 - (x / reach) ** 2);
        if (before) b.beam(matte, 0x6a4a30, before, [u, y, v], 0.022);
        before = [u, y, v];
        if (k && k < n) b.put(flag, matte, hues[k % 5][k % 5 === 2 ? 1 : 0], pose(u, y - 0.01, v, 0.42, 0.46, 1, -a, 0.12 * sin(k * 1.7)));
      }
    }
  b.finish(parent);
  glow.finish(parent, false);

  // 樹蔭和棚架腳下的柔和陰影。超出日照陰影範圍的地方也有落地感。
  const soft = canvas(64, (c, n) => {
    const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    g.addColorStop(0, '#000');
    g.addColorStop(0.55, '#00000080');
    g.addColorStop(1, '#0000');
    c.fillStyle = g;
    c.fillRect(0, 0, n, n);
  });
  const under = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-pi / 2),
    new T.MeshBasicMaterial({ map: soft, color: 0x2a1708, transparent: true, opacity: 0.4, depthWrite: false }),
    shadows.length,
  );
  shadows.forEach((m, i) => under.setMatrixAt(i, m));
  parent.add(under);
  return solid;
}
