// 共用動態解析度：docs/shared/dynres/dynres.js（預設啟用，?dynres=0 關閉）
import { createDynres, enabled } from '../../../../shared/dynres/dynres.js';

export function startDynres(renderer, { basePixelRatio = 1, onScale } = {}) {
  const params = new URLSearchParams(location.search);
  const on = enabled(params.get('dynres'));
  const state = { on, scale: 1, changes: 0, basePixelRatio, source: 'shared-dynres' };
  window.__DYNRES = state;

  const dynres = createDynres({
    on,
    apply: (scale) => {
      state.scale = scale;
      state.changes++;
      renderer.setPixelRatio(Math.max(0.5, state.basePixelRatio * scale));
      renderer.setSize(innerWidth, innerHeight, false);
      onScale?.(scale);
    },
  });

  state.dynres = dynres;
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) dynres.reset(performance.now());
  });
  document.documentElement.dataset.dynres010 = on ? 'on' : 'off';

  return {
    state,
    sample(now, frameMs) { if (frameMs <= 250) dynres.sample(now, frameMs); },
    setBasePixelRatio(pr) {
      state.basePixelRatio = pr;
      renderer.setPixelRatio(Math.max(0.5, pr * state.scale));
      renderer.setSize(innerWidth, innerHeight, false);
    },
  };
}
