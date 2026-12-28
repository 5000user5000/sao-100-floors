import { T } from './kit.js';

// 圓柱和方塊縮到幾個像素粗細時的替身。截面積與原件相同，遠看不會變細，欄杆和窗櫺的疏密不變。
// 判斷用截面的粗細而不是全長，長欄杆也能換。同樣比例的共用同一個替身，不多佔繪製次數。
const PRISMS = [
    { sides: 3, px: 0.9 },
    { sides: 5, px: 3 },
  ],
  NUB = 1.5,
  SPECK = 1.8,
  made = new Map(),
  known = new WeakMap();
const once = (key, make) => {
  if (!made.has(key)) made.set(key, make());
  return made.get(key);
};
const near = (a, b) => Math.abs(a - b) < 1e-4;
function finish(position, normal, uv, index) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeBoundingSphere();
  return geo;
}
// low、high 是上下緣的半徑，lids 記有沒有封口。
function prism(sides, [y0, y1], low, high, lids) {
  const position = [],
    normal = [],
    uv = [],
    index = [],
    // 同面積的多邊形，外接圓要比原來的圓大一點。
    grow = Math.sqrt((2 * Math.PI) / (sides * Math.sin((2 * Math.PI) / sides))),
    slope = (low - high) / (y1 - y0),
    level = 1 / Math.hypot(1, slope);
  for (let i = 0; i <= sides; i++) {
    const a = ((i + 0.25) / sides) * Math.PI * 2,
      x = Math.sin(a),
      z = Math.cos(a);
    position.push(x * low * grow, y0, z * low * grow, x * high * grow, y1, z * high * grow);
    for (let k = 0; k < 2; k++) normal.push(x * level, slope * level, z * level);
    uv.push(i / sides, 0, i / sides, 1);
    if (i < sides) {
      const k = i * 2;
      index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  [
    [y0, low, -1],
    [y1, high, 1],
  ].forEach(([y, r, way], k) => {
    if (!lids[k] || r < 1e-4) return;
    const at = position.length / 3;
    for (let i = 0; i < sides; i++) {
      const a = ((i + 0.25) / sides) * Math.PI * 2;
      position.push(Math.sin(a) * r * grow, y, Math.cos(a) * r * grow);
      normal.push(0, way, 0);
      uv.push(Math.sin(a) / 2 + 0.5, Math.cos(a) / 2 + 0.5);
      if (i > 1) index.push(at, ...(way > 0 ? [at + i - 1, at + i] : [at + i, at + i - 1]));
    }
  });
  return finish(position, normal, uv, index);
}
// 八個角共用的方塊。頂點少三分之二，朝向取相鄰三面的平均。
function nub(lo, hi) {
  const position = [],
    normal = [],
    uv = [];
  for (let i = 0; i < 8; i++) {
    const s = [i & 1, (i >> 1) & 1, i >> 2];
    s.forEach((on, k) => (position.push(on ? hi[k] : lo[k]), normal.push((on ? 1 : -1) / Math.sqrt(3))));
    uv.push(s[0], s[1]);
  }
  return finish(position, normal, uv, [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5]);
}
export function proxies(geo) {
  const { position } = geo.attributes;
  if (known.has(position)) return known.get(position);
  const out = [];
  known.set(position, out);
  const corners = (geo.index ?? position).count;
  // 帶有其他頂點資料的形狀各有用處，不代換。
  if (position.isInterleavedBufferAttribute || corners > 400 || Object.keys(geo.attributes).some((k) => !['position', 'normal', 'uv', 'frame'].includes(k)))
    return out;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const { min, max } = geo.boundingBox,
    p = position.array,
    points = Array.from({ length: position.count }, (_, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]);
  if (corners === 36 && position.count === 24 && points.every((q) => q.every((v, k) => near(v, min.getComponent(k)) || near(v, max.getComponent(k))))) {
    const lo = min.toArray(),
      hi = max.toArray();
    out.push({ geo: once('nub' + [...lo, ...hi].map((v) => v.toFixed(3)), () => nub(lo, hi)), px: NUB, thin: true });
    return out;
  }
  if (corners < 60) return out;
  // 其他形狀縮到兩三個像素時換成方塊，表面積與原件相同。
  const speck = () => {
    const index = geo.index?.array ?? points.map((_, i) => i),
      a = new T.Vector3(),
      b = new T.Vector3(),
      c = new T.Vector3(),
      size = max.clone().sub(min);
    let area = 0;
    for (let i = 0; i < index.length; i += 3) {
      a.set(...points[index[i]]);
      b.set(...points[index[i + 1]]).sub(a);
      c.set(...points[index[i + 2]]).sub(a);
      area += b.cross(c).length() / 2;
    }
    const scale = Math.min(1, Math.sqrt(area / (2 * (size.x * size.y + size.y * size.z + size.z * size.x) || 1))),
      mid = [0, 1, 2].map((k) => (min.getComponent(k) + max.getComponent(k)) / 2),
      span = size.toArray().map((v) => (v / 2) * scale);
    out.push({ geo: nub(mid.map((v, k) => v - span[k]), mid.map((v, k) => v + span[k])), px: SPECK });
    return out;
  };
  // 圓柱、圓台和圓錐：點只落在上下兩圈或軸心上。
  if (!points.every((q) => near(q[1], min.y) || near(q[1], max.y))) return speck();
  const ring = [min.y, max.y].map((y) => Math.max(...points.filter((q) => near(q[1], y)).map((q) => Math.hypot(q[0], q[2]))));
  if (!points.every((q) => [0, ...ring].some((r) => near(Math.hypot(q[0], q[2]), r)))) return speck();
  const around = new Set(points.filter((q) => near(q[1], min.y) && !near(Math.hypot(q[0], q[2]), 0)).map((q) => Math.round(Math.atan2(q[0], q[2]) * 500)));
  if (around.size < 6) return speck();
  const { normal } = geo.attributes,
    lids = [min.y, max.y].map((y, k) => points.some((q, i) => near(q[1], y) && normal.getY(i) * (k ? 1 : -1) > 0.95)),
    key = [min.y, max.y, ...ring].map((v) => v.toFixed(3)).join() + lids;
  for (const { sides, px } of PRISMS)
    out.push({ geo: once(sides + ':' + key, () => prism(sides, [min.y, max.y], ...ring, lids)), px, thin: true });
  return out;
}
