import { forge, names } from './forge.js';
import { herd } from './herd.js';
import { SLOTS } from './slots.js';
import { tiers } from './tiers.js';

// 一件擺設原本有五到二十四個零件，各用一套材質，各畫一次，影子又各畫一次。
// 這裡把同一件的零件併成一份頂點：貼圖疊成陣列，每個零件的顏色、粗糙度和漆面記在一張小表，
// 頂點帶著零件編號去查。畫一次就是整件。全程在背景執行緒完成。
// 玻璃、發光、雙面和帶法線貼圖的零件照原樣另外畫。
const REPEAT = 1000,
  // 成組的小零件（鉚釘、葉片）攤平後不超過這個面數，才併進整件。
  FLAT = 9000;
const zero = (v) => !v || v.every((n) => n === 0);
// 八位元四色頻的圖才能疊進陣列。
const pixels = ({ width, height, data }) => data?.BYTES_PER_ELEMENT === 1 && data.length === width * height * 4;
function plain(m, textures, images) {
  const { values: v, maps, colors } = m;
  if (!['MeshStandardMaterial', 'MeshPhysicalMaterial'].includes(m.type)) return false;
  if (v.transparent || v.side || v.alphaTest || v._transmission > 0.3 || (v.opacity ?? 1) < 1 || !zero(colors.emissive)) return false;
  if (Object.keys(maps).some((k) => !['map', 'bumpMap', 'roughnessMap'].includes(k))) return false;
  const used = Object.values(maps).map((i) => textures[i]);
  return used.every(
    (t) =>
      pixels(images[t.image]) &&
      t.values.wrapS === REPEAT &&
      t.values.wrapT === REPEAT &&
      !t.values.rotation &&
      !t.values.channel &&
      t.repeat.join() === used[0].repeat.join() &&
      t.offset.join() === used[0].offset.join(),
  );
}
// 尺寸不同的圖放大到同一層的大小，雙線性內插，邊緣接回另一側。
function fit({ width, height, data }, size) {
  if (width === size && height === size) return data;
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = ((y + 0.5) * height) / size - 0.5,
      y0 = Math.floor(v),
      fy = v - y0,
      a = ((y0 + height) % height) * width,
      b = ((y0 + 1) % height) * width;
    for (let x = 0; x < size; x++) {
      const u = ((x + 0.5) * width) / size - 0.5,
        x0 = Math.floor(u),
        fx = u - x0,
        l = (x0 + width) % width,
        r = (x0 + 1) % width;
      for (let k = 0; k < 4; k++)
        out[(y * size + x) * 4 + k] =
          (data[(a + l) * 4 + k] * (1 - fx) + data[(a + r) * 4 + k] * fx) * (1 - fy) +
          (data[(b + l) * 4 + k] * (1 - fx) + data[(b + r) * 4 + k] * fx) * fy +
          0.5;
    }
  }
  return out;
}
const corners = (geo) => (geo.index ? geo.index.length : geo.attributes.position.array.length / 3);

export function fuse(made) {
  const { parts, instanced, materials, textures, images } = made,
    pieces = [];
  const sizeOf = (m) => Math.max(0, ...Object.values(m.maps).map((i) => images[textures[i].image].width));
  const largest = Math.max(256, ...materials.map(sizeOf));
  const join = (q, slot, copies) => {
    const m = materials[q.mat];
    if (!q.geo.attributes.normal || !plain(m, textures, images)) return false;
    if (Object.keys(m.maps).length && !q.geo.attributes.uv) return false;
    if (q.geo.groups?.length || (corners(q.geo) / 3) * copies > (copies > 1 ? FLAT : 1e6)) return false;
    pieces.push({ q, slot, copies, m, size: Object.keys(m.maps).length ? Math.max(256, sizeOf(m)) : largest });
    return true;
  };
  const restParts = parts.map((q, i) => ({ ...q, slot: i })).filter((q) => !join(q, q.slot, 1)),
    restInstanced = instanced.map((q, i) => ({ ...q, slot: parts.length + i })).filter((q) => !join(q, q.slot, q.count));
  const sets = [];
  for (const size of new Set(pieces.map((p) => p.size))) {
    const all = pieces.filter((p) => p.size === size),
      kinds = [...new Set(all.map((p) => p.q.mat))];
    for (let from = 0; from < kinds.length; from += SLOTS) {
      const mats = kinds.slice(from, from + SLOTS);
      sets.push(assemble(all.filter((p) => mats.includes(p.q.mat)), mats, size));
    }
  }
  function assemble(list, mats, size) {
    const skins = [],
      reliefs = [],
      looks = new Float32Array(SLOTS * 12);
    let smooth = 1;
    mats.forEach((id, i) => {
      const { maps, values: v, colors } = materials[id],
        pic = (k) => (k in maps ? textures[maps[k]].image : -1),
        layer = (stack, key) => (stack.includes(key) ? stack.indexOf(key) : stack.push(key) - 1);
      for (const t of Object.values(maps)) smooth = Math.max(smooth, textures[t].values.anisotropy ?? 1);
      const relief = pic('bumpMap') + ',' + pic('roughnessMap');
      looks.set(
        [
          ...(colors.color ?? [1, 1, 1]),
          'bumpMap' in maps ? v.bumpScale ?? 1 : 0,
          v.roughness ?? 1,
          v.metalness ?? 0,
          v._clearcoat ?? 0,
          v.clearcoatRoughness ?? 0,
          'map' in maps ? layer(skins, pic('map')) : -1,
          relief === '-1,-1' ? -1 : layer(reliefs, relief),
          0,
          0,
        ],
        i * 12,
      );
    });
    // 凹凸和粗糙度各只用一個色頻，併成一張。
    const area = size * size * 4,
      skin = new Uint8Array(Math.max(1, skins.length) * area),
      relief = new Uint8Array(Math.max(1, reliefs.length) * area);
    skins.forEach((id, i) => skin.set(fit(images[id], size), i * area));
    reliefs.forEach((key, i) => {
      const [bump, rough] = key.split(',').map((id) => (id < 0 ? null : fit(images[id], size)));
      for (let k = 0; k < area; k += 4) {
        relief[i * area + k] = bump ? bump[k] : 128;
        relief[i * area + k + 1] = rough ? rough[k + 1] : 255;
        relief[i * area + k + 3] = 255;
      }
    });
    const vertices = list.reduce((n, p) => n + (p.q.geo.attributes.position.array.length / 3) * p.copies, 0),
      faces = list.reduce((n, p) => n + corners(p.q.geo) * p.copies, 0);
    const position = new Float32Array(vertices * 3),
      normal = new Int16Array(vertices * 4),
      skinAt = new Float32Array(vertices * 2),
      tint = new Uint16Array(vertices * 4),
      index = new Uint32Array(faces);
    let v = 0,
      f = 0;
    const pack = list.map(({ q, slot, copies, m }) => {
      const { position: p, normal: n, uv, color } = q.geo.attributes,
        count = p.array.length / 3,
        kind = mats.indexOf(q.mat),
        t = Object.values(m.maps)[0],
        [ru, rv] = t === undefined ? [1, 1] : textures[t].repeat,
        [ou, ov] = t === undefined ? [0, 0] : textures[t].offset,
        row = { slot, mat: q.mat, vertex: v, vertices: count, corner: f, corners: corners(q.geo), copies, casts: !!q.castShadow };
      const lo = [Infinity, Infinity, Infinity],
        hi = [-Infinity, -Infinity, -Infinity];
      for (let c = 0; c < copies; c++) {
        const e = copies === 1 && !q.arr ? null : times(q.rel, q.arr, c * 16);
        // 法線用逆轉置矩陣，等於各軸外積。
        const w = e && cofactor(e);
        for (let i = 0; i < count; i++) {
          let x = p.array[i * 3],
            y = p.array[i * 3 + 1],
            z = p.array[i * 3 + 2],
            a = n.array[i * 3],
            b = n.array[i * 3 + 1],
            d = n.array[i * 3 + 2];
          if (e) {
            [x, y, z] = [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
            [a, b, d] = [w[0] * a + w[3] * b + w[6] * d, w[1] * a + w[4] * b + w[7] * d, w[2] * a + w[5] * b + w[8] * d];
          }
          const s = 32767 / (Math.hypot(a, b, d) || 1),
            to = v + i;
          position.set([x, y, z], to * 3);
          normal.set([a * s, b * s, d * s], to * 4);
          if (uv) skinAt.set([uv.array[i * 2] * ru + ou, uv.array[i * 2 + 1] * rv + ov], to * 2);
          for (let k = 0; k < 3; k++) {
            const own = (m.values.vertexColors && color ? color.array[i * color.size + k] : 1) * (q.colorArr ? q.colorArr[c * 3 + k] : 1);
            tint[to * 4 + k] = Math.min(1, own) * 65535;
            const at = [x, y, z][k];
            lo[k] = Math.min(lo[k], at);
            hi[k] = Math.max(hi[k], at);
          }
          tint[to * 4 + 3] = kind;
        }
        // 鏡像過的零件正反面相反，換回來。
        const flip = e && w[0] * e[0] + w[1] * e[1] + w[2] * e[2] < 0;
        for (let i = 0; i < row.corners; i++) {
          const j = flip ? i - (i % 3) + (2 - (i % 3)) : i;
          index[f + i] = v + (q.geo.index ? q.geo.index[j] : j);
        }
        v += count;
        f += row.corners;
      }
      return { ...row, lo, hi, reach: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 };
    });
    const lo = [0, 1, 2].map((k) => Math.min(...pack.map((p) => p.lo[k]))),
      hi = [0, 1, 2].map((k) => Math.max(...pack.map((p) => p.hi[k]))),
      middle = lo.map((v, k) => (v + hi[k]) / 2),
      reach = Math.hypot(...lo.map((v, k) => hi[k] - v)) / 2;
    const ladder = tiers({ position, normal, stride: 4, sort: tint, sortStride: 4, index }, reach, middle).map(({ index: list, px }) => ({
      px,
      index: vertices < 65536 ? new Uint16Array(list) : new Uint32Array(list),
    }));
    return { ladder, size, smooth, looks, skin, relief, layers: [Math.max(1, skins.length), Math.max(1, reliefs.length)], position, normal, skinAt, tint, index, pack };
  }
  // 間接光仍按原來的零件取樣，只需要形狀、顏色和金屬度。
  const ghosts = pieces.map(({ q, slot, copies }) => ({
    slot,
    mat: q.mat,
    ...(q.arr ? { geo: { position: q.geo.attributes.position.array, index: q.geo.index }, arr: q.arr, rel: q.rel, count: copies, colorArr: q.colorArr } : {}),
  }));
  // 剩下的零件還用得到的貼圖才送回去。
  const needed = new Set([...restParts, ...restInstanced].flatMap((q) => Object.values(materials[q.mat].maps)));
  textures.forEach((t, i) => {
    if (!needed.has(i)) textures[i] = null;
  });
  const kept = new Set(textures.filter(Boolean).map((t) => t.image));
  return {
    parts: restParts,
    instanced: restInstanced,
    sets,
    ghosts,
    materials,
    textures,
    images: images.map((img, i) => (kept.has(i) ? img : null)),
    slots: parts.length,
  };
}
function times(a, b, at) {
  const o = new Float64Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[at + c * 4 + k];
  return o;
}
const cofactor = (e) => [
  e[5] * e[10] - e[6] * e[9], e[6] * e[8] - e[4] * e[10], e[4] * e[9] - e[5] * e[8],
  e[9] * e[2] - e[10] * e[1], e[10] * e[0] - e[8] * e[2], e[8] * e[1] - e[9] * e[0],
  e[1] * e[6] - e[2] * e[5], e[2] * e[4] - e[0] * e[6], e[0] * e[5] - e[1] * e[4],
];
// 小動物的零件要各自活動，不併。
export const craft = async (name) => (name in herd || !names.includes(name) ? forge(name) : fuse(await forge(name, true)));
