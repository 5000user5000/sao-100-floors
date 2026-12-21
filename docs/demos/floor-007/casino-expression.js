// floor-007 casino expression layer — mechanisms adapted from floor-001 (canvas live
// board, zone mixer, quest FSM, discovery, defensive save, procedural sfx params).
// Pure logic; rendering/audio wiring stays in host. Odds/prices untouched.

// Live odds board model (canvas texture redrawn only when data changes, throttled).
export function createOddsBoard({ throttleMs = 1000 } = {}) {
  let rows = [], lastDraw = -Infinity, dirty = true;
  return {
    setRows(next) {
      const key = JSON.stringify(next);
      if (key !== JSON.stringify(rows)) { rows = next; dirty = true; }
    },
    shouldRedraw(now) {
      if (!dirty || now - lastDraw < throttleMs) return false;
      dirty = false; lastDraw = now; return true;
    },
    get rows() { return rows; },
  };
}

// Zone mixer: one stepper, weights crossfade with tau=0.6s instead of track cuts.
export function createZoneMixer(zones, tauSec = 0.6) {
  const w = Object.fromEntries(zones.map(z => [z, 0]));
  let target = zones[0]; w[target] = 1;
  return {
    setZone(z) { if (z in w) target = z; },
    update(dtSec) {
      const k = 1 - Math.exp(-dtSec / tauSec);
      for (const z of zones) w[z] += ((z === target ? 1 : 0) - w[z]) * k;
      return { ...w };
    },
  };
}

// Quest 4-state machine driving journal + NPC line + toast from one source.
export function createQuest(id) {
  let state = 'new';
  const next = { new: 'active', active: 'ready', ready: 'done', done: 'done' };
  return {
    id, get state() { return state; },
    advance(to) { // out-of-order play auto-corrects forward only
      const order = ['new', 'active', 'ready', 'done'];
      if (order.indexOf(to) > order.indexOf(state)) state = to;
      return state;
    },
    step() { state = next[state]; return state; },
  };
}

// Discovery unlocks odds-info tiers (visited landmarks -> info level).
export function infoTier(visitedCount) {
  if (visitedCount >= 6) return 3;
  if (visitedCount >= 3) return 2;
  if (visitedCount >= 1) return 1;
  return 0;
}

// Defensive save: whitelist + type + clamp + enum, write failure surfaced.
export function sanitizeSave(raw, schema) {
  const out = {};
  for (const [key, rule] of Object.entries(schema)) {
    let v = raw?.[key];
    if (rule.type === 'number') v = Number.isFinite(v) ? Math.min(rule.max, Math.max(rule.min, v)) : rule.default;
    else if (rule.enum) v = rule.enum.includes(v) ? v : rule.default;
    else if (rule.type === 'boolean') v = typeof v === 'boolean' ? v : rule.default;
    else v = typeof v === 'string' ? v.slice(0, rule.maxLen ?? 64) : rule.default;
    out[key] = v;
  }
  return out;
}

// Procedural chip/reveal sfx parameters (zero audio files; host feeds WebAudio).
export function chipSfx(kind) {
  const table = {
    chip:   { type: 'triangle', freq: 2400, decayMs: 60,  gain: 0.18 },
    reveal: { type: 'sine',     freq: 880,  decayMs: 320, gain: 0.22 },
    win:    { type: 'sine',     freq: 1320, decayMs: 480, gain: 0.25 },
    lose:   { type: 'sawtooth', freq: 196,  decayMs: 380, gain: 0.12 },
  };
  return table[kind] ?? table.chip;
}
