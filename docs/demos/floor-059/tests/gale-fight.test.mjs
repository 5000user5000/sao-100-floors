// node --test docs/demos/floor-059/tests/gale-fight.test.mjs
// Rules only, with round feet instead of the drawn ones. The bots show that the fight can be won and lost; they say nothing about
// how hard it is for a person.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFight, RULES as R } from '../gale-fight.js';

const winches = [0, 1, 2, 3, 4, 5].map((i) => { const a = i * Math.PI / 3 + 0.235; return { x: Math.cos(a) * 30.6, z: -Math.sin(a) * 30.6 }; });
const dice = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const start = (seed = 7) => { const f = createFight({ winches, random: dice(seed) }); f.reset(true); while (f.b.state === 'enter') f.step(1 / 60); f.events.length = 0; return f; };
const toward = (f, x, z) => { const d = Math.hypot(x - f.p.x, z - f.p.z) || 1; return { x: (x - f.p.x) / d, z: (z - f.p.z) / d, d }; };
const run = (f, seconds, act) => { for (let i = 0; i < seconds * 60 && f.p.hp > 0 && f.b.state !== 'done'; i++) f.step(1 / 60, act(f) ?? {}); };
/** Makes the knight use one move against a player at that place. */
const force = (move, x, z, yaw = 0, seed = 3) => {
  const f = start(seed); Object.assign(f.p, { x, z, vx: 0, vz: 0 }); Object.assign(f.b, { x: 0, z: 0, yaw, streak: 0 });
  for (let n = 0; n < 400; n++) { const g = f; g.b.last = { cleave: 'sweep', drop: 'sweep', sweep: 'drop' }[move]; g.b.state = 'stalk'; g.b.t = 9; g.step(1 / 600); if (g.b.move === move) return g; Object.assign(g.p, { x, z, vx: 0, vz: 0 }); Object.assign(g.b, { x: 0, z: 0, y: 0, yaw }); }
  return null;
};

test('standing still in the marked ground is hit, and only there', () => {
  for (const [move, z] of [['cleave', 16], ['sweep', 6], ['drop', 14]]) {
    const f = force(move, 0, z); assert.ok(f, move);
    run(f, 2.2, () => ({})); assert.ok(f.events.some((e) => e.id === 'hurt'), move);
  }
});

/** The way out of the marked ground. */
const away = (f) => {
  const { area: a, b, p } = f; if (!a) return {};
  if (b.move === 'drop' || b.move === 'counter') return { x: (p.x - a.x) || 1, z: (p.z - a.z) || 0.2, run: true };
  if (b.move === 'cleave') { const s = Math.sin(a.facing), c = Math.cos(a.facing), side = (p.x - a.x) * c - (p.z - a.z) * s >= 0 ? 1 : -1; return { x: c * side, z: -s * side, run: true }; }
  const s = -b.side; return { ...toward(f, b.x + Math.cos(b.yaw) * s * 7 - Math.sin(b.yaw) * 3, b.z - Math.sin(b.yaw) * s * 7 - Math.cos(b.yaw) * 3), run: true };
};

test('every move can be left by a run that starts 0.3 s after the mark shows, or by one dodge', () => {
  for (const [move, places] of [['cleave', [[0, 13], [14, 14], [-20, 6]]], ['drop', [[0, 6], [12, 0], [-9, 20]]], ['sweep', [[4, 3], [-3, 6], [0, 9]]]]) for (const [x, z] of places) {
    if (move !== 'sweep') { const f = force(move, x, z); assert.ok(f, move); run(f, 2, (g) => (g.b.move === move ? (g.b.t < 0.3 && g.b.state === 'windup' ? {} : away(g)) : {})); assert.ok(!f.events.some((e) => e.id === 'hurt'), `run from ${move} at ${x},${z}`); }
    const g = force(move, x, z); let used = false;
    run(g, 2, (q) => { if (q.b.move !== move || used) return {}; const m = R[move], left = (move === 'drop' ? m.windup : m.aim + m.windup) - q.b.t; if (q.b.state === 'act' || left < (move === 'sweep' ? 0.02 : 0.12)) { used = true; return { ...away(q), dodge: true }; } return {}; });
    assert.ok(!g.events.some((e) => e.id === 'hurt'), `dodge ${move} at ${x},${z}`);
  }
});

test('a broken ankle brings it to its knees; only then the wheel can be struck', () => {
  const f = start(); f.p.x = f.b.x; f.p.z = f.b.z + 3.8; f.b.wait = 99;
  assert.notEqual(f.target(), 'wheel');
  for (let i = 0; i < 60 * 12 && f.b.state !== 'kneel'; i++) { f.b.wait = 99; f.p.x = f.b.x + 1.45; f.p.z = f.b.z + 2; f.step(1 / 60, { attack: true }); }
  assert.equal(f.b.state, 'kneel'); const hp = f.b.hp;
  run(f, 3, (g) => { const [x, z] = [g.b.x + Math.sin(g.b.yaw) * 3.8, g.b.z + Math.cos(g.b.yaw) * 3.8], t = toward(g, x, z); return t.d > 2 ? { ...t, run: true } : { attack: true }; });
  assert.ok(f.b.hp < hp - 0.2);
});

test('both windward gates shut: weak wind, no counter, gates slip open again', () => {
  const f = start();
  for (const i of R.wind.gates) for (let n = 0; n < 60 * 4 && !f.wind.shut[i]; n++) { f.p.hp = 100; f.b.state = 'stalk'; f.b.t = 0; f.p.x = winches[i].x; f.p.z = winches[i].z; f.step(1 / 60, { hold: true }); }
  assert.ok(f.calm()); f.b.streak = 99; f.p.x = f.b.x + 3; f.p.z = f.b.z; f.b.t = 9; f.step(1 / 60); assert.notEqual(f.b.move, 'counter');
  for (let n = 0; n < 60 * 30; n++) { f.p.hp = 100; f.step(1 / 60); }
  assert.ok(!f.calm()); assert.ok(f.wind.power > 0.95); assert.equal(f.events.filter((e) => e.id === 'open').length, 2);
});

test('striking during the reversed wheel throws the player back', () => {
  const f = start(); f.b.streak = R.counter.after; f.b.t = 9; f.p.x = f.b.x + 2; f.p.z = f.b.z + 2; f.step(1 / 60); assert.equal(f.b.move, 'counter');
  while (f.b.state === 'windup') f.step(1 / 60); f.p.x = f.b.x + 2.5; f.p.z = f.b.z + 1; run(f, 0.5, () => ({ attack: true }));
  assert.ok(f.events.some((e) => e.id === 'bounced')); assert.ok(f.p.stagger > 0.5);
});

/** care: how far before the blow it answers; 0 = never. */
export function bot(care) {
  return (f) => {
    const { p, b, area: a } = f, out = {};
    if (p.hp < 50 && p.crystals && !a) return { heal: true };
    if (care && a && b.move === 'counter') return away(f);
    if (care && a) { const m = R[b.move], left = b.state === 'act' ? 0 : (b.move === 'drop' ? m.windup : m.aim + m.windup) - b.t; return { ...away(f), dodge: left < care }; }
    const at = b.state === 'kneel' || b.state === 'kneelDown' ? [b.x + Math.sin(b.yaw) * 3.8, b.z + Math.cos(b.yaw) * 3.8] : [b.x + Math.cos(b.yaw) * 1.45, b.z - Math.sin(b.yaw) * 1.45], t = toward(f, ...at);
    return t.d > 2.2 ? { ...t, run: true } : { ...out, attack: true };
  };
}
test('a bot that answers wins, one that never does falls', () => {
  let won = 0, fell = 0; const times = [];
  for (let s = 1; s <= 20; s++) {
    const f = start(s * 97); run(f, 420, bot(0.12)); if (f.b.state === 'done') { won++; times.push(Math.round(f.time)); }
    const g = start(s * 97); run(g, 420, bot(0)); if (g.p.hp <= 0) fell++;
  }
  console.log(`answering: won ${won}/20, seconds ${times.sort((a, c) => a - c).join(' ')}; never answering: fell ${fell}/20`);
  assert.ok(won >= 12); assert.ok(fell >= 15);
});
