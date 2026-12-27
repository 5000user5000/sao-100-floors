// The ironwolves of floor 59: what they smell, hear and see, and how they go after it. No drawing here, nothing random: the same
// steps always give the same hunt. One hides from them; there is no fight. Metres and seconds, x east, z south.
export const WOLF = { patrol: 2.2, trot: 6.4, chase: 9.7, reach: 1.5, scent: 24, sight: 17, cone: 0.5, runHeard: 13, walkHeard: 4, touch: 2.4, lose: 4, prowl: 3 };
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Does the line from (x0, z0) to (x1, z1) meet one of the rectangles {x0, z0, x1, z1}, widened by pad? */
export function blocked(ax, az, bx, bz, rects, pad = 0) {
  const dx = bx - ax, dz = bz - az;
  for (const r of rects) {
    let lo = 0, hi = 1;
    for (const [p, d, a, b] of [[ax, dx, r.x0 - pad, r.x1 + pad], [az, dz, r.z0 - pad, r.z1 + pad]]) {
      if (Math.abs(d) < 1e-9) { if (p < a || p > b) { lo = 2; break; } continue; }
      const s = (a - p) / d, e = (b - p) / d; lo = Math.max(lo, Math.min(s, e)); hi = Math.min(hi, Math.max(s, e));
    }
    if (lo <= hi) return true;
  }
  return false;
}

/** Ways through a grid. free(x, z): may a wolf stand there? */
export function createNav({ x0, z0, x1, z1, cell, free }) {
  const W = Math.ceil((x1 - x0) / cell), H = Math.ceil((z1 - z0) / cell), open = new Uint8Array(W * H), at = (i) => [x0 + (i % W + 0.5) * cell, z0 + (Math.floor(i / W) + 0.5) * cell];
  for (let i = 0; i < W * H; i++) open[i] = free(...at(i)) ? 1 : 0;
  const index = (x, z) => { const i = Math.floor((x - x0) / cell), k = Math.floor((z - z0) / cell); return i < 0 || k < 0 || i >= W || k >= H ? -1 : k * W + i; };
  /** The nearest cell where a wolf may stand. */
  function cellOf(x, z) { const c = index(clamp(x, x0, x1 - 0.01), clamp(z, z0, z1 - 0.01)); if (open[c]) return c; let best = -1, d = 1e9; for (let i = 0; i < W * H; i++) if (open[i]) { const [a, b] = at(i), e = (a - x) ** 2 + (b - z) ** 2; if (e < d) { d = e; best = i; } } return best; }
  const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], maps = new Map();
  function field(goal) { // steps from every cell to the goal
    if (maps.has(goal)) return maps.get(goal);
    const far = new Float32Array(W * H).fill(Infinity), queue = [goal]; far[goal] = 0;
    for (let q = 0; q < queue.length; q++) { const c = queue[q], i = c % W, k = (c - i) / W; for (const [a, b] of STEPS) { const u = i + a, v = k + b, n = v * W + u; if (u < 0 || v < 0 || u >= W || v >= H || !open[n] || (a && b && (!open[k * W + u] || !open[v * W + i]))) continue; const d = far[c] + (a && b ? 1.414 : 1); if (d < far[n] - 1e-3) { far[n] = d; queue.push(n); } } }
    if (maps.size > 60) maps.delete(maps.keys().next().value);
    maps.set(goal, far); return far;
  }
  return {
    cellOf, at,
    /** The place itself, or the nearest one where a wolf may stand. */
    snap: ([x, z]) => (open[index(x, z)] ? [x, z] : at(cellOf(x, z))),
    /** Where to head for next from (x, z) to reach the goal. */
    next(x, z, gx, gz) {
      const goal = cellOf(gx, gz), far = field(goal), here = cellOf(x, z); if (here === goal) return open[index(gx, gz)] ? [gx, gz] : at(goal);
      const i = here % W, k = (here - i) / W; let best = here, d = far[here];
      for (const [a, b] of STEPS) { const u = i + a, v = k + b, n = v * W + u; if (u < 0 || v < 0 || u >= W || v >= H || !open[n] || (a && b && (!open[k * W + u] || !open[v * W + i]))) continue; if (far[n] < d) { d = far[n]; best = n; } }
      return at(best);
    }
  };
}

/** wolves: [{ post: [[x, z], …] }]: a round, or one place to guard. walls: rectangles that stop sight and scent. windAt(x, z): {x, z, power}
 *  of the air that carries scent. safe(x, z): places too narrow for a wolf. */
export function createPack({ wolves, walls, nav, windAt, safe }) {
  wolves = wolves.map(({ post }) => ({ post: post.map(nav.snap) })); // a stop inside a rock could never be reached
  const make = ({ post }, id) => ({ id, post, leg: 0, x: post[0][0], z: post[0][1], yaw: 0, speed: 0, state: 'patrol', alert: 0, why: '', lost: 0, wait: 0, goal: null });
  let pack = wolves.map(make), call = null, time = 0;

  /** How strongly a wolf notices the player, and by what. */
  function sense(w, p) {
    if (safe(p.x, p.z)) return [0, ''];
    const dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz); if (d > 27) return [0, ''];
    const seen = !blocked(w.x, w.z, p.x, p.z, walls), air = windAt(p.x, p.z), dull = w.state === 'lured' ? 0.35 : 1; let best = [0, ''];
    const more = (v, why) => { if (v > best[0]) best = [v, why]; };
    if (d < WOLF.touch && seen) more(5, 'sight');
    if (seen && d < WOLF.sight * dull && (dx * Math.sin(w.yaw) + dz * Math.cos(w.yaw)) / d > WOLF.cone) more(0.4 + 1.5 * (1 - d / WOLF.sight), 'sight');
    const along = -(dx * air.x + dz * air.z), side = Math.abs(dx * air.z - dz * air.x), reach = WOLF.scent * air.power * dull; // the wind goes from the player to the wolf
    if (seen && air.power > 0.2 && along > 0 && along < reach && side < 1.2 + along * 0.22) more(0.25 + 0.75 * (1 - along / reach), 'scent');
    const ear = (p.speed > 6 ? WOLF.runHeard : p.speed > 0.5 ? WOLF.walkHeard : 0) * (seen ? 1 : 0.6) * (1 - 0.65 * windAt(w.x, w.z).power) * dull;
    if (d < ear) more(0.3 + 1.2 * (1 - d / ear), 'sound');
    return best;
  }
  function move(w, x, z, speed, dt) {
    const [nx, nz] = Math.hypot(x - w.x, z - w.z) < 14 && !blocked(w.x, w.z, x, z, walls, 0.6) && !safe(x, z) ? [x, z] : nav.next(w.x, w.z, x, z), dx = nx - w.x, dz = nz - w.z, d = Math.hypot(dx, dz);
    w.speed += (speed - w.speed) * Math.min(1, dt * 5); if (d < 0.05) return;
    const go = Math.min(d, w.speed * dt); w.x += dx / d * go; w.z += dz / d * go; turn(w, Math.atan2(dx, dz), dt * 7);
  }
  function turn(w, yaw, k) { const d = yaw - w.yaw; w.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, k); }
  const stand = (w, dt) => { w.speed += (0 - w.speed) * Math.min(1, dt * 8); };

  return {
    get wolves() { return pack; }, get call() { return call; },
    reset() { pack = wolves.map(make); call = null; },
    /** A wind whistle: silent for `delay` seconds while its bag fills, then it draws every wolf that is not hunting. */
    whistle(x, z, delay = 5, seconds = 15) { call = { x, z, from: time + delay, to: time + delay + seconds }; },
    get blowing() { return !!call && time >= call.from; },
    /** player: {x, z, speed}. Returns 'caught', 'hunt' (a wolf has just set off), or null. */
    update(dt, player) {
      time += dt; if (call && time > call.to) call = null; let event = null;
      const hidden = safe(player.x, player.z), calls = call && time >= call.from;
      for (const w of pack) {
        const [rate, why] = sense(w, player), hunting = w.state === 'hunt';
        w.alert = clamp(w.alert + (rate ? rate : -0.3) * dt, 0, 1); if (rate) { w.why = why; w.goal = [player.x, player.z]; w.lost = 0; } else w.lost += dt;
        if (!hunting && w.alert >= 1) { w.state = 'hunt'; w.wait = 0; event ??= 'hunt'; }
        else if (w.state === 'patrol' && w.alert > 0.3) w.state = 'listen';
        else if (w.state === 'listen' && w.alert < 0.08) w.state = 'patrol';
        if (calls && !hunting && w.state !== 'hunt') w.state = 'lured'; else if (!calls && w.state === 'lured') w.state = 'patrol';
        const d = Math.hypot(player.x - w.x, player.z - w.z);
        if (w.state === 'hunt') {
          if (!hidden && d < WOLF.reach) return 'caught';
          if (!hidden && d < 30 && !blocked(w.x, w.z, player.x, player.z, walls)) { w.goal = [player.x, player.z]; w.lost = 0; }
          const near = Math.hypot(w.goal[0] - w.x, w.goal[1] - w.z) < (safe(...w.goal) || hidden ? 4.5 : 1);
          if (near || w.wait > 0) { w.wait += dt; stand(w, dt); turn(w, Math.atan2(w.goal[0] - w.x, w.goal[1] - w.z), dt * 5); if (rate || (!hidden && w.lost === 0)) w.wait = 0; else if (w.wait > WOLF.prowl) { w.state = 'patrol'; w.alert = 0; w.wait = 0; } }
          else move(w, ...w.goal, WOLF.chase, dt);
          if (w.lost > WOLF.lose + 4) { w.state = 'patrol'; w.alert = 0; }
        } else if (w.state === 'listen') { stand(w, dt); if (w.goal) turn(w, Math.atan2(w.goal[0] - w.x, w.goal[1] - w.z), dt * 2.2); }
        else if (w.state === 'lured') { const k = w.id * TAU / 3, x = call.x + Math.sin(k) * 1.4, z = call.z + Math.cos(k) * 1.4; if (Math.hypot(call.x - w.x, call.z - w.z) > 2.6) move(w, x, z, WOLF.trot, dt); else { stand(w, dt); turn(w, Math.atan2(call.x - w.x, call.z - w.z), dt * 4); } }
        else {
          const [x, z] = w.post[w.leg], there = Math.hypot(x - w.x, z - w.z) < 0.7;
          if (!there) move(w, x, z, w.post.length > 1 ? WOLF.patrol : WOLF.trot * 0.6, dt);
          else if (w.post.length > 1) w.leg = (w.leg + 1) % w.post.length;
          else { stand(w, dt); turn(w, Math.sin(time * 0.35) * 1.75 + Math.PI, dt * 1.5); } // the guard looks from side to side
        }
      }
      return event;
    }
  };
}

// ── The patrol way in the spire, before the hall ───────────────────────
// #: masonry. s: too narrow for a wolf. Rows from north (the hall) to south (the entrance).
export const WAY = {
  cell: 3.25, x0: -22.75, z0: 33.6, height: 7.6,
  map: [
    '######ss######',
    '..............',
    '..............',
    '..##########..',
    '..##########..',
    '..##########..',
    '..s########s..',
    '..##########..',
    '..............',
    '..............',
    '..####..####..',
    '..####..####..',
    '..###s..s###..',
    '..####..####..',
    '..####..####..',
    '..............',
    '..............',
    '#####ssss#####',
    '#####ssss#####',
    '#####ssss#####'
  ],
  // The wind blows along the cross passages, from window to window: rows, direction along x
  winds: [{ rows: [1, 2], dx: -1 }, { rows: [8, 9], dx: 1 }, { rows: [15, 16], dx: 1 }],
  whistles: [{ at: [21.9, 46.6] }, { at: [-21.9, 75.9] }], // north-east and south-west passage
  start: [0, 95]
};
const R = (r) => WAY.z0 + (r + 0.5) * WAY.cell, C = (c) => WAY.x0 + (c + 0.5) * WAY.cell;
WAY.depth = WAY.map.length * WAY.cell; WAY.z1 = WAY.z0 + WAY.depth;
WAY.wolves = [
  { post: [[0, R(1.5)]] }, // guards the way into the hall
  { post: [[C(0.5), R(1.5)], [C(0.5), R(8.5)], [C(12.5), R(8.5)], [C(12.5), R(1.5)], [C(9), R(2)], [C(12.5), R(1.5)], [C(12.5), R(8.5)], [C(0.5), R(8.5)]] },
  { post: [[C(12.5), R(15.5)], [C(12.5), R(8.5)], [C(6.5), R(8.5)], [C(6.5), R(15.5)], [C(0.5), R(15.5)], [C(0.5), R(8.5)], [C(6.5), R(8.5)], [C(6.5), R(15.5)]] }
];
export const wayCell = (x, z) => WAY.map[Math.floor((z - WAY.z0) / WAY.cell)]?.[Math.floor((x - WAY.x0) / WAY.cell)] ?? (z < WAY.z0 ? 's' : '#');
/** Masonry as few rectangles. */
export const wayWalls = () => {
  const out = [], done = WAY.map.map((r) => [...r].map((c) => c !== '#')), s = WAY.cell;
  done.forEach((row, r) => row.forEach((_, c) => { if (done[r][c]) return; let w = 1, h = 1; while (c + w < 14 && !done[r][c + w]) w++; while (r + h < done.length && done[r + h].slice(c, c + w).every((v) => !v)) h++; for (let i = 0; i < h; i++) for (let k = 0; k < w; k++) done[r + i][c + k] = true; out.push({ x0: WAY.x0 + c * s, x1: WAY.x0 + (c + w) * s, z0: WAY.z0 + r * s, z1: WAY.z0 + (r + h) * s }); }));
  return out;
};
export function wayWind(x, z) { const r = Math.floor((z - WAY.z0) / WAY.cell), w = WAY.winds.find((q) => q.rows.includes(r)); return w && wayCell(x, z) !== '#' ? { x: w.dx, z: 0, power: 0.85 } : { x: 0, z: 0, power: 0 }; }
export const createWay = () => createPack({
  wolves: WAY.wolves, walls: wayWalls(), windAt: wayWind, safe: (x, z) => wayCell(x, z) === 's',
  nav: createNav({ x0: WAY.x0, z0: WAY.z0, x1: -WAY.x0, z1: WAY.z1, cell: WAY.cell / 2, free: (x, z) => wayCell(x, z) === '.' })
});
