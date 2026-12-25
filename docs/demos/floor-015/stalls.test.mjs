// ai_assisted: true · human_reviewed: false
// B3 unit tests for Floor 015 outer-disc stalls, anti-arbitrage, idempotency,
// save/reload stock persistence, and full merchant/fisher stall mapping.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  F15_BASE_PRICES,
  createFloor15Shops,
  createFloor15Stalls,
  stallForNpc
} from './floor-systems.js';
import { FOLK } from './disc/story.js';
import { SHOP_CHATTER, pickShopChatter } from './disc/talk.js';
import { SHOP_CHATTER_EN } from './disc/talk-en.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));

function makeState(col = 5000) {
  return {
    col,
    items: {
      'item-f015-smoked-fjord-fillet': 0,
      'item-f015-salt-bath-oil': 0,
      'item-f015-hemp-cleat-boots': 0,
      'item-f015-brine-mist-coat': 0,
      'item-f015-tide-gauge-dial': 0
    },
    materials: {
      salted_crab_bait: 0,
      weathered_steel_ore: 0,
      salt_shell_shard: 0,
      fen_leather: 0,
      osprey_tendon: 0,
      sluice_gear_core: 0,
      fjord_fish: 0
    },
    shops: {}
  };
}

test('no arbitrage across all 9 shops, original 4 shops unchanged, and no 180-Col bundle in world-engine.js', () => {
  const st = makeState(10000);
  const core = createFloor15Shops({ state: st });
  const stalls = createFloor15Stalls({ state: st });

  assert.deepEqual(
    Object.keys(core).sort(),
    ['brinehold_bazaar', 'saltledge_market', 'smithy_exchange', 'wharf_fishmonger'],
    'createFloor15Shops must still return the exact 4 original shops'
  );
  assert.deepEqual(
    Object.keys(stalls).sort(),
    ['stall_fish', 'stall_general', 'stall_ore', 'stall_raid', 'stall_rope']
  );

  const allShops = { ...core, ...stalls };
  const allItems = Object.keys(F15_BASE_PRICES);

  for (const itemId of allItems) {
    let minBuy = Infinity;
    let maxSell = -Infinity;
    for (const shop of Object.values(allShops)) {
      const q = shop.quote(itemId);
      if (q.buy !== null && !q.buyReason) minBuy = Math.min(minBuy, q.buy);
      if (q.sell !== null && !q.sellReason) maxSell = Math.max(maxSell, q.sell);
    }
    if (Number.isFinite(minBuy) && Number.isFinite(maxSell)) {
      assert.ok(
        minBuy > maxSell,
        `Arbitrage detected for ${itemId}: minBuy=${minBuy} <= maxSell=${maxSell}`
      );
    }
  }

  // stall_fish must buy fjord_fish and NEVER sell fjord_fish
  const fishQuote = stalls.stall_fish.quote('fjord_fish');
  assert.equal(fishQuote.buy, null, 'stall_fish must not sell fjord_fish');
  assert.equal(fishQuote.buyReason, 'not_sold');
  assert.ok(fishQuote.sell > 0 && !fishQuote.sellReason, 'stall_fish must buy fjord_fish');

  // Verify the old 180 Col bundle exploit is gone from world-engine.js
  const engineSrc = fs.readFileSync(path.join(DIR, 'world-engine.js'), 'utf8');
  assert.ok(
    !engineSrc.includes('鹽市集組合包'),
    'Old 180 Col Saltledge Market Bundle exploit must be removed from world-engine.js'
  );
  assert.ok(
    engineSrc.includes("onOpenNpc?.('villager:marin')"),
    'village_market must open Marin’s dialogue (saltledge_market)'
  );
});

test('double-click txId settles once; broke, sold-out, and buyback budget cap leave wallet and bag unchanged', () => {
  const fixedNow = () => Date.UTC(2023, 3, 15, 10, 0, 0);
  const st = makeState(500);
  const stalls = createFloor15Stalls({ state: st, now: fixedNow });
  const gen = stalls.stall_general;

  // Idempotent double-click with same txId
  const r1 = gen.buy('item-f015-smoked-fjord-fillet', 1, { txId: 'dup-tx-1' });
  const r2 = gen.buy('item-f015-smoked-fjord-fillet', 1, { txId: 'dup-tx-1' });
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);
  assert.equal(st.col, 500 - 190, 'Duplicate txId must only charge once');
  assert.equal(st.items['item-f015-smoked-fjord-fillet'], 1, 'Duplicate txId must only grant once');
  assert.equal(gen.quote('item-f015-smoked-fjord-fillet').stock, 5);

  // Broke check: 310 Col left, anti-rust oil costs 330 Col
  const colBeforeBroke = st.col;
  const oilBeforeBroke = st.items['item-f015-salt-bath-oil'];
  const rBroke = gen.buy('item-f015-salt-bath-oil', 1, { txId: 'broke-tx' });
  assert.equal(rBroke.ok, false);
  assert.equal(rBroke.reason, 'not_enough_col');
  assert.equal(st.col, colBeforeBroke);
  assert.equal(st.items['item-f015-salt-bath-oil'], oilBeforeBroke);

  // Sold-out check: buy the only sluice_gear_core (stock 1) at stall_raid, then try again
  st.col = 5000;
  const raid = stalls.stall_raid;
  assert.equal(raid.buy('sluice_gear_core', 1, { txId: 'core-1' }).ok, true);
  const colBeforeOut = st.col;
  const coreBeforeOut = st.materials.sluice_gear_core;
  const rOut = raid.buy('sluice_gear_core', 1, { txId: 'core-2' });
  assert.equal(rOut.ok, false);
  assert.equal(rOut.reason, 'out_of_stock');
  assert.equal(st.col, colBeforeOut);
  assert.equal(st.materials.sluice_gear_core, coreBeforeOut);

  // Buyback budget cap (1,500 Col daily): sell sluice_gear_core (floor(360 * 0.4) = 144 Col each)
  // 10 sales = 1,440 Col (within 1,500), 11th sale would be 1,584 > 1,500 -> budget_exhausted
  st.materials.sluice_gear_core = 12;
  for (let i = 0; i < 10; i++) {
    const rs = gen.sell('sluice_gear_core', 1, { txId: `sell-${i}` });
    assert.equal(rs.ok, true, `Sale ${i + 1} should succeed within 1500 budget`);
  }
  const colBeforeCap = st.col;
  const matBeforeCap = st.materials.sluice_gear_core;
  const rCap = gen.sell('sluice_gear_core', 1, { txId: 'sell-cap' });
  assert.equal(rCap.ok, false);
  assert.equal(rCap.reason, 'budget_exhausted');
  assert.equal(st.col, colBeforeCap);
  assert.equal(st.materials.sluice_gear_core, matBeforeCap);
});

test('stall stock persists across save and reload without resetting', () => {
  const fixedNow = () => Date.UTC(2023, 3, 15, 10, 0, 0);
  const st1 = makeState(5000);
  const stalls1 = createFloor15Stalls({ state: st1, now: fixedNow });

  assert.equal(stalls1.stall_ore.buy('weathered_steel_ore', 1, { txId: 'ore-1' }).ok, true);
  assert.equal(stalls1.stall_ore.buy('weathered_steel_ore', 1, { txId: 'ore-2' }).ok, true);
  assert.equal(stalls1.stall_ore.quote('weathered_steel_ore').stock, 2);

  // Simulate JSON save & reload on the same day
  const saved = JSON.parse(JSON.stringify(st1));
  const stalls2 = createFloor15Stalls({ state: saved, now: fixedNow });
  assert.equal(
    stalls2.stall_ore.quote('weathered_steel_ore').stock,
    2,
    'Reloaded stall must keep reduced stock of 2 instead of resetting to 4'
  );
});

test('every merchant and fisher across all 53 places and 4 scene files maps to a valid stall with full chatter', () => {
  const st = makeState(5000);
  const stalls = createFloor15Stalls({ state: st });
  const validStallIds = new Set(Object.keys(stalls));

  // Check all 53 places for both merchant and fisher roles
  for (const site of Object.keys(FOLK)) {
    const mStall = stallForNpc('merchant', site);
    const fStall = stallForNpc('fisher', site);
    assert.ok(validStallIds.has(mStall), `merchant at ${site} must map to a valid stall, got ${mStall}`);
    assert.ok(validStallIds.has(fStall), `fisher at ${site} must map to a valid stall, got ${fStall}`);
    assert.equal(fStall, 'stall_fish', `fisher at ${site} must map to stall_fish`);
  }

  // Non-merchant/non-fisher roles must return null
  assert.equal(stallForNpc('guard', 'market'), null);
  assert.equal(stallForNpc('kid', 'plaza'), null);
  assert.equal(stallForNpc('cook', 'saltinn'), null);

  // Check all 6 chatter situations x 3 lines for every stall in ZH and EN (zero CJK in EN)
  const kinds = ['greet', 'buy', 'sell', 'broke', 'sold_out', 'no_buy'];
  for (const stallId of validStallIds) {
    for (const k of kinds) {
      assert.equal(SHOP_CHATTER[stallId][k].length, 3, `ZH ${stallId}.${k} must have 3 lines`);
      assert.equal(SHOP_CHATTER_EN[stallId][k].length, 3, `EN ${stallId}.${k} must have 3 lines`);
      for (const line of SHOP_CHATTER_EN[stallId][k]) {
        assert.ok(!/[\u4e00-\u9fff]/.test(line), `CJK found in EN shop chatter: ${line}`);
      }
      assert.ok(pickShopChatter(stallId, k, 0, 'zh').length > 0);
      assert.ok(pickShopChatter(stallId, k, 0, 'en').length > 0);
    }
  }
});
