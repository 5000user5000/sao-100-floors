import { ask } from './crew.js';
import { canvas } from './kit.js';
import { SIZE, write } from './lettering.js';

// 先掛上只有底色和框線的牌子，字在背景寫好再貼上。寫完會呼叫 written 請主程式重畫。
export const signs = { written: null };
export function board(input) {
  const n = SIZE[input.kind];
  let pen;
  const map = canvas(n, (ctx) => write((pen = ctx), { ...input, text: null }));
  ask('letter', input)
    .then((data) => {
      pen.putImageData(new ImageData(data, n), 0, 0);
      map.needsUpdate = true;
      signs.written?.();
    })
    .catch((e) => console.warn('[floor-043] sign', e));
  return map;
}
