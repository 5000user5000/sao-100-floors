// floor-007 combat core — mechanisms adapted from floor-001 (MIT code, CC BY-SA content;
// mechanism only, no SAO names/assets copied). Pure logic, no DOM/Three, unit-testable.
// Bug fixes vs floor-001 original: parry needs facing + parryable flag; Switch transfers
// damage target (not only movement); telegraph radius == hit radius.

// 140ms single-slot input buffer, consumed only while idle.
export function createInputBuffer(windowMs = 140) {
  let slot = null;
  return {
    push(action, now) { slot = { action, at: now }; },
    consume(now, idle) {
      if (!slot || !idle) return null;
      const { action, at } = slot; slot = null;
      return now - at <= windowMs ? action : null;
    },
    clear() { slot = null; },
  };
}

// Parry: 280ms window, attacker must be in front arc and move flagged parryable.
export function resolveParry({ now, parryUntil, facingDot, parryable }) {
  if (!parryable) return { ok: false, reason: 'unparryable' };
  if (facingDot < 0.2) return { ok: false, reason: 'behind' };
  if (now > parryUntil) return { ok: false, reason: 'late' };
  return { ok: true, staggerMs: 2200, damageMul: 1.75 };
}

// Switch: ally takes aggro AND damage for 5.8s, 10s cooldown.
export function createSwitch({ cooldownMs = 10000, aggroMs = 5800 } = {}) {
  let readyAt = 0, aggroUntil = 0;
  return {
    trigger(now) {
      if (now < readyAt) return false;
      readyAt = now + cooldownMs; aggroUntil = now + aggroMs; return true;
    },
    damageTarget(now) { return now < aggroUntil ? 'ally' : 'player'; },
    moveTarget(now) { return now < aggroUntil ? 'ally' : 'player'; },
  };
}

// Boss FSM: stalk -> windup -> strike -> recover, stagger interrupt, phase2 at 25% HP.
export function createBossFsm() {
  let state = 'stalk', until = 0;
  return {
    get state() { return state; },
    update(now, hpRatio) {
      const phase2 = hpRatio <= 0.25;
      if (state !== 'stagger' && now >= until) {
        if (state === 'stalk') { state = 'windup'; until = now + (phase2 ? 760 : 920); }
        else if (state === 'windup') { state = 'strike'; until = now + 240; }
        else if (state === 'strike') { state = 'recover'; until = now + (phase2 ? 900 : 1300); }
        else { state = 'stalk'; until = now + (phase2 ? 700 : 1100); }
      }
      if (state === 'stagger' && now >= until) { state = 'stalk'; until = now + 600; }
      return { state, phase2 };
    },
    stagger(now, ms = 2200) { state = 'stagger'; until = now + ms; },
    // Telegraph must equal actual hit radius (floor-001 mismatch fixed by construction).
    telegraph(move) { return { radius: move.hitRadius, parryable: !!move.parryable }; },
  };
}

export const HIT_FEEL = {
  light:   { hitstopMs: 32,  shake: 0.15, sparks: 6 },
  skill:   { hitstopMs: 65,  shake: 0.35, sparks: 14 },
  parry:   { hitstopMs: 68,  shake: 0.3,  sparks: 18 },
  break:   { hitstopMs: 250, shake: 0.8,  sparks: 40 },
  hurt:    { hitstopMs: 90,  shake: 0.5,  sparks: 0 },
  phase2:  { hitstopMs: 180, shake: 0.7,  sparks: 30 },
};

// Circle + rect collision, min-overlap push-out, resolved before gait (no wall sliding).
export function resolveCollisions(pos, radius, circles = [], rects = []) {
  let { x, z } = pos;
  for (const c of circles) {
    const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), min = radius + c.r;
    if (d > 0 && d < min) { x = c.x + dx / d * min; z = c.z + dz / d * min; }
  }
  for (const r of rects) {
    const hw = r.w / 2 + radius, hd = r.d / 2 + radius;
    const dx = x - r.x, dz = z - r.z;
    if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
      if (hw - Math.abs(dx) < hd - Math.abs(dz)) x = r.x + Math.sign(dx || 1) * hw;
      else z = r.z + Math.sign(dz || 1) * hd;
    }
  }
  return { x, z };
}

// Boot gate: enter button only after world ready; degrade ladder never blocks entry.
export function createBootGate() {
  let ready = false, level = 'full';
  return {
    markReady() { ready = true; },
    degrade() { level = level === 'full' ? 'plain' : level === 'plain' ? '2d' : 'direct'; return level; },
    canEnter() { return ready || level === 'direct'; },
    get level() { return level; },
  };
}

// Proof/observatory mode via URL param only — never persisted to localStorage.
export function proofMode(search) {
  const p = new URLSearchParams(search || '');
  return p.get('proof') === '1' ? { teleport: true, sky: true, coords: true } : null;
}
