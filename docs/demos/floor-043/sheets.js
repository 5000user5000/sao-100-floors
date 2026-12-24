import { stream, random } from './chance.js';
import { weather, pitted } from './weather.js';

// 石材和金屬貼圖的繪製。不依賴三維引擎，主執行緒和背景執行緒共用同一份，畫出來逐像素相同。
export const N = 1024;
const { PI: pi } = Math,
  tau = pi * 2;
export function sheet(n) {
  const c = globalThis.document ? document.createElement('canvas') : new OffscreenCanvas(n, n);
  c.width = c.height = n;
  return c.getContext('2d', { willReadFrequently: true });
}
// 可平鋪的細噪聲，所有貼圖共用一份。
let kept = null;
export function grain(seed) {
  if (kept?.seed === seed) return kept.fine;
  const rng = stream(seed),
    whole = sheet(N);
  whole.fillStyle = '#888';
  whole.fillRect(0, 0, N, N);
  for (let k = 4; k <= N; k *= 2) {
    const s = sheet(k),
      img = s.createImageData(k, k);
    for (let j = 0; j < img.data.length; j += 4) {
      img.data[j] = img.data[j + 1] = img.data[j + 2] = rng() * 255;
      img.data[j + 3] = 255;
    }
    s.putImageData(img, 0, 0);
    whole.globalAlpha = k < 16 ? 0.48 : k < 256 ? 0.26 : 0.205;
    whole.drawImage(s.canvas, 0, 0, N, N);
  }
  const data = whole.getImageData(0, 0, N, N).data;
  // 灰階圖三個色頻相同，抽出單頻以便連續讀取。
  const fine = new Uint8Array(N * N);
  for (let k = 0; k < fine.length; k++) fine[k] = data[4 * k];
  kept = { seed, fine };
  return fine;
}
// 以下幾個數字讓主執行緒不必等圖畫好，就能把亂數推進到正確位置。
export const grainDraws = [4, 8, 16, 32, 64, 128, 256, 512, 1024].reduce((n, k) => n + k * k, 0);
const deep = 14945;
export function draws({ type, nx, ny, stagger }) {
  const cells = nx === 1 ? ny : nx * ny + (stagger ? Math.floor(ny / 2) : 0);
  return [cells, N * N + (pitted.includes(type) ? deep : 0)];
}
// 底圖和高度圖，再逐像素風化。seed 是砌磚用的亂數，grit 是風化用的。
export function slab({ type, nx, ny, stagger, motif, noise, seed, grit }, draw) {
  const rng = stream(seed),
    c = sheet(N),
    relief = sheet(N);
  c.fillStyle = '#5d493a';
  c.fillRect(0, 0, N, N);
  relief.fillStyle = '#151515';
  relief.fillRect(0, 0, N, N);
  const w = N / nx,
    h = N / ny;
  for (let j = 0; j < ny; j++) {
    const shift = stagger && j % 2 ? 0.5 : 0;
    for (let i = 0; i < nx + shift; i++) {
      const x = (i - shift) * w,
        y = j * h,
        a = rng();
      if (nx === 1) {
        c.fillStyle = '#e6e3df';
        c.fillRect(0, 0, N, N);
        relief.fillStyle = '#999';
        relief.fillRect(0, 0, N, N);
        break;
      }
      for (const layer of [c, relief]) {
        layer.shadowBlur = 4;
        layer.shadowColor = '#23160c';
        layer.fillStyle =
          layer === c ? 'hsl(' + (23 + 12 * a) + ' 24% ' + (71 + a * 23) + '%)' : '#bcbcbc';
        layer.beginPath();
        layer.roundRect(x + 1.6, y + 1.6, w - 2.5, h - 2.5, 2 + 3 * a);
        layer.fill();
        layer.shadowBlur = 0;
        layer.lineWidth = 2;
        layer.strokeStyle = '#fff7';
        layer.beginPath();
        layer.moveTo(x + 3, y + h - 6);
        layer.lineTo(x + 3, y + 4);
        layer.lineTo(x + w - 4, y + 4);
        layer.stroke();
        layer.fillStyle = '#2d1b0d4f';
        layer.fillRect(x + 4, y + h - 4, w - 7, 2);
      }
    }
  }
  (draw ?? motifs[motif])?.(c, relief);
  // 花磚鋪好後，按石縫磨去邊角，紋飾不跨越凹槽。
  if (type === 'marquetry' || type === 'paving') {
    const wear = random(482);
    for (let j = 0; j < ny; j++)
      for (let i = -1; i < nx + 1; i++) {
        const x = w * (i - (stagger && j % 2 ? 0.5 : 0)),
          y = h * j;
        c.fillStyle = wear() > 0.48 ? '#fff3dd1e' : '#573a2219';
        c.fillRect(x + 1.4, y + 1.4, w - 2.8, h - 2.8);
        c.beginPath();
        c.moveTo(x + w, y);
        c.lineTo(x, y);
        c.lineTo(x, y + h);
        c.strokeStyle = '#3c291dce';
        c.lineWidth = 1.33 + wear() * 0.96;
        c.stroke();
        // 從磚縫向內延伸的崩角與分叉裂縫，同步寫入高度圖。
        if (wear() < 0.38) {
          const split = new Path2D();
          let u = x + wear() * w,
            v = y;
          const dx = wear() * 6 - 3;
          split.moveTo(u, v);
          for (let m = 0; m < 11; m++) {
            u += dx + wear() * 8 - 4;
            v += 1.3 + wear() * 3.61;
            split.lineTo(u, v);
            if (m === 4) {
              split.lineTo(u - 6, v + 4);
              split.lineTo(u - 11, v + 13);
              split.moveTo(u, v);
            }
          }
          for (const layer of [c, relief]) {
            layer.lineWidth = 1.06;
            layer.strokeStyle = layer === c ? '#402012a3' : '#242424be';
            layer.stroke(split);
          }
        }
        for (let k = 0; k < 62; k++) {
          const u = k % 2 ? wear() * w : 0,
            v = k % 2 ? 0 : wear() * h;
          let r = 0.33 + wear() ** 3 * 2.35;
          for (const layer of [c, relief]) {
            layer.fillStyle = layer === c ? '#55341b60' : '#2227';
            layer.beginPath();
            layer.ellipse(x + u, y + v, r, r * 0.68, k, 0, tau);
            layer.fill();
          }
        }
      }
  }
  const alb = c.getImageData(0, 0, N, N).data,
    bump = relief.getImageData(0, 0, N, N).data;
  return weather({ alb, bump, fine: grain(noise), type, seed: grit });
}
function scroll(c, b) {
  for (const g of [c, b]) {
    g.save();
    g.translate(512, 512);
    const ink = (path, fill, line = 3) => {
      const p = new Path2D(path);
      g.fillStyle = g === c ? fill : '#acacac';
      g.fill(p);
      g.lineWidth = line;
      g.strokeStyle = g === c ? '#71452a' : '#656565';
      g.stroke(p);
    };
    g.globalAlpha = g === c ? 0.81 : 0.54;
    for (let j = 0; j < 4; j++) {
      g.rotate(pi / 2);
      for (const s of [-1, 1]) {
        g.save();
        g.scale(s, 1);
        ink(
          'M0 -55 C4 -199 87 -263 144 -260 C280 -252 213 -134 181 -164 C143 -194 235 -202 183 -233 C106 -279 23 -175 0 -55',
          '#c39546',
        );
        ink('M6 -80 Q100 -291 150 -216 Q85 -224 6 -80', '#78824b');
        ink('M12 -87 C80 -180 135 -180 159 -132 C93 -166 64 -97 12 -87', '#758446');
        ink('M19 -61 Q120 -132 147 -67 Q88 -96 19 -61', '#a4a265');
        ink('M190 -269 Q254 -314 349 -342 Q297 -270 190 -269', '#887e42');
        ink(
          'M35 -141 C32 -290 182 -336 277 -276 C330 -233 278 -129 240 -157 C209 -189 225 -218 246 -210 C261 -203 253 -178 267 -185 C308 -211 311 -274 237 -282 C122 -312 59 -209 35 -141',
          '#b98e40',
          2,
        );
        ink('M105 -100 Q187 -142 235 -61 Q157 -55 105 -100', '#817645', 2);
        ink('M276 -272 Q347 -283 373 -218 Q310 -227 276 -272', '#a25336', 2);
        ink('M85 -109 Q118 -153 140 -145 Q104 -114 85 -109', '#bf813b', 2);
        ink('M2 -267 Q37 -353 168 -351 Q72 -333 2 -267', '#b87640');
        g.restore();
      }
      g.save();
      g.translate(0, -408);
      for (let q = 0; q < 5; q++) {
        g.rotate(tau / 5);
        ink('M0 -8 Q-27 -38 0 -89 Q27 -38 0 -8', '#808544', 2);
        ink('M0 -14 Q-10 -50 0 -84 Q8 -44 0 -14', '#9e8849', 1);
      }
      g.restore();
      g.save();
      g.translate(351, -350);
      flower(0.56);
      g.restore();
    }
    flower(0.94);
    function flower(k) {
      g.scale(k, k);
      for (let j = 0; j < 8; j++) {
        g.rotate(pi / 4);
        ink('M0 0 Q-63 -54 0 -133 Q63 -54 0 0', '#a94832');
        ink('M0 0 C-90 -95 -13 -118 0 -93 C13 -118 90 -95 0 0', '#ffd6ac');
        ink('M0 0 Q-21 -33 0 -63 Q21 -33 0 0', '#d99c72', 2);
      }
      for (let j = 0; j < 9; j++) {
        g.rotate(tau / 9);
        g.beginPath();
        g.arc(0, -16, 7, 0, tau);
        g.fillStyle = '#efb644';
        g.fill();
        g.stroke();
      }
    }
    g.restore();
  }
}
const motifs = { scroll };
