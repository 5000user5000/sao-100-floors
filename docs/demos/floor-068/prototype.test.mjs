// Run with node --test docs/demos/floor-068/prototype.test.mjs
// Floor 068 · MIT · AI-assisted · @5000user5000
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Group, Line3, Box3, Vector3 } from '../floor-041/three.module.min.js';

globalThis.location = new URL('http://localhost/demos/floor-068/');
const { initial, ground, both, readProgress, prompts, objective, knowsIve, pack, fires, sites } = await import('./routes.js');
const { conversation } = await import('./story.js');
const { combat, moves, breathing } = await import('./combat.js');
const rules = JSON.parse(readFileSync(new URL('../../shared/stats/stats-rules.json', import.meta.url)));
const { hound } = await import('./encounter.js');
const { kneeler, mourner, arena } = await import('./foes.js');

test('A v0.3 save keeps both bells, shortcuts and the vestibule independent of the new objectives', () => {
  const legacy = { f068_ladder_down: true, f068_lift_ready: true, f068_pin: '已裝回',
    f068_birth_free: true, f068_birth_rung: true, f068_rest_rung: true, reached: true };
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => JSON.stringify(legacy) } });
  const s = readProgress('dolvarren-068-v02');
  assert.deepEqual(s, { ...initial(), ...legacy });
  assert.equal(ground(0, -12, 0, both(s)).area, 'bridge');
  assert.equal(ground(0, -12, 0, false), undefined);
  assert.equal(ground(-24, 11, -4, false).area, 'well');
  assert.equal(ground(-24, 12, -4, false).area, 'yard');
  assert.equal(ground(-20, 9, -4.35, false).area, 'nave');
  assert.equal(ground(0, -60, 0, true).area, 'sanctum');
  legacy.f068_lorn = true;
  assert.equal(readProgress('damaged').f068_lorn, false);
  // A victory cannot be claimed by a record that never reached the line.
  Object.assign(legacy, { reached: false, f068_mourner_defeated: true, f068_relieved: true });
  const broken = readProgress('damaged');
  assert.equal(broken.f068_mourner_defeated || broken.f068_relieved, false);
});

test('Mira accepts a rubbing with or without Oren’s paper. Walking away never advances the quest', () => {
  for (const paper of [false, true]) {
    const state = initial();
    conversation('oven', state);
    assert.deepEqual(state, initial());
    for (const id of paper ? ['desk', 'mason', 'oven'] : ['mason', 'oven']) {
      const choice = conversation(id, state);
      state[choice.flag] = true;
    }
    assert.equal(state.f068_paper, paper);
    assert.ok(state.f068_lorn && state.f068_rubbing);
    assert.equal(conversation('oven', state).flag, undefined);
    assert.equal(both(state), false);
  }
});

test('A pending rubbing gives return directions even after both bells and the vestibule', () => {
  const s = {
    ...initial(),
    f068_birth_free: true, f068_birth_rung: true, f068_pin: '已裝回', f068_rest_rung: true,
    f068_rubbing: true, reached: true,
  };
  assert.match(objective('well', s), /東側石階回廣場.*向南到聚落/);
  assert.match(objective('square', s), /向南.*把拓片交給米拉/);
  assert.match(objective('hearth', s), /拓片帶到爐邊/);
  s.f068_lorn = true;
  assert.match(objective('square', s), /已抵達前廳/);
});

test('Ive’s name needs both halves of the record, and the pack never spells it out', () => {
  const s = initial();
  s.f068_heights = true;
  assert.equal(knowsIve(s), false);
  s.f068_registry = true;
  assert.equal(knowsIve(s), true);
  const notes = pack(s, 3).map(([, text]) => text);
  assert.ok(!notes.some(text => text.includes('伊芙') && text.includes('四一七')));
});

test('Every fire can be stood beside, and every site can be reached on foot', () => {
  for (const { stand: [x, y, z] } of Object.values(fires)) assert.ok(ground(x, z, y, true), 'fire ' + z);
  for (const [id, [x, y, z]] of Object.entries(sites)) {
    if (id === 'page' || id === 'stair') continue; // On the steps, used from the floor below them.
    let near = false;
    for (let dx = -2; dx <= 2 && !near; dx += 0.25) for (let dz = -2; dz <= 2 && !near; dz += 0.25) {
      for (const h of [0, 0.4, 0.8, -0.4, -0.8]) if (Math.hypot(dx, dz) < 2 && ground(x + dx, z + dz, y + h, true)) near = true;
    }
    assert.ok(near, id);
  }
});

// ── The same fight as the WebGL client, without a renderer or an audio device ───────────────
// The test sword is straight and swings flat; the rig supplies the real arc in the browser.
const none = () => {};
const quiet = new Proxy({}, { get: () => none });
function bench(dt = 1 / 60, start = [0, 0, 0], open = () => true) {
  const body = new Group(), blade = new Line3(), pos = body.position;
  pos.set(...start);
  let fight;
  function wield() {
    const { move, elapsed } = fight.player;
    const f = move?.damage ? (elapsed - move.from) / (move.to - move.from) : 0;
    const a = body.rotation.y + (f > 0 && f < 1 ? 1.1 - 2.2 * f : 1.4);
    blade.start.set(pos.x - Math.sin(a) * 0.5, pos.y + 1.1, pos.z - Math.cos(a) * 0.5);
    blade.end.set(pos.x - Math.sin(a) * 1.75, pos.y + 1.1, pos.z - Math.cos(a) * 1.75);
  }
  fight = combat({ rules, hero: { body, blade }, audio: quiet, fx: quiet, feel: quiet, walk: (x, z) => { if (open(pos.x + x, pos.z + z, pos.y)) { pos.x += x; pos.z += z; } } });
  let clock = 0;
  function tick(x = 0, z = 0, run = false) {
    const d = fight.delta(dt);
    clock += d;
    fight.advance(d, x, z, run);
    for (const f of fight.foes) f.update(d);
    wield();
    fight.contact();
  }
  function until(condition, seconds = 12, act) {
    for (let i = 0; i < seconds / dt; i++) {
      if (condition()) return true;
      const [x = 0, z = 0] = act?.() ?? [];
      tick(x, z);
    }
    return false;
  }
  const common = { strike: fight.strike, player: { pos }, audio: quiet, fx: quiet, feel: quiet, notice: none, step: (f, x, z) => { f.pos.x += x; f.pos.z += z; } };
  return { fight, body, pos, tick, until, common, toward: f => { const a = f.pos.x - pos.x, b = f.pos.z - pos.z, d = Math.hypot(a, b) || 1; return [a / d, b / d]; } };
}
function yard(dt) {
  const state = { ...initial(), f068_birth_free: true, f068_birth_rung: true, f068_rubbing: true };
  const b = bench(dt, [-24, -4, 12.6], (x, z, y) => ground(x, z, y, false));
  let saves = 0;
  const dog = hound({ ...b.common, figure: { body: new Group(), pose: none }, state, save: () => saves++ });
  b.fight.foes.push(dog);
  b.tick();
  return { ...b, dog, state, saves: () => saves };
}

test('A missed swing costs stamina. A sidestep avoids the locked pounce and crossing the sill disengages', () => {
  const { fight, dog, tick, until, state } = yard();
  fight.request('cut');
  assert.ok(until(() => dog.phase === 'windup'));
  assert.equal(dog.hp, 100);
  assert.ok(fight.player.stamina < 100);
  assert.ok(until(() => dog.phase === 'strike'));
  // A dodge without a direction is now a backstep, which from here would leave the yard. Go sideways.
  fight.request('evade');
  assert.ok(until(() => dog.phase === 'recover', 2, () => [1, 0]));
  assert.equal(fight.player.hp, 100);
  for (let i = 0; i < 160; i++) tick(0, -1);
  assert.ok(!dog.awake && !state.f068_hound_cleared);
});

test('Falling asks for the last fire and leaves bells and rubbing alone', () => {
  const { fight, until, state, saves } = yard();
  assert.ok(until(() => fight.player.hp === 0, 30));
  assert.ok(fight.fallen && state.f068_birth_rung && state.f068_rubbing);
  assert.equal(saves(), 0);
  fight.request('cut');
  assert.notEqual(fight.player.action, 'cut');
  fight.reset();
  assert.equal(fight.player.hp, 100);
  assert.equal(fight.player.loaves, fight.player.maxLoaves);
});

for (const fps of [20, 60, 120]) {
  test('One hit per swing, one save on victory, optional replay at ' + fps + ' Hz', () => {
    const { fight, dog, tick, state, saves, pos, toward } = yard(1 / fps);
    let hits = 0;
    for (let i = 0; i < 20 * fps && dog.awake; i++) {
      const near = Math.hypot(pos.x - dog.pos.x, pos.z - dog.pos.z);
      if (near < 2.35) fight.request('cut');
      const before = dog.hp;
      tick(...(near > 2.2 ? toward(dog) : [0, 0]));
      if (dog.hp < before) hits++;
    }
    assert.equal(hits, 5);
    assert.equal(saves(), 1);
    assert.ok(state.f068_hound_cleared && dog.canReplay && prompts(state).tracks);
    dog.rematch();
    tick();
    assert.ok(dog.awake && state.f068_hound_cleared);
  });
}

test('A timed parry opens a riposte, an early one does not, and a loaf takes time', () => {
  const make = () => {
    const b = bench();
    const figure = { root: new Group(), cloth: { userData: { ash: { value: 1 } } } };
    const foe = kneeler({ ...b.common, figure, id: 3, home: [0, 0, -1.8], yaw: Math.PI, wake: () => true });
    b.fight.foes.push(foe);
    assert.ok(b.until(() => foe.phase === 'windup'));
    return { ...b, foe };
  };
  const good = make();
  let asked = false;
  for (let i = 0; i < 300 && good.foe.phase !== 'broken' && good.fight.player.hp === 100; i++) {
    if (!asked && good.foe.tell > 0.88) { good.fight.request('parry'); asked = true; }
    good.tick();
  }
  if (good.foe.phase === 'broken') {
    good.fight.request('cut');
    const before = good.foe.hp;
    good.until(() => good.foe.hp < before, 1.5);
    assert.ok(before - good.foe.hp >= Math.min(before, moves.riposte.damage));
  } else assert.fail('A parry inside the window must break the swing');
  const early = make();
  early.fight.request('parry');
  assert.ok(early.until(() => early.fight.player.hp < 100, 4));
  const hp = early.fight.player.hp;
  early.foe.reset();
  early.fight.foes.length = 0;
  early.until(() => !early.fight.player.action, 3);
  early.fight.request('eat');
  for (let i = 0; i < 40; i++) early.tick();
  assert.equal(early.fight.player.hp, hp);
  early.until(() => !early.fight.player.action, 3);
  assert.equal(early.fight.player.hp, Math.min(100, hp + moves.eat.heal));
  assert.equal(early.fight.player.loaves, 2);
});

function hall(seed = 68) {
  const b = bench(1 / 60, [0, 0, -58], (x, z) => Math.abs(x) < 20 && z > arena.north && z < -46);
  const racks = [-50, -62, -74].flatMap(z => [-1, 1].map(side => {
    const box = new Box3(new Vector3(), new Vector3()), group = new Group();
    const rack = { side, z, box, group, shut: 0, lift: 0, place(f) {
      rack.shut = f;
      const x = side * (17.4 - 9.6 * f);
      group.position.set(x, 0, z);
      box.min.set(x - 3.8, 0, z - 0.86);
      box.max.set(x + 3.8, 3.5, z + 0.86);
    } };
    rack.place(0);
    return rack;
  }));
  const phases = [], last = [];
  const boss = mourner({ ...b.common, figure: { root: new Group() }, racks, seed, onPhase: p => phases.push(p), onLast: k => last.push(k) });
  b.fight.foes.push(boss);
  boss.wake();
  return { ...b, boss, racks, phases, last };
}
// A patient test player: rolls sideways out of anything marked, cuts only into openings. It proves
// that the fight can be finished without losing track of state. It says nothing about difficulty.
function patient(h, seconds = 400) {
  const { boss, fight, tick, pos, toward } = h, seen = new Set();
  for (let i = 0; i < seconds * 60 && boss.phase !== 'final' && fight.player.hp > 0; i++) {
    seen.add(boss.phase);
    const [x, z] = toward(boss), d = Math.hypot(boss.pos.x - pos.x, boss.pos.z - pos.z);
    const danger = (boss.phase === 'bow' && boss.age > 1.38) || boss.phase === 'charge' || (boss.phase === 'draw' && boss.age > 0.84) || (boss.phase === 'sweep' && boss.age < 0.1)
      || (boss.phase === 'lift' && boss.age > 0.9) || (boss.phase === 'click' && boss.age > 1.1) || boss.phase === 'return';
    const open = ['stall', 'mend', 'reach', 'broken', 'recover', 'sway'].includes(boss.phase) || (boss.phase === 'slam' && boss.age > 0.4);
    if (danger && !fight.player.action) { fight.request('evade'); tick(-z, x); continue; }
    if (open && d < 2.4 && fight.player.stamina > 30) { fight.request(boss.broken || fight.player.stamina > 80 ? 'heavy' : 'cut'); tick(); continue; }
    if (open) { tick(x, z, true); continue; }
    if (fight.player.hp < 50 && fight.player.loaves && d > 7) { fight.request('eat'); tick(); continue; }
    if (d < 5.5) tick(-x * 0.7 - z * 0.7, -z * 0.7 + x * 0.7); else tick(-z, x);
  }
  return seen;
}

test('The Mourner walks all three watches, moves its dead, and ends by asking for a name', () => {
  let done = 0;
  const seen = new Set();
  for (const seed of [68, 417, 7]) {
    const h = hall(seed);
    h.fight.player.max = h.fight.player.hp = 5000; // Simplified: this checks states, not balance.
    patient(h).forEach(p => seen.add(p));
    if (h.boss.phase !== 'final') continue;
    done++;
    assert.deepEqual(h.phases, [1, 2, 3]);
    assert.equal(h.boss.hp, 1);
    assert.ok(h.racks.every(r => r.shut >= 0 && r.shut <= 1));
    if (seed === 7) { h.boss.wound({ damage: 5 }); assert.equal(h.last.at(-1), 'slain'); }
    else { h.boss.answer(); assert.equal(h.last.at(-1), 'relieved'); assert.equal(h.boss.engaged, false); }
    h.boss.answer();
    assert.equal(h.last.length, 2);
  }
  assert.equal(done, 3);
  for (const p of ['bow', 'charge', 'draw', 'sweep', 'lift', 'slam', 'press', 'mend', 'call', 'return', 'reach']) assert.ok(seen.has(p), p);
});

test('Every blow of the Mourner is announced for at least 0.6 s', () => {
  const h = hall(3), told = {};
  h.fight.player.max = h.fight.player.hp = 1e6;
  h.boss.hp = 200;
  let before = h.fight.player.hp, phase = '', began = 0;
  const lead = { sweep: 'draw', slam: 'lift', charge: 'bow', return: 'click', toll: 'toll' };
  for (let i = 0; i < 60 * 120; i++) {
    h.tick(...(Math.floor(i / 240) % 2 ? h.toward(h.boss) : [0, 0]));
    if (h.boss.phase !== phase) {
      if (lead[h.boss.phase] === phase) (told[h.boss.phase] ??= []).push((i - began) / 60);
      phase = h.boss.phase;
      began = i;
    }
    if (h.fight.player.hp < before) before = h.fight.player.hp;
  }
  // The second cut of a pair is shorter by design, and still longer than half a second.
  for (const [name, times] of Object.entries(told)) assert.ok(Math.min(...times) >= (name === 'sweep' ? 0.55 : 0.6), name + ' ' + Math.min(...times));
  assert.ok(Object.keys(told).length >= 3);
});

test('Music is original, labelled, and written in the shared score format', async () => {
  const { check } = await import('../../shared/audio/synth/synth.mjs');
  const folder = new URL('./music/', import.meta.url);
  for (const file of readdirSync(folder)) {
    const score = JSON.parse(readFileSync(new URL(file, folder), 'utf8'));
    const result = check(score);
    assert.deepEqual(result?.errors ?? result ?? [], [], file);
    assert.ok(score.original && score.ai_assisted && score.human_reviewed === false);
  }
});

test('The shared quest log follows the bells in either order, never runs ahead, and pays out once', async () => {
  const { questLog, steps } = await import('./quests.js');
  const box = new Map(), storage = { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  const log = questLog({ storage }), s = initial();
  await log.follow(s);
  assert.equal(log.state('the-relief'), 'active');
  assert.equal(log.state('upside-down'), 'unknown');
  s.f068_rest_rung = true;
  await log.follow(s);
  assert.deepEqual(steps('the-relief', s), [true, false, false, false]);
  assert.equal(log.entries()[0].done, 1);
  Object.assign(s, { f068_birth_rung: true, reached: true, f068_mourner_defeated: true, f068_rubbing: true, f068_lorn: true });
  await log.follow(s);
  assert.equal(log.state('the-relief'), 'done');
  assert.equal(log.state('upside-down'), 'done');
  await log.follow(initial()); // Starting the floor over leaves the tower's record alone.
  assert.equal(log.state('the-relief'), 'done');
  const bad = questLog({ storage: { getItem: () => '{broken', setItem: () => assert.fail('A damaged log must be kept as it is') } });
  await bad.follow(s);
  assert.ok(bad.warning);
});

test('Touch actions reach this floor through the shared bridge, and a pause lets go of everything', async () => {
  const { adapter } = await import('./touch.js');
  const { createActionBridge } = await import('../../shared/aincrad-hud/action-bridge.js');
  const keys = new Set(), done = [];
  let free = true;
  const bridge = createActionBridge(adapter({ keys, pick: { dispatch: e => { done.push('use ' + e.target); return 'accepted'; } }, act: name => { if (free) done.push(name); return free; },
    look: () => {}, show: page => done.push('page ' + page), stop: () => keys.clear() }), { scheme: 'b' });
  bridge.send({ type: 'touchstart', pointerId: 1, role: 'stick', x: 0, y: -1, time: 0 });
  assert.deepEqual([...keys], ['KeyW']);
  bridge.send({ type: 'touchstart', pointerId: 2, role: 'sprint', time: 10 });
  assert.deepEqual(done, ['evade']);
  bridge.send({ type: 'tick', time: 400 });
  assert.ok(keys.has('ShiftLeft'));
  bridge.send({ type: 'reset', reason: 'scene' });
  assert.equal(keys.size, 0);
  for (const id of ['combat.attack', 'combat.skill', 'combat.burst', 'item.loaf', 'ui.map']) bridge.send({ type: 'fire', id });
  assert.deepEqual(done.slice(1), ['cut', 'heavy', 'parry', 'eat', 'page map']);
  assert.equal(bridge.send({ type: 'touchstart', pointerId: 3, role: 'jump', time: 900 }), 'unsupported');
  free = false;
  assert.equal(bridge.send({ type: 'fire', id: 'combat.attack' }), 'rejected');
});

test('Damaged preferences fall back one field at a time', async () => {
  const { readPrefs, defaults } = await import('./panel.js');
  assert.deepEqual(readPrefs('{oops'), defaults);
  assert.deepEqual(readPrefs(JSON.stringify({ quality: 'ultra', muted: true, effects: 400, ambient: 'loud', extra: 1 })), { ...defaults, muted: true, effects: 100 });
});

test('The shared stamina model charges what the skills page says, and rests before it recovers', async () => {
  const { actionCost } = await import('../../shared/stats/stats-core.js');
  const { fromLegacy } = await import('../../shared/stats/legacy.js');
  const lungs = fromLegacy(rules, breathing), d = lungs.derive({ level: 86 });
  for (const move of [...moves.cut, moves.heavy, moves.evade, moves.parry]) assert.equal(actionCost(move.pay, d, lungs.rules), move.cost, move.clip);
  const body = new Group(), quiet = new Proxy({}, { get: () => () => {} });
  const { player, advance, request } = combat({ rules, hero: { body, blade: new Line3() }, audio: quiet, fx: quiet, feel: quiet, walk: () => {} });
  request('evade');
  advance(0.01, 0, 0, false);
  assert.equal(player.stamina, 76);
  for (let i = 0; i < 45; i++) advance(0.01, 0, 0, false);
  assert.equal(player.stamina, 76);
  for (let i = 0; i < 60; i++) advance(0.01, 0, 0, true); // Holding Shift while standing still is not a sprint.
  assert.equal(player.stamina, 100);
});
