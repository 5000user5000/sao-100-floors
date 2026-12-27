// 忙不過來時怎麼讓步（MIT）
// 判斷直接用計畫共用的 dynres.js（索引 S25，第 74 層也用，原檔不改）：看最慢那一成的格子，不看平均。
// 順序學自第 61 層 map.js（MIT）：先降一點解析度，再關環境遮蔽，再關倒影，最後縮小影子；順了再倒著開回來。
// 補一條：連降三次都沒有比較快，代表卡的不是顯示卡，解析度就還回去，不讓畫面白白變糊。
import { createDynres } from '../../../../shared/dynres/dynres.js';
export function createPace({ on = true, floor = .6, levels = 3, high = 19.5, retry = 20000, apply = () => { } } = {}) {
  let D, scale = 1, level = 0, bad = 0, base = 0, drops = 0, lock = 0, wait = retry, last = 0, win = [], t0 = 0;
  const step = s => { const down = s < scale; scale = s; if (down) { base ||= last; if (++drops >= 3 && last > base * .92) { drops = base = 0; lock = t0 + wait; wait *= 2; scale = 1; D = make(); } } else { drops = base = 0; if (level && s >= 1) level--; } apply(scale, level); };
  const make = () => createDynres({ on, floor, high, pause: 250, now: t0, apply: step }); D = make();
  return {
    get scale() { return scale; }, get level() { return level; }, get ms() { return last; },
    // 每一格呼叫：now 是現在、ms 是這一格花多久（毫秒）
    sample(now, ms) {
      if (!on || !(ms > 0)) return; if (ms > 250) { win.length = 0; t0 = now; } else { win.push(ms); if (now - t0 >= 1000 && win.length > 5) { win.sort((a, b) => a - b); last = win[Math.floor(win.length * .9)]; bad = last > high ? bad + 1 : 0; win = []; t0 = now; } }
      if (now < lock) return; if (lock) { lock = 0; D.reset(now); }
      D.sample(now, ms); if (scale <= floor + .001 && bad >= 3 && level < levels) { level++; bad = 0; apply(scale, level); }
    },
    // 載入、暫停、切分頁之後呼叫，停頓不算卡
    reset(now) { D.reset(now); win.length = 0; t0 = now; bad = 0; },
  };
}
