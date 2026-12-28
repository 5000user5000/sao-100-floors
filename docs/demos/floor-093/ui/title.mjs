// 標題畫面。後面是城裡的即時畫面：廣場中央那道從沒亮過的轉移門。
// 按下「進入第 93 層」，門第一次亮起，鏡頭推進門裡，光漫成全白，退掉的時候正從門裡走出來。
// 開網頁最先看到的 LINK START 登入在 ui/login.mjs，播完才輪到這裡。
const $ = s => document.querySelector(s),
  mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

// [鏡頭, 看向]。+z 是南，門在 z 318。看得越低，門在畫面上越高：門要落在標題與按鈕之間
const VIEW = {
    wide: [
      [0, 1.3, 343.5],
      [0, 6.9, 318],
    ],
    // 橫式手機很矮
    short: [
      [0, 1.3, 345],
      [0, 5.6, 318],
    ],
    tall: [
      [0, 1.25, 346],
      [0, 8.1, 318],
    ],
    gate: [
      [0, 2.5, 320.5],
      [0, 3, 300],
    ],
  },
  STAND = [0, 352]; // 主角先站在鏡頭後面：花瓣和霧以他為中心
const TIME = { glow: 0.8, wait: 0.35, push: 1.75, flare: 0.6, white: 1.6 }; // 門全亮、鏡頭開始推、推到門裡、光開始漫出來、全白（秒）

// zone()：現在的地圖；gate()：遊戲裡門亮了沒；calm()：減少動態效果開著；onOpen／onClose：面板開關時停住、恢復
export function createTitle({ zone, gate, calm, sfx, onOpen, onClose }) {
  const start = $('#start'),
    boxes = [$('#from'), $('#help')],
    flare = $('#flare');
  let clock = 0,
    dive = null, // 按下進入之後過了幾秒
    white = null, // 全白之後要做的事
    shown = null;
  for (const [button, box] of [
    ['#openFrom', boxes[0]],
    ['#openHelp', boxes[1]],
  ])
    $(button).onclick = () => {
      onOpen();
      box.showModal();
    };
  for (const box of boxes) {
    box.addEventListener('close', () => onClose());
    box.querySelector('[data-close]').onclick = () => box.close();
  }
  return {
    get open() {
      return boxes.some(b => b.open);
    },
    get on() {
      return !start.hidden && dive === null;
    },
    close() {
      for (const b of boxes) if (b.open) b.close();
    },
    // 城載好了，掀開後面的畫面
    ready() {
      start.classList.add('ready');
      // 過場的遮罩會晚一點才移除，焦點可能還留在它上面（接入索引 S01）
      const at = document.activeElement;
      if (!at || at === document.body || at.closest('.sao-ls-overlay')) $('#go').focus({ preventScroll: true });
    },
    // 每格呼叫
    update(dt) {
      const on = !start.hidden;
      if (on !== shown) {
        shown = on;
        document.body.classList.toggle('at-title', on);
        // 鏡頭留在原地，等開始玩（begin）才放開：不然畫面還沒全黑，鏡頭就先跳走
        if (!on) zone()?.kindle?.(gate() ? 1 : 0);
      }
      if (!on) return;
      if (!calm()) clock += dt;
      let k = 0;
      if (dive !== null) {
        dive += dt;
        zone()?.kindle?.(Math.min(1, dive / TIME.glow));
        k = Math.min(1, Math.max(0, dive - TIME.wait) / (TIME.push - TIME.wait)) ** 2.6;
        const f = Math.min(1, Math.max(0, dive - TIME.flare) / (TIME.white - TIME.flare));
        flare.hidden = f <= 0;
        if (f > 0) {
          flare.style.opacity = Math.min(1, f * 1.6).toFixed(3);
          flare.style.transform = `scale(${(0.05 + 4.4 * f ** 2.2).toFixed(3)})`;
        }
        if (dive > TIME.white + 0.06 && white) {
          white();
          white = null;
        }
      }
      const from = VIEW[innerWidth < innerHeight ? 'tall' : innerHeight < 460 ? 'short' : 'wide'],
        sway = Math.sin(clock * 0.17) * 0.9 * (1 - k);
      zone()?.shot?.([mix([sway, from[0][1], from[0][2]], VIEW.gate[0], k), mix(from[1], VIEW.gate[1], k), STAND]);
    },
    // 門亮起，光漫滿畫面。回來時整個畫面是白的：呼叫的人換好場景，再叫 leave() 讓光退掉
    async enter() {
      dive = 0;
      start.inert = true;
      start.classList.add('dive');
      sfx('wake');
      // 照畫面走到全白才算，不看牆上的時間：卡頓或切走分頁時，光還沒漫滿就換場景會看到跳一下
      await new Promise(done => (white = done));
    },
    leave() {
      dive = null;
      start.hidden = true;
      start.inert = false;
      start.classList.remove('dive');
      const end = flare.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' });
      if (end) end.onfinish = end.oncancel = () => (flare.hidden = true);
      else flare.hidden = true;
    },
  };
}
