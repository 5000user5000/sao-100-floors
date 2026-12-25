// 动态清晰度（2026-12-24 第十一批）：走动的时候只画画面的一部分点（再放大、锐化），停下来就全部画 → 走起来顺、停下来每一张都清楚
//   做法：画布一直开着原本的大小，只把「场景那一趟」画在左下角的一块里（每边 RES.s 成），后期再把那一块放大铺满。
//   不用重开画布和贴图，所以换来换去不会卡一下，也不必像以前那样太慢就把倒影、阴影细节整个关掉
export const RES = { s: 1, uS: null };   // s＝这一格画面每边画几成的点；星星、远处的灯、空气里的灰尘照它算大小（不然走动时会变大颗）

// 决定下一格画几成：move＝走动时想要一格几毫秒、rest＝停着时最多几毫秒；lo＝最低几成
export function resDriver({ camera, move = 27, rest = 45, loMove = 0.62, loRest = 0.8 }) {
  const last = new Float64Array(16); let tPrev = 0, tMove = -1e9, sm = 1, sr = 1, cur = 1, sum = 0, n = 0, mode = 0, known = false, slow = 0;
  const R = {
    get moving() { return mode === 1; }, get cur() { return cur; },
    get floor() { return mode === 1 ? sm <= loMove + 0.005 : sr <= loRest + 0.005; },   // 已经降到底了
    get ms() { return slow; },
    // 每画完一格叫一次。now＝现在几毫秒、fake＝检查用的假时间（秒）
    next(now, fake) {
      const dt = fake ? fake * 1000 : Math.min(250, tPrev ? now - tPrev : 16); tPrev = now;
      const e = camera.matrixWorld.elements; let d = 0; for (let i = 0; i < 16; i++) { const v = e[i] - last[i]; d += v * v * (i < 12 ? 400 : 1); last[i] = e[i]; }
      if (d > 3e-7) tMove = now; const m = now - tMove < 380 ? 1 : 0;   // 转头超过万分之二、走超过半毫米＝在动；停下 0.38 秒以后才算停
      if (m !== mode) { if (m && !known && n > 5) { sm = Math.min(1, Math.max(loMove, sr * Math.sqrt(move / Math.max(move, sum / n)))); known = true; } mode = m; sum = 0; n = 0; }
      const want = m ? sm : sr; cur += (want - cur) * (m ? 0.5 : 0.22); if (Math.abs(want - cur) < 0.012) cur = want;   // 开始走：两三格就降好；停下来：0.2 秒内慢慢变清楚（不会啪一下）
      if (cur === want) { sum += dt; n++; }
      if (n >= 14) {   // 每 14 格算一次平均
        const a = sum / n; slow = a; sum = 0; n = 0;
        if (m) { if (a > move * 1.18) sm = Math.max(loMove, sm * Math.max(0.82, Math.sqrt(move / a))); else if (a < move * 0.78) sm = Math.min(1, sm * 1.06); known = true; }
        else if (a > rest * 1.12) sr = Math.max(loRest, sr * Math.max(0.86, Math.sqrt(rest / a))); else if (a < rest * 0.7) sr = Math.min(1, sr * 1.06);
      }
      return cur;
    },
    reset() { cur = 1; sum = 0; n = 0; tPrev = 0; },
  };
  return R;
}

// 放大用的着色器：tColor 只有左下角 uS 那一块有画。TC(q)＝照整个画面的座标 q 取颜色；upc(q)＝放大时顺便锐化（只在左右上下四点的范围里加强，不会长出黑边）
export const RES_GLSL = `
    uniform vec2 uS, uSm; uniform float uShp;
    vec3 TC(vec2 q) { return texture2D(tColor, clamp(q * uS, vec2(0.0), uSm)).rgb; }
    vec3 tcK(vec2 q) { vec3 x = TC(q); return x / (1.0 + max(x.r, max(x.g, x.b))); }
    vec3 upc(vec2 q) {
      vec2 p = 1.0 / (uRes * uS); vec3 c = tcK(q), a = tcK(q + vec2(p.x, 0.0)), b = tcK(q - vec2(p.x, 0.0)), d = tcK(q + vec2(0.0, p.y)), e = tcK(q - vec2(0.0, p.y));
      c = clamp(c + (4.0 * c - a - b - d - e) * 0.25 * uShp, min(c, min(min(a, b), min(d, e))), max(c, max(max(a, b), max(d, e))));
      return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-3);
    }`;
