// What every foe on this floor has in common, and the Ash Hound's own habits · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { t } from './routes.js';

const { smoothstep, clamp } = T.MathUtils;
export const angleTo = (from, to) => Math.atan2(from.x - to.x, from.z - to.z);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// Common bookkeeping. `body` is any Object3D whose local -Z is the front.
export function base(body, { radius, max, material, name }) {
  return { body, pos: body.position, radius, max, hp: max, material, name, awake: false, engaged: false, solid: true,
    broken: 0, opened: false, phase: 'idle', age: 0, hurt: 0,
    get yaw() { return body.rotation.y; },
    set yaw(v) { body.rotation.y = v; },
    enter(phase) { this.phase = phase; this.age = 0; },
    face(target, rate, dt) { this.yaw += clamp(wrap(angleTo(this.pos, target) - this.yaw), -rate * dt, rate * dt); },
    ahead(distance, out = new T.Vector3()) { return out.set(this.pos.x - Math.sin(this.yaw) * distance, this.pos.y, this.pos.z - Math.cos(this.yaw) * distance); },
    // Angle of a point off the nose, and its distance.
    bearing(p) { return { off: wrap(angleTo(this.pos, p) - this.yaw), far: Math.hypot(p.x - this.pos.x, p.z - this.pos.z) }; },
  };
}

// ── Ash hound ────────────────────────────────────────────────────────────────
const bites = {
  pounce: { windup: 0.97, duration: 0.36, recovery: 1.14, damage: 34 },
  bite: { windup: 0.72, duration: 0.19, recovery: 0.83, damage: 31 },
};
const YARD = { west: -27.94, east: -20.06, north: 11.84, south: 20.04, sill: 11 };
const KENNEL = [-26.88, -4, 16.62];
export function hound({ figure, state, strike, player, audio, fx, notice, save }) {
  const foe = base(figure.body, { radius: 0.92, max: 100, material: 'fur', name: t('灰燼獵犬', 'Ash Hound') });
  const heading = new T.Vector3(), goal = new T.Vector3(), flank = new T.Vector3();
  let attack = bites.bite, lunge = 0, bitten = false, circled = false, stride = 0, replay = false;
  foe.reset = () => {
    foe.hp = foe.max;
    foe.awake = foe.engaged = replay = circled = foe.opened = false;
    foe.hurt = foe.broken = stride = 0;
    foe.enter('idle');
    foe.pos.set(...KENNEL);
    foe.yaw = 0;
    figure.body.visible = !state.f068_hound_cleared;
  };
  foe.reset();
  foe.rematch = () => {
    foe.reset();
    replay = true;
    notice(t('灰裡又多了一列爪印。', 'There are fresh tracks in the ash.'), 2);
  };
  foe.spheres = () => [0.76, 0.17, -0.42].map(o => ({ x: foe.pos.x - Math.sin(foe.yaw) * o, y: foe.pos.y + (o > 0.5 ? 1 : 0.84), z: foe.pos.z - Math.cos(foe.yaw) * o, r: 0.5 }));
  foe.parried = () => { foe.broken = 1.9; foe.opened = false; foe.enter('broken'); };
  foe.wound = ({ damage, sure }) => {
    foe.hurt = 0.21;
    foe.hp = Math.max(0, foe.hp - damage);
    if (sure) foe.opened = true;
    if (!circled && foe.hp <= 60 && foe.hp > 0 && !foe.broken) {
      // Once wounded it breaks to the wider flank, clear of the bins.
      circled = true;
      flank.set(player.pos.z - foe.pos.z, 0, foe.pos.x - player.pos.x).normalize();
      if (flank.x * (-24 - foe.pos.x) + flank.z * (16 - foe.pos.z) < 0) flank.negate();
      flank.multiplyScalar(3.22);
      flank.x = clamp(foe.pos.x + flank.x, YARD.west, YARD.east) - foe.pos.x;
      flank.z = clamp(foe.pos.z + flank.z, YARD.north, YARD.south) - foe.pos.z;
      foe.enter('circle');
      audio.rustle?.(570, 0.13, 0.42);
    }
    if (foe.hp) return {};
    const first = !state.f068_hound_cleared;
    state.f068_hound_cleared = true;
    foe.awake = foe.engaged = replay = false;
    figure.body.visible = false;
    foe.enter('clear');
    fx.shatter?.(foe.spheres()[1], 'ash', 90);
    if (first) save();
    audio.defeat?.();
    notice(t('破袋底下，露出一雙磨平的小木鞋。', 'Under a torn sack: a pair of tiny wooden shoes, worn flat.'), 6);
    return { dead: true };
  };
  function houndStep(dt) {
    const here = player.pos.y < -3.5 && player.pos.y > -4.5;
    if (!foe.awake) {
      if (replay && (player.pos.z < 7.3 || !here)) foe.reset();
      if ((!state.f068_hound_cleared || replay) && here && player.pos.z >= YARD.sill + 0.25 && player.pos.x < -18.5) {
        foe.awake = foe.engaged = true;
        foe.enter('stalk');
      }
      return;
    }
    if (player.pos.z < YARD.sill - 0.32 || !here) {
      foe.reset();
      notice(t('獵犬停在石檻後，低頭嗅著地上的穀屑。', 'The hound stops at the sill and noses the spilled grain.'), 3);
      return;
    }
    foe.age += dt;
    foe.broken = Math.max(0, foe.broken - dt);
    foe.hurt = Math.max(0, foe.hurt - dt);
    const far = Math.hypot(player.pos.x - foe.pos.x, player.pos.z - foe.pos.z);
    const px = foe.pos.x, pz = foe.pos.z;
    const slide = v => { goal.copy(foe.pos).add(v); if (Math.hypot(goal.x - player.pos.x, goal.z - player.pos.z) > 1.25) foe.pos.copy(goal); };
    const step = new T.Vector3();
    switch (foe.phase) {
      case 'broken':
        if (!foe.broken) foe.enter('stalk');
        break;
      case 'circle':
        slide(step.copy(flank).multiplyScalar(smoothstep(foe.age, 0, 0.54) - smoothstep(foe.age - dt, 0, 0.54)));
        foe.yaw = angleTo(foe.pos, player.pos);
        if (foe.age >= 0.59) foe.enter('stalk');
        break;
      case 'stalk':
        heading.set(player.pos.x - foe.pos.x, 0, player.pos.z - foe.pos.z).normalize();
        foe.yaw = Math.atan2(-heading.x, -heading.z);
        if (foe.age >= 0.39 && far < 4.7) {
          attack = far < 2.12 ? bites.bite : bites.pounce;
          lunge = Math.max(0, far - 1.44);
          bitten = false;
          foe.enter('windup');
          audio.growl?.(attack.windup);
        } else if (far > 2.16) foe.pos.addScaledVector(heading, dt * 2.3);
        break;
      case 'windup':
        if (foe.age >= attack.windup) { foe.enter('strike'); audio.rustle?.(850, 0.16, 0.23); }
        break;
      case 'strike': {
        slide(step.copy(heading).multiplyScalar((smoothstep(foe.age, 0, attack.duration) - smoothstep(foe.age - dt, 0, attack.duration)) * lunge));
        foe.pos.x = clamp(foe.pos.x, YARD.west, YARD.east);
        foe.pos.z = clamp(foe.pos.z, YARD.north, YARD.south);
        // Only the jaws connect, and a lunge never steers.
        foe.ahead(1.13, goal);
        if (!bitten && Math.hypot(goal.x - player.pos.x, goal.z - player.pos.z) < 0.75) {
          const result = strike({ damage: attack.damage, from: foe.pos, foe });
          if (result === 'hit' || result === 'parried') bitten = true;
          if (result === 'parried') break;
        }
        if (foe.age >= attack.duration) foe.enter('recover');
        break;
      }
      case 'recover':
        if (foe.age >= attack.recovery) foe.enter('stalk');
    }
    stride = Math.hypot(foe.pos.x - px, foe.pos.z - pz);
  }
  foe.update = houndStep;
  foe.animate = time => {
    const seen = (!state.f068_hound_cleared || replay) && player.pos.distanceToSquared(foe.pos) < 21 ** 2;
    figure.body.visible = seen;
    const windup = foe.phase === 'windup' ? Math.max(0.01, foe.age / attack.windup) : 0;
    const leap = foe.phase === 'strike' ? Math.sin(Math.PI * Math.min(1, foe.age / attack.duration)) : 0;
    if (seen) figure.pose(time, foe.awake ? stride : 0, foe.broken ? 0.9 : windup, leap, foe.hurt * 4.7);
    fx.aim?.(foe.pos, foe.yaw, lunge + 1.87, windup);
  };
  foe.cue = () => foe.phase === 'windup' ? (attack === bites.pounce ? t('伏身　·　往旁邊閃', 'Crouching · Sidestep') : t('張口　·　格開它', 'Jaws open · Parry')) : '';
  Object.defineProperty(foe, 'canReplay', { get: () => !replay && !foe.awake && state.f068_hound_cleared });
  return foe;
}
