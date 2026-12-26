// The map: ink on paper, drawn from the same plan the masons built from. It shows what you have walked · MIT · AI-assisted · @5000user5000
import { city } from './level/index.js';
import { span } from './level/north.js';
import { zones, fires } from './areas.js';
import { areas } from './lore.js';
import { t } from './words.js';
import { liftRevealed } from './progress.js';

const { min, max, floor } = Math;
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
// Fit the paper to the places the player knows, not the unexplored extent of the city.
function extent(seen) {
  const r = seen.map(id => zones[id].r);
  return [min(...r.map(k => k[0])) - 7, min(...r.map(k => k[1])) - 7,
    max(...r.map(k => k[2])) + 7, max(...r.map(k => k[3])) + 7];
}

const clamp = (x, a, b) => max(a, min(x, b));
const INK = '#2d2118', RED = '#8f2418', BLUE = '#2f5470';
export function drawChart(canvas, { layer = 'city', state, level, pos, yaw = 0, quarter, bridgeDown }, view = { zoom: 1, x: 0, y: 0 }) {
  const W = canvas.clientWidth, H = canvas.clientHeight;
  if (W <= 18 || H <= 24) return;
  // All coordinates below are CSS pixels. Device scale only affects the backing store.
  const density = min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(W * density)) canvas.width = Math.round(W * density);
  if (canvas.height !== Math.round(H * density)) canvas.height = Math.round(H * density);
  const g = canvas.getContext('2d');
  g.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.textAlign = 'center'; g.lineJoin = 'miter';
  const seen = layers[layer].zones.filter(id => level(id) !== 'hidden');
  const [x0, z0, x1, z1] = extent(seen.length ? seen : layers[layer].zones);
  const k = min((W - 18) / (x1 - x0), (H - 24) / (z1 - z0)) * view.zoom;
  const dx = max(0, ((x1 - x0) * k - W) / 2), dy = max(0, ((z1 - z0) * k - H) / 2);
  view.x = clamp(view.x, -dx, dx); view.y = clamp(view.y, -dy, dy);
  const X = x => W / 2 + view.x + (x - (x0 + x1) / 2) * k;
  const Y = z => H / 2 + view.y + (z - (z0 + z1) / 2) * k;
  const paper = g.createRadialGradient(W / 2, H / 2, W * 0.1, W / 2, H / 2, max(W, H) * 0.66); paper.addColorStop(0, '#d2c29c'); paper.addColorStop(0.7, '#bba982'); paper.addColorStop(1, '#8c7958'); g.fillStyle = paper; g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.07; for (let i = 0; i < 700; i++) { g.fillStyle = i % 2 ? '#3a2c1c' : '#f7edd2'; g.fillRect(i * 97.3 % W, (i * 57.7 + i * i % 41) % H, 2 + i % 34, 1); } g.globalAlpha = 1;
  // Damp has got in at the edges, and somebody has folded it in four.
  g.strokeStyle = '#4b382433'; g.lineWidth = 1.4; for (const [a, b, c, d] of [[W / 2, 0, W / 2, H], [0, H / 2, W, H / 2]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }

  const quad = (o, grow = 0) => { const hx = o.hx + grow, hz = o.hz + grow; g.beginPath(); for (const [i, [a, b]] of [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].entries()) { const x = X(o.x + a * o.c + b * o.s), y = Y(o.z - a * o.s + b * o.c); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); };
  const round = (o, r) => { g.beginPath(); g.arc(X(o.x), Y(o.z), max(0.5, r * k), 0, 7); };
  const trace = (o, grow) => o.r1 != null ? round(o, o.r1 + (grow ?? 0)) : o.r != null ? round(o, o.r + (grow ?? 0)) : quad(o, grow);
  // A stain of ink first, so that rooms read as one shape; then the paper is scraped back inside.
  for (const id of seen) if (level(id) === 'visited') { g.fillStyle = INK; g.globalAlpha = 0.16; for (const f of belongings(id).floors) { trace(f, 1.5); g.fill(); } g.globalAlpha = 0.9; for (const f of belongings(id).floors) { trace(f, 0.42); g.fill(); } g.globalAlpha = 1; }
  for (const id of seen) {
    const { floors, solids } = belongings(id), full = level(id) === 'visited', [low, high] = zones[id].y, here = id === quarter;
    if (!full) { g.setLineDash([4, 4]); g.strokeStyle = '#5b472f'; g.lineWidth = 1.1; g.globalAlpha = 0.6; for (const f of floors) { trace(f); g.stroke(); } g.setLineDash([]); g.globalAlpha = 1; continue; }
    for (const f of floors) {
      const h = (max(f.y0, f.y1) - low) / (high - low), l = 70 + 14 * h; g.fillStyle = `hsl(41 ${here ? 52 : 34}% ${here ? l + 4 : l}%)`; trace(f); g.fill();
      if (f.y0 === f.y1 || f.r1 != null || f.roof) continue;
      // Steps: a rung for every tread that would still be legible.
      g.save(); quad(f); g.clip(); g.strokeStyle = INK; g.globalAlpha = 0.5; g.lineWidth = 0.9; const n = max(3, min(26, floor(f.hz * 2 * k / 3.4))); g.beginPath();
      for (let i = 1; i < n; i++) { const b = f.hz * (i / n * 2 - 1); g.moveTo(X(f.x - f.hx * f.c + b * f.s), Y(f.z + f.hx * f.s + b * f.c)); g.lineTo(X(f.x + f.hx * f.c + b * f.s), Y(f.z - f.hx * f.s + b * f.c)); } g.stroke(); g.restore();
    }
    g.fillStyle = INK; for (const s of solids) { trace(s); g.globalAlpha = s.y1 - s.y0 > 2.4 ? 0.88 : 0.45; g.fill(); } g.globalAlpha = 1;
  }
  // The leaf of the bridge is a moving platform, absent from the fixed floor plan.
  if (bridgeDown && seen.includes('bridge') && level('bridge') === 'visited') {
    const left = X(-span.half), top = Y(span.hinge), width = 2 * span.half * k, height = (span.gap - span.hinge) * k;
    g.fillStyle = '#ddc596'; g.fillRect(left, top, width, height);
    g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(left, top, width, height);
  }
  const known = p => seen.some(id => level(id) === 'visited' && inside(zones[id], p[0], p[1], p[2], 1.6));
  // Ways up and down, in blue: rides as a ring, ladders as rungs.
  g.strokeStyle = BLUE; g.fillStyle = BLUE; g.lineWidth = 2;
  for (const l of city.lifts) if (liftRevealed(l, state) && l.stops.some(y => known([l.at[0], y + 0.4, l.at[1]]))) { const works = !l.needs || state[l.needs], r = max(1.6, l.r ?? l.size[0] / 2) * k; g.globalAlpha = works ? 1 : 0.4; g.beginPath(); g.arc(X(l.at[0]), Y(l.at[1]), r, 0, 7); g.stroke(); g.beginPath(); for (const s of [-1, 1]) { g.moveTo(X(l.at[0]) - r * 0.45, Y(l.at[1]) + s * r * 0.14); g.lineTo(X(l.at[0]), Y(l.at[1]) + s * r * 0.62); g.lineTo(X(l.at[0]) + r * 0.45, Y(l.at[1]) + s * r * 0.14); } g.fill(); g.globalAlpha = 1; }
  for (const l of city.ladders) if (known([l.x, l.y0 + 0.5, l.z]) || known([l.x, l.y1 + 0.5, l.z])) { g.beginPath(); for (let i = -2; i <= 2; i++) { g.moveTo(X(l.x) - 4, Y(l.z) + i * 3); g.lineTo(X(l.x) + 4, Y(l.z) + i * 3); } g.stroke(); }
  const flame = (x, y, s) => { g.beginPath(); g.moveTo(x, y - 9 * s); g.bezierCurveTo(x + 8 * s, y - 1 * s, x + 6 * s, y + 7 * s, x, y + 7 * s); g.bezierCurveTo(x - 6 * s, y + 7 * s, x - 8 * s, y - 1 * s, x, y - 9 * s); g.fill(); };
  for (const f of Object.values(fires)) if (known([f.at[0], f.at[1] + 0.4, f.at[2]])) { const on = !f.flag || state[f.flag]; g.fillStyle = on ? '#b3431c' : '#5b4a38'; flame(X(f.at[0]), Y(f.at[2]), (on ? 1.05 : 0.8)); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '17px serif';
  for (const [id, at] of [['birth', [46, 42.4, -36]], ['rest', [6.2, -39.6, 42.6]]]) if (layers[layer].zones.includes(id === 'birth' ? 'tower' : 'names') && known(at)) { g.fillStyle = state['f068_bell_' + id] ? RED : INK; g.fillText(state['f068_bell_' + id] ? '◆' : '◇', X(at[0]), Y(at[2])); }

  const metres = [50, 30, 20, 10, 5, 2, 1].find(n => n * k < min(W * 0.22, 90)) ?? 1;
  const long = metres * k;
  const taken = [[W - 40, 0, W, 60], [0, H - 30, long + 64, H]];
  const lost = state.lost;
  const showLost = lost && known([lost.at[0], lost.at[1] + 0.4, lost.at[2]]);
  function reserve(x, z, r) { taken.push([X(x) - r, Y(z) - r, X(x) + r, Y(z) + r]); }
  if (showLost) reserve(lost.at[0], lost.at[2], 9);
  if (layerOf(quarter) === layer) {
    reserve(pos.x, pos.z, 13);
    view.player = [X(pos.x) - W / 2, Y(pos.z) - H / 2];
  }

  // Wide screens leave margins beside the long north–south route. Put the names
  // there with short leader lines, keeping the roads and map symbols in view.
  g.font = W < 320 ? '600 14px system-ui, sans-serif' : '600 15px "Noto Serif TC", "Songti TC", PMingLiU, serif';
  g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#f7ebcc';
  const labels = [];
  function label(id, px, py, ax, ay) {
    if (ax != null) {
      g.save(); g.strokeStyle = '#523719ab'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(px, py); g.stroke(); g.restore();
    }
    labels.push({ id, px, py });
  }
  const margin = X(x0);
  if (layer === 'city' && margin >= 195 && view.zoom === 1 && seen.length > 3 && H >= 164) {
    const left = ['watch', 'court', 'bridge', 'square', 'lanes', 'yard'];
    for (const side of [-1, 1]) {
      const column = seen.filter(id => left.includes(id) === (side < 0)).sort((a, b) => written[a][1] - written[b][1]);
      let last = -9;
      column.forEach((id, i) => {
        const [x1, z1, x2, z2] = zones[id].r;
        const y = Y((z1 + z2) / 2), width = g.measureText(areas[id]).width;
        const py = clamp(y, last + 22, H - 39 - 22 * (column.length - 1 - i));
        const px = W / 2 + side * (W / 2 - margin + 6 + width / 2);
        label(id, px, py, X((x1 + x2) / 2), y);
        last = py;
      });
    }
  } else {
    // Give the current place first choice. Do not clamp off-screen districts to the edges.
    for (const id of seen.sort((a, b) => Number(b === quarter) - Number(a === quarter))) {
      const [x, z] = written[id], ax = X(x), ay = Y(z);
      if (ax < 0 || ay < 0 || ax > W || ay > H) continue;
      const half = g.measureText(areas[id]).width / 2 + 4;
      const toward = ax < W / 2 ? -1 : 1;
      const columns = [ax, ax + toward * (half + 12), ax - toward * (half + 12), half, W - half];
      let placed = false;
      for (let d = 0; d <= 72 && !placed; d += 4) {
        for (const dy of d ? [-d, d] : [0]) {
          const py = clamp(ay + dy, 13, H - 13);
          const px = columns.map(x => clamp(x, half, W - half)).find(x =>
            !taken.some(([l, top, r, bottom]) => x + half > l && x - half < r && py + 10 > top && py - 10 < bottom));
          if (px == null) continue;
          taken.push([px - half, py - 10, px + half, py + 10]);
          label(id, px, py, Math.abs(px - ax) > half || Math.abs(py - ay) > 13 ? ax : null, ay);
          placed = true;
          break;
        }
      }
    }
  }
  for (const {id, px, py} of labels) {
    g.fillStyle = level(id) === 'visited' ? id === quarter ? RED : INK : '#60472a';
    g.strokeText(areas[id], px, py); g.fillText(areas[id], px, py);
  }
  if (!seen.length) { g.fillStyle = INK; g.fillText(t('還沒有走到過', 'You have not been there yet'), W / 2, H / 2); }
  if (showLost) { g.strokeStyle = RED; g.lineWidth = 3; const x = X(lost.at[0]), y = Y(lost.at[2]), s = 6; g.beginPath(); g.moveTo(x - s, y - s); g.lineTo(x + s, y + s); g.moveTo(x + s, y - s); g.lineTo(x - s, y + s); g.stroke(); }
  if (layerOf(quarter) === layer) {
    g.save(); g.translate(X(pos.x), Y(pos.z)); g.rotate(-yaw); g.fillStyle = RED; g.strokeStyle = '#f5e9cb'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(0, -11); g.lineTo(7.5, 8); g.lineTo(0, 4); g.lineTo(-7.5, 8); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  // Keep north and the scale readable even with a dark building beneath them.
  g.fillStyle = '#f7ebcce8';
  g.fillRect(W - 36, 6, 30, 50); g.fillRect(6, H - 26, long + 54, 20);
  g.fillStyle = g.strokeStyle = INK; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(W - 21, 33); g.lineTo(W - 21, 12);
  g.lineTo(W - 26, 22); g.moveTo(W - 21, 12); g.lineTo(W - 16, 22); g.stroke();
  g.font = '600 13px sans-serif'; g.fillText(t('北', 'N'), W - 21, 44);
  g.beginPath(); g.moveTo(12, H - 16); g.lineTo(12 + long, H - 16);
  for (const s of [0, 0.5, 1]) { g.moveTo(12 + long * s, H - 20); g.lineTo(12 + long * s, H - 12); }
  g.stroke(); g.textAlign = 'left'; g.fillText(metres + ' m', 19 + long, H - 16);
}

// Each menu render replaces the canvas. The caller disconnects the size observer on exit.
export function mountChart(canvas, options) {
  const view = { zoom: 1, x: 0, y: 0 };
  const draw = () => drawChart(canvas, options, view);
  const pointers = new Map();
  function zoom(factor, x = 0, y = 0) {
    const next = clamp(view.zoom * factor, 1, 6), ratio = next / view.zoom;
    view.x = x + (view.x - x) * ratio;
    view.y = y + (view.y - y) * ratio;
    view.zoom = next; draw();
  }
  for (const button of canvas.parentElement.querySelectorAll('[data-scale]')) {
    button.onclick = () => {
      const factor = Number(button.dataset.scale);
      // The first + opens on the character. Subsequent steps follow the panned view.
      if (factor > 1 && view.zoom === 1 && view.player) zoom(factor, ...view.player);
      else zoom(factor);
    };
  }
  function point(e) {
    const box = canvas.getBoundingClientRect();
    return [e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2];
  }
  canvas.onwheel = e => {
    if (e.ctrlKey || e.metaKey || !e.deltaY) return;
    e.preventDefault(); zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, ...point(e));
  };
  canvas.onpointerdown = e => {
    if (e.button !== 0 || pointers.size >= 2) return;
    canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, point(e));
  };
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = e => pointers.delete(e.pointerId);
  canvas.onpointermove = e => {
    const old = pointers.get(e.pointerId); if (!old) return;
    const [x, y] = point(e);
    if (pointers.size === 2) {
      const [px, py] = [...pointers.values()].find(p => p !== old);
      const distance = Math.hypot(old[0] - px, old[1] - py);
      if (distance > 4) zoom(Math.hypot(x - px, y - py) / distance, px, py);
    } else { view.x += x - old[0]; view.y += y - old[1]; draw(); }
    pointers.set(e.pointerId, [x, y]);
  };
  canvas.onkeydown = e => {
    const pan = { ArrowLeft: [36, 0], ArrowRight: [-36, 0], ArrowUp: [0, 36], ArrowDown: [0, -36] }[e.key];
    if (!pan) return;
    e.preventDefault(); view.x += pan[0]; view.y += pan[1]; draw();
  };
  const observer = new ResizeObserver(draw);
  observer.observe(canvas);
  return () => observer.disconnect();
}
