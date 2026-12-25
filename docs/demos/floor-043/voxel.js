import * as T from '../floor-041/three.module.min.js';
import { random } from './chance.js';
import { NX, NY, NZ, slice, march, refine } from './bounce.js';

// 間接光的取樣部分。整段在背景執行緒執行，走動時主執行緒不必停下來算。
// 這裡留著一份場景的鏡像，形狀和擺放只在第一次或變動時送來，之後只送編號。
// 矩陣最多把長度放大幾倍。取寬鬆的上限，斜切和外層縮放也不會低估。
const stretch = ({ elements: e }) =>
  Math.hypot(e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]);
// 逐件取樣，每做一小批就交還控制權。背景執行緒一口氣算完，備援時才在空檔慢慢算。
function* raster(list, toCell) {
  const cells = new Uint32Array(slice * NZ),
    world = new T.Matrix4(),
    m = new T.Matrix4();
  const col = new T.Color(),
    tmp = new T.Vector3(),
    bounds = new T.Box3(),
    limit = new T.Box3(new T.Vector3(), new T.Vector3(NX, NY, NZ));
  const pts = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  const rng = random(271);
  function triangle(a, b, c, rgb) {
    const ux = b.x - a.x,
      uy = b.y - a.y,
      uz = b.z - a.z;
    const vx = c.x - a.x,
      vy = c.y - a.y,
      vz = c.z - a.z;
    let nx = Math.abs(uy * vz - uz * vy),
      ny = Math.abs(uz * vx - ux * vz),
      nz = Math.abs(ux * vy - uy * vx);
    const max = Math.max(nx, ny, nz);
    if (max < 0.24) return;
    const w = max === nx ? 'x' : max === ny ? 'y' : 'z',
      u = w === 'x' ? 'y' : 'x',
      v = w === 'z' ? 'y' : 'z';
    const strideX = u === 'x' ? 1 : NX,
      strideY = v === 'z' ? slice : NX,
      strideZ = w === 'z' ? slice : w === 'x' ? 1 : NX;
    const u0 = Math.max(0, Math.floor(Math.min(a[u], b[u], c[u]))),
      u1 = Math.min(u === 'x' ? NX : NY, Math.ceil(Math.max(a[u], b[u], c[u])));
    const v0 = Math.max(0, Math.floor(Math.min(a[v], b[v], c[v]))),
      v1 = Math.min(v === 'z' ? NZ : NY, Math.ceil(Math.max(a[v], b[v], c[v])));
    const bu = b[u] - a[u],
      bv = b[v] - a[v],
      cu = c[u] - a[u],
      cv = c[v] - a[v],
      rec = 1 / (bu * cv - bv * cu);
    for (let j = v0; j < v1; j++)
      for (let i = u0; i < u1; i++) {
        const x = i + 0.5 - a[u],
          y = j + 0.5 - a[v],
          s = (x * cv - y * cu) * rec,
          t = (bu * y - bv * x) * rec;
        if (s < -0.001 || t < -0.001 || s + t > 1.001) continue;
        const k = Math.floor(a[w] + s * (b[w] - a[w]) + t * (c[w] - a[w]));
        if (k >= 0 && k < (w === 'x' ? NX : w === 'y' ? NY : NZ))
          cells[i * strideX + j * strideY + k * strideZ] = rgb;
      }
  }
  const near = new T.Sphere(),
    zone = new T.Box3();
  // 範圍框轉回全場座標，明顯在外面的先略過。
  zone.copy(limit).applyMatrix4(new T.Matrix4().copy(toCell).invert());
  let work = 0;
  for (const o of list) {
    const { geo, mat, ember, leaf } = o,
      { index } = geo,
      attr = geo.attributes.position,
      { center, radius } = geo.boundingSphere;
    world.multiplyMatrices(toCell, o.matrixWorld);
    for (let it = 0, n = o.matrix ? o.count : 1; it < n; it++) {
      if (++work % 400 === 0) yield;
      if (o.matrix) {
        m.fromArray(o.matrix, it * 16);
        const grown = stretch(m) * stretch(o.matrixWorld);
        near.center.copy(center).applyMatrix4(m).applyMatrix4(o.matrixWorld);
        near.radius = radius * grown * 1.01 + 0.05;
        if (!zone.intersectsSphere(near)) continue;
        m.premultiply(world);
      } else m.copy(world);
      bounds.copy(geo.boundingBox).applyMatrix4(m);
      if (!bounds.intersectsBox(limit)) continue;
      bounds.getSize(tmp);
      if (tmp.x * tmp.y + tmp.y * tmp.z + tmp.z * tmp.x < 0.76) continue;
      if (o.color) {
        col.fromArray(o.color, it * 3);
        col.multiply(mat.color);
      } else if (ember) col.set(0xff5310);
      else col.copy(mat.color);
      const k = ember ? 230 : 255 * (mat.map ? 0.62 : 0.78) * (1 - 0.77 * (mat.metalness || 0));
      let pack =
        (ember ? 0x2000000 : 0x1000000) |
        (Math.min(249, col.r * k) << 16) |
        (Math.min(249, col.g * k) << 8) |
        Math.min(249, col.b * k);
      if (leaf) {
        if (rng() < 0.46) {
          bounds.getCenter(tmp).floor();
          if (tmp.x >= 0 && tmp.x < NX && tmp.y >= 0 && tmp.y < NY && tmp.z >= 0 && tmp.z < NZ)
            cells[tmp.x + tmp.y * NX + tmp.z * slice] = pack;
        }
        continue;
      }
      const count = index ? index.count : attr.count;
      work += count >> 4;
      for (let j = 0; j < count; j += 3) {
        for (let p = 0; p < 3; p++)
          pts[p].fromBufferAttribute(attr, index ? index.array[j + p] : j + p).applyMatrix4(m);
        if (geo.attributes.color && !o.matrix && !ember) {
          const a = index ? index.array[j] : j;
          col.fromBufferAttribute(geo.attributes.color, a);
          pack =
            0x1000000 |
            (Math.min(239, col.r * k) << 16) |
            (Math.min(239, col.g * k) << 8) |
            Math.min(239, col.b * k);
        }
        triangle(pts[0], pts[1], pts[2], pack);
      }
    }
  }
  return cells;
}

// 場景的鏡像。geos 和 items 以編號存放，drop 列出已經不用的。
export function mirror() {
  const geos = new Map(),
    items = new Map(),
    attribute = ({ array, size, unit }) => new T.BufferAttribute(array, size, unit);
  function learn({ shapes, things, drop }) {
    for (const id of drop) geos.delete(id);
    for (const { id, position, color, index, box, ball } of shapes) {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', attribute(position));
      if (color) geo.setAttribute('color', attribute(color));
      if (index) geo.setIndex(attribute(index));
      if (box) geo.boundingBox = new T.Box3(new T.Vector3(...box.slice(0, 3)), new T.Vector3(...box.slice(3)));
      else geo.computeBoundingBox();
      if (ball) geo.boundingSphere = new T.Sphere(new T.Vector3(...ball), ball[3]);
      else geo.computeBoundingSphere();
      geos.set(id, geo);
    }
    for (const o of things) {
      o.matrixWorld = new T.Matrix4().fromArray(o.world);
      o.mat.color = new T.Color().setRGB(...o.mat.tint);
      items.set(o.id, o);
    }
  }
  function* sample({ ids, toCell, ...news }) {
    learn(news);
    const list = [];
    const alive = new Set(ids);
    for (const id of items.keys()) if (!alive.has(id)) items.delete(id);
    for (const id of ids) {
      const o = items.get(id);
      o.geo = geos.get(o.shape);
      list.push(o);
    }
    return yield* raster(list, new T.Matrix4().fromArray(toCell));
  }
  return sample;
}
// 一口氣做完。
const whole = (job) => {
  let step;
  do step = job.next();
  while (!step.done);
  return step.value;
};
// 有光源資料就連同追蹤一起算完，否則只交回體素。
export function solver() {
  const sample = mirror();
  return ({ lit, ...news }) => {
    const cells = whole(sample(news));
    return lit ? refine(cells, march({ cells, ...lit })) : cells;
  };
}
