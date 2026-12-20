// AI-assisted Floor 015 shared systems verification test suite.
// Run with: node --test docs/demos/floor-015/systems.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createFloor15Stats,
  createFloor15Exploration,
  createFloor15QuestLog,
  createFloor15LifeSkills
} from './floor-systems.js';
import { createInteractTargets } from '../../shared/interact/target.js';
import { createFollowCamera } from '../../shared/camera/follow-camera.js';

const statsRules = JSON.parse(
  readFileSync(new URL('../../shared/stats/stats-rules.json', import.meta.url), 'utf8')
);

test('S16 Floor 015 stats adapter matches LEGACY_PROFILES.floor015 durability & damage rules', () => {
  const sys = createFloor15Stats(statsRules);
  const d = sys.derive({ level: 27, weaponId: 'hammer', hasBoots: true, hasCoat: true, durabilityPct: 100 });
  assert.ok(d.hp_max > 1200, 'coat hp bonus should apply on derived stats');
  assert.ok(d.sp_max > 0);
  assert.equal(sys.durabilityDamageMult(80), 1);
  assert.equal(sys.durabilityDamageMult(20), 0.72);
  let pct = 100;
  for (let i = 0; i < 80; i++) pct = sys.wearDurabilityPct(pct, 1.45);
  assert.equal(pct, 5, 'durability should clamp at 5% floor in Floor 015 legacy profile');

  let st = sys.createStamina(d);
  const jump = sys.trySpend(st, 'jump', d);
  assert.equal(jump.ok, true);
  assert.ok(jump.state.sp < st.sp);
  st = sys.tickStamina(jump.state, 0.5, { grounded: true, sprinting: true, in_combat: true }, d);
  assert.ok(st.sp <= jump.state.sp);
});

test('S14 interact target selection applies hysteresis and single-use per update', () => {
  let blocked = false;
  let count = 0;
  const picker = createInteractTargets({ margin: 0.5, range: 4.5, blocked: () => blocked });

  const first = picker.update([
    { id: 'a', distance: 2.0, prompt: 'A', use: () => { count++; } },
    { id: 'b', distance: 2.2, prompt: 'B', use: () => { count++; } }
  ]);
  assert.equal(first.id, 'a');

  // b is only 0.2m closer (< 0.5m hysteresis margin), so keep holding a
  const held = picker.update([
    { id: 'a', distance: 2.0, prompt: 'A', use: () => { count++; } },
    { id: 'b', distance: 1.8, prompt: 'B', use: () => { count++; } }
  ]);
  assert.equal(held.id, 'a');

  assert.equal(picker.dispatch({ id: 'world.interact', target: 'a', time: 1 }), 'accepted');
  assert.equal(picker.dispatch({ id: 'world.interact', target: 'a', time: 2 }), 'rejected');
  assert.equal(count, 1);

  blocked = true;
  assert.equal(picker.update([{ id: 'a', distance: 1.0, prompt: 'A', use: () => { count++; } }]), null);
  assert.equal(picker.dispatch({ id: 'world.interact', target: 'a', time: 3 }), 'rejected');
});

test('S21 follow camera pulls forward to avoid walls and Boss capsules', () => {
  const cam = createFollowCamera({
    distance: 9.0,
    height: 1.8,
    minDistance: 1.2,
    wallGap: 0.35,
    probeRadius: 0.2,
    boxes: [{ min: [-2, 0, 4], max: [2, 6, 5] }]
  });
  const boss = cam.addBody({ capsules: [{ a: [0, 1, -5], b: [0, 5, -5], radius: 2.0 }] });

  const wallState = cam.update({ x: 0, y: 0, z: 0 }, 0, 0, 0.016);
  assert.equal(wallState.blocked, true);
  assert.ok(wallState.position.z < 4.0, 'camera should stay in front of wall at z=4');

  const bossState = cam.update({ x: 0, y: 0, z: 0 }, Math.PI, 0, 0.016);
  assert.equal(bossState.blocked, true);
  assert.ok(bossState.position.z > -3.0, 'camera should stay outside Boss capsule');

  cam.removeBody(boss);
  const clearState = cam.update({ x: 0, y: 0, z: 0 }, Math.PI, 0, 1.0);
  assert.equal(clearState.blocked, false);
});

test('S13 exploration unlocks hub only, blocks fast-travel on charted-only zones', () => {
  const exp = createFloor15Exploration({ storage: null });
  assert.equal(exp.levelForLocal('brinehold'), 'visited');
  assert.equal(exp.canTravelToLocal('brinehold'), true);
  assert.equal(exp.levelForLocal('crustflat'), 'hidden');
  assert.equal(exp.canTravelToLocal('crustflat'), false);

  exp.chartFjord();
  assert.equal(exp.levelForLocal('crustflat'), 'charted');
  assert.equal(exp.canTravelToLocal('crustflat'), false, 'charted zone must NOT allow fast travel');

  exp.visitLocal('crustflat');
  assert.equal(exp.levelForLocal('crustflat'), 'visited');
  assert.equal(exp.canTravelToLocal('crustflat'), true);
});

test('S15 quest log enforces sequential steps, flag prerequisite, and single-claim reward', async () => {
  const flags = { flag_f015_boss_cleared: false };
  const log = createFloor15QuestLog({ flags: (k) => flags[k], memoryOnly: true });

  // before_the_bell must be acceptable BEFORE defeating the boss
  const acc = await log.accept(15, 'before_the_bell');
  assert.equal(acc.ok, true);
  // Cannot skip 'accept' step
  const skip = await log.advance(15, 'before_the_bell', 'clear-boss');
  assert.equal(skip.ok, false);
  await log.advance(15, 'before_the_bell', 'accept');
  await log.advance(15, 'before_the_bell', 'unlock-winches');
  // Missing boss cleared flag blocks final step
  const blocked = await log.advance(15, 'before_the_bell', 'clear-boss');
  assert.equal(blocked.ok, false);

  flags.flag_f015_boss_cleared = true;
  const done = await log.advance(15, 'before_the_bell', 'clear-boss');
  assert.equal(done.ok, true);

  const reward1 = await log.claim(15, 'before_the_bell');
  const reward2 = await log.claim(15, 'before_the_bell');
  assert.equal(reward1?.id, 'item-f015-tide-cleaver-falchion');
  assert.equal(reward2, null, 'second claim must return null');
});

test('S17 life skills cancel gathering cleanly, reject missing inputs, and prevent duplicate effect replay on load', () => {
  let t = 1000;
  let effectCalls = 0;
  const ls = createFloor15LifeSkills({
    now: () => t,
    onEffect: () => { effectCalls++; }
  });

  assert.equal(ls.gather.start('ore_0').ok, true);
  assert.equal(ls.gather.cancel(), true);
  assert.equal(ls.inventory.count('weathered_steel_ore'), 0);
  assert.equal(ls.proficiency.xp('gather'), 0);

  assert.equal(ls.gather.start('ore_0').ok, true);
  t += 2000;
  assert.equal(ls.gather.complete().ok, true);
  assert.equal(ls.inventory.count('weathered_steel_ore'), 1);
  assert.ok(ls.proficiency.xp('gather') > 0);

  // Missing salt_shell_shard rejects craft atomically
  assert.equal(ls.recipes.craft('craft_anti_rust_oil').ok, false);
  assert.equal(ls.inventory.count('weathered_steel_ore'), 1);

  ls.inventory.add('salt_shell_shard', 1);
  assert.equal(ls.recipes.craft('craft_anti_rust_oil').ok, true);
  const useRes = ls.use.use('item-f015-salt-bath-oil', 'use-1');
  assert.equal(useRes.ok, true);
  assert.equal(effectCalls, 1);

  const snap = ls.toJSON();
  const ls2 = createFloor15LifeSkills({ now: () => t, onEffect: () => { effectCalls++; } });
  assert.equal(ls2.load(snap), true);
  assert.equal(effectCalls, 1, 'load must not replay item effects');
  assert.equal(ls2.use.use('item-f015-salt-bath-oil', 'use-1').ok, false);
});
