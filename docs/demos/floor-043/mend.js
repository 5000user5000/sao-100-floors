// 體素雕塑轉成的網格，有些面的正反寫反了，顯示時會被當成背面略過，看起來像缺了一塊。
// 沿共用邊逐面核對方向，整體以體積為正當作朝外。只改正反，不動外形。
export function mend(geometry) {
  const { position, normal } = geometry.attributes,
    index = geometry.index;
  if (!index || !normal) return 0;
  const ix = index.array,
    total = ix.length / 3,
    ids = new Map(),
    spot = new Uint32Array(position.count),
    P = (i) => [position.getX(i), position.getY(i), position.getZ(i)];
  for (let i = 0; i < position.count; i++) {
    const key = P(i).map((v) => Math.round(v * 1e5)).join();
    if (!ids.has(key)) ids.set(key, ids.size);
    spot[i] = ids.get(key);
  }
  const edges = new Map(),
    side = (t, k) => [spot[ix[t * 3 + k]], spot[ix[t * 3 + ((k + 1) % 3)]]];
  for (let t = 0; t < total; t++)
    for (let k = 0; k < 3; k++) {
      const [a, b] = side(t, k);
      if (a === b) continue;
      const key = a < b ? a * ids.size + b : b * ids.size + a;
      if (!edges.has(key)) edges.set(key, []);
      edges.get(key).push([t, a < b]);
    }
  const turn = new Int8Array(total);
  let fixed = 0;
  for (let s = 0; s < total; s++) {
    if (turn[s]) continue;
    turn[s] = 1;
    const patch = [s];
    let volume = 0;
    for (let q = 0; q < patch.length; q++) {
      const t = patch[q],
        [a, b, c] = [0, 1, 2].map((k) => P(ix[t * 3 + k]));
      volume +=
        turn[t] *
        (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]));
      for (let k = 0; k < 3; k++) {
        const [m, n] = side(t, k),
          pair = edges.get(m < n ? m * ids.size + n : n * ids.size + m);
        if (pair?.length !== 2) continue;
        const [u, way] = pair[0][0] === t ? pair[1] : pair[0];
        if (turn[u]) continue;
        turn[u] = way === m < n ? -turn[t] : turn[t];
        patch.push(u);
      }
    }
    if (volume < 0) for (const t of patch) turn[t] = -turn[t];
  }
  const vote = new Float32Array(position.count);
  for (let t = 0; t < total; t++) {
    const at = t * 3;
    if (turn[t] < 0) {
      [ix[at + 1], ix[at + 2]] = [ix[at + 2], ix[at + 1]];
      fixed++;
    }
    const [a, b, c] = [0, 1, 2].map((k) => P(ix[at + k])),
      u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
      f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (let k = 0; k < 3; k++) {
      const i = ix[at + k];
      vote[i] += f[0] * normal.getX(i) + f[1] * normal.getY(i) + f[2] * normal.getZ(i);
    }
  }
  for (let i = 0; i < vote.length; i++)
    if (vote[i] < 0) normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i));
  return fixed;
}
