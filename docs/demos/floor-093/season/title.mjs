// 「聖夜」兩個大字：點燈之前由上往下寫出來，停一下，散開之後燈才亮。全部是 DOM，只動 transform、opacity 與裁切，不佔 3D 的時間
import { SHOW } from './show.mjs';

export function createNightTitle({ t, calm }) {
  const box = document.createElement('div'),
    pic = new Image(),
    sub = document.createElement('p');
  box.id = 'xmas';
  box.setAttribute('aria-live', 'polite');
  box.style.cssText =
    'position:fixed;inset:0;z-index:6;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.2vh;opacity:0;visibility:hidden';
  pic.alt = '';
  pic.src = new URL('./tex/night.webp', import.meta.url).href;
  pic.decode?.().catch(() => {});
  pic.style.cssText = 'height:min(46vh,82vw);width:auto;will-change:transform,opacity';
  sub.style.cssText =
    "margin:0;font-family:'Songti TC','Noto Serif TC','Hiragino Mincho ProN',PMingLiU,serif;font-size:16px;letter-spacing:.24em;text-indent:.24em;color:#ffe3ee;text-shadow:0 1px 10px rgba(8,6,20,.95),0 0 22px rgba(224,85,154,.6)";
  box.append(pic, sub);
  document.body.append(box);
  let playing = [];
  const run = (el, frames, o) => playing.push(el.animate(frames, { fill: 'both', ...o }));
  const stop = () => {
    for (const a of playing) a.cancel();
    playing = [];
  };
  return {
    show() {
      stop();
      pic.alt = t('xmas.name');
      sub.textContent = t('xmas.sub');
      const all = SHOW.title * 1000,
        shut = calm() ? 'inset(-5% -20% -5% -20%)' : 'inset(-5% -20% 105% -20%)',
        full = 'inset(-5% -20% -5% -20%)';
      run(
        box,
        [
          { opacity: 1, visibility: 'visible' },
          { opacity: 1, visibility: 'visible', offset: 0.74 },
          { opacity: 0, visibility: 'hidden' },
        ],
        { duration: all },
      );
      run(
        pic,
        [
          { clipPath: shut, transform: 'scale(1.03)' },
          { clipPath: full, transform: 'scale(1)', offset: 0.3, easing: 'linear' },
          { clipPath: full, transform: 'scale(1.02)', offset: 0.74 },
          { clipPath: full, transform: 'scale(1.1)' },
        ],
        { duration: all, easing: 'cubic-bezier(.3,.1,.25,1)' },
      );
      run(
        sub,
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 0, transform: 'translateY(8px)', offset: 0.24 },
          { opacity: 1, transform: 'none', offset: 0.42 },
          { opacity: 1, transform: 'none' },
        ],
        { duration: all },
      );
    },
    dispose() {
      stop();
      box.remove();
    },
  };
}
