// 場景貼圖（AI 繪圖，提示詞自己寫，見 README「出處」）。進地圖前先抓好；抓不到就用程式畫的頂著，照樣能玩。
// 這裡只管載圖，不依賴 three（zones/index.mjs 在測試裡也會讀到）；做成貼圖在 tile.mjs。
const FILES = {
    wall: 'city/wall', street: 'city/street', roof: 'city/roof', glass: 'city/glass', frost: 'land/frost', plate: 'land/plate',
    rock: 'land/rock', bark: 'land/bark',
  },
  got = {};
let once = null;
export const stones = () => got;
export function loadStones() {
  return (once ??= Promise.all(
    Object.entries(FILES).map(
      ([name, file]) =>
        new Promise(done => {
          const im = new Image();
          im.onload = () => {
            got[name] = im;
            done();
          };
          im.onerror = () => {
            console.warn(`[floor-093] 貼圖沒有載到，改用程式畫的：${name}`);
            done();
          };
          im.src = new URL(`../textures/${file}.webp`, import.meta.url).href;
        }),
    ),
  ));
}
