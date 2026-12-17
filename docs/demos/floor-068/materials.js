// Original procedural masonry and leaded glass · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';

export function randomSource(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

export function canvasMap(size, paint, color = true) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  paint(canvas.getContext('2d'), size);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function stoneSurface() {
  const random = randomSource(68);
  const bumpMap = canvasMap(512, (ctx, size) => {
    ctx.fillStyle = '#888';
    ctx.fillRect(0, 0, size, size);
    for (let cell = 64; cell >= 1; cell /= 2) {
      const layer = document.createElement('canvas');
      layer.width = layer.height = size / cell;
      const brush = layer.getContext('2d');
      for (let x = 0; x < layer.width; x++) {
        for (let y = 0; y < layer.height; y++) {
          brush.fillStyle = 'hsl(0,0%,' + random() * 100 + '%)';
          brush.fillRect(x, y, 1, 1);
        }
      }
      ctx.globalAlpha = cell === 1 ? 0.26 : 0.32;
      ctx.drawImage(layer, 0, 0, size, size);
    }
    ctx.strokeStyle = '#303030';
    for (let i = 0; i < 20; i++) {
      let x = random() * size;
      let y = random() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 10; j++) {
        x += random() * 13;
        y += random() * 17 - 6;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = '#202020';
    ctx.lineWidth = 6;
    ctx.strokeRect(0, 0, size, size);
  }, false);
  const map = bumpMap.clone();
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  return new T.MeshStandardMaterial({ map, bumpMap, bumpScale: 0.055, roughness: 0.9 });
}

export function roseWindow() {
  const random = randomSource(19);
  return canvasMap(1024, (g, size) => {
    g.translate(size / 2, size / 2);
    g.fillStyle = '#132237';
    g.fillRect(-512, -512, size, size);
    const blue = ['#184b7b', '#479eb2', '#205596', '#1b365f', '#4987ae', '#77cbce'];
    const gold = ['#f3bb65', '#b96737', '#efdb9a'];
    function lead(fill, width = 6) {
      g.fillStyle = fill;
      g.fill();
      g.strokeStyle = '#172239';
      g.lineWidth = width;
      g.stroke();
    }
    for (const [radius, count, palette] of [[503, 96, gold], [476, 48, blue], [417, 48, gold], [394, 24, blue]]) {
      const step = 2 * Math.PI / count;
      for (let i = 0; i < count; i++) {
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, radius, 0, step);
        g.closePath();
        lead(palette[Math.floor(random() * palette.length)]);
        g.rotate(step);
      }
    }
    for (let i = 0; i < 12; i++) {
      for (const [r, width, tint] of [[398, 103, '#f1c481'], [375, 87, blue[i % 3]], [303, 52, '#76cbd8'], [252, 29, '#143f74']]) {
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(220, -width, r - 48, -width, r, 0);
        g.bezierCurveTo(r - 48, width, 220, width, 0, 0);
        lead(tint);
      }
      g.beginPath();
      g.arc(444, 0, 21, 0, 2 * Math.PI);
      lead('#e8cb89');
      g.rotate(Math.PI / 6);
    }
    for (const [r, color] of [[119, '#e4bc77'], [99, '#237388'], [66, '#1d3552'], [41, '#ffe39c']]) {
      g.beginPath();
      g.arc(0, 0, r, 0, 2 * Math.PI);
      lead(color);
    }
    for (let i = 0; i < 18000; i++) {
      g.fillStyle = random() > 0.5 ? '#fce1a82b' : '#16263626';
      g.fillRect(random() * size - 512, random() * size - 512, random() * 6, 2);
    }
  });
}

export function skyMap() {
  return canvasMap(1024, (g, size) => {
    const gradient = g.createLinearGradient(0, 0, 0, size);
    for (const [stop, color] of [[0,'#172339'],[0.33,'#434663'],[0.45,'#c6716c'],[0.5,'#ffb987'],[0.56,'#c38883'],[0.7,'#4a526d'],[1,'#212940']]) {
      gradient.addColorStop(stop, color);
    }
    g.fillStyle = gradient;
    g.fillRect(0, 0, size, size);
    const random = randomSource(51);
    for (let i = 0; i < 400; i++) {
      g.fillStyle = i % 2 ? '#673f5212' : '#ffe2ad12';
      g.beginPath();
      g.ellipse(random() * size, 350 + random() * 170, random() * 120, random() * 4, 0, 0, 2 * Math.PI);
      g.fill();
    }
  });
}
