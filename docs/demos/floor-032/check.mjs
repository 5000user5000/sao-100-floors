// AI-assisted · offline gameplay, save and geometry regression.
import assert from 'node:assert/strict';
import {
  fresh,
  lightNames,
  restore,
  advance,
  canStand,
  canTraverse,
  relocate,
  stops,
  count,
  trade,
  outfit,
} from './state.js';
import { emptyTrial, preview } from './portable.js';
import { messages } from './i18n.js';
import { saveLabels } from './save-labels.js';

for (const labels of [messages, saveLabels]) {
  const fields = (line) => (line.match(/\{\w+\}/g) ?? []).sort();
  for (const [key, { name_zh, name_en }] of Object.entries(labels)) {
    assert.ok(name_zh.trim() && name_en.trim(), key);
    assert.deepEqual(fields(name_zh), fields(name_en), key);
  }
}
console.log('PASS · bilingual interface, storage and placeholders');

const s = fresh(),
  p = s.local032;
advance(p, 0, 189);
assert.ok(Math.abs(p.y - 156) < 0.001);
advance(p, 0, -189);
assert.ok(Math.abs(p.y + 33) < 0.001);
for (const sign of [-1, 1]) {
  assert.equal(canStand(sign * 3.35, -34.85), false);
  const test = { x: 0, y: -33 };
  advance(test, sign * 3.35, -1.85);
  assert.ok(Math.hypot(test.x - sign * 3.35, test.y + 34.85) > 0.35);
}
assert.equal(stops.length, 8);
for (const [id, , x, y] of stops) assert.ok(canTraverse(x * 0.53, id === 'gate' ? -33 : y), id);
assert.ok(canTraverse(4.12, 69)); // The raised bay sill is intentionally walkable.
for (const [x, y] of [
  [4.12, 31.48],
  [-4.12, 31.48],
  [-1.36, 29.65],
  [-2.38, -26.26],
]) {
  // A legacy coordinate may still be a valid pin inside a corrected obstacle.
  assert.ok(canStand(x, y) && !canTraverse(x, y));
  const pos = { x, y };
  assert.equal(relocate(pos), true);
  assert.ok(canTraverse(pos.x, pos.y) && Math.hypot(pos.x - x, pos.y - y) < 1);
  const once = { ...pos };
  assert.equal(relocate(pos), false);
  assert.deepEqual(pos, once);
}
for (const [x, y] of [
  [3.6, -24],
  [-2.86, -24.81],
  [4, 50],
  [2.8, 125],
  [0, 159],
])
  assert.equal(canStand(x, y), false);
for (let i = 0; i < 20; i++) {
  trade(s, 'flower');
  trade(s, 'flower');
  assert.equal(count(s, 'herb'), 1);
  trade(s, 'pear');
  assert.equal(count(s, 'herb'), 0);
  assert.equal(count(s, 'pear'), 1);
  trade(s, 'eat');
  assert.equal(count(s, 'pear'), 0);
}
assert.throws(() => restore('{"schema_version":"1.0","local032":{"x":0,"y":-33,"yaw":0}}'));
p.x = 800;
const saved = restore(JSON.stringify(s));
assert.equal(saved.local032.x, 0);
assert.equal(saved.local032.baked, 20);
console.log(
  'PASS · 189 m round trip, gate, shop & edge collision, 8 destinations, 20 trades, save recovery',
);

// Round-trip an M5 save and keep its original pin when correcting the live position.
const pin = { x: -1.36, y: 29.65, yaw: 0, pitch: 0.2, zoom: 3, first: false, note: '橋前' };
saved.local032.pins.push(pin);
Object.assign(saved.local032, { x: pin.x, y: pin.y });
outfit(saved, 'rapier');
outfit(saved, 'coat');
const legacy = preview(JSON.stringify(saved), 'legacy');
assert.equal(legacy.isolated, false);
assert.ok(relocate(legacy.state.local032));
const reloaded = preview(legacy.exportJSON(), 'database').state;
assert.deepEqual(reloaded.local032, legacy.state.local032);
assert.deepEqual(reloaded.local032.pins, [pin]);
assert.deepEqual(reloaded.inventory.equipped, { main_hand: 'rapier', boots: 'boots' });
assert.deepEqual(reloaded.world_flags, saved.world_flags);

// A portable character must remain intact, including other floors and unknown fields.
const carrier = fresh();
delete carrier.local032;
carrier.player.handle = 'Explorer';
carrier.player.col = 123;
carrier.player.skill_slots = [{ skill_id: 'craft', proficiency: 900 }];
carrier.progression = { current_floor: 2, unlocked_floors: [1, 2], cleared_bosses: [1] };
carrier.world_flags = { flag_f001_done: true };
carrier.extra = { untouched: [42] };
const game = preview(JSON.stringify(carrier), 'portable');
assert.ok(game.isolated);
trade(game.state, 'flower');
trade(game.state, 'pear');
const again = preview(game.exportJSON(), 'portable');
assert.ok(again.isolated);
assert.equal(count(again.state, 'pear'), 1);
const { vale032_market, ...original } = JSON.parse(again.exportJSON());
assert.equal(vale032_market.mode, 'isolated');
assert.deepEqual(original, carrier);

// A filename alone does not prove an unmarked file is an old demo character.
for (const mutate of [
  (v) => (v.world_flags.flag_f015_test = true),
  (v) => delete v.player.skill_slots,
]) {
  const shared = fresh();
  mutate(shared);
  const loaded = preview(JSON.stringify(shared), 'file');
  assert.ok(loaded.isolated);
  loaded.state.player.handle = 'Changed';
  const { vale032_market: meta, ...unchanged } = JSON.parse(loaded.exportJSON());
  assert.equal(meta.mode, 'isolated');
  assert.deepEqual(unchanged, shared);
}

for (const mutate of [
  (v) => (v.player.col = -1),
  (v) => (v.player.hp = v.player.hp_max + 1),
  (v) => (v.local032.baked = Number.MAX_SAFE_INTEGER + 1),
  (v) => (v.inventory.items[0].qty = 0.5),
  (v) => v.inventory.items.push(v.inventory.items[0]),
  (v) => (v.inventory.equipped.main_hand = 'missing'),
  (v) => delete v.inventory.equipped.boots,
]) {
  const invalid = fresh();
  mutate(invalid);
  assert.throws(() => preview(JSON.stringify(invalid), 'legacy'));
}
console.log('PASS · legacy pins, equipment, portable isolation and invalid values');

// Validate the shipped data, independently of the rendering path.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const mesh = gunzipSync(readFileSync(new URL('./market.v32', import.meta.url)));
assert.equal(mesh.readUInt32LE(0), 0x32334656);
const blocks = mesh.readUInt32LE(4),
  sections = new Set();
let offset = 8,
  triangles = 0;
for (let part = 0; part < blocks; part++) {
  const id = mesh.readUInt32LE(offset),
    vertices = mesh.readUInt32LE(offset + 4),
    indices = mesh.readUInt32LE(offset + 8);
  assert.ok(!sections.has(id) && vertices > 0 && indices > 0);
  sections.add(id);
  assert.equal(indices % 3, 0);
  offset += 16 + Math.ceil((vertices * 19) / 4) * 4;
  let index = 0;
  for (let i = 0; i < indices; i++) {
    index += mesh.readInt32LE(offset);
    offset += 4;
    assert.ok(index >= 0 && index < vertices);
  }
  triangles += indices / 3;
}
assert.equal(offset, mesh.length);
assert.ok(sections.has(4) && sections.has(40));
assert.ok(triangles < 1200000);
console.log('PASS · market geometry', blocks, 'sections', triangles, 'triangles');

const lighting = fresh();
const modes = ['sync', 'dawn', 'day', 'dusk', 'night'];
assert.deepEqual(Object.keys(lightNames), modes);
assert.equal(emptyTrial().state.local032.prefs.daylight, 'sync');
for (const daylight of modes) {
  assert.equal(messages[daylight].name_zh, lightNames[daylight]);
  lighting.local032.prefs = { daylight };
  const raw = JSON.stringify(lighting);
  assert.equal(restore(raw).local032.prefs.daylight, daylight);
  const saved = preview(raw, 'legacy').exportJSON();
  for (const source of ['database', 'portable'])
    assert.equal(preview(saved, source).state.local032.prefs.daylight, daylight);
}
for (const daylight of ['invalid', '__proto__', 'constructor', null, ['day'], undefined]) {
  lighting.local032.prefs = { daylight };
  assert.equal(restore(JSON.stringify(lighting)).local032.prefs.daylight, 'sync');
}
lighting.local032.prefs = { language: 'en', ambient: 30, music: 42, muted: false };
const preferences = preview(JSON.stringify(lighting), 'legacy').state.local032.prefs;
assert.equal(preferences.language, 'en');
assert.equal(preferences.ambient, 30);
assert.equal(preferences.muted, true);
console.log('PASS · lighting, language, mute on reload, old saves and invalid input');

assert.equal(preferences.music, 42);
for (const [music, expected] of [[0, 0], [110, 100], [undefined, 35], ['80', 35], [-1, 35]]) {
  lighting.local032.prefs = { music, muted: false };
  const prefs = restore(JSON.stringify(lighting)).local032.prefs;
  assert.equal(prefs.music, expected);
  assert.equal(prefs.muted, true);
}
console.log('PASS · isolated music preferences and safe startup');
