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
  if (saved.replay === true) s.replay = true;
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
// The tower's transactional document is authoritative for shared flags. This
// local cache only holds this run. Don't replace a damaged or newer tab's copy.
export function openRun(store) {
  let latest, valid = false, state;
  try {
    store ??= globalThis.localStorage;
    latest = store.getItem(KEY);
    const data = JSON.parse(latest);
    valid = latest === null || (data !== null && typeof data === 'object' && !Array.isArray(data));
    state = mend(data);
  } catch { state = initial(); }
  function write(data) {
    const raw = JSON.stringify(data);
    store.setItem(KEY, raw);
    latest = raw;
  }
  return {
    state,
    save(data) {
      try {
        if (!valid || latest !== store.getItem(KEY)) return false;
        write(data);
        return true;
      } catch { return false; }
    },
    // Only a user-confirmed restart may replace an unreadable local copy.
    restart() { write({ replay: true }); },
    acknowledge() {
      try {
        const data = JSON.parse(latest);
        if (data?.pendingClear === true && data.f068_mourner_defeated) {
          delete data.pendingClear;
          this.save(data);
        }
      } catch { /* A stale receipt is safe to replay. */ }
    },
  };
}
export function readProgress(store) { return openRun(store).state; }

// A rung bell powers a lift. Only its guardian's defeat exposes the landing.
export const liftRevealed = (lift, state) => !lift.reveal || !!state[lift.reveal];
export const both = s => s.f068_bell_birth && s.f068_bell_rest;
// Two halves of one record: a height cut into a door frame, and a line in the registry.
export const knowsIve = s => s.f068_heights && s.f068_registry;
// Why the moon is never put out: a drawing under a pillow, and a journal nobody was meant to read.
export const knowsWhy = s => s.f068_told && s.f068_diary;
// Who will answer when her number is called.
export const answers = s => ({ own: !!knowsIve(s), his: !!(s.f068_promise && s.f068_handbell) });
export const lit = s => Object.entries(fires).filter(([, f]) => !f.flag || s[f.flag]).map(([id]) => id);
export const fresh = ({ replay, ...s }) => JSON.stringify({ ...s, seconds: 0 }) === JSON.stringify(initial());

// Keep local door IDs intact. The shared writer accepts only lower-case snake_case.
const flagName = key => 'flag_' + key.replace(/[A-Z]/g, c => '_' + c.toLowerCase());
const keys = Object.keys(initial()).filter(k => k.startsWith('f068_'));

// Recover the floor before building its doors, bridge, quest log and encounter.
// A deliberate restart has a local run of its own. Never reissue a clear here.
export function restoreProgress(local, doc) {
  if (!doc || local.replay) return local;
  const state = { ...local }, flags = doc.world_flags;
  for (const key of keys) {
    const value = flags[flagName(key)];
    if (value === true || (key === 'f068_car_down' && value === false)) state[key] = value;
  }
  if (doc.progression.cleared_bosses.includes(68)) state.f068_mourner_defeated = true;
  if (flags.flag_f068_mourner_defeated === true) {
    for (const key of ['f068_morning', 'f068_relieved']) {
      const value = flags[flagName(key)];
      if (typeof value === 'boolean') state[key] = value;
    }
  }
  if (state.f068_mourner_defeated || state.f068_waiting) {
    // Older snapshots did not mirror reached. Both encounters require both bells.
    state.f068_bell_birth = state.f068_bell_rest = state.reached = true;
  }
  if (flags.flag_f068_reached === true) state.reached = true;
  return mend(state);
}

export function writeProgress(w, state, { carMoved = false } = {}) {
  w.enterFloor();
  const cleared = w.flag('flag_f068_mourner_defeated') === true;
  for (const key of keys) {
    const name = flagName(key), current = w.flag(name);
    let value = state[key];
    if (typeof value !== 'boolean') continue;
    // Check the latest document inside the transaction, including other tabs.
    // Resting never moves the cable car or changes a recorded ending.
    if (key === 'f068_car_down') {
      if (current !== undefined && !carMoved) continue;
    } else if (key === 'f068_waiting' && (cleared || state.f068_mourner_defeated)) {
      value = false;
    } else if (current === true || (cleared && (key === 'f068_morning' || key === 'f068_relieved'))) continue;
    if (current === undefined || (typeof current === 'boolean' && current !== value)) w.setFlag(name, value);
  }
  if (state.reached && w.flag('flag_f068_reached') !== true) w.setFlag('flag_f068_reached', true);
  // Only a completed encounter queues this transaction. Reopening a cleared save
  // or the results door does not itself confer a bonus.
  if (state.pendingClear && state.f068_mourner_defeated) {
    const id = 'item-f068-blank-nameplate';
    w.clearBoss();
    if (w.addLastAttackBonus(id)) w.addItem(id, 1, { category: 'material', name_zh: '空白銘牌', name_en: 'Blank Nameplate' });
  }
}
