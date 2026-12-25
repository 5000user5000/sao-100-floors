// Prototype: the player part (blows, dodge, hit points, crystals) stands in until the tower has a shared combat system.
// Rules of the fight with the Gale-Breaker Vane-Arbiter, first phase (boss.md §2–3), for one player. No drawing here: the room
// reads the state and the events, the tests run it without a page. Metres, seconds, radians; facing 0 looks to +z.
//
// The loop: cut one ankle joint until it gives → the knight kneels and its flywheel comes within reach → strike the wheel.
// Wind drives the knight. Shut both windward gates and its cleave is short, its landing slow and it cannot reverse the wheel.
import { covers, resolveArea } from '../../shared/ground-warn/ground-warn-core.js';

export const RULES = {
  ring: 32.6, bars: 7, phaseEnd: 4,             // the second phase starts when the fifth bar from the bottom is empty
  joint: 18, jointHp: 0.015, wheelHp: 0.05,      // cuts to break an ankle; bars lost for each cut
  kneel: { down: 1.1, hold: 8, calmHold: 11, rise: 1.5 },
  player: { hp: 100, walk: 4.8, run: 8.8, swing: 0.4, hitAt: 0.16, reach: 1.9, wheelReach: 2.7, dodge: 0.38, dodgeSpeed: 13, safe: 0.34, dodgeWait: 0.8, crystals: 3, heal: 45, healTime: 1.2 },
  wind: { angle: Math.PI * 7 / 6, gates: [0, 1], shut: 26, winch: 2.2, winchReach: 2.6 }, // blows in between gates 0 and 1
  cleave: { aim: 0.5, windup: 0.75, time: 0.55, rest: 1.2, width: 8, near: 14, wind: 16, hurt: 48, knock: 9 },
  sweep: { aim: 0.35, windup: 0.85, time: 0.3, rest: 1.0, radius: 15, turn: 1.2, half: 1.75, hurt: 36, knock: 15 },
  drop: { aim: 0.4, windup: 1.35, time: 0.12, rest: 0.9, calmRest: 1.6, radius: 6, height: 6, hurt: 44, knock: 9 },
  counter: { aim: 0, windup: 0.6, time: 1.3, rest: 0.6, radius: 6, after: 9, hurt: 22, knock: 11, stagger: 1.5 }
};
const TURN = 0.9, PACE = 3.4, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** hooks.feet(): [[x, z], [x, z]] left and right ankle; hooks.gap(i): metres from the player to that foot; hooks.wheel(): [x, z];
 *  hooks.push(p): moves the player out of what stands in the way; hooks.bound(p, r): keeps the player in, instead of the ring of radius r. All may be left out. winches: [{x, z}, …] by gate. */
export function createFight({ winches, random = Math.random, hooks = {} }) {
  const R = RULES, events = [], emit = (id, more) => events.push({ id, ...more });
  const windX = Math.cos(R.wind.angle), windZ = -Math.sin(R.wind.angle);
  const p = { x: 0, y: 0, z: 23, vx: 0, vz: 0, kx: 0, kz: 0, yaw: Math.PI, hp: R.player.hp, crystals: 0, swing: 0, struck: false, combo: 0, dodge: 0, dx: 0, dz: 0, safe: 0, wait: 0, stagger: 0, heal: 0, winch: -1 };
  const b = { x: 0, z: 0, y: 0, yaw: 0, vx: 0, vz: 0, hp: R.bars, joints: [0, 0], state: 'sleep', t: 0, move: null, last: null, side: 1, streak: 0, wait: 1, wheel: 'stop' };
  const wind = { x: windX, z: windZ, angle: R.wind.angle, power: 0.2, shut: [0, 0], turned: [0, 0] };
  let area = null, move = null, time = 0;

  const feet = () => hooks.feet?.() ?? [1, -1].map((k) => [b.x + Math.cos(b.yaw) * 1.45 * k, b.z - Math.sin(b.yaw) * 1.45 * k]);
  const gap = (i) => hooks.gap?.(i) ?? Math.hypot(p.x - feet()[i][0], p.z - feet()[i][1]) - 1;
  const wheel = () => hooks.wheel?.() ?? [b.x + Math.sin(b.yaw) * 3.8, b.z + Math.cos(b.yaw) * 3.8];
  const calm = () => wind.shut.every((t) => t > 0), far = () => Math.hypot(p.x - b.x, p.z - b.z), toPlayer = () => Math.atan2(p.x - b.x, p.z - b.z);
  const go = (state) => { b.state = state; b.t = 0; };

  function reset(short = false) {
    Object.assign(p, { x: 0, y: 0, z: 23, vx: 0, vz: 0, kx: 0, kz: 0, yaw: Math.PI, hp: R.player.hp, crystals: R.player.crystals, swing: 0, dodge: 0, safe: 0, wait: 0, stagger: 0, heal: 0, winch: -1 });
    Object.assign(b, { x: 0, z: 0, y: 0, yaw: 0, vx: 0, vz: 0, hp: R.bars, joints: [R.joint, R.joint], move: null, last: null, streak: 0, wait: 1.2, wheel: 'stop' });
    wind.shut = [0, 0]; wind.turned = [0, 0]; area = move = null; time = 0;
    b.enter = short ? 2.2 : 5.4; go('enter'); emit('enter', { short });
  }
  function hurt(amount, knock, fromX, fromZ, stagger = 0.45) {
    if (p.safe > 0 || p.hp <= 0) return false;
    const d = Math.hypot(p.x - fromX, p.z - fromZ) || 1;
    p.hp = Math.max(0, p.hp - amount); p.kx = (p.x - fromX) / d * knock; p.kz = (p.z - fromZ) / d * knock;
    p.stagger = stagger; p.safe = 0.7; p.swing = p.heal = 0; p.winch = -1;
    emit('hurt', { amount });
    if (!p.hp) emit('fallen');
    return true;
  }

  // ── The knight ──────────────────────────────────────────────────────
  function choose() {
    const d = far();
    if (b.streak >= R.counter.after && !calm() && d < 8) return 'counter';
    const list = d > 11 ? [['cleave', 3], ['drop', 2]] : [['sweep', 3], ['drop', 2], ['cleave', 1]];
    const free = list.filter(([n]) => n !== b.last), sum = free.reduce((s, [, w]) => s + w, 0);
    let r = random() * sum;
    for (const [n, w] of free) if ((r -= w) <= 0) return n;
    return free[0][0];
  }
  function begin(name) {
    b.move = b.last = name; move = { hit: false, k: 0 }; b.streak = name === 'counter' ? 0 : b.streak;
    const m = R[name];
    if (name === 'cleave') area = resolveArea({ x: b.x, z: b.z, facing: toPlayer(), length: 10, width: m.width });
    if (name === 'sweep') { b.side = wrap(toPlayer() - b.yaw) >= 0 ? 1 : -1; area = resolveArea({ x: b.x, z: b.z, radius: m.radius, facing: b.yaw + b.side * m.turn, halfAngle: m.half }); }
    if (name === 'drop') { area = resolveArea({ x: p.x, z: p.z, radius: m.radius }); move.from = [b.x, b.z]; b.high = calm() ? m.height / 2 : m.height; }
    if (name === 'counter') area = resolveArea({ x: b.x, z: b.z, radius: m.radius });
    go('windup'); emit('tell', { move: name });
  }
  const line = (facing) => { // how far the cleave carries: the wind behind it adds to it, and it stops before the rail
    const tail = Math.max(0, Math.sin(facing) * windX + Math.cos(facing) * windZ), want = calm() ? R.cleave.near * 0.7 : R.cleave.near + R.cleave.wind * tail * wind.power;
    let go = 0; while (go < want && Math.hypot(b.x + Math.sin(facing) * (go + 1), b.z + Math.cos(facing) * (go + 1)) < 25) go++;
    return go;
  };
  function kneel(i) {
    b.joints[i] = 0; area = null; move = null; b.move = null; b.wheel = 'slow'; b.y = 0; b.vx = b.vz = 0; b.streak = 0;
    go('kneelDown'); emit('kneel', { ankle: i });
  }
  function boss(dt) {
    b.t += dt;
    const turn = (to, rate) => { b.yaw = wrap(b.yaw + clamp(wrap(to - b.yaw), -rate * dt, rate * dt)); };
    b.vx = b.vz = 0;
    if (b.state === 'enter') {
      if (b.t >= b.enter * 0.45 && b.wheel === 'stop') { b.wheel = 'on'; emit('spread'); }
      if (b.t >= b.enter) { b.wait = 0.8; go('stalk'); emit('start'); }
    } else if (b.state === 'stalk') {
      const d = far();
      turn(toPlayer(), TURN);
      if (d > 9) { const k = PACE * clamp(Math.cos(wrap(toPlayer() - b.yaw)), 0, 1); b.vx = Math.sin(b.yaw) * k; b.vz = Math.cos(b.yaw) * k; }
      if (b.t >= b.wait) begin(choose());
    } else if (b.state === 'windup') {
      const m = R[b.move], aiming = b.t < m.aim;
      if (b.move === 'cleave') {
        if (aiming) { area.facing = toPlayer(); area.length = line(area.facing) + 9; }
        turn(area.facing, 5);
      }
      if (b.move === 'drop') {
        if (b.t < m.aim) { const r = Math.min(1, 25 / (Math.hypot(p.x, p.z) || 1)); area.x = p.x * r; area.z = p.z * r; }
        const k = clamp(b.t / m.windup, 0, 1), e = k * k * (3 - 2 * k);
        b.x = move.from[0] + (area.x - move.from[0]) * e; b.z = move.from[1] + (area.z - move.from[1]) * e;
        b.y = Math.sin(Math.PI * Math.min(1, k * 0.94 + 0.02)) * b.high; turn(toPlayer(), 1.5);
      }
      const total = b.move === 'drop' ? m.windup : m.aim + m.windup;
      move.k = clamp(b.t / total, 0, 1);
      if (b.move === 'counter') b.wheel = 'back';
      if (b.t >= total) { move.x = b.x; move.z = b.z; move.go = b.move === 'cleave' ? area.length - 9 : 0; go('act'); emit('act', { move: b.move }); }
    } else if (b.state === 'act') {
      const m = R[b.move], k = clamp(b.t / m.time, 0, 1);
      if (b.move === 'cleave') {
        const e = 1 - (1 - k) ** 2, s = Math.sin(area.facing), c = Math.cos(area.facing);
        b.x = move.x + s * move.go * e; b.z = move.z + c * move.go * e;
        const along = (p.x - move.x) * s + (p.z - move.z) * c;
        if (!move.hit && covers(area, p.x, p.z) && along <= move.go * e + 9) move.hit = hurt(m.hurt, m.knock, p.x - s, p.z - c);
      }
      if (b.move === 'sweep' && k >= 0.4 && !move.hit && covers(area, p.x, p.z)) move.hit = hurt(m.hurt, m.knock, b.x, b.z, 0.6);
      if (b.move === 'drop') { b.y = 0; if (!move.hit && covers(area, p.x, p.z)) move.hit = hurt(m.hurt, m.knock, b.x, b.z); }
      if (k >= 1) { emit('land', { move: b.move }); b.rest = b.move === 'drop' && calm() ? m.calmRest : m.rest; area = null; if (b.move === 'counter') b.wheel = 'on'; go('recover'); }
    } else if (b.state === 'recover') {
      if (b.move === 'cleave') { const k = Math.max(0, 1 - b.t / 0.6) * 5; b.vx = Math.sin(b.yaw) * k; b.vz = Math.cos(b.yaw) * k; }
      if (b.t >= b.rest) { b.move = null; b.wait = 0.7 + random() * 0.7; go('stalk'); }
    } else if (b.state === 'kneelDown') { if (b.t >= R.kneel.down) go('kneel'); }
    else if (b.state === 'kneel') { if (b.t >= (calm() ? R.kneel.calmHold : R.kneel.hold)) { go('rise'); emit('rise'); } }
    else if (b.state === 'rise') { if (b.t >= R.kneel.rise) { b.joints = b.joints.map((j) => j || R.joint); b.wheel = 'on'; b.wait = 0.6; go('stalk'); } }
    b.x += b.vx * dt; b.z += b.vz * dt;
    const r = Math.hypot(b.x, b.z); if (r > 26) { b.x *= 26 / r; b.z *= 26 / r; }
  }

  // ── The player ──────────────────────────────────────────────────────
  /** What a blow would reach now: 'wheel', ankle 0 or 1, or null. */
  function target(extra = 0) {
    if (b.state === 'kneel') { const [x, z] = wheel(); if (Math.hypot(p.x - x, p.z - z) < R.player.wheelReach + extra) return 'wheel'; }
    if (['enter', 'sleep', 'kneelDown', 'kneel', 'rise', 'done'].includes(b.state) || b.y > 0.6) return null;
    const g = [gap(0), gap(1)], i = g[0] <= g[1] ? 0 : 1;
    return g[i] < R.player.reach + extra ? i : null;
  }
  function strike() {
    const at = target();
    if (at === null) return;
    if (b.move === 'counter' && b.state === 'act') { const c = R.counter; p.safe = 0; hurt(c.hurt, c.knock, b.x, b.z, c.stagger); emit('bounced'); return; }
    if (at === 'wheel') { b.hp -= R.wheelHp; emit('hit', { at, heavy: true, value: Math.round(R.wheelHp * 1000) }); }
    else { b.joints[at] -= 1; b.hp -= R.jointHp; b.streak += 1; emit('hit', { at, heavy: false, value: Math.round(R.jointHp * 1000) }); }
    if (b.hp <= R.phaseEnd + 1e-6) { b.hp = R.phaseEnd; area = move = null; b.move = null; b.y = 0; go('done'); emit('cleared', { time }); }
    else if (at !== 'wheel' && b.joints[at] <= 0) kneel(at);
  }
  function player(dt, input) {
    const P = R.player, held = p.stagger > 0 || p.dodge > 0;
    for (const k of ['stagger', 'safe', 'wait']) p[k] = Math.max(0, p[k] - dt);
    const len = Math.hypot(input.x ?? 0, input.z ?? 0), ix = len ? input.x / Math.max(1, len) : 0, iz = len ? input.z / Math.max(1, len) : 0;
    if (input.dodge && !p.wait && !held) {
      p.dodge = P.dodge; p.safe = Math.max(p.safe, P.safe); p.wait = P.dodgeWait; p.swing = p.heal = 0; p.winch = -1;
      p.dx = len ? ix / Math.hypot(ix, iz) : Math.sin(p.yaw); p.dz = len ? iz / Math.hypot(ix, iz) : Math.cos(p.yaw); emit('dodge');
    }
    if (input.heal && !held && !p.heal && p.crystals && p.hp < P.hp) { p.heal = P.healTime; p.swing = 0; emit('healing'); }
    if (p.heal > 0 && (p.heal -= dt) <= 0) { p.heal = 0; p.crystals--; p.hp = Math.min(P.hp, p.hp + P.heal); emit('healed'); }
    if (input.attack && !held && !p.heal && p.swing <= 0.08) { // turns to what is near, so that the camera is free
      p.swing = P.swing; p.struck = false; p.combo++;
      const at = target(1.4), to = at === 'wheel' ? wheel() : at === null ? null : feet()[at];
      if (to) p.yaw = Math.atan2(to[0] - p.x, to[1] - p.z);
      emit('swing', { combo: p.combo });
    }
    if (p.swing > 0) { p.swing = Math.max(0, p.swing - dt); if (!p.struck && P.swing - p.swing >= P.hitAt) { p.struck = true; strike(); } }
    // Winches
    p.winch = -1;
    if (input.hold && !held && !p.swing && !p.heal && !len) R.wind.gates.forEach((g, i) => { if (!wind.shut[i] && Math.hypot(p.x - winches[g].x, p.z - winches[g].z) < R.wind.winchReach) p.winch = i; });
    if (p.winch >= 0) {
      const i = p.winch;
      if ((wind.turned[i] += dt) >= R.wind.winch) { wind.turned[i] = 0; wind.shut[i] = R.wind.shut; p.winch = -1; emit('shut', { gate: R.wind.gates[i], calm: calm() }); }
    }
    // Moving, and what the wind does to it
    const slow = p.swing ? 0.35 : p.heal ? 0.35 : 1, tail = ix * windX + iz * windZ, speed = held ? 0 : (input.run ? P.run : P.walk) * slow * (1 + 0.12 * tail * wind.power), k = Math.min(1, dt * 11);
    p.vx += (ix * speed - p.vx) * k; p.vz += (iz * speed - p.vz) * k;
    if (p.dodge > 0) { p.dodge = Math.max(0, p.dodge - dt); p.vx = p.dx * P.dodgeSpeed; p.vz = p.dz * P.dodgeSpeed; }
    const drift = p.winch >= 0 || b.state === 'enter' ? 0 : wind.power * (p.dodge || p.stagger ? 2.4 : len ? 1 : 0.35), f = Math.exp(-4.5 * dt);
    p.x += (p.vx + p.kx + windX * drift) * dt; p.z += (p.vz + p.kz + windZ * drift) * dt; p.kx *= f; p.kz *= f;
    hooks.push?.(p);
    const r = Math.hypot(p.x, p.z); if (hooks.bound) hooks.bound(p, R.ring); else if (r > R.ring) { p.x *= R.ring / r; p.z *= R.ring / r; }
    if (!p.swing && !p.stagger && Math.hypot(p.vx, p.vz) > 0.3) p.yaw += wrap(Math.atan2(p.vx, p.vz) - p.yaw) * Math.min(1, dt * 14);
  }

  return {
    /** Walking about without a fight. */
    roam(dt, input) { wind.power = 0; player(dt, { x: input.x, z: input.z, run: input.run }); },
    p, b, wind, events, reset, target, calm,
    get area() { return area; }, get progress() { return move?.k ?? 1; }, get time() { return time; },
    /** input: {x, z: way to go in the world, run, attack, dodge, heal: pressed now, hold: held} */
    step(dt, input = {}) {
      if (b.state === 'sleep' || p.hp <= 0) return;
      time += dt;
      wind.shut.forEach((t, i) => { if (t > 0 && (wind.shut[i] = Math.max(0, t - dt)) === 0) emit('open', { gate: R.wind.gates[i] }); });
      const want = b.state === 'enter' && b.wheel === 'stop' ? 0.2 : 1 - 0.38 * wind.shut.filter((t) => t > 0).length;
      wind.power += (want - wind.power) * Math.min(1, dt * 1.5);
      player(dt, input);
      if (p.hp > 0 && b.state !== 'done') boss(dt);
    }
  };
}
