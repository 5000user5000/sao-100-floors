// The four levels of the Windspine Spire (map.yaml windspine-spire): wind that is read, turned, waited for and used. Rules only,
// no page and no Three.js, so that the tests can try every way. Metres and seconds; x to the east, z to the south.
// Nobody is hurt here: strong wind pushes back, and nothing solved is lost.

/** Metres per second by which full wind pushes; running (8.8) does not get against it. */
export const PUSH = 11;
/** Compass by eighths, clockwise from north. */
export const COMPASS = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];

// ── Level 1: read the wind ─────────────────────────────────────────────
// Three lanes of wind cross the hall. Each blows from the west (0) or the east (1), and a crank turns it round. A screen keeps
// the wind off for SHADE metres behind it, so that the calm places change sides with the wind. A fence with one gap runs along
// the middle of each lane: `open` is the wind in which its gap is calm, `calm` that in which one can stand at the vane. Every
// vane drives a wheel of cups, but only while its arrow points to where the wind comes from, and the door needs all three at
// once. One therefore has to set arrows for a wind that will blow later. The layout was found by trying all of them: the
// shortest way has 14 steps, and pointing each arrow into the wind of the moment never opens the door (see the tests).
export const SHADE = 12;
const LANE = 9, OUT = 4.7, UPWIND = 4; // width of a lane, half length of a screen across it, distance from screen to calm place
const ROWS = [ // vane.side: 1 = reached from the south of the fence, −1 = from the north; also: a second wind from a high window
  { z: 16, gap: -10, open: 0, vane: { x: 12, side: -1, calm: 1, now: 3, also: [0, 0] } },
  { z: 0, gap: 11, open: 0, vane: { x: -11, side: 1, calm: 1, now: 7, also: [0, -1] } },
  { z: -17, gap: -9, open: 1, vane: { x: 12, side: -1, calm: 1, now: 4, also: [0, 1] } }
];
export const HALL = {
  half: [23, 31], entry: [0, 28], door: [0, -30], rows: ROWS, first: [0, 0, 0],
  cranks: [{ at: [7, 25], row: 1 }, { at: [1, 8], row: 2 }, { at: [0, -8.5], row: 0 }],
  lanes: ROWS.flatMap((r) => [{ x: -24, z: r.z, dx: 1, dz: 0, long: 48, wide: LANE }, { x: 24, z: r.z, dx: -1, dz: 0, long: 48, wide: LANE }]), // 2 × row + wind
  screens: ROWS.flatMap((r) => [{ x: r.gap + (r.open ? UPWIND : -UPWIND), z: r.z, w: 0.5, d: OUT }, { x: r.vane.x + (r.vane.calm ? UPWIND : -UPWIND), z: r.z + r.vane.side * 2.35, w: 0.5, d: 2.35 }]), // middle, half width along x and z
  fences: ROWS.flatMap((r) => [{ x0: -23, x1: r.gap - 1.3, z: r.z }, { x0: r.gap + 1.3, x1: 23, z: r.z }]),
  vanes: ROWS.map((r, row) => ({ at: [r.vane.x, r.z + r.vane.side * 1.5], row, now: r.vane.now, also: r.vane.also }))
};

/** Strength 0–1 and direction of the wind at a place. */
export function windAt(level, x, z, isOn = () => true) {
  const out = { x: 0, z: 0, power: 0 };
  for (const [n, l] of level.lanes.entries()) {
    if (!isOn(n)) continue;
    const ax = x - l.x, az = z - l.z, along = ax * l.dx + az * l.dz, side = Math.abs(ax * l.dz - az * l.dx);
    if (along < 0 || along > l.long || side > l.wide / 2) continue;
    if (level.screens.some((s) => crosses(x, z, x - l.dx * SHADE, z - l.dz * SHADE, s))) continue;
    const power = Math.min(1, (l.wide / 2 - side) / 0.8, (l.long - along) / 2);
    if (power > out.power) Object.assign(out, { x: l.dx, z: l.dz, power });
  }
  return out;
}
function crosses(x0, z0, x1, z1, s) { // does a line meet a rectangle
  let t0 = 0, t1 = 1;
  for (const [a, d, c, h] of [[x0, x1 - x0, s.x, s.w], [z0, z1 - z0, s.z, s.d]]) {
    if (Math.abs(d) < 1e-9) { if (Math.abs(a - c) > h) return false; continue; }
    const p = (c - h - a) / d, q = (c + h - a) / d;
    t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
  }
  return t0 <= t1;
}
/** The safety rope. Wind blows from the side, so that one could slip along a wall past it: whoever is in strong wind for longer
 *  than `hold` seconds is drawn back to where they last stood in calm air. Own steps count for little in strong wind (DRAG). */
export const DRAG = 0.45;
export function createRope({ hold = 0.8, rest = 0.3 } = {}) {
  let blown = 0, calm = 0, safe = null;
  return {
    /** Returns the place to be drawn back to, or null. */
    update(dt, power, x, y, z) {
      if (power > 0.25) { calm = 0; blown += dt; if (blown > hold && safe) { blown = 0; return { ...safe }; } return null; }
      calm += dt; if (calm > rest) { blown = 0; safe = { x, y, z }; }
      return null;
    },
    reset() { blown = calm = 0; safe = null; }
  };
}
/** The eighth of the compass from which a wind blows. */
export const source = (lane) => ((Math.round(Math.atan2(-lane.dx, lane.dz) / (Math.PI / 4)) % 8) + 8) % 8;

export function createHall(level = HALL) {
  const wind = [...level.first], now = level.vanes.map((v) => v.now);
  let done = false;
  const windOf = (i) => { const v = level.vanes[i], l = level.lanes[v.row * 2 + wind[v.row]]; return { dx: l.dx + v.also[0], dz: l.dz + v.also[1] }; };
  const right = (i) => now[i] === source(windOf(i)), look = () => { if (now.every((_, i) => right(i))) done = true; };
  return {
    wind, now, windOf, right, isOn: (lane) => wind[lane >> 1] === (lane & 1),
    turn(i) { if (done) return; now[i] = (now[i] + 1) % 8; look(); },
    crank(k) { wind[level.cranks[k].row] ^= 1; look(); }, solved: () => done // the door stays open
  };
}

// ── Level 2: turn the wind ─────────────────────────────────────────────
// Two winds, from west and east, run through pipes. At each junction a louvre sends them one way or the other; each lever turns
// several louvres. T1 is the turbine of the side lift, T2 that of the great lift; VL and VR blow out into the hall.
export const DUCTS = {
  from: { W: 'J1', E: 'J4' },
  to: { J1: ['J2', 'J3'], J2: ['J3', 'J5'], J3: ['VL', 'T1'], J4: ['J2', 'J5'], J5: ['VR', 'T2'] },
  levers: [['J1', 'J2'], ['J2', 'J3', 'J4'], ['J1', 'J3'], ['J4', 'J5']], // the last two stand on the gallery
  low: 2
};
export function createDucts() {
  const at = { J1: 0, J2: 0, J3: 0, J4: 0, J5: 0 }, pulled = DUCTS.levers.map(() => false);
  let latched = false, done = false; // once up, the lift is held by its ratchet; the great lift stays won
  const path = (s) => { const way = [s]; let n = DUCTS.from[s]; while (DUCTS.to[n]) { way.push(n); n = DUCTS.to[n][at[n]]; } way.push(n); return way; };
  const ends = () => [path('W').at(-1), path('E').at(-1)], look = () => { const e = ends(); if (e.includes('T1')) latched = true; if (latched && e.includes('T1') && e.includes('T2')) done = true; };
  return {
    at, pulled, path, ends,
    pull(i) { if (done) return; pulled[i] = !pulled[i]; for (const j of DUCTS.levers[i]) at[j] = 1 - at[j]; look(); },
    get side() { return latched; }, solved: () => done
  };
}

// ── Level 3: wait for the wind ─────────────────────────────────────────
// Bridges outside the tower. Each span has gusts of its own beat; between spans there is a shield to stand behind.
// Places are metres from the middle of the tower, whose wall is 33 m out there.
export const BRIDGES = {
  calm: 4.2, warn: 1.2, blow: 3.6, // seconds: safe, streamers rise, gust
  width: 2.2, rope: 4.5,           // of a bridge; how far one drops before the rope holds
  spans: [ // from the end of one platform along dir; wind: the way the gust blows, always across
    { long: 16, offset: 0, from: [-42, -5], dir: [0, 1], wind: [1, 0] },
    { long: 20, offset: 3, from: [-42, 16], dir: [0, 1], wind: [1, 0], swing: true }, // no bridge here, but the swinging arm below
    { long: 24, offset: 6.5, from: [-39, 42], dir: [1, 0], wind: [0, -1] }
  ],
  platforms: [{ x0: -45, x1: -32, z0: -13, z1: -5 }, { x0: -45, x1: -39, z0: 11, z1: 16 }, { x0: -45, x1: -39, z0: 36, z1: 45 }, { x0: -15, x1: -5, z0: 31, z1: 45 },
    { x: -42, z: 26, r: 3 }, { x0: -58, x1: -52, z0: 23, z1: 29 }], // the pivot of the arm; the platform out in the air
  shields: [[-44.8, -9, 0.3, 8], [-44.8, 13.5, 0.3, 5], [-44.8, 40.5, 0.3, 9], [-42, 44.8, 6, 0.3], [-10, 44.8, 10, 0.3], [-57.8, 26, 0.3, 6]], // middle and size along x and z
  rails: [ // x, z to x, z: every other edge of the platforms
    [-45, -13, -32, -13], [-40.6, -5, -32, -5], [-45, -5, -43.4, -5], [-39, 11, -39, 16], [-45, 11, -43.4, 11], [-40.6, 11, -39, 11], [-45, 16, -43.4, 16], [-40.6, 16, -39, 16],
    [-45, 36, -43.4, 36], [-40.6, 36, -39, 36], [-39, 36, -39, 40.6], [-39, 43.4, -39, 45], [-15, 31, -15, 40.6], [-15, 43.4, -15, 45], [-5, 31, -5, 45],
    [-58, 23, -52, 23], [-58, 29, -52, 29], [-52, 23, -52, 24.6], [-52, 27.4, -52, 29]
  ]
};
/** { power: 0–1, warn: gust to come } on a span at a time. */
export function gust(span, t, B = BRIDGES) {
  const round = B.calm + B.warn + B.blow, k = (((t + B.spans[span].offset) % round) + round) % round;
  if (k < B.calm) return { power: 0, warn: false, left: B.calm - k };
  if (k < B.calm + B.warn) return { power: 0.15 * (k - B.calm) / B.warn, warn: true, left: round - k };
  return { power: 1, warn: false, left: round - k };
}

const within = (p, x, z, e = 0) => p.r ? Math.hypot(x - p.x, z - p.z) <= p.r - e : x >= p.x0 + e && x <= p.x1 - e && z >= p.z0 + e && z <= p.z1 - e;
/** Number of the platform someone stands on, or −1. */
export const platformAt = (x, z, B = BRIDGES) => B.platforms.findIndex((p) => within(p, x, z));
/** Wind outside the tower. Platforms are sheltered. show: how far the streamers rise, which begins before the gust. */
export function bridgeWind(x, z, t, B = BRIDGES) {
  if (platformAt(x, z, B) < 0) for (const [span, s] of B.spans.entries()) {
    const ax = x - s.from[0], az = z - s.from[1], along = ax * s.dir[0] + az * s.dir[1], side = Math.abs(ax * s.dir[1] - az * s.dir[0]);
    if (along < 0 || along > s.long || side > 14) continue;
    const g = gust(span, t, B);
    return { x: s.wind[0], z: s.wind[1], power: g.power, show: g.warn ? 0.55 : g.power, span };
  }
  return { x: 0, z: 0, power: 0, show: 0, span: -1 };
}

// In the middle of level 3 one arm of a bridge turns on a pivot. A sail on it takes the gusts, a ratchet lets it turn one way
// only: north, west, south, east. With the brake off it turns while a gust blows; pulled within `near` of a platform the brake
// locks it there. A gust lasts for a good quarter turn. There is a brake lever at every place where one can stand.
export const SWING = {
  x: -42, z: 26, inner: 2.8, outer: 10, width: 2.2, pace: 32, near: 10, first: 270, span: 1, // degrees and degrees per second; which gusts
  stations: [{ angle: 0, platform: 1 }, { angle: 90, platform: 5 }, { angle: 180, platform: 2 }],
  levers: [[-39.8, 14.6], [-42, 26], [-55.6, 24.2], [-39.9, 37.4]], winch: [-56.2, 27.6], gate: [-39, 42]
};
export function createSwing() {
  let angle = SWING.first, brake = true, open = false, lock = null;
  const off = (s) => ((s.angle - angle + 540) % 360) - 180;
  return {
    get angle() { return angle; }, get brake() { return brake; }, get open() { return open; },
    /** Where the arm is locked, or null. */
    get at() { return lock; },
    toggle() { brake = !brake; lock = brake ? SWING.stations.find((s) => Math.abs(off(s)) <= SWING.near) ?? null : null; },
    winch() { open = true; }, // the gate between the second platform and the last bridge; stays open
    update(dt, power) { if (lock) { const d = off(lock); angle += Math.sign(d) * Math.min(Math.abs(d), dt * SWING.pace); } else if (!brake && power >= 1) angle += SWING.pace * dt; angle = (angle + 360) % 360; },
    /** Is a place on the arm? */
    has(x, z) { const a = angle * Math.PI / 180, dx = x - SWING.x, dz = z - SWING.z, out = -dx * Math.sin(a) - dz * Math.cos(a), side = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)); return out >= SWING.inner && out <= SWING.outer + 0.1 && side <= SWING.width / 2; }
  };
}

// ── Level 4: ride the wind ─────────────────────────────────────────────
// A lift with counterweights, and a fan of wind below it. A heavy chain settles it at a height that follows the balance: blocks
// on the rope and wind lift, the car with one person pulls down. The clutches of the blocks hold only while the car rests at a
// landing; the fan can be set anywhere. Two blocks are locked by pins, which stand on the two middle landings.
export const LIFT = {
  car: 5, step: 4, top: 28, goal: 24, // lift that just carries the car; metres for one more; end of the shaft; the upper landing
  weights: [1, 2, 3, 4], start: [1, 3], fans: 4,
  stops: [{ height: 0, side: 'S' }, { height: 8, side: 'W', frees: 2 }, { height: 16, side: 'E', frees: 4 }, { height: 24, side: 'N' }]
};
export function createLift() {
  const blocks = LIFT.weights.map((weight) => ({ weight, on: false, free: LIFT.start.includes(weight) }));
  let fan = 0, done = false;
  const power = () => blocks.reduce((s, b) => s + (b.on ? b.weight : 0), fan), height = () => Math.min(LIFT.top, Math.max(0, (power() - LIFT.car) * LIFT.step)), landing = () => LIFT.stops.find((s) => s.height === height()) ?? null;
  return {
    blocks, power, height, landing, get fan() { return fan; },
    /** Puts a block on the rope or takes it off. False if it is locked or the car is between landings. */
    hang(i) { if (!blocks[i].free || !landing()) return false; blocks[i].on = !blocks[i].on; return true; },
    turnFan() { fan = (fan + 1) % LIFT.fans; },
    /** Pulls the pin on the landing where the car stands. */
    pull() { const b = blocks.find((q) => q.weight === landing()?.frees); if (!b || b.free) return false; b.free = true; return true; },
    /** The car has come to rest. */
    settle() { if (height() === LIFT.goal) done = true; }, solved: () => done
  };
}
