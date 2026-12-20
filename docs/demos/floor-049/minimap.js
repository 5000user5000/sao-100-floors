// Always-on minimap, top-right of the view: the road, the numbered milestone stones, Whitelamp Hollow's spur and dwellings, the pass tower, and a facing arrow. Graphics only, no words.
// Everything is drawn from the same data the 3D scene uses (stoneSites, pillarSites, roadZ); shapes (ring, dot clump, arrow) carry the meaning, not colour.
import {stoneSites, pillarSites, roadZ, walkEnd} from './render/terrain.js';
import {shadowBand} from './world-engine.js';

const W = 184, H = 78, PAD = 12, ROAD_Y = 14;   // CSS px
// Whitelamp Hollow as five dwellings in a clump, fixed offsets from the foot of its spur
const HOLLOW_DOTS = [[-4, 1], [0, 2], [4, 1], [-2, 5], [2, 5]];

/** Pure. Map layout for a spec: metres -> px (x), world z -> px (y, scaled so the Hollow's far edge lands at the bottom). */
export function mapLayout(spec){
  const town = pillarSites(spec), z0 = Math.min(...town.map(p => p.z)), z1 = Math.max(...town.map(p => p.z));
  const [from, to] = shadowBand(spec), rz = roadZ((from + to) / 2);
  const kx = (W - 2 * PAD) / walkEnd(spec), kz = (H - 6 - ROAD_Y) / (z1 - rz);   // the map spans the whole walk, stones and the tower stretch alike
  return {kx, kz, town: {x0: from, x1: to, z0, z1}, px: m => PAD + m * kx, py: (x, z) => Math.max(4, Math.min(H - 4, ROAD_Y + (z - roadZ(x)) * kz))};
}

export function mountMinimap(G, cam){
  const view = document.getElementById('view'), c = document.createElement('canvas'), dpr = Math.min(devicePixelRatio || 1, 2);
  c.id = 'minimap'; c.setAttribute('role', 'img'); c.width = W * dpr; c.height = H * dpr;
  c.style.cssText = `position:absolute;right:10px;top:10px;width:${W}px;height:${H}px;z-index:5;pointer-events:none;border-radius:8px;background:rgba(8,10,16,.55);border:1px solid rgba(255,210,122,.4)`;
  view.appendChild(c);
  const label = () => c.setAttribute('aria-label', G.t('core.map.aria'));
  G.on('lang:change', label); label();
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const L = mapLayout(G.spec), stones = stoneSites(G.spec);
  g.font = 'bold 8px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';

  G.on('tick', () => {
    const on = G.state.scene === 'valley'; c.style.display = on ? '' : 'none';
    if (!on) return;
    const pl = G.state.player, px = L.px(pl.metres), py = L.py(pl.metres, pl.z ?? roadZ(pl.metres)), a = cam.heading;
    g.clearRect(0, 0, W, H);
    g.lineCap = 'round';
    // Hollow: a short spur off the road to a tight cluster of dwellings. Schematic, like the stones' rings -- drawn to scale it is
    // 240 m deep and swallows the map's whole height, and a single box read as one building rather than a settlement.
    const hx = L.px((L.town.x0 + L.town.x1) / 2), hy = ROAD_Y + 11;
    g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(hx, ROAD_Y); g.lineTo(hx, hy); g.stroke();
    for (const [dx, dy] of HOLLOW_DOTS){ g.beginPath(); g.arc(hx + dx, hy + dy, 1.5, 0, 7); g.fill(); }
    // road: dim behind you, bright ahead (position, not colour, tells which side is which)
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(255,210,122,.35)'; g.beginPath(); g.moveTo(PAD, ROAD_Y); g.lineTo(px, ROAD_Y); g.stroke();
    g.strokeStyle = '#ffd27a'; g.beginPath(); g.moveTo(px, ROAD_Y); g.lineTo(W - PAD, ROAD_Y); g.stroke();
    // stones: numbered rings
    for (const s of stones){
      const sx = L.px(s.x); g.beginPath(); g.arc(sx, ROAD_Y, 5.5, 0, 7); g.fillStyle = '#10131b'; g.fill();
      g.lineWidth = 1.2; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#fff'; g.fillText(s.n, sx, ROAD_Y + 0.5);
    }
    // the pass tower at the far end: a gate the road runs into, so there is always something ahead to walk towards
    const tx = W - PAD;
    g.strokeStyle = '#ffd27a'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(tx - 3, ROAD_Y + 5); g.lineTo(tx - 3, ROAD_Y - 5); g.lineTo(tx + 3, ROAD_Y - 5); g.lineTo(tx + 3, ROAD_Y + 5); g.stroke();
    // you: an arrow pointing the way you face
    g.save(); g.translate(px, py); g.rotate(a);
    g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, 6); g.lineTo(-3, 0); g.lineTo(-6, -6); g.closePath();
    g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#10131b'; g.stroke(); g.restore();
  });
}
