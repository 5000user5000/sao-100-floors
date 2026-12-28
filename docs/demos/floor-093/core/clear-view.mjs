// 鏡頭和人之間有沒有石頭。石頭當成直立的橢球算，不必每格拿視線去撞整個模型。
//   clearOf(rocks, from, eye)：從 from 往鏡頭看，走到幾成（0～1）才碰到第一塊石頭；沒擋到就是 1
//   rocks：[{ x, y, z, r }]，r 是半徑。人已經在石頭裡面的那一塊不算，不然鏡頭會貼到臉上
import { max, min, sqrt } from './math.mjs';

// 模型表面凹凸不平，橫的比半徑略大、直的高一半；PAD 是鏡頭要離石頭多遠（剩下幾成）
const WIDE = 1.05,
  TALL = 1.4,
  PAD = 0.93;

export function clearOf(rocks, from, eye) {
  let k = 1;
  for (const { x, y, z, r } of rocks) {
    const a = [(from.x - x) / (r * WIDE), (from.y - y) / (r * TALL), (from.z - z) / (r * WIDE)],
      d = [(eye.x - from.x) / (r * WIDE), (eye.y - from.y) / (r * TALL), (eye.z - from.z) / (r * WIDE)],
      A = d[0] ** 2 + d[1] ** 2 + d[2] ** 2,
      B = a[0] * d[0] + a[1] * d[1] + a[2] * d[2],
      C = a[0] ** 2 + a[1] ** 2 + a[2] ** 2 - 1,
      q = B * B - A * C;
    if (C <= 0 || q <= 0 || B >= 0) continue;
    k = min(k, max(0.25, ((-B - sqrt(q)) / A) * PAD));
  }
  return k;
}
