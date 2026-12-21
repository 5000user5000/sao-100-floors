// Lowers render resolution only while frames are slow (GPU fill-bound), then restores it.
export const tuning = { window: 1000, high: 18, low: 12, recover: 3000, step: .1, floor: .6 };

export function enabled(param) {
  return param !== '0';
}

const p90 = times => {
  const sorted = [...times].sort((a,b) => a-b);
  return sorted[Math.floor(sorted.length*.9)] ?? 0;
};

// state: {scale, samples:[[t,ms]], since, calm}; returns the same object with updated scale.
export function step(state, now, ms, cfg = tuning) {
  state.samples.push([now,ms]);
  while (state.samples.length && now-state.samples[0][0] > cfg.window) state.samples.shift();
  if (now-state.since < cfg.window) return state;
  const value = p90(state.samples.map(s => s[1]));
  if (value > cfg.high) {
    state.calm = null;
    if (state.scale > cfg.floor) {
      state.scale = Math.max(cfg.floor, +(state.scale-cfg.step).toFixed(2));
      state.since = now;
      state.samples.length = 0;
    }
  } else if (value < cfg.low) {
    state.calm ??= now;
    if (state.scale < 1 && now-state.calm >= cfg.recover) {
      state.scale = Math.min(1, +(state.scale+cfg.step).toFixed(2));
      state.since = now;
      state.calm = now;
      state.samples.length = 0;
    }
  } else state.calm = null;
  return state;
}

export function createDynres({ on, apply }) {
  const state = { scale: 1, samples: [], since: performance.now(), calm: null };
  return {
    get scale() { return state.scale; },
    on,
    sample(now, ms) {
      if (!on) return;
      const before = state.scale;
      step(state, now, ms);
      if (state.scale !== before) apply(state.scale);
    },
    reset(now) { state.samples.length = 0; state.since = now; state.calm = null; },
  };
}
