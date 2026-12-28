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
const liveMap = new Map(); // the save the live page keeps open through these tests

test('a page opened on an empty save keeps what another tab wrote first', async () => {
  const F = 'item-f015-smoked-fjord-fillet', st = world.loadPersistedState(); // nothing is open yet, so this page starts fresh
  const bag = (fillet) => new Proxy({}, { get: (_, id) => (id === F ? fillet : 0) }), start = st.items[F];
  const snap = { lv: 27, hp: 1200, hpMax: 1200, weaponId: 'hammer', owned: {}, flags: {}, world: {}, safePoint: null };
  const map = new Map(), from = { col: st.col, exp: st.exp, bag: bag(start) };
  await otherTab(map, (w) => world.writeWorld(w, snap, { col: st.col + 800, exp: st.exp + 220, bag: bag(start + 5) }, from));
  assert.equal((await otherTab(map, (w) => world.writeWorld(w, snap, { col: st.col + 50, exp: st.exp, bag: bag(start + 1) }))).ok, true);
  const d = at(map);
  assert.deepEqual([d.player.col, d.player.exp], [st.col + 850, st.exp + 220]);
  assert.equal(d.inventory.items.find((it) => it.item_id === F).qty, start + 6);
});

test('an old floor save moves into the shared one with nothing lost', async (t) => {
  const p = await page(t, { legacy: { sao_save_state: JSON.stringify(oldFloorSave()) } });
  const map = liveMap;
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

/** A second tab: its own world-data and progress modules would share this process's, so it writes through the shared module. */
const otherTab = (map, fn) => openSave({ floor: 15, adapter: memoryAdapter(map), legacy: null, channel: null }).patch(fn);

test('a one-time reward is paid once, even when two tabs finish the same quest', async (t) => {
  await page(t);
  const map = liveMap, st = world.loadPersistedState(), told = [];
  world.onRewardRepeat((id) => told.push(id));
  const leather = () => at(map).inventory.items.filter((it) => it.item_id === 'item-f015-fen-leather').reduce((n, it) => n + it.qty, 0);
  const pay = (col, exp = 0) => () => { st.col += col; st.exp += exp; st.materials.fen_leather += 2; };
  const col = at(map).player.col, exp = at(map).player.exp, had = leather();

  // First claim: paid and recorded in one write, and a second click gives nothing
  assert.equal(world.payReward(st, 'quest.test_a', pay(500, 40)), true);
  assert.equal(world.payReward(st, 'quest.test_a', pay(500, 40)), false);
  assert.equal((await world.persistState(st)).ok, true);
  assert.equal(world.payReward(st, 'quest.test_a', pay(500, 40)), false);
  await world.persistState(st);
  assert.deepEqual([at(map).player.col, at(map).player.exp, leather(), st.col], [col + 500, exp + 40, had + 2, col + 500]);
  assert.ok(at(map).reward_claims.f015.includes('quest.test_a'));

  // Another tab got there first and this one does not know: the amounts are taken back, money earned meanwhile stays
  await otherTab(map, (w) => w.claimReward('quest.test_b', () => { w.addCol(700); }));
  assert.equal(world.payReward(st, 'quest.test_b', pay(700, 60)), true);
  st.col += 9;
  const first = world.persistState(st);
  await Promise.resolve();
  st.col += 1; // a second write queued with the same unconfirmed reward must not pay it, or take it back, again
  await Promise.all([first, world.persistState(st)]);
  await world.persistState(st);
  assert.deepEqual(told, ['quest.test_b']);
  assert.deepEqual([at(map).player.col, at(map).player.exp, leather()], [col + 500 + 700 + 10, exp + 40, had + 2]);
  assert.equal(st.materials.fen_leather, had + 2);
  assert.deepEqual(validate(at(map)), []);
  world.onRewardRepeat(null);
});

test('a repeated reward also gives back the level it raised', async (t) => {
  await page(t);
  const st = world.loadPersistedState();
  await otherTab(liveMap, (w) => w.claimReward('quest.test_level', () => {}));
  const was = [st.lv, st.exp, st.hpMax, st.expNext], level = at(liveMap).player.level;
  world.payReward(st, 'quest.test_level', () => { st.lv += 1; st.exp -= 100; st.hpMax += 45; st.expNext += 50; });
  await world.persistState(st);
  assert.deepEqual([st.lv, st.exp, st.hpMax, st.expNext], was);
  assert.equal(at(liveMap).player.level, level);
});

test('quests, chests and events finished before claims existed cannot be claimed again', async () => {
  const seed = oldFloorSave();
  Object.assign(seed.floor015_world, {
    quests: { salt_convoy: { status: 'completed' }, quench_seal: { status: 'active' }, before_the_bell: { status: 'completed' }, tide_niche_keeper: { status: 'active', leftSupply: true } },
    openedChests: { chest_village: true }, tideEvents: { lowGatherClaimed: true, surgeRefugeClaimed: false }
  });
  const map = new Map([['main', JSON.stringify(seed)]]), bag = new Proxy({}, { get: () => 0 }), now = { col: 4321, exp: 300, bag };
  const snap = { lv: 29, hp: 900, hpMax: 1260, weaponId: 'rapier', owned: {}, flags: {}, world: {}, safePoint: null };
  assert.equal((await otherTab(map, (w) => world.writeWorld(w, snap, now, now))).ok, true);
  assert.deepEqual(at(map).reward_claims.f015, ['quest.salt_convoy', 'chest.chest_village', 'event.low_gather', 'gift.lotti_supply']);
  assert.equal(at(map).player.col, 4321);
});

test('every place that hands out a one-time reward goes through payReward', async () => {
  const { readFile } = await import('node:fs/promises');
  const read = (f) => readFile(new URL(f, import.meta.url), 'utf8');
  const [ui, engine, quests, fill] = await Promise.all(['./world-ui.js', './world-engine.js', './disc/quests.js', './world-fill.js'].map(read));
  for (const id of ['bell_listener', 'salt_convoy', 'quench_seal', 'tide_niche_keeper', 'bazaar_delivery']) assert.ok(ui.includes(`payReward(st, 'quest.${id}'`), id);
  assert.equal(engine.match(/payReward\(this\.state, `quest\.\$\{questId\}`/g).length, 4);
  assert.ok(engine.includes('payReward(this.state, `chest.${ch.id}`') && quests.includes('payReward(S, `quest.${x.id}`'));
  // The shared module only takes lowercase ids of up to 64 characters
  const ids = [...(engine + fill).matchAll(/id: '(chest_[^']+)'/g)].map((m) => `chest.${m[1]}`).concat(Object.keys(world.createDefaultState().quests).map((k) => `quest.${k}`));
  assert.ok(ids.length > 30);
  for (const id of ids) assert.match(id, /^[a-z0-9][a-z0-9_.-]{0,63}$/);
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

test('a page left open does not write its old progress into a save another tab started over or imported', async (t) => {
  for (const how of ['restart', 'import']) {
    const map = new Map([['main', JSON.stringify(veteran())]]), seen = [];
    const { progress } = await page(t);
    let reloads = 0;
    await progress.openProgress({ adapter: memoryAdapter(map), channel: null, reload: () => { reloads++; }, onNotice: (n, why) => seen.push(why) });
    assert.equal((await progress.patchProgress((w) => w.addCol(1))).ok, true);
    const other = openSave({ floor: 24, adapter: memoryAdapter(map), legacy: null, channel: null });
    await other.load();
    const file = new Blob([JSON.stringify({ ...veteran(), player: { ...veteran().player, col: 42 } })]);
    assert.equal((await (how === 'restart' ? other.replace(null, { confirmed: true }) : other.importFile(file, { confirmed: true }))).ok, true);
    const fresh = map.get('main');
    for (let i = 0; i < 2; i++) { // the autosave, then the one made on leaving the page
      const r = await progress.patchProgress((w) => { w.addCol(5000); w.clearBoss(); });
      assert.deepEqual([r.ok, r.reason], [false, 'replaced'], how);
    }
    assert.equal(map.get('main'), fresh, how);
    assert.deepEqual([reloads, seen], [1, ['replaced']], how);
  }
});

test('the tab that imports or starts over does not put its own old progress back while it reloads', async (t) => {
  const map = new Map([['main', JSON.stringify(veteran())]]);
  const { progress } = await page(t);
  await progress.openProgress({ adapter: memoryAdapter(map), channel: null, reload: () => assert.fail('its own swap is not a surprise') });
  // A file that is refused changes nothing, and saving goes on
  assert.equal((await progress.importProgress(new Blob(['not a save']))).ok, false);
  assert.equal((await progress.patchProgress((w) => w.addCol(1))).ok, true);
  assert.equal(at(map).player.col, 10000);
  const restart = progress.restartProgress(), during = progress.patchProgress((w) => w.addCol(7));
  assert.equal((await restart).ok, true);
  await during;
  const fresh = map.get('main');
  assert.equal((await progress.patchProgress((w) => w.addCol(5000))).reason, 'replaced');
  assert.equal(map.get('main'), fresh);
  assert.notEqual(at(map).player.level, 30);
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
