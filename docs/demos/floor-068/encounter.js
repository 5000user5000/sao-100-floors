// Granary Yard · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { t } from './routes.js';

const clamp = T.MathUtils.clamp;
const smooth = T.MathUtils.smoothstep;
const YARD_NORTH = 11;
const HOME = new T.Vector3(-26.88, -4, 16.62);
export const actions = {
  cut: { duration: 0.59, cost: 23 },
  evade: { duration: 0.49, cost: 28 },
  hurt: { duration: 0.28, cost: 0 },
};
const attacks = {
  pounce: { windup: 0.97, duration: 0.36, recovery: 1.14, damage: 34 },
  bite: { windup: 0.72, duration: 0.19, recovery: 0.83, damage: 31 },
};

export function encounter({ hero, hound, fx, state, audio, save, notice, stopMoving }) {
  const pos = hero.body.position;
  const enemy = hound.body.position;
  const heading = new T.Vector3(), escape = new T.Vector3();
  const oldBlade = new T.Line3(), sample = new T.Line3();
  const target = new T.Vector3(), impact = new T.Vector3();
  const flank = new T.Vector3();
  const status = { hp: 100, stamina: 100, enemy: 100, active: false, phase: 'idle', flash: 0 };
  let age, attack, lunge = 0, bitten, hurt, stride, stop, cooldown, action, elapsed, queued;
  let connected, reverse, lastCut, replay, comboTimer, circled;
  function phase(name) {
    status.phase = name;
    age = 0;
  }
  function reset() {
    status.hp = status.stamina = status.enemy = 100;
    status.active = replay = reverse = circled = false;
    action = queued = lastCut = null;
    elapsed = stop = status.flash = cooldown = hurt = stride = comboTimer = 0;
    phase('idle');
    enemy.copy(HOME);
    hound.body.rotation.y = 0;
    hound.body.visible = !state.f068_hound_cleared;
    fx.clear();
  }
  reset();
  function rematch() {
    reset();
    replay = true;
    notice(t('灰裡又多了一列爪印。往南走進糧院。', 'Fresh tracks lead south into the yard.'), 2);
  }
  function request(name) {
    if (!status.active || status.hp <= 0) return;
    if (!action || elapsed >= actions[action].duration - 0.12) queued = name;
  }
  function begin(name, x, z) {
    const { cost } = actions[name];
    if (status.stamina < cost) return;
    action = name;
    elapsed = 0;
    status.stamina -= cost;
    cooldown = 0.54;
    if (name === 'cut') {
      connected = false;
      reverse = comboTimer > 0 && lastCut === 'right';
      lastCut = reverse ? 'left' : 'right';
      comboTimer = 0.99;
      hero.body.rotation.y = Math.atan2(pos.x - enemy.x, pos.z - enemy.z);
      audio.rustle(2700, 0.08, 0.24, 0.12);
    } else if (name === 'evade') {
      escape.set(x, 0, z);
      if (escape.lengthSq() < 0.02) {
        // Without a direction, sidestep towards the wider side of the yard.
        escape.set(enemy.z - pos.z, 0, pos.x - enemy.x);
        if (escape.x * (-24 - pos.x) + escape.z * (16 - pos.z) < 0) escape.negate();
      }
      escape.normalize();
      audio.rustle(610, 0.1, 0.3);
    }
  }
  function heroStep(dt, x, z, move) {
    elapsed += dt;
    comboTimer -= dt;
    cooldown -= dt;
    if (cooldown <= 0) status.stamina = Math.min(100, status.stamina + 39 * dt);
    if (action && elapsed >= actions[action].duration) action = null;
    if (!action && queued) {
      begin(queued, x, z);
      queued = null;
    }
    let dx = x * 4.1 * dt, dz = z * 4.1 * dt;
    if (action === 'evade') {
      const slide = 2.63 * (smooth(elapsed + dt, 0, 0.41) - smooth(elapsed, 0, 0.41));
      dx = escape.x * slide;
      dz = escape.z * slide;
    } else if (action) {
      dx *= 0.22;
      dz *= 0.22;
    }
    // Do not tunnel through the hound. A sidestep can still slip past its flank.
    const gap = Math.hypot(pos.x + dx - enemy.x, pos.z + dz - enemy.z);
    if (gap > 1.26 || gap > pos.distanceTo(enemy)) {
      move(dx, 0);
      move(0, dz);
    }
    if (action !== 'cut') hero.body.rotation.y = Math.atan2(pos.x - enemy.x, pos.z - enemy.z);
  }
  function houndStep(dt) {
    age += dt;
    const gap = enemy.distanceTo(pos);
    const previousX = enemy.x, previousZ = enemy.z;
    if (status.phase === 'circle') {
      target.copy(enemy).addScaledVector(flank, smooth(age, 0, 0.54) - smooth(age - dt, 0, 0.54));
      if (target.distanceTo(pos) > 1.25) enemy.copy(target);
      hound.body.rotation.y = Math.atan2(enemy.x - pos.x, enemy.z - pos.z);
      if (age >= 0.59) phase('stalk');
    } else if (status.phase === 'stalk') {
      heading.subVectors(pos, enemy).normalize();
      hound.body.rotation.y = Math.atan2(-heading.x, -heading.z);
      if (age >= 0.39 && gap < 4.7) {
        attack = gap < 2.12 ? attacks.bite : attacks.pounce;
        lunge = Math.max(0, gap - 1.44);
        bitten = false;
        phase('windup');
        audio.growl(attack.windup);
      } else if (gap > 2.16) enemy.addScaledVector(heading, dt * 2.3);
    } else if (status.phase === 'windup') {
      if (age >= attack.windup) {
        phase('strike');
        audio.rustle(850, 0.16, 0.23);
      }
    } else if (status.phase === 'strike') {
      const step = smooth(age, 0, attack.duration) - smooth(age - dt, 0, attack.duration);
      target.copy(enemy).addScaledVector(heading, step * lunge);
      if (target.distanceTo(pos) > 1.25) enemy.copy(target);
      enemy.x = clamp(enemy.x, -27.94, -20.06);
      enemy.z = clamp(enemy.z, 11.84, 20.04);
      // Only the jaws can connect. Once committed, a lunge never steers.
      target.copy(enemy).addScaledVector(heading, 1.13);
      const evading = action === 'evade' && elapsed <= 0.33;
      if (!bitten && !evading && target.distanceTo(pos) < 0.75) {
        bitten = true;
        status.hp = Math.max(0, status.hp - attack.damage);
        status.flash = 0.38;
        queued = null;
        begin('hurt', 0, 0);
        audio.tone(84, 0.17, 0.42);
        audio.rustle(360, 0.2, 0.37);
        if (!status.hp) {
          phase('down');
          stopMoving();
          notice(t('站不穩了。退回井邊重整。雙鐘與拓片進度保留。', 'You fall back to the well. Bells and rubbings are safe.'), 4);
        }
      }
      if (status.hp && age >= attack.duration) phase('recover');
    } else if (status.phase === 'recover' && age >= attack.recovery) phase('stalk');
    stride = Math.hypot(enemy.x - previousX, enemy.z - previousZ);
  }
  function advance(dt, x, z, move) {
    if (!status.hp) {
      age += dt;
      if (age >= 1.15) {
        reset();
        pos.set(-23.4, -4, 8);
        hero.body.rotation.y = 0;
        move(0, 0);
        stopMoving();
      }
      return;
    }
    heroStep(dt, x, z, move);
    if (pos.z < YARD_NORTH - 0.32) {
      reset();
      notice(t('獵犬停在石檻後，低頭嗅著地上的穀屑。', 'The hound stops at the sill and noses the spilled grain.'), 3);
      return;
    }
    houndStep(dt);
  }
  // Sweep between two rendered poses. Sample the edge against head and rib cage.
  function bladeContact() {
    const slices = Math.max(1, Math.ceil(oldBlade.end.distanceTo(hero.blade.end) / 0.16));
    for (const offset of [0.76, 0.17, -0.42]) {
      target.set(0, offset > 0.5 ? 1.01 : 0.84, -offset);
      target.applyQuaternion(hound.body.quaternion).add(enemy);
      for (let i = 1; i <= slices; i++) {
        sample.start.lerpVectors(oldBlade.start, hero.blade.start, i / slices);
        sample.end.lerpVectors(oldBlade.end, hero.blade.end, i / slices);
        sample.closestPointToPoint(target, true, impact);
        if (impact.distanceToSquared(target) < 0.49 ** 2) return true;
      }
    }
    return false;
  }
  function hit() {
    connected = true;
    hurt = 0.21;
    status.enemy = Math.max(0, status.enemy - (reverse ? 23 : 18));
    stop = status.enemy ? 0.045 : 0.066;
    audio.rustle(1740, 0.12, 0.18);
    audio.tone(137, 0.11, 0.23);
    fx.burst(impact, status.enemy === 0);
    if (!circled && status.enemy <= 60 && status.enemy > 0) {
      // Once wounded, it breaks to the wider flank, clear of the bins.
      circled = true;
      const dx = enemy.x - pos.x, dz = enemy.z - pos.z;
      flank.set(-dz, 0, dx).normalize();
      if (flank.x * (-24 - enemy.x) + flank.z * (16 - enemy.z) < 0) flank.negate();
      flank.multiplyScalar(3.22);
      flank.x = clamp(enemy.x + flank.x, -27.94, -20.06) - enemy.x;
      flank.z = clamp(enemy.z + flank.z, 11.84, 20.04) - enemy.z;
      phase('circle');
      audio.rustle(570, 0.13, 0.42);
    }
    if (status.enemy) return;
    const first = !state.f068_hound_cleared;
    state.f068_hound_cleared = true;
    status.active = replay = false;
    hound.body.visible = false;
    phase('clear');
    if (first) save();
    audio.tone(587, 0.04, 0.85);
    audio.tone(880, 0.028, 1.26, 0.19);
    notice(t('灰燼獵犬已退。破袋底下，露出一雙磨平的小木鞋。回石檻可再戰。',
      'Ash hound defeated. Two worn wooden clogs lie under a torn sack. Return to the sill for a rematch.'), 5);
  }
  function animate(time, dt) {
    if (replay && !status.active && (pos.z < 7.3 || pos.y !== -4)) reset();
    const available = !state.f068_hound_cleared || replay;
    hound.body.visible = available && pos.distanceToSquared(HOME) < 21 ** 2;
    if (!status.active && available && pos.y === -4 && pos.z >= YARD_NORTH + 0.25) {
      status.active = true;
      phase('stalk');
      notice('', 0);
      hero.body.rotation.y = Math.atan2(pos.x - enemy.x, pos.z - enemy.z);
    }
    const windup = status.phase === 'windup' ? Math.max(0.01, age / attack.windup) : 0;
    const leap = status.phase === 'strike' ? Math.sin(Math.PI * age / attack.duration) : 0;
    const cutting = status.active && action === 'cut';
    const evade = action === 'evade' ? Math.sin(Math.PI * elapsed / actions.evade.duration) : 0;
    const strength = cutting ? smooth(elapsed, 0, 0.15) - smooth(elapsed, 0.36, 0.59) : 0;
    const arc = (reverse ? -1 : 1) * (-1.16 + 2.76 * smooth(elapsed, 0.13, 0.39));
    const angle = -0.38 + strength * (arc + 0.38);
    status.flash = Math.max(0, status.flash - dt);
    hurt = Math.max(0, hurt - dt);
    hero.wield(status.active, { angle, strength }, evade, status.flash * 2.5);
    if (hound.body.visible) hound.pose(time, stride, windup, leap, hurt * 4.7);
    const active = cutting && elapsed >= 0.13 && elapsed <= 0.41;
    if (active && !connected && bladeContact()) hit();
    oldBlade.copy(hero.blade);
    fx.sweep(hero.blade, active && status.active);
    fx.aim(enemy, hound.body.rotation.y, lunge + 1.87, status.active ? windup : 0);
    fx.animate(dt);
  }
  function cue() {
    if (!status.hp) return t('退回井邊', 'Falling back');
    if (status.phase === 'windup') return attack === attacks.pounce
      ? t('伏身　·　向側面閃避', 'Crouching · Sidestep') : t('咬擊　·　拉開距離', 'Bite · Back away');
    if (status.phase === 'strike') return attack === attacks.bite ? t('咬擊', 'Bite') : t('撲擊', 'Lunge');
    if (status.stamina < actions.cut.cost) return t('稍歇，恢復體力', 'Rest to regain stamina');
    if (status.phase === 'circle') return t('繞向側翼', 'Circling');
    if (status.phase === 'recover') return t('露出破綻　·　靠近揮劍', 'Opening · Close in and strike');
    return t('向北越過石檻可撤退', 'Cross the north sill to retreat');
  }
  function delta(dt) {
    const pause = Math.min(stop, dt);
    stop -= pause;
    return dt - pause;
  }
  return { status, reset, advance, animate, request, cue, rematch, enemy, delta,
    get canReplay() { return !replay && !status.active && state.f068_hound_cleared; } };
}
