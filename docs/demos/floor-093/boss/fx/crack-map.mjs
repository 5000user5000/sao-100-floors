// 裂開的形狀，由 tools/arts-tex/build.py 照同一張地裂的圖描出來（textures/arts/shards.json）。座標 0～1，裂開的那一點在 (0.5, 0.5)。
//   glass：畫面的碎片（pane.mjs）。只留最粗的主裂縫，18 塊（層主 2026-12-25：線條太多了）
//   ground：地上的石板（shockwave.mjs）。96 塊，因為鋪開有四十公尺寬
// 每一塊是一圈角 [x, y, 種類]。種類說的是「這個角到下一個角」那條邊：1 先裂的、0 最後才裂的、2 外框
// ground.twigs 是留在一塊裡面的小裂縫 [第幾塊, x0, y0, x1, y1, 頭收不收尖, 尾收不收尖]
import { hypot } from '../../core/math.mjs';

let file = null;
export const loadCracks = () =>
  (file ??= fetch(new URL('../../textures/arts/shards.json', import.meta.url).href)
    .then(r => r.json())
    .catch(() => ({ glass: [], ground: { shards: [], twigs: [] } })));

// 離裂開那一點多遠：中心是 0，四邊的中點是 1
export const far = (x, y) => hypot(x - 0.5, y - 0.5) * 2;

// 一塊的中心
export const middle = loop => [0, 1].map(k => loop.reduce((s, p) => s + p[k], 0) / loop.length);

// 每一條裂縫只列一次：相鄰兩塊共用的邊會出現兩遍。[x0, y0, x1, y1, 頭收尖, 尾收尖, 是不是原圖的]
export function seams({ shards, twigs }) {
  const seen = new Set(),
    out = [];
  for (const loop of shards)
    loop.forEach(([x, y, kind], i) => {
      const [a, b] = loop[(i + 1) % loop.length],
        key = [`${x},${y}`, `${a},${b}`].sort().join(' ');
      if (kind === 2 || seen.has(key)) return;
      seen.add(key);
      out.push([x, y, a, b, 0, 0, kind]);
    });
  for (const [, x, y, a, b, head, tail] of twigs) out.push([x, y, a, b, head, tail, 1]);
  return out;
}
