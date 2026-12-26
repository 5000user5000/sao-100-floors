// The ways of the passers-by: from one door or stall to another through the streets, round whatever stands there, rather to one
// side than along the middle, there one way and back another, so that nobody turns on his heel. No drawing and nothing random: the same town gives the same ways. x east, z south.
const STEP = 1, KEEP = 1.2; // metres: size of a cell; how far from walls and carts one walks

function smoothNoise(seed) { // 0–1, in lumps of about 15 m
  const at = (i, k) => { const n = Math.sin(i * 127.1 + k * 311.7 + seed * 74.7) * 43758.5453; return n - Math.floor(n); }, ease = (t) => t * t * (3 - 2 * t);
  return (x, z) => { const u = x / 15, v = z / 15, i = Math.floor(u), k = Math.floor(v), a = ease(u - i), b = ease(v - k); return (at(i, k) * (1 - a) + at(i + 1, k) * a) * (1 - b) + (at(i, k + 1) * (1 - a) + at(i + 1, k + 1) * a) * b; };
}

/**
 * area {x0, x1, z0, z1}; open(x, z): paved ground; solid(x, z, pad): something stands there; doors [[x, z], …]: where people come from and go to; hubs: the same, where most of them pass.
 * Returns ways as closed lists of [x, z], about 2 m apart.
 */
export function planWays({ area, open, solid, doors, hubs = [], count = 40, seed = 59 }) {
  const nx = Math.floor((area.x1 - area.x0) / STEP) + 1, nz = Math.floor((area.z1 - area.z0) / STEP) + 1, X = (i) => area.x0 + (i % nx) * STEP, Z = (i) => area.z0 + Math.floor(i / nx) * STEP;
  const free = (x, z) => open(x, z) && !solid(x, z, KEEP), ok = new Uint8Array(nx * nz), edge = new Float32Array(nx * nz).fill(99);
  for (let i = 0; i < ok.length; i++) ok[i] = free(X(i), Z(i)) ? 1 : 0;
  { // metres to the nearest cell that is not free
    let ring = []; for (let i = 0; i < ok.length; i++) if (!ok[i]) { edge[i] = 0; ring.push(i); }
    for (let d = 1; d < 9 && ring.length; d++) { const next = []; for (const i of ring) { const c = i % nx; for (const j of [c ? i - 1 : -1, c < nx - 1 ? i + 1 : -1, i - nx, i + nx]) if (j >= 0 && j < ok.length && edge[j] > d) { edge[j] = d; next.push(j); } } ring = next; }
  }
  const cell = (x, z) => { let best = -1, far = 36; const ci = Math.round((x - area.x0) / STEP), ck = Math.round((z - area.z0) / STEP); for (let k = ck - 5; k <= ck + 5; k++) for (let i = ci - 5; i <= ci + 5; i++) if (i >= 0 && k >= 0 && i < nx && k < nz && ok[k * nx + i]) { const d = (i - ci) ** 2 + (k - ck) ** 2; if (d < far) { far = d; best = k * nx + i; } } return best; };
  const cells = (list) => [...new Set(list.map(([x, z]) => cell(x, z)).filter((i) => i >= 0))], middle = cells(hubs), ends = [...new Set([...cells(doors), ...middle])]; if (ends.length < 2) return [];
  let s = seed; const roll = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const cost = new Float64Array(ok.length), parent = new Int32Array(ok.length), heap = [];
  const push = (d, i) => { let n = heap.push([d, i]) - 1; while (n) { const up = (n - 1) >> 1; if (heap[up][0] <= heap[n][0]) break; [heap[up], heap[n]] = [heap[n], heap[up]]; n = up; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; for (let n = 0; ;) { let k = 2 * n + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[n][0] <= heap[k][0]) break; [heap[k], heap[n]] = [heap[n], heap[k]]; n = k; } } return top; };
  /** Fills parent with the best ways from `from`, for one who likes to keep `like` metres from the wall and off the cells `trodden`. */
  const search = (from, taste, like, trodden = null) => {
    const priced = new Float32Array(ok.length), price = (i) => priced[i] ||= 1 + 1.7 * taste(X(i), Z(i)) + 0.5 * Math.min(4, Math.abs(edge[i] - like)) + (trodden?.has(i) ? 2.5 : 0);
    cost.fill(Infinity); parent.fill(-1); heap.length = 0; cost[from] = 0; push(0, from);
    while (heap.length) { const [d, i] = pop(); if (d > cost[i]) continue; const c = i % nx; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if ((!a && !b) || c + a < 0 || c + a >= nx) continue; const j = i + a + b * nx; if (j < 0 || j >= ok.length || !ok[j] || (a && b && (!ok[i + a] || !ok[i + b * nx]))) continue; const e = d + price(j) * (a && b ? Math.SQRT2 : 1); if (e < cost[j]) { cost[j] = e; parent[j] = i; push(e, j); } } }
  };
  const clear = (x, z) => ok[Math.round((x - area.x0) / STEP) + Math.round((z - area.z0) / STEP) * nx] === 1;
  const back = (i) => { const line = []; for (; i >= 0; i = parent[i]) line.push([X(i), Z(i)]); return line; }; // from i to where the search began
  const near = (p, q, d) => Math.hypot(p[0] - q[0], p[1] - q[1]) < d;
  /** Joins two ways that end at the same place; where they meet in a narrow spur, the spur is left out. */
  const join = (a, b) => { let k = 1; while (k < 25 && a.length - k > 8 && b.length - k > 8 && near(a[a.length - 1 - k], b[k], 2.3)) k++; return [a.slice(0, a.length - k), b.slice(k)]; };
  const ways = [];
  for (let tries = 0; ways.length < count && tries < 2 * count; tries++) {
    const from = middle.length && tries % 5 < 2 ? middle[(tries - Math.floor(tries / 5) * 3) % middle.length] : ends[(tries * 37 + 5) % ends.length], like = 0.8 + 1.8 * roll();
    search(from, smoothNoise(seed + tries * 3.7), like); const reach = ends.filter((i) => { const d = Math.hypot(X(i) - X(from), Z(i) - Z(from)); return cost[i] < Infinity && d > 25 && d < 95; }); if (!reach.length) continue;
    const goals = [0, 1].map(() => reach[Math.floor(roll() * reach.length)]), there = goals.map((g) => back(g).reverse()), trodden = new Set();
    for (const [x, z] of there.flat()) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) trodden.add((x - area.x0) / STEP + a + ((z - area.z0) / STEP + b) * nx);
    search(from, smoothNoise(seed + tries * 3.7 + 1.9), like, trodden);
    goals.forEach((g, n) => {
      if (ways.length >= count) return;
      const [out, home] = join(there[n], back(g)), [end, start] = join(home, out); let line = [...start, ...end];
      const N = line.length; if (N < 40) return; // hardly a walk
      for (let pass = 0; pass < 14; pass++) line = line.map((q, i) => { const a = line[(i + N - 1) % N], b = line[(i + 1) % N], m = [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4]; return clear(...m) ? m : q; });
      ways.push(line.filter((_, i) => i % 2 === 0));
    });
  }
  return ways;
}
