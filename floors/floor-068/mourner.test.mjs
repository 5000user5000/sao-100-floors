// Floor 068 · MIT · AI-assisted · human_reviewed: false
// Isolated timing tests. Force phases and combos, omit rendering, not evidence of player balance.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, Vector3 } from '../../docs/demos/floor-041/three.module.min.js';
import { combat } from '../../docs/demos/floor-068/combat.js';
import { createMourner } from '../../docs/demos/floor-068/mourner.js';

const rules = JSON.parse(readFileSync(new URL('../../docs/shared/stats/stats-rules.json', import.meta.url)));
const noop = () => {};
function encounter(stage = 1) {
  const body = new Group(), pos = body.position;
  pos.set(0, 0, -172.6);
  const waves = [], impacts = [];
  let pose;
  const game = {
    rules, pos, hero: { body, mass: { pos } }, scene: new Group(), cast: { crowd: () => new Promise(noop) },
    state: {}, scenes: {}, eye: {}, stage: { lamps: noop }, feel: { emit: noop },
    audio: { at: noop, music: noop, toll: noop, thud: () => impacts.push('thud') },
    fx: { shatter: noop, aim: noop, spark: noop }, hud: { say: noop },
    walk: { slide: (_, x, z) => { pos.x += x; pos.z += z; } },
    foes: { wave: (_, spec) => waves.push(spec.damage) },
  };
  const fight = game.fight = combat(game);
  const player = game.player = fight.player;
  const boss = createMourner(game, {
    random: () => .1, // Always take the follow-up when a swing has one.
    makeShroud: () => ({
      ready: true, worn: 0, sweep: noop, hang: noop, shed: noop, lean: noop, show: noop, update: noop,
      actor: { wear: noop, show: name => { pose = name; } },
    }),
  });
  boss.update(0);
  boss.wake();
  boss.begin('stalk');
  boss.yaw = Math.PI;
  if (stage > 1) boss.wound({ damage: stage === 2 ? 400 : 600, poise: 0, sure: true });
  assert.equal(boss.stage, stage);
  return { boss, player, fight, waves, impacts, pose: () => pose };
}

function advanceUntil(boss, dt, done) {
  for (let frame = 0; frame < 5 / dt; frame++) {
    if (done()) return frame * dt;
    boss.update(dt);
  }
  assert.fail('timed out in ' + boss.phase);
}

for (const fps of [20, 60, 120]) {
  const dt = 1 / fps;
  for (const stage of [1, 2, 3]) test('staff follow-up warns before it swings, phase ' + stage + ' at ' + fps + ' Hz', () => {
    const {boss, pose} = encounter(stage);
    boss.begin('reap');
    const until = phase => advanceUntil(boss, dt, () => boss.phase === phase);
    until('recover');
    until('windup');
    const seconds = until('swing');
    assert.ok(seconds >= .6, 'backswing windup ' + seconds);
    assert.equal(pose(), 'drawIn');
  });

  test('the roll call has a visible windup even when already at the head of the hall at ' + fps + ' Hz', () => {
    const {boss, waves, pose} = encounter(2);
    boss.begin('back_');
    const delay = advanceUntil(boss, dt, () => waves.length);
    assert.ok(delay >= .6, 'roll call wave after ' + delay);
    assert.equal(pose(), 'tollUp');
    assert.deepEqual(waves, [14]);
  });

  test('the second toll raises the staff for a fresh warning at ' + fps + ' Hz', () => {
    const {boss, waves, pose} = encounter(2);
    boss.begin('toll');
    advanceUntil(boss, dt, () => waves.length === 1);
    advanceUntil(boss, dt, () => pose() === 'tollUp');
    const warning = advanceUntil(boss, dt, () => waves.length === 2);
    assert.ok(warning >= .6, 'second toll windup ' + warning);
    assert.deepEqual(waves, [20,20]);
  });
}

test('a dash parry breaks the Mourner exactly once even at high poise damage', () => {
  const {boss, fight, impacts, player} = encounter(3);
  boss.parried();
  boss.begin('dash');
  fight.begin('parry');
  fight.advance(.1,0,0,false);
  boss.update(.02);
  assert.equal(player.hp, 100);
  assert.equal(boss.phase,'broken');
  assert.equal(boss.broken,3.8);
  assert.deepEqual(impacts, ['thud']);
});

for (const fps of [20,60,120]) {
  const dt = 1 / fps;
  test('the dark dash commits only after its warning, at ' + fps + ' Hz', () => {
    const {boss, player} = encounter(3);
    boss.begin('stepout');
    const wind = advanceUntil(boss, dt, () => boss.phase==='dash');
    assert.ok(wind >= .8 && wind < .9 + dt);
    assert.equal(player.hp,100);
    boss.update(dt);
    assert.equal(player.hp,64);
  });

  test('eating restores health once after the bite, at ' + fps + ' Hz', () => {
    const {fight, player} = encounter();
    fight.suffer(65);
    assert.ok(fight.begin('eat'));
    const step = () => fight.advance(dt,0,0,false);
    for (let i=0; i<Math.floor(.9*fps); i++) step();
    assert.equal(player.hp,35);
    assert.equal(player.loaves,3);
    for (let i=0; i<Math.ceil(.1*fps); i++) step();
    assert.equal(player.hp,85);
    assert.equal(player.loaves,2);
    for (let i=0; i<fps; i++) step();
    assert.equal(player.hp,85);
    assert.equal(player.loaves,2);
  });
}

test('a hit before the bite interrupts healing and leaves the loaf in the bag', () => {
  const {fight, player, boss} = encounter();
  fight.suffer(30);
  assert.ok(fight.begin('eat'));
  for (let i=0; i<45; i++) fight.advance(.02,0,0,false);
  assert.equal(fight.strike({damage:29, from:boss.pos, foe:boss}), 'hit');
  for (let i=0; i<40; i++) fight.advance(.02,0,0,false);
  assert.equal(player.hp,41);
  assert.equal(player.loaves,3);
});
