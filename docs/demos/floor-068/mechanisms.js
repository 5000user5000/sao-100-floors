// Doors, lifts, ladders, bells, the bridge and the oil line: everything here that moves · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { city } from './level/index.js';
import { leaf, railed, fenceId, treadRadius } from './level/gear.js';
import { cable, cogs } from './level/works.js';
import { span } from './level/north.js';
import { t } from './words.js';

const { sin, cos, exp, hypot, min, max, abs, atan2 } = Math;
const { clamp, lerp, smoothstep } = T.MathUtils;
// Start gently, run evenly, settle gently.
export const haul = (k, r = 0.16) => k <= 0 ? 0 : k >= 1 ? 1 : k < r ? k * k / (2 * r * (1 - r)) : k > 1 - r ? 1 - (1 - k) ** 2 / (2 * r * (1 - r)) : (k - r / 2) / (1 - r);
const compass = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const swingBy = { plank: 1.95, iron: 1.78, great: 1.42 };
export const RUNG = 0.42;        // how far from the rungs a climber hangs
const passage = 14;              // seconds down the oil line

// What keeps each lift where it is, said by whoever finds out.
const held = {
  tower: ['配重卡得死死的。上面那口鐘不動，它也不會動。', 'The counterweight is jammed. While the bell above hangs still, so does this.'],
  registry: ['籠子掛在最底下。得有人從下面把閂推開。', 'The cage hangs at the very bottom. Somebody has to throw the bar from below.'],
  rope: ['繩子繃得很直，一直垂到看不見的地方。底下那口鐘還沒有響過。', 'The rope is drawn tight, down past where you can see. The bell at the end of it has not rung.'],
};

export function createMechanisms({ swings, walk, state, save, audio, fx, feel, say = () => {}, onDoor = () => {}, onCar = () => {}, onRing = () => {}, onBridge = () => {}, onJolt = () => {} }) {
  let time = 0;
  const far = new T.Vector3(), swing = new T.Vector3().fromArray(city.swings.swing);
  const heard = (x, y, z, reach = 34) => max(0, 1 - hypot(far.x - x, (far.y - y) * 1.2, far.z - z) / reach);

  // ── Doors ──────────────────────────────────────────────────────────────────
  const doors = new Map(city.doors.filter(d => d.style !== 'fog').map(d => {
    const nx = sin(d.yaw), nz = cos(d.yaw), [cx, cz] = compass[d.from] ?? [nx, nz];
    // Which way it swings is settled by which side it can be opened from.
    return [d.id, { ...d, hinges: [swings['door_' + d.id], swings['door_' + d.id + '_b']].filter(Boolean), nx, nz, way: cx * nx + cz * nz >= 0 ? 1 : -1, k: 0, goal: 0, pace: d.style === 'great' ? 5.2 : d.style === 'iron' ? 1.7 : d.style === 'bones' ? 1.1 : 1.2 }];
  }));
  const wrongSide = (d, p) => { if (!d.from) return false; const [cx, cz] = compass[d.from]; return (p.x - d.at[0]) * cx + (p.z - d.at[2]) * cz < 0; };
  function pose(d) {
    const e = d.style === 'bones' ? d.k * d.k : smoothstep(d.k, 0, 1);
    if (d.style === 'bones') { const g = d.hinges[0]; g.position.y = d.at[1] - 3 * e; g.rotation.z = (d.k > 0 && d.k < 1 ? sin(d.k * 40) * 0.012 : 0); g.visible = d.k < 1; return; }
    d.hinges.forEach((g, i) => { g.rotation.y = swingBy[d.style] * d.way * (i ? -1 : 1) * e; });
  }
  function open(id, { quiet = false } = {}) {
    const d = doors.get(id); if (!d || d.goal) return false;
    d.goal = 1; state['f068_door_' + id] = true;
    if (quiet) { d.k = 1; walk.gate(id, true); pose(d); return true; }
    const [x, y, z] = d.at;
    if (d.style === 'bones') { audio.crumble?.(true); fx.shatter?.({ x, y: y + 1.2, z }, 'bone', 120, 1.6); feel?.emit('slam'); }
    else if (d.style === 'great') { audio.creak?.(2.4); audio.slide?.(); }
    else if (d.style === 'iron') { audio.ratchet?.(3); audio.creak?.(1.2); }
    else audio.creak?.(1);
    save(); onDoor(id); return true;
  }
  function tryDoor(id, p) {
    const d = doors.get(id); if (!d || d.goal) return;
    if (wrongSide(d, p)) { audio.thud?.(0.4); say(d.style === 'iron' ? t('從這一側打不開。', 'It does not open from this side.') : t('推不動。從這一側打不開。', 'It will not move. It does not open from this side.'), 3); return; }
    open(id);
  }

  // ── Lifts ──────────────────────────────────────────────────────────────────
  // Stand in the middle of the plate and it goes. Step off the middle before it will go again.
  const lifts = city.lifts.map(l => {
    const [x, z] = l.at, y = l.stops[l.start], round = !!l.r, half = round ? l.r : min(...l.size) / 2;
    const plate = walk.mover(round ? { x, z, r: l.r, y, t: 0.3 } : { x, z, hx: l.size[0] / 2, hz: l.size[1] / 2, y, t: 0.3 });
    plate.material = 'metal';
    return { id: l.id, name: l.name, needs: l.needs, stops: l.stops, speed: l.speed ?? 5, round, size: l.size, x, z, half, plate, radius: treadRadius(half), cap: swings['tread_' + l.id], body: swings['lift_' + l.id], fences: l.stops.map((_, i) => swings[fenceId({ id: l.id }, i)]),
      stop: l.start, from: l.start, k: 1, span: 1, stood: 0, armed: true, told: -Infinity, notch: 0, sunk: l.stops.map((_, i) => i === l.start ? 1 : 0), home: l.start };
  });
  for (const l of lifts) l.stops.forEach((_, i) => walk.gate(fenceId(l, i), i === l.stop));
  const freeLift = l => !l.needs || state[l.needs];
  function send(l, to) {
    if (l.k < 1 || l.stop === to) return false;
    if (!freeLift(l)) { if (time - l.told > 6) { l.told = time; audio.thud?.(0.5); say(t(...held[l.id]), 5); } return false; }
    l.from = l.stop; l.stop = to; l.k = 0; l.armed = false; l.stood = 0; l.span = abs(l.stops[to] - l.stops[l.from]) / l.speed + 1.1; l.notch = 0;
    walk.gate(fenceId(l, l.from), false); audio.ratchet?.(2); audio.thud?.(0.35); return true;
  }
  function liftCue(rider) {
    const l = lifts.find(q => rider.mover === q.plate);
    if (!l || rider.air) return '';
    if (!freeLift(l)) return t('踏板鎖住了', 'Treadle locked');
    const up = l.stops[1] > l.stops[0] ? 1 : 0;
    if (l.k < 1) return l.stop === up ? t('↑ 上升中', '↑ Rising') : t('↓ 下降中', '↓ Descending');
    if (!l.armed) return t('走出銅圈，再踩一次', 'Step off the brass plate to reset it');
    return l.stop === up ? t('↓ 踩住銅圈下降', '↓ Stand on the brass plate to descend') : t('↑ 踩住銅圈上升', '↑ Stand on the brass plate to rise');
  }
  function moveLifts(dt, rider) {
    for (const l of lifts) {
      const aboard = rider?.mover === l.plate && !rider.air, off = rider ? hypot(rider.pos.x - l.x, rider.pos.z - l.z) : 9;
      if (l.k < 1) {
        l.k = min(1, l.k + dt / l.span);
        const y = lerp(l.stops[l.from], l.stops[l.stop], haul(l.k)), loud = heard(l.x, y, l.z);
        l.plate.y = y;
        const notch = Math.floor(abs(y - l.stops[l.from]) / 1.6);
        if (notch !== l.notch) { l.notch = notch; if (loud > 0) audio.ratchet?.(1, loud * 0.7); }
        if (l.k === 1) { if (loud > 0) { audio.thud?.(0.8 * loud); if (aboard) feel?.emit('guard'); } walk.gate(fenceId(l, l.stop), true); }
      } else if (aboard && off < l.radius) {
        if (l.armed && (l.stood += dt) > 0.35) { if (!send(l, 1 - l.stop)) l.armed = false; }
      } else { l.stood = 0; if (!aboard || off > l.radius + 0.07) l.armed = true; }
      l.body.position.y = l.plate.y;
      const pressed = l.k < 1 || !l.armed ? 1 : min(1, l.stood / 0.35);
      l.cap.position.y = l.plate.y - 0.04 * pressed;
      const departure = l.k < 1 ? l.from : l.stop;
      l.cap.rotation.y = l.stops[departure] > l.stops[1 - departure] ? Math.PI : 0;
      l.sunk.forEach((was, i) => { const goal = l.k === 1 && l.stop === i ? 1 : 0; if (was === goal) return; l.sunk[i] = goal ? min(1, was + dt * 1.7) : max(0, was - dt * 2.4); });
      l.fences.forEach((g, i) => { g.position.y = l.stops[i] - 1.16 * smoothstep(l.sunk[i], 0, 1); });
    }
  }
  // Nobody steps off a moving plate.
  function keep(rider) {
    const l = lifts.find(q => q.k < 1 && rider.mover === q.plate); if (!l) return;
    // A fast roll may cross the deck edge in one frame before the clamp runs.
    // Carry the rider through that frame instead of leaving them falling inside the shaft.
    rider.air = false; rider.vy = 0;
    const p = rider.pos, dx = p.x - l.x, dz = p.z - l.z;
    p.y = l.plate.y;
    if (l.round) { const d = hypot(dx, dz), most = l.half - 0.34; if (d > most) { p.x = l.x + dx / d * most; p.z = l.z + dz / d * most; } }
    else {
      const mx = l.size[0] / 2 - 0.46, mz = l.size[1] / 2 - 0.46;
      p.x = l.x + clamp(dx, -mx, mx); p.z = l.z + clamp(dz, -mz, mz);
    }
  }

  // ── Ladders ────────────────────────────────────────────────────────────────
  // `end` is 0 at the foot and 1 at the head.
  const rungs = city.ladders.map(l => {
    const nx = sin(l.yaw), nz = cos(l.yaw);
    return { ...l, nx, nz, hang: [l.x + nx * RUNG, l.z + nz * RUNG], foot: [l.x + nx * 0.95, l.z + nz * 0.95], head: l.top ?? [l.x - nx * 0.95, l.z - nz * 0.95] };
  });
  let climb = null;
  function mount(id, end) {
    const l = rungs.find(q => q.id === id); if (!l || climb) return false;
    climb = { l, end, phase: 'on', age: 0, from: null, y: end ? l.y1 - 1.25 : l.y0 + 0.1, rung: 0, pace: 0 }; return true;
  }
  // Up is positive. Returns how fast the hands should go, or null once both feet are on the ground.
  function climbing(dt, body, input, fast) {
    const c = climb, l = c.l, p = body.pos; c.age += dt; c.from ??= p.clone(); body.air = false; body.vy = 0;
    if (c.phase === 'on') {
      const k = smoothstep(c.age / (c.end ? 0.8 : 0.4), 0, 1); p.set(lerp(c.from.x, l.hang[0], k), lerp(c.from.y, c.y, k), lerp(c.from.z, l.hang[1], k));
      if (k === 1) c.phase = 'climb'; return c.pace = c.end ? -0.6 : 0.4;
    }
    if (c.phase === 'climb') {
      const v = input * (input < 0 ? fast ? 6.4 : 2.7 : fast ? 3.4 : 2.1); c.y += v * dt; c.pace = v;
      const rung = Math.floor(c.y / 0.36); if (rung !== c.rung) { c.rung = rung; if (rung % 2) audio.rung?.(); }
      if (c.y >= l.y1 - 1.15) { c.phase = 'over'; c.age = 0; c.from = p.clone(); }
      else if (c.y <= l.y0 + 0.02) { p.set(l.foot[0], l.y0, l.foot[1]); climb = null; return null; }
      else p.set(l.hang[0], c.y, l.hang[1]);
      return v;
    }
    // Over the top: up first, then in.
    const k = min(1, c.age / 0.85), up = smoothstep(k, 0, 0.7), on = smoothstep(k, 0.35, 1);
    p.set(lerp(c.from.x, l.head[0], on), lerp(c.from.y, l.y1, up), lerp(c.from.z, l.head[1], on));
    if (k === 1) { climb = null; return null; } return 1.4;
  }

  // ── Bells ──────────────────────────────────────────────────────────────────
  const bells = { birth: { g: swings.birthBell, at: [46, 45, -36], pitch: 'birth' }, rest: { g: swings.restBell, at: [6.2, -37, 42.6], pitch: 'rest' }, hour: { g: swings.hourBell, at: [3.9, 46, -118.2], pitch: 'hour' } };
  for (const b of Object.values(bells)) Object.assign(b, { age: 99, force: 0 });
  function ring(id, force = 1) { const b = bells[id]; b.age = 0; b.force = force; audio.bell?.(b.pitch, 1); onRing(id); }

  // ── The bridge ─────────────────────────────────────────────────────────────
  const bridge = { k: 0, falling: false, down: false };
  const reels = [['reel_w', -1], ['reel_e', 1]].map(([name, s]) => ({ g: swings[name], s }));
  const aim = new T.Vector3();
  for (const s of [-1, 1]) for (const [from, to] of railed(s)) walk.solid({ x: s * 4.34, z: (from + to) / 2, hx: 0.17, hz: (to - from) / 2 + 0.1, y0: -1, y1: 1.1, c: 1, s: 0, low: true, gate: 'leafRails' });
  function setLeaf(k) {
    const a = leaf.up * (1 - k); swings.leaf.rotation.x = -a;
    for (const { g, s } of reels) { aim.set(s * 4.2, 0.3 + 19.3 * sin(a), span.hinge + 19.3 * cos(a)); g.lookAt(aim); g.scale.z = aim.distanceTo(g.position) / 27.2; }
  }
  function settle() { bridge.k = 1; bridge.down = true; bridge.falling = false; setLeaf(1); walk.mover({ x: 0, z: (span.gap + span.hinge) / 2, hx: span.half - 0.2, hz: leaf.length / 2 + 0.25, y: 0.02, t: 0.5 }); walk.gate('leafRails', false); }
  function lower() { if (!bridge.down && !bridge.falling) { bridge.falling = true; bridge.age = 0; bridge.hit = 0; audio.ratchet?.(6); } }

  // ── The oil line ───────────────────────────────────────────────────────────
  // It leaves the great dial and comes down over the whole city, to within a few steps of Mira's oven.
  const car = { g: swings.car, t: cable.dock[state.f068_car_down ? 1 : 0], ride: null, plate: walk.mover({ x: 0, z: 0, hx: 0.85, hz: 0.85, y: -999, t: 0.3 }) };
  function placeCar() { const [x, y, z] = cable.at(car.t); car.g.position.set(x, y - cable.hang, z); Object.assign(car.plate, { x, z, y: y - cable.hang }); car.g.rotation.z = car.ride ? sin(time * 1.3) * 0.02 : sin(time * 0.6) * 0.006; }
  const docked = end => abs(car.t - cable.dock[end]) < 1e-3;
  function board(end, body) {
    if (car.ride) return false;
    if (!docked(end)) { // Send for it. It takes as long as it takes.
      if (!state.f068_cable) { say(t('空的吊架。繩子一直通到鐘面上，但沒有人放車下來。', 'An empty gantry. The rope runs all the way to the dial, but nobody has sent the car down.'), 5); return false; }
      car.ride = { from: 1 - end, to: end, age: 0, empty: true }; audio.ratchet?.(4); say(t('繩子動了。', 'The rope begins to move.'), 2.5); return false;
    }
    state.f068_cable = true; car.ride = { from: end, to: 1 - end, age: -0.7, start: body.pos.clone() }; audio.ratchet?.(5); audio.creak?.(1); return true;
  }
  function moveCar(dt, body) {
    const r = car.ride;
    if (!r) { placeCar(); return; }
    r.age += dt; const k = haul(clamp(r.age / (r.empty ? 5 : passage), 0, 1), 0.2);
    car.t = lerp(cable.dock[r.from], cable.dock[r.to], k); placeCar();
    if (!r.empty) { const g = car.g.position, on = smoothstep(r.age, -0.7, 0); body.pos.set(lerp(r.start.x, g.x, on), lerp(r.start.y, g.y, on), lerp(r.start.z, g.z, on)); body.air = false; body.vy = 0; if (time - (r.tick ?? 0) > 0.42) { r.tick = time; audio.ratchet?.(1, 0.35); } }
    if (k >= 1) {
      state.f068_car_down = r.to === 1; car.ride = null; audio.thud?.(0.7);
      onCar();
      if (!r.empty) { feel?.emit('guard'); const [x, y, z] = city.sites[r.to ? 'cableFoot' : 'cableTop']; body.pos.set(x, y, z); return save(), 'landed'; }
      save();
    }
  }

  // ── The great clock ────────────────────────────────────────────────────────
  // It tries to go on, and something holds it. With its pin back it turns.
  const wheels = cogs.map(c => ({ ...c, g: swings['cog_' + c.id], axis: { x: 'x', y: 'y', z: 'z' }[c.face] }));
  let turned = 0, next = 7, shiver = 9;
  function clockwork(dt) {
    shiver += dt;
    if (state.f068_pin_back) turned += dt * 0.22;
    else if ((next -= dt) <= 0) { next = 12 + 5 * abs(sin(time * 7.3)); shiver = 0; const loud = heard(0, 40, -122, 46); audio.jolt?.(loud); onJolt(loud); }
    const strain = state.f068_pin_back ? 0 : (smoothstep(shiver, 0, 0.12) - smoothstep(shiver, 0.12, 0.5)) * 0.055 + sin(shiver * 46) * 0.006 * exp(-shiver * 4);
    for (const w of wheels) w.g.rotation[w.axis] = (turned + strain) * w.ratio;
    swings.minute.rotation.y = -strain * 0.05 - (state.f068_pin_back ? turned * 0.004 : 0);
    swings.studyMinute.rotation.x = -swings.minute.rotation.y;
  }

  // Set everything the way it was left.
  for (const d of doors.values()) if (state['f068_door_' + d.id]) open(d.id, { quiet: true });
  if (state.f068_bell_birth && state.f068_bell_rest) settle(); else setLeaf(0);
  placeCar();

  return {
    doors, lifts, liftCue, ladders: rungs, bells, bridge, car, open, tryDoor, wrongSide: (id, p) => wrongSide(doors.get(id), p), send, mount, climbing, ring, lower, board, keep,
    get climb() { return climb; }, get riding() { return car.ride && !car.ride.empty ? car.ride : null; },
    // The step where you leave the ladder, if you have to.
    letGo(body) { if (!climb || climb.phase !== 'climb') return false; const l = climb.l; body.pos.x = l.foot[0]; body.pos.z = l.foot[1]; body.air = true; body.vy = 0; body.peak = body.pos.y; climb = null; return true; },
    // Put the lifts back where the floor keeps them.
    reset() { climb = null; car.ride = null; for (const l of lifts) { const at = l.id === 'registry' && state.f068_lift_ready ? l.stop : l.home; if (l.k < 1 || l.stop !== at) { l.stop = l.from = at; l.k = 1; l.plate.y = l.stops[at]; l.sunk = l.stops.map((_, i) => i === at ? 1 : 0); l.stops.forEach((_, i) => walk.gate(fenceId(l, i), i === at)); } l.armed = false; l.stood = 0; } },
    // Which lift could be called from here, and to which stop.
    call(p) { for (const l of lifts) { const i = l.stops.findIndex(y => abs(y - p.y) < 1); if (i >= 0 && (l.stop !== i || l.k < 1) && hypot(p.x - l.x, p.z - l.z) < l.half + 1.9) return { l, stop: i }; } return null; },
    update(dt, body, eye) {
      time += dt; far.copy(eye);
      for (const d of doors.values()) if (d.k < d.goal) { d.k = min(1, d.k + dt / d.pace); if (d.k > 0.4) walk.gate(d.id, true); pose(d); if (d.k === 1 && d.style !== 'bones') audio.thud?.(d.style === 'great' ? 0.9 : 0.3); }
      moveLifts(dt, body); const landed = moveCar(dt, body); clockwork(dt);
      for (const b of Object.values(bells)) { b.age += dt; b.g.rotation.x = b.age < 14 ? sin(b.age * 2.5) * exp(-b.age * 0.32) * 0.42 * b.force : 0; }
      // A short creak as the empty seat turns back at the top of its arc.
      if (cos((time - dt) * 1.35) > 0 && cos(time * 1.35) <= 0 && heard(swing.x, swing.y, swing.z, 16)) {
        audio.at?.(swing, 'rope');
      }
      swings.swing.rotation.x = sin(time * 1.35) * (0.07 + 0.05 * sin(time * 0.23));
      if (bridge.falling) {
        bridge.age += dt; const a = bridge.age - 0.7;
        if (a > 0) {
          const drop = min(1, (a / 1.7) ** 2.4), after = a - 1.7; bridge.k = after < 0 ? drop : 1 - max(0, sin(after * 9)) * 0.05 * exp(-after * 4.5); setLeaf(bridge.k);
          if (after >= 0 && !bridge.hit) { bridge.hit = 1; onBridge(); audio.thud?.(1.4); audio.slide?.('bridge'); feel?.emit('slam'); for (const x of [-3, 0, 3]) fx.shatter?.({ x, y: 0.2, z: span.gap }, 'ash', 60, 2); }
          if (after > 1.2) settle();
        }
      }
      return landed;
    },
    turn: (x, z) => atan2(-x, -z),
  };
}
