// 城門內側的兩座棚子：木門旁阿爾登的車輪工棚，水門邊的曬索亭。四面敞開，直接走得進去。
// 只有尺寸和佔地，不碰畫面。局部座標：x 往右，z 往城內，原點在棚子正中的地面。
import { gate, step } from './layout.js';

const { cos, sin, hypot } = Math;
// street：第幾條街。x、r：在街上的位置。w、d、h：柱子的間距和簷高。
export const sheds = [
  { id: 'wheel', street: 2, x: 12.6, r: gate - 41, w: 8.4, d: 7.4, h: 3.5 },
  { id: 'rope', street: 1, x: -10.4, r: gate - 13.5, w: 7, d: 5.4, h: 3.15 },
];
const blocks = {
  // 車床、大飛輪、靠牆的車輪、木料堆。
  wheel: [[1.25, 0.1, 0.42, 1.75, 1.3], [-0.75, -1.35, 1.02, 0.2, 2.2], [3.62, -0.2, 0.42, 2.5, 1.8], [0.6, 3.1, 1.9, 0.42, 1.1], [-2.6, 3, 0.45, 0.45, 1]],
  // 絞盤、繩桶、長凳。
  rope: [[-1.9, 0.3, 1.05, 0.95, 1.9], [1.4, 1.75, 0.42, 0.42, 0.9], [2.45, 1.8, 0.42, 0.42, 0.9], [0.2, -1.95, 1.2, 0.24, 0.5]],
};
// 局部座標換到世界。
export function place(shed, x = 0, z = 0) {
  const a = -shed.street * step,
    u = shed.x + x,
    v = z - shed.r;
  return { x: u * cos(a) + v * sin(a), z: -u * sin(a) + v * cos(a) };
}
export const shedSolids = () =>
  sheds.flatMap((s) => {
    const a = -s.street * step,
      block = (x, z, hw, hd, top, base = 0) => ({ ...place(s, x, z), c: cos(a), s: sin(a), hw, hd, top, base, reach: hypot(hw, hd) }),
      posts = [-1, 1].flatMap((i) => [-1, 1].map((j) => block((i * s.w) / 2, (j * s.d) / 2, 0.2, 0.2, s.h)));
    // 屋頂只擋鏡頭，底下走得過去。
    return [...posts, ...blocks[s.id].map((o) => block(...o)), block(0, 0, s.w / 2 + 0.5, s.d / 2 + 0.5, s.h + 2.6, s.h)];
  });
