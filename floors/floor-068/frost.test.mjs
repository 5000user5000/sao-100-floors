// Floor 068 · MIT · AI-assisted · human_reviewed: false
// Synthetic hits exercise the combat and status adapters. These tests do not measure balance.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Group } from '../../docs/demos/floor-041/three.module.min.js';
import { combat } from '../../docs/demos/floor-068/combat.js';
import { initial } from '../../docs/demos/floor-068/progress.js';
import { createTrade } from '../../docs/demos/floor-068/trade.js';

const rules = JSON.parse(readFileSync(new URL('../../docs/shared/stats/stats-rules.json', import.meta.url)));

function trial() {
  const notices = [], state = initial();
  const hero = { body: new Group(), mass: {}, wear() {} };
  const fight = combat({
    rules, hero, audio: {}, fx: {}, walk: { slide() {} },
    incoming: () => trade.incoming,
    onAct(kind, foe) { if (kind === 'struck') trade.struck(foe); },
  });
  const player = fight.player;
  const audio = { breath(seconds) { assert.ok(Number.isFinite(seconds) && seconds > 0); } };
  const trade = createTrade({ player, state, hero, audio, hud: { notice: text => notices.push(text) } });
  const hit = (damage = 1, cold = true) => fight.strike({ damage, from: { x: 0, z: -1 }, foe: { cold } });
  return { hit, player, fight, trade, state, notices };
}

test('four cold hits, then 30 seconds of vulnerability without slowing, stacking or refreshing', () => {
  const { hit, player, trade, notices, state } = trial();
  const snapshot = structuredClone(state);
  for (let n = 1; n <= 3; n++) {
    assert.equal(hit(), 'hit');
    assert.equal(trade.incoming, 1);
    const [meter] = trade.view();
    assert.equal(meter.id, 'frost-load');
    assert.equal(meter.share, n / 4);
    trade.update(1);
  }
  assert.deepEqual(notices, []);
  hit();
  assert.equal(player.hp, 96); // Triggering hit uses the old multiplier.
  assert.equal(trade.pace, 1);
  assert.equal(trade.view()[0].left, 30);
  trade.update(29);
  hit(20, false);
  assert.equal(player.hp, 71);
  hit(8);
  assert.equal(player.hp, 61);
  assert.deepEqual(notices, ['凍傷']);
  trade.update(1);
  assert.deepEqual(trade.view(), []);
  hit(20, false);
  assert.equal(player.hp, 41);
  assert.deepEqual(state, snapshot);
});

test('parries and dodges build no frost, and each five seconds of respite removes one mark', () => {
  const { fight, hit, trade } = trial();
  for (const [move, result] of [['parry', 'parried'], ['evade', 'evaded']]) {
    fight.begin(move);
    fight.advance(0.1, 0, 0, false);
    assert.equal(hit(), result);
    fight.advance(1, 0, 0, false);
  }
  hit(1, false);
  assert.deepEqual(trade.view(), []);
  hit();
  trade.update(4);
  hit();
  trade.update(4);
  assert.equal(trade.view()[0].share, 0.5);
  trade.update(1);
  assert.equal(trade.view()[0].share, 0.25);
  trade.update(5);
  assert.deepEqual(trade.view(), []);
});

test('warm stones clear partial or full frost and prevent new buildup for two minutes', () => {
  for (const hits of [3, 4]) {
    const { hit, trade } = trial();
    for (let i = 0; i < hits; i++) hit();
    assert.ok(trade.use('warmstone'));
    trade.update(119);
    hit();
    assert.deepEqual(trade.view().map(f => f.id), ['warm']);
    assert.equal(trade.incoming, 1);
    trade.update(1);
    hit();
    assert.equal(trade.view()[0].share, 0.25);
  }
});

test('rests and death clear the gauge, bleed damage still spares the last HP', () => {
  const { fight, hit, player, trade } = trial();
  hit();
  trade.reset();
  assert.deepEqual(trade.view(), []);
  for (let n = 0; n < 4; n++) hit();
  trade.status.apply('bleed');
  trade.update(1);
  assert.equal(player.hp, 95 - 3 * 1.25);
  fight.suffer(72);
  assert.equal(player.hp, 1.25);
  trade.update(1);
  assert.equal(player.hp, 1);
  hit();
  trade.update(0.01);
  assert.equal(player.hp, 0);
  assert.deepEqual(trade.view(), []);
});
