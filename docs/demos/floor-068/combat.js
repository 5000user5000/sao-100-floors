// Player vitals, actions and blade contact, shared by every fight · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { spend } from '../../shared/stats/stats-core.js';
import { fromLegacy } from '../../shared/stats/legacy.js';

const { smoothstep, clamp } = T.MathUtils, { hypot, atan2, sin, cos, abs, min, max } = Math;
const wrap = a => atan2(sin(a), cos(a));

// Seconds. `from`–`to` is the part of the swing that cuts; `chain` is when the next input is accepted.
export const moves = {
  cut: [
    { pay: 'attack', clip: 'Slash1', duration: 0.58, cost: 18, from: 0.14, to: 0.36, chain: 0.4, damage: 18, poise: 8, step: 0.8 },
    { pay: 'attack', clip: 'Slash2', duration: 0.58, cost: 18, from: 0.14, to: 0.36, chain: 0.4, damage: 20, poise: 8, step: 0.62 },
    { pay: 'skill', clip: 'Slash3', duration: 0.78, cost: 22, from: 0.2, to: 0.48, chain: 0.64, damage: 30, poise: 14, step: 0.85, heavy: true },
  ],
  heavy: { pay: 'heavy_attack', clip: 'SkillVertical', duration: 1.16, cost: 38, from: 0.42, to: 0.76, chain: 0.98, damage: 48, poise: 34, step: 1.1, heavy: true, skill: true },
  dash: { pay: 'skill', clip: 'SkillThrust', duration: 0.86, cost: 22, from: 0.2, to: 0.5, chain: 0.7, damage: 30, poise: 18, step: 2.4, heavy: true, skill: true },
  rise: { pay: 'attack', clip: 'SkillHorizontal', duration: 0.66, cost: 18, from: 0.14, to: 0.4, chain: 0.5, damage: 24, poise: 12, step: 1, skill: true },
  evade: { pay: 'dodge', clip: 'DodgeRoll', duration: 0.6, cost: 24, chain: 0.5, immune: [0.02, 0.4], slide: 3.5 },
  parry: { pay: 'guard', clip: 'Parry', duration: 0.62, cost: 14, chain: 0.5, window: [0.04, 0.26] },
  riposte: { clip: 'SkillThrust', duration: 0.96, cost: 0, from: 0.24, to: 0.58, chain: 0.85, damage: 90, poise: 0, step: 1.2, heavy: true, sure: true },
  backstab: { clip: 'SkillThrust', duration: 1.02, cost: 0, from: 0.3, to: 0.62, chain: 0.9, damage: 110, poise: 60, step: 0.7, heavy: true, sure: true },
  plunge: { clip: 'SkillVertical', duration: 1.3, cost: 0, from: 9, to: 9, chain: 1.1, damage: 120, poise: 80, step: 0, heavy: true, sure: true },
  eat: { clip: 'EatSnack', duration: 1.45, cost: 0, chain: 1.3, at: 0.92, heal: 50 },
  use: { clip: 'UseCrystal', duration: 1.1, cost: 0, chain: 0.95, at: 0.6 },
  hurt: { clip: 'HitStagger', duration: 0.44, cost: 0, chain: 0.4 },
  held: { clip: 'StatusParalysis', duration: 1.9, cost: 0, chain: 1.7 },
  land: { clip: 'LandHard', duration: 0.5, cost: 0, chain: 0.36 },
  down: { clip: 'LowHpKneel', duration: 1.9, cost: 0, chain: 9 },
};
export const cost = name => (name === 'cut' ? moves.cut[0] : moves[name]).cost;
// Up to six metres you land on your feet. From fourteen you do not get up.
export const fallDamage = fell => fell <= 6 ? 0 : fell > 14 ? 9999 : Math.round((fell - 5) * 9);
export const EDGE = 2.2;

// Stamina is the tower's shared model, kept at the numbers this floor's duels were built on.
// One long breath: no exhaustion lock, and it comes back faster once nobody is fighting you.
export const breathing = (hp = 100, sp = 100) => ({
  hp_max: hp,
  stamina: {
    sp_max: sp, regen_per_s: 75, regen_delay_s: 0.5, fixed_costs: true, exhaustion: false,
    costs: {
      attack_base: moves.cut[0].cost, attack_per_kg: 0, skill_base: moves.cut[2].cost, skill_per_hit: 0, heavy_attack_base: moves.heavy.cost, heavy_attack_per_kg: 0,
      dodge: moves.evade.cost, guard_base: moves.parry.cost, guard_dmg_scale: 0, just_parry_refund: 22, sprint_per_s: 13, sprint_out_of_combat_per_s: 0,
    },
  },
});
const REGEN_IN_COMBAT = 40;

export function combat({ rules, hero, audio, fx, feel, walk, onFall = () => {}, onHit, onMove, onAct = () => {}, power = () => 1, pace = () => 1, incoming = () => 1 }) {
  const pos = hero.body.position, mass = hero.mass;
  let lungs, calm, pressed, breath;
  const full = () => ({ sp: calm.sp_max, delay: 0, exhausted: false, exhausted_t: 0 });
  // What you are made of. It grows when you carry names back to the registry.
  function tune({ hp = 100, sp = 100 } = {}) { lungs = fromLegacy(rules, breathing(hp, sp)); calm = lungs.derive({ level: 86 }); pressed = { ...calm, sp_regen_per_s: REGEN_IN_COMBAT }; if (player) player.max = calm.hp_max; breath ??= full(); }
  const pay = action => { breath = spend(breath, action, calm, lungs.rules).state; };
  let player; tune();
  player = { get stamina() { return breath.sp; }, set stamina(sp) { breath = { ...breath, sp }; }, get deep() { return calm.sp_max; }, hp: calm.hp_max, max: calm.hp_max, loaves: 3, maxLoaves: 3, flash: 0, action: null, move: null, elapsed: 0, immune: false };
  const foes = [];
  const old = new T.Line3(), now = new T.Line3(), sample = new T.Line3(), closest = new T.Vector3(), centre = new T.Vector3(), escape = new T.Vector3(), drift = new T.Vector3();
  const hitFoes = new Set();
  let queued = null, chain = 0, chainTimer = 0, stop = 0, target = null, shove = null, done = false, hurry = 0;

  const here = foe => foe.there?.() ?? true;
  const live = foe => foe.awake && foe.hp > 0;
  const engaged = () => foes.some(f => live(f) && f.engaged);
  const flat = foe => hypot(foe.pos.x - pos.x, foe.pos.z - pos.z);
  // Somebody on the floor above is not near you.
  const gap = foe => abs(foe.pos.y - pos.y) > (foe.tall ?? 2) + 0.6 ? Infinity : flat(foe);
  const facing = (from, to) => atan2(from.x - to.x, from.z - to.z);
  const behind = f => f.back !== false && !f.solidBack && gap(f) < f.radius + 1.25 && abs(pos.y - f.pos.y) < 0.8 && abs(wrap(facing(f.pos, pos) - f.yaw)) > 2.15 && abs(wrap(facing(pos, f.pos) - hero.body.rotation.y)) < 1;

  function begin(name, x = 0, z = 0) {
    let move = moves[name];
    if (name === 'cut') {
      const open = foes.find(f => live(f) && f.broken > 0 && !f.opened && gap(f) < f.radius + 2.1), stab = open ? null : foes.find(f => f.hp > 0 && here(f) && (f.awake ? !['strike', 'windup'].includes(f.phase) : f.dormant) && behind(f));
      if (open) { name = 'riposte'; move = moves.riposte; target = open; }
      else if (stab) { name = 'backstab'; move = moves.backstab; target = stab; }
      else if (player.action === 'evade') { name = 'rise'; move = moves.rise; }
      else if (hurry > 0.35) { name = 'dash'; move = moves.dash; }
      else { chain = chainTimer > 0 ? (chain + 1) % 3 : 0; move = moves.cut[chain]; }
    }
    if (name === 'eat' && (player.loaves < 1 || player.hp >= player.max)) return false;
    if (player.stamina < min(move.cost, 8)) return false; // The last swing may overdraw, as breath does.
    if (move.pay) pay(move.pay); else breath = { ...breath, delay: 0.1 };
    onMove?.(name);
    player.action = name; player.move = move; player.elapsed = 0; done = false; hurry = 0; hitFoes.clear();
    if (move.damage) {
      chainTimer = move.duration + 0.42;
      const aim = move.sure ? target : aimed();
      if (aim) hero.body.rotation.y = facing(pos, aim.pos); else if (x || z) hero.body.rotation.y = atan2(-x, -z);
      audio.swing?.(move.heavy);
    }
    if (name === 'evade') {
      escape.set(x, 0, z);
      if (escape.lengthSq() < 0.02) escape.set(sin(hero.body.rotation.y), 0, cos(hero.body.rotation.y)); // Backstep.
      escape.normalize(); audio.roll?.();
    }
    if (name === 'parry') { const aim = aimed(6); if (aim) hero.body.rotation.y = facing(pos, aim.pos); audio.raise?.(); }
    const back = name === 'evade' && !(x || z);
    hero.play?.(back ? 'DodgeBackstep' : move.clip, { duration: move.duration, fadeIn: name === 'hurt' ? 0.03 : 0.07, fadeOut: 0.16 });
    if (name === 'evade' && !back) hero.body.rotation.y = atan2(-escape.x, -escape.z);
    return true;
  }
  function aimed(reach = 4.4) {
    if (target && live(target) && gap(target) < 16) return target;
    let best = null, near = reach;
    for (const f of foes) if (f.hp > 0 && (f.awake || f.dormant) && here(f) && gap(f) - f.radius < near) { near = gap(f) - f.radius; best = f; }
    return best;
  }
  function request(name) {
    if (player.hp <= 0) return;
    if (mass.air) { if (name === 'cut' || name === 'heavy') { player.action = 'plunge'; player.move = moves.plunge; player.elapsed = 0; hero.play?.('SkillVertical', { duration: 1.6, fadeIn: 0.1 }); } return; }
    if (!player.action || player.elapsed >= player.move.chain - 0.22) queued = name;
  }

  function lose(damage, knock = null) {
    player.hp = max(0, player.hp - damage * incoming()); player.flash = 0.45; queued = null; chainTimer = 0; shove = knock;
    if (player.hp) return;
    begin('down'); audio.fall?.(); onFall();
  }
  // Hurt that comes from nobody: cold, blood, the ground.
  function suffer(damage) { if (player.hp > 0 && damage > 0) lose(damage); }

  // Enemy blows arrive here. The caller decides reach; this decides what the player made of it.
  function strike({ damage, from, parry = true, knock = 0.7, foe, hold = false }) {
    if (player.hp <= 0) return 'over';
    const { action, move, elapsed } = player;
    if (action === 'evade' && elapsed >= move.immune[0] && elapsed <= move.immune[1]) return 'evaded';
    if (action === 'riposte' || action === 'backstab') return 'evaded'; // Nobody interrupts a killing blow.
    if (action === 'parry' && parry && elapsed >= move.window[0] && elapsed <= move.window[1] && abs(wrap(facing(pos, from) - hero.body.rotation.y)) < 1.3) {
      pay('just_parry'); stop = 0.1; player.elapsed = max(elapsed, move.chain - 0.14); // The answer may follow at once.
      feel?.emit('guard'); hero.play?.('ParryDeflect', { duration: 0.4, fadeIn: 0.02 });
      fx.spark?.(centre.set((pos.x + from.x) / 2, pos.y + 1.2, (pos.z + from.z) / 2), 'steel', 26);
      audio.parry?.(); foe?.parried?.(); return 'parried';
    }
    const away = facing(pos, from); stop = 0.06; feel?.emit(damage > 30 ? 'slam' : 'hurt'); audio.wound?.(damage);
    lose(damage, { x: sin(away) * knock, z: cos(away) * knock, left: 0.2 });
    if (player.hp) begin(hold ? 'held' : 'hurt');
    onAct('struck', foe); return 'hit';
  }

  // Both feet on the ground again, one way or another.
  function land(fell) {
    if (player.hp <= 0) return;
    if (player.action === 'plunge') {
      let struck = false;
      for (const f of foes) if (f.hp > 0 && here(f) && (f.awake || f.dormant) && hypot(f.pos.x - pos.x, f.pos.z - pos.z) < f.radius + 1.7 && abs(f.pos.y - pos.y) < 2.4) { struck = true; hitFoes.add(f); wound(f, moves.plunge, centre.set(f.pos.x, f.pos.y + 1.2, f.pos.z)); }
      feel?.emit('slam'); audio.thud?.(1); fx.spark?.(centre.set(pos.x, pos.y + 0.1, pos.z), 'stone', 30); player.elapsed = 0.75;
      if (struck) fell = min(fell, 6); // The one underneath takes it.
    }
    const hurt = fallDamage(fell); if (hurt) { feel?.emit('slam'); audio.wound?.(40); lose(hurt); if (player.hp) begin('hurt'); }
    else if (fell > 2.4 && player.action !== 'plunge' && player.action !== 'evade') { begin('land'); audio.thud?.(0.45); }
    else if (fell > 0.8) audio.step?.();
  }

  function advance(dt, x, z, run) {
    player.elapsed += dt; chainTimer -= dt;
    const { action, move, elapsed } = player;
    if (mass.air) { // Falling. You keep the way you had, and a little say in it.
      drift.x += (x * 3 - drift.x) * min(1, dt * 0.9); drift.z += (z * 3 - drift.z) * min(1, dt * 0.9);
      walk.slide(mass, drift.x * dt, drift.z * dt); player.immune = false; player.flash = max(0, player.flash - dt); hurry = 0; return 0;
    }
    if (action && queued && elapsed >= move.chain && player.hp) { const next = queued; queued = null; if (!begin(next, x, z) && elapsed >= move.duration) player.action = player.move = null; }
    else if (action && elapsed >= move.duration && action !== 'down') player.action = player.move = null;
    if (!player.action && queued) { const next = queued; queued = null; begin(next, x, z); }
    const inCombat = engaged(), sprinting = run && !!(x || z) && !player.action && !(inCombat && player.stamina <= 1);
    if (player.action !== 'eat') breath = lungs.tick(breath, dt, { sprinting, in_combat: inCombat }, inCombat ? pressed : calm);
    hurry = sprinting ? hurry + dt : max(0, hurry - dt * 3);
    const speed = (run && (sprinting || !(x || z)) ? 5.9 : 3.7) * pace(), at = player.elapsed, m = player.move;
    let dx = x * speed * dt, dz = z * speed * dt;
    if (player.action === 'evade') { const slide = m.slide * (smoothstep(at, 0, 0.46) - smoothstep(at - dt, 0, 0.46)); dx = escape.x * slide; dz = escape.z * slide; }
    else if (player.action) {
      const still = player.action === 'eat' ? 0.3 : player.action === 'parry' ? 0.12 : 0; dx *= still; dz *= still;
      if (m.step) { const f = m.step * (smoothstep(at, m.from - 0.14, m.to) - smoothstep(at - dt, m.from - 0.14, m.to)); dx -= sin(hero.body.rotation.y) * f; dz -= cos(hero.body.rotation.y) * f; }
      if (player.action === 'eat' && !done && at >= m.at) { done = true; player.loaves--; player.hp = min(player.max, player.hp + m.heal); audio.bite?.(); }
      if (player.action === 'use' && !done && at >= m.at) { done = true; onAct('use'); }
    }
    if (shove) { const part = min(dt, shove.left) / 0.2; dx += shove.x * part; dz += shove.z * part; shove.left -= dt; if (shove.left <= 0) shove = null; }
    // Bodies are solid, unless you are rolling past a flank.
    for (const f of foes) {
      if (!f.solid || !here(f) || f.hp <= 0 && f.phase !== 'fall' || !f.body.visible || abs(f.pos.y - pos.y) > (f.tall ?? 2)) continue;
      const nx = pos.x + dx - f.pos.x, nz = pos.z + dz - f.pos.z, d = hypot(nx, nz), r = f.radius + 0.34;
      if (d < r && d < flat(f)) { dx += nx / (d || 1) * (r - d); dz += nz / (d || 1) * (r - d); }
    }
    // Walking, you stop at an edge. Running or rolling, you go over it.
    const x0 = pos.x, z0 = pos.z; walk.slide(mass, dx, dz, sprinting || player.action === 'evade' || shove ? Infinity : EDGE);
    dx = pos.x - x0; dz = pos.z - z0; drift.set(dx, 0, dz).divideScalar(max(dt, 1e-4));
    if (mass.air) { const v = drift.length(); if (v > 6.4) drift.multiplyScalar(6.4 / v); }
    player.immune = player.action === 'evade' && at >= moves.evade.immune[0] && at <= moves.evade.immune[1];
    player.flash = max(0, player.flash - dt);
    return hypot(dx, dz) / max(dt, 1e-5);
  }

  // Sweep the blade between two rendered poses against each foe. Height is forgiving, the arc is not.
  function sweep(foe) {
    const slices = max(1, Math.ceil(old.end.distanceTo(now.end) / 0.22));
    for (const s of foe.spheres()) for (let i = 0; i <= slices; i++) {
      const f = i / slices; sample.start.lerpVectors(old.start, now.start, f); sample.end.lerpVectors(old.end, now.end, f);
      centre.set(s.x, sample.start.y + (s.y - sample.start.y) * 0.4, s.z); sample.end.y = sample.start.y + (sample.end.y - sample.start.y) * 0.4;
      sample.closestPointToPoint(centre, true, closest);
      if (closest.distanceTo(centre) < s.r) { closest.y = s.y * 0.5 + closest.y * 0.5; return true; }
    }
    return false;
  }
  function wound(f, move, at) {
    // Somebody who has not seen you yet has nothing ready.
    const asleep = !f.awake, damage = move.damage * power() * (asleep && !move.sure ? 1.6 : 1), before = f.hp;
    const result = f.wound({ damage, poise: move.poise, heavy: move.heavy || asleep, sure: move.sure, at }) ?? {}; if (result.ignored) return result;
    onHit?.(at, before - f.hp, move.heavy || asleep); stop = result.dead ? 0.09 : move.heavy ? 0.075 : 0.05;
    feel?.landed?.({ heavy: move.heavy, last: result.dead }); hero.freeze?.(stop); audio.hit?.(move.heavy, f.material); fx.spark?.(at, f.material, move.heavy ? 34 : 18);
    onAct('landed', f); return result;
  }
  // Called after the hero has been posed for this frame.
  function contact() {
    now.copy(hero.blade);
    // A hand or two beyond the point. What looks like a touch should count as one.
    now.end.addScaledVector(centre.subVectors(now.end, now.start), 0.2);
    const { move, elapsed, action } = player, cutting = !!move?.damage && elapsed >= move.from && elapsed <= move.to;
    if (cutting) for (const f of foes) {
      if (f.hp <= 0 || hitFoes.has(f) || !(f.awake || f.dormant) || !here(f)) continue;
      if (!(move.sure ? f === target && gap(f) < f.radius + 2.4 : gap(f) < f.radius + 3 && sweep(f))) continue;
      if (move.sure) { const s = f.spheres()[0]; closest.set(s.x, s.y, s.z); }
      hitFoes.add(f); if (!wound(f, move, closest).ignored) fx.mark?.(closest, centre.subVectors(now.end, old.end), move.heavy);
    }
    if (cutting && !done) { done = true; onAct('cut'); } // Walls hear it too.
    fx.trail?.(hero.blade, cutting ? (move.skill || move.sure ? 'skill' : 'steel') : null);
    old.copy(now); return action;
  }
  // Hit-stop holds the whole duel, not just the sword.
  function delta(dt) { const pause = min(stop, dt); stop -= pause; return dt - pause; }
  function heal() { player.hp = player.max; breath = full(); player.loaves = player.maxLoaves; }
  function reset() { heal(); player.action = player.move = queued = target = shove = null; player.flash = chainTimer = stop = hurry = 0; drift.set(0, 0, 0); }
  return { player, foes, request, begin, strike, suffer, advance, land, contact, delta, heal, reset, tune, engaged, gap, live,
    get target() { return target && live(target) ? target : null; }, set target(value) { target = value; },
    get running() { return hurry > 0; },
    nearest(reach = 15) { let best = null, near = reach; for (const f of foes) if (live(f) && gap(f) < near) { near = gap(f); best = f; } return best; },
    clamp,
  };
}
