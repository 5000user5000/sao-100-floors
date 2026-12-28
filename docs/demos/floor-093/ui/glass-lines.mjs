// 玻璃上的裂紋（層主 2026-12-25：線條太粗，不夠銳利）。
// 遊戲在手機上只畫 1.25 倍解析度再放大，畫在 3D 裡的線再細也會糊。這一層疊在遊戲畫面上，用螢幕原本的解析度畫，看起來才像裂在螢幕的玻璃上。
//   open(canvas)：和遊戲畫面一樣大，顯示出來；line(...)：記一條線；flush()：全部畫出來；close()：收起來
// 線的兩頭各有粗細，粗細是 0 就收成尖的。只用填色，不用模糊與陰影。
import { min } from '../core/math.mjs';

// 亮的線分幾級亮度：同一級一次填完，不必一條一條畫
const LEVELS = 6;

export function createGlassLines() {
  const el = document.createElement('canvas'),
    pen = el.getContext('2d'),
    lit = Array.from({ length: LEVELS }, () => []),
    dark = [];
  // 壓暗的線共用同一個濃淡
  let shade = 1;
  el.id = 'glass';
  el.hidden = true;
  const fill = (quads, color) => {
    if (!quads.length) return;
    pen.beginPath();
    for (const q of quads) {
      pen.moveTo(q[0], q[1]);
      pen.lineTo(q[2], q[3]);
      pen.lineTo(q[4], q[5]);
      pen.lineTo(q[6], q[7]);
      pen.closePath();
    }
    pen.fillStyle = color;
    pen.fill();
    quads.length = 0;
  };
  return {
    // 螢幕上一個點是幾個像素
    dpr: 1,
    get width() {
      return el.width;
    },
    get height() {
      return el.height;
    },
    open(canvas) {
      if (!el.isConnected) canvas.after(el);
      this.dpr = min(devicePixelRatio || 1, 3);
      const w = Math.round(canvas.clientWidth * this.dpr),
        h = Math.round(canvas.clientHeight * this.dpr);
      // 改大小會重新要記憶體，一樣大就只清掉
      if (el.width !== w || el.height !== h) Object.assign(el, { width: w, height: h });
      else pen.clearRect(0, 0, w, h);
      el.hidden = false;
    },
    // 由 (ax, ay) 到 (bx, by)，兩頭各多粗，往哪一側長（nx, ny 是單位長）。light：0～1 是多亮，負的是壓暗
    line(ax, ay, bx, by, wa, wb, nx, ny, light) {
      const quad = [ax, ay, bx, by, bx + nx * wb, by + ny * wb, ax + nx * wa, ay + ny * wa];
      if (light <= 0) {
        shade = -light;
        if (shade) dark.push(quad);
      } else if (light > 0.04) lit[min(LEVELS - 1, Math.floor(light * LEVELS))].push(quad);
    },
    flush() {
      pen.clearRect(0, 0, el.width, el.height);
      fill(dark, `rgba(4, 2, 10, ${0.7 * shade})`);
      for (let i = 0; i < LEVELS; i++) fill(lit[i], `rgba(255, 246, 250, ${(i + 1) / LEVELS})`);
    },
    close() {
      el.hidden = true;
    },
    dispose() {
      el.remove();
    },
  };
}
