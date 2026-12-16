// Free walking for the valley (WASD / arrows, Shift to run, + the camera's heading). x is player.metres, z is player.z.
// The collision and walking-speed rules are the pure functions in render/terrain.js and world-engine.js.
import {walkSpeed, totalMetres} from './world-engine.js';

const RUN = 3;         // Shift
const STEP_M = 0.16;   // as floor 041: no single sub-step may be longer than the thinnest obstacle

/** Pure. Move p={x,z} by (dx,dz) metres in sub-steps; X and Z are tested separately so a wall is slid along, not stuck on. */
export function moveBy(T, spec, p, dx, dz, xMax){
  const dist = Math.hypot(dx, dz), steps = Math.max(1, Math.ceil(dist / STEP_M));
  const vx = dx / steps, vz = dz / steps;
  for (let i = 0; i < steps; i++){
    const nx = p.x + vx, nz = p.z + vz;
    const x0 = p.x, z0 = p.z;   // "moved" means a coordinate really changed: a zero component must not count as a move
    if (nx >= 0 && nx <= xMax && !T.blocked(nx, p.z, spec)) p.x = nx;
    if (!T.blocked(p.x, nz, spec)) p.z = nz;
    if (p.x === x0 && p.z === z0) slide(T, spec, p, vx, vz, xMax);
  }
}

// Both axes are blocked (a wall running diagonally to x and z): try the step turned 15, 30 ... 90 degrees either way and
// take the first free direction, so the player runs along the wall instead of freezing.
const TURNS = [15, 30, 45, 60, 75, 90].flatMap(d => [d, -d]).map(d => d * Math.PI / 180);
function slide(T, spec, p, vx, vz, xMax){
  for (const a of TURNS){
    const c = Math.cos(a), s = Math.sin(a), tx = p.x + vx * c - vz * s, tz = p.z + vx * s + vz * c;
    if (tx >= 0 && tx <= xMax && !T.blocked(tx, tz, spec)){ p.x = tx; p.z = tz; return; }
  }
}

const KEYS = {KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r'};

/** Analog input from the touch stick (touch3d.js): f forward, s right, both -1..1; run = pushed to the rim. */
export const pad = {f: 0, s: 0, run: false};

let lastX = null, placed = null;   // lastX: where the walker left player.metres; placed: a position a scene chose on purpose

/** Put the player at (x, z) and have the walker accept it as it is (no snap back to the road). For scene teleports. */
export function place(G, x, z){
  const pl = G.state.player;
  pl.metres = x; pl.z = z; lastX = x; placed = {x, z};
}

export function createWalker(G, cam, T){
  const held = new Set();
  let shift = false;
  let wasKeys = false;
  addEventListener('keydown', e => { shift = e.shiftKey; if (KEYS[e.code] && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !e.ctrlKey && !e.metaKey) held.add(KEYS[e.code]); });
  addEventListener('keyup', e => { shift = e.shiftKey; held.delete(KEYS[e.code]); });
  addEventListener('blur', () => { held.clear(); shift = false; pad.f = pad.s = 0; pad.run = false; });

  /** Once per frame, before G.tick, only while the active 3D scene allows free walking. */
  return function walk(dtReal){
    const spec = G.spec, pl = G.state.player, total = totalMetres(spec);
    // z is unset (new game, old save) or the logic moved us (truss spider, restart): stand on the road at x
    const onPurpose = placed && placed.x === pl.metres && placed.z === pl.z;
    if (!onPurpose && (pl.z == null || (lastX !== null && pl.metres !== lastX) || T.blocked(pl.metres, pl.z, spec))) pl.z = T.roadZ(pl.metres);
    const kf = (held.has('f') ? 1 : 0) - (held.has('b') ? 1 : 0), ks = (held.has('r') ? 1 : 0) - (held.has('l') ? 1 : 0);
    const f = kf + pad.f, s = ks + pad.s, len = Math.hypot(f, s), mag = Math.min(1, len);   // keys are full strength, the stick is analog
    const keys = mag > 0.05, auto = !keys && pl.moving;   // the Go/Stop toggle still walks straight ahead
    const df = auto ? 1 : f, n = Math.hypot(df, s) || 1;
    // Two clocks: legs run on real time (Shift or the stick's rim = x3); only the Go/Stop auto-walk, a hurry-along tool, runs on the world clock.
    const dist = keys ? walkSpeed(pl.lamp) * dtReal * (shift || pad.run ? RUN : 1) * mag : auto ? walkSpeed(pl.lamp) * dtReal * G.state.clock.speed : 0, h = cam.heading;
    const p = {x: pl.metres, z: pl.z};
    if (dist){
      const ux = (df * Math.cos(h) - s * Math.sin(h)) / n, uz = (df * Math.sin(h) + s * Math.cos(h)) / n;
      moveBy(T, spec, p, ux * dist, uz * dist, total);
    }
    const moved = Math.hypot(p.x - pl.metres, p.z - pl.z) > 1e-6;
    pl.metres = p.x; pl.z = p.z; lastX = p.x; if (placed && (p.x !== placed.x || p.z !== placed.z)) placed = null;
    if (keys){ pl.moving = moved; wasKeys = true; }
    else if (wasKeys){ pl.moving = false; wasKeys = false; }
  };
}
