// 遠一點看的形狀：靠在一起的頂點併成一個，面就少了。頂點資料和原本的共用，只多一份 index，幾乎不多佔記憶體。
// 只併跟著同一根骨頭的，手臂和身體不會黏在一起。cell：幾公尺以內的算靠在一起
//   const g = coarse(geometry, 0.045)
// 注意：和原本的共用頂點，要一起釋放。原本的標了 userData.shared（各地圖共用），這一份也標上
import { BufferGeometry } from 'three';
import { floor } from './math.mjs';

// 只算數字，Node 測得到。n 個頂點，at(i) → [x, y, z]，bone(i) → 跟著哪一根骨頭，face(i) → 第 i 個 index；回傳新的 index
export function fewer(n, at, bone, many, face, cell) {
  const group = new Uint32Array(n),
    ids = new Map(),
    sums = [];
  for (let i = 0; i < n; i++) {
    const [x, y, z] = at(i),
      // 一邊最多四千格、兩百多根骨頭，乘起來還在整數的精確範圍裡
      key = (((floor(x / cell) + 2048) * 4096 + floor(y / cell) + 2048) * 4096 + floor(z / cell) + 2048) * 256 + bone(i);
    let c = ids.get(key);
    if (c === undefined) {
      c = sums.length;
      ids.set(key, c);
      sums.push([0, 0, 0, 0]);
    }
    group[i] = c;
    const s = sums[c];
    s[0] += x;
    s[1] += y;
    s[2] += z;
    s[3]++;
  }
  // 每一群留下離中心最近的那個頂點
  const best = new Uint32Array(sums.length),
    near = new Float64Array(sums.length).fill(Infinity);
  for (let i = 0; i < n; i++) {
    const c = group[i],
      [x, y, z] = at(i),
      [X, Y, Z, m] = sums[c],
      d = (x - X / m) ** 2 + (y - Y / m) ** 2 + (z - Z / m) ** 2;
    if (d < near[c]) [near[c], best[c]] = [d, i];
  }
  const list = [],
    had = new Set();
  for (let f = 0; f < many; f += 3) {
    const a = group[face(f)],
      b = group[face(f + 1)],
      c = group[face(f + 2)];
    if (a === b || b === c || a === c) continue;
    // 同樣三群、同一面朝向的只留一個
    const [p, q, r] = a < b && a < c ? [a, b, c] : b < c ? [b, c, a] : [c, a, b],
      key = (p * 65536 + q) * 65536 + r;
    if (had.has(key)) continue;
    had.add(key);
    list.push(best[a], best[b], best[c]);
  }
  return list;
}

const made = new WeakMap(); // 同一份形狀只算一次：主角每換一張地圖都會再穿一次

export function coarse(from, cell) {
  const old = made.get(from);
  if (old) return old;
  const P = from.attributes.position,
    J = from.attributes.skinIndex,
    W = from.attributes.skinWeight,
    I = from.index,
    bone = i => {
      if (!J) return 0;
      let most = 0;
      for (let k = 1; k < 4; k++) if (W.getComponent(i, k) > W.getComponent(i, most)) most = k;
      return J.getComponent(i, most);
    };
  const g = new BufferGeometry();
  for (const k in from.attributes) g.setAttribute(k, from.attributes[k]);
  g.setIndex(
    fewer(
      P.count,
      i => [P.getX(i), P.getY(i), P.getZ(i)],
      bone,
      I ? I.count : P.count,
      i => (I ? I.getX(i) : i),
      cell,
    ),
  );
  g.boundingSphere = from.boundingSphere?.clone() ?? null;
  g.boundingBox = from.boundingBox?.clone() ?? null;
  g.userData = { shared: from.userData.shared };
  made.set(from, g);
  return g;
}
