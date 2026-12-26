// Floor 068 · MIT · AI-assisted · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from '../../docs/demos/floor-041/three.module.min.js';
import { city } from '../../docs/demos/floor-068/level/index.js';
import { treadTravel } from '../../docs/demos/floor-068/level/gear.js';
import { span } from '../../docs/demos/floor-068/level/north.js';
import { fires } from '../../docs/demos/floor-068/areas.js';
import { createWalk } from '../../docs/demos/floor-068/walk.js';
import { createMechanisms } from '../../docs/demos/floor-068/mechanisms.js';
import { createThings } from '../../docs/demos/floor-068/things.js';
import { conversation } from '../../docs/demos/floor-068/story.js';
import { objective } from '../../docs/demos/floor-068/lore.js';
import { initial } from '../../docs/demos/floor-068/progress.js';

function room(progress = {}) {
  const walk = createWalk(city), state = Object.assign(initial(), progress), pos = new Vector3();
  const swings = Object.fromEntries([...Object.keys(city.swings), 'minute'].map(id => [id, new Group()]));
  const heard = [], audio = { ratchet: () => heard.push('ratchet'), thud: () => heard.push('thud'), slide: () => heard.push('slide') };
  const game = { state, pos, audio, walk, swings, heard, fx: { glints() {} }, save() {}, record() {}, talk: {} };
  game.mech = createMechanisms(game);
  game.things = createThings(game);
  return game;
}

test('every fire has its bed of ash at the flame, clear of the revival point', () => {
  for (const [id, { at: [x, y, z], stand }] of Object.entries(fires)) {
    const ash = city.parts.filter(p => p.k === 'heap' && p.inside && p.x === x && p.z === z && Math.abs(p.y + .03 - y) < .001);
    assert.equal(ash.length, 1, id);
    assert.ok(Math.hypot(stand[0] - x, stand[2] - z) > 1, id);
  }
});

test('the veil alone marks the gate and the player can approach and back away without entering', () => {
  const { pos, state, things, walk } = room({ f068_bell_birth: true, f068_bell_rest: true });
  const { at: [x, y, z], size: [width] } = city.doors.find(d => d.id === 'fog');
  const [sx, sy, sill] = city.sites.line;
  assert.match(objective('watch', state), /灰幕/);
  assert.deepEqual([sx, sy], [x, y]);
  assert.ok(sill > z && sill - z < 1);
  assert.ok(!city.parts.some(p => p.k === 'box' && p.at[0] === sx && Math.abs(p.at[2] - sill) < 0.5
    && p.at[1] < y + 0.05 && p.size[0] >= width && p.size[1] < 0.05), 'no strip across the threshold');
  const prompt = () => things.near().find(q => q.id === 'line');
  const body = { pos, radius: 0.32, tall: 1.72, air: false };
  for (const dx of [0, -width / 2 + 0.4, width / 2 - 0.4]) {
    pos.set(x + dx, y, z + 4);
    assert.equal(prompt(), undefined);
    walk.slide(body, 0, -2.8);
    assert.equal(prompt()?.prompt, '穿過灰幕');
    walk.slide(body, 0, -2);
    assert.ok(pos.z > z && Math.abs(pos.z - sill) < 0.25);
    assert.equal(prompt()?.prompt, '穿過灰幕');
    walk.slide(body, 0, 3.5);
    assert.equal(prompt(), undefined);
    assert.equal(state.reached, false);
  }
  pos.set(x + width / 2 + 0.2, y, z + 1.1);
  assert.equal(prompt(), undefined);
});

test('the veil permits a retry but never offers entry from inside or after the fight', () => {
  const game = room({ f068_bell_rest: true });
  const { pos, state, things } = game;
  const canEnter = () => things.near().some(q => q.id === 'line');
  pos.fromArray(city.sites.line);
  assert.equal(canEnter(), false);
  state.f068_bell_birth = state.reached = true;
  assert.match(objective('watch', state), /灰幕/);
  assert.equal(canEnter(), true);
  game.boss = { awake: true };
  assert.equal(canEnter(), false);
  game.boss.awake = false;
  state.f068_waiting = true;
  assert.equal(canEnter(), false);
  state.f068_waiting = false;
  state.f068_mourner_defeated = true;
  assert.equal(canEnter(), false);
  state.f068_mourner_defeated = false;
  pos.z -= 1.5;
  assert.equal(canEnter(), false);
});

test('both bells retire the broken edge, the bridge lands once and stays open on reload', () => {
  const { state, pos, things, mech, walk, heard } = room({ f068_bell_rest: true });
  pos.fromArray(city.sites.gapSouth);
  const edge = () => things.near().some(q => q.id === 'note:gapSouth');
  assert.ok(edge());
  state.f068_bell_birth = true;
  assert.equal(edge(), false);
  const first = conversation('dagan', state);
  assert.match(first.text, /橋落下來/);
  assert.ok(first.choices[0].do.set.includes('f068_handbell'));
  mech.lower(); mech.lower();
  assert.equal(mech.bridge.down, false);
  for (let i = 0; i < 100; i++) mech.update(.04, { pos }, pos);
  assert.deepEqual(heard, ['ratchet', 'thud', 'slide']);
  for (const g of [{ walk, mech }, room(state)]) {
    assert.equal(g.mech.bridge.down, true);
    for (let z = span.hinge; z <= span.gap; z += .5) assert.ok(Math.abs(g.walk.floorAt(0, z, 0).y) < .1);
  }
});

test('reading a single page cannot reveal the pin. Taking it remains optional', () => {
  const { state, things, talk } = room();
  let page;
  talk.say = fn => { page = fn; };
  const book = things.list.find(q => q.id === 'diary');
  book.use();
  assert.equal(state.f068_diary, false);
  for (let i = 0; i < 3; i++) page().choices[0].run();
  assert.equal(state.f068_diary, true);
  assert.equal(state.f068_pin, false);
  page().choices[0].run();
  assert.equal(state.f068_pin, true);
  assert.equal(page().choices.length, 0);
});

test('local errands and the clock tower do not send a returning player back across the bridge', () => {
  const state = { ...initial(), f068_bell_birth: true, f068_bell_rest: true, f068_rubbing: true };
  assert.match(objective('hearth', state), /米拉/);
  for (const quarter of ['crown', 'hand', 'moon']) assert.doesNotMatch(objective(quarter, state), /年祭橋/);
  assert.doesNotMatch(objective('moon', state), /提歐/);
  state.f068_met_lighter = state.f068_promise = true;
  assert.match(objective('moon', state), /提歐/);
  state.f068_lorn = true;
  assert.doesNotMatch(objective('hearth', state), /米拉/);
});

test('at rest, each open-sided lift still blocks passage through its fixed bars', () => {
  for (const spec of city.lifts.filter(l => l.cage || l.basket)) {
    const { pos, walk, mech } = room();
    const l = mech.lifts.find(q => q.id === spec.id);
    pos.set(l.x, l.plate.y, l.z);
    const rider = { pos, radius: .32, tall: 1.75, air: false };
    walk.slide(rider, spec.cage ? 0 : 3, spec.cage ? 3 : 0);
    const clearance = spec.cage ? l.size[1] / 2 - (pos.z - l.z) : l.size[0] / 2 - (pos.x - l.x);
    assert.ok(clearance >= rider.radius + .1, spec.id);
  }
});

for (const spec of city.lifts) test(spec.id + ' shows travel direction, holds a rolling rider and waits for a new press', () => {
  const { mech, state, pos, walk } = room(spec.reveal ? { [spec.reveal]: true } : {});
  const l = mech.lifts.find(q => q.id === spec.id), start = l.stop;
  pos.set(l.x, l.plate.y, l.z);
  const rider = { pos, radius: .32, tall: 1.75, air: false };
  walk.settle(rider, 0);
  if (l.needs) { assert.match(mech.liftCue(rider), /鎖/); state[l.needs] = true; }
  const tick = () => { mech.keep(rider); mech.update(.04, rider, pos); walk.settle(rider, .04); };
  assert.ok(mech.liftCue(rider).startsWith(l.stops[start] > l.stops[1 - start] ? '↓' : '↑'));
  for (let i = 0; i < 5; i++) tick();
  assert.equal(l.stop, start); assert.ok(l.cap.position.y < l.plate.y);
  assert.ok(l.plate.treadHeight > 0 && l.plate.treadHeight < treadTravel, 'wood sinks underfoot');
  assert.equal(pos.y, l.plate.y + l.plate.treadHeight);
  for (let i = 0; i < 5; i++) tick();
  assert.notEqual(l.stop, start);
  assert.match(mech.liftCue(rider), /上升中|下降中/);
  assert.equal(l.plate.treadHeight, 0);
  assert.equal(l.cap.position.y, l.plate.y - treadTravel);
  assert.ok(mech.liftCue(rider).startsWith(l.stops[start] > l.stops[1 - start] ? '↓' : '↑'));
  for (let i = 0; i < 700 && l.k < 1; i++) {
    if (l.k < .85) walk.slide(rider, .55, .46);
    else { pos.x = l.x; pos.z = l.z; }
    tick();
    assert.equal(rider.mover, l.plate, 'lost deck at ' + pos.y);
    assert.equal(pos.y, l.plate.y);
  }
  for (let i = 0; i < 30; i++) tick();
  assert.equal(l.k, 1);
  assert.equal(l.armed, false);
  assert.equal(l.cap.position.y, l.plate.y - treadTravel, 'stays depressed on arrival');
  assert.match(mech.liftCue(rider), /走出/);
  pos.z += l.radius + .1; tick();
  assert.equal(l.armed, true);
  assert.ok(l.cap.position.y < pos.y && l.plate.treadHeight > 0, 'rebounds gradually');
  for (let i = 0; i < 4; i++) tick();
  assert.equal(l.cap.position.y, pos.y);
  assert.equal(l.plate.treadHeight, treadTravel);
  assert.ok(mech.liftCue(rider).startsWith(l.stops[start] > l.stops[1 - start] ? '↑' : '↓'));
});
