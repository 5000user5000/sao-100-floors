// 石牆、街石、屋瓦、彩窗的圖（AI 繪圖，提示詞自己寫，見 README「出處」）。進地圖前先抓好；抓不到就用程式畫的頂著，照樣能玩。
const NAMES = ['wall', 'street', 'roof', 'glass'],
  got = {};
let once = null;
export const stones = () => got;
export function loadStones() {
  return (once ??= Promise.all(
    NAMES.map(
      n =>
        new Promise(done => {
          const im = new Image();
          im.onload = () => {
            got[n] = im;
            done();
          };
          im.onerror = () => {
            console.warn(`[floor-093] 貼圖沒有載到，改用程式畫的：${n}`);
            done();
          };
          im.src = new URL(`../textures/city/${n}.webp`, import.meta.url).href;
        }),
    ),
  ));
}
