// 掉格的原因：網址加 ?why=1 才開，平常不建立、一點負擔都沒有。從別的機器打開試玩連結時一律開（game.mjs）。
//   sent(段落, 晚了幾毫秒, 這一格的程式跑了幾毫秒)：一格的指令送出去之後叫。放一個記號，隔幾毫秒問一次顯示卡畫完了沒，一直問到畫完
//   slow(第幾秒)：這一格來晚了。看最近三格的紀錄（掉格常常晚一兩格才出現），分成四種：
//     顯示卡來不及：過了 13 毫秒去問，還沒畫完。每秒 60 次，一次只有 16.7 毫秒
//     瀏覽器在忙：該響的計時器、該開始畫的那一格晚了 6 毫秒以上，有別的事佔住（清記憶體、排版、網頁元素）
//     加起來太久：程式和顯示卡各自都來得及，接起來超過一格
//     都不是：都準時，格子還是來晚了。多半是手機合成畫面，或系統搶走時間
//   frame(離上一格幾毫秒)：打鬥中的每一格都叫。晚半拍、真的掉一格分開數，也數手指碰了幾下
//   text()：結果頁的那幾行
// 2026-12-26：電腦上重現不出 iPhone 的掉格，猜了三輪原因都不準，所以改成讓手機自己分辨。
// 2026-12-27：同一份程式，一場掉 127 格、下一場掉 670 格。查出來是 iPhone 每碰一下螢幕，剛好有一格晚半拍（層主實測 336 下晚 338 格）：
//   不理會那一下、關掉聲音、藏起介面、3D 完全不畫都一樣，不是遊戲慢。
//   為了查它而記的手指、聲音、介面元件都拿掉了，只留碰了幾下：晚半拍的格數和它差不多，就沒有別的問題。見 SPEED.md「第八輪」
// 這一份是從哪裡開的，寫在結果頁上。Node 測試沒有網址
const { hostname = '', pathname = '' } = globalThis.location ?? {};
export const HERE = /github\.io$/.test(hostname) ? '官網' : /\/proto\//.test(pathname) ? '試玩連結' : hostname || '沒有網址';
const { floor, max, min } = Math,
  FIRST = [6, 7, 8], // 第一次隔幾毫秒問：輪流換，加起來每一毫秒都量得到。多半 6～9 毫秒畫完，太早問是白問（問一次就要等一次）
  AGAIN = 3,
  LATE = 13,
  BUSY = 6,
  FULL = 16, // 程式加顯示卡，超過這麼久就趕不上下一格
  MOST = 60, // 問到這麼久還沒畫完就不問了
  BIN = 5, // 每幾秒一格
  // 每秒 60 格，一格 16.7 毫秒。手指碰到 iPhone 的那一下，畫面會晚半拍（25.0），有時下一格早半拍（8.3）補回來。
  // 原本寫「超過 25 才算晚」，剛好切在 25.0 上：算不算得到全看計時器的誤差，同一份程式一場 127 格、一場 670 格（2026-12-27）
  SLOW = 20.5,
  FULLY = 29, // 超過這麼久才是真的掉了一格
  EARLY = 12.5,
  TAP = 15; // 碰到之後的 0.25 秒都算「剛碰到」

export function createWhy(
  gl,
  { now = () => performance.now(), later = (f, ms) => setTimeout(f, ms), page = globalThis.window } = {},
) {
  let stages = new Map(),
    times = [],
    count = [0, 0, 0, 0, 0],
    turn = 0,
    recent = [],
    long = [0, 0, 0], // 晚半拍、掉一格、更久
    early = 0,
    total = 0,
    taps = 0,
    near = 0, // 剛碰到時晚半拍的格數
    fresh = 0, // 「剛碰到」還剩幾格
    hit = false, // 上一格之後有沒有碰
    heard = false;
  const at = (a, k) => {
    let left = a.reduce((x, y) => x + y, 0) * k;
    for (const [ms, n] of a.entries()) if ((left -= n) <= 0) return ms;
    return a.length;
  };
  return {
    reset() {
      stages = new Map();
      times = [];
      count = [0, 0, 0, 0, 0];
      recent = [];
      long = [0, 0, 0];
      early = total = taps = near = fresh = 0;
      hit = false;
    },
    frame(ms) {
      if (page && !heard) {
        heard = true;
        page.addEventListener('pointerdown', e => (hit ||= e.pointerType === 'touch'), { capture: true, passive: true });
      }
      if (hit) {
        hit = false;
        taps++;
        fresh = TAP;
      }
      const half = ms > SLOW && ms < FULLY;
      total++;
      if (ms < EARLY) early++;
      if (ms > SLOW) long[half ? 0 : ms < 42 ? 1 : 2]++;
      if (half && fresh) near++;
      if (fresh) fresh--;
    },
    sent(stage, lag = 0, spent = 0) {
      const from = now(),
        flag = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0),
        first = FIRST[turn++ % FIRST.length],
        // due：下一次該在第幾毫秒問；late：最多晚了幾毫秒；done：問到畫完了沒；gpu：過了 LATE 去問還沒畫完；all：從這一格開始到畫完
        o = { from, due: first, late: lag, done: false, gpu: false, all: 0 };
      recent = [...recent.slice(-2), o];
      if (!flag) return;
      gl.flush();
      const ask = wait => {
        const t = now() - from,
          late = t - o.due;
        o.late = max(o.late, late);
        if (gl.getSyncParameter(flag, gl.SYNC_STATUS) !== gl.SIGNALED && t < MOST) {
          o.gpu ||= t >= LATE;
          o.due = t + AGAIN;
          return later(() => ask(AGAIN), AGAIN);
        }
        gl.deleteSync(flag);
        o.done = true;
        // 計時器自己晚到的那幾次，不知道是什麼時候畫完的，不算
        if (late > 2) return;
        // 第一次問就畫完了：不知道是多早，當作剛畫完不久
        const took = t - min(wait, AGAIN) / 2;
        o.all = spent + took;
        const a = stages.get(stage) ?? stages.set(stage, new Array(MOST + 1).fill(0)).get(stage);
        a[min(MOST, floor(took))]++;
      };
      later(() => ask(first), first);
    },
    // 回傳 0 顯示卡來不及、1 瀏覽器在忙、2 加起來太久、3 都不是、4 這時候沒有在問（剛開始的幾格）
    slow(sec) {
      const t = now();
      // 計時器到現在還沒響：從該響的時候算起
      for (const o of recent) if (!o.done) o.late = max(o.late, t - o.from - o.due);
      const k = !recent.length
        ? 4
        : recent.some(o => o.gpu)
          ? 0
          : recent.some(o => o.late > BUSY)
            ? 1
            : recent.some(o => o.all > FULL)
              ? 2
              : 3;
      count[k]++;
      const i = floor(sec / BIN);
      times[i] = (times[i] ?? 0) + 1;
      return k;
    },
    text() {
      const rows = [...stages].filter(([, a]) => a.reduce((x, y) => x + y, 0) >= 40);
      return (
        `掉格的原因：顯示卡來不及 ${count[0]}、瀏覽器在忙 ${count[1]}、加起來太久 ${count[2]}、都不是 ${count[3]}、沒有在問 ${count[4]}\n` +
        `每格的節奏：共 ${total} 格，晚半拍 ${long[0]}、早半拍補回來 ${early}；真的掉一格 ${long[1]}、更久 ${long[2]}\n` +
        (taps
          ? `手指碰了 ${taps} 下：剛碰到時晚半拍 ${near} 格、其他時候 ${long[0] - near} 格（手機每碰一下就會晚半拍，不是遊戲慢）\n`
          : '') +
        `一格多久畫完（毫秒，一般／最慢一成）：${rows.map(([k, a]) => `${k} ${at(a, 0.5)}／${at(a, 0.9)}`).join('、')}\n` +
        `每 ${BIN} 秒掉幾格：${Array.from(times, n => n ?? 0).join(' ')}\n`
      );
    },
  };
}
