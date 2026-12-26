// 彎曲、會上下坡的路（層內共用）：一串點連成走廊，每一點有高度與半寬。沒有依賴 three，Node 測試直接讀。
// 點：[x, z, 高度, 半寬]。走廊的邊界是「離中線的距離減去那一處的半寬」。
import { hypot, sqrt, min, max, clamp, mix } from '../core/math.mjs';
export function createTrail(points, { pad = 0.35, blocks = [] } = {}) {
  const segs = [];
  let L = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i],
      b = points[i + 1],
      len = hypot(b[0] - a[0], b[1] - a[1]);
    segs.push({
      a, b, len, s: L, x: a[0], z: a[1], dx: b[0] - a[0], dz: b[1] - a[1], y: a[2], dy: b[2] - a[2], half: a[3], dh: b[3] - a[3],
    });
    L += len;
  }
  // 離邊界最近的地方超出多少（負的在裡面）。鏡頭、花草與野獸每格要問幾十次，所以只算數字，不配置東西
  // （2026-12-26：原本和 near 共用，每格 170 KB，是這張地圖全部垃圾的一半以上）。每一段的結果留在 far，near 接著用
  const far = new Float64Array(segs.length);
  function over(x, z) {
    let least = Infinity;
    for (let i = 0; i < segs.length; i++) {
      const g = segs[i],
        ax = x - g.x,
        az = z - g.z,
        k = clamp((ax * g.dx + az * g.dz) / (g.len * g.len)),
        ex = ax - g.dx * k,
        ez = az - g.dz * k;
      far[i] = sqrt(ex * ex + ez * ez) - g.half - g.dh * k;
      if (far[i] < least) least = far[i];
    }
    return least;
  }
  // 最近的一段：d 是離中線多遠，out 是超出邊界多少，s 是沿路走了幾公尺。
  // 轉角外側離前後兩段一樣近，選到哪一段會影響坑道的形狀，所以差不多近的那幾段照原本的算法再比一次
  function near(x, z) {
    const close = over(x, z) + 1e-9;
    let best = null,
      part = 0,
      least = Infinity;
    for (let i = 0; i < segs.length; i++) {
      if (far[i] > close) continue;
      const g = segs[i],
        k = clamp(((x - g.x) * g.dx + (z - g.z) * g.dz) / (g.len * g.len)),
        out = hypot(x - (g.x + g.dx * k), z - (g.z + g.dz * k)) - (g.half + g.dh * k);
      if (best && out >= least) continue;
      best = g;
      part = k;
      least = out;
    }
    const g = best,
      px = g.x + g.dx * part,
      pz = g.z + g.dz * part;
    return {
      x: px, z: pz,
      d: hypot(x - px, z - pz),
      half: g.half + g.dh * part, out: least, s: g.s + g.len * part, side: ((x - px) * -g.dz + (z - pz) * g.dx) / g.len,
      dx: g.dx / g.len, dz: g.dz / g.len,
    };
  }
  // 高度用距離加權，轉角與寬的平台才不會有階梯
  function stand(x, z) {
    let w = 0,
      y = 0;
    for (let i = 0; i < segs.length; i++) {
      const g = segs[i],
        ax = x - g.x,
        az = z - g.z,
        k = clamp((ax * g.dx + az * g.dz) / (g.len * g.len)),
        ex = ax - g.dx * k,
        ez = az - g.dz * k,
        q = 1 / (ex * ex + ez * ez + 0.04) ** 2;
      w += q;
      y += q * (g.y + g.dy * k);
    }
    return y / w;
  }
  function at(s) {
    const g = segs.find(q => s <= q.s + q.len) ?? segs.at(-1),
      k = clamp((s - g.s) / g.len);
    return {
      x: mix(g.a[0], g.b[0], k),
      z: mix(g.a[1], g.b[1], k),
      y: mix(g.a[2], g.b[2], k),
      half: mix(g.a[3], g.b[3], k),
      dx: (g.b[0] - g.a[0]) / g.len, dz: (g.b[1] - g.a[1]) / g.len,
    };
  }
  const push = (p, k) => {
    if (over(p.x, p.z) > -k) {
      const n = near(p.x, p.z);
      const r = max(0, n.half - k) / (n.d || 1);
      p.x = n.x + (p.x - n.x) * r;
      p.z = n.z + (p.z - n.z) * r;
      return true;
    }
    return false;
  };
  function limit(p, k = pad) {
    let hit = push(p, k);
    for (let i = 0; i < blocks.length; i++) {
      const [x, z, r] = blocks[i],
        R = r + 0.3,
        d = hypot(p.x - x, p.z - z);
      if (d < R) {
        const q = R / (d || 1);
        p.x = d ? x + (p.x - x) * q : x + R;
        p.z = z + (p.z - z) * q;
        hit = true;
      }
    }
    push(p, k);
    return hit;
  }
  const inside = (x, z, k = 0) => over(x, z) <= -k;
  const reach = (px, pz, ex, ez, spare = 1.2, least = 0.3) => {
    let k = 1;
    for (; k > least; k -= 0.04) if (over(px + (ex - px) * k, pz + (ez - pz) * k) <= spare) break;
    return max(least, min(1, k));
  };
  return { points, length: L, near, stand, at, limit, inside, reach, blocks };
}
