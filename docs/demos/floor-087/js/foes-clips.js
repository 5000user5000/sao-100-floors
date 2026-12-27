// 守衛構裝、寶箱與第一人稱手臂的動作。匯出的格式見 rig.js 的 compileClips。
// MIT. ai_assisted: true, human_reviewed: false
//
// 動作寫成「控制點」而不是一根根骨頭的角度：腳踩在哪裡、刀柄在哪裡、刀往哪個方向指，再由這裡解出關節角。
// 這樣腳才會每一格都貼地、走路不滑，刀尖也真的落在要打的地方。甲片的慣性晃動用彈簧算，跟著身體的加速度走。
// 第一次讀到某個動作的 keys 時才算（一種構裝約幾十毫秒），輸出成間隔不等的線性關鍵格（誤差 0.15 度以內的格子省略）。
// 座標同 rig.js：x 角色的左手邊、y 上、z 朝前；角度是度。

const D = Math.PI / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => { const l = 1 / Math.max(Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]), 1e-9); return [a[0] * l, a[1] * l, a[2] * l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const pick = (o, names) => Object.fromEntries(names.split(' ').map((k) => [k, o[k]]));
const UP = [0, 1, 0], clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, smooth = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };

// ---- 四元數 [x, y, z, w]
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qi = (q) => [-q[0], -q[1], -q[2], q[3]], ID = [0, 0, 0, 1];
const qv = (q, v) => {
  const x = q[0], y = q[1], z = q[2], w = q[3], a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a];
};
const qa = (ax, a) => { const s = Math.sin(a / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(a / 2)]; };
const qr = (v) => { const a = len(v); return a < 1e-8 ? ID : qa(mul(v, 1 / a), a); };                  // 旋轉向量
const qe = (r) => qm(qm(qa([0, 1, 0], r[1] * D), qa([1, 0, 0], r[0] * D)), qa([0, 0, 1], r[2] * D));     // 與 rig.js 相同的 YXZ
const qn = (q) => { const l = Math.hypot(...q); return q.map((x) => x / l); };
const qslerp0 = (q, k) => { const s = q[3] < 0 ? -1 : 1, a = 2 * Math.acos(clamp(q[3] * s, -1, 1)); return a < 1e-6 ? ID : qa(mul(unit(q), s), a * k); };   // 由不轉到 q 的 k 倍
/** 兩個方向（d 為準、e 轉到與 d 垂直）定出的座標系 → 四元數 */
function frame(d, e) {
  const x = unit(d), y = unit(sub(e, mul(x, dot(e, x)))), z = cross(x, y), t = x[0] + y[1] + z[2];
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2;
  return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
}
const turn = (d0, e0, d1, e1) => qm(frame(d1, e1), qi(frame(d0, e0)));

/** 四元數 → YXZ 角（弧度），在兩組等價的角裡選接近 last 的那組，相鄰兩格才不會繞遠路 */
function euler(q, last) {
  const T = 2 * Math.PI, x = q[0], y = q[1], z = q[2], w = q[3], s = clamp(-2 * (y * z - x * w), -1, 1), near = (a, b) => a + Math.round((b - a) / T) * T, [l0, l1, l2] = last;
  let a = Math.asin(s), b, c = 0;
  if (Math.abs(s) < .999999) { b = Math.atan2(2 * (x * z + y * w), 1 - 2 * (x * x + y * y)); c = Math.atan2(2 * (x * y + z * w), 1 - 2 * (x * x + z * z)); } else b = Math.atan2(-2 * (x * z - y * w), 1 - 2 * (y * y + z * z));
  const a2 = near(Math.PI - a, l0), b2 = near(b + Math.PI, l1), c2 = near(c + Math.PI, l2);
  a = near(a, l0); b = near(b, l1); c = near(c, l2);
  return Math.abs(a - l0) + Math.abs(b - l1) + Math.abs(c - l2) <= Math.abs(a2 - l0) + Math.abs(b2 - l1) + Math.abs(c2 - l2) + 1e-6 ? [a, b, c] : [a2, b2, c2];
}

/** 兩節反解：S 起點、T 終點、a b 兩節長、pole 關節凸出的方向。回傳關節位置與（夠不到時縮回的）終點 */
function reach(S, T, a, b, pole) {
  const v = sub(T, S), d0 = len(v), d = clamp(d0, Math.abs(a - b) + .02, (a + b) * .9995), u = unit(v), x = (a * a - b * b + d * d) / (2 * d);
  const p = unit(sub(pole, mul(u, dot(pole, u))));
  reach.miss = Math.max(reach.miss, d0 - d);
  const h = Math.sqrt(Math.max(0, a * a - x * x));
  return [[S[0] + u[0] * x + p[0] * h, S[1] + u[1] * x + p[1] * h, S[2] + u[2] * x + p[2] * h], [S[0] + u[0] * d, S[1] + u[1] * d, S[2] + u[2] * d]];
}
reach.miss = 0;

// ------------------------------------------------------------------ 軌道：每個控制項各自有關鍵格，不同時刻落點，動作才有先後
const EASE = { lin: (x) => x, in: (x) => x * x * x, out: (x) => 1 - (1 - x) ** 3, io: smooth, hit: (x) => 1 - (1 - x) ** 5, back: (x) => { const c = 1.9, y = x - 1; return 1 + (c + 1) * y * y * y + c * y * y; }, hold: (x) => (x >= 1 ? 1 : 0) };
/** 預設緩動：通過中間格、在折返點停住（單調三次曲線）。寫了緩動名稱的格子照名稱走。 */
function sampler(keys) {
  const n = keys.length, w = keys[0][1].length, slope = keys.map((k, i) => (i === 0 || i === n - 1 ? new Array(w).fill(0) : k[1].map((v, j) => {
    const a = (v - keys[i - 1][1][j]) / (k[0] - keys[i - 1][0]), b = (keys[i + 1][1][j] - v) / (keys[i + 1][0] - k[0]);
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  })));
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    let i = 0;
    while (i < n - 1 && keys[i + 1][0] <= t) i++;
    if (i === n - 1) return keys[i][1];
    const [t0, a] = keys[i], [t1, b, ease] = keys[i + 1], h = t1 - t0, u = (t - t0) / h;
    if (ease) { const e = EASE[ease](u); return a.map((x, j) => mix(x, b[j], e)); }
    const u2 = u * u, u3 = u2 * u;
    return a.map((x, j) => x * (2 * u3 - 3 * u2 + 1) + b[j] * (3 * u2 - 2 * u3) + slope[i][j] * h * (u3 - 2 * u2 + u) + slope[i + 1][j] * h * (u3 - u2));
  };
}

/**
 * 骨架：bones 是 [名稱, 父, x, y, z, 朝向]（靜止位置，須與 rigs.json 相同；朝向是 rig.js 的 yaw，度）。
 * wrap：秒。同一個姿勢有好幾組角度，轉過一整圈後要換回靠近基本姿勢的那一組，淡出到別的動作時才不會倒轉；預設在最後一格換。
 * solve(ctl, put) 把控制項換成各骨骼的轉動；key(ctl) 可在取樣前把關鍵格換算成適合內插的形式。
 */
function rig(bones, { base, solve, prep = (v) => v, springs = [] }) {
  const id = Object.fromEntries(bones.map((b, i) => [b[0], i])), par = bones.map((b) => (b[1] ? id[b[1]] : -1)), at = bones.map((b) => b.slice(2, 5)), Y = bones.map((b) => (b[5] ? qa(UP, b[5] * D) : null)), rel = at.map((p, i) => (par[i] < 0 ? p : sub(p, at[par[i]]))), n = bones.length;
  /** 一格姿勢：q 局部轉動、o 位移、s 縮放；Q P 是模型座標裡的轉動與位置，由父到子逐根算 */
  const blank = () => ({ q: new Array(n).fill(ID), o: new Array(n).fill(null), s: new Array(n).fill(1), Q: new Array(n), P: new Array(n) });
  const fk = (f, i) => {
    const p = par[i], v = f.o[i] ? add(rel[i], f.o[i]) : rel[i];
    if (p < 0) { f.P[i] = v; f.Q[i] = f.q[i]; return; }
    const w = qv(f.Q[p], v), P = f.P[p];
    w[0] += P[0]; w[1] += P[1]; w[2] += P[2];
    f.P[i] = w;
    f.Q[i] = f.q[i] === ID ? f.Q[p] : qm(f.Q[p], f.q[i]);
  };
  const S = { id, par, at, rel, n, bones, Y, base, prep, fk }, chain = new Set();
  for (const { bone } of springs) for (let i = id[bone]; i >= 0; i = par[i]) chain.add(i);
  const need = [...chain].sort((a, b) => a - b);                      // 解完之後只有彈簧用得到位置，其餘骨骼不必再算
  S.pose = (ctl) => {
    const f = blank();
    for (const k in ctl) { const c = k.at(-1), i = id[c === '@' || c === '*' ? k.slice(0, -1) : k]; if (i === undefined) continue; if (c === '*') f.s[i] = ctl[k][0]; else if (c === '@') f.o[i] = Y[i] ? qv(Y[i], ctl[k]) : ctl[k]; else f.q[i] = Y[i] ? qm(qm(Y[i], qe(ctl[k])), qi(Y[i])) : qe(ctl[k]); }
    const put = {
      f, id, at,
      /** 算出這些骨骼的位置（控制項已給角度的） */
      fk: (...names) => names.forEach((m) => fk(f, id[m])),
      /** 指定骨骼在模型座標的轉動 */
      world(name, Q) { const i = id[name]; f.q[i] = qm(qi(f.Q[par[i]]), Q); fk(f, i); },
      P: (name) => f.P[id[name]], Q: (name) => f.Q[id[name]],
      point: (name, p) => add(f.P[id[name]], qv(f.Q[id[name]], sub(p, at[id[name]])))
    };
    solve?.(ctl, put);
    for (const i of need) fk(f, i);
    return f;
  };
  /** spec：{ dur, loop, keys | cycle, events, speed, fps }。keys：[[秒, { 控制項: 值 }, 緩動]]，沒提到的控制項不受影響；cycle：相位 0..1 → 控制項 */
  S.clip = (spec) => ({ dur: spec.dur, ...(spec.loop && { loop: true }), ...(spec.speed && { speed: spec.speed }), events: spec.events ?? [], get keys() { const value = bake(spec); Object.defineProperty(this, 'keys', { value, enumerable: true }); return value; } });
  const bake = ({ dur, loop = false, keys, cycle, from = base, still = [], wrap, speed, events = [], fps = dur < 1 || speed || events.some((e) => e[1] === 'hit') ? 60 : 40 }) => {
    const N = Math.max(1, Math.round(dur * fps)), track = {};
    let ctl;
    if (cycle) ctl = (t) => { const c = { ...from, ...cycle(t / dur) }; return prep(c, c); };
    else {
      const raw = {};
      for (const k in from) raw[k] = [[0, from[k]]];
      for (const [t, c, ease] of keys) for (const k in c) { raw[k] ??= [[0, from[k.replace(/\d$/, '')] ?? c[k].map?.(() => (k.at(-1) === '*' ? 1 : 0)) ?? c[k]]];      // leaf3 這類單條腿的控制項由整體的值開始
        const r = raw[k], v = c[k]; if (r.at(-1)[0] >= t - 1e-6) r[r.length - 1] = [t, v]; else r.push([t, v, ease]); }
      const plain = {};
      for (const k in raw) if (Array.isArray(raw[k][0][1])) plain[k] = sampler(raw[k]);
      const env = (t) => Object.fromEntries(Object.entries(plain).map(([k, f]) => [k, f(t)]));
      for (const k in raw) {                                         // 物件形式的關鍵格（刀柄、手腕）要先知道當下身體的姿勢才能換算
        if (plain[k]) { track[k] = plain[k]; continue; }
        let q = null;
        track[k] = sampler(raw[k].map(([t, v, e]) => { const x = prep({ [k]: v }, env(t))[k]; if (x.length === 8) { if (q && x[4] * q[4] + x[5] * q[5] + x[6] * q[6] + x[7] * q[7] < 0) for (let j = 4; j < 8; j++) x[j] = -x[j]; q = x; } return [t, x, e]; }));
      }
      ctl = (t) => Object.fromEntries(Object.entries(track).map(([k, f]) => [k, f(t)]));
    }
    const F = [];
    for (let i = 0; i <= N; i++) F.push(S.pose(ctl(i / N * dur)));
    if (loop) F[N] = F[0];
    swing(S, F, dur / N, loop, springs.filter((x) => !still.includes(x.bone)));
    return pack(S, F, dur, loop, wrap);
  };
  return S;
}

/** 彈簧：父骨骼轉動或加速時甲片慢半拍、過頭、再停下。loop 時多跑兩圈，讓首尾接得起來。量大，寫成純量 */
function swing(S, F, dt, loop, list) {
  const N = F.length - 1, h = dt / 2, at = loop ? (j) => F[((j % N) + N) % N] : (j) => F[clamp(j, 0, N)];
  for (const { bone, k = 220, c = 15, inertia = .5, mass = .018, dir = [0, -1, 0], lim = 22 } of list) {
    const i = S.id[bone], p = S.par[i], L = lim * D, out = [], [dx, dy, dz] = dir, m = -mass * k * .12 / (dt * dt);
    let ox = 0, oy = 0, oz = 0, vx = 0, vy = 0, vz = 0, px = 0, py = 0, pz = 0, first = true;
    for (let r = loop ? -2 * N : 0; r <= N; r++) {
      const f = at(r), A = f.Q[p], B = at(r + 1).Q[p], P0 = at(r - 1).P[i], P1 = f.P[i], P2 = at(r + 1).P[i];
      let wx = -A[0] * B[3] + A[3] * B[0] - A[1] * B[2] + A[2] * B[1], wy = A[3] * B[1] + A[0] * B[2] - A[1] * B[3] - A[2] * B[0], wz = A[3] * B[2] - A[0] * B[1] + A[1] * B[0] - A[2] * B[3];      // 父骨骼這一格轉了多少（父座標）
      const g = (A[0] * B[0] + A[1] * B[1] + A[2] * B[2] + A[3] * B[3] < 0 ? -2 : 2) / dt;
      wx *= g; wy *= g; wz *= g;
      const a = qv([-A[0], -A[1], -A[2], A[3]], [(P2[0] + P0[0] - 2 * P1[0]) * m, (P2[1] + P0[1] - 2 * P1[1]) * m, (P2[2] + P0[2] - 2 * P1[2]) * m]), tx = dy * a[2] - dz * a[1], ty = dz * a[0] - dx * a[2], tz = dx * a[1] - dy * a[0];
      for (let z = 0; z < 2; z++) { vx += (tx - k * ox - c * vx) * h; vy += (ty - k * oy - c * vy) * h; vz += (tz - k * oz - c * vz) * h; ox += vx * h; oy += vy * h; oz += vz * h; }
      if (!first) { vx -= (wx - px) * inertia; vy -= (wy - py) * inertia; vz -= (wz - pz) * inertia; }
      first = false; px = wx; py = wy; pz = wz;
      const l = Math.hypot(ox, oy, oz);
      if (l > L) { ox *= L / l; oy *= L / l; oz *= L / l; vx *= .6; vy *= .6; vz *= .6; }
      if (r >= 0) out.push(qr([ox, oy, oz]));
    }
    for (let j = 0; j < (loop ? N : N + 1); j++) F[j].q[i] = qm(F[j].q[i], out[j]);
  }
}

/** 換成 rig.js 的關鍵格：角度取連續的那一組，線性內插誤差夠小的格子省略 */
function pack(S, F, dur, loop, wrap) {
  const N = F.length - 1, W = S.n * 7, R = 1 / D, local = (q, i) => (S.Y[i] ? qm(qm(qi(S.Y[i]), q), S.Y[i]) : q);
  /** 由 last 開始，依序把這幾格換成角度（位移以公分計，和角度的容許誤差同一個量級） */
  const rows = (order, last) => {
    const V = [];
    for (const j of order) {
      const f = F[j], r = V[j] = new Float64Array(W);
      for (let i = 0, o = 0; i < S.n; i++, o += 7) {
        const q = f.q[i], l = last[i], e = last[i] = q === ID && !l[0] && !l[1] && !l[2] ? l : euler(local(q, i), l), v = f.o[i] && S.Y[i] ? qv(qi(S.Y[i]), f.o[i]) : f.o[i];
        r[o] = e[0] * R; r[o + 1] = e[1] * R; r[o + 2] = e[2] * R;
        if (v) { r[o + 3] = v[0] * 100; r[o + 4] = v[1] * 100; r[o + 5] = v[2] * 100; }
        r[o + 6] = f.s[i] * 20;
      }
    }
    return V;
  };
  const zero = () => new Array(S.n).fill([0, 0, 0]), parts = [[0, N, rows(F.keys(), zero())]], V = parts[0][2];
  if (loop) V[N] = V[0];
  else {
    S.home ??= S.pose(S.prep(S.base, S.base)).q.map((q, i) => euler(local(q, i), [0, 0, 0]));
    const w = wrap ? Math.round(wrap / dur * N) : N - 1, B = rows(Array.from({ length: N - w + 1 }, (_, i) => N - i), S.home.slice());
    if (w > 0 && B[N].some((x, i) => i % 7 < 3 && Math.abs(x - V[N][i]) > 90)) parts.splice(0, 1, [0, w, V], [w, N, B]);
  }
  const used = [], live = [];
  for (let i = 0; i < W; i++) { const d = i % 7 === 6 ? 20 : 0; used.push(V.some((r) => Math.abs(r[i] - d) > 1e-6)); if (V.some((r) => r[i] !== V[0][i])) live.push(i); }
  const any = (o, w) => used.slice(o, o + w).some(Boolean), names = S.bones.map(([name], i) => [name, i * 7, any(i * 7, 3), any(i * 7 + 3, 3), used[i * 7 + 6]]).filter((x) => x[2] || x[3] || x[4]);
  return parts.flatMap(([from, to, V]) => {
    const keep = new Set([from, to]), cut = (a, b) => {
      if (b - a < 2) return;
      const A = V[a], B = V[b];
      let worst = .15, at = -1;
      for (let j = a + 1; j < b; j++) { const u = (j - a) / (b - a), r = V[j]; for (const i of live) { const e = Math.abs(A[i] + (B[i] - A[i]) * u - r[i]); if (e > worst) { worst = e; at = j; } } }
      if (at > 0) { keep.add(at); cut(a, at); cut(at, b); }
    };
    cut(from, to);
    return [...keep].sort((a, b) => a - b).map((j) => {
      const p = {}, r = V[j];
      for (const [name, o, a, b, c] of names) { if (a) p[name] = [r[o], r[o + 1], r[o + 2]]; if (b) p[name + '@'] = [r[o + 3] / 100, r[o + 4] / 100, r[o + 5] / 100]; if (c) p[name + '*'] = r[o + 6] / 20; }
      return [(j + (from && j === from ? .0012 : 0)) / N * dur, p, 'lin'];
    });
  });
}

// ------------------------------------------------------------------ 人形構裝：折衛與守楔者共用
/**
 * J：左半身各關節。控制項：
 *  骨骼名稱: [x, y, z] 度；'骨骼@': 位移
 *  fl fr: [x, z, 抬高, 轉向, 俯仰]，相對靜止時的腳位；俯仰正＝腳跟離地（以腳尖為支點），負＝腳尖離地
 *  gl gr: 刀柄 { p: 握點, d: 刀的方向, e: 刀口方向, chest: 是否以胸為準 }，沒有就用 al ar: { p: 手腕位置 }
 *  pl pr: 手肘凸出的方向（以胸為準）；grab: [左手扶柄的程度, 沿柄的位置]
 *  o.round：圓柄武器的骨骼名稱
 */
function biped(J, extra, o) {
  const m = (p, s) => [p[0] * s, p[1], p[2]], bones = [['root', null, 0, 0, 0], ['hips', 'root', ...J.hips], ['waist', 'hips', ...J.waist], ['chest', 'waist', ...J.chest], ['neck', 'chest', ...J.neck], ['head', 'neck', ...J.head]];
  for (const [q, s] of [['l', 1], ['r', -1]]) bones.push(['pauld_' + q, 'chest', ...m(J.pauld, s)], ['uarm_' + q, 'chest', ...m(J.shoulder, s)], ['farm_' + q, 'uarm_' + q, ...m(J.elbow, s)], ['hand_' + q, 'farm_' + q, ...m(J.wrist, s)], ['thigh_' + q, 'hips', ...m(J.hip, s)], ['shin_' + q, 'thigh_' + q, ...m(J.knee, s)], ['foot_' + q, 'shin_' + q, ...m(J.ankle, s)]);
  bones.push(...extra);
  const side = (q) => {
    const s = q === 'l' ? 1 : -1, hip = m(J.hip, s), knee = m(J.knee, s), ank = m(J.ankle, s), sh = m(J.shoulder, s), el = m(J.elbow, s), wr = m(J.wrist, s);
    const limb = (a, b, c) => { const u = unit(sub(b, a)), v = unit(sub(c, b)); return { u, v, n: unit(cross(u, v)), a: len(sub(b, a)), b: len(sub(c, b)) }; };
    return { q, s, ank, wr, grip: m(o.grip, s), leg: limb(hip, knee, ank), arm: limb(sh, el, wr), toe: [ank[0], 0, ank[2] + o.toe], heel: [ank[0], 0, ank[2] - o.heel] };
  }, E = { l: side('l'), r: side('r') };
  const two = (put, L, up, lo, S, T, pole) => { const [K, end] = reach(S, T, L.a, L.b, pole), u = unit(sub(K, S)), v = unit(sub(end, K)), c = cross(u, v), nn = len(c) > .02 ? unit(c) : unit(cross(u, pole)); put.world(up, turn(L.u, L.n, u, nn)); put.world(lo, turn(L.v, L.n, v, nn)); };
  /** 身體的姿勢（決定胸口座標系），給刀柄的關鍵格換算用 */
  const body = (c) => { const g = (k) => c[k] ?? [0, 0, 0]; let P = add(J.hips, add(g('hips@'), g('root@'))), Q = qe(g('hips')); P = add(P, qv(Q, sub(J.waist, J.hips))); Q = qm(Q, qe(g('waist'))); P = add(P, qv(Q, sub(J.chest, J.waist))); return [P, qm(Q, qe(g('chest')))]; };
  const prep = (c, env) => {
    const r = { ...c };
    for (const k of ['gl', 'gr', 'al', 'ar']) {
      const g = r[k];
      if (!g || Array.isArray(g)) continue;
      const [P, Q] = g.chest ? [J.chest, ID] : body(env), sh = m(J.shoulder, k[1] === 'l' ? 1 : -1), v = sub(qv(qi(Q), sub(g.p, P)), sub(sh, J.chest));
      r[k] = [...v, len(v)];
      if (g.d) r[k].push(...qm(qi(Q), turn(o.dir, o.edge, g.d, g.e)));
    }
    return r;
  };
  const solve = (c, put) => {
    put.fk('root', 'hips', 'waist', 'chest');
    const { f, id } = put;
    for (const q of 'lr') {
      const L = E[q], [x, z, lift, yaw, pitch] = c['f' + q], y = qe([0, yaw, 0]), Q = qm(y, qe([pitch, 0, 0])), piv = pitch > 0 ? L.toe : L.heel, g = [L.ank[0], 0, L.ank[2]];
      const w = add(add(g, [x, lift, z]), qv(y, sub(piv, g))), ank = add(w, qv(Q, sub(L.ank, piv)));
      const pole = qv(qe([0, yaw * .7, 0]), [L.s * (c['k' + q]?.[0] ?? .10), .12, 1]);
      two(put, L.leg, 'thigh_' + q, 'shin_' + q, put.point('hips', put.at[id['thigh_' + q]]), ank, pole);
      put.world('foot_' + q, Q);
    }
    const CQ = put.Q('chest');
    /** 圓柄可以在手裡轉：手繞著柄轉到手腕朝向肩膀的方向，刀口由武器骨骼自己轉回來 */
    const ease = (H, L, G, S) => { const ax = qv(H, o.dir), flat = (v) => sub(v, mul(ax, dot(v, ax))), a = unit(flat(qv(H, sub(L.wr, L.grip)))), b = unit(add(mul(a, .16), flat(sub(S, G)))); return qm(qa(ax, Math.atan2(dot(cross(a, b), ax), dot(a, b))), H); };
    for (const q of ['r', 'l']) {
      const w = c['g' + q] ?? c['a' + q];
      if (!w) continue;
      const L = E[q], S = put.point('chest', put.at[id['uarm_' + q]]), pole = qv(CQ, c['p' + q] ?? [L.s * .55, -.6, -.6]), gb = q === 'l' ? c.grab : null;
      let T = add(S, qv(CQ, mul(unit(w.slice(0, 3)), w[3]))), H = null, roll = null;
      if (w.length === 8) {
        H = qm(CQ, qn(w.slice(4)));
        if (o.round) { roll = H; H = ease(H, L, T, S); }
        T = add(T, qv(H, sub(L.wr, L.grip)));
      }
      if (gb && gb[0] > 0) {                                          // 左手扶著右手那把長柄
        const HQ = qm(put.Q('hand_r'), f.q[id[o.round]]), G = add(put.P(o.round), qv(HQ, mul(o.dir, gb[1])));
        H = ease(HQ, L, G, S);
        T = add(T, mul(sub(add(G, qv(H, sub(L.wr, L.grip))), T), gb[0]));
      }
      two(put, L.arm, 'uarm_' + q, 'farm_' + q, S, T, pole);
      if (H) { const free = put.Q('farm_' + q); put.world('hand_' + q, qm(free, qslerp0(qm(qi(free), H), gb ? smooth(gb[0]) : 1))); }
      if (roll) put.world(o.round, roll);
      const u = qslerp0(f.q[id['uarm_' + q]], .18), i = id['pauld_' + q];
      f.q[i] = qm(f.q[i], u);                                         // 肩甲跟著上臂抬一部分，手舉高時不會插進去
    }
    o.after?.(c, put);
  };
  const S = rig(bones, { base: o.base, solve, prep, springs: o.springs });
  /** 走路：週期 T、著地比例 duty、速度 v；著地時腳以 -v 後退，和前進速度剛好抵消 */
  S.gait = ({ T, duty, v, lift, foot = {}, body: B }) => S.clip({ dur: T, loop: true, speed: v, cycle: (u) => {
    const c = { ...B(u) }, half = v * duty * T / 2;
    for (const [q, ph] of [['l', 0], ['r', .5]]) {
      const w = (u + ph) % 1, b = foot[q] ?? [0, 0, 0];
      let z, y = 0, pitch;
      if (w < duty) { const s = w / duty; z = mix(half, -half, s); pitch = s < .16 ? mix(foot.strike ?? -14, 0, smooth(s / .16)) : (foot.push ?? 26) * smooth((s - .62) / .38); } else {
        const s = (w - duty) / (1 - duty), m = -v * (1 - duty) * T, s2 = s * s, s3 = s2 * s;                     // 離地與著地的瞬間仍以 -v 後退，才不會在貼地時滑
        z = -half * (2 * s3 - 3 * s2 + 1) + half * (3 * s2 - 2 * s3) + m * (s3 - 2 * s2 + s + s3 - s2); y = lift * Math.sin(Math.PI * s) ** 1.2; pitch = mix(foot.push ?? 26, foot.strike ?? -14, smooth(s * 1.25));
      }
      c['f' + q] = [b[0], z + b[1], y, b[2], pitch];
    }
    return c;
  } });
  return S;
}

// ------------------------------------------------------------------ 折衛
const plates = (open, more = 0) => ({ plate_c: [open * .62, 0, 0], plate_l: [open * .55, open * .5 + more, -open * .55], plate_r: [open * .55, -open * .5 - more, open * .55], plate_l2: [open * .35, open * .55, -open * .8], plate_r2: [open * .35, -open * .55, open * .8] });
const skirts = (c, put) => {                                          // 裙甲讓開大腿：抬腿時往前頂，往後蹬時後片讓開
  const { f, id, at } = put, by = (n, e) => { if (id[n] !== undefined) f.q[id[n]] = qm(f.q[id[n]], qe(e)); };
  const lean = (q) => { const u = qv(f.q[id['thigh_' + q]], unit(sub(at[id['shin_' + q]], at[id['thigh_' + q]]))); return [-Math.atan2(u[2], Math.max(.05, -u[1])) / D, Math.atan2(u[0], Math.max(.25, -u[1])) / D]; }, l = lean('l'), r = lean('r');
  by('skirt_f', [Math.min(0, .80 * Math.min(l[0], r[0]) + 8), 0, (l[1] + r[1]) * .2]);
  by('skirt_b', [Math.max(0, .75 * Math.max(l[0], r[0]) - 4), 0, 0]);
  by('skirt_l', [l[0] * .55, 0, Math.max(0, l[1] * .6 - 3)]);
  by('skirt_r', [r[0] * .55, 0, Math.min(0, r[1] * .6 + 3)]);
};
const SENT = biped({ hips: [0, 1.16, 0], waist: [0, 1.22, -.01], chest: [0, 1.40, -.015], neck: [0, 1.82, -.01], head: [0, 1.90, .005], pauld: [.255, 1.76, 0], shoulder: [.285, 1.70, -.01], elbow: [.375, 1.36, -.055], wrist: [.415, 1.085, .150], hip: [.125, 1.13, 0], knee: [.160, .635, .055], ankle: [.170, .125, -.045] },
  [['glaive', 'hand_r', -.432, 1.02, .226], ['blade', 'glaive', -.432, 1.60, .226], ['plate_c', 'chest', 0, 1.335, .085], ['plate_l', 'chest', .055, 1.345, .075], ['plate_r', 'chest', -.055, 1.345, .075], ['plate_l2', 'chest', .085, 1.365, .045], ['plate_r2', 'chest', -.085, 1.365, .045],
    ['skirt_f', 'hips', 0, 1.17, .075], ['skirt_l', 'hips', .105, 1.17, .01], ['skirt_r', 'hips', -.105, 1.17, .01], ['skirt_b', 'hips', 0, 1.17, -.075]],
  {
    dir: UP, edge: [0, 0, 1], round: 'glaive', grip: [.432, 1.02, .226], toe: .30, heel: .10, after: skirts,
    base: { 'hips@': [0, -.055, 0], hips: [3, -16, 0], waist: [0, -4, 0], chest: [2, -8, 0], neck: [-2, 12, 0], head: [2, 15, 0], fl: [.02, .19, 0, 6, 0], fr: [-.05, -.17, 0, -34, 0],
      gr: { p: [-.50, 1.10, .20], d: [.05, .86, .50], e: [0, -.4, .9] }, al: { p: [.27, 1.30, .39] }, pl: [.9, -.35, -.1], pr: [-.6, -.5, -.7], ...plates(0) },
    springs: [...['pauld_l', 'pauld_r'].map((bone) => ({ bone, k: 420, c: 17, inertia: .30, lim: 9, dir: [bone === 'pauld_l' ? 1 : -1, 0, 0] })), ...['plate_c', 'plate_l', 'plate_r', 'plate_l2', 'plate_r2'].map((bone) => ({ bone, k: 620, c: 20, inertia: .16, lim: 5, dir: UP, mass: .01 })),
      ...['skirt_f', 'skirt_l', 'skirt_r', 'skirt_b'].map((bone) => ({ bone, k: 170, c: 11, inertia: .42, lim: 13, mass: .03 }))]
  });
const sb = SENT.base, HOME = Object.fromEntries(Object.entries(sb));
const breath = (u, k = 1) => Math.sin(u * 2 * Math.PI) * k;
const SLEEP = { 'hips@': [0, -.03, 0], hips: [2, 0, 0], waist: [3, 0, 0], chest: [6, 0, 0], neck: [14, 0, 0], head: [22, 0, 0], fl: [-.045, 0, 0, 4, 0], fr: [.045, 0, 0, -4, 0], gr: { p: [-.02, 1.06, .33], d: [.02, 1, .02], e: [0, 0, 1] }, grab: [1, .20, 0], blade: [176, 0, 0], pauld_l: [0, -14, 46], pauld_r: [0, 14, -46], pl: [.9, -.5, .1], pr: [-.9, -.5, .1], ...plates(-3) };
const swingY = (p, d) => ({ p, d, e: cross(UP, d) }), swingYn = (p, d) => ({ p, d, e: cross(d, UP) }), chop = (p, d) => ({ p, d, e: cross([1, 0, 0], d) });      // 橫掃（往左、往右）與直劈：刀口朝著前進方向
export const SENTINEL = {
  sleep: SENT.clip({ dur: 4, loop: true, from: { ...sb, ...SLEEP }, cycle: () => ({}), fps: .5 }),
  wake: SENT.clip({ dur: 2.3, from: { ...sb, ...SLEEP }, events: [[.35, 'eye']], keys: [
    [.30, { head: [20, 0, 0], neck: [14, 0, 0], 'hips@': [0, -.045, 0], pauld_l: [0, -14, 46], pauld_r: [0, 14, -46], ...plates(-3) }],
    [.62, { head: [-6, 0, 0], neck: [-3, 0, 0] }, 'back'], [.70, { chest: [-3, 0, 0], waist: [-1, 0, 0], 'hips@': [0, .005, 0], ...plates(14) }],
    [.52, { blade: [176, 0, 0], gr: SLEEP.gr }], [.74, { blade: [-15, 0, 0] }, 'in'], [.84, { blade: [6, 0, 0] }], [.94, { blade: [0, 0, 0] }], [.80, { gr: { p: [-.10, 1.22, .40], d: [.06, 1, .02], e: [0, 0, 1] } }],
    [.98, { pauld_l: [0, 4, -12], pauld_r: [0, -4, 12], ...plates(0) }, 'out'], [1.20, { pauld_l: [0, 0, 0], pauld_r: [0, 0, 0] }],
    [1.05, { fl: SLEEP.fl, 'hips@': [-.02, -.03, 0], grab: [1, .20, 0], gr: { p: [-.16, 1.20, .42], d: [.04, 1, .05], e: [0, 0, 1] } }], [1.20, { fl: [-.01, .11, .07, 5, -8] }], [1.36, { fl: sb.fl, grab: [0, .20, 0] }],
    [1.40, { fr: SLEEP.fr }], [1.54, { fr: [0, -.09, .06, -18, 10] }], [1.70, { fr: sb.fr }],
    [1.80, { ...pick(sb, 'gr al head neck pl pr'), hips: [5, -20, 0], chest: [4, -11, 0], waist: sb.waist, 'hips@': [0, -.078, .01] }], [2.3, sb]] }),
  idle: SENT.clip({ dur: 3.2, loop: true, fps: 30, cycle: (u) => ({ 'hips@': [.004 * breath(u), -.055 - .010 * breath(u - .1), 0], chest: [2 + 1.3 * breath(u - .16), -8 + 1.2 * breath(u - .3), 0], head: [2 - .8 * breath(u - .2), 15 - 1.0 * breath(u - .3), 0] }) }),
  walk: SENT.gait({ T: 1.1, duty: .6, v: 1.3, lift: .085, foot: { l: [-.03, .02, 3], r: [.03, .02, -5], strike: -13, push: 24 }, body: (u) => {
    const c = (f, p) => Math.cos(2 * Math.PI * (f * u - p));
    return { 'hips@': [.024 * c(1, .3), -.088 - .017 * c(2, .14), .008 * c(2, .4)], hips: [4 + 1.0 * c(2, .2), -5 - 8 * c(1, 0), 2.2 * c(1, .30)], waist: [0, 3 * c(1, .02), -1.2 * c(1, .3)], chest: [2 + 1.2 * c(2, .30), -5 + 9 * c(1, .04), -1.6 * c(1, .32)], neck: [-2, 4 - 1.5 * c(1, .05), 0], head: [1 - 1.2 * c(2, .35), 6 - 2.4 * c(1, .06), 0],
      gr: { p: [-.49, 1.13 + .012 * c(2, .25), .21 + .035 * c(1, .02)], d: [.05, .86, .50 + .05 * c(1, .1)], e: [0, -.4, .9] }, al: { p: [.27, 1.31 + .012 * c(2, .28), .38 - .03 * c(1, .04)] } };
  } }),
  alert: SENT.clip({ dur: 1.25, events: [[.46, 'thud']], keys: [
    [.12, { head: [8, 6, 0], neck: [2, 6, 0], 'hips@': [0, -.085, 0] }], [.24, { head: [-8, 15, 0], neck: [-6, 12, 0] }, 'out'], [.32, { gr: { p: [-.52, 1.24, .26], d: [.02, 1, .10], e: [0, -.1, 1] }, 'hips@': [0, -.03, 0], chest: [-5, -6, 0], al: { p: [.30, 1.40, .36] }, ...plates(9) }],
    [.46, { gr: { p: [-.52, 1.012, .26], d: [.02, 1, .02], e: [0, 0, 1] }, 'hips@': [0, -.085, .01], chest: [5, -9, 0], ...plates(0) }, 'in'], [.74, { gr: { p: [-.52, 1.012, .26], d: [.02, 1, .02], e: [0, 0, 1] }, chest: [1, -8, 0], 'hips@': [0, -.055, 0], head: [2, 15, 0] }], [1.25, sb]] }),
  slash: SENT.clip({ dur: 2.0, events: [[.06, 'tell'], [1.02, 'hit']], keys: [
    [.40, { hips: [2, -30, 0], chest: [-3, -20, 6], waist: [0, -7, 0], neck: [0, 24, 0], head: [2, 28, 0], 'hips@': [-.04, -.10, -.07], al: { p: [.22, 1.34, .40] } }], [.44, { gr: swingY([-.80, 1.50, -.12], [-.80, .48, -.36]) }],
    [.84, { hips: [3, -34, 0], waist: [0, -9, 0], 'hips@': [-.045, -.125, -.085] }], [.88, { chest: [-4, -26, 8], neck: [0, 28, 0], head: [3, 32, 0], gr: swingY([-.78, 1.53, -.20], [-.72, .52, -.46]) }],
    [.82, { fl: sb.fl, fr: [-.05, -.17, 0, -38, 0] }], [.92, { fl: [.03, .32, .06, 6, -10] }], [1.02, { fl: [.04, .42, 0, 6, 0] }],
    [.96, { gr: swingY([-.66, 1.30, .14], [-.97, .18, .16]) }, 'lin'], [1.02, { gr: swingY([-.34, 1.20, .60], [-.30, .02, .95]) }, 'lin'], [1.09, { gr: swingY([.14, 1.14, .60], [.72, -.06, .69]) }, 'lin'], [1.18, { gr: swingY([.40, 1.12, .36], [.98, -.06, -.18]) }, 'out'], [1.30, { gr: swingY([.42, 1.12, .28], [.90, -.04, -.42]) }], [1.52, { gr: swingY([.38, 1.10, .32], [.95, .02, -.25]) }],
    [1.02, { hips: [6, 14, 0], waist: [0, 10, 0], 'hips@': [.02, -.15, .11] }], [1.08, { chest: [6, 28, -4], neck: [0, -14, 0], head: [2, -18, 0], fr: [-.05, -.17, 0, -8, 24], al: { p: [.46, 1.16, .02] } }], [1.22, { hips: [6, 20, 0], chest: [8, 36, -4], waist: [0, 13, 0], 'hips@': [.02, -.155, .12] }], [1.50, { hips: [5, 15, 0], chest: [6, 30, -2], 'hips@': [.02, -.14, .10] }],
    [1.48, { fl: [.04, .42, 0, 6, 0], fr: [-.05, -.17, 0, -8, 20] }], [1.63, { fl: [.03, .30, .05, 6, 6] }], [1.78, { fl: sb.fl, fr: sb.fr }],
    [1.82, { ...pick(sb, 'gr al waist neck head'), hips: [3, -19, 0], chest: [2, -11, 0], 'hips@': [0, -.07, 0] }], [2.0, sb]] }),
  heavy: SENT.clip({ dur: 3.5, events: [[.08, 'tell'], [1.28, 'hit'], [1.40, 'open'], [2.86, 'close']], keys: [
    [.18, { 'hips@': [0, -.12, -.02], chest: [10, -8, 0], gr: { p: [-.44, 1.10, .40], d: [.12, .80, .58], e: [0, -.5, .8] }, grab: [0, -.36, 0], al: { p: [.10, 1.24, .46] } }], [.34, { grab: [1, -.36, 0] }],
    [.62, { 'hips@': [0, -.005, -.10], hips: [-6, -10, 0], waist: [-6, -2, 0], chest: [-14, -6, 0], neck: [10, 8, 0], head: [12, 10, 0], gr: chop([-.27, 1.98, .02], [-.02, .62, -.78]), pl: [.8, .1, .5], pr: [-.9, .2, .3], ...plates(-3) }],
    [1.08, { 'hips@': [0, .004, -.12], hips: [-8, -10, 0], waist: [-7, -2, 0], chest: [-17, -6, 0], neck: [12, 8, 0], head: [14, 10, 0], gr: chop([-.27, 2.00, -.04], [-.02, .50, -.87]) }],
    [1.04, { fl: sb.fl }], [1.15, { fl: [.02, .42, .09, 4, -14] }], [1.24, { fl: [.02, .60, 0, 4, 0] }],
    [1.17, { gr: chop([-.22, 1.80, .52], [0, .70, .71]) }, 'lin'], [1.28, { gr: chop([-.15, 1.03, .84], [.01, -.545, .838]) }, 'in'],
    [1.28, { 'hips@': [0, -.26, .20], hips: [16, -8, 0], waist: [10, 0, 0], chest: [20, 0, 0], neck: [-14, 4, 0], head: [-16, 4, 0], fr: [-.05, -.17, 0, -20, 34], pl: [.9, -.3, -.2], pr: [-.8, -.3, -.6] }, 'in'],
    [1.34, { gr: chop([-.15, 1.07, .83], [.01, -.52, .854]), 'hips@': [0, -.30, .21], chest: [25, 0, 0] }], [1.44, { gr: chop([-.15, 1.03, .84], [.01, -.545, .838]) }],
    [1.36, plates(0)], [1.62, plates(74, 6)], [1.80, plates(60)], [2.02, plates(66)],
    [1.72, { 'hips@': [0, -.27, .18], chest: [17, 0, 0], neck: [10, 0, 0], head: [16, 0, 0] }], [2.14, { 'hips@': [0, -.30, .19], chest: [22, 0, 0], neck: [12, 0, 0], head: [22, 0, 0] }], [2.52, { 'hips@': [0, -.28, .18], hips: [15, -8, 0], waist: [9, 0, 0], chest: [18, 0, 0], neck: [4, 2, 0], head: [6, 2, 0], ...plates(62) }],
    [2.56, { gr: chop([-.15, 1.03, .84], [.01, -.545, .838]), grab: [1, -.36, 0] }], [2.82, plates(0)], [2.86, { gr: { p: [-.40, 1.20, .52], d: [.10, .55, .82], e: [0, -.8, .55] } }], [2.84, { grab: [0, -.36, 0] }],
    [2.60, { fl: [.02, .60, 0, 4, 0], fr: [-.05, -.17, 0, -20, 34] }], [2.78, { fl: [.02, .40, .06, 5, 8] }], [2.96, { fl: sb.fl, fr: sb.fr }],
    [3.10, { ...pick(sb, 'gr al waist neck head pl pr'), hips: [1, -18, 0], chest: [-2, -10, 0], 'hips@': [0, -.040, -.01] }], [3.5, sb]] }),
  stagger: SENT.clip({ dur: 2.6, events: [[.16, 'open'], [2.18, 'close']], keys: [
    [.13, { 'hips@': [0, -.03, -.16], hips: [-10, -8, 0], chest: [-20, -20, 0], neck: [-8, 0, 0], head: [-18, 0, 0], gr: { p: [-.72, 1.46, -.02], d: [-.42, .72, -.55], e: [-.6, .1, .8] }, al: { p: [.62, 1.36, .10] } }, 'out'], [.10, plates(0)], [.30, plates(82, 8)], [.48, plates(62)],
    [.06, { fr: sb.fr }], [.18, { fr: [-.10, -.36, .07, -30, 10] }], [.32, { fr: [-.12, -.52, 0, -24, 30] }],
    [.62, { 'hips@': [0, -.53, -.12], hips: [10, -10, 0], waist: [8, 0, 0], chest: [16, 0, 0], neck: [18, 0, 0], head: [24, 0, 0], fr: [-.12, -.52, 0, -14, 46], gr: { p: [-.50, 1.014, .34], d: [.03, 1, -.03], e: [0, 0, 1] }, al: { p: [.32, .92, .34] } }, 'io'],
    [.76, { 'hips@': [0, -.50, -.11], chest: [12, 0, 0] }], [1.20, { 'hips@': [0, -.53, -.115], chest: [16, 0, 0], head: [28, 0, 0], ...plates(66) }], [1.78, { 'hips@': [0, -.51, -.11], hips: [10, -10, 0], chest: [13, 0, 0], waist: [8, 0, 0], neck: [12, 0, 0], head: [14, 0, 0], gr: { p: [-.50, 1.014, .34], d: [.03, 1, -.03], e: [0, 0, 1] }, al: { p: [.32, .94, .34] }, ...plates(60) }],
    [1.86, { fr: [-.12, -.52, 0, -14, 46] }], [2.04, { fr: [-.08, -.34, .05, -28, 12] }], [2.20, { fr: sb.fr }], [2.14, plates(-3)], [2.28, { ...pick(sb, 'gr al waist neck head'), 'hips@': [0, -.03, 0], hips: [0, -18, 0], chest: [-3, -10, 0], ...plates(0) }], [2.6, sb]] }),
  hurt: SENT.clip({ dur: .5, keys: [[.07, { 'hips@': [0, -.075, -.055], hips: [-3, -12, 0], chest: [-11, 2, 3], neck: [-6, 4, 0], head: [-12, 8, 0], al: { p: [.33, 1.27, .33] }, ...plates(10) }, 'out'], [.24, { 'hips@': [0, -.065, .005], chest: [5, -10, 0], head: [4, 16, 0], ...plates(-1) }], [.5, { ...sb }]] }),
  death: SENT.clip({ dur: .95, events: [[.05, 'open']], keys: [
    [.10, { 'hips@': [0, -.06, -.06], chest: [-16, -4, 0], head: [-20, 8, 0], neck: [-6, 0, 0], ...plates(30), gr: { p: [-.62, 1.24, .12], d: [-.20, .92, .20], e: [0, -.2, .9] } }, 'out'],
    [.34, { ...plates(104, 14), pauld_l: [0, 6, -18], pauld_r: [0, -6, 18] }], [.55, { 'hips@': [0, -.56, -.05], hips: [8, -10, 4], waist: [14, 0, 0], chest: [20, 4, 6], neck: [16, 0, 0], head: [30, 0, 8], fr: [-.10, -.17, 0, -30, 52], fl: [.05, .19, 0, 10, 40], gr: { p: [-.60, .74, .26], d: [-.55, .52, .55], e: [.2, -.6, .7] }, al: { p: [.46, .66, .22] } }, 'in'],
    [.66, { 'hips@': [0, -.53, -.05], chest: [16, 4, 6] }], [.95, { 'hips@': [0, -.60, -.03], waist: [22, 0, 0], chest: [30, 6, 10], head: [40, 0, 12], gr: { p: [-.62, .50, .30], d: [-.86, -.10, .50], e: [.2, -.6, .7] }, ...plates(92), pauld_l: [0, 6, -34], pauld_r: [0, -6, 34] }, 'in']] })
};

// ------------------------------------------------------------------ 守楔者：同一套人形解法，雙刃、背扇
const KEEP = biped({ hips: [0, 1.48, 0], waist: [0, 1.57, -.02], chest: [0, 1.84, -.02], neck: [0, 2.50, -.01], head: [0, 2.585, .01], pauld: [.43, 2.40, 0], shoulder: [.47, 2.31, -.01], elbow: [.63, 1.84, -.09], wrist: [.70, 1.47, .20], hip: [.21, 1.43, 0], knee: [.285, .81, .08], ankle: [.305, .185, -.06] },
  [['sword_r', 'hand_r', -.728, 1.375, .305], ['sword_l', 'hand_l', .728, 1.375, .305], ['plate_c', 'chest', 0, 1.80, .165], ['plate_l', 'chest', .10, 1.84, .13], ['plate_r', 'chest', -.10, 1.84, .13], ['plate_l2', 'chest', .15, 1.87, .08], ['plate_r2', 'chest', -.15, 1.87, .08], ['wedge', 'chest', 0, 2.17, .185],
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => ['fan' + i, 'chest', 0, 2.18, -.285]), ['skirt_f', 'hips', 0, 1.50, .13], ['skirt_l', 'hips', .17, 1.50, .01], ['skirt_r', 'hips', -.17, 1.50, .01], ['skirt_b', 'hips', 0, 1.50, -.13]],
  {
    dir: UP, edge: [0, 0, 1], grip: [.728, 1.375, .305], toe: .465, heel: .155,
    after: (c, put) => { skirts(c, put); const [w, tilt] = c.fan; for (let i = 0; i < 7; i++) put.f.q[put.id['fan' + i]] = qe([tilt, 0, 26 * (i - 3) * w]); },          // fan：[收攏 0..1, 前後傾]
    base: { 'hips@': [0, -.075, 0], hips: [4, -12, 0], waist: [0, -4, 0], chest: [3, -6, 0], neck: [0, 10, 0], head: [3, 11, 0], fl: [.06, .25, 0, 10, 0], fr: [-.08, -.22, 0, -34, 0], fan: [0, 0],
      gr: { p: [-.86, 1.50, .28], d: [-.16, .72, .68], e: [0, -.68, .72] }, gl: { p: [.62, 1.66, .56], d: [-.30, .90, .30], e: [-.2, -.35, .9] }, pl: [.8, -.6, -.4], pr: [-.7, -.5, -.6], ...plates(0) },
    springs: [...['pauld_l', 'pauld_r'].map((bone) => ({ bone, k: 300, c: 14, inertia: .26, lim: 8, dir: [bone === 'pauld_l' ? 1 : -1, 0, 0] })), ...['plate_c', 'plate_l', 'plate_r', 'plate_l2', 'plate_r2'].map((bone) => ({ bone, k: 480, c: 18, inertia: .14, lim: 4, dir: UP, mass: .01 })),
      ...['skirt_f', 'skirt_l', 'skirt_r', 'skirt_b'].map((bone) => ({ bone, k: 130, c: 9.5, inertia: .40, lim: 12, mass: .03 })), ...[0, 1, 2, 3, 4, 5, 6].map((i) => ({ bone: 'fan' + i, k: 210 - 18 * Math.abs(i - 3), c: 8, inertia: .22 + .03 * Math.abs(i - 3), lim: 7, dir: [Math.sin((i - 3) * .45), Math.cos((i - 3) * .45), 0], mass: .012 }))]
  });
const kb = KEEP.base, KSLEEP = { 'hips@': [0, -.03, 0], hips: [2, 0, 0], waist: [4, 0, 0], chest: [8, 0, 0], neck: [12, 0, 0], head: [22, 0, 0], fl: [-.02, .02, 0, 8, 0], fr: [.02, .02, 0, -8, 0], fan: [1, 4], gr: { p: [-.20, 1.70, .56], d: [.05, -1, .02], e: [0, .02, 1] }, gl: { p: [.20, 1.70, .56], d: [-.05, -1, .02], e: [0, .02, 1] }, pl: [.9, -.1, -.2], pr: [-.9, -.1, -.2], pauld_l: [0, -8, -22], pauld_r: [0, 8, 22], ...plates(-3) };
export const KEEPER = {
  sleep: KEEP.clip({ dur: 4, loop: true, from: { ...kb, ...KSLEEP }, cycle: () => ({}), fps: .5 }),
  wake: KEEP.clip({ dur: 3.0, from: { ...kb, ...KSLEEP }, events: [[.40, 'eye'], [1.30, 'fan']], keys: [
    [.36, { head: [20, 0, 0], neck: [12, 0, 0], 'hips@': [0, -.05, 0] }], [.80, { head: [-4, 0, 0], neck: [-2, 0, 0] }, 'back'], [.95, { chest: [-4, 0, 0], waist: [-2, 0, 0], 'hips@': [0, .0, 0] }], [.85, { pauld_l: KSLEEP.pauld_l, pauld_r: KSLEEP.pauld_r }], [1.12, { pauld_l: [0, 4, 12], pauld_r: [0, -4, -12] }, 'out'], [1.36, { pauld_l: [0, 0, 0], pauld_r: [0, 0, 0] }],
    [1.16, { fan: [1, 4] }], [1.38, { fan: [-.10, -6] }, 'in'], [1.52, { fan: [.04, 2] }], [1.68, { fan: [0, 0] }], [1.16, plates(-3)], [1.36, plates(10)], [1.6, plates(0)],
    [1.05, { gr: KSLEEP.gr, gl: KSLEEP.gl, pl: KSLEEP.pl, pr: KSLEEP.pr }], [1.30, { gr: { p: [-.42, 1.84, .60], d: [-.10, -.72, .68], e: [0, .68, .72] }, gl: { p: [.42, 1.84, .60], d: [.10, -.72, .68], e: [0, .68, .72] } }], [1.62, { gr: { p: [-.92, 1.72, .30], d: [-.62, .42, .66], e: [-.2, -.6, .8] } }], [1.70, { gl: { p: [.86, 1.76, .40], d: [.52, .50, .69], e: [.2, -.6, .8] } }],
    [1.62, { chest: [-8, 0, 0], 'hips@': [0, .0, -.02] }], [1.70, { fl: KSLEEP.fl, fr: KSLEEP.fr }], [1.88, { fl: [.04, .15, .08, 10, -8] }], [2.04, { fl: kb.fl }], [2.10, { fr: KSLEEP.fr }], [2.26, { fr: [-.03, -.11, .07, -20, 10] }], [2.42, { fr: kb.fr }],
    [2.54, { ...pick(kb, 'gr gl head neck pl pr waist'), hips: [7, -15, 0], chest: [6, -8, 0], 'hips@': [0, -.11, .01] }], [3.0, kb]] }),
  idle: KEEP.clip({ dur: 3.8, loop: true, fps: 30, cycle: (u) => ({ 'hips@': [.005 * breath(u), -.075 - .014 * breath(u - .1), 0], chest: [3 + 1.4 * breath(u - .16), -6 + 1.0 * breath(u - .3), 0], head: [3 - 1.0 * breath(u - .2), 11 - .8 * breath(u - .3), 0], fan: [.035 + .035 * breath(u - .22), 1.2 * breath(u - .25)] }) }),
  walk: KEEP.gait({ T: 1.4, duty: .62, v: 1.05, lift: .10, foot: { l: [-.05, .03, 5], r: [.05, .03, -7], strike: -11, push: 20 }, body: (u) => {
    const c = (f, p) => Math.cos(2 * Math.PI * (f * u - p));
    return { 'hips@': [.040 * c(1, .31), -.105 - .022 * c(2, .13), 0], hips: [5 + 1.2 * c(2, .2), -4 - 7 * c(1, 0), 2.6 * c(1, .31)], waist: [0, 2 * c(1, .02), -1.5 * c(1, .31)], chest: [3 + 1.6 * c(2, .30), -3 + 8 * c(1, .04), -2 * c(1, .33)], neck: [0, 3 - 1.5 * c(1, .05), 0], head: [2 - 1.4 * c(2, .35), 4 - 2.2 * c(1, .06), 0], fan: [.05 + .03 * c(2, .2), 1.5 * c(2, .3)],
      gr: { p: [-.86, 1.47 + .018 * c(2, .25), .26 + .05 * c(1, .02)], d: [-.16, .72, .68 + .05 * c(1, .1)], e: [0, -.68, .72] }, gl: { p: [.66, 1.62 + .018 * c(2, .27), .52 - .05 * c(1, .04)], d: [-.24, .88, .40 - .04 * c(1, .1)], e: [-.2, -.35, .9] } };
  } }),
  alert: KEEP.clip({ dur: 1.6, events: [[.62, 'thud'], [.30, 'fan']], keys: [
    [.14, { head: [10, 4, 0], neck: [4, 4, 0], 'hips@': [0, -.12, 0], fan: [.42, 6] }], [.30, { head: [-8, 11, 0], neck: [-6, 10, 0], fan: [-.08, -5] }, 'out'], [.46, { fan: [0, 1] }],
    [.40, { gr: { p: [-.92, 1.96, .22], d: [-.50, .82, .30], e: [-.2, -.2, .95] }, gl: { p: [.92, 1.96, .26], d: [.50, .82, .30], e: [.2, -.2, .95] }, chest: [-9, -4, 0], 'hips@': [0, -.02, 0], ...plates(8) }],
    [.62, { gr: { p: [-.44, 1.80, .72], d: [.52, .62, .58], e: [.5, -.75, .4] }, gl: { p: [.44, 1.74, .80], d: [-.52, .62, .58], e: [-.5, -.75, .4] }, chest: [7, -5, 0], 'hips@': [0, -.12, .02], ...plates(0) }, 'in'], [.72, { gr: { p: [-.50, 1.79, .70], d: [.44, .68, .58], e: [.4, -.75, .5] }, gl: { p: [.50, 1.74, .78], d: [-.44, .68, .58], e: [-.4, -.75, .5] } }],
    [1.00, { gr: { p: [-.47, 1.78, .71], d: [.47, .66, .58], e: [.4, -.75, .5] }, gl: { p: [.47, 1.73, .78], d: [-.47, .66, .58], e: [-.4, -.75, .5] }, chest: [4, -6, 0] }], [1.6, kb]] }),
  slash: KEEP.clip({ dur: 2.1, events: [[.06, 'tell'], [1.06, 'hit']], keys: [
    [.44, { hips: [2, -28, 0], chest: [-4, -20, 6], waist: [0, -8, 0], neck: [0, 22, 0], head: [2, 26, 0], 'hips@': [-.05, -.13, -.08], fan: [.18, 3], gl: { p: [.48, 1.70, .66], d: [-.62, .70, .35], e: [-.6, -.6, .5] } }], [.50, { gr: swingY([-1.10, 2.05, -.16], [-.62, .66, -.42]) }],
    [.88, { hips: [3, -32, 0], waist: [0, -10, 0], 'hips@': [-.055, -.155, -.10] }], [.92, { chest: [-5, -25, 8], neck: [0, 26, 0], head: [3, 30, 0], gr: swingY([-1.08, 2.10, -.24], [-.50, .70, -.51]) }],
    [.86, { fl: kb.fl, fr: [-.08, -.22, 0, -38, 0] }], [.96, { fl: [.07, .40, .07, 10, -10] }], [1.06, { fl: [.08, .52, 0, 10, 0] }],
    [1.00, { gr: swingY([-1.05, 1.80, .22], [-.92, .32, .22]) }, 'lin'], [1.06, { gr: swingY([-.56, 1.56, .78], [-.34, .06, .94]) }, 'lin'], [1.14, { gr: swingY([.10, 1.40, .84], [.70, -.12, .70]) }, 'lin'], [1.24, { gr: swingY([.46, 1.36, .56], [.97, -.12, -.10]) }, 'out'], [1.38, { gr: swingY([.50, 1.34, .46], [.90, -.10, -.42]) }], [1.62, { gr: swingY([.46, 1.34, .50], [.95, -.02, -.25]) }],
    [1.06, { hips: [7, 12, 0], waist: [0, 9, 0], 'hips@': [.02, -.19, .13], fan: [-.05, -3], gl: { p: [.80, 1.66, .20], d: [.30, .85, .42], e: [0, -.4, .9] } }], [1.13, { chest: [7, 26, -4], neck: [0, -12, 0], head: [2, -16, 0], fr: [-.08, -.22, 0, -8, 22] }], [1.28, { hips: [7, 18, 0], chest: [9, 33, -4], waist: [0, 12, 0], 'hips@': [.02, -.195, .14], fan: [.03, 0], gl: { p: [1.00, 1.60, -.04], d: [.55, .78, .30], e: [.2, -.35, .9] } }], [1.58, { hips: [6, 14, 0], chest: [7, 28, -2] }],
    [1.56, { fl: [.08, .52, 0, 10, 0], fr: [-.08, -.22, 0, -8, 20] }], [1.72, { fl: [.07, .38, .06, 10, 6] }], [1.88, { fl: kb.fl, fr: kb.fr }], [1.92, { ...pick(kb, 'gr gl waist neck head fan'), hips: [4, -15, 0], chest: [3, -9, 0], 'hips@': [0, -.095, 0] }], [2.1, kb]] }),
  heavy: KEEP.clip({ dur: 3.7, events: [[.08, 'tell'], [1.34, 'hit'], [1.46, 'open'], [3.02, 'close']], keys: [
    [.20, { 'hips@': [0, -.17, -.02], chest: [12, -4, 0], gr: { p: [-.62, 1.40, .62], d: [.10, .50, .86], e: [0, -.86, .5] }, gl: { p: [.62, 1.40, .62], d: [-.10, .50, .86], e: [0, -.86, .5] }, fan: [.30, 4] }],
    [.68, { 'hips@': [0, -.01, -.12], hips: [-6, -6, 0], waist: [-6, 0, 0], chest: [-14, -2, 0], neck: [10, 4, 0], head: [12, 6, 0], fan: [-.06, -5], gr: chop([-.40, 2.84, .08], [.10, .70, -.70]), gl: chop([.40, 2.84, .08], [-.10, .70, -.70]), pl: [.9, .1, .4], pr: [-.9, .1, .4], ...plates(-3) }],
    [1.12, { 'hips@': [0, .0, -.15], hips: [-8, -6, 0], waist: [-7, 0, 0], chest: [-17, -2, 0], neck: [12, 4, 0], head: [14, 6, 0], gr: chop([-.40, 2.86, .02], [.08, .56, -.82]), gl: chop([.40, 2.86, .02], [-.08, .56, -.82]) }],
    [1.08, { fl: kb.fl }], [1.20, { fl: [.06, .50, .11, 8, -14] }], [1.30, { fl: [.06, .74, 0, 8, 0] }],
    [1.22, { gr: chop([-.34, 2.60, .66], [.05, .72, .69]), gl: chop([.34, 2.60, .66], [-.05, .72, .69]) }, 'lin'], [1.34, { gr: chop([-.26, 1.16, 1.12], [.06, -.60, .795]), gl: chop([.26, 1.16, 1.12], [-.06, -.60, .795]) }, 'in'],
    [1.34, { 'hips@': [0, -.36, .26], hips: [18, -4, 0], waist: [11, 0, 0], chest: [22, 0, 0], neck: [-16, 2, 0], head: [-16, 2, 0], fan: [.10, 14], fr: [-.08, -.22, 0, -20, 34], pl: [.9, -.3, -.4], pr: [-.9, -.3, -.4] }, 'in'],
    [1.41, { gr: chop([-.26, 1.20, 1.11], [.06, -.58, .81]), gl: chop([.26, 1.20, 1.11], [-.06, -.58, .81]), 'hips@': [0, -.41, .27], chest: [27, 0, 0], fan: [-.08, -6] }], [1.54, { gr: chop([-.26, 1.16, 1.12], [.06, -.60, .795]), gl: chop([.26, 1.16, 1.12], [-.06, -.60, .795]), fan: [.55, 6] }],
    [1.42, plates(0)], [1.70, plates(72, 6)], [1.90, plates(58)], [2.14, plates(64)], [1.84, { 'hips@': [0, -.37, .24], chest: [18, 0, 0], neck: [10, 0, 0], head: [16, 0, 0], fan: [.48, 2] }], [2.28, { 'hips@': [0, -.41, .25], chest: [24, 0, 0], neck: [12, 0, 0], head: [22, 0, 0] }], [2.68, { 'hips@': [0, -.38, .24], hips: [17, -4, 0], waist: [10, 0, 0], chest: [20, 0, 0], neck: [4, 1, 0], head: [6, 1, 0], ...plates(60), fan: [.50, 3] }],
    [2.70, { gr: chop([-.26, 1.16, 1.12], [.06, -.60, .795]), gl: chop([.26, 1.16, 1.12], [-.06, -.60, .795]) }], [2.98, plates(0)], [3.00, { gr: { p: [-.66, 1.50, .72], d: [.0, .40, .90], e: [0, -.9, .4] }, gl: { p: [.62, 1.52, .72], d: [0, .45, .88], e: [0, -.88, .45] }, fan: [-.05, -3] }],
    [2.76, { fl: [.06, .74, 0, 8, 0], fr: [-.08, -.22, 0, -20, 34] }], [2.94, { fl: [.06, .50, .07, 9, 8] }], [3.12, { fl: kb.fl, fr: kb.fr }], [3.26, { ...pick(kb, 'gr gl waist neck head pl pr fan'), hips: [2, -14, 0], chest: [-1, -8, 0], 'hips@': [0, -.055, -.01] }], [3.7, kb]] }),
  // 橫掃一圈：腳不動，上身在腰軸上整整轉一圈
  sweep: KEEP.clip({ dur: 2.9, wrap: 2.0, events: [[.08, 'tell'], [1.24, 'hit']], keys: [
    [.50, { 'hips@': [0, -.20, 0], hips: [4, -20, 0], waist: [0, -44, 0], chest: [6, -22, 0], neck: [0, 34, 0], head: [2, 38, 0], fan: [.50, 5], gr: { chest: true, p: [-1.08, 1.92, .10], d: [-.92, -.10, -.36], e: [-.36, 0, .92] }, gl: { chest: true, p: [.10, 1.86, .60], d: [.95, -.12, .28], e: [.28, 0, -.95] } }],
    [1.02, { 'hips@': [0, -.24, 0], waist: [0, -54, 0], chest: [8, -26, 0], neck: [0, 36, 0], head: [2, 42, 0], fan: [.62, 7] }], [.52, { fl: kb.fl, fr: [-.12, -.22, 0, -44, 0] }],
    [1.02, { gr: { chest: true, p: [-1.08, 1.92, .10], d: [-.92, -.10, -.36], e: [-.36, 0, .92] }, gl: { chest: true, p: [.10, 1.86, .60], d: [.95, -.12, .28], e: [.28, 0, -.95] } }], [1.20, { gl: { chest: true, p: [1.08, 1.92, .10], d: [.98, -.10, -.16], e: [.16, 0, .98] }, chest: [9, 0, 0], neck: [0, 0, 0], head: [2, 0, 0], fan: [-.05, -4] }],
    [1.62, { waist: [0, 372, 0] }, 'io'], [1.62, { gr: { chest: true, p: [-1.10, 1.86, .06], d: [-.96, -.08, -.26], e: [-.26, 0, .96] } }], [1.80, { waist: [0, 352, 0], 'hips@': [0, -.19, 0] }], [1.96, { waist: [0, 356, 0] }], [2.04, { waist: [0, 356, 0] }],
    [1.95, { gr: { chest: true, p: [-1.02, 1.78, .16], d: [-.90, .02, .10], e: [0, -.2, .95] }, gl: { chest: true, p: [1.02, 1.80, .16], d: [.90, .02, .10], e: [0, -.2, .95] }, chest: [9, 0, 0] }], [2.0, { fr: [-.12, -.22, 0, -44, 0] }], [2.16, { fr: [-.10, -.22, .04, -38, 6] }], [2.3, { fr: kb.fr }],
    [2.52, { ...pick(kb, 'gr gl neck head fan'), hips: [4, -14, 0], chest: [2, -8, 0], 'hips@': [0, -.06, 0], waist: [0, 356, 0] }], [2.9, { ...kb, waist: [0, 356, 0] }]] }),
  // 砸地：躍起、雙刃朝下插進地面
  slam: KEEP.clip({ dur: 3.9, events: [[.08, 'tell'], [1.44, 'hit'], [1.56, 'open'], [3.20, 'close']], keys: [
    [.55, { 'hips@': [0, -.44, -.04], hips: [14, -4, 0], waist: [8, 0, 0], chest: [18, 0, 0], neck: [-14, 2, 0], head: [-14, 3, 0], fan: [1, 8], fl: [.06, .10, 0, 10, 0], fr: [-.06, -.10, 0, -16, 0], gr: { p: [-.74, 1.36, -.10], d: [-.22, .30, -.92], e: [-.1, .9, .3] }, gl: { p: [.74, 1.36, -.10], d: [.22, .30, -.92], e: [.1, .9, .3] } }], [.20, { fl: [.06, .18, .04, 10, 0] }],
    [.94, { 'hips@': [0, -.49, -.05], chest: [21, 0, 0], fan: [1.02, 10] }], [.98, { fl: [.06, .10, 0, 10, 0], fr: [-.06, -.10, 0, -16, 0], gr: { p: [-.74, 1.32, -.12], d: [-.22, .26, -.93], e: [-.1, .9, .3] }, gl: { p: [.74, 1.32, -.12], d: [.22, .26, -.93], e: [.1, .9, .3] } }],
    [1.22, { 'hips@': [0, .46, .12], hips: [-4, -4, 0], waist: [-4, 0, 0], chest: [-12, 0, 0], neck: [12, 0, 0], head: [16, 0, 0], fan: [-.08, -6], fl: [.04, .02, .40, 8, 40], fr: [-.04, -.24, .44, -10, 46], gr: { p: [-.40, 3.06, .60], d: [.10, -.80, .58], e: [0, .58, .8] }, gl: { p: [.40, 3.06, .60], d: [-.10, -.80, .58], e: [0, .58, .8] }, pl: [.95, .1, -.1], pr: [-.95, .1, -.1] }, 'out'],
    [1.12, { gr: { p: [-.62, 2.60, .52], d: [-.20, .20, .96], e: [0, .96, .2] }, gl: { p: [.62, 2.60, .52], d: [.20, .20, .96], e: [0, .96, .2] } }], [1.28, { 'hips@': [0, .44, .15] }],
    [1.44, { 'hips@': [0, -.46, .20], hips: [20, -2, 0], waist: [10, 0, 0], chest: [24, 0, 0], neck: [-12, 0, 0], head: [-10, 0, 0], fan: [.0, 12], fl: [.10, .30, 0, 14, 0], fr: [-.10, -.20, 0, -18, 30], gr: { p: [-.34, 1.36, .92], d: [.05, -.975, .21], e: [0, .21, .975] }, gl: { p: [.34, 1.36, .92], d: [-.05, -.975, .21], e: [0, .21, .975] } }, 'in'],
    [1.52, { 'hips@': [0, -.51, .21], chest: [29, 0, 0], fan: [-.10, -4] }], [1.68, { fan: [.50, 6], 'hips@': [0, -.47, .20], chest: [24, 0, 0] }], [1.50, plates(0)], [1.80, plates(76, 6)], [2.00, plates(60)], [2.26, plates(66)], [2.0, { neck: [8, 0, 0], head: [16, 0, 0], chest: [21, 0, 0] }], [2.42, { neck: [12, 0, 0], head: [24, 0, 0], chest: [27, 0, 0], 'hips@': [0, -.50, .20], fan: [.56, 6] }],
    [2.86, { ...plates(62), 'hips@': [0, -.46, .20], hips: [19, -2, 0], waist: [9, 0, 0], chest: [22, 0, 0], neck: [4, 0, 0], head: [6, 0, 0], fan: [.52, 3], gr: { p: [-.34, 1.36, .92], d: [.05, -.975, .21], e: [0, .21, .975] }, gl: { p: [.34, 1.36, .92], d: [-.05, -.975, .21], e: [0, .21, .975] }, fl: [.10, .30, 0, 14, 0], fr: [-.10, -.20, 0, -18, 30], pl: [.95, .1, -.1], pr: [-.95, .1, -.1] }],
    [3.16, { ...plates(0), gr: { p: [-.62, 1.74, .72], d: [-.05, -.40, .91], e: [0, .91, .4] }, gl: { p: [.60, 1.76, .74], d: [.05, -.35, .93], e: [0, .93, .35] }, fan: [-.05, -3], 'hips@': [0, -.20, .06], hips: [8, -8, 0] }], [3.30, { fl: kb.fl, fr: kb.fr }], [3.5, { ...pick(kb, 'gr gl waist neck head pl pr fan'), hips: [2, -13, 0], chest: [-1, -8, 0], 'hips@': [0, -.055, -.01] }], [3.9, kb]] }),
  stagger: KEEP.clip({ dur: 3.0, events: [[.18, 'open'], [2.52, 'close']], keys: [
    [.15, { 'hips@': [0, -.05, -.18], hips: [-9, -6, 0], chest: [-18, -14, 0], neck: [-8, 0, 0], head: [-16, 0, 0], fan: [.30, -12], gr: { p: [-1.12, 1.84, .02], d: [-.50, .72, -.42], e: [-.6, .0, .8] }, gl: { p: [1.10, 1.80, .06], d: [.56, .66, -.40], e: [.6, 0, .8] } }, 'out'], [.12, plates(0)], [.34, plates(80, 8)], [.54, plates(60)],
    [.08, { fr: kb.fr }], [.22, { fr: [-.12, -.44, .08, -30, 10] }], [.38, { fr: [-.14, -.64, 0, -24, 30] }],
    [.72, { 'hips@': [0, -.64, -.14], hips: [12, -6, 0], waist: [8, 0, 0], chest: [18, 0, 0], neck: [16, 0, 0], head: [24, 0, 0], fan: [.75, 8], fr: [-.14, -.64, 0, -14, 46], gr: { p: [-.70, 1.60, .52], d: [.02, -1, .06], e: [0, .06, 1] }, gl: { p: [.74, 1.60, .66], d: [-.02, -1, .06], e: [0, .06, 1] }, pl: [.95, .2, -.2], pr: [-.95, .2, -.2] }, 'io'], [.44, { gr: { p: [-1.02, 1.80, .42], d: [-.66, .05, .75], e: [0, .75, .1] }, gl: { p: [1.02, 1.78, .50], d: [.66, .05, .75], e: [0, .75, .1] } }],
    [.88, { 'hips@': [0, -.60, -.13], chest: [14, 0, 0] }], [1.40, { 'hips@': [0, -.64, -.14], chest: [19, 0, 0], head: [28, 0, 0], ...plates(65), fan: [.82, 10] }], [2.06, { 'hips@': [0, -.61, -.13], hips: [12, -6, 0], waist: [8, 0, 0], chest: [15, 0, 0], neck: [12, 0, 0], head: [14, 0, 0], ...plates(60), fan: [.75, 6], gr: { p: [-.70, 1.60, .52], d: [.02, -1, .06], e: [0, .06, 1] }, gl: { p: [.74, 1.60, .66], d: [-.02, -1, .06], e: [0, .06, 1] }, pl: [.95, .2, -.2], pr: [-.95, .2, -.2] }],
    [2.14, { fr: [-.14, -.64, 0, -14, 46] }], [2.34, { fr: [-.10, -.42, .06, -28, 12] }], [2.52, { fr: kb.fr }], [2.46, plates(-3)], [2.36, { gr: { p: [-.92, 1.74, .56], d: [-.30, -.12, .95], e: [0, .95, .1] }, gl: { p: [.88, 1.78, .62], d: [.25, -.05, .96], e: [0, .96, .05] } }], [2.62, { ...pick(kb, 'gr gl waist neck head pl pr'), fan: [-.05, -3], 'hips@': [0, -.045, 0], hips: [1, -13, 0], chest: [-2, -8, 0], ...plates(0) }], [3.0, kb]] }),
  hurt: KEEP.clip({ dur: .55, keys: [[.08, { 'hips@': [0, -.095, -.05], hips: [-1, -9, 0], chest: [-7, 1, 2], neck: [-5, 4, 0], head: [-10, 5, 0], fan: [.16, -5], ...plates(8) }, 'out'], [.27, { 'hips@': [0, -.09, .005], chest: [5, -8, 0], head: [5, 12, 0], fan: [-.03, 2], ...plates(-1) }], [.55, { ...kb }]] }),
  death: KEEP.clip({ dur: 1.0, events: [[.05, 'open']], keys: [
    [.12, { 'hips@': [0, -.08, -.08], chest: [-16, -4, 0], head: [-20, 8, 0], neck: [-6, 0, 0], fan: [-.2, -10], ...plates(30), gr: { p: [-1.05, 1.72, .22], d: [-.40, .75, .50], e: [0, -.5, .8] }, gl: { p: [.98, 1.72, .36], d: [.35, .75, .52], e: [0, -.5, .8] } }, 'out'],
    [.36, { ...plates(102, 14), pauld_l: [0, 6, -18], pauld_r: [0, -6, 18] }], [.60, { 'hips@': [0, -.72, -.05], hips: [8, -8, 3], waist: [12, 0, 0], chest: [20, 3, 5], neck: [16, 0, 0], head: [30, 0, 8], fan: [.9, 10], fr: [-.16, -.22, 0, -30, 52], fl: [.10, .25, 0, 14, 40], gr: { p: [-1.02, .92, .42], d: [-.60, -.14, .78], e: [0, -.9, -.2] }, gl: { p: [1.00, .92, .50], d: [.60, -.14, .78], e: [0, -.9, -.2] } }, 'in'],
    [.70, { 'hips@': [0, -.68, -.05], chest: [16, 3, 5] }], [1.0, { 'hips@': [0, -.78, -.03], waist: [20, 0, 0], chest: [30, 5, 9], head: [40, 0, 12], fan: [1.1, 24], gr: { p: [-1.02, .62, .44], d: [-.62, -.10, .78], e: [0, -.9, -.2] }, gl: { p: [1.00, .62, .50], d: [.62, -.10, .78], e: [0, -.9, -.2] }, ...plates(92), pauld_l: [0, 6, -34], pauld_r: [0, -6, 34] }, 'in']] })
};

// ------------------------------------------------------------------ 楔蛛：六足各自反解
const HUB = .20, KNEE = .58, TOP = .80, LEGY = TOP - .05, TIP = .020;
const SPID = (() => {
  const az = [0, 1, 2, 3, 4, 5].map((k) => (30 + 60 * k) * D), at = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r], q0 = az.map((a) => a / D);
  const bones = [['root', null, 0, 0, 0], ['body', 'root', 0, TOP, 0], ['head', 'body', 0, TOP - .095, .12], ['fang', 'body', 0, TOP - .15, 0], ...az.flatMap((a, k) => [['fem' + k, 'body', ...at(a, HUB, LEGY), q0[k]], ['leafl' + k, 'fem' + k, ...at(a, HUB, TOP), q0[k]], ['leafr' + k, 'fem' + k, ...at(a, HUB, TOP), q0[k]], ['tib' + k, 'fem' + k, ...at(a, KNEE, LEGY), q0[k]]])];
  const A = KNEE - HUB, B = Math.hypot(LEGY, TIP), down = az.map((a) => unit([Math.sin(a) * TIP, -LEGY, Math.cos(a) * TIP]));
  /**
   * 控制項：body body@ head fang@；leaf [對折角]、flat [腿節平貼成地磚的程度]（可寫成 leaf3、flat3 只動一條腿）、tuck [脛節收進底下的程度]；
   * jack [身體高度跟著脛節走的程度]：六根脛節一起往下撐，把整塊地磚頂起來；f0..f5：[x, z, 抬高] 相對站姿的腳位；span [站姿半徑]
   */
  const solve = (c, put) => {
    const { f, id } = put, tk = clamp(c.tuck[0], 0, 1), o = f.o[id.body];
    if (c.jack[0] > 0) f.o[id.body] = [o[0], mix(o[1], B * Math.cos(88 * D * tk) - LEGY + .002, c.jack[0]), o[2]];
    put.fk('root', 'body');
    for (let k = 0; k < 6; k++) {
      const a = az[k], out = [Math.sin(a), 0, Math.cos(a)], side = cross(UP, out), Yq = qa(UP, a), loc = (e) => qm(qm(Yq, qe(e)), qi(Yq));
      const F = c['f' + k] ?? [0, 0, 0], T = [out[0] * c.span[0] + F[0], F[2] + .005, out[2] * c.span[0] + F[1]], H = put.point('body', put.at[id['fem' + k]]), bq = put.Q('body');
      const [K, E] = reach(H, T, A, B, add(qv(bq, UP), mul(out, .25))), u = unit(sub(K, H)), v = unit(sub(E, K)), n = unit(cross(u, v));
      const i = id['fem' + k], j = id['tib' + k], t = clamp((c['flat' + k] ?? c.flat)[0], 0, 1);
      put.world('fem' + k, turn(out, side, u, n));
      put.world('tib' + k, turn(down[k], side, v, n));
      if (t > 0) { f.q[i] = qslerp0(f.q[i], 1 - t); const tq = loc([88 * tk, 0, 0]); f.q[j] = qm(tq, qslerp0(qm(qi(tq), f.q[j]), 1 - t)); }
      const w = (c['leaf' + k] ?? c.leaf)[0];
      f.q[id['leafl' + k]] = loc([0, 0, -w]);
      f.q[id['leafr' + k]] = loc([0, 0, w]);
    }
  };
  return rig(bones, { solve, base: { 'body@': [0, -.36, 0], body: [-3, 0, 0], head: [6, 0, 0], leaf: [56], flat: [0], tuck: [0], jack: [0], span: [.62], 'fang@': [0, 0, -.10] },
    springs: az.flatMap((_, k) => ['leafl', 'leafr'].map((b) => ({ bone: b + k, k: 520, c: 16, inertia: .10, lim: 5, dir: [b === 'leafl' ? 1 : -1, 0, 0], mass: .008 }))) });
})();
const cb = SPID.base, FLAT = { 'body@': [0, .019 - TOP, 0], body: [0, 0, 0], head: [0, 0, 0], leaf: [0], flat: [1], tuck: [1], jack: [0], span: [.60], 'fang@': [0, 0, -.10] };
const six = (fn) => Object.assign({}, ...[0, 1, 2, 3, 4, 5].map(fn));
export const CRAWLER = {
  sleep: SPID.clip({ dur: 3, loop: true, from: { ...cb, ...FLAT }, cycle: () => ({}), fps: .5 }),
  // 地磚先彈一下，六根脛節撐開把它頂成一張桌子，折片再一片片對折成腿殼、身體落進蜘蛛的站姿
  wake: SPID.clip({ dur: 1.5, from: { ...cb, ...FLAT }, events: [[.10, 'crease'], [.70, 'eye']], keys: [
    [.05, { leaf: [0], 'body@': FLAT['body@'] }], [.14, { leaf: [7], 'body@': [0, .062 - TOP, 0] }, 'out'], [.26, { leaf: [2], 'body@': [0, .050 - TOP, 0], jack: [0], tuck: [1] }], [.34, { jack: [1] }], [.56, { tuck: [-.0], leaf: [0], body: [0, 0, 0] }, 'io'], [.60, { 'body@': [0, 0, 0], jack: [1] }], [.62, { jack: [0] }], [.64, { 'body@': [0, 0, 0], span: [.60] }],
    ...[0, 1, 2, 3, 4, 5].flatMap((k) => { const t = .60 + [0, .04, .09, .13, .09, .04][k]; return [[t, { ['flat' + k]: [1], ['leaf' + k]: [0] }], [t + .20, { ['flat' + k]: [0], ['leaf' + k]: [74] }, 'io'], [t + .32, { ['leaf' + k]: [49] }], [t + .44, { ['leaf' + k]: [56] }]]; }),
    [.92, { 'body@': [0, -.42, 0], body: [5, 0, 0], span: [.62], head: [0, 0, 0] }, 'io'], [1.04, { 'body@': [0, -.39, 0], body: [-7, 0, 0], head: [-12, 0, 0] }], [1.18, { head: [-6, 26, 0] }], [1.34, { head: [2, -20, 0], 'body@': [0, -.35, 0], body: [-2, 0, 0] }], [1.5, pick(cb, 'body@ body head')]] }),
  idle: SPID.clip({ dur: 2.4, loop: true, fps: 30, cycle: (u) => ({ 'body@': [.006 * breath(u), -.36 + .012 * breath(u - .1), 0], body: [-3 + 1.2 * breath(u - .2), 2 * breath(u), 0], head: [6 - 3 * breath(u - .15), 9 * breath(u * 1) * Math.abs(breath(u)), 0], leaf: [56 + 2.5 * breath(u - .3)] }) }),
  walk: SPID.clip({ dur: .52, loop: true, speed: 1.6, cycle: (u) => {
    const duty = .56, T = .52, v = 1.6, h = v * duty * T / 2, c = { 'body@': [0, -.355 + .010 * Math.cos(4 * Math.PI * (u - .16)), 0], body: [-1 + 1.2 * Math.cos(4 * Math.PI * (u - .2)), 1.6 * breath(u), 2.2 * breath(u - .05)], head: [3, -2 * breath(u), 0], leaf: [55] };
    for (let k = 0; k < 6; k++) { const w = (u + (k % 2) * .5) % 1; if (w < duty) c['f' + k] = [0, mix(h, -h, w / duty), 0]; else { const s = (w - duty) / (1 - duty), m = -v * (1 - duty) * T, s2 = s * s, s3 = s2 * s; c['f' + k] = [0, -h * (2 * s3 - 3 * s2 + 1) + h * (3 * s2 - 2 * s3) + m * (2 * s3 - 3 * s2 + s), .13 * Math.sin(Math.PI * s) ** 1.1]; c['leaf' + k] = [55 + 7 * Math.sin(Math.PI * s)]; } }
    return c;
  } }),
  // 撲擊：前兩腿高舉、楔刺外露 → 整隻往前彈出，楔刺打到底
  lunge: SPID.clip({ dur: 1.9, events: [[.05, 'tell'], [.98, 'hit']], keys: [
    [.32, { 'body@': [0, -.42, -.16], body: [-24, 0, 0], head: [20, 0, 0], 'fang@': [0, 0, .02], leaf1: [40], leaf2: [40], leaf3: [40], leaf4: [40], leaf0: [24], leaf5: [24] }], [.12, { f0: [0, 0, 0], f5: [0, 0, 0] }], [.36, { f0: [.02, -.06, .62], f5: [-.02, -.06, .62] }],
    [.84, { 'body@': [0, -.41, -.20], body: [-28, 0, 0], head: [24, 0, 0], 'fang@': [0, 0, .06], f0: [.04, -.02, .66], f5: [-.04, -.02, .66], leaf0: [18], leaf5: [18], leaf1: [36], leaf2: [36], leaf3: [36], leaf4: [36] }],
    [.98, { 'body@': [0, -.40, .36], body: [10, 0, 0], head: [-10, 0, 0], 'fang@': [0, 0, .30], f0: [.03, .34, 0], f5: [-.03, .34, 0], leaf0: [64], leaf5: [64], leaf1: [62], leaf2: [66], leaf3: [66], leaf4: [62] }, 'in'],
    [1.06, { 'body@': [0, -.44, .38], body: [13, 0, 0], 'fang@': [0, 0, .32] }], [1.26, { 'body@': [0, -.42, .33], body: [8, 0, 0], 'fang@': [0, 0, .28] }],
    ...[[1, 0], [4, 0], [2, .06], [3, .06]].flatMap(([k, d]) => [[.96 + d, { ['f' + k]: [0, 0, 0] }], [1.05 + d, { ['f' + k]: [0, .14, .10] }], [1.14 + d, { ['f' + k]: [0, .26, 0] }], [1.42 + d, { ['f' + k]: [0, .26, 0] }], [1.52 + d, { ['f' + k]: [0, .12, .08] }], [1.62 + d, { ['f' + k]: [0, 0, 0] }]]),
    [1.36, { f0: [.03, .34, 0], f5: [-.03, .34, 0] }], [1.50, { f0: [.01, .16, .10] }], [1.62, { f0: [0, 0, 0] }], [1.56, { f5: [-.01, .16, .10] }], [1.70, { f5: [0, 0, 0] }], [1.66, { 'body@': [0, -.34, -.02], body: [-5, 0, 0], head: [8, 0, 0], 'fang@': [0, 0, -.10], ...six((k) => ({ ['leaf' + k]: [56] })) }], [1.9, pick(cb, 'body@ body head')]] }),
  stagger: SPID.clip({ dur: 2.2, events: [[.20, 'open'], [1.86, 'close']], keys: [
    [.10, { 'body@': [0, -.28, -.12], body: [-20, 6, 8], leaf: [66] }, 'out'], [.34, { 'body@': [0, -.475, -.14], body: [-3, 8, 5], span: [.84], leaf: [14], head: [24, 0, 0] }, 'in'], [.44, { 'body@': [0, -.43, -.14], body: [2, 8, -4] }], [.56, { 'body@': [0, -.470, -.14], body: [-1, 8, 3], leaf: [20] }],
    ...[.8, 1.05, 1.3].flatMap((t, i) => [[t, { 'body@': [0, -.450, -.14], body: [1, 8 + i, -2], leaf: [26] }], [t + .1, { 'body@': [0, -.472, -.14], body: [-1, 8 + i, 2], leaf: [18] }]]),
    [1.52, { 'body@': [0, -.475, -.14], body: [0, 9, 0], span: [.84], leaf: [16], head: [24, 0, 0] }], [1.84, { 'body@': [0, -.30, -.02], body: [-6, 2, 0], span: [.60], leaf: [66], head: [0, 0, 0] }], [2.2, cb]] }),
  hurt: SPID.clip({ dur: .42, keys: [[.06, { 'body@': [0, -.44, -.07], body: [-13, 5, 5], leaf: [44] }, 'out'], [.20, { 'body@': [0, -.345, .01], body: [1, -2, -2], leaf: [59] }], [.42, cb]] }),
  death: SPID.clip({ dur: .92, events: [[.05, 'open']], keys: [
    [.12, { 'body@': [0, -.22, -.05], body: [-16, 0, 10], leaf: [20] }, 'out'], [.42, { span: [.40], ...six((k) => ({ ['f' + k]: [0, 0, .06 + .03 * (k % 2)] })) }], [.46, { 'body@': [0, -.44, -.05], body: [8, 14, -14], leaf: [82] }, 'in'], [.58, { 'body@': [0, -.40, -.05], body: [4, 14, -10] }], [.92, { 'body@': [0, -.45, -.05], body: [7, 18, -15], leaf: [100], head: [40, 0, 0], span: [.30], ...six((k) => ({ ['f' + k]: [0, 0, .10 + .06 * (k % 3)] })) }]] })
};

// ------------------------------------------------------------------ 鋼鶴：原點是正下方的地面，身體中心約在 .8 m；飛行高度由網頁加
const BIRD = (() => {
  const C = { leg: [.070, .760, -.060], shin: [.085, .430, -.120], foot: [.090, .045, -.030] }, m = (p, s) => [p[0] * s, p[1], p[2]];
  const bones = [['root', null, 0, 0, 0], ['body', 'root', 0, .80, 0], ['neck', 'body', 0, .855, .235], ['neck2', 'neck', 0, 1.080, .400], ['head', 'neck2', 0, 1.340, .455], ['tail', 'body', 0, .835, -.215],
    ...[['l', 1], ['r', -1]].flatMap(([q, s]) => [['wing_' + q, 'body', .095 * s, .885, .02], ['wing2_' + q, 'wing_' + q, .520 * s, .930, .030], ['wing3_' + q, 'wing2_' + q, .900 * s, .950, .020], ['leg_' + q, 'body', ...m(C.leg, s)], ['shin_' + q, 'leg_' + q, ...m(C.shin, s)], ['foot_' + q, 'shin_' + q, ...m(C.foot, s)]])];
  /** 控制項：各骨骼直接給角度，右翼由左翼鏡射（w1 w2 w3：[上下, 前後掃, 扭轉]，正＝往上、往後、前緣往下；wr1.. 可另給右翼）；stand [腳踩地的程度]、fl fr [x, z, 抬高] */
  const solve = (c, put) => {
    const { f, id } = put;
    for (const [q, s] of [['l', 1], ['r', -1]]) for (const [b, k] of [['wing_', 1], ['wing2_', 2], ['wing3_', 3]]) { const [up, back, tw] = (s < 0 ? c['wr' + k] : null) ?? c['w' + k]; f.q[id[b + q]] = qe([tw, back * s, up * s]); }
    put.fk('root', 'body');
    const st = c.stand[0];
    for (const [q, s] of [['l', 1], ['r', -1]]) {
      const a = m(C.leg, s), k = m(C.shin, s), g = m(C.foot, s), H = put.point('body', a), F = c['f' + q], T = [g[0] + F[0], g[1] + F[2], g[2] + F[1]], u0 = unit(sub(k, a)), v0 = unit(sub(g, k)), n0 = unit(cross(u0, v0));
      const li = id['leg_' + q], si = id['shin_' + q], fi = id['foot_' + q], free = [f.q[li], f.q[si], f.q[fi]];
      if (st > 0) {
        const [K, E] = reach(H, T, len(sub(k, a)), len(sub(g, k)), [0, .1, -1]), u = unit(sub(K, H)), v = unit(sub(E, K)), n = unit(cross(u, v));
        put.world('leg_' + q, turn(u0, n0, u, n));
        put.world('shin_' + q, turn(v0, n0, v, n));
        put.world('foot_' + q, ID);
        if (st < 1) [li, si, fi].forEach((i, j) => { f.q[i] = qm(free[j], qslerp0(qm(qi(free[j]), f.q[i]), st)); });
      }
    }
  };
  return rig(bones, { solve, base: { 'body@': [0, 0, 0], body: [4, 0, 0], neck: [6, 0, 0], neck2: [6, 0, 0], head: [4, 0, 0], tail: [4, 0, 0], w1: [6, 0, 0], w2: [2, 0, 0], w3: [0, 0, 0], stand: [0], fl: [0, 0, 0], fr: [0, 0, 0], leg_l: [62, 0, 0], leg_r: [66, 0, 0], shin_l: [22, 0, 0], shin_r: [18, 0, 0], foot_l: [62, 0, 0], foot_r: [62, 0, 0] },
    springs: [{ bone: 'tail', k: 200, c: 11, inertia: .5, lim: 14, dir: [0, 0, -1] }, ...['l', 'r'].map((q) => ({ bone: 'wing3_' + q, k: 380, c: 14, inertia: .34, lim: 16, dir: [q === 'l' ? 1 : -1, 0, 0], mass: .012 })), { bone: 'head', k: 420, c: 20, inertia: .35, lim: 8, dir: [0, 0, 1] }] });
})();
const bb = BIRD.base, PERCH = { 'body@': [0, -.02, 0], body: [-6, 0, 0], neck: [-14, 0, 0], neck2: [24, 0, 0], head: [44, 0, 0], tail: [-12, 0, 0], w1: [58, 14, 0], w2: [14, 4, 0], w3: [6, 0, 0], stand: [1] };
const flap = (u, amp = 1) => { const p = (x) => { const s = ((x % 1) + 1) % 1; return s < .42 ? Math.cos(Math.PI * s / .42) : -Math.cos(Math.PI * (s - .42) / .58); }; return { w1: [9 + 33 * amp * p(u), 4 - 6 * amp * p(u - .12), -9 * amp * p(u - .22)], w2: [2 + 17 * amp * p(u - .10), 5 + 6 * amp * p(u - .3), 0], w3: [15 * amp * p(u - .18), 4 + 6 * amp * p(u - .34), 0], lift: p(u - .24) }; };      // 下拍快、上收慢；翼尖慢半拍
export const CRANE = {
  sleep: BIRD.clip({ dur: 3, loop: true, from: { ...bb, ...PERCH }, cycle: () => ({}), fps: .5 }),
  wake: BIRD.clip({ dur: 1.7, from: { ...bb, ...PERCH }, events: [[.22, 'eye'], [.98, 'flap']], keys: [
    [.20, { head: [44, 0, 0], neck2: [24, 0, 0] }], [.42, { head: [-4, 0, 0], neck2: [-4, 0, 0], neck: [-6, 0, 0] }, 'back'], [.56, { head: [4, 26, 0] }], [.72, { head: [4, -8, 0], 'body@': [0, -.02, 0], body: [-6, 0, 0] }],
    [.40, { w1: [58, 14, 0], w2: [14, 4, 0], w3: [6, 0, 0] }], [.66, { w1: [16, 0, 0], w2: [-4, 0, 0], w3: [-16, 0, 0] }, 'io'], [.90, { 'body@': [0, -.15, 0], body: [8, 0, 0], w1: [66, -4, 10], w2: [16, 2, 0], w3: [14, 4, 0], tail: [-10, 0, 0] }], [1.06, { stand: [1] }],
    [1.08, { w1: [-34, 8, -12], w2: [-14, 0, 0], w3: [-14, 0, 0], 'body@': [0, .16, 0], body: [-10, 0, 0], tail: [14, 0, 0] }, 'in'], [1.10, { 'body@': [0, .18, 0] }], [1.22, { stand: [0] }], [1.40, { w1: [38, -2, 6], w2: [18, 6, 0], w3: [10, 6, 0], 'body@': [0, .02, 0], body: [2, 0, 0], neck: [6, 0, 0], neck2: [6, 0, 0], head: [4, 0, 0] }], [1.7, bb]] }),
  fly: BIRD.clip({ dur: 1.05, loop: true, cycle: (u) => { const { lift, ...w } = flap(u), c = (p) => Math.cos(2 * Math.PI * (u - p)); return { ...w, 'body@': [0, -.055 * lift, .012 * c(.3)], body: [6 - 4 * c(.35), 0, 0], neck: [5 + 4 * c(.42), 0, 0], neck2: [6 - 3 * c(.48), 0, 0], head: [3 + 2 * c(.5), 0, 0], tail: [4 + 7 * c(.55), 0, 0], leg_l: [62 + 4 * c(.6), 0, 0], leg_r: [66 + 4 * c(.64), 0, 0] }; } }),
  // 俯衝：仰身張翼、喙尖對準 → 收翼直刺
  dive: BIRD.clip({ dur: 2.0, events: [[.05, 'tell'], [1.00, 'hit']], keys: [
    [.34, { 'body@': [0, .20, -.18], body: [-34, 0, 0], neck: [26, 0, 0], neck2: [28, 0, 0], head: [22, 0, 0], tail: [26, 0, 0], w1: [58, -12, 14], w2: [18, -6, 0], w3: [10, -6, 0], leg_l: [40, 0, 0], leg_r: [44, 0, 0] }],
    [.82, { 'body@': [0, .25, -.26], body: [-38, 0, 0], neck: [18, 0, 0], neck2: [36, 0, 0], head: [26, 0, 0], w1: [66, -14, 16], w2: [20, -6, 0], w3: [14, -8, 0], tail: [30, 0, 0] }],
    [.92, { w1: [26, 34, 0], w2: [2, 30, 0], w3: [0, 24, 0] }, 'lin'], [1.00, { 'body@': [0, -.24, .42], body: [30, 0, 0], neck: [32, 0, 0], neck2: [18, 0, 0], head: [-30, 0, 0], tail: [-6, 0, 0], w1: [14, 58, 0], w2: [2, 26, 0], w3: [0, 18, 0], leg_l: [78, 0, 0], leg_r: [80, 0, 0] }, 'in'],
    [1.10, { 'body@': [0, -.28, .50], body: [27, 0, 0] }], [1.12, { w1: [16, 56, 0], w2: [2, 26, 0], w3: [0, 18, 0], neck: [30, 0, 0], neck2: [16, 0, 0], head: [-28, 0, 0] }], [1.38, { w1: [44, -10, 18], w2: [18, -4, 0], w3: [12, 0, 0], 'body@': [0, -.10, .34], body: [-18, 0, 0], neck: [16, 0, 0], neck2: [14, 0, 0], head: [8, 0, 0], tail: [24, 0, 0] }],
    [1.62, { w1: [-26, 6, -8], w2: [-12, 4, 0], w3: [-10, 0, 0], 'body@': [0, .06, .10], body: [-4, 0, 0] }], [2.0, bb]] }),
  stagger: BIRD.clip({ dur: 2.4, from: { ...bb, wr1: bb.w1, wr2: bb.w2, wr3: bb.w3 }, events: [[.34, 'thud'], [2.0, 'flap']], keys: [
    [.12, { body: [-20, 14, 24], w1: [50, -10, 0], wr1: [4, 10, 0], neck: [-20, 0, 0], head: [-14, 0, 0] }, 'out'], [.36, { 'body@': [0, -.598, 0], body: [6, 20, 9], w1: [-3, 6, 0], w2: [-3, 8, 0], w3: [-1, 10, 0], wr1: [7, 14, 0], wr2: [-10, 14, 0], wr3: [-4, 12, 0], neck: [62, 0, 0], neck2: [10, 0, 0], head: [-70, 0, 0], tail: [0, 0, 0], leg_l: [84, 0, 24], leg_r: [84, 0, -24], shin_l: [6, 0, 0], shin_r: [6, 0, 0] }, 'in'],
    [.46, { 'body@': [0, -.560, 0], body: [2, 20, 5] }], [.58, { 'body@': [0, -.598, 0], body: [6, 20, 8] }], ...[.86, 1.16, 1.46].flatMap((t) => [[t, { w1: [10, 4, 0], wr1: [18, 10, 0], neck: [50, 0, 0], head: [-58, 0, 0] }], [t + .12, { w1: [-3, 6, 0], wr1: [7, 14, 0], neck: [62, 0, 0], head: [-70, 0, 0] }]]),
    [1.72, { 'body@': [0, -.598, 0], body: [6, 20, 8], w1: [-3, 6, 0], w2: [-3, 8, 0], w3: [-1, 10, 0], wr1: [7, 14, 0], wr2: [-10, 14, 0], wr3: [-4, 12, 0], neck: [62, 0, 0], neck2: [10, 0, 0], head: [-70, 0, 0], leg_l: [84, 0, 24], leg_r: [84, 0, -24], shin_l: [6, 0, 0], shin_r: [6, 0, 0] }], [1.96, { w1: [56, 0, 0], w2: [18, 0, 0], w3: [10, 0, 0], wr1: [56, 0, 0], wr2: [18, 0, 0], wr3: [10, 0, 0], neck: [10, 0, 0], neck2: [6, 0, 0], head: [-14, 0, 0] }],
    [2.14, { w1: [-28, 6, 0], wr1: [-28, 6, 0], w2: [-10, 0, 0], wr2: [-10, 0, 0], w3: [-10, 0, 0], wr3: [-10, 0, 0], 'body@': [0, .10, 0], body: [-8, 4, 0] }, 'in'], [2.4, { ...bb, wr1: bb.w1, wr2: bb.w2, wr3: bb.w3 }]] }),
  hurt: BIRD.clip({ dur: .42, keys: [[.07, { 'body@': [0, -.07, -.10], body: [-16, 8, 8], neck: [-12, 0, 0], head: [-14, 0, 0], w1: [34, -8, 0], w3: [16, 0, 0] }, 'out'], [.22, { 'body@': [0, .03, .01], body: [8, -2, -3], neck: [10, 0, 0], head: [8, 0, 0], w1: [-12, 4, 0], w3: [-8, 0, 0] }], [.42, bb]] }),
  death: BIRD.clip({ dur: .92, events: [[.05, 'open']], keys: [
    [.12, { body: [-26, 10, 18], w1: [70, -6, 0], w2: [26, 0, 0], neck: [-26, 0, 0], neck2: [-10, 0, 0], head: [-20, 0, 0] }, 'out'], [.46, { 'body@': [0, -.40, 0], body: [18, 60, -34], w1: [84, 20, 0], w2: [60, 10, 0], w3: [40, 0, 0], neck: [30, 0, 0], neck2: [10, 0, 0], head: [-30, 0, 0] }, 'in'], [.92, { 'body@': [0, -.45, 0], body: [22, 120, -48], w1: [96, 26, 0], w2: [104, 16, 0], w3: [70, 0, 0], neck: [44, 0, 0], neck2: [-6, 0, 0], head: [-54, 0, 0], leg_l: [100, 0, 0], leg_r: [104, 0, 0] }]] })
};

// ------------------------------------------------------------------ 寶箱：星扣一轉，四片折蓋依序往外倒
const BOX = rig([['base', null, 0, 0, 0], ['lid', 'base', 0, .43, 0], ['lid0', 'lid', 0, .442, .338], ['lid1', 'lid', .538, .442, 0, 90], ['lid2', 'lid', 0, .442, -.338, 180], ['lid3', 'lid', -.538, .442, 0, 270]], { base: { lid0: [0, 0, 0], lid1: [0, 0, 0], lid2: [0, 0, 0], lid3: [0, 0, 0], 'lid@': [0, 0, 0] } });
export const CHEST = {
  closed: BOX.clip({ dur: 2, loop: true, cycle: () => ({}), fps: .5 }),
  open: BOX.clip({ dur: 1.7, events: [[.16, 'unlock'], [.42, 'open']], keys: [
    [.10, { 'lid@': [0, -.006, 0] }], [.20, { 'lid@': [0, .016, 0] }, 'out'], [.34, { 'lid@': [0, .012, 0] }], [.50, { 'lid@': [0, 0, 0] }],
    ...[[0, .30, 152, 1.0], [1, .42, 126, .9], [3, .48, 126, .9], [2, .56, 100, .8]].flatMap(([k, t, a, d]) => [[t, { ['lid' + k]: [0, 0, 0] }], [t + .10, { ['lid' + k]: [8, 0, 0] }], [t + .10 + .42 * d, { ['lid' + k]: [a + 9, 0, 0] }, 'in'], [t + .24 + .42 * d, { ['lid' + k]: [a - 5, 0, 0] }], [t + .40 + .42 * d, { ['lid' + k]: [a, 0, 0] }]])] })
};

// ------------------------------------------------------------------ 第一人稱手臂：原點在眼睛，右手在 -x（畫面右邊）
const FP = (() => {
  const P = { sh: [-.200, -.285, -.060], el: [-.340, -.440, .130], wr: [-.260, -.350, .382], gr: [-.250, -.300, .460] }, m = (p, s) => [p[0] * s, p[1], p[2]];
  const bones = [['root', null, 0, 0, 0], ...[['r', 1], ['l', -1]].flatMap(([q, s]) => [['uarm_' + q, 'root', ...m(P.sh, s)], ['arm_' + q, 'uarm_' + q, ...m(P.el, s)], ['hand_' + q, 'arm_' + q, ...m(P.wr, s)], ...(q === 'r' ? ['sword_a', 'sword_b'] : ['crystal']).map((b) => [b, 'hand_' + q, ...m(P.gr, s)])])];
  /** gr gl：{ p: 握點, d: 劍（結晶）的方向, e: 指節那一側的方向 }；uarm_r@ 是肩膀往前送的量；pr pl 手肘方向 */
  const prep = (c, env) => {
    const r = { ...c };
    for (const k of ['gr', 'gl']) { const g = r[k]; if (!g || Array.isArray(g)) continue; const v = sub(g.p, add(m(P.sh, k === 'gr' ? 1 : -1), env['uarm_' + k[1] + '@'] ?? [0, 0, 0])); r[k] = [...v, len(v), ...turn(UP, [0, 0, 1], g.d, g.e)]; }
    return r;
  };
  const solve = (c, put) => {
    for (const [q, s] of [['r', 1], ['l', -1]]) {
      put.fk('root', 'uarm_' + q);
      const w = c['g' + q], R0 = put.Q('root'), S = put.P('uarm_' + q), H = qm(R0, qn(w.slice(4))), T = add(add(S, qv(R0, mul(unit(w.slice(0, 3)), w[3]))), qv(H, sub(m(P.wr, s), m(P.gr, s))));
      const u0 = unit(sub(m(P.el, s), m(P.sh, s))), v0 = unit(sub(m(P.wr, s), m(P.el, s))), n0 = unit(cross(u0, v0)), [K, E] = reach(S, T, len(sub(P.el, P.sh)), len(sub(P.wr, P.el)), qv(R0, c['p' + q])), u = unit(sub(K, S)), v = unit(sub(E, K)), n = unit(cross(u, v));
      put.world('uarm_' + q, turn(u0, n0, u, n));
      put.world('arm_' + q, turn(v0, n0, v, n));
      put.world('hand_' + q, H);
    }
  };
  return rig(bones, { solve, prep, base: { root: [0, 0, 0], 'root@': [0, 0, 0], 'uarm_r@': [0, 0, 0], 'uarm_l@': [0, 0, 0], pr: [-.7, -.7, -.1], pl: [.7, -.7, -.1], 'crystal*': [0],
    gr: { p: [-.285, -.272, .490], d: [.01, .31, .950], e: [.25, -.55, .60] }, gl: { p: [.30, -.56, .24], d: [.1, .7, .7], e: [.3, -.6, .7] } } });
})();
const hb = FP.base;
/** 揮劍的一格：p 握點、d 劍的方向、v 刃口前進的方向。人的手腕折不了太多，所以指節大半順著前臂，小半才順著刃口。 */
const cutTo = (p, d, v) => ({ p, d, e: add(mul(v, .55), unit(sub(p, [-.34, -.44, .06]))) });
const HOLD = { p: [-.335, -.085, .365], d: [.12, .10, .985], e: [.35, -.75, .55] }, READY = { gr: HOLD, 'uarm_r@': [-.03, .05, -.02], pr: [-1, -.35, -.1], root: [0, -3, 0], gl: { p: [.235, -.320, .450], d: [-.45, .70, .55], e: [-.2, -.5, .85] } };
const GUARD = { gr: { p: [-.285, -.235, .430], d: [.930, .330, .150], e: [-.12, -.10, .98] }, gl: { p: [.195, -.066, .507], d: [-.930, -.330, -.150], e: [-.10, -.17, .98] }, 'uarm_r@': [0, 0, .02], 'uarm_l@': [0, .04, .08] };     // 左手托著劍身
export const HANDS = {
  idle: FP.clip({ dur: 3.6, loop: true, fps: 30, cycle: (u) => ({ 'root@': [.0018 * breath(u * 1 - .2), .0045 * breath(u), 0], root: [.35 * breath(u - .1), .25 * breath(u - .3), .4 * breath(u - .2)] }) }),
  run: FP.clip({ dur: .64, loop: true, cycle: (u) => ({ 'root@': [.013 * Math.cos(2 * Math.PI * u), -.012 - .010 * Math.cos(4 * Math.PI * (u - .06)), .010 * Math.cos(4 * Math.PI * (u - .1))], root: [1.0 * Math.cos(4 * Math.PI * (u - .12)), 1.6 * Math.cos(2 * Math.PI * (u - .05)), 2.0 * Math.cos(2 * Math.PI * (u - .1))],
    gr: { p: [-.292 + .010 * breath(u), -.283, .468 + .026 * breath(u - .1)], d: [.050, .450 + .02 * Math.cos(4 * Math.PI * u), .890], e: [.25, -.55, .60] }, gl: { p: [.285, -.375 - .02 * breath(u), .330 - .075 * breath(u - .1)], d: [-.25, .72, .64], e: [-.15, -.62, .77] } }) }),
  // 三連：右上往左下、左往右、由上直劈。劍尖不指向正前方，畫面上才看得到一整把劍掃過
  slash1: FP.clip({ dur: .46, events: [[.155, 'hit']], keys: [
    [.065, { gr: cutTo([-.310, .000, .440], [-.34, .91, -.24], [.35, -.03, .93]), 'uarm_r@': [-.02, .06, .04], pr: [-1, -.3, -.1], root: [0, -2.5, 0] }, 'out'], [.115, { gr: cutTo([-.255, -.020, .540], [-.10, .86, .50], [.50, -.45, .74]) }, 'lin'], [.155, { gr: cutTo([-.130, -.095, .600], [.36, .44, .82], [.74, -.67, .04]), 'uarm_r@': [.05, .04, .16] }, 'lin'], [.205, { gr: cutTo([.060, -.215, .580], [.82, -.12, .56], [.45, -.62, -.60]), 'uarm_r@': [.10, .03, .17], root: [1, 3.5, 0] }, 'lin'], [.265, { gr: cutTo([.140, -.275, .520], [.84, -.42, .34], [.2, -.50, -.84]), pr: [-.6, -.8, -.1] }, 'out'],
    [.310, { gr: cutTo([.140, -.285, .505], [.84, -.44, .32], [.2, -.50, -.84]), 'uarm_r@': [.08, .02, .14] }], [.390, { gr: { p: [-.120, -.310, .490], d: [.42, .06, .90], e: [.35, -.75, .40] } }], [.46, { ...hb }]] }),
  slash2: FP.clip({ dur: .44, events: [[.15, 'hit']], keys: [
    [.065, { gr: cutTo([.150, -.200, .470], [.97, .22, -.10], [.10, .05, 1]), 'uarm_r@': [.12, .04, .12], root: [0, 3.5, 0], pr: [-.4, -.9, -.1] }, 'out'], [.110, { gr: cutTo([.085, -.175, .560], [.80, .24, .55], [-.55, .03, .80]) }, 'lin'], [.150, { gr: cutTo([-.045, -.155, .615], [.30, .27, .915], [-.99, .08, .11]), 'uarm_r@': [.04, .04, .16] }, 'lin'], [.200, { gr: cutTo([-.250, -.130, .570], [-.50, .32, .80], [-.75, .10, -.50]), 'uarm_r@': [-.04, .04, .12], root: [0, -3, 0], pr: [-.9, -.5, -.1] }, 'lin'], [.255, { gr: cutTo([-.330, -.130, .500], [-.74, .42, .52], [-.55, .10, -.70]) }, 'out'],
    [.290, { gr: cutTo([-.330, -.140, .495], [-.73, .44, .52], [-.55, .10, -.70]) }], [.44, { ...hb }]] }),
  slash3: FP.clip({ dur: .50, events: [[.175, 'hit']], keys: [
    [.085, { gr: cutTo([-.195, .085, .430], [.08, .90, -.43], [.0, .43, .90]), 'uarm_r@': [.02, .12, .06], pr: [-1, -.2, 0], root: [-2.5, 0, 0] }, 'out'], [.135, { gr: cutTo([-.160, .050, .540], [.10, .96, .26], [0, -.26, .96]) }, 'lin'], [.175, { gr: cutTo([-.115, -.080, .610], [.12, .62, .775], [.0, -.78, .62]), 'uarm_r@': [.05, .07, .16] }, 'lin'], [.225, { gr: cutTo([-.100, -.200, .600], [.14, .04, .989], [0, -.99, -.02]), 'uarm_r@': [.06, .02, .16], pr: [-.8, -.6, -.1], root: [3.5, 0, 0], 'root@': [0, -.012, 0] }, 'lin'], [.285, { gr: cutTo([-.105, -.255, .565], [.16, -.27, .95], [0, -.92, -.36]) }, 'out'],
    [.330, { gr: cutTo([-.105, -.260, .555], [.16, -.26, .95], [0, -.92, -.36]) }], [.50, { ...hb }]] }),
  charge: FP.clip({ dur: 1.4, events: [[.34, 'ready']], keys: [[.34, READY], ...[.5, .66, .82, .98, 1.14, 1.3].map((t, i) => [t, { gr: { ...HOLD, p: add(HOLD.p, [i % 2 ? .0022 : -.0018, i % 2 ? -.0020 : .0022, 0]) } }]), [1.4, { gr: HOLD }]] }),
  // 重劈：由蓄勢處拉一整圈，橫斬到左後方
  skill: FP.clip({ dur: .86, events: [[.195, 'hit']], from: { ...hb, ...READY }, keys: [
    [.080, { gr: cutTo([-.390, -.070, .330], [-.50, .42, .76], [.64, -.05, .76]), 'uarm_r@': [-.06, .05, .0], root: [0, -7, 1] }, 'out'], [.140, { gr: cutTo([-.320, -.085, .500], [-.36, .34, .87], [.79, -.06, .61]) }, 'lin'], [.195, { gr: cutTo([-.085, -.130, .640], [.34, .19, .92], [.99, -.10, -.09]), 'uarm_r@': [.05, .05, .19], pr: [-.7, -.7, -.1], root: [1, 0, 0], gl: { p: [.33, -.40, .30], d: [.1, .7, .7], e: [.2, -.6, .7] } }, 'lin'], [.250, { gr: cutTo([.130, -.175, .610], [.84, .02, .54], [.57, -.05, -.82]), 'uarm_r@': [.13, .04, .19], root: [1, 7, -1] }, 'lin'], [.330, { gr: cutTo([.215, -.205, .520], [.92, -.08, .38], [.3, -.05, -.95]) }, 'out'],
    [.480, { gr: cutTo([.210, -.215, .515], [.91, -.10, .40], [.3, -.05, -.95]), 'uarm_r@': [.12, .03, .16], root: [1, 6, -1], gl: { p: [.33, -.45, .28], d: [.1, .7, .7], e: [.2, -.6, .7] } }], [.660, { gr: { p: [-.080, -.290, .500], d: [.42, .10, .90], e: [.35, -.75, .40] } }], [.86, { ...hb }]] }),
  guard: FP.clip({ dur: .22, keys: [[.13, { ...GUARD, root: [-1, 0, 0] }, 'out'], [.22, { ...GUARD, root: [0, 0, 0] }]] }),
  parry: FP.clip({ dur: .42, from: { ...hb, ...GUARD }, events: [[.05, 'parry']], keys: [[.055, { gr: { p: [-.225, -.130, .520], d: [.845, .520, .120], e: [-.12, -.03, .99] }, gl: { p: [.205, .134, .581], d: [-.845, -.520, -.120], e: [-.10, -.07, .99] }, 'uarm_r@': [.02, .05, .10], 'uarm_l@': [0, .12, .16], root: [-2, 3, 0] }, 'hit'], [.16, { gr: { p: [-.255, -.165, .480], d: [.880, .455, .130], e: [-.12, -.05, .99] }, gl: { p: [.194, .067, .546], d: [-.880, -.455, -.130], e: [-.10, -.09, .99] }, root: [0, 1, 0] }], [.42, { ...GUARD, root: [0, 0, 0] }]] }),
  heal: FP.clip({ dur: 1.15, events: [[.62, 'heal']], keys: [
    [.02, { 'crystal*': [1] }, 'hold'], [.10, { gl: { p: [.27, -.46, .30], d: [.05, .85, .52], e: [-.1, -.52, .85] } }], [.38, { gl: { p: [.115, -.150, .420], d: [-.14, .97, .20], e: [-.55, -.24, .80] }, 'uarm_l@': [-.02, .05, .04], gr: { p: [-.295, -.335, .440], d: [.10, .16, .98], e: [.25, -.65, .45] } }, 'back'], [.56, { gl: { p: [.112, -.138, .425], d: [-.14, .97, .20], e: [-.55, -.24, .80] } }],
    [.60, { 'crystal*': [1] }], [.66, { 'crystal*': [1.25], gl: { p: [.112, -.160, .400], d: [-.10, .98, .16], e: [-.55, -.20, .81] } }], [.74, { 'crystal*': [.001] }, 'in'], [.86, { gl: { p: [.115, -.150, .410], d: [-.14, .97, .20], e: [-.55, -.24, .80] }, 'uarm_l@': [-.02, .05, .04], gr: { p: [-.295, -.335, .440], d: [.10, .16, .98], e: [.25, -.65, .45] } }], [1.15, pick(hb, 'gl gr uarm_l@')], [1.14, { 'crystal*': [.001] }], [1.15, { 'crystal*': [0] }]] }),
  draw: FP.clip({ dur: .78, from: { ...hb, gr: { p: [-.215, .010, .080], d: [.28, -.62, -.73], e: [.1, .75, -.65] }, 'uarm_r@': [0, .10, 0], pr: [-.8, .1, .5], root: [2, -4, 0] }, events: [[.10, 'draw']], keys: [
    [.12, { gr: { p: [-.230, .130, .110], d: [.24, -.55, -.80], e: [.1, .8, -.58] } }, 'in'], [.22, { gr: { p: [-.270, .210, .200], d: [.08, .40, -.91], e: [0, .91, .40] } }, 'lin'], [.31, { gr: { p: [-.290, .080, .400], d: [.04, .97, .22], e: [0, -.22, .97] }, 'uarm_r@': [0, .06, .06] }, 'lin'], [.42, { gr: { p: [-.285, -.290, .540], d: [.04, .02, .99], e: [.20, -.90, .20] }, pr: hb.pr, root: [2, 1, 0], 'uarm_r@': [0, 0, .04] }, 'out'], [.56, { gr: { p: [-.285, -.262, .484], d: [.01, .42, .907], e: [.25, -.55, .60] }, root: [-.6, 0, 0] }], [.78, hb]] })
};

/**
 * 直立的手機畫面很窄，握劍的手會落在畫面外：手臂模型要往畫面左邊移的公尺數（寬螢幕是 0）。fov 是垂直視角（弧度）。
 * heal 的主角是左手的晶體，往左移反而會看不到，所以不移；換動作時請呼叫端把這個值漸變過去。
 */
export const handShift = (aspect, fov, clip) => (clip === 'heal' ? 0 : Math.max(0, .285 - .35 * aspect * Math.tan(fov / 2)));

/** 解算用的骨架，須與 assets/rigs.json 一致（檢查程式會比對） */
export const BONES = { SENTINEL: SENT.bones, KEEPER: KEEP.bones, CRAWLER: SPID.bones, CRANE: BIRD.bones, CHEST: BOX.bones, HANDS: FP.bones };
