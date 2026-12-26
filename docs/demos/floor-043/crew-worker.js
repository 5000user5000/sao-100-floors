import { relief } from './relief.js';
import { march } from './bounce.js';
import { slab } from './sheets.js';
import { letter } from './lettering.js';

// 配方常要讀回像素。畫布放在記憶體裡，不必每讀一次就排隊等顯示卡。
let inMemory = false;
function drawInMemory() {
  if (inMemory) return;
  inMemory = true;
  const { getContext } = OffscreenCanvas.prototype;
  OffscreenCanvas.prototype.getContext = function (type, options) {
    return getContext.call(this, type, type === '2d' ? { willReadFrequently: true, ...options } : options);
  };
}
// 背景執行緒只做純計算，完成後把陣列所有權交回主執行緒，不複製。
const jobs = {
  relief: ({ i, field }) => relief(i, field),
  async forge({ name }) {
    // 部分配方以 document 取得畫布，這裡換成離屏畫布。
    self.document ??= { createElement: () => new OffscreenCanvas(300, 150) };
    drawInMemory();
    return (await import('./fuse.js')).craft(name);
  },
  sheet: (input) => slab(input),
  bounce: march,
  letter,
};
function buffers(o, found = new Set()) {
  if (ArrayBuffer.isView(o)) found.add(o.buffer);
  else if (o instanceof ImageBitmap) found.add(o);
  else if (o && typeof o === 'object') for (const v of Object.values(o)) buffers(v, found);
  return found;
}
// 背景執行緒第一次用畫布，要向主執行緒登記。趁主執行緒還閒著先登記好，才不會等它忙完。
const first = new OffscreenCanvas(8, 8).getContext('2d', { willReadFrequently: true });
first.fillRect(0, 0, 4, 4);
first.getImageData(0, 0, 8, 8);
self.postMessage('ready');
self.onmessage = async ({ data: { id, type, input } }) => {
  try {
    const out = await jobs[type](input);
    self.postMessage({ id, out }, [...buffers(out)]);
  } catch (e) {
    self.postMessage({ id, error: String(e) });
  }
};
