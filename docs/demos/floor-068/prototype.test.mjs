// Run with node --test docs/demos/floor-068/prototype.test.mjs
// Floor 068 · MIT · AI-assisted · human_reviewed: true · @5000user5000
//
// The original suite loaded routes.js, encounter.js and an earlier implementation of foes.js.
// Carried over: progress, directions, Ive's name, sword timing, falling, parry, eating, breath, music, quests, touch, preferences.
// Dropped, because what they tested was replaced:
//   · Legacy saves use separate storage keys. This suite tests recovery of damaged saves in the current format.
//   · ground() and sites of routes.js: the city now stands on level/ and walk.js. Every site is walked to here.
//   · The original Mourner used racks, bow, press and mend. The current fight is covered by floors/floor-068/mourner.test.mjs and finale.test.mjs.
// Kept as it was: the ash hound. The game no longer loads encounter.js and hound.js, but systems/creatures points to them and to
// this file as its worked example of a fight, so the example has to go on working.
//
// Everything here runs without a renderer. Where health is raised or a foe is a stand-in, the test says so. None of it measures balance.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { register } from 'node:module';
import { Group, Line3 } from '../floor-041/three.module.min.js';

// Resolve bare names the way the page does, from its own import map.
const { imports } = JSON.parse(readFileSync(new URL('./index.html', import.meta.url), 'utf8').match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
const names = Object.entries(imports).map(([name, to]) => [name, new URL(to, import.meta.url).href]);
register('data:text/javascript,' + encodeURIComponent(`const names = ${JSON.stringify(names)};
export function resolve(name, context, next) { for (const [from, to] of names) if (name === from || from.endsWith('/') && name.startsWith(from)) return { url: to + name.slice(from.length), shortCircuit: true }; return next(name, context); }`));
globalThis.location = new URL('http://localhost/demos/floor-068/');

const { KEY, initial, mend, readProgress, both, knowsIve } = await import('./progress.js');
const { objective, pack, notes } = await import('./lore.js');
const { city } = await import('./level/index.js');
const { crowd } = await import('./level/south.js');
const { railed, broken } = await import('./level/gear.js');
const { createWalk } = await import('./walk.js');
const { fires } = await import('./areas.js');
const { blows, kinds } = await import('./kinds.js');
const { styles } = await import('./ambush.js');
const { combat, moves, breathing } = await import('./combat.js');
const rules = JSON.parse(readFileSync(new URL('../../shared/stats/stats-rules.json', import.meta.url)));
const here = new URL('./', import.meta.url);

// ── What is remembered ──────────────────────────────────────────────────────────────────────
test('a damaged save loses only what is damaged, and nothing is true before what it rests on', () => {
  const store = value => ({ getItem: key => key === KEY ? value : null });
  assert.deepEqual(readProgress(store('{broken')), initial());
  assert.deepEqual(readProgress(store(null)), initial());
  const s = readProgress(store(JSON.stringify({ f068_bell_birth: true, f068_bell_rest: 'yes', plates: 12.7, returned: 400, bag: { oil: 2, '<b>': 5 }, fire: 'nowhere', unknown: 1 })));
  assert.deepEqual(s, { ...initial(), f068_bell_birth: true, plates: 12, returned: 30, bag: { oil: 2 } });
  // A victory cannot be claimed by a record that never crossed the line, nor the line by one that never lowered the bridge.
  const won = { f068_bell_birth: true, f068_bell_rest: true, reached: true, f068_mourner_defeated: true, f068_relieved: true };
  assert.ok(mend(won).f068_relieved);
  for (const lack of ['reached', 'f068_bell_rest']) { const m = mend({ ...won, [lack]: false }); assert.ok(!m.f068_mourner_defeated && !m.f068_relieved, lack); }
  assert.equal(mend({ f068_lorn: true }).f068_lorn, false);
  assert.equal(mend({ f068_pin_back: true }).f068_pin_back, false);
});

test('a pending rubbing gives directions home, before the bells and after the end', () => {
  const s = { ...initial(), f068_handbell: true, f068_rubbing: true };
  assert.match(objective('hearth', s), /拓片帶給米拉/);
  Object.assign(s, { f068_bell_birth: true, f068_bell_rest: true, reached: true, f068_mourner_defeated: true });
  assert.match(objective('square', s), /拓片帶給米拉/);
  s.f068_lorn = true;
  assert.doesNotMatch(objective('square', s), /拓片/);
});

test('wherever you stand, and whatever you have done, there is something to do next', () => {
  const steps = [{}, { f068_handbell: true }, { f068_bell_birth: true }, { f068_bell_rest: true }, { f068_pin: true }, { f068_pin_back: true }, { reached: true }, { f068_waiting: true }, { f068_waiting: false, f068_mourner_defeated: true }], s = initial();
  for (const step of steps) { Object.assign(s, step); for (const zone of Object.keys(city.zones)) assert.ok(objective(zone, s)?.length > 3, zone); }
});

test('Ive’s name needs both halves of the record, and the pack never spells it out', () => {
  const s = initial();
  s.f068_heights = true; assert.ok(!knowsIve(s));
  s.f068_registry = true; assert.ok(knowsIve(s));
  const texts = pack(s, { loaves: 3, maxLoaves: 3 }).map(i => i.text + i.name);
  assert.ok(texts.length && !texts.some(text => text.includes('伊芙') && text.includes('四一七')));
});

// ── The city, on foot ───────────────────────────────────────────────────────────────────────
// Doors open and lifts at every stop: this asks whether the way exists, not when it opens. The browser routes ask that.
function flood({ falls = false, from = [0, 6, 56] } = {}) {
  const w = createWalk(city), seen = new Map(), queue = [], links = [], drops = [];
  for (const d of city.doors) w.gate(d.id, true);
  for (const l of city.lifts) for (const y of l.stops) {
    w.mover(l.r ? { x: l.at[0], z: l.at[1], r: l.r, y } : { x: l.at[0], z: l.at[1], hx: l.size[0] / 2, hz: l.size[1] / 2, y });
    for (const to of l.stops) if (to !== y) links.push([[l.at[0], y, l.at[1]], [l.at[0], to, l.at[1]]]);
  }
  w.mover({ x: 0, z: -58, hx: 4.3, hz: 10.25, y: 0.02, t: 0.5 }); // The bridge, down, with what is left of its rails.
  for (const s of [-1, 1]) for (const [a, b] of railed(s)) w.solid({ x: s * 4.34, z: (a + b) / 2, hx: 0.17, hz: (b - a) / 2 + 0.1, y0: -1, y1: 1.1, c: 1, s: 0, low: true });
  for (const l of city.ladders) {
    const dx = Math.sin(l.yaw), dz = Math.cos(l.yaw), foot = [l.x + dx * 0.9, l.y0, l.z + dz * 0.9], head = l.top ? [l.top[0], l.y1, l.top[1]] : [l.x - dx * 0.9, l.y1, l.z - dz * 0.9];
    links.push([foot, head], [head, foot]);
  }
  const put = n => { if (n && !seen.has(n.id)) { seen.set(n.id, n); queue.push(n); } };
  put(w.ground({ x: from[0], y: from[1], z: from[2] }));
  for (let i = 0; i < queue.length; i++) {
    const n = queue[i], x = n.i * w.GAP, z = n.k * w.GAP;
    for (const m of w.neighbours(n)) put(m);
    for (const [a, b] of links) if (Math.hypot(x - a[0], z - a[2]) < 1.3 && Math.abs(n.y - a[1]) < 0.8) put(w.ground({ x: b[0], y: b[1] + 0.05, z: b[2] }));
    if (falls) for (let q = 0; q < 8; q++) {
      const a = q * Math.PI / 4, body = { pos: { x, y: n.y, z }, radius: 0.38, tall: 1.75, air: false };
      for (let s = 0; s < 7 && !body.air; s++) w.slide(body, Math.sin(a) * 0.15, Math.cos(a) * 0.15);
      if (!body.air) continue;
      const from = { ...body.pos }; let fell = 0;
      for (let t = 0; t < 300 && !fell; t++) fell = w.settle(body, 1 / 60);
      if (!fell) drops.push(from); else if (fell < 14) put(w.ground(body.pos)); // Survivable. The rest of the way may start there.
    }
  }
  return { w, seen: [...seen.values()].map(n => [n.i * w.GAP, n.y, n.k * w.GAP]), drops };
}
const reached = flood({ falls: true });
const beside = ([x, y, z], r) => reached.seen.some(n => Math.abs(n[1] - y) < 1 && Math.hypot(n[0] - x, n[2] - z) < r);

test('every site, every fire and every quarter can be reached on foot', () => {
  for (const [id, at] of Object.entries(city.sites)) assert.ok(beside(at, 1.6), id);
  for (const [id, { at }] of Object.entries(fires)) assert.ok(beside(at, 2.6), 'fire ' + id);
  for (const { id, r, y } of Object.values(city.zones)) assert.ok(reached.seen.some(n => n[0] >= r[0] && n[0] <= r[2] && n[2] >= r[1] && n[2] <= r[3] && n[1] >= y[0] && n[1] <= y[1]), 'quarter ' + id);
});

test('nobody can step out of the world except where the world is seen to end', () => {
  // Open edges over the dark: the bridge where a piece of rail is gone on either side, the outer roofs of the hall and the foundling house,
  // the hour hand out to the moon, and the two ends of the alley under Ridge Street.
  const edges = [...[-1, 1].map(s => ({ name: 'broken rail', at: [s * 4.4, 0, (broken[s][0] + broken[s][1]) / 2], r: Math.abs(broken[s][1] - broken[s][0]) / 2 + 0.6 })), { name: 'hour hand', at: [3.6, 90, -52], r: 30 }],
    outside = p => p.z < -110 && p.y > 7 && (p.x > 21.5 || p.z < -185.5) || p.y > -1 && p.y < 1 && p.x > 43 && p.z < -16.4 && p.z > -32 || p.x < 45 && p.x > 44 && p.y > 16 && p.z > -18 && p.z < -3;
  const lost = reached.drops.filter(p => !outside(p) && !edges.some(e => Math.abs(p.y - e.at[1]) < 6 && Math.hypot(p.x - e.at[0], p.z - e.at[2]) < e.r));
  assert.deepEqual(lost.slice(0, 5), []);
});

test('wherever a survivable fall ends, there is a way back', () => {
  // The alley under Ridge Street once had none.
  const home = [...flood({ from: [57, 0.6, -22] }).seen]; assert.ok(home.some(n => Math.hypot(n[0], n[2] - 56) < 2 && Math.abs(n[1] - 6) < 1));
});

test('nothing holds the traveller fast', () => {
  // Every place where the walk once let a body in and not out again: heads in the floor above, falls that ended inside a wall.
  // The first to be found by a player was the last turn of the stair in the White Tower.
  const places = [
    [-37.7, 1.35, 53.49], [21.14, 14.01, -146.65], [21.28, 13.92, -154.51], [21.4, 13.85, -162.48], [42.8, 40.29, -29.12], [46.38, 5.05, -8.64],
    [51.47, 0, -28.29], [56.76, 11.9, -16.11], [61.83, 5, 22.18], [62.16, 11.9, -16.11], [63.05, 5, 21.72], [63.38, 6.88, 21.56],
    [64, 11.9, -15.99], [72.07, 9.8, -6.78], [74.33, 9.7, 22.92], [74.36, 9.7, 9.02], [77.18, 9.5, -11.65], [77.75, 12.73, -1.1],
    [78.39, 11.91, -6.47], [78.41, 12.24, -12.94], [78.98, 9.53, -11.65], [79.42, 11.2, -12.67], [80.17, 9.7, 9.09], [80.25, 9.7, 22.96],
    [80.78, 9.49, -11.65], [82.58, 9.62, -11.65], [84.38, 9.65, -11.65], [84.97, 9.8, 0.15], [85.07, 10.17, -6.26], [89.14, 11, 20.98],
  ];
  const { w } = reached, body = (x, y, z) => ({ pos: { x, y, z }, radius: 0.32, tall: 1.72, vy: 0, air: false, peak: y });
  const go = (b, a) => { w.slide(b, Math.sin(a) * 0.09, Math.cos(a) * 0.09); w.settle(b, 1 / 60); };
  for (const [x, y, z] of places) {
    let far = 0; for (let k = 0; k < 16; k++) { const b = body(x, y, z); for (let i = 0; i < 40; i++) go(b, k * Math.PI / 8); far = Math.max(far, Math.hypot(b.pos.x - x, b.pos.z - z)); }
    assert.ok(far > 0.6, 'held at ' + [x, y, z]);
  }
  // Up the last turn, leaning on the edge of the floor above: whatever you lean on, you can turn round and go back down.
  for (let lean = -8; lean <= 8; lean++) {
    const b = body(43.71, 40.4, -30.35); for (let i = 0; i < 60; i++) go(b, Math.atan2(42.75 - 43.71, -29.2 + 30.35) + lean * 0.12);
    const { x, z } = b.pos; let far = 0; for (let k = 0; k < 16; k++) { const c = body(x, b.pos.y, z); for (let i = 0; i < 40; i++) go(c, k * Math.PI / 8); far = Math.max(far, Math.hypot(c.pos.x - x, c.pos.z - z)); }
    assert.ok(far > 0.6, 'held on the stair at ' + [x, b.pos.y, z]);
  }
  // And out of the footing of the tower, up into the alley.
  const b = body(43, 0, -27.1); for (let i = 0; i < 40; i++) go(b, Math.PI / 2); assert.ok(b.pos.y > 0.5, 'still in the footing');
});

test('a stair through a floor can be climbed close to its edge', () => {
  // The top flight in the granary, up its middle and along either side. The hole in the floor is hardly wider than the flight.
  const { w } = reached;
  for (const x of [-37.85, -38.45, -39.05]) {
    const b = { pos: { x, y: 1.4, z: 56.8 }, radius: 0.32, tall: 1.72, vy: 0, air: false, peak: 1.4 }; w.settle(b, 1 / 60);
    for (let i = 0; i < 100; i++) { w.slide(b, 0, -0.09, 1); w.settle(b, 1 / 60); }
    assert.ok(b.pos.y > 5.9, 'stopped at ' + Object.values(b.pos));
  }
});

test('everything borrowed is still where the plan expects it', async () => {
  const { shelf } = await import('./props.js'), { lenders } = await import('./files.js'), book = JSON.parse(readFileSync(new URL('lod/lod.json', here)));
  // A floor may keep its files outside the repository. Its own list then says where they are.
  const lists = Object.fromEntries(lenders.map(f => [f, JSON.parse(readFileSync(new URL('../' + f + 'asset-manifest.json', here))).files]));
  const there = src => existsSync(new URL('../' + src, here)) || lenders.some(f => src.startsWith(f) && Object.hasOwn(lists[f], src.slice(f.length)));
  for (const { name } of city.props) { assert.ok(shelf[name], name); assert.ok(there(shelf[name].src), shelf[name].src); }
  for (const [name, { src }] of Object.entries(book)) assert.ok(existsSync(new URL('lod/' + name + '.idx', here)) && (existsSync(new URL('../../' + src, here)) || there(src.replace('demos/', ''))), name);
});

// ── Those who wait in it ────────────────────────────────────────────────────────────────────
test('every foe can stand where it hides, come out, and walk to you', () => {
  const { w } = reached, wrong = [];
  for (const [i, l] of city.foes.entries()) {
    const k = kinds[l.kind], s = styles[l.style ?? 'watch'], who = `${i} ${l.kind}/${l.style ?? 'watch'} @${l.at.map(v => v.toFixed(1))}`, say = (...a) => wrong.push([who, ...a].join(' '));
    if (!k || !s) { say('no such kind or style'); continue; }
    for (const id of [...k.blows.map(b => b[0]), l.blow].filter(Boolean)) if (!blows[id]) say('no blow', id);
    const [x, y, z] = l.at, girth = Math.min(0.42, k.radius);
    if (!s.hung || l.style === 'weep') { const g = w.floorAt(x, z, y + 0.1).y; if (Math.abs(g - y) > 0.35) say('floor at', g); if (!['seat', 'stand'].includes(l.style) && !w.free(x, g, z, girth, 1.6)) say('is inside something'); }
    if (l.to || !s.hung) { const [u, v, q] = l.to ?? l.at, g = w.floorAt(u, q, v + 0.1).y; if (Math.abs(g - v) > 0.4) say('comes out over floor', g); if (!w.free(u, g, q, girth, 1.6)) say('comes out inside something'); if (!w.ground({ x: u, y: g, z: q })) say('nowhere to walk from'); }
    if (l.with && !city.foes.some(o => o.id === l.with)) say('with whom?', l.with);
    if (l.find && !city.finds.some(o => o.id === l.find)) say('no find', l.find);
    if (l.door && !city.doors.some(o => o.id === l.door)) say('no door', l.door);
    if (l.pane && !city.swings[l.pane]) say('no pane', l.pane);
    if (Math.abs(y) < 3 && crowd.some(p => Math.hypot(p.x - x, p.z - z) < 0.95)) say('too close to somebody kneeling');
    if (city.foes.some((o, j) => j < i && Math.hypot(o.at[0] - x, o.at[2] - z) < 0.8 && Math.abs(o.at[1] - y) < 2)) say('on top of another');
  }
  assert.deepEqual(wrong, []);
});

test('every find can be picked up from somewhere you can stand', () => {
  for (const { id, at: [x, y, z] } of city.finds) {
    let near = false;
    for (let r = 0.2; r < 1.75 && !near; r += 0.2) for (let a = 0; a < 6.3 && !near; a += 0.4) {
      const u = x + Math.sin(a) * r, v = z + Math.cos(a) * r, g = reached.w.floorAt(u, v, y + 0.4).y;
      near = Math.abs(g - y) < 1.2 && reached.w.free(u, g, v, 0.33, 1.7) && !!reached.w.ground({ x: u, y: g, z: v });
    }
    assert.ok(near, id);
  }
});

// Limits are what kinds.js sets out to give. The Mourner has stricter ones in mourner.test.mjs. The captain's `answer` comes only to
// somebody who strikes him while he salutes, which is its own warning.
test('a light blow is announced for half a second, a heavy one for 0.6 s, and each gives something back', () => {
  for (const [id, b] of Object.entries(blows)) {
    if (!b.damage) continue;
    if (id !== 'answer') assert.ok(b.wind >= (b.heavy ? 0.6 : 0.5), id + ' ' + b.wind);
    assert.ok(b.rest >= 0.6, id + ' gives nothing back');
  }
});

// ── The sword ───────────────────────────────────────────────────────────────────────────────
// The real combat rules with a straight test blade. The foe is a post: it stands, is hit, and never answers.
const none = () => {}, quiet = new Proxy({}, { get: () => none });
function bench(dt = 1 / 60, options = {}, start = [0, 0, 0]) {
  const body = new Group(), blade = new Line3(), pos = body.position, mass = { pos, air: false }; pos.set(...start);
  const fight = combat({ rules, hero: { body, blade, mass }, audio: quiet, fx: quiet, feel: quiet, walk: { slide(_, x, z) { pos.x += x; pos.z += z; } }, ...options });
  const wield = () => {
    const { move, elapsed } = fight.player, f = move?.damage ? (elapsed - move.from) / (move.to - move.from) : 0, a = body.rotation.y + (f > 0 && f < 1 ? 1.1 - 2.2 * f : 1.4);
    blade.start.set(pos.x - Math.sin(a) * 0.5, pos.y + 1.1, pos.z - Math.cos(a) * 0.5); blade.end.set(pos.x - Math.sin(a) * 1.75, pos.y + 1.1, pos.z - Math.cos(a) * 1.75);
  };
  const tick = (x = 0, z = 0, run = false) => { const d = fight.delta(dt); fight.advance(d, x, z, run); for (const f of fight.foes) f.update?.(d); wield(); fight.contact(); };
  const until = (done, seconds = 5, act) => { for (let i = 0; i < seconds / dt; i++) { if (done()) return true; tick(...(act?.() ?? [])); } return false; };
  function post(z = -1.7) {
    const f = { body: new Group(), pos: { x: 0, y: 0, z }, yaw: Math.PI, hp: 400, radius: 0.4, tall: 1.8, awake: true, phase: 'stalk', broken: 0, hits: [], solid: true, material: 'stone', spheres: () => [{ x: 0, y: 1.1, z, r: 0.4 }], parried() { f.broken = 2; },
      wound({ damage }) { f.hits.push(damage); f.hp -= damage; if (f.broken) f.opened = true; return {}; } };
    fight.foes.push(f); return f;
  }
  return { fight, player: fight.player, pos, tick, until, post };
}

for (const fps of [20, 60, 120]) test('one swing lands once, and three in a row are three different cuts, at ' + fps + ' Hz', () => {
  const { fight, player, tick, until, post } = bench(1 / fps), f = post();
  fight.request('cut'); assert.ok(until(() => f.hits.length)); until(() => !player.action);
  assert.deepEqual(f.hits, [moves.cut[0].damage]);
  for (let i = 0; i < 3 * fps && f.hits.length < 3; i++) { fight.request('cut'); tick(); }
  assert.deepEqual(f.hits, moves.cut.map(m => m.damage));
});

test('a missed swing costs breath, a roll goes through a blow, and standing in it does not', () => {
  const { fight, player, tick, until } = bench();
  fight.request('cut'); tick(); assert.equal(player.stamina, 100 - moves.cut[0].cost);
  until(() => !player.action);
  fight.request('evade'); until(() => player.elapsed > 0.1 && player.action === 'evade');
  assert.equal(fight.strike({ damage: 30, from: { x: 0, y: 0, z: -2 } }), 'evaded'); assert.equal(player.hp, 100);
  until(() => !player.action);
  assert.equal(fight.strike({ damage: 30, from: { x: 0, y: 0, z: -2 } }), 'hit'); assert.equal(player.hp, 70);
});

test('a parry in its window opens a riposte, an early or a turned one does not', () => {
  const swing = (wait, from) => { const b = bench(), f = b.post(); b.fight.request('parry'); b.until(() => b.player.action === 'parry' && b.player.elapsed >= wait); return { ...b, f, result: b.fight.strike({ damage: 20, from: from ?? f.pos, foe: f }) }; };
  const good = swing(0.1); assert.equal(good.result, 'parried'); assert.equal(good.player.hp, 100);
  good.fight.request('cut'); assert.ok(good.until(() => good.f.hits.length)); assert.deepEqual(good.f.hits, [moves.riposte.damage]);
  assert.equal(swing(0.4).result, 'hit');
  assert.equal(swing(0.1, { x: 0, y: 0, z: 2 }).result, 'hit');
});

test('a loaf takes time, and a blow in the middle of it wastes nothing but the time', () => {
  const { fight, player, until } = bench();
  fight.suffer(60); until(() => !player.action);
  fight.request('eat'); until(() => player.elapsed > 0.5 && player.action === 'eat');
  fight.strike({ damage: 5, from: { x: 0, y: 0, z: -2 } }); until(() => !player.action);
  assert.equal(player.loaves, 3); assert.equal(player.hp, 35);
  fight.request('eat'); until(() => player.loaves < 3); assert.equal(player.hp, 35 + moves.eat.heal);
});

test('falling calls once, and a fallen traveller does nothing until the fire', () => {
  let falls = 0; const { fight, player, tick } = bench(1 / 60, { onFall: () => falls++ });
  fight.suffer(999); fight.suffer(5); fight.request('cut'); for (let i = 0; i < 30; i++) tick();
  assert.equal(falls, 1); assert.equal(player.hp, 0); assert.equal(player.action, 'down');
  fight.reset(); assert.equal(player.hp, player.max); assert.equal(player.loaves, player.maxLoaves);
});

test('the shared stamina model charges what the moves say, and rests before it recovers', async () => {
  const { actionCost } = await import('../../shared/stats/stats-core.js'), { fromLegacy } = await import('../../shared/stats/legacy.js');
  const lungs = fromLegacy(rules, breathing()), d = lungs.derive({ level: 86 });
  for (const move of [...moves.cut, moves.heavy, moves.evade, moves.parry]) assert.equal(actionCost(move.pay, d, lungs.rules), move.cost, move.clip);
  const { fight, player } = bench();
  fight.request('evade'); fight.advance(0.01, 0, 0, false); assert.equal(player.stamina, 76);
  for (let i = 0; i < 45; i++) fight.advance(0.01, 0, 0, false); assert.equal(player.stamina, 76);
  for (let i = 0; i < 60; i++) fight.advance(0.01, 0, 0, true); assert.equal(player.stamina, 100); // Holding Shift while standing still is not a sprint.
});

// ── The ash hound, kept as an example ───────────────────────────────────────────────────────
const { hound } = await import('./encounter.js');
function yard(dt) {
  const state = { f068_hound_cleared: false }, b = bench(dt, {}, [-24, -4, 12.6]); let saves = 0;
  const dog = hound({ figure: { body: new Group(), pose: none }, state, strike: b.fight.strike, player: { pos: b.pos }, audio: quiet, fx: quiet, notice: none, save: () => saves++ });
  b.fight.foes.push(dog); b.tick();
  return { ...b, dog, state, saves: () => saves };
}
test('hound: a sidestep avoids the pounce, and leaving over the sill ends it', () => {
  const { fight, player, dog, tick, until, state } = yard();
  assert.ok(until(() => dog.phase === 'strike'));
  fight.request('evade'); assert.ok(until(() => dog.phase === 'recover', 2, () => [1, 0])); assert.equal(player.hp, player.max);
  for (let i = 0; i < 160; i++) tick(0, -1);
  assert.ok(!dog.awake && !state.f068_hound_cleared); assert.equal(dog.hp, dog.max);
});
for (const fps of [20, 60, 120]) test('hound: one hit per swing, one save on victory, and a replay that saves nothing, at ' + fps + ' Hz', () => {
  const { fight, player, dog, tick, state, saves, pos } = yard(1 / fps); player.max = player.hp = 5000; // Raised, so that this counts hits and nothing else.
  const duel = () => { let cuts = 0, hits = 0; for (let i = 0; i < 40 * fps && dog.awake; i++) {
    const dx = dog.pos.x - pos.x, dz = dog.pos.z - pos.z, d = Math.hypot(dx, dz) || 1, hp = dog.hp, was = player.action === 'cut' ? player.move : null; if (d < 2.35) fight.request('cut');
    tick(...(d > 2.2 ? [dx / d, dz / d] : [])); if (player.move !== was && player.action === 'cut') cuts++; if (dog.hp < hp) hits++; } return { cuts, hits }; };
  const { cuts, hits } = duel();
  assert.ok(!dog.awake && hits > 0 && hits <= cuts, hits + ' hits of ' + cuts); assert.equal(saves(), 1); assert.ok(state.f068_hound_cleared && dog.canReplay);
  dog.rematch(); tick(); assert.ok(dog.awake && state.f068_hound_cleared); duel(); assert.ok(!dog.awake); assert.equal(saves(), 1);
});

// ── What is shared with the tower ───────────────────────────────────────────────────────────
test('music is original, labelled, and written in the shared score format', async () => {
  const { check } = await import('../../shared/audio/synth/synth.mjs'), folder = new URL('./music/', import.meta.url);
  for (const file of readdirSync(folder)) {
    const score = JSON.parse(readFileSync(new URL(file, folder), 'utf8')), result = check(score);
    assert.deepEqual(result?.errors ?? result ?? [], [], file);
    assert.ok(score.original && score.ai_assisted && score.human_reviewed === true, file);
  }
});

test('the shared quest log follows the bells in either order, never runs ahead, and pays out once', async () => {
  const { questLog, steps, quests } = await import('./quests.js');
  const box = new Map(), storage = { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) }, log = questLog({ storage }), s = initial();
  await log.follow(s);
  assert.equal(log.state('the-relief'), 'active');
  for (const id of ['upside-down', 'about-four', 'the-pin']) assert.equal(log.state(id), 'unknown');
  s.f068_bell_rest = true; await log.follow(s);
  assert.deepEqual(steps('the-relief', s), [true, false, false, false]);
  Object.assign(s, { f068_bell_birth: true, reached: true, f068_mourner_defeated: true, f068_rubbing: true, f068_lorn: true, f068_registry: true, f068_heights: true, f068_met_lighter: true, f068_diary: true, f068_pin: true, f068_pin_back: true });
  assert.ok(both(s)); await log.follow(s);
  for (const { id } of quests) assert.equal(log.state(id), 'done', id);
  await log.follow(initial()); // Starting the floor over leaves the tower's record alone.
  assert.equal(log.state('the-relief'), 'done');
  const bad = questLog({ storage: { getItem: () => '{broken', setItem: () => assert.fail('A damaged log must be kept as it is') } });
  await bad.follow(s); assert.ok(bad.warning);
});

test('touch reaches this floor through the shared bridge, and a pause lets go of everything', async () => {
  const { adapter } = await import('./touch.js'), { createActionBridge } = await import('../../shared/aincrad-hud/action-bridge.js');
  const keys = new Set(), done = []; let free = true;
  const bridge = createActionBridge(adapter({ keys, pick: { dispatch: e => { done.push('use ' + e.target); return 'accepted'; } }, act: name => { if (free) done.push(name); return free; }, look: none, show: page => done.push('page ' + page), stop: () => keys.clear() }), { scheme: 'b' });
  bridge.send({ type: 'touchstart', pointerId: 1, role: 'stick', x: 0, y: -1, time: 0 }); assert.deepEqual([...keys], ['KeyW']);
  bridge.send({ type: 'touchstart', pointerId: 2, role: 'sprint', time: 10 }); assert.deepEqual(done, ['evade']);
  bridge.send({ type: 'tick', time: 400 }); assert.ok(keys.has('ShiftLeft'));
  bridge.send({ type: 'reset', reason: 'scene' }); assert.equal(keys.size, 0);
  for (const id of ['combat.attack', 'combat.skill', 'combat.burst', 'item.loaf', 'item.use', 'item.bell', 'item.lamp', 'ui.map']) bridge.send({ type: 'fire', id });
  assert.deepEqual(done.slice(1), ['cut', 'heavy', 'parry', 'eat', 'item', 'bell', 'lamp', 'page map']);
  assert.equal(bridge.send({ type: 'touchstart', pointerId: 3, role: 'jump', time: 900 }), 'unsupported');
  free = false; assert.equal(bridge.send({ type: 'fire', id: 'combat.attack' }), 'rejected');
});

test('damaged preferences fall back one field at a time', async () => {
  const { readPrefs, defaults } = await import('./panel.js');
  assert.deepEqual(readPrefs('{oops'), defaults);
  assert.deepEqual(readPrefs(JSON.stringify({ quality: 'ultra', muted: true, effects: 400, ambient: 'loud', extra: 1 })), { ...defaults, muted: true, effects: 100 });
});

test('the modules that need the engine load with the page’s own copy of it', async () => {
  for (const name of ['foes', 'things', 'folk', 'cast', 'props', 'batch', 'mourner', 'scenes', 'small', 'lock']) await import('./' + name + '.js');
  assert.ok(Object.keys(notes).length);
});
