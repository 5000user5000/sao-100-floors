// 視窗的寬高，一格之內只讀一次（層內共用）。
// 介面剛改過樣式就去讀 innerWidth，瀏覽器得當場把樣式全部算完才答得出來，不能等到這一格結束再一起算。
// 團長戰原本每格被逼 2.4 次（tools/lab/reflow.mjs），手機上就是「瀏覽器在忙」。血條、倒數、頭上的數字與光絲都要用到寬高，
// 有一半寫在舊的正式 Demo 與上游的共用檔裡，所以換掉 innerWidth、innerHeight 這兩個名字本身：
// 一格開始時讀一次，那時樣式還沒被改過，最便宜；這一格裡都回同一個數字。不在畫的時候（按鍵、轉螢幕）照原本的即時讀。
const real = {},
  now = {};
let drawing = false;
for (const k of ['innerWidth', 'innerHeight']) {
  const d = Object.getOwnPropertyDescriptor(globalThis, k);
  // 這個瀏覽器不讓換：照原本的讀，只是慢一點
  if (!d?.get || !d.configurable) continue;
  real[k] = d.get;
  Object.defineProperty(globalThis, k, { ...d, get: () => (drawing ? now[k] : d.get.call(globalThis)) });
}
// 畫一格：draw 執行的時候寬高固定
export function steadySize(draw) {
  for (const k in real) now[k] = real[k].call(globalThis);
  drawing = true;
  try {
    draw();
  } finally {
    drawing = false;
  }
}
