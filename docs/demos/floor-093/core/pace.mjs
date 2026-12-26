// 自動調整解析度：真的慢才降，忽快忽慢不降；降了沒有用就還原。
// 判斷用全塔共用的模組（接入索引 S25：docs/shared/dynres/）。它看的是單格耗時，手機的格子常一長一短，平均順暢也會被一路降到最低，
// 所以先取連續 90 格（約 1.5 秒）的平均，再交給它
import { createDynres } from '../../../shared/dynres/dynres.js';

// 平均超過 21 ms（低於約 48 FPS）才降一級；低於 19 ms 撐過 12 秒才調回。60 Hz 一格至少 16.7 ms，零星掉格時平均約 18 ms，low 要比它大
export const PACE = { frames: 90, window: 1000, high: 21, low: 19, recover: 12000 };
// 降到底還是一樣慢，就不是解析度的問題。iPhone 的低耗電模式把網頁鎖在每秒 30 格，降了只會變糊（2026-12-25）
const HELP = 0.92, // 一格要短到原本的幾成以下，才算降了有用
  AGAIN = 300000; // 還原之後隔多久再試（毫秒）：一場團長戰大約五分鐘

export function createPace({ on = true, apply, now }) {
  const { frames, ...cfg } = PACE;
  let last = [],
    scale = 1,
    slow = 0, // 還沒降之前，一格平均幾毫秒
    rest = -Infinity; // 這個時間以前不再試
  const mean = () => last.reduce((a, b) => a + b, 0) / last.length,
    move = k => {
      if (scale === 1) slow = mean();
      scale = k;
      last = []; // 換倍率後重新算，不拿舊的格子
      apply(k);
    },
    make = t => createDynres({ on, now: t, ...cfg, apply: move });
  let d = make(now);
  return {
    get scale() {
      return scale;
    },
    sample(t, ms) {
      if (!on || t < rest) return;
      last.push(ms);
      if (last.length > frames) last.shift();
      if (last.length < frames) return;
      const each = mean();
      if (scale > d.config.floor || each <= cfg.high || each < slow * HELP) return d.sample(t, each);
      rest = t + AGAIN;
      d = make(rest);
      move(1);
    },
    // 暫停、選單、切分頁之後從頭算
    reset(t) {
      last = [];
      d.reset(t);
    },
  };
}
