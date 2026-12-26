// Small helpers for drawn textures · MIT · AI-assisted · @5000user5000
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

// The wheel of glass in the plaza floor and over the west door: twelve hours, twelve people on their knees, twelve bells.
export function roseWindow() {
  const random = randomSource(1968), { PI, sin, cos } = Math, TAU = PI * 2;
  return canvasMap(1024, (g, size) => {
    const C = size / 2; g.translate(C, C); g.lineJoin = g.lineCap = 'round';
    const lead = '#080a10', shade = ([h, s, l], k = 1) => `hsl(${h + (random() - 0.5) * 12} ${s + (random() - 0.5) * 12}% ${Math.max(3, l * k + (random() - 0.5) * 13)}%)`;
    const blue = [216, 74, 38], deep = [226, 66, 25], ruby = [356, 68, 38], gold = [40, 78, 60], moss = [150, 34, 36], pale = [46, 46, 82], sky = [204, 56, 58], plum = [286, 30, 34];
    // Fill a shape with little panes: a lattice of diamonds, each its own piece of glass, leaded together.
    function glaze(shape, tone, step, turn = 0, edge = 5) {
      g.save(); shape(); g.clip(); g.rotate(turn); g.lineWidth = 1.7; g.strokeStyle = lead;
      for (let i = -C; i < C; i += step) for (let k = -C; k < C; k += step * 1.5) for (const o of [0, 1]) {
        const x = i + o * step / 2, y = k + o * step * 0.75; g.beginPath(); g.moveTo(x, y - step * 0.75); g.lineTo(x + step / 2, y); g.lineTo(x, y + step * 0.75); g.lineTo(x - step / 2, y); g.closePath(); g.fillStyle = shade(tone); g.fill(); g.stroke();
      }
      g.restore(); shape(); g.lineWidth = edge; g.strokeStyle = lead; g.stroke();
    }
    const solid = (shape, tone, edge = 3) => { shape(); g.fillStyle = shade(tone); g.fill(); g.lineWidth = edge; g.strokeStyle = lead; g.stroke(); };
    const disc = (x, y, r) => () => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
    const wedge = (r0, r1, a, e) => () => { g.beginPath(); g.arc(0, 0, r1, a, e); g.arc(0, 0, r0, e, a, true); g.closePath(); };
    g.fillStyle = lead; g.fillRect(-C, -C, size, size);
    for (let i = 0; i < 72; i++) solid(wedge(478, 508, i * TAU / 72, (i + 1) * TAU / 72), i % 3 ? i % 6 < 3 ? blue : deep : gold, 3);
    for (let i = 0; i < 48; i++) solid(wedge(462, 477, i * TAU / 48, (i + 1) * TAU / 48), i % 2 ? pale : ruby, 2);
    for (let i = 0; i < 24; i++) { const a = i * TAU / 24, e = a + TAU / 24; glaze(wedge(352, 460, a + 0.012, e - 0.012), i % 2 ? deep : ruby, 17, a, 7); const m = a + TAU / 48, x = cos(m) * 408, y = sin(m) * 408; glaze(disc(x, y, 30), i % 2 ? sky : gold, 9, m, 5); solid(disc(x, y, 11), i % 2 ? pale : ruby, 3); }
    for (let i = 0; i < 12; i++) {
      g.save(); g.rotate(i * TAU / 12);
      // One light of the wheel, pointing outward, and somebody in it who is waiting.
      const light = () => { g.beginPath(); g.moveTo(-26, -98); g.lineTo(-62, -262); g.bezierCurveTo(-66, -312, -34, -338, 0, -346); g.bezierCurveTo(34, -338, 66, -312, 62, -262); g.lineTo(26, -98); g.closePath(); };
      glaze(light, i % 2 ? blue : [222, 70, 30], 13, 0, 9);
      g.save(); light(); g.clip(); const robe = [ruby, moss, plum, gold, ruby, sky, moss, ruby, gold, plum, moss, ruby][i];
      solid(() => { g.beginPath(); g.moveTo(-60, -170); g.lineTo(60, -170); g.lineTo(60, -156); g.lineTo(-60, -156); g.closePath(); }, gold, 2); solid(() => { g.beginPath(); g.moveTo(-60, -155); g.lineTo(60, -155); g.lineTo(40, -90); g.lineTo(-40, -90); g.closePath(); }, deep, 2);
      solid(disc(4, -266, 23), gold, 3); solid(disc(4, -264, 12.5), pale, 2.4);
      const cloak = () => { g.beginPath(); g.moveTo(-3, -252); g.bezierCurveTo(-30, -240, -36, -206, -44, -172); g.lineTo(38, -172); g.bezierCurveTo(34, -196, 26, -222, 12, -250); g.closePath(); };
      glaze(cloak, robe, 11, 0.4, 4); g.lineWidth = 2.4; g.strokeStyle = lead; for (const u of [-22, -4, 14]) { g.beginPath(); g.moveTo(u * 0.3, -236); g.quadraticCurveTo(u * 0.9, -204, u * 1.3, -173); g.stroke(); }
      solid(() => { g.beginPath(); g.moveTo(14, -232); g.lineTo(34, -222); g.lineTo(38, -230); g.lineTo(20, -244); g.closePath(); }, pale, 2.4); g.restore();
      // Between the lights, a bell.
      g.rotate(TAU / 24); glaze(disc(0, -306, 31), ruby, 10, 0.3, 7); solid(() => { g.beginPath(); g.moveTo(-15, -292); g.quadraticCurveTo(-9, -300, -8, -315); g.quadraticCurveTo(0, -327, 8, -315); g.quadraticCurveTo(9, -300, 15, -292); g.closePath(); }, gold, 3);
      glaze(() => { g.beginPath(); g.moveTo(0, -262); g.lineTo(22, -240); g.lineTo(7, -112); g.lineTo(-7, -112); g.lineTo(-22, -240); g.closePath(); }, sky, 10, 0, 6); g.restore();
    }
    // The middle: a flame with twelve rays, and nobody tending it.
    for (let i = 0; i < 24; i++) solid(wedge(74, 92, i * TAU / 24, (i + 1) * TAU / 24), i % 2 ? gold : blue, 3);
    glaze(disc(0, 0, 73), deep, 12, 0, 6); for (let i = 0; i < 12; i++) { const a = i * TAU / 12, r = i % 3 ? 46 : 66; solid(() => { g.beginPath(); g.moveTo(sin(a) * r, -cos(a) * r); g.lineTo(sin(a + 0.24) * 24, -cos(a + 0.24) * 24); g.lineTo(sin(a - 0.24) * 24, -cos(a - 0.24) * 24); g.closePath(); }, gold, 2.6); }
    solid(disc(0, 0, 25), pale, 4); solid(disc(0, 0, 12), [30, 90, 62], 2.4);
    // Uneven glass, soot along the leads, and where something heavy once fell on it.
    for (let i = 0; i < 9000; i++) { g.fillStyle = random() > 0.55 ? '#fff0cc12' : '#04060d1f'; const a = random() * TAU, r = Math.sqrt(random()) * C; g.fillRect(cos(a) * r, sin(a) * r, 2 + random() * 9, 1 + random() * 2.4); }
    const rim = g.createRadialGradient(0, 0, C * 0.4, 0, 0, C); rim.addColorStop(0, '#0000'); rim.addColorStop(1, '#0208149a'); g.fillStyle = rim; g.fillRect(-C, -C, size, size);
    const [hx, hy] = [148, 96]; g.strokeStyle = '#05070c';
    for (let i = 0; i < 13; i++) { let a = i * TAU / 13 + random() * 0.4, x = hx, y = hy; const long = 3 + random() * 9; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < long; k++) { a += (random() - 0.5) * 0.7; const d = 16 + random() * 30; x += cos(a) * d; y += sin(a) * d; g.lineTo(x, y); } g.lineWidth = 1.2 + random() * 2.6; g.stroke(); }
  });
}
