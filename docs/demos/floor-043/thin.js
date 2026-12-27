// 全塔共用的怪物模型每隻十幾萬面，一座橋上同時有五隻。載入以後先併成較少的面，再綁骨架。
// 空間切成小格，同一格裡朝向相近、貼圖位置也相近的頂點併成一個。同一格共用一個位置，接縫不會裂開。
import { T } from './kit.js';

const { floor, abs } = Math;
export function thin(source, cell = 0.012) {
  const out = new T.Group(),
    v = new T.Vector3(),
    m3 = new T.Matrix3();
  source.updateMatrixWorld(true);
  source.traverse((o) => {
    if (!o.isMesh) return;
    const { position: p, normal: n, uv } = o.geometry.attributes,
      idx = o.geometry.index.array,
      of = new Uint32Array(p.count),
      seat = new Uint32Array(p.count),
      spots = new Map(),
      kinds = new Map(),
      at = [],
      made = [];
    m3.getNormalMatrix(o.matrixWorld);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      const { x, y, z } = v,
        k = (floor(x / cell) + 512) * 1048576 + (floor(y / cell) + 512) * 1024 + floor(z / cell) + 512;
      let s = spots.get(k);
      if (s === undefined) (spots.set(k, (s = at.length)), at.push([0, 0, 0, 0]));
      const a = at[s];
      ((a[0] += x), (a[1] += y), (a[2] += z), a[3]++);
      seat[i] = s;
      v.fromBufferAttribute(n, i).applyMatrix3(m3).normalize();
      const [ax, ay, az] = [abs(v.x), abs(v.y), abs(v.z)],
        side = ax > ay && ax > az ? +(v.x > 0) : ay > az ? 2 + +(v.y > 0) : 4 + +(v.z > 0),
        U = uv.getX(i),
        V = uv.getY(i),
        q = (s * 6 + side) * 4096 + (floor(U * 64) & 63) * 64 + (floor(V * 64) & 63);
      let w = kinds.get(q);
      if (w === undefined) (kinds.set(q, (w = made.length)), made.push([s, 0, 0, 0, 0, 0, 0]));
      const c = made[w];
      ((c[1] += v.x), (c[2] += v.y), (c[3] += v.z), (c[4] += U), (c[5] += V), c[6]++);
      of[i] = w;
    }
    const P = new Float32Array(made.length * 3),
      N = new Float32Array(made.length * 3),
      W = new Float32Array(made.length * 2),
      list = [];
    made.forEach(([s, x, y, z, a, b, k], i) => {
      const q = at[s];
      P.set([q[0] / q[3], q[1] / q[3], q[2] / q[3]], i * 3);
      v.set(x, y, z).normalize().toArray(N, i * 3);
      W.set([a / k, b / k], i * 2);
    });
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]];
      if (seat[a] !== seat[b] && seat[b] !== seat[c] && seat[a] !== seat[c]) list.push(of[a], of[b], of[c]);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(P, 3));
    geo.setAttribute('normal', new T.BufferAttribute(N, 3));
    geo.setAttribute('uv', new T.BufferAttribute(W, 2));
    geo.setIndex(list);
    out.add(new T.Mesh(geo, o.material));
  });
  return out;
}
