import { solver } from './voxel.js';

// 專門替間接光取樣的執行緒。鏡像留在這裡，所以不跟著擺設小隊解散。
const solve = solver();
self.onmessage = ({ data: { id, input } }) => {
  try {
    const out = solve(input);
    self.postMessage({ id, out }, ArrayBuffer.isView(out) ? [out.buffer] : Object.values(out).map((a) => a.buffer));
  } catch (e) {
    self.postMessage({ id, error: String(e) });
  }
};
