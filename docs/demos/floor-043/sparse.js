import { T } from './kit.js';
import { tiers } from './tiers.js';

// 枝葉與花簇的遠景版本。一簇由許多不相連的葉片組成，遠看時抽掉一部分，
// 留下的繞著自己的中心放大，遮住的面積大致不變，樹冠的疏密看不出差別。
const LEVELS = [
  { keep: 2, px: 17 },
  { keep: 4, px: 8 },
];
const done = new WeakMap();
// 頂點位置相同就算相連，找出每一片。
function islands(index, position) {
  const parent = new Map(),
    find = (k) => {
      while (parent.get(k) !== k) k = parent.get(k);
      return k;
    },
    name = (i) => [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 2e4)).join();
  const names = [];
  for (let i = 0; i < index.length; i++) {
    const k = (names[i] = name(index[i]));
    if (!parent.has(k)) parent.set(k, k);
    if (i % 3) parent.set(find(k), find(names[i - (i % 3)]));
  }
  const parts = new Map();
  for (let i = 0; i < index.length; i += 3) {
    const root = find(names[i]);
    if (!parts.has(root)) parts.set(root, []);
    parts.get(root).push(index[i], index[i + 1], index[i + 2]);
  }
  return [...parts.values()];
}
function thin(geo, parts, keep) {
  const kept = parts.filter((_, i) => i % keep === 0),
    grow = Math.sqrt(parts.length / kept.length) * 0.96,
    order = kept.flat(),
    fresh = new Map(),
    index = [],
    out = new T.BufferGeometry();
  for (const i of order) {
    if (!fresh.has(i)) fresh.set(i, fresh.size);
    index.push(fresh.get(i));
  }
  for (const [key, from] of Object.entries(geo.attributes)) {
    const size = from.itemSize,
      to = new from.array.constructor(fresh.size * size);
    for (const [i, n] of fresh) for (let k = 0; k < size; k++) to[n * size + k] = from.array[i * size + k];
    out.setAttribute(key, new T.BufferAttribute(to, size, from.normalized));
  }
  const place = out.attributes.position;
  for (const part of kept) {
    const own = [...new Set(part)].map((i) => fresh.get(i)),
      mid = [0, 1, 2].map((k) => own.reduce((sum, n) => sum + place.array[n * 3 + k], 0) / own.length);
    for (const n of own) for (let k = 0; k < 3; k++) place.array[n * 3 + k] = mid[k] + (place.array[n * 3 + k] - mid[k]) * grow;
  }
  out.setIndex(index);
  out.boundingSphere = geo.boundingSphere;
  return out;
}
// 弧面卡片是一張格子。遠看時隔幾格取一點，頂點仍用同一份，只換索引。
function card(geo) {
  const { count } = geo.attributes.position,
    side = Math.sqrt(count),
    index = geo.index?.array;
  if (!index || side % 1 || side < 4 || index.length !== 6 * (side - 1) ** 2) return [];
  if (index[0] !== 0 || index[1] !== side || index[2] !== 1) return [];
  const every = (step) => {
    const out = new T.BufferGeometry(),
      list = [];
    Object.assign(out.attributes, geo.attributes);
    for (let y = 0; y + step < side; y += step)
      for (let x = 0; x + step < side; x += step) {
        const a = y * side + x,
          b = a + step * side;
        list.push(a, b, a + step, b, b + step, a + step);
      }
    out.setIndex(list);
    out.boundingSphere = geo.boundingSphere;
    return out;
  };
  const cells = side - 1,
    levels = [{ geo: every(cells), px: 8 }];
  if (cells % 2 === 0) levels.push({ geo: every(cells / 2), px: 17 });
  return levels;
}
// 由遠到近排列，第一個符合的就是要用的。不是枝葉時回傳空清單。
export function sparse(geo, material) {
  const { position } = geo.attributes;
  if (done.has(position)) return done.get(position);
  let levels = [];
  const flat = material.side === T.DoubleSide ? card(geo) : [];
  if (flat.length) levels = flat;
  else if (material.side === T.DoubleSide && !position.isInterleavedBufferAttribute && !geo.groups.length) {
    const index = geo.index ? geo.index.array : Array.from({ length: position.count }, (_, i) => i),
      parts = index.length <= 900 ? islands(index, position) : [];
    levels = LEVELS.filter(({ keep }) => parts.length >= keep * 3)
      .map(({ keep, px }) => ({ geo: thin(geo, parts, keep), px }))
      .reverse();
  }
  done.set(position, levels);
  return levels;
}

// 硬邊的擺設和建築構件。背景執行緒做好的先登記在這裡，其餘第一次用到時才算。
export const ladders = new WeakMap();
const built = new WeakMap();
// 已經算好，或根本不必算。
export const laddered = (geo) => {
  const { position } = geo.attributes,
    size = (geo.index ?? position).count;
  return ladders.has(position) || size < 60 || size > 12000;
};
export function ladder(geo) {
  const { position, normal } = geo.attributes,
    size = (geo.index ?? position).count;
  if (!ladders.has(position)) {
    const own = size >= 60 && size <= 12000 && !position.isInterleavedBufferAttribute && position.array instanceof Float32Array,
      { center, radius } = geo.boundingSphere;
    ladders.set(
      position,
      own
        ? tiers(
            {
              position: position.array,
              normal: normal && !normal.isInterleavedBufferAttribute ? normal.array : null,
              stride: normal?.itemSize ?? 3,
              index: geo.index ? geo.index.array : Uint32Array.from({ length: size }, (_, i) => i),
            },
            radius,
            center.toArray(),
          )
        : [],
    );
  }
  // 同一份頂點可能已有較省的面，只換上確實更省的。
  const key = geo.index ?? position;
  if (!built.has(key))
    built.set(
      key,
      ladders
        .get(position)
        .filter(({ index }) => index.length < size * 0.75)
        .map((level) => {
          level.geo ??= Object.assign(new T.BufferGeometry(), { boundingSphere: geo.boundingSphere, boundingBox: geo.boundingBox });
          if (!level.geo.index) {
            Object.assign(level.geo.attributes, geo.attributes);
            level.geo.setIndex(level.index.BYTES_PER_ELEMENT ? new T.BufferAttribute(level.index, 1) : [...level.index]);
          }
          return level;
        }),
    );
  return built.get(key);
}
