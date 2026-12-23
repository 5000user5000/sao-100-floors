// All the ways they wait, and the one thing that gives each of them away · MIT · AI-assisted · @5000user5000
const { sin, cos, min, max, hypot, abs, PI } = Math;
export const ease = (x, a, b) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;

// Slide a body from where it was hiding to where it can stand, over a hop of height `arc`.
function out(f, k, arc = 0) { const [x, y, z] = f.from, [u, v, w] = f.l.to; f.pos.set(mix(x, u, k), mix(y, v, k) + sin(k * PI) * arc, mix(z, w, k)); }

// Each style is told to `place` somebody, let them `wait`, decide whether they `sense` you, and carry them through getting up.
// `run` says when that is over. `w` is the world, as foes.js lends it.
export const styles = {
  // In plain sight. Most of them are looking the other way.
  watch: {
    near: 11, time: 0.4, settled: true,
    sense(f, dt, w) {
      const { near = 11, heard = 2.6 } = f.l; if (f.flat > near || abs(w.pos.y - f.pos.y) > 3.4) return false;
      const loud = f.flat < (w.game.fight.running ? 7 : heard), front = abs(w.off(f)) < 1.2;
      f.aware = (loud || front) && w.sees(f) ? (f.aware ?? 0) + dt * (f.flat < 5 ? 3 : 1.4) : max(0, (f.aware ?? 0) - dt * 0.5); return f.aware > 0.5;
    },
    // Somebody at work can be heard from round the corner.
    wait(f, dt, w) { const { work } = f.l; if (!work) return; const [, , span = 2.4] = work, k = (w.time + f.stride * 0.7) % span, struck = k > span * 0.62; if (struck && !f.beat && f.flat < 24) { w.sound(f, 'thud', 0.42); w.puff(f, 'stone', 7, 0.6, 1.1); } f.beat = struck; },
    look(f) { const { work, pose } = f.l; return f.phase === 'opening' ? [null, 5] : work ? f.beat ? [work[1], 20] : [work[0], 3.6] : [pose ?? null, 5]; },
  },
  // On their knees among everybody else. They let you go by first.
  // What gives them away: there is still a little fire under the ash.
  kneel: {
    pose: 'kneel', back: true, near: 5.2, time: 1.35, breath: 0.17,
    open(f, w) { w.sound(f, 'rustle', 620, 0.16, 0.9, 0, 300); w.puff(f, 'ash', 26, 0.7); },
    look: f => f.phase === 'hidden' ? [f.l.pose ?? 'kneel', 6] : f.age < 0.5 ? ['stir', 5] : f.age < 1 ? ['rise', 6] : [null, 5],
  },
  // Upside down in the dark, over the one place where you have to walk.
  // What gives them away: ash sifting down, and the wet floor.
  hang: {
    pose: 'hang', near: 1.5, storey: 14, hung: true,
    place(f, w) { f.floor = f.l.at[1]; f.pos.y = w.roof(f) - f.k.tall * 1.02; },
    wait(f, dt, w) { if ((f.tick = (f.tick ?? 1.2) - dt) < 0 && f.flat < 20) { f.tick = 1.1 + Math.random() * 1.5; w.fx.sift({ x: f.pos.x, y: f.pos.y + 0.2, z: f.pos.z }, 4); if (f.flat < 6) w.sound(f, 'creep', 0.5); } },
    open(f, w) { f.vy = 0; f.landed = 0; w.sound(f, 'rustle', 900, 0.12, 0.3); w.fx.sift({ x: f.pos.x, y: f.pos.y + 0.6, z: f.pos.z }, 16); },
    run(f, dt, w) {
      if (!f.landed) {
        if (f.age < 0.2) return false;
        f.vy -= 20 * dt; f.pos.y += f.vy * dt; if (f.pos.y > f.floor) return false;
        f.pos.y = f.floor; f.landed = f.age; w.sound(f, 'thud', 0.9); w.puff(f, 'ash', 34, 0.2); w.shake(f, 0.5); w.burst(f, 1.5, 22); return false;
      }
      return f.age - f.landed > 0.75;
    },
    look: f => f.phase === 'hidden' ? ['hang', 4] : f.landed ? f.age - f.landed < 0.35 ? ['land', 24] : ['rise', 6] : ['drop', 14],
  },
  // Eight fingers on the edge of a bridge.
  ledge: {
    pose: 'cling', near: 1.75, storey: 2.6, hung: true,
    place(f) { f.floor = f.l.at[1]; f.pos.y = f.floor - f.k.tall * 1.13; f.from = [f.pos.x, f.pos.y, f.pos.z]; },
    open(f, w) { w.sound(f, 'crumble', false); w.sound(f, 'creep', 1.4); },
    run(f, dt, w) {
      const { age } = f;
      if (!f.done && age > 0.44) { f.done = true; w.grab(f, { x: f.pos.x, y: f.floor, z: f.pos.z }, 1.7, 12); }
      if (age > 0.7) { const k = ease(age, 0.7, 1.7); f.pos.y = mix(f.from[1], f.l.to[1], ease(age, 0.7, 1.35)); f.pos.x = mix(f.from[0], f.l.to[0], ease(age, 1.15, 1.7)); f.pos.z = mix(f.from[2], f.l.to[2], ease(age, 1.15, 1.7)); w.turn(f, w.angle(f.pos, w.pos), age > 1.2 ? 5 : 0, dt); if (k === 1) return age > 1.95; }
      return false;
    },
    look: f => f.phase === 'hidden' ? ['cling', 6] : f.age < 0.62 ? ['reachUp', 16] : f.age < 1.35 ? ['cling', 7] : ['rise', 7],
  },
  // Under the bed. Everyone has always known there was somebody under the bed.
  bed: {
    pose: 'drag', near: 1.9, storey: 1.4, hung: true,
    place(f) { f.from = [f.pos.x, f.pos.y, f.pos.z]; },
    open(f, w) { w.sound(f, 'creep', 1.6); w.sound(f, 'rustle', 1400, 0.1, 0.3); },
    run(f, dt, w) { if (!f.done && f.age > 0.4) { f.done = true; w.grab(f, f.pos, 1.8, 14); } if (f.age > 0.7) out(f, ease(f.age, 0.7, 1.5)); return f.age > 2; },
    look: f => f.phase === 'hidden' || f.age < 0.5 ? ['drag', 18] : f.age < 1.4 ? ['crawl', 7] : ['rise', 6],
  },
  // A ridge runs through the ash towards you, faster than you can walk.
  ash: {
    near: 10.5, storey: 3, hung: true, mound: true,
    place(f, w) { f.pos.y = w.floor(f.pos.x, f.pos.z, f.l.at[1] + 1) - 1.25; f.step = 0; },
    open(f, w) { f.step = 0; w.sound(f, 'burrow'); },
    run(f, dt, w) {
      const { pos } = w, ground = w.floor(f.pos.x, f.pos.z, pos.y + 1.2); f.pos.y = ground - (f.step < 2 ? 1.25 : 0);
      if (f.step === 0) {
        const far = f.flat; w.turn(f, w.angle(f.pos, pos), 9, dt); if (far > 2.9) w.slide(f, -sin(f.yaw) * 5.6 * dt, -cos(f.yaw) * 5.6 * dt);
        if ((f.tick = (f.tick ?? 0) - dt) < 0) { f.tick = 0.16; w.sound(f, 'burrow'); w.fx.spark({ x: f.pos.x, y: ground + 0.12, z: f.pos.z }, 'ash', 5); }
        if (far <= 3.1 || f.age > 3.4) { f.step = 1; f.mark = f.age; w.sound(f, 'growl', 0.4); }
      } else if (f.step === 1) {
        w.turn(f, w.angle(f.pos, pos), 7, dt); if (f.age - f.mark > 0.46) { f.step = 2; f.pos.y = ground; w.puff(f, 'ash', 60, 0.3); w.sound(f, 'thud', 0.6); w.leap(f, 'spring'); }
      }
      return false;
    },
    look: () => ['growl', 8],
  },
  // One of twelve. What gives it away: no ash has settled round its feet.
  stand: {
    pose: 'attend', near: 3, back: true, storey: 2.4, sheathed: true,
    place(f) { f.from = [f.pos.x, f.pos.y, f.pos.z]; },
    open(f, w) { w.sound(f, 'grind', 1.2); w.puff(f, 'dust', 40, 1.2); },
    run(f, dt, w) { w.turn(f, w.angle(f.pos, w.pos), 1.6, dt); if (f.l.to) out(f, ease(f.age, 0.35, 0.95), 0.25); if (!f.done && f.age > 0.95) { f.done = true; w.sound(f, 'thud', 1); w.shake(f, 0.6); } return f.age > 1.15; },
    look: f => f.phase === 'hidden' ? ['attend', 8] : f.age < 0.5 ? ['attend', 8] : ['raise', 5], turn: f => f.phase === 'hidden' ? 0 : 0.4,
  },
  // An empty suit in a corridor of empty suits. It only ever moves while you are not looking at it.
  creep: {
    pose: 'attend', sheathed: true, storey: 2.6,
    sense(f, dt, w) {
      const { box } = f.l, { pos } = w; f.still = true;
      if (!f.loose) { if (pos.x > box[0] && pos.x < box[2] && pos.z > box[1] && pos.z < box[3] && abs(pos.y - f.pos.y) < 2 && w.unseen(f)) { f.loose = true; if (f.l.to) f.pos.set(...f.l.to); } return false; }
      if (f.flat > 26 || abs(pos.y - f.pos.y) > 7) return false;
      if (!w.unseen(f)) { f.gaze = w.off(f); return false; }
      // Three clinks of plate, and it is a pillar nearer.
      f.still = false; if (f.flat > 2.3) { w.go(f, pos, 3.4, dt); if ((f.tick = (f.tick ?? 0) - dt) < 0) { f.tick = 0.42; w.sound(f, 'plate'); } return false; }
      return true;
    },
    open(f, w) { w.sound(f, 'raise'); w.begin(f, 'reap'); },
    look: f => [f.loose ? f.still ? 'attend' : null : 'attend', f.still && f.loose ? 90 : 10], turn: f => f.loose ? max(-1, min(1, f.gaze ?? 0)) : 0,
  },
  // On a shelf in the wall, with everybody else's bones.
  niche: {
    pose: 'heap', near: 2.6, storey: 2.6, hung: true,
    place(f) { f.from = [f.pos.x, f.pos.y, f.pos.z]; },
    open(f, w) { w.sound(f, 'crumble', false); },
    run(f, dt, w) { if (f.age > 0.42 && !f.done) { f.done = true; w.sound(f, 'crumble', true); w.puff(f, 'bone', 14, 0.4); } out(f, ease(f.age, 0.42, 0.95), 0.12); w.turn(f, w.angle(f.pos, w.pos), 5, dt); return f.age > 1.6; },
    look: f => f.phase === 'hidden' ? ['heap', 6] : f.age < 0.42 ? ['reachOut', 14] : f.age < 1.05 ? ['land', 12] : ['rise', 6],
  },
  // Just past the corner.
  lurk: {
    pose: 'lurk', storey: 2.2,
    place(f) { f.from = [f.pos.x, f.pos.y, f.pos.z]; },
    run(f, dt, w) { const k = f.l.to ? ease(f.age, 0, 0.3) : 1; if (f.l.to) out(f, k); w.turn(f, w.angle(f.pos, w.pos), 9, dt); if (k < 1) return false; if (f.flat > 3.6) return true; w.begin(f, f.l.blow ?? f.k.blows[0][0]); return false; },
    open(f, w) { w.sound(f, 'rustle', 1500, 0.14, 0.22); }, look: f => [f.phase === 'hidden' ? 'lurk' : 'drawIn', 14],
  },
  // A door that was painted shut until you had your back to it.
  door: {
    pose: 'lurk', storey: 2.2,
    open(f, w) { if (w.mech.open(f.l.door)) { w.sound(f, 'thud', 1); w.sound(f, 'crack'); } },
    run: f => f.age > (f.l.wait ?? 0) + 0.5, look: f => [f.phase === 'hidden' ? 'lurk' : 'drawIn', 10],
  },
  // A chair scrapes back.
  seat: {
    pose: 'sit', storey: 2.2, hung: true,
    place(f) { f.from = [f.pos.x, f.pos.y, f.pos.z]; },
    open(f, w) { w.sound(f, 'creak', 0.6, 2.4); w.sound(f, 'knock'); },
    run(f, dt, w) { out(f, ease(f.age, 0.5, 1.2)); if (f.age > 0.9) w.turn(f, w.angle(f.pos, w.pos), 5, dt); return f.age > 1.5; },
    look: f => f.phase === 'hidden' ? [f.l.pose ?? 'sit', 6] : f.age < 0.6 ? ['lookUp', 5] : f.age < 1.1 ? ['rise', 6] : [null, 6], turn: (f, w) => f.phase === 'hidden' ? 0 : max(-1, min(1, w.off(f))),
  },
  // A child with its face to the wall. Ring the bell, and it stops crying. It never answers.
  weep: {
    pose: 'face', near: 2.5, storey: 2, small: 0.62,
    wait(f, dt, w) { f.body.scale.setScalar(0.62 / f.size); if (f.hush > 0) { f.hush -= dt; return; } if ((f.tick = (f.tick ?? 0) - dt) < 0 && f.flat < 26) { f.tick = 3.1; w.sound(f, 'cry', 1.3); } },
    open(f, w) { w.sound(f, 'hush', 0.8); },
    run(f, dt, w) {
      const { age } = f; f.body.scale.setScalar(mix(0.62 / f.size, 1, ease(age, 1, 1.75)));
      if (age > 1 && (f.tick -= dt) < 0) { f.tick = 0.13; w.sound(f, 'crack'); }
      if (age > 1.2) w.turn(f, w.angle(f.pos, w.pos), 6, dt);
      if (!f.done && age > 1.7) { f.done = true; w.sound(f, 'shriek', 1.2); w.shake(f, 0.6); w.puff(f, 'frost', 40, 1.4); } return age > 2.05;
    },
    // First the head comes round, a good deal further than it should.
    look: f => f.phase === 'hidden' ? ['face', 6] : f.age < 1 ? ['face', 6] : ['open', 6], turn: (f, w) => f.phase === 'hidden' ? sin(w.time * 5) * 0.03 : ease(f.age, 0.15, 0.9) * 2.6 * (w.off(f) < 0 ? -1 : 1) * (1 - ease(f.age, 1.2, 1.6)),
  },
  // The whole window comes in.
  glass: {
    pose: 'attend', storey: 3, hung: true,
    place(f, w) { f.from = [f.pos.x, f.pos.y, f.pos.z]; w.pane(f.l.pane, true); },
    open(f, w) { for (let i = 0; i < 3; i++) setTimeout(() => w.sound(f, 'thud', 0.5 + i * 0.2), i * 240); },
    run(f, dt, w) {
      const { age, l } = f, k = ease(age, 0.72, 1.12); w.turn(f, w.angle(f.pos, { x: l.to[0], z: l.to[2] }), 20, dt);
      if (!f.done && age > 0.84) { f.done = true; w.pane(l.pane); w.sound(f, 'burst'); w.shake(f, 1.6); for (let i = 0; i < 4; i++) w.fx.shatter({ x: l.glass[0], y: l.glass[1] + i * 1.1, z: l.glass[2] + (i % 2 - 0.5) * 2 }, 'glass', 60, 1.5); }
      out(f, k, 0.9); if (k === 1 && !f.landed) { f.landed = age; w.sound(f, 'thud', 1.1); w.burst(f, 1.9, 30); } return f.landed && age - f.landed > 0.85;
    },
    look: f => f.phase === 'hidden' ? ['attend', 5] : f.age < 0.72 ? [null, 9] : f.landed ? ['land', 20] : ['raise', 14],
  },
  // Every strongbox in this library is chained from the outside but one.
  chest: {
    storey: 2, near: -1, chest: true, hung: true,
    open(f, w) { w.sound(f, 'creak', 0.4, 2); w.sound(f, 'snap'); w.grab(f, f.pos, 2.1, 20); w.lid(f, true); },
    run(f, dt, w) { f.rise = ease(f.age, 0.25, 0.8); w.turn(f, w.angle(f.pos, w.pos), 3, dt); if (!f.done && f.age > 0.5) { f.done = true; w.sound(f, 'shriek', 0.6); } return f.age > 1.1; },
    look: () => [null, 8],
  },
  // It burns without a sound, and lights nothing.
  fire: {
    pose: 'heap', near: -1, storey: 2, hung: true, breath: 0.9,
    open(f, w) { w.sound(f, 'snuff'); w.sound(f, 'howl'); w.puff(f, 'ember', 60, 0.6); w.grab(f, f.pos, 2.6, 12); },
    run(f, dt, w) { w.turn(f, w.angle(f.pos, w.pos), 5, dt); return f.age > 1.7; },
    look: f => f.phase === 'hidden' ? ['heap', 4] : f.age < 0.9 ? ['rise', 4] : ['open', 5],
  },
  // On the corner of a buttress, where a carved one ought to be.
  perch: {
    pose: 'coil', storey: 16, hung: true,
    open(f, w) { w.sound(f, 'grind', 1.3); w.sound(f, 'shriek', 0.5); w.puff(f, 'stone', 30, 1); },
    run(f, dt, w) { w.turn(f, w.angle(f.pos, w.pos), 6, dt); if (f.age > 0.6) w.leap(f, 'dive'); return false; },
    look: f => f.phase === 'hidden' ? ['coil', 6] : ['open', 7],
  },
  // Face down in the water, along the wall. Now and again one of them has moved.
  soak: {
    pose: 'drag', near: 4.2, storey: 2, time: 0.5,
    wait(f, dt, w) { if (f.flat < 9 && (f.tick = (f.tick ?? 2) - dt) < 0) { f.tick = 2.4 + Math.random() * 3; w.sound(f, 'step', 'water'); } },
    open(f, w) { w.sound(f, 'step', 'water', true); w.sound(f, 'breath', 0.5); w.puff(f, 'frost', 12, 0.1); }, look: () => ['drag', 6],
  },
  // The ones with names. They have work to do, and do it until you are close.
  vigil: {
    storey: 5, sheathed: true, time: 1.9,
    wait(f, dt, w) { if (f.k.holds === 'axe') { const k = w.time % 2.6; if (k < 0.3 && !f.tapped) { f.tapped = true; w.sound(f, 'thud', 0.9); w.puff(f, 'stone', 8, 0.2, 1); } if (k > 1) f.tapped = false; } },
    open(f, w) { w.named(f); w.sound(f, 'grind', 1.4); w.puff(f, f.material === 'stone' ? 'stone' : 'ash', 50, 1.2); },
    run(f, dt, w) { if (f.age > 0.5) w.turn(f, w.angle(f.pos, w.pos), 3, dt); if (!f.done && f.age > 1.1) { f.done = true; w.sound(f, 'howl'); w.shake(f, 1); } return f.age > 1.9; },
    look: (f, w) => f.phase === 'opening' ? f.age < 0.7 ? [f.l.pose ?? 'attend', 5] : ['open', 5] : f.k.holds === 'axe' ? [w.time % 2.6 < 0.9 ? 'chop' : 'raise', w.time % 2.6 < 0.9 ? 18 : 3] : [f.l.pose ?? 'attend', 5],
  },
};
void hypot;
