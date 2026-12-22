// Player vitals, actions and blade contact, shared by every fight · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { spend } from '../../shared/stats/stats-core.js';
import { fromLegacy } from '../../shared/stats/legacy.js';

const { smoothstep, clamp } = T.MathUtils;

// Seconds. `from`–`to` is the part of the swing that cuts; `chain` is when the next input is accepted.
export const moves = {
  cut: [
    { pay: 'attack', clip: 'Slash1', duration: 0.58, cost: 18, from: 0.14, to: 0.36, chain: 0.4, damage: 18, poise: 8, step: 0.8 },
    { pay: 'attack', clip: 'Slash2', duration: 0.58, cost: 18, from: 0.14, to: 0.36, chain: 0.4, damage: 20, poise: 8, step: 0.62 },
    { pay: 'skill', clip: 'Slash3', duration: 0.78, cost: 22, from: 0.2, to: 0.48, chain: 0.64, damage: 30, poise: 14, step: 0.85, heavy: true },
  ],
  heavy: { pay: 'heavy_attack', clip: 'SkillVertical', duration: 1.16, cost: 38, from: 0.42, to: 0.76, chain: 0.98, damage: 48, poise: 34, step: 1.1, heavy: true, skill: true },
  evade: { pay: 'dodge', clip: 'DodgeRoll', duration: 0.6, cost: 24, chain: 0.5, immune: [0.02, 0.4], slide: 3.5 },
  parry: { pay: 'guard', clip: 'Parry', duration: 0.62, cost: 14, chain: 0.5, window: [0.04, 0.26] },
  riposte: { clip: 'SkillThrust', duration: 0.96, cost: 0, from: 0.24, to: 0.58, chain: 0.85, damage: 90, poise: 0, step: 1.2, heavy: true, sure: true },
  eat: { clip: 'EatSnack', duration: 1.45, cost: 0, chain: 1.3, at: 0.92, heal: 50 },
  hurt: { clip: 'HitStagger', duration: 0.44, cost: 0, chain: 0.4 },
  down: { clip: 'LowHpKneel', duration: 1.9, cost: 0, chain: 9 },
};
export const cost = name => (name === 'cut' ? moves.cut[0] : moves[name]).cost;

// Stamina is the tower's shared model, kept at the numbers this floor's duels were built on.
// One long breath: no exhaustion lock, and it comes back faster once nobody is fighting you.
export const breathing = {
  hp_max: 100,
  stamina: {
    sp_max: 100, regen_per_s: 75, regen_delay_s: 0.5, fixed_costs: true, exhaustion: false,
    costs: {
      attack_base: moves.cut[0].cost, attack_per_kg: 0, skill_base: moves.cut[2].cost, skill_per_hit: 0, heavy_attack_base: moves.heavy.cost, heavy_attack_per_kg: 0,
      dodge: moves.evade.cost, guard_base: moves.parry.cost, guard_dmg_scale: 0, just_parry_refund: 22, sprint_per_s: 13, sprint_out_of_combat_per_s: 0,
    },
  },
};
const REGEN_IN_COMBAT = 40;

export function combat({ rules, hero, audio, fx, feel, walk, onFall, onHit, onMove }) {
  const pos = hero.body.position;
  const lungs = fromLegacy(rules, breathing), calm = lungs.derive({ level: 86 }), pressed = { ...calm, sp_regen_per_s: REGEN_IN_COMBAT };
  const full = () => ({ sp: calm.sp_max, delay: 0, exhausted: false, exhausted_t: 0 });
  let breath = full();
  const pay = action => { breath = spend(breath, action, calm, lungs.rules).state; };
  const player = { get stamina() { return breath.sp; }, set stamina(sp) { breath = { ...breath, sp }; }, hp: calm.hp_max, max: calm.hp_max, loaves: 3, maxLoaves: 3, flash: 0, action: null, move: null, elapsed: 0, immune: false };
  const foes = [];
  const old = new T.Line3(), now = new T.Line3(), sample = new T.Line3(), closest = new T.Vector3(), centre = new T.Vector3(), escape = new T.Vector3();
  const hitFoes = new Set();
  let queued = null, chain = 0, chainTimer = 0, stop = 0, target = null, shove = null, ate = false, fallen = false;

  const here = foe => foe.there?.() ?? true;
  const live = foe => foe.awake && foe.hp > 0;
  const engaged = () => foes.some(f => live(f) && f.engaged);
  const gap = foe => Math.hypot(foe.pos.x - pos.x, foe.pos.z - pos.z);

  function begin(name, x = 0, z = 0) {
    let move = moves[name];
    if (name === 'cut') {
      const open = foes.find(f => live(f) && f.broken > 0 && !f.opened && gap(f) < f.radius + 2.1);
      if (open) { name = 'riposte'; move = moves.riposte; target = open; }
      else {
        chain = chainTimer > 0 ? (chain + 1) % 3 : 0;
        move = moves.cut[chain];
      }
    }
    if (name === 'eat' && (player.loaves < 1 || player.hp >= player.max)) return false;
    if (player.stamina < Math.min(move.cost, 8)) return false; // The last swing may overdraw, as breath does.
    if (move.pay) pay(move.pay);
    else breath = { ...breath, delay: 0.1 };
    onMove?.(name);
    player.action = name;
    player.move = move;
    player.elapsed = 0;
    ate = false;
    hitFoes.clear();
    if (move.damage) {
      chainTimer = move.duration + 0.42;
      const aim = aimed();
      if (aim) hero.body.rotation.y = Math.atan2(pos.x - aim.pos.x, pos.z - aim.pos.z);
      else if (x || z) hero.body.rotation.y = Math.atan2(-x, -z);
      audio.swing?.(move.heavy);
    }
    if (name === 'evade') {
      escape.set(x, 0, z);
      if (escape.lengthSq() < 0.02) escape.set(Math.sin(hero.body.rotation.y), 0, Math.cos(hero.body.rotation.y)); // Backstep.
      escape.normalize();
      audio.roll?.();
    }
    if (name === 'parry') {
      const aim = aimed(6);
      if (aim) hero.body.rotation.y = Math.atan2(pos.x - aim.pos.x, pos.z - aim.pos.z);
      audio.raise?.();
    }
    const back = name === 'evade' && !(x || z);
    hero.play?.(back ? 'DodgeBackstep' : move.clip, { duration: move.duration, fadeIn: name === 'hurt' ? 0.03 : 0.07, fadeOut: 0.16 });
    if (name === 'evade' && !back) hero.body.rotation.y = Math.atan2(-escape.x, -escape.z);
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
    if (!player.action || player.elapsed >= player.move.chain - 0.22) queued = name;
  }

  // Enemy blows arrive here. The caller decides reach; this decides what the player made of it.
  function strike({ damage, from, parry = true, knock = 0.7, foe }) {
    if (player.hp <= 0) return 'over';
    const { action, move, elapsed } = player;
    if (action === 'evade' && elapsed >= move.immune[0] && elapsed <= move.immune[1]) return 'evaded';
    if (action === 'parry' && parry && elapsed >= move.window[0] && elapsed <= move.window[1]) {
      const face = Math.atan2(pos.x - from.x, pos.z - from.z) - hero.body.rotation.y;
      if (Math.abs(Math.atan2(Math.sin(face), Math.cos(face))) < 1.3) {
        pay('just_parry');
        stop = 0.1;
        player.elapsed = Math.max(elapsed, move.chain - 0.14); // The answer may follow at once.
        feel?.emit('guard');
        hero.play?.('ParryDeflect', { duration: 0.4, fadeIn: 0.02 });
        fx.spark?.(centre.set((pos.x + from.x) / 2, pos.y + 1.2, (pos.z + from.z) / 2), 'steel', 26);
        audio.parry?.();
        foe?.parried?.();
        return 'parried';
      }
    }
    player.hp = Math.max(0, player.hp - damage);
    player.flash = 0.45;
    queued = null;
    chainTimer = 0;
    stop = 0.06;
    feel?.emit(damage > 30 ? 'slam' : 'hurt');
    audio.wound?.(damage);
    const away = Math.atan2(pos.x - from.x, pos.z - from.z);
    shove = { x: Math.sin(away) * knock, z: Math.cos(away) * knock, left: 0.2 };
    if (player.hp) begin('hurt');
    else { begin('down'); fallen = true; audio.fall?.(); onFall?.(); }
    return 'hit';
  }

  function advance(dt, x, z, run) {
    player.elapsed += dt;
    chainTimer -= dt;
    const { action, move, elapsed } = player;
    if (action && queued && elapsed >= move.chain && player.hp) { const next = queued; queued = null; begin(next, x, z); }
    else if (action && elapsed >= move.duration && action !== 'down') player.action = player.move = null;
    if (!player.action && queued) { const next = queued; queued = null; begin(next, x, z); }
    const inCombat = engaged(), sprinting = run && !!(x || z) && !(inCombat && player.stamina <= 1);
    if (player.action !== 'eat') breath = lungs.tick(breath, dt, { sprinting, in_combat: inCombat }, inCombat ? pressed : calm);
    const speed = run && (sprinting || !(x || z)) ? 5.9 : 3.7;
    let dx = x * speed * dt, dz = z * speed * dt;
    const at = player.elapsed, m = player.move;
    if (player.action === 'evade') {
      const slide = m.slide * (smoothstep(at, 0, 0.46) - smoothstep(at - dt, 0, 0.46));
      dx = escape.x * slide;
      dz = escape.z * slide;
    } else if (player.action) {
      const drift = player.action === 'eat' ? 0.3 : player.action === 'parry' ? 0.12 : 0;
      dx *= drift;
      dz *= drift;
      if (m.step) {
        const f = m.step * (smoothstep(at, m.from - 0.14, m.to) - smoothstep(at - dt, m.from - 0.14, m.to));
        dx -= Math.sin(hero.body.rotation.y) * f;
        dz -= Math.cos(hero.body.rotation.y) * f;
      }
      if (player.action === 'eat' && !ate && at >= m.at) {
        ate = true;
        player.loaves--;
        player.hp = Math.min(player.max, player.hp + m.heal);
        audio.bite?.();
      }
    }
    if (shove) {
      const part = Math.min(dt, shove.left) / 0.2;
      dx += shove.x * part;
      dz += shove.z * part;
      shove.left -= dt;
      if (shove.left <= 0) shove = null;
    }
    // Bodies are solid, unless you are rolling past a flank.
    for (const f of foes) {
      if (!f.solid || f.hp <= 0 && f.phase !== 'fall' || !f.body.visible) continue;
      const nx = pos.x + dx - f.pos.x, nz = pos.z + dz - f.pos.z, d = Math.hypot(nx, nz), r = f.radius + 0.34;
      if (d < r && d < gap(f)) { dx += nx / (d || 1) * (r - d); dz += nz / (d || 1) * (r - d); }
    }
    if (dx) walk(dx, 0);
    if (dz) walk(0, dz);
    player.immune = player.action === 'evade' && at >= moves.evade.immune[0] && at <= moves.evade.immune[1];
    player.flash = Math.max(0, player.flash - dt);
    return Math.hypot(dx, dz) / Math.max(dt, 1e-5);
  }

  // Sweep the blade between two rendered poses against each foe. Height is forgiving, the arc is not.
  function sweep(foe) {
    const slices = Math.max(1, Math.ceil(old.end.distanceTo(now.end) / 0.22));
    for (const s of foe.spheres()) {
      for (let i = 0; i <= slices; i++) {
        const f = i / slices;
        sample.start.lerpVectors(old.start, now.start, f);
        sample.end.lerpVectors(old.end, now.end, f);
        centre.set(s.x, sample.start.y + (s.y - sample.start.y) * 0.4, s.z);
        sample.end.y = sample.start.y + (sample.end.y - sample.start.y) * 0.4;
        sample.closestPointToPoint(centre, true, closest);
        if (closest.distanceTo(centre) < s.r) { closest.y = s.y * 0.5 + closest.y * 0.5; return true; }
      }
    }
    return false;
  }
  // Called after the hero has been posed for this frame.
  function contact() {
    now.copy(hero.blade);
    // A hand or two beyond the point. What looks like a touch should count as one.
    now.end.addScaledVector(centre.subVectors(now.end, now.start), 0.2);
    const { move, elapsed, action } = player;
    const cutting = !!move?.damage && elapsed >= move.from && elapsed <= move.to;
    if (cutting) {
      for (const f of foes) {
        if (f.hp <= 0 || hitFoes.has(f) || !(f.awake || f.dormant) || !here(f)) continue;
        const near = move.sure ? f === target && gap(f) < f.radius + 2.4 : gap(f) < f.radius + 3 && sweep(f);
        if (!near) continue;
        if (move.sure) { const s = f.spheres()[0]; closest.set(s.x, s.y, s.z); }
        hitFoes.add(f);
        const before = f.hp;
        const result = f.wound({ damage: move.damage, poise: move.poise, heavy: move.heavy, sure: move.sure, at: closest }) ?? {};
        if (result.ignored) continue;
        onHit?.(closest, before - f.hp, move.heavy);
        stop = result.dead ? 0.09 : move.heavy ? 0.075 : 0.05;
        feel?.landed({ heavy: move.heavy, last: result.dead });
        hero.freeze?.(stop);
        audio.hit?.(move.heavy, f.material);
        fx.spark?.(closest, f.material, move.heavy ? 34 : 18);
        fx.mark?.(closest, centre.subVectors(now.end, old.end), move.heavy);
      }
    }
    fx.trail?.(hero.blade, cutting ? (move.skill || move.sure ? 'skill' : 'steel') : null);
    old.copy(now);
    return action;
  }
  // Hit-stop holds the whole duel, not just the sword.
  function delta(dt) {
    const pause = Math.min(stop, dt);
    stop -= pause;
    return dt - pause;
  }
  function heal() {
    player.hp = player.max;
    breath = full();
    player.loaves = player.maxLoaves;
  }
  function reset() {
    heal();
    player.action = player.move = queued = target = shove = null;
    player.flash = chainTimer = stop = 0;
    fallen = false;
  }
  return { player, foes, request, strike, advance, contact, delta, heal, reset, engaged, gap,
    get target() { return target && live(target) ? target : null; },
    set target(value) { target = value; },
    nearest(reach = 15) {
      let best = null, near = reach;
      for (const f of foes) if (live(f) && gap(f) < near) { near = gap(f); best = f; }
      return best;
    },
    get fallen() { return fallen; },
    clamp,
  };
}
