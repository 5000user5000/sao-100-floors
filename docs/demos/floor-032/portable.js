// AI-assisted · translate the trial only. Never apply trial rewards to the carrier.
import { parseSave, validateSave, fileLimit } from './save-schema.js';
import { defaultPrefs, fresh, stops, trialState } from './state.js';

const prefix = 'flag_f032_market_';
const tag = 'vale032_market';

function flags(input, importing) {
  const result = { ...input };
  for (const [id] of stops) {
    const from = importing ? prefix + id : id;
    const to = importing ? id : prefix + id;
    if (Object.hasOwn(input, to)) throw Error('collision');
    if (Object.hasOwn(input, from)) {
      result[to] = input[from];
      delete result[from];
    }
  }
  return result;
}

// Keep room for every remaining pin (64 UTF-16 units, even if fully escaped),
// equipment, visits, preferences, camera and counters. Reject before importing
// an oversized carrier rather than stranding the player without an export.
function checkRoom(raw, state, wrapperBytes) {
  const margin = 4096 + (1000 - state.local032.pins.length) * 640;
  const bytes = new Blob([raw]).size + wrapperBytes;
  if (bytes + margin <= fileLimit) return;
  const trial = JSON.parse(raw);
  const { player, inventory, world_flags, local032: p } = trial;
  delete player.handle;
  delete player.hp;
  delete inventory.equipped.main_hand;
  inventory.items = inventory.items.filter((item) => {
    if (!['herb', 'pear'].includes(item.item_id)) return true;
    delete item.qty;
    delete item.item_id;
    return Object.keys(item).length > 0;
  });
  for (const [id] of stops) delete world_flags[prefix + id];
  for (const k of Object.keys(defaultPrefs)) delete p.prefs[k];
  for (const k of ['x', 'y', 'yaw', 'zoom', 'pitch', 'first', 'baked', 'eaten']) delete p[k];
  if (
    bytes > fileLimit ||
    new Blob([JSON.stringify(trial)]).size + wrapperBytes + margin > fileLimit
  )
    throw Error('size');
}

// The original character and other floors are immutable. Encode their object
// members once. Both objects have required members, so each can take a comma.
function wrapper(carrier) {
  const root = JSON.stringify({ ...carrier, [tag]: undefined }).slice(0, -1);
  const meta = JSON.stringify({
    ...carrier[tag],
    version: 1,
    mode: 'isolated',
    trial: undefined,
  }).slice(0, -1);
  const head = root + ',"' + tag + '":' + meta + ',"trial":';
  return { head, tail: '}}', size: new Blob([head]).size + 2 };
}

function bundle(state, carrier = null) {
  const isolated = carrier !== null;
  const outer = isolated ? wrapper(carrier) : { head: '', tail: '', size: 0 };
  let lastTrial, lastFile;
  function exportJSON() {
    // The restore helper repairs old positions and fills defaults. Validate a
    // shallow copy to avoid replacing the live preferences object on each save.
    validateSave(state);
    const p = state.local032;
    const probe = trialState({ ...state, local032: { ...p } }).local032;
    if (p.x !== probe.x || p.y !== probe.y || p.yaw !== probe.yaw) throw Error('view');
    const trial = { ...state, world_flags: flags(state.world_flags, false) };
    if (!isolated) trial[tag] = { ...state[tag], version: 1, mode: 'trial' };
    const raw = JSON.stringify(trial);
    if (raw === lastTrial) return lastFile;
    checkRoom(raw, state, outer.size);
    lastTrial = raw;
    lastFile = outer.head + raw + outer.tail;
    return lastFile;
  }
  return { state, isolated, exportJSON, carrierHandle: carrier?.player.handle };
}

export function emptyTrial() {
  return bundle(trialState(fresh()));
}

export function preview(raw, source = 'file') {
  const doc = parseSave(raw);
  const meta = doc[tag];
  if (meta === undefined) {
    if (source === 'database') throw Error('extension');
    // An unmarked portable file never grants the trial ownership of a
    // character. M5 trial files also never had populated proficiency slots.
    if (source === 'portable' || doc.player.skill_slots?.length)
      return bundle(trialState(fresh()), doc);
    // Only the M5 single-floor layout can be treated as a legacy trial.
    const progress = doc.progression;
    if (
      source === 'legacy' ||
      (Object.hasOwn(doc, 'local032') &&
        progress.current_floor === 32 &&
        progress.unlocked_floors.length === 1 &&
        progress.unlocked_floors[0] === 32 &&
        !progress.cleared_bosses.length)
    ) {
      for (const [id] of stops)
        if (Object.hasOwn(doc.world_flags, prefix + id)) throw Error('collision');
      // M5 file exports had an empty skill list and only local visit flags.
      // The dedicated legacy storage key can also carry extension fields.
      if (
        source === 'file' &&
        (!Array.isArray(doc.player.skill_slots) ||
          Object.keys(doc.world_flags).some((key) => !stops.some(([id]) => id === key)))
      )
        return bundle(trialState(fresh()), doc);
      return bundle(trialState(doc));
    }
    return bundle(trialState(fresh()), doc);
  }
  if (source === 'legacy' || meta?.version !== 1 || !['trial', 'isolated'].includes(meta.mode))
    throw Error('extension');
  const isolated = meta.mode === 'isolated';
  const trial = isolated ? meta.trial : doc;
  if (isolated) validateSave(trial);
  trial.world_flags = flags(trial.world_flags, true);
  return bundle(trialState(trial), isolated ? doc : null);
}
