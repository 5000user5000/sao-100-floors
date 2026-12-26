// Floor 068 · MIT · AI-assisted · human_reviewed: false
import { createDynres } from '../../shared/dynres/dynres.js';

export function createFrameClock(options) {
  const resolution = createDynres(options);
  const { pause } = resolution.config;
  let previous, stalled = false;
  return {
    get scale() { return resolution.scale; },
    reset() { previous = undefined; stalled = false; },
    step(now) {
      const ms = previous === undefined ? 0 : now - previous;
      if (previous === undefined) resolution.reset(now);
      previous = now;
      // Ignore one long pause. Consecutive slow frames on a visible tab are sustained load.
      resolution.sample(now, stalled ? Math.min(ms, pause) : ms);
      stalled = ms > pause;
      return Math.min(ms / 1000, 0.05);
    },
  };
}
