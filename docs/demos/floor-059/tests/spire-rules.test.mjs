// node --test docs/demos/floor-059/tests/spire-rules.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { HALL, DUCTS, BRIDGES, LIFT, PUSH, DRAG, COMPASS, windAt, createRope, source, createHall, createDucts, createLift, createSwing, SWING, gust, bridgeWind, platformAt } from '../spire-rules.js';

// Level 1. Places half a metre apart where one can stand without being pushed, for each of the eight sets of winds
const STEP = 0.5, [HX, HZ] = HALL.half, dirs = [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]], WINDS = [...Array(8).keys()].map((n) => [n & 1, n >> 1 & 1, n >> 2 & 1]);
const solid = (x, z) => Math.abs(x) > HX || Math.abs(z) > HZ || HALL.screens.some((s) => Math.abs(x - s.x) < s.w + 0.4 && Math.abs(z - s.z) < s.d + 0.4) || HALL.fences.some((f) => x > f.x0 - 0.4 && x < f.x1 + 0.4 && Math.abs(z - f.z) < 0.45);
const blowing = (winds) => (lane) => winds[lane >> 1] === (lane & 1), key = (x, z) => `${Math.round(x / STEP)},${Math.round(z / STEP)}`;
function reach(from, free) { const seen = new Set([key(...from)]), list = [from]; for (const [x, z] of list) for (const [a, b] of dirs) { const k = key(x + a, z + b); if (!seen.has(k) && free(x + a, z + b)) { seen.add(k); list.push([x + a, z + b]); } } return list; }
const near = (list, [x, z], r) => list.some(([a, b]) => Math.hypot(a - x, b - z) < r), BANDS = [[0, 26], [-18, 8], [-18, -8.5], [0, -26]];
const ways = WINDS.map((winds) => { const on = blowing(winds), calm = (x, z) => !solid(x, z) && windAt(HALL, x, z, on).power < 0.25; return BANDS.map((b) => reach(b, calm)); });

test('level 1: the calm ways through the hall are those of the plan, for every set of winds', () => {
  WINDS.forEach((winds, n) => BANDS.forEach((_, band) => {
    const list = ways[n][band], open = (r) => winds[r] === HALL.rows[r].open;
    BANDS.forEach((other, to) => { let can = true; for (let r = Math.min(band, to); r < Math.max(band, to); r++) can &&= open(r); assert.equal(near(list, other, 0.6), can, `winds ${winds}, band ${band} to ${to}`); });
    HALL.vanes.forEach((v, r) => { const at = HALL.rows[r].vane.side > 0 ? r : r + 1; let can = winds[r] === HALL.rows[r].vane.calm; for (let q = Math.min(band, at); q < Math.max(band, at); q++) can &&= open(q); assert.equal(near(list, v.at, 1.6), can, `winds ${winds}, band ${band}, vane ${r + 1}`); });
    HALL.cranks.forEach((c, at) => { if (at === band) assert.ok(near(list, c.at, 1.6)); });
  }));
  assert.ok(near(ways[0][3], HALL.door, 1.6)); assert.ok(near(ways[0][0], HALL.entry, 1.6));
});
test('level 1: running into the wind does not get one past a lane that is shut, in any direction', () => {
  const dt = 1 / 30; let runs = 0;
  WINDS.forEach((winds) => { const on = blowing(winds);
    for (let r = 0; r < 3; r++) if (winds[r] !== HALL.rows[r].open) for (const side of [1, -1]) for (let x0 = -22; x0 <= 22; x0 += 2) for (const lean of [-1, -0.4, 0, 0.4, 1]) {
      const zc = HALL.rows[r].z, n = Math.hypot(1, lean), rope = createRope(); let x = x0, z = zc + side * 5.2; if (solid(x, z)) continue; runs++; for (let t = 0; t < 0.4; t += dt) rope.update(dt, 0, x, 0, z); // stood there before, as anyone in the hall has
      for (let t = 0; t < 6; t += dt) {
        const w = windAt(HALL, x, z, on), own = 8.8 * (1 - (1 - DRAG) * w.power), nx = x + (lean / n * own + w.x * PUSH * w.power) * dt, nz = z + (-side * own / n + w.z * PUSH * w.power) * dt;
        if (!solid(nx, z)) x = nx; if (!solid(x, nz)) z = nz; const back = rope.update(dt, w.power, x, 0, z); if (back) ({ x, z } = back);
        if ((z - zc) * side < -4.4) break;
      }
      assert.ok((z - zc) * side > -4.4, `winds ${winds}, lane ${r + 1}, from ${x0}, lean ${lean}`);
    } });
  assert.ok(runs > 1000);
});
// Plays the plan: where one is, the winds, the arrows (only the two useful ways of each). naive: arrows only into the wind of the moment
function plan(naive) {
  const aim = HALL.vanes.map((v, i) => [0, 1].map((w) => { const h = createHall(); if (w) h.wind[v.row] = 1; return source(h.windOf(i)); }));
  const first = { band: 0, winds: [...HALL.first], now: HALL.vanes.map((v) => v.now), way: [] }, id = (s) => JSON.stringify([s.band, s.winds, s.now]), all = new Map([[id(first), first]]), next = new Map();
  for (const [k, s] of all) {
    const to = [], add = (step, change) => { const q = { ...s, ...change, way: [...s.way, step] }; to.push(id(q)); if (!all.has(id(q))) all.set(id(q), q); }; next.set(k, to);
    s.done = s.now.every((a, i) => a === aim[i][s.winds[HALL.vanes[i].row]]); if (s.done) continue;
    const c = HALL.cranks[s.band]; if (c) add(`crank ${s.band}`, { winds: s.winds.map((w, r) => (r === c.row ? 1 - w : w)) });
    HALL.rows.forEach((r, i) => {
      if (s.winds[i] === r.open && s.band === i) add(`cross ${i}`, { band: i + 1 }); if (s.winds[i] === r.open && s.band === i + 1) add(`cross ${i}`, { band: i });
      if (s.winds[i] === r.vane.calm && s.band === (r.vane.side > 0 ? i : i + 1)) for (const w of naive ? [s.winds[i]] : [0, 1]) if (s.now[i] !== aim[i][w]) add(`vane ${i} ${COMPASS[aim[i][w]]}`, { now: s.now.map((a, q) => (q === i ? aim[i][w] : a)) });
    });
  }
  const good = new Set([...all].filter(([, s]) => s.done).map(([k]) => k)), best = [...all.values()].find((s) => s.done);
  for (let more = true; more;) { more = false; for (const [k, to] of next) if (!good.has(k) && to.some((q) => good.has(q))) { good.add(k); more = true; } }
  return { best, states: all.size, dead: all.size - good.size };
}
test('level 1: can always be solved, takes thought, and not by following the wind of the moment', () => {
  const p = plan(false); console.log(`level 1: ${p.states} states, shortest way (${p.best.way.length}): ${p.best.way.join(', ')}`);
  assert.equal(p.dead, 0); assert.ok(p.best.way.length >= 12); assert.equal(plan(true).best, undefined);
});
test('level 1: two winds at one vane make a third; the door stays open', () => {
  const h = createHall(); assert.deepEqual([0, 1, 2].map((i) => COMPASS[source(h.windOf(i))]), ['西', '西南', '西北']);
  h.wind.fill(1); assert.deepEqual([0, 1, 2].map((i) => COMPASS[source(h.windOf(i))]), ['東', '東南', '東北']);
  for (const i of [0, 1, 2]) for (let n = 0; n < 8 && !h.right(i); n++) h.turn(i);
  assert.ok(h.solved()); h.crank(0); assert.ok(h.solved()); assert.ok(!h.right(1));
});

test('level 2: from every state that can come about, the way on is open', () => {
  const play = (list) => { const d = createDucts(); for (const i of list) { assert.ok(i < DUCTS.low || d.side); d.pull(i); } return d; };
  const key = (d) => JSON.stringify([d.pulled, d.side, d.solved()]), all = new Map([[key(play([])), []]]), next = new Map();
  for (const [k, list] of all) {
    const d = play(list); next.set(k, []);
    if (d.solved()) continue;
    for (let i = 0; i < DUCTS.levers.length; i++) if (i < DUCTS.low || d.side) { const way = [...list, i], q = key(play(way)); next.get(k).push(q); if (!all.has(q)) all.set(q, way); }
  }
  const good = new Set([...all.keys()].filter((k) => play(all.get(k)).solved())); assert.ok(good.size);
  for (let more = true; more;) { more = false; for (const [k, to] of next) if (!good.has(k) && to.some((q) => good.has(q))) { good.add(k); more = true; } }
  assert.equal(good.size, all.size);
  const first = [...all.values()].filter((l) => play(l).solved()).sort((a, b) => a.length - b.length)[0];
  console.log(`level 2: ${all.size} states, shortest way ${first.map((i) => i + 1).join(' ')}`);
  assert.ok(first.length >= 4); assert.ok(!play([]).side); assert.ok(!play([0]).side && !play([1]).side);
});

test('level 3: every span can be run in one calm at any start, not walked through a gust', () => {
  const { calm: C, warn, blow, spans } = BRIDGES;
  spans.forEach((s, i) => {
    assert.ok(s.long / 8.8 + 0.4 < C, `span ${i}`); assert.ok(s.long / 4.8 > C - 1 || s.long < 20);
    for (let t = 0; t < C + warn + blow; t += 0.1) { let start = t; while (gust(i, start).power || gust(i, start).left < s.long / 8.8 + 0.3) start += 0.05; assert.ok(start - t < C + warn + blow); for (let u = 0; u < s.long / 8.8; u += 0.05) assert.equal(gust(i, start + u).power, 0); }
  });
});

// Someone on a bridge: walks along it at `pace` from the platform, starting at time t; true if they reach the other side
function cross(span, t, pace) {
  const s = BRIDGES.spans[span], dt = 1 / 60; let [x, z] = s.from;
  for (let k = 0; k < 3600; k++) {
    const along = (x - s.from[0]) * s.dir[0] + (z - s.from[1]) * s.dir[1], side = Math.abs((x - s.from[0]) * s.dir[1] - (z - s.from[1]) * s.dir[0]);
    if (along >= s.long) return true; if (side > BRIDGES.width / 2) return false;
    const w = bridgeWind(x, z, t), own = pace * (1 - (1 - DRAG) * w.power);
    x += (s.dir[0] * own + w.x * PUSH * w.power) * dt; z += (s.dir[1] * own + w.z * PUSH * w.power) * dt; t += dt;
  }
  return false;
}
test('level 3: running when the streamers fall gets across, starting late or blindly does not', () => {
  const round = BRIDGES.calm + BRIDGES.warn + BRIDGES.blow;
  BRIDGES.spans.forEach((s, i) => {
    if (s.swing) return; // see below
    const start = round - s.offset; // the calm begins
    assert.ok(cross(i, start + 0.05, 8.8), `span ${i}`); assert.ok(cross(i, start + 0.8, 8.8), `span ${i}, 0.8 s late`);
    assert.ok(!cross(i, start + BRIDGES.calm + BRIDGES.warn - 0.3, 8.8)); let ok = 0; for (let k = 0; k < 90; k++) ok += cross(i, start + k * round / 90, 8.8); assert.ok(ok < 50, `span ${i}: ${ok} of 90 blind starts`);
  });
  const last = round - BRIDGES.spans[2].offset; assert.ok(cross(2, last + 0.05, 4.8)); assert.ok(!cross(2, last + 1, 4.8)); // walking: only without delay
});
test('level 3: bridges join the platforms, whose ground is calm at all times', () => {
  BRIDGES.spans.forEach((s, i) => { const [x, z] = s.from, [a, b] = s.dir; assert.equal(platformAt(x - a * 0.5, z - b * 0.5), i); assert.equal(platformAt(x + a * (s.long + 0.5), z + b * (s.long + 0.5)), i + 1); });
  for (const p of BRIDGES.platforms) if (!p.r) for (let x = p.x0; x <= p.x1; x++) for (let z = p.z0; z <= p.z1; z++) for (let t = 0; t < 9; t += 0.5) assert.equal(bridgeWind(x, z, t).power, 0);
});

test('level 3: the arm turns only in gusts, locks only at a platform, and each quarter takes one gust', () => {
  const dt = 1 / 60, round = BRIDGES.calm + BRIDGES.warn + BRIDGES.blow; assert.ok(BRIDGES.blow * SWING.pace >= 90 + SWING.near);
  const s = createSwing(); let t = round - BRIDGES.spans[SWING.span].offset; const run = (until) => { let k = 0; while (!until() && k++ < 60 * 60) { s.update(dt, gust(SWING.span, t).power); t += dt; } assert.ok(k < 60 * 60); return k * dt; };
  assert.equal(s.at, null); const was = s.angle; for (let k = 0; k < 600; k++) s.update(dt, 1); assert.equal(s.angle, was); // brake on
  s.toggle(); for (let k = 0; k < 60; k++) s.update(dt, 0.15); assert.equal(s.angle, was); // no gust
  for (const st of SWING.stations) {
    const early = (st.angle - SWING.near - 5 + 360) % 360; run(() => Math.abs(s.angle - early) < 1); s.toggle(); assert.equal(s.at, null); s.toggle(); // too early: not locked
    const wait = run(() => Math.abs(((st.angle - s.angle + 540) % 360) - 180) < SWING.near - 1); assert.ok(wait < round + BRIDGES.blow); s.toggle(); assert.equal(s.at, st);
    run(() => s.angle === st.angle); const a = st.angle * Math.PI / 180, tip = [SWING.x - Math.sin(a) * SWING.outer, SWING.z - Math.cos(a) * SWING.outer];
    assert.ok(s.has(tip[0] * 0.999 + SWING.x * 0.001, tip[1] * 0.999 + SWING.z * 0.001)); assert.equal(platformAt(tip[0] - Math.sin(a) * 0.1, tip[1] - Math.cos(a) * 0.1), st.platform); // it joins the platform
    s.toggle();
  }
  assert.ok((SWING.outer - SWING.inner) / 4.8 < BRIDGES.calm / 2); // the arm can be walked in half a calm
  const spots = SWING.levers.map(([x, z]) => platformAt(x, z)); assert.deepEqual([...spots].sort(), [1, 2, 4, 5]); assert.equal(platformAt(...SWING.winch), 5); // nobody is left without a lever
});

test('level 4: both pins are needed, all blocks and full wind is too much, and there is always a way', () => {
  const play = (list) => { const l = createLift(); for (const [what, i] of list) { if (what === 'fan') l.turnFan(); else if (what === 'pull') l.pull(); else if (what === 'rest') l.settle(); else l.hang(i); } return l; };
  const moves = [['fan'], ['pull'], ['rest'], ...LIFT.weights.map((_, i) => ['hang', i])], key = (l) => JSON.stringify([l.blocks, l.fan, l.solved()]);
  const all = new Map([[key(play([])), []]]), next = new Map();
  for (const [k, list] of all) { next.set(k, []); if (play(list).solved()) continue; for (const m of moves) { const way = [...list, m], q = key(play(way)); if (q === k) continue; next.get(k).push(q); if (!all.has(q)) all.set(q, way); } }
  const good = new Set([...all.keys()].filter((k) => play(all.get(k)).solved())); assert.ok(good.size);
  for (const k of good) assert.ok(JSON.parse(k)[0].every((b) => b.free));
  for (let more = true; more;) { more = false; for (const [k, to] of next) if (!good.has(k) && to.some((q) => good.has(q))) { good.add(k); more = true; } }
  assert.equal(good.size, all.size, 'dead end');
  const best = [...all.values()].find((l) => play(l).solved()); console.log(`level 4: ${all.size} states, shortest way ${best.map((m) => m[0] === 'hang' ? LIFT.weights[m[1]] : m[0]).join(' ')}`);
  const full = LIFT.weights.reduce((a, b) => a + b, LIFT.fans - 1); assert.ok((full - LIFT.car) * LIFT.step > LIFT.goal);
});
