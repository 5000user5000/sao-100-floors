// AI-assisted local regression. Run with node --test progress.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryAdapter, validate, openSave } from '../../shared/aincrad-save/save.js';
import { settleBossClear, FALCHION } from './boss-settlement.js';

let round = 0;
const storage = (seed = {}) => {
  const data = new Map(Object.entries(seed));
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
};
/** Fresh copies of the floor modules, as a page load would give. */
async function page(t, { legacy = {}, session = {}, search = '' } = {}) {
  const put = { localStorage: storage(legacy), sessionStorage: storage(session), location: { search } };
  for (const [key, value] of Object.entries(put)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => (original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]));
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }
  const tag = `?page=${++round}`;
  return { progress: await import(`./progress.js${tag}`), ...put };
}
const at = (map) => JSON.parse(map.get('main'));

const veteran = () => ({
  schema_version: '1.0',
  player: { handle: 'TEST', level: 30, exp: 777, hp: 5000, hp_max: 5279, col: 9999, cursor_color: 'Orange', guild_id: 'g1' },
  progression: { current_floor: 14, unlocked_floors: [1, 14, 15], cleared_bosses: [14], last_attack_bonuses: ['item-f014-x'], extra: 1 },
  inventory: {
    equipped: { main_hand: 'item-f014-sword' }, crystals: { healing: 7 },
    items: [{ item_id: 'item-f014-ore', qty: 3, category: 'material', key_item: false }, { item_id: 'item-f014-sword', qty: 1, category: 'equipment', key_item: false }]
  },
  world_flags: { flag_f014_x: true },
  floor014_world: { keep: true }
});
/** What this floor used to write straight into the old key. */
const oldFloorSave = () => ({
  schema_version: '1.0',
  player: { handle: 'TEST', level: 29, exp: 300, hp: 900, hp_max: 1260, col: 4321, cursor_color: 'Green' },
  progression: { current_floor: 15, unlocked_floors: [1, 15], cleared_bosses: [], last_attack_bonuses: [] },
  inventory: {
    equipped: { main_hand: 'f015-rapier', off_hand: null, coat_armor: 'item-f015-brine-mist-coat', boots: null, accessory: null },
    items: [{ item_id: 'item-f015-smoked-fjord-fillet', qty: 5 }, { item_id: 'item-f015-tide-gauge-dial', qty: 1 }],
    crystals: { healing: 3, antidote: 1, teleport: 1, corridor: 0 }
  },
  world_flags: { flag_f015_cableway_reinforced: true, flag_f015_resonance_pipes_calibrated: true },
  floor015_world: {
    col: 4321, lv: 29, exp: 300, hp: 900, hpMax: 1260, weaponId: 'rapier', hasCoat: true, hasDial: true,
    items: { 'item-f015-smoked-fjord-fillet': 5, 'item-f015-salt-bath-oil': 0 }, materials: { fen_leather: 4 },
    openedChests: { a: true }
  }
});

/** Two pages of the same floor share module instances here, so world-data is driven through writeWorld and one live page. */
const world = await (async () => {
  globalThis.location ??= { search: '' };
  return import('./world-data.js');
})();
const live = await import('./progress.js');

test('an old floor save moves into the shared one with nothing lost', async (t) => {
  const p = await page(t, { legacy: { sao_save_state: JSON.stringify(oldFloorSave()) } });
  const map = new Map();
  await live.openProgress({ adapter: memoryAdapter(map), channel: null });
  assert.equal(live.progressStatus(), 'ok');
  const st = world.loadPersistedState();
  assert.deepEqual([st.lv, st.col, st.weaponId, st.hasCoat, st.hasDial, st.materials.fen_leather], [29, 4321, 'rapier', true, true, 4]);
  assert.equal(st.items['item-f015-smoked-fjord-fillet'], 5);
  assert.deepEqual(st.openedChests, { a: true });

  st.col += 100;
  st.items['item-f015-smoked-fjord-fillet'] -= 1;
  assert.equal((await world.persistState(st)).ok, true);
  const doc = at(map);
  assert.deepEqual(validate(doc), []);
  assert.equal(doc.player.col, 4421);
  const find = (id) => doc.inventory.items.filter((it) => it.item_id === id);
  assert.deepEqual(find('item-f015-smoked-fjord-fillet').map((it) => [it.qty, it.category]), [[4, 'consumable']]);
  assert.deepEqual(find('item-f015-fen-leather').map((it) => [it.qty, it.category]), [[4, 'material']]);
  assert.deepEqual(find('item-f015-tide-gauge-dial').map((it) => [it.qty, it.category, it.key_item]), [[1, 'equipment', true]]);
  assert.deepEqual(doc.inventory.equipped, { main_hand: 'f015-rapier', off_hand: null, coat_armor: 'item-f015-brine-mist-coat', boots: null, accessory: 'item-f015-tide-gauge-dial' });
  assert.ok(!('items' in doc.floor015_world) && !('col' in doc.floor015_world));

  // Another floor pays the player and eats a fillet: this page must only add its own change
  const other = openSave({ floor: 16, adapter: memoryAdapter(map), legacy: null, channel: null });
  await other.patch((w) => { w.addCol(1000); w.removeItem('item-f015-smoked-fjord-fillet', 1); w.setFlag('flag_f016_seen', true); });
  st.col -= 21;
  await world.persistState(st);
  assert.equal(at(map).player.col, 5400);
  assert.equal(at(map).world_flags.flag_f016_seen, true);
  assert.equal(world.loadPersistedState().items['item-f015-smoked-fjord-fillet'], 3);
  assert.equal(p.localStorage.getItem('sao_save_state') !== null, true);

  // Sold on another floor: ordinary gear is not handed out a second time, and writing twice changes no amounts
  await other.patch((w) => w.removeItem('item-f015-brine-mist-coat', 1));
  const again = world.loadPersistedState();
  await world.persistState(again); await world.persistState(again);
  assert.equal(at(map).inventory.items.some((it) => it.item_id === 'item-f015-brine-mist-coat'), false);
  assert.equal(at(map).player.col, 5400);
});

test('calls made in one burst are written once, with the newest state', async (t) => {
  await page(t);
  const before = live.readProgress().save_meta.rev;
  const st = world.loadPersistedState();
  st.col += 1; world.persistState(st);
  st.col += 1; world.persistState(st);
  st.col += 1; await world.persistState(st);
  await live.progressSettled();
  assert.equal(live.readProgress().player.col, 5403);
  assert.ok(live.readProgress().save_meta.rev - before <= 2);
});

const cleared = async (seed, times = 1) => {
  const map = new Map(seed ? [['main', JSON.stringify(seed)]] : []);
  const save = openSave({ floor: 15, adapter: memoryAdapter(map), legacy: null, channel: null });
  const results = [];
  for (let i = 0; i < times; i++) results.push(await save.patch((w) => settleBossClear(w, { hp: 640, hpMax: 1200 })));
  return { doc: map.has('main') ? JSON.parse(map.get('main')) : null, results };
};

test('boss clear keeps the shared player, inventory and other floors untouched', async () => {
  const { doc } = await cleared(veteran());
  const was = veteran();
  assert.deepEqual(doc.player, was.player);
  assert.deepEqual(doc.inventory.equipped, was.inventory.equipped);
  assert.deepEqual(doc.inventory.crystals, was.inventory.crystals);
  assert.deepEqual(doc.inventory.items.slice(0, 2), was.inventory.items);
  assert.deepEqual(doc.floor014_world, { keep: true });
  assert.deepEqual(doc.progression, {
    current_floor: 15, unlocked_floors: [1, 14, 15, 16], cleared_bosses: [14, 15], last_attack_bonuses: ['item-f014-x', FALCHION], extra: 1
  });
  assert.deepEqual(doc.world_flags, { flag_f014_x: true, flag_f015_sluice_gate_balanced: true, flag_f015_boss_cleared: true });
});

test('settling the boss twice grants nothing twice', async () => {
  const once = (await cleared(veteran())).doc, twice = (await cleared(veteran(), 2)).doc;
  const strip = ({ save_meta, saved_at_iso, ...rest }) => JSON.stringify(rest).replace(/"obtained_at_iso":"[^"]+"/g, '""');
  assert.equal(strip(twice), strip(once));
});

test('the first boss clear keeps Col and EXP another floor paid into a placeholder save', async () => {
  const map = new Map(), other = openSave({ floor: 24, adapter: memoryAdapter(map), legacy: null, channel: null }), pay = () => other.patch((w) => w.once('old-save', () => { w.addCol(7777); w.addExp(333); w.setWorld({ quest_paid: true }); }));
  await other.load(); await pay();
  assert.equal(at(map).save_meta.placeholder_player, true);
  const arena = openSave({ floor: 15, adapter: memoryAdapter(map), legacy: null, channel: null });
  await arena.load();
  for (let i = 0; i < 2; i++) assert.equal((await arena.patch((w) => settleBossClear(w, { hp: 900, hpMax: 1200 }))).ok, true);
  let again; await other.patch((w) => { again = w.once('old-save', () => { throw new Error('paid twice'); }); });
  const d = at(map);
  assert.deepEqual([d.player.col, d.player.exp, d.player.level, d.floor024_world.quest_paid, again], [7777, 333, 28, true, 'already']);
  assert.ok(d.progression.cleared_bosses.includes(15));
  assert.deepEqual(validate(d), []);
});

test('two tabs: this floor opened first never wipes money the other tab moved in, and spends only once', async () => {
  const bag = new Proxy({}, { get: () => 0 }), start = { col: 2800, exp: 140, bag };
  const snap = { lv: 27, hp: 1200, hpMax: 1200, weaponId: 'hammer', weaponPicked: false, owned: {}, flags: {}, world: {}, safePoint: null };
  for (const seeded of [false, true]) { // the save starts out empty, or already holds a placeholder character
    const map = new Map(), open = (floor) => openSave({ floor, adapter: memoryAdapter(map), legacy: null, channel: null });
    if (seeded) { const s = open(3); await s.load(); await s.patch((w) => w.setFlag('flag_f003_seen', true)); }
    const here = open(15), other = open(24), before = seeded ? { col: 0, exp: 0, bag } : start; // what the page read on opening
    await here.load(); await other.load();
    await other.patch((w) => w.once('old-save', () => { w.addCol(7777); w.addExp(333); w.setWorld({ quest_paid: true }); }));
    const now = seeded ? { col: 50, exp: 10, bag } : { col: 2300, exp: 150, bag }; // earned 50, or spent 500; 10 EXP gained
    assert.equal((await here.patch((w) => world.writeWorld(w, snap, now, before))).ok, true);
    assert.equal((await here.patch((w) => world.writeWorld(w, snap, now, now))).ok, true);
    const d = at(map);
    assert.deepEqual([d.player.col, d.player.exp, d.floor024_world.quest_paid], [seeded ? 7827 : 7277, 343, true]);
  }
});

test('a new player still starts with this floor\'s 2,800 Col', async () => {
  const map = new Map(), s = openSave({ floor: 15, adapter: memoryAdapter(map), legacy: null, channel: null }), bag = new Proxy({}, { get: () => 0 });
  await s.load();
  await s.patch((w) => world.writeWorld(w, { lv: 27, hp: 1200, hpMax: 1200, weaponId: 'hammer', owned: {}, flags: {}, world: {}, safePoint: null }, { col: 2800, exp: 140, bag }, { col: 2800, exp: 140, bag }));
  assert.deepEqual([at(map).player.col, at(map).player.exp], [2800, 140]);
});

test('a new player gets a schema-complete save from the arena', async () => {
  const { doc } = await cleared(null);
  assert.deepEqual(validate(doc), []);
  assert.deepEqual([doc.player.level, doc.player.hp, doc.player.hp_max, doc.player.col], [28, 640, 1200, 2800]);
  assert.ok(doc.progression.unlocked_floors.includes(16));
  assert.equal(doc.inventory.equipped.main_hand, FALCHION);
});

test('a save that cannot be read is left alone, by the arena and by the world', async (t) => {
  for (const bad of ['null', '[]', '"x"', '{"schema_version":"1.0"}', '{"schema_version":"9.0"}']) {
    const map = new Map([['main', bad]]);
    const { progress } = await page(t);
    const seen = [];
    await progress.openProgress({ adapter: memoryAdapter(map), channel: null, onNotice: (n, why) => seen.push(why) });
    assert.equal((await progress.patchProgress((w) => settleBossClear(w, { hp: 1, hpMax: 2 }))).ok, false);
    assert.equal(map.get('main'), bad);
    assert.equal(seen.length, 1);
  }
});

test('a save that opens too slowly is never written over', async (t) => {
  const { progress } = await page(t);
  let wrote = 0;
  const adapter = { read: () => new Promise(() => {}), update: async () => { wrote++; } };
  const r = await progress.openProgress({ adapter, channel: null, waitMs: 10 });
  assert.deepEqual([r.status, r.doc], ['slow', null]);
  assert.equal((await progress.patchProgress(() => {})).ok, false);
  assert.equal(wrote, 0);
});

test('dev mode keeps its own copy in the tab', async (t) => {
  const seed = JSON.stringify(oldFloorSave());
  const { progress, sessionStorage, localStorage } = await page(t, { legacy: { sao_save_state: seed }, search: '?lang=en&dev=1' });
  await progress.openProgress({ trialFrom: { adapter: memoryAdapter() } });
  assert.equal(progress.readProgress().player.col, 4321);
  assert.equal((await progress.patchProgress((w) => w.addCol(9))).ok, true);
  assert.equal(JSON.parse(sessionStorage.getItem('floor-015:dev:save')).player.col, 4330);
  assert.equal(localStorage.getItem('sao_save_state'), seed);
  assert.equal(progress.floorQuery('en'), '?lang=en&dev=1');
  assert.equal(progress.floorQuery('zh'), '?dev=1');
  const normal = (await page(t)).progress;
  assert.equal(normal.floorQuery('zh'), '');
  assert.equal(normal.floorQuery('en'), '?lang=en');
});

test('export, import and restart return closed before openProgress finishes', async (t) => {
  const { progress } = await page(t);
  assert.deepEqual(await progress.exportProgress(), { ok: false, reason: 'closed' });
  assert.deepEqual(await progress.importProgress(null), { ok: false, reason: 'closed' });
  assert.deepEqual(await progress.restartProgress(), { ok: false, reason: 'closed' });

  // Also during devMode trial copy, before the session itself is opened
  let releaseTrial;
  const trialAdapter = { read: () => new Promise((resolve) => { releaseTrial = () => resolve(null); }) };
  const devPage = await page(t, { search: '?dev=1' });
  const pending = devPage.progress.openProgress({ trialFrom: { adapter: trialAdapter }, waitMs: 5000 });
  assert.deepEqual(await devPage.progress.exportProgress(), { ok: false, reason: 'closed' });
  assert.deepEqual(await devPage.progress.importProgress(null), { ok: false, reason: 'closed' });
  assert.deepEqual(await devPage.progress.restartProgress(), { ok: false, reason: 'closed' });
  releaseTrial();
  await pending;
});
