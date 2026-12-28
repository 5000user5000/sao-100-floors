// 四招連擊的大字與數劍（層主 2026-12-25：體感不明顯、連擊數看不出來）。
//   show(k)：起手時毛筆字砸出來，約 0.9 秒後裂開消失；hit(n, all, how)：每一劍跳一次數字；close()：打完，數字放大散掉
// 全部是 DOM，只動 transform 與 opacity，不佔 3D 的時間。圖是 Codex 寫的字（tools/arts-tex/build.py）。
const KEYS = ['endgame', 'reverie', 'sakura', 'demise'],
  // 每一招起手到第一劍有多久，大字就留多久
  HOLD = { endgame: 620, reverie: 780, sakura: 700, demise: 1050 };

export function createArtsTitle({ t, flash }) {
  const box = document.createElement('div');
  box.id = 'art';
  box.innerHTML = '<i></i><div><b></b><span></span></div>';
  document.body.append(box);
  const [veil, combo] = box.children,
    [num, word] = combo.children,
    // 四張圖一直留在頁面上，只換哪一張看得到。出招時才換網址的話，手機會重新跟伺服器要一次，網路慢時字就晚出來（第 13 場的連線紀錄）
    pics = Object.fromEntries(
      KEYS.map(k => {
        const p = new Image();
        p.src = new URL(`../textures/arts/title-${k}.webp`, import.meta.url).href;
        p.alt = '';
        p.hidden = true;
        // 先解碼好，第一次出招才不會卡一下
        p.decode?.().catch(() => {});
        box.insertBefore(p, combo);
        return [k, p];
      }),
    );
  let playing = [],
    gone = 0;
  const run = (el, frames, o) => {
    const a = el.animate(frames, { fill: 'both', easing: 'linear', ...o });
    playing.push(a);
    return a;
  };
  const stop = () => {
    for (const a of playing) a.cancel();
    playing = [];
    clearTimeout(gone);
  };
  return {
    show(k) {
      stop();
      box.className = 'on ' + k;
      box.lang = 'zh-Hant';
      for (const q of KEYS) pics[q].hidden = q !== k;
      const img = pics[k];
      img.alt = t('move.' + k);
      num.textContent = '';
      word.textContent = '';
      const calm = flash.calm,
        all = 170 + HOLD[k] + 260,
        at = ms => ms / all;
      run(
        img,
        [
          { opacity: 0, transform: `scale(${calm ? 1.15 : 2.1}) rotate(-5deg)`, offset: 0, easing: 'cubic-bezier(.2,.9,.3,1)' },
          { opacity: 1, transform: 'scale(.96) rotate(0deg)', offset: at(120) },
          { opacity: 1, transform: 'scale(1)', offset: at(170) },
          { opacity: 1, transform: 'scale(1.045)', offset: at(170 + HOLD[k]), easing: 'ease-in' },
          { opacity: 0, transform: `scale(${calm ? 1.08 : 1.4})`, offset: 1 },
        ],
        { duration: all },
      );
      run(veil, [{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
    },
    // how：parry 彈開、guard 擋住、hit 被打中，其他是沒打到
    hit(n, all, how, last) {
      box.dataset.how = how;
      num.textContent = n;
      word.textContent = t('art.combo', { n: all });
      const big = last ? 2.3 : 1.55;
      num.getAnimations().forEach(a => a.cancel());
      num.animate([{ transform: `scale(${big})` }, { transform: 'scale(1)' }], {
        duration: last ? 420 : 150,
        easing: 'cubic-bezier(.15,.8,.3,1)',
      });
    },
    close() {
      if (!box.classList.contains('on')) return;
      run(veil, [{ opacity: 1 }, { opacity: 0 }], { duration: 500 });
      run(combo, [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 1300 });
      gone = setTimeout(() => {
        stop();
        box.className = '';
      }, 1320);
    },
    // 櫻滅的黑幕：介面先收起來
    hush: on => document.body.classList.toggle('hush', on),
    clear() {
      stop();
      box.className = '';
      document.body.classList.remove('hush');
    },
    dispose() {
      stop();
      document.body.classList.remove('hush');
      box.remove();
    },
  };
}
