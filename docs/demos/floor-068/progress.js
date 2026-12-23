// What the floor remembers of you · MIT · AI-assisted · @5000user5000
import { city } from './level/index.js';
import { fires } from './areas.js';

// Developer routes can save and reload without changing a player's normal run.
export const KEY = new URLSearchParams(globalThis.location?.search).get('dev') === '1'
  ? 'dolvarren-068-v06-dev' : 'dolvarren-068-v06';
const flags = [
  'bell_birth', 'bell_rest', 'lift_ready', 'handbell', 'lamp', 'car_down', 'cable',
  'paper', 'rubbing', 'lorn', 'shoes', 'swing',
  'heights', 'registry', 'diary', 'pin', 'pin_back', 'edge', 'food', 'told', 'promise',
  'met_mira', 'met_oren', 'met_dagan', 'met_holen', 'met_pedlar', 'met_lighter',
  'golem', 'captain', 'digger', 'warden', 'yard_cleared', 'waiting',
  'mourner_defeated', 'relieved', 'morning',
].map(name => 'f068_' + name);

export function initial() {
  const s = { reached: false, plates: 0, returned: 0, vigour: 0, breath: 0, arm: 0, fire: 'hearth', lost: null, taken: [], bag: {}, forge: null, stock: null, seconds: 0, falls: 0 };
  for (const f of flags) s[f] = false;
  for (const d of city.doors) if (d.style !== 'fog') s['f068_door_' + d.id] = false;
  for (const f of Object.values(fires)) if (f.flag) s[f.flag] = false;
  return s;
}
const count = (v, most) => Number.isFinite(v) ? Math.min(most, Math.max(0, Math.floor(v))) : 0;
const spot = v => v && Array.isArray(v.at) && v.at.length === 3 && v.at.every(Number.isFinite) && Number.isFinite(v.n) && v.n > 0 ? { at: v.at.slice(), n: count(v.n, 1e6) } : null;

// A damaged record loses only what is damaged.
export function mend(saved) {
  const s = initial(); if (!saved || typeof saved !== 'object') return s;
  for (const k of Object.keys(s)) if (typeof s[k] === 'boolean' && typeof saved[k] === 'boolean') s[k] = saved[k];
  s.plates = count(saved.plates, 1e6); s.returned = count(saved.returned, 30); s.vigour = count(saved.vigour, 10); s.breath = count(saved.breath, 10); s.arm = count(saved.arm, 10); s.seconds = count(saved.seconds, 1e8); s.falls = count(saved.falls, 1e6);
  s.lost = spot(saved.lost);
  if (Array.isArray(saved.taken)) s.taken = [...new Set(saved.taken.filter(id => typeof id === 'string' && id.length < 40))].slice(0, 200);
  if (saved.bag && typeof saved.bag === 'object') for (const [id, n] of Object.entries(saved.bag)) if (/^[a-z-]{2,24}$/.test(id) && count(n, 99)) s.bag[id] = count(n, 99);
  if (saved.forge && typeof saved.forge === 'object') s.forge = saved.forge;
  if (saved.stock && typeof saved.stock === 'object') s.stock = saved.stock;
  if (fires[saved.fire] && (!fires[saved.fire].flag || s[fires[saved.fire].flag])) s.fire = saved.fire;
  // Nothing can be true before what it rests on.
  if (!s.f068_pin) s.f068_pin_back = false;
  if (!s.f068_rubbing) s.f068_lorn = false;
  if (!both(s)) s.reached = false;
  if (!s.reached) s.f068_mourner_defeated = s.f068_waiting = false;
  if (s.f068_mourner_defeated) s.f068_waiting = false;
  if (!s.f068_mourner_defeated) s.f068_door_ascent = s.f068_relieved = s.f068_morning = false;
  if (s.f068_morning) s.f068_relieved = true;
  if (s.f068_mourner_defeated && saved.pendingClear === true) s.pendingClear = true;
  return s;
}
export function readProgress(store = globalThis.localStorage) { try { return mend(JSON.parse(store.getItem(KEY))); } catch { return initial(); } }

export const both = s => s.f068_bell_birth && s.f068_bell_rest;
// Two halves of one record: a height cut into a door frame, and a line in the registry.
export const knowsIve = s => s.f068_heights && s.f068_registry;
// Why the moon is never put out: a drawing under a pillow, and a journal nobody was meant to read.
export const knowsWhy = s => s.f068_told && s.f068_diary;
// Who will answer when her number is called.
export const answers = s => ({ own: !!knowsIve(s), his: !!(s.f068_promise && s.f068_handbell) });
export const lit = s => Object.entries(fires).filter(([, f]) => !f.flag || s[f.flag]).map(([id]) => id);
export const fresh = s => JSON.stringify({ ...s, seconds: 0 }) === JSON.stringify(initial());

// Keep local door IDs intact. The shared writer accepts only lower-case snake_case.
export function writeProgress(w, state) {
  w.enterFloor();
  for (const [key, value] of Object.entries(state)) {
    if (!key.startsWith('f068_') || typeof value !== 'boolean') continue;
    w.setFlag('flag_' + key.replace(/[A-Z]/g, c => '_' + c.toLowerCase()), value);
  }
  // Only a completed encounter queues this transaction. Reopening a cleared save
  // or the results door does not itself confer a bonus.
  if (state.pendingClear && state.f068_mourner_defeated) {
    const id = 'item-f068-blank-nameplate';
    w.clearBoss();
    if (w.addLastAttackBonus(id)) w.addItem(id, 1, { category: 'material', name_zh: '空白銘牌', name_en: 'Blank Nameplate' });
  }
}
