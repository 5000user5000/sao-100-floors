// Dynamic resolution: lowers render scale only while frames stay slow, then restores it.
// Pure ES module: no DOM, no three.js. The floor applies the scale (e.g. renderer.setPixelRatio).

// window: sample window (ms); high/low: p90 frame-time thresholds (ms);
// recover: calm time before stepping back up (ms); step: scale change; floor/max: scale bounds.
export const DEFAULTS = Object.freeze({ window: 1000, high: 18, low: 12, recover: 3000, step: .1, floor: .6, max: 1 });

// URL switch helper: `?dynres=0` turns it off, anything else (or absent) keeps it on.
export function enabled(param) {
  return param !== '0';
}

const p90 = times => {
  const sorted = [...times].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length * .9)] ?? 0;
};

export function createState(now = 0, cfg = DEFAULTS) {
  return { scale: cfg.max, samples: [], since: now, calm: null };
}

// state: {scale, samples:[[t,ms]], since, calm}; returns the same object with updated scale.
export function step(state, now, ms, cfg = DEFAULTS) {
  state.samples.push([now, ms]);
  while (state.samples.length && now - state.samples[0][0] > cfg.window) state.samples.shift();
  if (now - state.since < cfg.window) return state;
  const value = p90(state.samples.map(s => s[1]));
  if (value > cfg.high) {
    state.calm = null;
    if (state.scale > cfg.floor) {
      state.scale = Math.max(cfg.floor, +(state.scale - cfg.step).toFixed(2));
      state.since = now;
      state.samples.length = 0;
    }
  } else if (value < cfg.low) {
    state.calm ??= now;
    if (state.scale < cfg.max && now - state.calm >= cfg.recover) {
      state.scale = Math.min(cfg.max, +(state.scale + cfg.step).toFixed(2));
      state.since = now;
      state.calm = now;
      state.samples.length = 0;
    }
  } else state.calm = null;
  return state;
}

// apply(scale) is called only when the scale changes. Pass `now` to start from a known clock.
export function createDynres({ on = true, apply = () => {}, now, ...options } = {}) {
  const cfg = { ...DEFAULTS, ...options };
  const start = now ?? globalThis.performance?.now?.() ?? 0;
  const state = createState(start, cfg);
  return {
    get scale() { return state.scale; },
    on,
    config: cfg,
    sample(t, ms) {
      if (!on) return;
      const before = state.scale;
      step(state, t, ms, cfg);
      if (state.scale !== before) apply(state.scale);
    },
    // Call after pause, tab switch or loading so the stall is not counted as slow frames.
    reset(t) { state.samples.length = 0; state.since = t; state.calm = null; },
  };
}
