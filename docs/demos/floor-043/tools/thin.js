// 遠處專用的輕量網格。逐步把一個頂點併到相鄰的頂點上，每次都挑外形改變最少的一條邊，
// 直到再併就會偏離原本的表面超過 limit 公尺為止。只沿用原有的頂點，法線和貼圖座標不必重算。
export function thin(geometry, limit) {
  const { position, normal } = geometry.attributes,
    index = geometry.index;
  const total = (index ? index.count : position.count) / 3;
  if (!normal || total < 60) return null;
  const corner = new Uint32Array(total * 3);
  for (let i = 0; i < corner.length; i++) corner[i] = index ? index.array[i] : i;
  // 位置相同的頂點視為同一點，各自的法線和貼圖座標另外記著。
  const spots = new Map(),
    spot = new Uint32Array(position.count),
    wedges = [],
    xs = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i),
      key = Math.round(x * 1e4) + ',' + Math.round(y * 1e4) + ',' + Math.round(z * 1e4);
    let k = spots.get(key);
    if (k === undefined) {
      spots.set(key, (k = wedges.length));
      wedges.push([]);
      xs.push(x, y, z);
    }
    wedges[k].push(i);
    spot[i] = k;
  }
  const count = wedges.length,
    Q = new Float64Array(count * 10),
    W = new Float64Array(count);
  const plane = (v, a, b, c, d, w) => {
    const q = v * 10;
    Q[q] += w * a * a;
    Q[q + 1] += w * a * b;
    Q[q + 2] += w * a * c;
    Q[q + 3] += w * a * d;
    Q[q + 4] += w * b * b;
    Q[q + 5] += w * b * c;
    Q[q + 6] += w * b * d;
    Q[q + 7] += w * c * c;
    Q[q + 8] += w * c * d;
    Q[q + 9] += w * d * d;
  };
  const faceNormal = (a, b, c, out) => {
    const ux = xs[b * 3] - xs[a * 3],
      uy = xs[b * 3 + 1] - xs[a * 3 + 1],
      uz = xs[b * 3 + 2] - xs[a * 3 + 2],
      vx = xs[c * 3] - xs[a * 3],
      vy = xs[c * 3 + 1] - xs[a * 3 + 1],
      vz = xs[c * 3 + 2] - xs[a * 3 + 2];
    out[0] = uy * vz - uz * vy;
    out[1] = uz * vx - ux * vz;
    out[2] = ux * vy - uy * vx;
    return Math.hypot(out[0], out[1], out[2]);
  };
  const n = [0, 0, 0],
    m = [0, 0, 0],
    rims = new Map();
  let live = [];
  for (let f = 0; f < total; f++) {
    const v = [0, 1, 2].map((k) => spot[corner[f * 3 + k]]);
    if (v[0] === v[1] || v[1] === v[2] || v[2] === v[0]) continue;
    const l = faceNormal(...v, n);
    if (l < 1e-12) continue;
    live.push(f);
    const [a, b, c] = n.map((q) => q / l),
      d = -(a * xs[v[0] * 3] + b * xs[v[0] * 3 + 1] + c * xs[v[0] * 3 + 2]);
    for (let k = 0; k < 3; k++) {
      plane(v[k], a, b, c, d, l);
      W[v[k]] += l;
      const p = v[k],
        q = v[(k + 1) % 3],
        key = Math.min(p, q) * count + Math.max(p, q);
      if (rims.has(key)) rims.set(key, null);
      else rims.set(key, [p, q, a, b, c]);
    }
  }
  // 開口的邊緣另加一道牆，輪廓不會往內縮。
  for (const rim of rims.values()) {
    if (!rim) continue;
    const [p, q, a, b, c] = rim,
      ex = xs[q * 3] - xs[p * 3],
      ey = xs[q * 3 + 1] - xs[p * 3 + 1],
      ez = xs[q * 3 + 2] - xs[p * 3 + 2];
    let x = ey * c - ez * b,
      y = ez * a - ex * c,
      z = ex * b - ey * a;
    const l = Math.hypot(x, y, z) || 1;
    x /= l;
    y /= l;
    z /= l;
    const d = -(x * xs[p * 3] + y * xs[p * 3 + 1] + z * xs[p * 3 + 2]),
      w = ex * ex + ey * ey + ez * ez;
    plane(p, x, y, z, d, w);
    plane(q, x, y, z, d, w);
  }
  const cost = (v, u) => {
    const q = v * 10,
      x = xs[u * 3],
      y = xs[u * 3 + 1],
      z = xs[u * 3 + 2];
    const e =
      Q[q] * x * x + 2 * Q[q + 1] * x * y + 2 * Q[q + 2] * x * z + 2 * Q[q + 3] * x +
      Q[q + 4] * y * y + 2 * Q[q + 5] * y * z + 2 * Q[q + 6] * y +
      Q[q + 7] * z * z + 2 * Q[q + 8] * z + Q[q + 9];
    return Math.max(0, e) / (W[v] || 1);
  };
  const nearest = (from, u) => {
    let best = wedges[u][0],
      score = -Infinity;
    for (const w of wedges[u]) {
      const s =
        normal.getX(from) * normal.getX(w) + normal.getY(from) * normal.getY(w) + normal.getZ(from) * normal.getZ(w);
      if (s > score) {
        score = s;
        best = w;
      }
    }
    return best;
  };
  const most = limit * limit,
    frozen = new Uint32Array(count);
  for (let round = 1; round <= 24; round++) {
    const around = Array(count),
      best = new Map();
    for (const f of live) {
      const v = [0, 1, 2].map((k) => spot[corner[f * 3 + k]]);
      for (let k = 0; k < 3; k++) {
        (around[v[k]] ??= []).push(f);
        for (const u of [v[(k + 1) % 3], v[(k + 2) % 3]]) {
          const e = cost(v[k], u);
          if (e < most && (!best.has(v[k]) || e < best.get(v[k])[0])) best.set(v[k], [e, u]);
        }
      }
    }
    const jobs = [...best].sort((a, b) => a[1][0] - b[1][0]);
    let done = 0;
    for (const [v, [, u]] of jobs) {
      if (frozen[v] === round || frozen[u] === round) continue;
      // 併過去以後翻面的不做。
      let flips = false;
      for (const f of around[v]) {
        const s = [0, 1, 2].map((k) => spot[corner[f * 3 + k]]);
        if (s.includes(u)) continue;
        const l = faceNormal(...s, n),
          t = faceNormal(...s.map((q) => (q === v ? u : q)), m);
        if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0.25 * l * t) {
          flips = true;
          break;
        }
      }
      if (flips) continue;
      for (const f of around[v]) {
        for (let k = 0; k < 3; k++) {
          const c = corner[f * 3 + k];
          if (spot[c] === v) corner[f * 3 + k] = nearest(c, u);
          frozen[spot[corner[f * 3 + k]]] = round;
        }
      }
      for (let k = 0; k < 10; k++) Q[u * 10 + k] += Q[v * 10 + k];
      W[u] += W[v];
      frozen[v] = round;
      done++;
    }
    live = live.filter((f) => {
      const [a, b, c] = [0, 1, 2].map((k) => spot[corner[f * 3 + k]]);
      return a !== b && b !== c && c !== a;
    });
    if (done < count * 0.004) break;
  }
  if (!live.length || live.length > total * 0.65) return null;
  // 交回面的頂點編號，頂點本身沿用原件。
  const faces = new Uint32Array(live.length * 3);
  live.forEach((f, i) => {
    for (let k = 0; k < 3; k++) faces[i * 3 + k] = corner[f * 3 + k];
  });
  return faces;
}
