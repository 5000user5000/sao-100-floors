// 忙不過來時怎麼讓步（MIT）
// 判斷直接用計畫共用的 dynres.js（索引 S25，第 74 層也用，原檔不改）：看最慢那一成的格子，不看平均。
// 順序學自第 61 層 map.js（MIT）：先降一點解析度，再關環境遮蔽，再關倒影，最後縮小影子；順了再倒著開回來。
// 補一條：降到底還是沒有比較快，代表卡的不是顯示卡，解析度就還回去，不讓畫面白白變糊。
// 一定要降到底、再等兩秒的新數字才下判斷：畫面跟螢幕同步時，每格只會是 16.7 或 33.3 毫秒，
// 降到一半常常還停在 33.3，太早判斷會誤以為降解析度沒有用（v0.17 以前就是這樣，永遠停在 ×1.00）。
import { createDynres } from '../../../../shared/dynres/dynres.js';
export function createPace({ on = true, floor = .6, levels = 3, high = 19.5, retry = 20000, apply = () => { } } = {}) {
  let D, scale = 1, level = 0, bad = 0, base = 0, judge = 0, lock = 0, wait = retry, last = 0, win = [], t0 = 0;
  const step = s => { const down = s < scale; scale = s; if (down) { base ||= last; if (s <= floor + .001) judge = 2; } else { base = judge = 0; if (level && s >= 1) level--; } apply(scale, level); };
  const make = () => createDynres({ on, floor, high, pause: 250, now: t0, apply: step }); D = make();
  const giveUp = now => { base = judge = bad = 0; lock = now + wait; wait *= 2; scale = 1; D = make(); apply(scale, level); };
  return {
    get scale() { return scale; }, get level() { return level; }, get ms() { return last; },
    // 每一格呼叫：now 是現在、ms 是這一格花多久（毫秒）
    sample(now, ms) {
      if (!on || !(ms > 0)) return; let fresh = false; if (ms > 250) { win.length = 0; t0 = now; } else { win.push(ms); if (now - t0 >= 1000 && win.length > 5) { win.sort((a, b) => a - b); last = win[Math.floor(win.length * .9)]; bad = last > high ? bad + 1 : 0; win = []; t0 = now; fresh = true; } }
      if (now < lock) return; if (lock) { lock = 0; D.reset(now); }
      if (fresh && judge && !--judge && last > high && last > base * .92) return giveUp(now);
      D.sample(now, ms); if (scale <= floor + .001 && !judge && bad >= 3 && level < levels) { level++; bad = 0; apply(scale, level); }
    },
    // 載入、暫停、切分頁之後呼叫，停頓不算卡
    reset(now) { D.reset(now); win.length = 0; t0 = now; bad = 0; },
  };
}
