// AI-assisted · portable profiles only. Synthetic characters, no browser or player storage.
// Run with node profile-check.mjs alongside the scene's check.mjs.
import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyTrial, preview } from './portable.js';
import { fresh, outfit, trade } from './state.js';

function visitor() {
  return {
    schema_version: '1.0',
    player: {
      handle: '柳雲',
      level: 6,
      exp: 1,
      hp: 250,
      hp_max: 300,
      col: 100,
      cursor_color: 'Green',
    },
    progression: { current_floor: 1, unlocked_floors: [1], cleared_bosses: [] },
    inventory: { equipped: { main_hand: 'rapier' }, items: [], crystals: {} },
    world_flags: {},
  };
}

const read = (doc) => preview(JSON.stringify(doc), 'portable');
function roundTrip(doc) {
  const first = read(doc);
  const raw = first.exportJSON();
  const { vale032_market, ...root } = JSON.parse(raw);
  assert.equal(vale032_market.mode, 'isolated');
  assert.deepEqual(root, doc);
  const second = preview(raw, 'database');
  assert.deepEqual(second.profile, first.profile);
  assert.equal(second.exportJSON(), raw);
  return second;
}

test('Local and older trials do not expose a shared identity', () => {
  const local = emptyTrial();
  assert.equal(local.profile, null);
  const old = fresh();
  old.player.handle = 'M5';
  outfit(old, 'rapier');
  const migrated = preview(JSON.stringify(old), 'legacy');
  assert.equal(migrated.profile, null);
  const restored = preview(migrated.exportJSON(), 'database');
  assert.equal(restored.profile, null);
  assert.equal(restored.state.player.handle, 'M5');
  assert.equal(restored.state.inventory.equipped.main_hand, 'rapier');
});

test('Floor 1 character summary is read-only and separate from the trial', () => {
  const doc = visitor();
  const trial = roundTrip(doc);
  assert.deepEqual(trial.profile, {
    handle: '柳雲', level: 6, hp: 250, hp_max: 300, col: 100,
    currentFloor: 1, mainHand: 'rapier', unsupported: 0, itemStacks: 0,
  });
  assert.ok(Object.isFrozen(trial.profile));
  assert.throws(() => { trial.profile.col += 10; }, TypeError);
  assert.equal(trial.state.player.level, 32);
  assert.equal(trial.state.inventory.equipped.main_hand, 'rapier');
  assert.equal(trial.state.player.col, 0);
});

test('A later trial choice survives revisits. Original inventory and Col stay intact', () => {
  const doc = visitor();
  doc.inventory.items = [{ item_id: 'rapier', qty: 1, durability: 40 }];
  const trial = read(doc);
  outfit(trial.state, 'sword');
  for (const action of ['flower', 'pear', 'eat']) trade(trial.state, action);
  trial.state.player.handle = 'Local';
  const incoming = JSON.parse(trial.exportJSON());
  const { vale032_market: meta, ...carrier } = incoming;
  assert.deepEqual(carrier, doc);
  assert.equal(meta.trial.local032.eaten, 1);
  const next = read(incoming);
  assert.equal(next.profile.mainHand, 'rapier');
  assert.equal(next.state.inventory.equipped.main_hand, 'sword');
  assert.equal(next.state.player.handle, 'Local');
  assert.equal(next.exportJSON(), trial.exportJSON());
});

test('Multi-floor progress and unrelated extensions survive repeated exchanges', () => {
  const doc = visitor();
  Object.assign(doc.progression, {
    current_floor: 15, unlocked_floors: [1, 15, 16], cleared_bosses: [1, 15],
    last_attack_bonuses: ['item-f015-tide-cleaver-falchion'],
  });
  doc.floor015_world = { weaponId: 'rapier', quests: { before_the_bell: { status: 'completed' } } };
  doc.world_flags = { flag_f015_boss_cleared: true, flag_f032_market_gate: 'other' };
  doc.inventory.equipped.main_hand = 'f015-rapier';
  let trial = roundTrip(doc);
  assert.equal(trial.profile.currentFloor, 15);
  assert.equal(trial.profile.mainHand, 'rapier');
  for (let i = 0; i < 5; i++) {
    trial.state.world_flags.bridge = true;
    trial = preview(trial.exportJSON(), 'portable');
    const { vale032_market, ...root } = JSON.parse(trial.exportJSON());
    assert.deepEqual(root, doc);
    assert.equal(vale032_market.trial.world_flags.flag_f032_market_bridge, true);
  }
  doc.inventory.equipped.main_hand = 'f015-sword';
  assert.equal(roundTrip(doc).profile.mainHand, 'sword');
});

test('Max-level visitor, empty bag, no main hand, no Floor 032 unlock', () => {
  const doc = visitor();
  Object.assign(doc.player, { level: 150, col: Number.MAX_SAFE_INTEGER, hp: 0 });
  doc.inventory.equipped = {};
  const trial = roundTrip(doc);
  assert.equal(trial.profile.level, 150);
  assert.equal(trial.profile.hp, 0);
  assert.equal(trial.profile.mainHand, null);
  assert.equal(trial.profile.unsupported, 0);
  assert.equal(trial.profile.itemStacks, 0);
});

test('Unknown slots, inventory, and control characters remain inert', () => {
  const doc = visitor();
  doc.player.handle = '\u202e旅人\n' + '霞'.repeat(100);
  doc.inventory.equipped = {
    main_hand: '__proto__', accessory: 'unknown-ring', coat_armor: 'coat-v2',
    boots: null, off_hand: 'constructor',
  };
  doc.inventory.items = [
    { item_id: 'unknown-ring', qty: 5 }, { item_id: 'unmapped', qty: 1 },
  ];
  const trial = roundTrip(doc);
  assert.equal(trial.profile.mainHand, null);
  assert.equal(trial.state.inventory.equipped.main_hand, 'sword');
  assert.equal(trial.profile.unsupported, 5);
  assert.equal(trial.profile.itemStacks, 2);
  assert.ok([...trial.profile.handle].length <= 48);
  assert.doesNotMatch(trial.profile.handle, /[\p{C}]/u);
  assert.equal(Object.prototype.polluted, undefined);
});

test('Corrupt, duplicated or unsupported data cannot become a character', () => {
  const doc = visitor();
  assert.throws(() => preview('{'));
  const raw = JSON.stringify(doc);
  assert.throws(() => preview(raw.replace('"level":6', '"level":6,"level":8')), /duplicate/);
  assert.throws(() => read({ ...doc, schema_version: '2.0' }), /format/);
  assert.throws(() => read({ ...doc, vale032_market: { version: 2, mode: 'isolated' } }), /extension/);
  doc.inventory.equipped.main_hand = {};
  assert.throws(() => read(doc), /format/);
});

test('Profile labels ignore long leading spaces without modifying the saved name', () => {
  const doc = visitor();
  doc.player.handle = ' '.repeat(150) + 'Rin';
  assert.equal(roundTrip(doc).profile.handle, 'Rin');
});
