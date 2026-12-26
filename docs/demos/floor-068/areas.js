// What each quarter is like: its air, what is drawn from there, what is wet, what is underfoot · MIT · AI-assisted · @5000user5000
import { city } from './level/index.js';
import { ropeWell, skylight } from './level/south.js';

const place = (air, show, o = {}) => ({ air, show, mirror: null, echo: 0.13, step: 'snow', ...o });
export const quarters = {
  hearth: place('open', 'open', { haven: true }),
  square: place('open', 'open', { mirror: 0 }),
  foundling: place('open', 'open'),
  ridge: place('high', 'open'),
  tower: place('house', 'open', { echo: 0.4, step: 'stone' }),
  lanes: place('old', 'open', { mirror: -3, step: 'stone' }),
  yard: place('old', 'open', { step: 'ash' }),
  conduit: place('dark', 'deep', { mirror: -18, echo: 0.62, step: 'water', dark: true }),
  chapel: place('under', 'deep', { mirror: -18, echo: 0.62, step: 'water' }),
  registry: place('under', 'deep', { echo: 0.4, step: 'stone' }),
  names: place('dark', 'deep', { echo: 0.5, step: 'stone', dark: true }),
  edge: place('rim', 'rim', { echo: 0.3, step: 'metal' }),
  bridge: place('open', 'open', { mirror: 0, step: 'stone' }),
  court: place('open', 'open', { mirror: 0 }),
  wardens: place('hall', 'hall', { echo: 0.36, step: 'stone' }),
  leads: place('high', 'high', { step: 'wood' }),
  works: place('house', 'works', { echo: 0.42, step: 'wood' }),
  crown: place('high', 'high'),
  hand: place('high', 'high', { step: 'wood' }),
  moon: place('high', 'high', { step: 'wood' }),
  watch: place('hall', 'inner', { mirror: 0, echo: 0.62, step: 'stone' }),
  rest: place('hall', 'inner', { mirror: 0, echo: 0.62, step: 'stone' }),
};
export const zones = Object.fromEntries(city.zones.map(z => [z.id, z]));

// Where boxes overlap, the first one that holds you wins.
const order = 'edge names registry conduit chapel yard lanes tower foundling ridge hearth crown works leads moon hand wardens watch rest court bridge square'.split(' ');
// Shafts and thresholds that belong to the quarter below, or beside.
const seams = [
  { r: [ropeWell.x - 2, ropeWell.z - 2, ropeWell.x + 2, ropeWell.z + 2], y: [-41, 3.6], id: 'names' }, { r: [-21.6, -22.6, -17.2, -18.2], y: [-27, -1.4], id: 'registry' },
  { r: [-56.4, 2, -51.6, 7], y: [-19, -7.4], id: 'conduit' }, { r: [-7.4, -121, -3.2, -116.4], y: [-1, 29.6], id: 'watch' },
  { r: [34, -134, 72, -112], y: [12.9, 20], id: 'leads' }, { r: [-1.6, -133.8, 1.6, -130.6], y: [51, 88], id: 'crown' },
  { r: [-1.5, -159.5, 1.5, -149.6], y: [71, 92], id: 'hand' }, { r: [-6, 22, 6, 28.4], y: [-1, 4], id: 'square' }, { r: [-2, -57, 8.6, -50], y: [84, 100], id: 'hand' },
];
const inside = (z, x, y, zz, pad = 0) => x > z.r[0] - pad && x < z.r[2] + pad && zz > z.r[1] - pad && zz < z.r[3] + pad && y > z.y[0] - pad && y < z.y[1] + pad;

// Which quarter a point is in. Between two of them you are still in the last one.
export function quarterAt({ x, y, z }, last = 'hearth') {
  for (const s of seams) if (inside(s, x, y, z)) return s.id;
  for (const id of order) if (zones[id] && inside(zones[id], x, y, z)) return id;
  return last;
}
// The nursery and the top of the tower are not like the rest of their quarters.
const rooms = [
  { r: [50.6, -18, 68, -4.4], y: [4.6, 14], look: { air: 'house', echo: 0.3, step: 'wood', dark: false } },
  { r: zones.tower.r, y: [41, 60], look: { air: 'high', show: 'high', echo: 0.13 } },
  { r: [-42, 34.6, -34.8, 60], y: [-9, 12], look: { air: 'house', echo: 0.24, step: 'wood' } },
  { r: [-66, -4, -44, 13.4], y: [-6.6, 6], look: { mirror: -6 } },
  { r: [2, 35, 22.5, 50], y: [-41, -28], look: { air: 'under', mirror: -40, dark: false } },
  { r: [33, -60, 190, 120], y: [-90, -16.5], look: { air: 'rim', show: 'rim', mirror: null } },
  { r: [-1.6, -133.8, 1.6, -130.6], y: [52, 91], look: { show: 'high' } },
];
export function lookAt(id, { x, y, z }) {
  const base = quarters[id] ?? quarters.hearth;
  for (const room of rooms) if (inside(room, x, y, z)) return { ...base, ...room.look };
  return base;
}

export function stepAt(id, pos, floor) {
  // The pavement and the glass share a walkable plane. Include the raised stone rim.
  if (id === 'square' && Math.abs(pos.y) < 0.3 &&
      Math.hypot(pos.x - skylight.x, pos.z - skylight.z) <= skylight.rim) return 'glass';
  if (floor?.material === 'plank' || floor?.material === 'timber') return 'wood';
  if (floor?.material === 'metal') return 'metal';
  return lookAt(id, pos).step;
}

// Places to rest. `stand` is where you sit, `turn` which way you look: always at somewhere you have not been yet.
const at = id => city.sites[id].slice(0, 3);
export const fires = {
  hearth: { at: at('fireHearth'), stand: [1.15, 6.16, 49.5], turn: 0, quarter: 'hearth' },
  tower: { at: at('fireTower'), stand: [42.2, 0, -35.6], turn: 1.1, quarter: 'tower', flag: 'f068_fire_tower' },
  chapel: { at: at('fireChapel'), stand: [6.2, -18, 19.4], turn: 0.25, quarter: 'chapel', flag: 'f068_fire_chapel' },
  court: { at: at('fireCourt'), stand: [0, 0.12, -95.8], turn: 0, quarter: 'court', flag: 'f068_fire_court' },
  works: { at: at('fireWorks'), stand: [4.4, 31.2, -125], turn: 0.6, quarter: 'works', flag: 'f068_fire_works' },
  moon: { at: at('fireMoon'), stand: [-3.2, 70, -162.2], turn: 2.9, quarter: 'moon', flag: 'f068_fire_moon' },
  watch: { at: at('fireWatch'), stand: [0, 0, -117.6], turn: 0, quarter: 'watch', flag: 'f068_fire_watch' },
};
