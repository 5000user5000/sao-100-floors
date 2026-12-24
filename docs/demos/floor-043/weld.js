import { T } from './kit.js';

// 把完全相同的頂點合成一個，再用索引引用。三角形、法線與貼圖座標都不變，
// 顯示卡不必為相鄰三角形重算同一個頂點。
export function weld(geometry) {
  if (geometry.index || Object.keys(geometry.morphAttributes).length) return geometry;
  const attrs = Object.entries(geometry.attributes);
  if (attrs.some(([, a]) => a.isInterleavedBufferAttribute || !(a.array instanceof Float32Array))) return geometry;
  const count = geometry.attributes.position.count;
  const views = attrs.map(([, a]) => [new Uint32Array(a.array.buffer, a.array.byteOffset, count * a.itemSize), a.itemSize]);
  let size = 1;
  while (size < count * 2) size *= 2;
  const table = new Int32Array(size).fill(-1),
    first = new Uint32Array(count),
    index = new Uint32Array(count);
  let used = 0;
  for (let i = 0; i < count; i++) {
    let hash = 2166136261;
    for (const [v, n] of views)
      for (let k = i * n, e = k + n; k < e; k++) {
        hash = Math.imul(hash ^ v[k], 16777619);
        hash ^= hash >>> 15;
      }
    let slot = hash & (size - 1);
    for (;;) {
      const j = table[slot];
      if (j < 0) {
        table[slot] = used;
        first[used] = i;
        index[i] = used++;
        break;
      }
      const o = first[j];
      let same = true;
      for (const [v, n] of views)
        for (let k = 0; k < n && same; k++) same = v[i * n + k] === v[o * n + k];
      if (same) {
        index[i] = j;
        break;
      }
      slot = (slot + 1) & (size - 1);
    }
  }
  if (used > count * 0.9) return geometry;
  const out = new T.BufferGeometry();
  for (const [name, a] of attrs) {
    const n = a.itemSize,
      array = new Float32Array(used * n);
    for (let i = 0; i < used; i++) for (let k = 0; k < n; k++) array[i * n + k] = a.array[first[i] * n + k];
    out.setAttribute(name, new T.BufferAttribute(array, n, a.normalized));
  }
  out.setIndex(new T.BufferAttribute(used < 65536 ? new Uint16Array(index) : index, 1));
  out.boundingBox = geometry.boundingBox;
  out.boundingSphere = geometry.boundingSphere;
  return out;
}
