// AI-assisted · 032 local playtest. All map coordinates are metres east/north.
import { parseSave } from './save-schema.js';
export const stops = [
  ['gate', '轉移門', 0, -34.85, '回到街口，或選擇已走過的地標。'],
  ['flower', '花草店', -2.86, -24.81, '向攤主借籃，領取當季香草。'],
  ['pear', '烤梨攤', 3.25, -24, '帶一份香草到共用烤爐，換一顆香草烤梨。'],
  ['market', '藏風谷市集', 0, 0, '街心。往北走到石橋，向南回到轉移門。'],
  ['bridge', '石橋南端', 0, 32, '沿橋北行，橋中央有休息亭。'],
  ['look', '橋心觀景亭', 0, 69, '面向東方，觀察水霧與山谷。'],
  ['trail', '巨木步道', 0, 121, '林蔭下的石徑，往南可由原路返回。'],
  ['end', '森林步道終點', 0, 156, '本次試走終點。可隨時回到市集。'],
];
export const gear = {
  sword: '新手單手直劍',
  rapier: '精鋼細劍',
  coat: '藏風巡林披肩',
  boots: '山徑皮靴',
  herb: '當季香草',
  pear: '香草烤梨',
};
export function fresh() {
  return {
    schema_version: '1.0',
    player: {
      handle: 'Aster',
      level: 32,
      exp: 0,
      hp: 1000,
      hp_max: 1000,
      col: 0,
      cursor_color: 'Green',
      skill_slots: [],
    },
    progression: { current_floor: 32, unlocked_floors: [32], cleared_bosses: [] },
    inventory: {
      equipped: { main_hand: 'sword', coat_armor: 'coat', boots: 'boots' },
      items: ['sword', 'rapier', 'coat', 'boots'].map((item_id) => ({ item_id, qty: 1 })),
      crystals: { teleport: 1 },
    },
    world_flags: { gate: true },
    local032: { x: 0, y: -33, yaw: 0, pins: [], baked: 0, eaten: 0 },
  };
}
export function count(s, id) {
  return s.inventory.items.find((i) => i.item_id === id)?.qty || 0;
}
export function trade(s, id) {
  const items = s.inventory.items;
  function change(item_id, d) {
    const i = items.findIndex((i) => i.item_id === item_id);
    if (i < 0) items.push({ item_id, qty: d });
    else if ((items[i].qty += d) <= 0) items.splice(i, 1);
  }
  if (id === 'pear' && (count(s, 'pear') >= 1000000 || s.local032.baked >= Number.MAX_SAFE_INTEGER))
    return '背包已滿。';
  if (id === 'flower' && !count(s, 'herb')) {
    change('herb', 1);
    return '取得當季香草，對面的烤梨攤有共用烤爐。';
  }
  if (id === 'pear' && count(s, 'herb')) {
    change('herb', -1);
    change('pear', 1);
    s.local032.baked++;
    return '烤好了！香草烤梨已放進背包。';
  }
  if (id === 'eat' && count(s, 'pear')) {
    change('pear', -1);
    s.local032.eaten = Math.min(Number.MAX_SAFE_INTEGER, s.local032.eaten + 1);
    s.player.hp = Math.min(s.player.hp_max, s.player.hp + 80);
    return '吃下了溫熱的香草烤梨。';
  }
  return '目前沒有可用材料。';
}
// Round player vs shop front, each counter, pot, lamp, trunk and bridge bay.
const boxes = [],
  discs = [];
for (const s of [-1, 1]) {
  boxes.push(
    [s * 3.35, -34.85, 0.9, 0.29],
    [s * 4.56, -34.85, 0.69, 0.69],
    [s * 5.95, -34.85, 0.65, 0.48],
  );
  for (const y of [-13, 1, 12, 23]) {
    boxes.push([s * 4.46, y, 0.9, 2]);
    for (const dy of [-2.37, 2.37]) discs.push([s * 4.48, y + dy, 0.5]);
  }
  const y = s > 0 ? -24 : -23.1;
  boxes.push([s * 4.38, y, 1.24, 2.04]);
  for (const dy of [-2.29, 2.29]) for (const x of [3, 5.17]) discs.push([s * x, y + dy, 0.15]);
  boxes.push([s * 5.8, 69, 0.42, 1.9]);
  for (const dy of [-4.7, 4.7]) discs.push([s * 4.3, 69 + dy, 0.2]);
}
discs.push(
  [2.44, 115, 0.34],
  [-3.69, -26.04, 0.21],
  [-4.44, -25.63, 0.19],
  [-3.05, -26.38, 0.21],
  [-2.86, -24.81, 0.27],
  [-2.8, -22.18, 0.21],
  [4.06, -26.74, 0.49],
  [3.25, -27.13, 0.32],
  [4.92, -26.54, 0.37],
);
// Bucket by northing once. Near a corner several short camera rays query
// the same metre of street, so avoid iterating every prop for every sample.
function byMetre(shapes) {
  const rows = new Map();
  for (const shape of shapes) {
    const depth = (shape[3] ?? shape[2]) + 0.5;
    for (let y = Math.floor(shape[1] - depth); y <= shape[1] + depth; y++) {
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push(shape);
    }
  }
  return rows;
}
const boxRows = byMetre(boxes), discRows = byMetre(discs), empty = [];
export const clamp = (x, a, b) => Math.min(Math.max(a, x), b);
export function canStand(x, y, r = 0.32) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || y < -39 + r || y > 159 - r) return false;
  const edge =
    y > 106
      ? 2.51
      : y > 31.5
        ? 3.82 + (Math.abs(y - 69) < 3.65 ? 2.44 * Math.sqrt(1 - ((y - 69) / 4.6) ** 2) : 0)
        : y < -29
          ? 5.24
          : 5.21;
  if (Math.abs(x) + r >= edge) return false;
  if (Math.abs(x) < 1.7) return true;
  const row = Math.floor(y);
  const nearBoxes = r <= 0.5 ? boxRows.get(row) || empty : boxes;
  const nearDiscs = r <= 0.5 ? discRows.get(row) || empty : discs;
  for (const box of nearBoxes)
    if (Math.max(0, Math.abs(x - box[0]) - box[2]) ** 2 +
        Math.max(0, Math.abs(y - box[1]) - box[3]) ** 2 < r * r) return false;
  for (const disc of nearDiscs)
    if ((x - disc[0]) ** 2 + (y - disc[1]) ** 2 < (r + disc[2]) ** 2) return false;
  return true;
}
// Keep the original canStand bounds for old saves and pins. The playable
// envelope also accounts for hanging lanterns, leaves and the width of a step.
export function canTraverse(x, y, radius = 0.32) {
  if (!canStand(x, y, radius + 0.15)) return false;
  const east = Math.abs(x);
  // A low exposed rock reaches above the pavement at the north end of the stalls.
  if ((x + 1.30) ** 2 + (y - 29.61) ** 2 < (radius + 0.22) ** 2) return false;
  if (east < 1.7) return true;
  if (y > 106) return east + radius < 2.18;
  // The stone curbs begin half a metre before the sides of the bridge narrow.
  if (y > 30 && y <= 31.5) return y + radius < 31.46 || east + radius < 3.82;
  if (y > 30) return true;
  if (y < -29) return east + radius < 4.81;
  if (x < 0 && Math.max(0, Math.abs(east - 3.11) - 0.45) ** 2 +
      Math.max(0, Math.abs(y + 26.40) - 0.12) ** 2 < (radius + 0.28) ** 2) return false;
  if (x < 0 && (east - 3.84) ** 2 + (y + 26.19) ** 2 < (radius + 0.42) ** 2) return false;
  const stall = x > 0 ? -24 : -23.1;
  if (Math.max(0, 2.34 - east) ** 2 + Math.max(0, Math.abs(y - stall) - 2.68) ** 2 < (radius + 0.15) ** 2)
    return false;
  if (east > 2.85)
    for (const north of [-13, 1, 12, 23])
      if ((east - 4.48) ** 2 + (Math.abs(y - north) - 2.37) ** 2 < (1.01 + radius) ** 2) return false;
  return true;
}
// Leave V1 pins intact. Place the player on the nearest reachable ring before
// rendering a saved position that is now inside a corrected obstacle.
export function relocate(p, heading = 0) {
  if (canTraverse(p.x, p.y)) return false;
  for (let ring = 1; ring <= 160; ring++) {
    for (let i = 0; i < 32; i++) {
      const angle = heading + (i * Math.PI) / 16;
      const east = p.x + 0.04 * ring * Math.cos(angle);
      const north = p.y + 0.04 * ring * Math.sin(angle);
      if (!canTraverse(east, north)) continue;
      p.x = east;
      p.y = north;
      return true;
    }
  }
  return false;
}
export function advance(p, x, y) {
  if (x || y) relocate(p, Math.atan2(y, x));
  const n = Math.ceil(Math.hypot(x, y) / 0.085);
  for (let i = 0; i < n; i++) {
    if (canTraverse(p.x + x / n, p.y)) p.x += x / n;
    if (canTraverse(p.x, p.y + y / n)) p.y += y / n;
  }
}

export const lightNames = { sync: '同步', dawn: '清晨', day: '白晝', dusk: '黃昏', night: '夜晚' };
export const defaultPrefs = {
  language: 'zh',
  daylight: 'sync',
  quality: 'auto',
  show: false,
  radar: true,
  quiet: false,
  skip: false,
  muted: true,
  ambient: 25,
  music: 35,
  effects: 20,
};
export function outfit(s, id) {
  const eq = s.inventory.equipped;
  if (!count(s, id)) return;
  if (id === 'coat') {
    if (eq.coat_armor) delete eq.coat_armor;
    else eq.coat_armor = 'coat';
  }
  if (['sword', 'rapier'].includes(id)) eq.main_hand = id;
}
export function restore(raw) {
  return trialState(parseSave(raw));
}

// Only trial data reaches the scene. Keep other fields intact for round-tripping.
export function trialState(data) {
  const p = data?.local032,
    inv = data?.inventory,
    u = data?.player,
    w = data?.world_flags;
  const natural = (n) => Number.isSafeInteger(n) && n >= 0;
  const label = (n, max) => typeof n === 'string' && n.length <= max;
  const world = data?.progression;
  const validView = (a) =>
    [a.yaw, a.pitch, a.zoom].every(Number.isFinite) &&
    Math.abs(a.yaw) < 1e6 &&
    a.pitch >= -0.8 &&
    a.pitch <= 1.21 &&
    a.zoom >= 1.2 &&
    a.zoom <= 5.2 &&
    typeof a.first === 'boolean';
  if (
    data?.schema_version !== '1.0' ||
    !p ||
    Array.isArray(p) ||
    u?.cursor_color !== 'Green' ||
    !Array.isArray(world?.unlocked_floors) ||
    world.unlocked_floors.length !== 1 ||
    world.unlocked_floors[0] !== 32 ||
    !Array.isArray(world.cleared_bosses) ||
    world.cleared_bosses.length !== 0 ||
    inv?.crystals?.teleport !== 1 ||
    inv.equipped?.boots !== 'boots' ||
    !['coat', undefined, null].includes(inv.equipped.coat_armor) ||
    !stops.every(([id]) => !Object.hasOwn(w, id) || typeof w[id] === 'boolean') ||
    !Array.isArray(p.pins) ||
    p.pins.length > 1000 ||
    !natural(p.baked) ||
    (p.eaten !== undefined && !natural(p.eaten)) ||
    (p.prefs !== undefined && (!p.prefs || Array.isArray(p.prefs) || typeof p.prefs !== 'object')) ||
    w?.gate !== true ||
    !['sword', 'rapier'].includes(inv?.equipped?.main_hand) ||
    !Array.isArray(inv.items) ||
    !inv.items.every(
      (i) =>
        typeof i?.item_id === 'string' &&
        Object.hasOwn(gear, i.item_id) &&
        natural(i.qty) &&
        i.qty >= 1 &&
        i.qty <= 1000000,
    ) ||
    data.progression?.current_floor !== 32 ||
    !u.handle.trim() ||
    !label(u?.handle, 18) ||
    !/^[\p{L}\p{N} _.-]+$/u.test(u.handle) ||
    !natural(u.hp) ||
    !natural(u.hp_max) ||
    !u.hp_max ||
    u.hp > u.hp_max ||
    !natural(u.col) ||
    !natural(u.exp) ||
    u.level !== 32 ||
    !p.pins.every((a) => label(a?.note, 64) && canStand(a.x, a.y) && validView(a)) ||
    new Set(inv.items.map((i) => i.item_id)).size !== inv.items.length ||
    !['sword', 'rapier', 'boots', 'coat'].every((k) => count(data, k) === 1)
  )
    throw Error('trial');
  if (!canStand(p.x, p.y) || !Number.isFinite(p.yaw) || Math.abs(p.yaw) >= 1e6)
    Object.assign(p, { x: 0, y: -33, yaw: 0 });
  p.eaten ??= 0;
  p.pitch ??= 0.19;
  p.zoom ??= 3.45;
  p.first ??= false;
  if (!validView(p)) throw Error('view');
  const input = p.prefs ?? {};
  // Copy unknown preferences as data only, never as DOM attributes.
  p.prefs = { ...input, ...defaultPrefs };
  for (const k of ['skip', 'quiet', 'radar', 'show'])
    if (typeof input[k] === 'boolean') p.prefs[k] = input[k];
  if (typeof input.daylight === 'string' && Object.hasOwn(lightNames, input.daylight))
    p.prefs.daylight = input.daylight;
  if (['auto', 'detail', 'smooth'].includes(input.quality)) p.prefs.quality = input.quality;
  if (['zh', 'en'].includes(input.language)) p.prefs.language = input.language;
  for (const k of ['ambient', 'effects', 'music'])
    if (natural(input[k])) p.prefs[k] = Math.min(100, input[k]);
  return data;
}
