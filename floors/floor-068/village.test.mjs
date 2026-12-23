// Floor 068 · MIT · AI-assisted · human_reviewed: false
import assert from 'node:assert/strict';
import test from 'node:test';
import { createExploration } from '../../docs/shared/exploration/exploration.js';
import { city } from '../../docs/demos/floor-068/level/index.js';
import { statues } from '../../docs/demos/floor-068/level/north.js';
import { initial, mend } from '../../docs/demos/floor-068/progress.js';
import { createTrade } from '../../docs/demos/floor-068/trade.js';

// Exercise the real shop, forge, exploration and trade adapters with isolated storage.
function counter(snapshot = { ...initial(), plates: 20 }) {
  const game = {
    state: mend(snapshot), player: { hp: 42, max: 100 }, audio: {}, hud: {},
    seen: createExploration({ storage: null }), talk: { say: make => make },
    fight: { tune({ hp }) { game.player.max = hp; } },
    save() {
      if (game.fail) return false;
      game.saved = structuredClone(game.state);
      return true;
    },
    record() { game.recorded = true; },
  };
  game.trade = createTrade(game);
  game.cart = game.trade.pedlar(null, '');
  return game;
}

test('Oren only changes health after saving the return', () => {
  const g = counter(), before = structuredClone(g.state);
  g.fail = true;
  assert.equal(g.trade.giveBack('vigour'), false);
  assert.deepEqual(g.state, before);
  assert.deepEqual(g.player, { hp: 42, max: 100 });
  assert.ok(!g.recorded);
  g.fail = false;
  assert.equal(g.trade.giveBack('vigour'), true);
  assert.deepEqual(g.player, { hp: 112, max: 112 });
  const again = counter(g.saved);
  assert.equal(again.state.plates, 15);
  assert.equal(again.state.returned, 1);
  assert.equal(again.trade.body.hp, 112);
});

test('full stacks block purchases both at the cart and in the shop', () => {
  const g = counter();
  g.state.bag.warmstone = 98;
  assert.equal(g.trade.shop.buy('warmstone', 2).reason, 'bag_full');
  g.cart().choices[1].run();
  assert.equal(g.cart().choices[1].off, true);
  assert.equal(g.trade.shop.buy('warmstone').reason, 'bag_full');
  assert.equal(g.state.plates, 16);
  assert.equal(g.saved.bag.warmstone, 99);
});

test('failed purchase restores the purse, pack and previous receipt, then allows one retry', () => {
  const g = counter(), tx = { txId: 'first-stone' };
  g.cart().choices[0].run();
  const before = structuredClone(g.state);
  g.fail = true;
  assert.equal(g.trade.shop.buy('warmstone', 1, tx).reason, 'save_failed');
  assert.deepEqual(g.state, before);
  g.fail = false;
  assert.ok(g.trade.shop.buy('warmstone', 1, tx).ok);
  const again = counter(g.saved);
  assert.equal(again.trade.shop.buy('warmstone', 1, tx).duplicate, true);
  assert.deepEqual(again.state.bag, { oil: 1, warmstone: 1 });
  assert.equal(again.state.plates, 11);
});

test('map requires payment and survives loss of exploration storage without unlocking travel', () => {
  const g = counter();
  g.fail = true;
  g.cart().choices[3].run();
  assert.equal(g.state.stock, null);
  assert.equal(g.state.plates, 20);
  assert.equal(g.seen.level(68, 'moon'), 'hidden');
  assert.equal(g.trade.shop.stock('chart'), 1);
  g.fail = false;
  g.cart().choices[3].run();
  for (const run of [g, counter(g.saved)]) {
    assert.equal(run.state.plates, 11);
    assert.equal(run.trade.shop.stock('chart'), 0);
    assert.equal(run.cart().choices[3].off, true);
    assert.equal(run.seen.level(68, 'moon'), 'charted');
    assert.equal(run.seen.canTravel(68, 'moon'), false);
    assert.equal(run.seen.level(67, 'moon'), 'hidden');
  }
});

test('only the living sentry has a clear plinth on the bridge', () => {
  const ash = city.parts.filter(p => p.k === 'heap' && p.m === 'ash' && p.tag === 'north');
  const bare = statues.filter(s => !ash.some(p => p.z === s.z && Math.abs(p.x - s.x) < 0.75 && p.y + p.h > 1.05));
  assert.equal(statues.length, 12);
  assert.equal(bare.length, 1);
  assert.equal('statue:' + bare[0].id, city.foes.find(f => f.kind === 'statue').among);
});
