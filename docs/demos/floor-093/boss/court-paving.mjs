// 眠櫻庭的石板。排列照正式 Demo（一圈圈錯縫），圖重新畫過：缺角、刮痕、磨亮的中間、縫裡的霜與花瓣，加上三圈刻紋。
// 手機打團長時地板佔六成畫面。細節與厚度全部畫進這張圖，不再即時算凹凸：每個像素少查三次圖，比原本還省。
// 圖從中心往外擠著放：中央一公尺有四十五個像素，原本只有二十八個；外圈有霜蓋著，少一點看不出來。
import * as THREE from 'three';
import { sin, cos, PI, max, min, lehmer } from '../core/math.mjs';
import { stones } from '../core/stone.mjs';

const R = 36.6,
  S = 2048,
  M = S / 2,
  TAU = PI * 2;
// 離中心 r 公尺，在圖上離中心多遠（0～1）
const squeeze = r => (r / R) * (1.6 - (0.6 * r) / R),
  at = (r, a) => [M + cos(a) * M * squeeze(r), M + sin(a) * M * squeeze(r)],
  scale = r => (r > 0.01 ? (M * squeeze(r)) / r : (M * 1.6) / R); // 那裡一公尺有幾個像素

function layout(rnd) {
  const list = [];
  for (let r = 1.1, n = 0; r < R; r += r < 12 ? 1.55 : 1.9, n++) {
    const w = r < 12 ? 1.55 : 1.9,
      parts = max(6, Math.round((r * TAU) / 2.4));
    for (let i = 0; i < parts; i++) {
      const a = ((i + (n % 2) / 2) / parts) * TAU;
      list.push({ r0: r, r1: min(R, r + w), a, b: a + TAU / parts, tone: rnd(), high: rnd() });
    }
  }
  return list;
}
// 一塊石板的輪廓：邊不是直的，有的角缺了一塊
function outline({ r0, r1, a, b }, rnd) {
  const pad = 0.028,
    p = [],
    push = (r, t) => p.push([r + (rnd() - 0.5) * 0.045, t + ((rnd() - 0.5) * 0.045) / r]),
    na = pad / r0,
    n = max(2, Math.ceil(((b - a) * r1) / 0.45)),
    side = 3;
  for (let i = 0; i <= n; i++) push(r1 - pad, a + na + ((b - a - na * 2) * i) / n);
  for (let i = 1; i < side; i++) push(r1 - pad - ((r1 - r0 - pad * 2) * i) / side, b - na);
  for (let i = 0; i <= n; i++) push(r0 + pad, b - na - ((b - a - na * 2) * i) / n);
  for (let i = 1; i < side; i++) push(r0 + pad + ((r1 - r0 - pad * 2) * i) / side, a + na);
  const corners = [0, n, n + side, n * 2 + side];
  for (const c of corners)
    if (rnd() < 0.08) {
      const mid = [(r0 + r1) / 2, (a + b) / 2],
        k = 0.05 + rnd() * 0.07;
      p[c] = [p[c][0] + (mid[0] - p[c][0]) * k * 1.6, p[c][1] + (mid[1] - p[c][1]) * k * 1.6];
    }
  return p.map(([r, t]) => at(r, t));
}
const trace = (g, pts, close = true) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (close) g.closePath();
};
// 刻進石頭的線：下緣一道暗、上緣一道亮
function carve(g, draw, width, power) {
  for (const [dx, dy, color] of [
    [0.9, 1.2, `rgba(5,9,15,${0.62 * power})`],
    [-0.4, -0.6, `rgba(150,180,212,${0.42 * power})`],
  ]) {
    g.save();
    g.translate(dx, dy);
    g.strokeStyle = g.fillStyle = color;
    g.lineWidth = width;
    draw();
    g.restore();
  }
}
const circle = (g, r) => {
  g.beginPath();
  g.arc(M, M, M * squeeze(r), 0, TAU);
  g.stroke();
};
// 兩道環中間一圈花葉，左右交替斜著，和轉移門廣場同一種紋路（scene/plaza-inlay.mjs）。要放在一圈石板的正中間，壓到接縫會糊掉
function band(g, r, wide, n, power) {
  carve(g, () => [r - wide / 2, r + wide / 2].forEach(q => circle(g, q)), 1.5, power);
  const long = ((TAU * r) / n) * 0.44,
    half = wide * 0.17;
  carve(
    g,
    () => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU,
          lean = i % 2 ? 0.42 : -0.42,
          leaf = Array.from({ length: 17 }, (_, k) => {
            const t = (k / 16) * TAU,
              u = cos(t) * long,
              v = sin(t) * half * Math.sqrt(max(0, 1 - Math.abs(cos(t)) ** 2.6));
            return at(r + u * sin(lean) + v * cos(lean), a + (u * cos(lean) - v * sin(lean)) / r);
          });
        trace(g, leaf);
        g.fill();
      }
    },
    1,
    power * 0.8,
  );
}
// 中央的五瓣櫻：根窄、三分之二的地方最寬、瓣尖一個缺口，中間是花蕊
const PETAL = [
  [0.16, 0.05],
  [0.4, 0.3],
  [0.66, 0.5],
  [0.88, 0.46],
  [1, 0.2],
  [0.9, 0],
];
function blossom(g, size, power) {
  carve(
    g,
    () => {
      for (let i = 0; i < 5; i++) {
        const c = (i / 5) * TAU - PI / 2,
          half = side => PETAL.map(([r, a]) => at(size * r, c + a * side)),
          p = [...half(-1), ...half(1).slice(0, -1).reverse()],
          mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
          notch = PETAL.length - 1;
        // 控制點之間取中點連成弧，只有缺口是尖的
        g.beginPath();
        g.moveTo(...p[0]);
        for (let k = 1; k < p.length - 1; k++)
          if (k === notch) g.lineTo(...p[k]);
          else g.quadraticCurveTo(...p[k], ...(k + 1 === notch || k + 1 === p.length - 1 ? p[k + 1] : mid(p[k], p[k + 1])));
        g.lineTo(...p[p.length - 1]);
        g.stroke();
        for (const d of [-0.17, 0, 0.17]) {
          trace(g, [at(size * 0.17, c + d * 0.6), at(size * (d ? 0.4 : 0.5), c + d)], false);
          g.stroke();
          g.beginPath();
          g.arc(...at(size * (d ? 0.42 : 0.52), c + d), 2.2, 0, TAU);
          g.fill();
        }
      }
    },
    1.9,
    power,
  );
}
const speck = (g, x, y, a, b, turn) => {
  g.beginPath();
  g.ellipse(x, y, a, b, turn, 0, TAU);
  g.fill();
};

function paint(slabs, shapes, cracks, rnd, low) {
  const c = document.createElement('canvas'),
    rr = (a, b) => a + rnd() * (b - a);
  c.width = c.height = S;
  const g = c.getContext('2d');
  // 縫：底是暗的，填著霜與碎花瓣。石板蓋上去之後只剩縫裡看得到
  g.fillStyle = '#18202c';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = rnd() < 0.24 ? `rgba(150,118,138,${rr(0.15, 0.45)})` : `rgba(104,126,158,${rr(0.08, 0.36)})`;
    speck(g, rr(0, S), rr(0, S), rr(1.5, 6), rr(1, 3.5), rr(0, 3));
  }
  slabs.forEach((s, i) => {
    // 底色對齊原本的地板：同一個鏡頭量過，平均亮度差一成以內，招式的範圍才會一樣好認
    const v = (low ? 51 : 45) + s.tone * 20,
      tint = s.high - 0.5,
      mid = (s.r0 + s.r1) / 2,
      [x, y] = at(mid, (s.a + s.b) / 2),
      k = scale(mid),
      near = s.r0 < 17;
    trace(g, shapes[i]);
    g.fillStyle = `rgb(${(v + tint * 3) | 0},${(v + 8) | 0},${(v + 19 + tint * 3) | 0})`;
    g.fill();
    g.save();
    g.clip();
    // 中間踩得亮一點，靠縫的地方暗
    const f = g.createRadialGradient(x, y, k * 0.2, x, y, k * 1.5);
    f.addColorStop(0, 'rgba(140,166,204,.06)');
    f.addColorStop(0.55, 'rgba(110,135,175,.01)');
    f.addColorStop(1, 'rgba(6,9,16,.15)');
    g.fillStyle = f;
    g.fillRect(x - k * 2, y - k * 2, k * 4, k * 4);
    if (near) {
      for (let n = 0; n < 9; n++) {
        const px = x + rr(-1.2, 1.2) * k,
          py = y + rr(-0.8, 0.8) * k,
          q = rr(0.7, 2.6);
        g.fillStyle = 'rgba(8,12,19,.3)';
        speck(g, px, py, q, q * rr(0.5, 0.9), rr(0, 3));
        g.fillStyle = 'rgba(160,186,220,.13)';
        speck(g, px - q * 0.4, py - q * 0.5, q * 0.6, q * 0.4, 0);
      }
      // 劍劃過的刮痕
      for (let n = 0; n < 3; n++) {
        const t = rr(0, TAU),
          l = rr(0.2, 1.1) * k,
          px = x + rr(-1, 1) * k,
          py = y + rr(-0.7, 0.7) * k;
        g.strokeStyle = `rgba(158,184,218,${rr(0.05, 0.17)})`;
        g.lineWidth = rr(0.6, 1.5);
        g.beginPath();
        g.moveTo(px - cos(t) * l, py - sin(t) * l);
        g.quadraticCurveTo(px + rr(-3, 3), py + rr(-3, 3), px + cos(t) * l, py + sin(t) * l);
        g.stroke();
      }
    }
    // 邊：朝北的一側亮、另一側暗，看得出厚度
    for (const [dx, dy, color, w] of [
      [1, 1.3, 'rgba(140,168,204,.2)', 1.7],
      [-1, -1.3, 'rgba(4,7,12,.36)', 2.2],
    ]) {
      g.save();
      g.translate(dx, dy);
      trace(g, shapes[i]);
      g.strokeStyle = color;
      g.lineWidth = w;
      g.stroke();
      g.restore();
    }
    g.restore();
  });
  // 手機沒有即時疊的石板細紋（court-dress.mjs 的 WORN），先畫進來
  const grain = low && stones().slab;
  if (grain) {
    const t = document.createElement('canvas');
    t.width = t.height = 128;
    const q = t.getContext('2d');
    q.imageSmoothingQuality = 'high';
    q.drawImage(grain, 0, 0, 128, 128);
    g.save();
    g.globalCompositeOperation = 'overlay';
    g.globalAlpha = 0.46;
    g.fillStyle = g.createPattern(t, 'repeat');
    g.fillRect(0, 0, S, S);
    g.restore();
  }
  band(g, 12.9, 0.74, 48, 0.6);
  band(g, 26, 0.95, 84, 0.8); // 26 公尺是交戰區的界線
  carve(g, () => [4.15, 4.4].forEach(r => circle(g, r)), 1.6, 0.5);
  blossom(g, 3.7, 0.55);
  for (const q of cracks)
    for (const [dy, color, w] of [
      [1.1, 'rgba(132,158,194,.16)', 1.2],
      [0, 'rgba(8,12,19,.72)', 1.5],
    ]) {
      g.save();
      g.translate(0, dy);
      trace(g, q, false);
      g.strokeStyle = color;
      g.lineWidth = w;
      g.stroke();
      g.restore();
    }
  // 落花與霜：越外面越多，中央留乾淨
  for (let i = 0; i < 11000; i++) {
    const r = Math.pow(rnd(), 0.42) * 36.4,
      a = rr(0, TAU);
    if (r < 20 && rnd() < 0.7) continue;
    g.fillStyle = rnd() < 0.5 ? `rgba(196,158,174,${rr(0.18, 0.6)})` : `rgba(206,218,230,${rr(0.12, 0.42)})`;
    speck(g, ...at(r, a), rr(1, 3.4), rr(0.7, 1.9), rr(0, 3));
  }
  const f = g.createRadialGradient(M, M, M * squeeze(25), M, M, M * squeeze(36.4));
  f.addColorStop(0, 'rgba(188,170,188,0)');
  f.addColorStop(0.7, 'rgba(188,170,188,.22)');
  f.addColorStop(1, 'rgba(188,170,188,.6)');
  g.fillStyle = f;
  g.fillRect(0, 0, S, S);
  return c;
}
export function repave(o, low) {
  const m = o.material,
    rnd = lehmer(93480),
    rr = (a, b) => a + rnd() * (b - a),
    slabs = [{ r0: 0.05, r1: 1.1, a: 0, b: TAU, tone: 0.6, high: 0.6, disc: true }, ...layout(rnd)],
    shapes = slabs.map(s =>
      s.disc ? Array.from({ length: 28 }, (_, i) => at(1.07 + (rnd() - 0.5) * 0.03, (i / 28) * TAU)) : outline(s, rnd),
    ),
    // 裂縫：跨過好幾塊石板
    cracks = Array.from({ length: 30 }, () => {
      let r = rr(3, 34),
        a = rr(0, TAU),
        d = rr(0, TAU);
      return Array.from({ length: 12 }, () => {
        d += rr(-0.75, 0.75);
        r = max(1.4, min(36, r + cos(d) * 0.42));
        a += (sin(d) * 0.42) / r;
        return at(r, a);
      });
    }),
    texture = (canvas, like) => {
      const t = new THREE.CanvasTexture(canvas);
      t.colorSpace = like.colorSpace;
      t.anisotropy = like.anisotropy;
      return t;
    },
    old = [m.map, m.bumpMap];
  m.map = texture(paint(slabs, shapes, cracks, rnd, low), old[0]);
  m.bumpMap = null;
  for (const t of old) t?.dispose();

  // 圖是擠著放的，所以地板要分成一圈圈，每一圈對到圖上該去的地方。
  // 最外面多鋪一圈到根壁底下（圖沿用邊緣的，反正有霜蓋著）：原本差兩公尺，登場時她身後是一條平平的黑帶
  const rings = [0, 1.1, 2.65, 4.2, 6, 8, 10, 12.5, 15, 18, 21, 24, 27, 30, 33, R, 39.4],
    sides = 96,
    P = [],
    N = [],
    U = [],
    I = [];
  rings.forEach((r, i) => {
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * TAU,
        [x, y] = at(min(r, R), a);
      P.push(cos(a) * r, 0, sin(a) * r);
      N.push(0, 1, 0);
      U.push(x / S, 1 - y / S);
      if (i && j < sides) {
        const k = i * (sides + 1) + j,
          q = k - sides - 1;
        if (i > 1) I.push(q, q + 1, k);
        I.push(q + 1, k + 1, k);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  o.geometry.dispose();
  o.geometry = g;
  o.name = 'court-floor';
}
