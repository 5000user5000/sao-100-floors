import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AIM_LOCK, BODY, FLASH_LEAD, MINIONS, PARRY_TIME, PARRY_WINDOW, POSES, STRIKE,
  aimAt, attackShape, chargeTouches, createDuelCamera, hitDelay, inShape, parryOpen, phaseData, pushOut, waveHits,
} from '../boss-fight.js';

const KINDS = ['cleave', 'charge', 'slam'];
const contact = BODY.boss + BODY.hero;
const pillars = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
  return { x: Math.cos(a) * 16.8, z: Math.sin(a) * 16.8, r: 1.25 };
});
const SCREENS = { laptop: 1440 / 810, portrait: 540 / 1090, landscape: 844 / 390 };

test('the hero slides around the boss but never ends inside him', () => {
  const hero = { x: 0.3, z: 4 }, boss = { x: 0, z: 0 };
  for (let i = 0; i < 90; i++) {
    hero.z -= 13.8 / 60;
    pushOut(hero, BODY.hero, boss, BODY.boss);
    assert.ok(Math.hypot(hero.x, hero.z) >= contact - 1e-9);
  }
  assert.ok(Math.abs(hero.x) >= contact - 0.05, 'an off-centre dodge slides to the side and past');
  assert.equal(pushOut({ x: 0, z: 0 }, BODY.hero, boss, BODY.boss), true, 'exactly on the centre still resolves');
});

test('every attack has its own mark, windup time and pose', () => {
  assert.equal(new Set(KINDS.map(k => attackShape(k, 1).type)).size, 3);
  for (const phase of [1, 2]) for (const k of KINDS) {
    const w = phaseData(phase).windup[k];
    assert.ok(w >= 0.8 && w <= 1.3, `${k} ${phase}: ${w}`);
  }
  assert.equal(new Set(KINDS.map(k => JSON.stringify(POSES[k]))).size, 3);
});

test('the hit area is the drawn shape', () => {
  const o = { x: 0, z: 0 };
  const arc = attackShape('cleave', 1), lane = attackShape('charge', 1), circle = attackShape('slam', 1);
  assert.ok(inShape(arc, o, 0, { x: 0, z: 4.4 }));
  assert.ok(!inShape(arc, o, 0, { x: 0, z: -2 }), 'behind the boss is safe from the cleave');
  assert.ok(inShape(lane, o, 0, { x: 1.6, z: 4 }));
  assert.ok(!inShape(lane, o, 0, { x: 1.8, z: 4 }), 'a step aside is safe from the charge');
  assert.ok(inShape(circle, o, 0, { x: 0, z: -4 }), 'the slam hits all around');
  // The yaw convention matches the game: forward is (sin, cos).
  assert.ok(inShape(lane, o, Math.PI / 2, { x: 4, z: 0 }));
  assert.ok(!inShape(lane, o, Math.PI / 2, { x: -4, z: 0 }));
});

test('all attacks reach from the nearest distance and from where the boss stops', () => {
  for (const phase of [1, 2]) for (const z of [contact, 4.4]) for (const k of KINDS) {
    const shape = attackShape(k, phase), p = { x: 0, z };
    assert.ok(inShape(shape, { x: 0, z: 0 }, 0, p), `${k} ${phase} ${z}`);
    if (k === 'charge') assert.ok(chargeTouches(shape, { x: 0, z: 0 }, 0, phaseData(phase).speed * STRIKE, p));
  }
});

test('pressing parry on the flash always catches the hit', () => {
  assert.ok(PARRY_WINDOW > FLASH_LEAD && PARRY_TIME >= PARRY_WINDOW);
  for (const phase of [1, 2]) for (const k of KINDS) for (const d of [contact, 3, 4.4]) {
    let left = phaseData(phase).windup[k];
    while (!parryOpen(k, phase, d, left)) left -= 1 / 60;
    assert.ok(left > 0, 'the flash comes before the strike');
    const toHit = left + hitDelay(k, phase, d);
    assert.ok(toHit <= PARRY_WINDOW && toHit >= 0.38, `${k} ${phase} ${d}: ${toHit}`);
  }
});

test('walking sideways after the aim locks leaves the charge lane', () => {
  for (const phase of [1, 2]) assert.ok(7.4 * AIM_LOCK > attackShape('charge', phase).half);
});

const points = (h, b) => [[h.x, 0.1, h.z], [h.x, 1.8, h.z], [b.x, 0.2, b.z], [b.x, 4.5, b.z]];
test('the camera frames hero and boss at every fighting distance on every screen', () => {
  for (const [name, aspect] of Object.entries(SCREENS)) for (const d of [contact, 3, 4.4, 7]) for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, cam = createDuelCamera({ pillars });
    const boss = { x: 3, z: -2 }, hero = { x: 3 + Math.sin(a) * d, z: -2 + Math.cos(a) * d };
    let v;
    for (let k = 0; k < 90; k++) v = cam.update(hero, boss, { fov: 46, aspect, dt: 1 / 60 });
    assert.ok(aimAt(v.position, points(hero, boss), Math.tan(23 * Math.PI / 180), aspect).ok, `${name} ${d} ${i}`);
    assert.ok(Math.hypot(v.position.x - boss.x, v.position.z - boss.z) > BODY.boss + 1);
    assert.ok(Math.hypot(v.position.x, v.position.z) < 21, 'inside the wall');
  }
});

test('the camera does not jump when the hero runs around the boss or along the wall', () => {
  for (const [name, aspect] of Object.entries(SCREENS)) for (const locked of [true, false]) for (const [centre, r] of [[0, 1.9], [0, 18.5], [12, 4]]) {
    const cam = createDuelCamera({ pillars }), boss = { x: centre, z: 0 };
    let prev = null, worst = 0;
    for (let i = 0; i < 900; i++) {
      const a = i / 60 * 7.4 / r, hero = { x: centre + Math.sin(a) * r, z: Math.cos(a) * r };
      const p = cam.update(hero, boss, { fov: 46, aspect, locked, dt: 1 / 60 }).position;
      if (prev) worst = Math.max(worst, Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z));
      assert.ok(Math.hypot(p.x, p.z) < 21, 'inside the wall');
      prev = { ...p };
    }
    assert.ok(worst < 1, `${name} ${centre} ${r} moved ${worst.toFixed(2)} m in one frame`);
  }
});

// The room gives the camera its real wall, a little outside the walkable floor.
const inPicture = (v, p, aspect) => {
  const c = v.position, d = [v.look.x - c.x, v.look.y - c.y, v.look.z - c.z], n = Math.hypot(...d), [x, y, z] = d.map(i => i / n), h = Math.hypot(x, z);
  const q = [p[0] - c.x, p[1] - c.y, p[2] - c.z], depth = q[0] * x + q[1] * y + q[2] * z, t = Math.tan(v.fov * Math.PI / 360) * depth;
  return depth > 0 && Math.abs((q[2] * x - q[0] * z) / h) < t * aspect && Math.abs((q[1] - y * depth) / h) < t;
};
const down = v => Math.asin((v.position.y - v.look.y) / Math.hypot(v.look.x - v.position.x, v.look.y - v.position.y, v.look.z - v.position.z)) * 180 / Math.PI;

test('with his back to the wall the hero and the boss stay in the picture and the camera does not look steeply down', () => {
  for (const [name, aspect] of Object.entries(SCREENS)) for (const r of [18.9, 20.4]) for (let i = 0; i < 16; i++) for (let k = 0; k < 8; k++) for (const d of [2.4, 4, 8, 12]) {
    const a = i * Math.PI / 8, b = k * Math.PI / 4, hero = { x: Math.sin(a) * r, z: Math.cos(a) * r }, boss = { x: hero.x + Math.sin(b) * d, z: hero.z + Math.cos(b) * d };
    if (Math.hypot(boss.x, boss.z) > 19.45 || pillars.some(p => Math.hypot(p.x - boss.x, p.z - boss.z) < 2.4 || Math.hypot(p.x - hero.x, p.z - hero.z) < 1.6)) continue;
    const cam = createDuelCamera({ pillars, wall: 22 });
    let v;
    for (let f = 0; f < 60; f++) v = cam.update(hero, boss, { fov: 46, aspect, dt: 1 / 60 });
    const where = `${name} ${r} m, place ${i}, boss ${d} m in direction ${k}`;
    assert.ok(inPicture(v, [hero.x, 1.75, hero.z], aspect) && inPicture(v, [hero.x, 1.1, hero.z], aspect), `hero: ${where}`);
    assert.ok(inPicture(v, [boss.x, 2.6, boss.z], aspect), `boss: ${where}`);
    assert.ok(down(v) < 50, `looks ${down(v).toFixed(0)} degrees down: ${where}`);
  }
});

test('the camera does not jump on a run along the wall', () => {
  const runs = [[20.4, () => [0, 0]], [20.4, a => [Math.sin(a - 0.2) * 19.4, Math.cos(a - 0.2) * 19.4]], [19, a => [Math.sin(a) * 14.5, Math.cos(a) * 14.5]]];
  for (const [name, aspect] of Object.entries(SCREENS)) for (const locked of [true, false]) for (const [i, [r, at]] of runs.entries()) {
    const cam = createDuelCamera({ pillars, wall: 22 });
    let prev = null;
    for (let f = 0; f < 1000; f++) {
      const a = f / 60 * 7.4 / r, hero = { x: Math.sin(a) * r, z: Math.cos(a) * r }, [x, z] = at(a), v = cam.update(hero, { x, z }, { fov: 46, aspect, locked, dt: 1 / 60 }), p = v.position;
      assert.ok(inPicture(v, [hero.x, 1.75, hero.z], aspect), `${name} run ${i} frame ${f}: the hero leaves the picture`);
      if (prev) assert.ok(Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z) < 0.7, `${name} run ${i} frame ${f}: jump`);
      prev = { ...p };
    }
  }
});

test('the two sentinels stand where they can block', () => {
  for (const m of MINIONS) assert.ok(Math.hypot(m.x, m.z) < 20);
});

test('the shock wave never hurts outside its outer ring, at any step size', () => {
  const maxR = attackShape('slam', 1).wave;
  for (const rate of [24, 30, 60, 144]) {
    const hurts = (d) => { for (let r = 0; r < maxR;) if (waveHits(r += 12.5 / rate, maxR, d)) return true; return false; };
    for (const d of [0.5, 5, maxR - 0.05]) assert.ok(hurts(d), `${rate}/s: ${d} m is inside`);
    for (const d of [maxR + 0.05, maxR + 1.1]) assert.ok(!hurts(d), `${rate}/s: ${d} m is outside`);
  }
});
