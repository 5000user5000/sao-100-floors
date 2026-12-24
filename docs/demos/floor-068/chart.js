// The map: ink on paper, drawn from the same plan the masons built from. It shows what you have walked · MIT · AI-assisted · @5000user5000
import { city } from './level/index.js';
import { zones, fires } from './areas.js';
import { areas } from './lore.js';
import { t } from './words.js';

const { PI, sin, cos, min, max, abs, floor } = Math;
export const layers = {
  above: { name: t('高處', 'Above'), zones: ['leads', 'works', 'crown', 'hand', 'moon'] },
  city: { name: t('城', 'The city'), zones: ['hearth', 'square', 'foundling', 'ridge', 'tower', 'lanes', 'yard', 'bridge', 'court', 'wardens', 'watch', 'rest'] },
  below: { name: t('地下', 'Below'), zones: ['conduit', 'chapel', 'registry', 'names', 'edge'] },
};
export const layerOf = quarter => Object.keys(layers).find(id => layers[id].zones.includes(quarter)) ?? 'city';
// Where each name is written, when the middle of the quarter will not do.
const written = { hearth: [0, 65], square: [0, 12], foundling: [56, 22], ridge: [86, -24], tower: [46, -49], lanes: [-52, 22], yard: [-54, 57], bridge: [13, -58], court: [0, -99], wardens: [53, -137], watch: [0, -114], rest: [0, -181], leads: [26, -150], works: [5, -108], crown: [-9, -130], hand: [12, -92], moon: [0, -171], conduit: [-41, 0], chapel: [0, 10], registry: [-48, -27], names: [-20, 53], edge: [50, 8.6] };

const inside = (z, x, y, zz, pad) => x > z.r[0] - pad && x < z.r[2] + pad && zz > z.r[1] - pad && zz < z.r[3] + pad && y > z.y[0] - 0.6 && y < z.y[1] + 0.2;
const held = new Map();
// Everything that belongs to one quarter, floors from the lowest up.
function belongings(id) {
  if (!held.has(id)) {
    const z = zones[id], floors = city.floors.filter(f => inside(z, f.x, max(f.y0, f.y1) - 0.1, f.z, 1.2) && (f.hx ?? f.r1) > 0.3).sort((a, b) => max(a.y0, a.y1) - max(b.y0, b.y1));
    held.set(id, { floors, solids: city.solids.filter(s => !s.low && !s.foes && !s.gate && s.y1 - s.y0 > 1.3 && inside(z, s.x, min(s.y1, max(s.y0, z.y[0])) + 0.1, s.z, 1.4)) });
  }
  return held.get(id);
}
const bounds = Object.fromEntries(Object.entries(layers).map(([id, l]) => { const r = l.zones.map(z => zones[z].r); return [id, [min(...r.map(k => k[0])) - 7, min(...r.map(k => k[1])) - 7, max(...r.map(k => k[2])) + 7, max(...r.map(k => k[3])) + 7]]; }));

const INK = '#2d2118', RED = '#8f2418', BLUE = '#2f5470';
export function drawChart(canvas, { layer = 'city', state, level, pos, yaw = 0, quarter }) {
  const W = canvas.width, H = canvas.height, g = canvas.getContext('2d'), [x0, z0, x1, z1] = bounds[layer], k = min(W / (x1 - x0), H / (z1 - z0)), ox = (W - (x1 - x0) * k) / 2, oy = (H - (z1 - z0) * k) / 2;
  const X = x => ox + (x - x0) * k, Y = z => oy + (z - z0) * k, u = W / 620;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  const paper = g.createRadialGradient(W / 2, H / 2, W * 0.1, W / 2, H / 2, H * 0.66); paper.addColorStop(0, '#d2c29c'); paper.addColorStop(0.7, '#bba982'); paper.addColorStop(1, '#8c7958'); g.fillStyle = paper; g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.07; for (let i = 0; i < 700; i++) { g.fillStyle = i % 2 ? '#3a2c1c' : '#f7edd2'; g.fillRect(i * 97.3 % W, (i * 57.7 + i * i % 41) % H, (2 + i % 34) * u, u); } g.globalAlpha = 1;
  // Damp has got in at the edges, and somebody has folded it in four.
  g.strokeStyle = '#4b382433'; g.lineWidth = 1.4 * u; for (const [a, b, c, d] of [[W / 2, 0, W / 2, H], [0, H / 2, W, H / 2]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }

  const quad = (o, grow = 0) => { const hx = o.hx + grow, hz = o.hz + grow; g.beginPath(); for (const [i, [a, b]] of [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].entries()) { const x = X(o.x + a * o.c + b * o.s), y = Y(o.z - a * o.s + b * o.c); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); };
  const round = (o, r) => { g.beginPath(); g.arc(X(o.x), Y(o.z), max(0.5, r * k), 0, 7); };
  const trace = (o, grow) => o.r1 != null ? round(o, o.r1 + (grow ?? 0)) : o.r != null ? round(o, o.r + (grow ?? 0)) : quad(o, grow);
  const seen = layers[layer].zones.filter(id => level(id) !== 'hidden');
  // A stain of ink first, so that rooms read as one shape; then the paper is scraped back inside.
  for (const id of seen) if (level(id) === 'visited') { g.fillStyle = INK; g.globalAlpha = 0.16; for (const f of belongings(id).floors) { trace(f, 1.5); g.fill(); } g.globalAlpha = 0.9; for (const f of belongings(id).floors) { trace(f, 0.42); g.fill(); } g.globalAlpha = 1; }
  for (const id of seen) {
    const { floors, solids } = belongings(id), full = level(id) === 'visited', [low, high] = zones[id].y, here = id === quarter;
    if (!full) { g.setLineDash([4 * u, 4 * u]); g.strokeStyle = '#5b472f'; g.lineWidth = 1.1 * u; g.globalAlpha = 0.6; for (const f of floors) { trace(f); g.stroke(); } g.setLineDash([]); g.globalAlpha = 1; continue; }
    for (const f of floors) {
      const h = (max(f.y0, f.y1) - low) / (high - low), l = 70 + 14 * h; g.fillStyle = `hsl(41 ${here ? 52 : 34}% ${here ? l + 4 : l}%)`; trace(f); g.fill();
      if (f.y0 === f.y1 || f.r1 != null || f.roof) continue;
      // Steps: a rung for every tread that would still be legible.
      g.save(); quad(f); g.clip(); g.strokeStyle = INK; g.globalAlpha = 0.5; g.lineWidth = 0.9 * u; const n = max(3, min(26, floor(f.hz * 2 * k / (3.4 * u)))); g.beginPath();
      for (let i = 1; i < n; i++) { const b = f.hz * (i / n * 2 - 1); g.moveTo(X(f.x - f.hx * f.c + b * f.s), Y(f.z + f.hx * f.s + b * f.c)); g.lineTo(X(f.x + f.hx * f.c + b * f.s), Y(f.z - f.hx * f.s + b * f.c)); } g.stroke(); g.restore();
    }
    g.fillStyle = INK; for (const s of solids) { trace(s); g.globalAlpha = s.y1 - s.y0 > 2.4 ? 0.88 : 0.45; g.fill(); } g.globalAlpha = 1;
  }
  const known = p => seen.some(id => level(id) === 'visited' && inside(zones[id], p[0], p[1], p[2], 1.6));
  // Ways up and down, in blue: rides as a ring, ladders as rungs.
  g.strokeStyle = BLUE; g.fillStyle = BLUE; g.lineWidth = 2 * u;
  for (const l of city.lifts) if (l.stops.some(y => known([l.at[0], y + 0.4, l.at[1]]))) { const works = !l.needs || state[l.needs], r = max(1.6, l.r ?? l.size[0] / 2) * k; g.globalAlpha = works ? 1 : 0.4; g.beginPath(); g.arc(X(l.at[0]), Y(l.at[1]), r, 0, 7); g.stroke(); g.beginPath(); for (const s of [-1, 1]) { g.moveTo(X(l.at[0]) - r * 0.45, Y(l.at[1]) + s * r * 0.14); g.lineTo(X(l.at[0]), Y(l.at[1]) + s * r * 0.62); g.lineTo(X(l.at[0]) + r * 0.45, Y(l.at[1]) + s * r * 0.14); } g.fill(); g.globalAlpha = 1; }
  for (const l of city.ladders) if (known([l.x, l.y0 + 0.5, l.z]) || known([l.x, l.y1 + 0.5, l.z])) { g.beginPath(); for (let i = -2; i <= 2; i++) { g.moveTo(X(l.x) - 4 * u, Y(l.z) + i * 3 * u); g.lineTo(X(l.x) + 4 * u, Y(l.z) + i * 3 * u); } g.stroke(); }
  const flame = (x, y, s) => { g.beginPath(); g.moveTo(x, y - 9 * s); g.bezierCurveTo(x + 8 * s, y - 1 * s, x + 6 * s, y + 7 * s, x, y + 7 * s); g.bezierCurveTo(x - 6 * s, y + 7 * s, x - 8 * s, y - 1 * s, x, y - 9 * s); g.fill(); };
  for (const f of Object.values(fires)) if (known([f.at[0], f.at[1] + 0.4, f.at[2]])) { const on = !f.flag || state[f.flag]; g.fillStyle = on ? '#b3431c' : '#5b4a38'; flame(X(f.at[0]), Y(f.at[2]), (on ? 1.05 : 0.8) * u); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${17 * u}px serif`;
  for (const [id, at] of [['birth', [46, 42.4, -36]], ['rest', [6.2, -39.6, 42.6]]]) if (layers[layer].zones.includes(id === 'birth' ? 'tower' : 'names') && known(at)) { g.fillStyle = state['f068_bell_' + id] ? RED : INK; g.fillText(state['f068_bell_' + id] ? '◆' : '◇', X(at[0]), Y(at[2])); }

  g.font = `600 ${14.5 * u}px "Noto Serif TC", "Songti TC", PMingLiU, serif`; g.lineJoin = 'round';
  for (const id of seen) { const [x, z] = written[id] ?? [(zones[id].r[0] + zones[id].r[2]) / 2, (zones[id].r[1] + zones[id].r[3]) / 2], px = max(58 * u, min(W - 58 * u, X(x))), py = max(14 * u, min(H - 14 * u, Y(z))); g.strokeStyle = '#d9caa4e6'; g.lineWidth = 5 * u; g.strokeText(areas[id], px, py); g.fillStyle = level(id) === 'visited' ? id === quarter ? RED : INK : '#6e5b41'; g.fillText(areas[id], px, py); }
  if (!seen.length) { g.fillStyle = '#5b472f'; g.fillText(t('還沒有走到過', 'You have not been there yet'), W / 2, H / 2); }

  const lost = state.lost; if (lost && known([lost.at[0], lost.at[1] + 0.4, lost.at[2]])) { g.strokeStyle = RED; g.lineWidth = 3 * u; const x = X(lost.at[0]), y = Y(lost.at[2]), s = 6 * u; g.beginPath(); g.moveTo(x - s, y - s); g.lineTo(x + s, y + s); g.moveTo(x + s, y - s); g.lineTo(x - s, y + s); g.stroke(); }
  if (layerOf(quarter) === layer) {
    g.save(); g.translate(X(pos.x), Y(pos.z)); g.rotate(-yaw); g.fillStyle = RED; g.strokeStyle = '#f5e9cb'; g.lineWidth = 1.8 * u; g.beginPath(); g.moveTo(0, -11 * u); g.lineTo(7.5 * u, 8 * u); g.lineTo(0, 4 * u); g.lineTo(-7.5 * u, 8 * u); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  // North, and a rule of thirty paces.
  g.fillStyle = g.strokeStyle = INK; g.lineWidth = 1.5 * u; g.beginPath(); g.moveTo(W - 26 * u, 52 * u); g.lineTo(W - 26 * u, 24 * u); g.lineTo(W - 31 * u, 33 * u); g.moveTo(W - 26 * u, 24 * u); g.lineTo(W - 21 * u, 33 * u); g.stroke(); g.font = `${12 * u}px serif`; g.fillText(t('北', 'N'), W - 26 * u, 63 * u);
  const long = 30 * k; g.beginPath(); g.moveTo(18 * u, H - 20 * u); g.lineTo(18 * u + long, H - 20 * u); for (const s of [0, 0.5, 1]) { g.moveTo(18 * u + long * s, H - 24 * u); g.lineTo(18 * u + long * s, H - 16 * u); } g.stroke(); g.textAlign = 'left'; g.fillText('30 m', 18 * u + long + 7 * u, H - 20 * u);
  void abs; void PI; void sin; void cos;
}
