// 《階硯鎮楔》的檢查：運石道、三座配重吊橋、流沙、撬楔，暖橙花海的白瓷獵犬和槍騎，塔爾貢的四招，五聲塔鐘。無需瀏覽器。
// 血量和傷害照正式數值，不補血。為了單獨看一條規則，會把目標搬到測試用的位置、直接指定招式。
// 自動玩家只證明打得完，不代表難度調好了。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDuel } from './duel.js';
import { ailments, loot, planOf, wilds } from './duel-plan.js';
import {
  HALF, ORANGE, boulder, bridgeAt, caches, carry, confine, court, createQuarry, cuts, decks, drifts, executioner, floorOf, heave, hoard, inSand, ledgeAt, ledges, marks, patrol, pattens, paved, pins, baskets,
  quarries, remnants, rests, roadMid, sand, solids, spanned, spotOf, stones, tilt, treads, trip, wedge, wedges,
} from './quarry-plan.js';
import { bells, createCarillon, doorAt } from './carillon.js';
import { createTurning, heaves } from './valve.js';
import { PACE, createGround, zoneOf } from './walk.js';
import { local } from './realm-plan.js';
import { height } from './relief.js';
import { gate } from './layout.js';
import { achieved, kindred, lay, rough } from './wares.js';
import { covers as within } from '../../shared/ground-warn/ground-warn-core.js';

const { sin, cos, hypot, atan2, abs, PI, max, min, round } = Math;
const rules = JSON.parse(readFileSync(new URL('../../shared/stats/stats-rules.json', import.meta.url)));
const manifest = JSON.parse(readFileSync(new URL('./asset-manifest.json', import.meta.url)));
const DT = 1 / 60,
  F = (n) => n / 60;
const dice = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

// ---- 位置 ----
for (const q of [...patrol, hoard]) assert.equal(zoneOf(q), ORANGE);
for (const o of [...stones, ...baskets, ...pins, ...wedges, wedge, marks, boulder, ...rests, ...caches, ...remnants, ...executioner, court]) assert.equal(zoneOf(o), 'W05');
for (const k of Object.values(quarries)) {
  for (const d of k.drops) assert(loot[d.id], d.id);
  assert(manifest.files[k.model], k.model);
}
for (const o of [hoard, ...caches]) assert(loot[o.gift.id], o.gift.id);
assert(planOf('targon') === quarries.targon && planOf('hound') === quarries.hound);
assert.equal(new Set(wilds.map((q) => q.id)).size, wilds.length);
for (const src of ['quarry-plan.js', 'carillon.js', 'valve.js']) assert(!/mana|chant|\bMP\b|魔法|詠唱/i.test(readFileSync(new URL(src, import.meta.url), 'utf8')), src);
for (const a of patrol) for (const b of patrol) if (a !== b) assert(hypot(a.x - b.x, a.z - b.z) > 14, a.id + b.id);
assert(court.lr - court.radius > decks.at(-1).to);

// ---- 走一遍 ----
const natural = (x, r) => height(4, false, x, r),
  floor = (x, r) => bridgeAt(x, r) ?? floorOf(x, r, () => natural(x, r));
function hiker(x, r) {
  spanned.clear();
  const ground = createGround({ footing: (zone, p) => (zone === 'W05' ? floor(...local(4, p)) : 0), solids: solids() });
  let p = ground.settle({ ...spotOf(x, r), y: 0 });
  return {
    ground,
    get p() {
      return p;
    },
    get at() {
      return local(4, p);
    },
    to(x, r, near = 0.4) {
      const goal = spotOf(x, r);
      for (let n = 0, stuck = 0; n < 9000; n++) {
        const d = hypot(goal.x - p.x, goal.z - p.z);
        if (d <= near) return true;
        const k = min(0.09, d) / d,
          q = ground.move(p, (goal.x - p.x) * k, (goal.z - p.z) * k);
        stuck = hypot(q.x - p.x, q.z - p.z) < 0.004 ? stuck + 1 : 0;
        p = q;
        if (stuck > 5) return false;
      }
      return false;
    },
  };
}
const route = (w, list, name) => list.forEach(([x, r, near]) => assert(w.to(x, r, near), `${name}走不到 ${x}, ${r}，停在 ${w.at.map((v) => v.toFixed(1))}`));
// 從土門沿著運石道走到採石場，不用跳也不用繞。
{
  const w = hiker(0, gate + 3);
  route(w, [...Array.from({ length: 35 }, (_, k) => gate + 20 + k * 20).filter((r) => r < 1198), 1203].map((r) => [roadMid(r), r, 1.2]), '運石道');
}
// 橋沒有放平就過不去。走到坑邊會掉下去，兩側的石階都爬得回來。
for (const [i, c] of cuts.entries()) {
  const w = hiker(c.x, c.from - 2);
  assert(!w.to(c.x, c.to + 2), `${c.id} 沒放平就過得去`);
  const far = c.stairs[1] + Math.sign(c.stairs[1]) * 0.8,
    down = hiker((c.stairs[0] + (c.stairs[0] > 0 ? -4 : 4)), c.from + 6);
  assert(abs(down.p.y - c.floor) < 0.1, `${c.id} 坑底高度不對`);
  assert(inSand(down.p));
  route(down, [[c.stairs[0] + (c.stairs[0] > 0 ? -2 : 2), c.from + 1.5, 0.6], [far, c.from + 1.5, 0.6], [far, c.from - 1.5, 0.6]], `${c.id} 的石階`);
  assert(abs(down.p.y - c.top) < 0.1, `第 ${i + 1} 坑爬不回原來那一層`);
}
// 橋全部放平以後，從石場口走到刑場。
{
  const w = hiker(0, 1203);
  cuts.forEach((c) => spanned.add(c.id));
  const over = (c) => [[c.x, c.from - 3], [c.x, c.to + 2]],
    up = (d) => [[(d.ramp[0] + d.ramp[1]) / 2, d.brink - 16], [(d.ramp[0] + d.ramp[1]) / 2, d.brink + 2]];
  route(w, [...over(cuts[0]), ...up(decks[1]), ...over(cuts[1]), ...up(decks[2]), ...over(cuts[2]), ...up(decks[3]), [0, 1422], [0, 1440], [0, 1470], [-2, 1500], [-1, 1514, 1]], '階硯臺');
  // 站得上岩臺，岩臺比沙地高。
  for (const o of ledges) {
    route(w, [[o.x, o.r]], '岩臺');
    assert(!inSand(w.p) && ledgeAt(...w.at));
  }
  route(w, [[marks.lx, marks.lr, 1.4]], '刻痕');
  spanned.clear();
}
// 頭一個箱子在坑底，掉下去的人走得到。
route(hiker(4, cuts[0].from + 6), [[caches[0].lx + 1.5, caches[0].lr, 0.6]], '坑底的箱子');
for (const o of [...stones, ...pins, ...baskets, ...rests, caches[1]]) assert(paved(o.lx, o.lr) && abs(o.lx) < HALF, o.id);
for (const [a, b] of drifts) assert(inSand(spotOf(roadMid((a + b) / 2), (a + b) / 2)));

// ---- 配重 ----
{
  // 每座橋用走得到的石塊都湊得出來，橋只能照順序過。
  const reach = [[], [], []];
  cuts.forEach((c, i) => (reach[i] = stones.filter((o) => o.lr < c.from)));
  const sums = (list) => list.reduce((all, o) => [...all, ...all.map((s) => [...s, o])], [[]]).map((s) => s.reduce((n, o) => n + o.weight, 0));
  cuts.forEach((c, i) => assert(sums(reach[i]).includes(c.need), `${c.id} 湊不出 ${c.need}`));
  // 二號和三號不能只靠那一層的石塊，要把前面用過的帶過來。
  assert(!sums(stones.filter((o) => o.lr > cuts[0].to && o.lr < cuts[1].from)).includes(cuts[1].need));
  const q = createQuarry(),
    put = (id, bridge) => (q.lift(id), q.load(bridge));
  assert(!q.pin('bridge1') && !bridgeAt(cuts[0].x, 1244));
  put('stone1', 'bridge1');
  assert(q.bridge('bridge1').load === 1 && !q.bridge('bridge1').level);
  put('stone3', 'bridge1');
  assert(q.bridge('bridge1').load === 4 && !q.bridge('bridge1').level, '太重也不平');
  // 取出來的是最後放進去的那塊。手上有東西就不能再拿。
  assert.equal(q.unload('bridge1').stone.id, 'stone3');
  assert(q.unload('bridge1') === null && q.lift('stone2') === null && q.carrying.id === 'stone3');
  q.drop(spotOf(-4, 1230));
  assert(!q.held && q.stones[2].x === spotOf(-4, 1230).x);
  // 後放的先拿出來，跟編號無關。
  put('stone4', 'bridge3');
  put('stone1', 'bridge1') ?? (q.unload('bridge1'), q.load('bridge3'));
  assert.equal(q.unload('bridge3').stone.id, 'stone1');
  q.load('bridge1');
  put('stone2', 'bridge1');
  assert(q.bridge('bridge1').level && bridgeAt(cuts[0].x, 1244) === 26 && !q.open);
  assert(q.pin('bridge1') && q.pin('bridge1') === null);
  // 插上銷子以後，石塊可以拿走，橋不會掉。
  q.unload('bridge1');
  assert(bridgeAt(cuts[0].x, 1244) === 26);
  // 掉進坑裡或沙裡的石塊回到原處。
  const lost = q.drop(spotOf(0, 1245));
  assert(lost.lost && lost.stone.x === stones.find((o) => o.id === lost.stone.id).x);
  q.recall(3);
  assert(q.open && spanned.size === 3);
  createQuarry();
  assert(spanned.size === 0, '新的一局吊橋應該是垂著的');
}
assert(tilt(5, 5) === 0 && tilt(5, 2) < tilt(5, 4) && tilt(5, 4) < 0 && tilt(5, 6) > 0 && tilt(5, 9) > tilt(5, 6));

// ---- 撬楔 ----
{
  let now = 0;
  const w = createTurning({ list: heaves, rng: dice(5), now: () => now });
  const wait = (hit) => {
    for (let n = 0; n < 4000; n++) {
      now += 8;
      if (abs(w.pointer() - w.zone.at) < w.zone.half * 0.6 === hit) return;
    }
    assert.fail('指針走不到');
  };
  const tight = w.zone.half;
  for (let k = 0; k < 3; k++) {
    do wait(false);
    while (abs(w.pointer() - w.zone.at) < w.zone.half);
    assert(!w.press().ok);
  }
  assert(w.zone.half > tight && w.step === 0, '連續失手三次要放寬');
  for (let k = 0; k < heave.times; k++) (wait(true), assert(w.press().ok));
  assert(w.done && !w.press().ok);
}

// ---- 戰鬥 ----
const base = { x: court.x, z: court.z },
  meadow = { x: patrol[0].x, z: patrol[0].z };
function table(camp, { seed = 7, level = 62, from = base } = {}) {
  const duel = createDuel({ level, rules, camp, roll: dice(seed) }),
    at = { ...from },
    log = [];
  let clock = 0;
  duel.hero.calm = 0;
  const run = (sec, input = {}, each) => {
    for (let n = round(sec / DT); n--; ) {
      const wish = duel.step(DT, at, { facing: null, ...input });
      if (wish.push && !input.pinned) ((at.x += wish.push.x), (at.z += wish.push.z));
      if (input.drift) input.drift(wish);
      clock += DT;
      for (const e of wish.events) log.push({ ...e, clock });
      if ([...wish.events, null].some((e) => each?.(e, clock) === 'stop')) return wish;
    }
  };
  const seen = (type) => log.filter((e) => e.type === type);
  return { duel, at, log, run, seen, count: (t) => seen(t).length, foe: duel.foes[0] };
}
{
  // 抱著石塊走得慢，打不了架。翻滾會先放手。
  const o = stones[2],
    t = table([{ ...executioner[0], id: 'far', x: 0, z: 0 }], { from: { x: o.x + 1, z: o.z } });
  t.duel.hero.treads = true;
  t.run(0.1);
  assert(t.duel.haul('stone3') && !t.duel.haul('stone1'));
  assert(abs(t.duel.step(DT, t.at, { facing: null }).pace - carry.pace) < 1e-9);
  for (const c of [['attack'], ['skill', 0, 'slant'], ['guard', true]]) assert.equal(t.duel.do(...c), false, c[0]);
  assert(t.duel.fill('bridge1') && t.duel.quarry.bridge('bridge1').level && t.duel.pin('bridge1'));
  assert(t.duel.fill('bridge1') && t.duel.quarry.held === 'stone3' && t.duel.do('dodge', 0) && !t.duel.quarry.held);
}
{
  // 流沙：走得慢，翻滾只剩一半遠。踏沙靴不受影響，綁上木屐板也不陷。
  const roll = (gear) => {
    const t = table([], { from: spotOf(-2, 1490) });
    Object.assign(t.duel.hero, gear);
    t.run(0.1);
    const { pace } = t.duel.step(DT, t.at, { facing: null }),
      a = { ...t.at };
    assert(t.duel.do('dodge', 0));
    t.run(0.8);
    return { pace, far: hypot(t.at.x - a.x, t.at.z - a.z) };
  };
  const bare = roll({}),
    shod = roll({ treads: true }),
    wood = roll({ pattens: 60 });
  assert(abs(bare.pace - sand.pace) < 1e-9 && shod.pace === 1 && abs(wood.pace - pattens.pace) < 1e-9, JSON.stringify([bare, shod, wood]));
  assert(abs(bare.far / shod.far - sand.dodge) < 0.03 && abs(wood.far - shod.far) < 0.01, JSON.stringify([bare, shod, wood]));
  // 踏沙靴重，打起來的時候衝刺更費體力。沒有敵人時跑步不費力。
  const spend = (on) => {
    const t = table([{ id: 'targon', kind: 'targon', level: 60, ...base }], { from: { x: base.x + 14, z: base.z } });
    Object.assign(t.foe, { state: 'chase', wait: 99 });
    t.duel.hero.treads = on;
    t.run(1.5, { moving: true, sprint: true, facing: 0, pinned: true });
    return t.duel.stamina.max - t.duel.stamina.now;
  };
  const heavier = spend(true) / spend(false);
  assert(abs(heavier - treads.sprint) < 0.02, String([heavier, spend(true), spend(false)]));
}
{
  // 推下去的鬆石砸中睡著的殘兵，沒睡醒的走到跟前才會動，牠們也上不了高台。
  const camp = remnants.map((q) => ({ ...q })),
    t = table(camp, { from: spotOf(boulder.lx, 1281) });
  t.run(2, { pinned: true });
  assert(t.duel.foes.every((q) => q.state === 'idle' && q.nap));
  const hit = t.duel.crush();
  assert(hit >= 1 && t.duel.foes[0].hp < t.duel.foes[0].max * 0.45);
  t.run(4, { pinned: true });
  assert(!t.count('hurt'), '上層的人不該被下層的獵犬咬到');
  assert(!t.duel.foes[0].nap && t.duel.foes[2].nap, '挨過砸的不該又睡著');
  const q = { ...remnants[0], ...spotOf(8, 1290) };
  confine(q);
  assert(local(4, q)[1] <= remnants[0].pen.r1 + 1e-6);
}

function trial(kind, move, spot, each, { from = base, foe = {}, gear = {}, long, late, pinned = true } = {}) {
  const t = table([{ id: kind, kind, level: 60, ...from, ...foe }], { from: { x: from.x + spot.x, z: from.z + spot.z } }),
    q = t.foe;
  Object.assign(t.duel.hero, { treads: true }, gear);
  Object.assign(q, { state: 'chase', facing: atan2(spot.x, spot.z), wait: 99 });
  if (late) q.hp = q.max * 0.45;
  t.run(DT, { pinned: true });
  const plan = q.plan.moves.find((m) => m.id === move);
  Object.assign(q, { ...from, facing: atan2(spot.x, spot.z), state: 'attack', t: 0, rage: 99, rallied: 99 });
  q.move = { plan, done: 0, areas: new Map(), total: plan.total, seized: false };
  t.log.length = 0;
  t.spot = (x = spot.x, z = spot.z) => Object.assign(t.at, { x: from.x + x, z: from.z + z });
  t.run(plan.total + 0.4, { pinned }, () => (each?.(t, q.t), !q.move && !long && 'stop'));
  t.rel = (type, key) => t.seen(type).filter((e) => !key || e.key === key).map((e) => round((e.clock - DT) * 60));
  return t;
}
const near = (got, want, slack = 2) => assert(got.length === want.length && got.every((n, i) => abs(n - want[i]) <= slack), JSON.stringify([got, want]));
const still = (x, z) => (t) => void t.spot(x, z);
{
  // 裂地重劈：斧頭落地，石刺一段一段往外冒。往旁邊讓開就好。
  const r = trial('targon', 'cleave', { x: 0, z: 6 }, still(0, 6), { long: true });
  near(r.rel('smash', 'axe'), [65]);
  assert(r.count('hurt') >= 1 && r.duel.ill.has('sundered'));
  assert(!trial('targon', 'cleave', { x: 0, z: 8 }, (t, s) => t.spot(s > F(56) ? 7 : 0, 8), { long: true }).count('hurt'), '讓開了還挨打');
  assert(trial('targon', 'cleave', { x: 0, z: 14 }, still(0, 14), { long: true }).count('hurt') >= 1, '石刺打不到遠處');
}
{
  // 斷岳拖行斬：人站在外圈會被沙浪掃到，站上岩臺就不會。
  const wave = (spot) => trial('targon', 'drag', spot, still(spot.x, spot.z), { long: true });
  const r = wave({ x: 0, z: -16 });
  near(r.rel('smash', 'reave'), [82]);
  const o = ledges[0],
    at = spotOf(o.x, o.r),
    safe = wave({ x: at.x - base.x, z: at.z - base.z });
  assert(ledgeAt(...local(4, at)) && safe.count('spared') === 1 && !safe.count('hurt'), '岩臺沒擋住沙浪');
}
{
  // 鎮魂柄刺：腳底一震格擋不住，震暈一秒半。戴著抗震護腕扎穩了才撐得過去。離開六公尺就沒事。
  const hold = (gear) => trial('targon', 'butt', { x: 0, z: 3 }, (t, s) => (t.spot(0, 3), s > F(20) && !t.duel.hero.guard && !t.duel.hero.act && t.duel.do('guard', true)), { long: true, gear: { armed: true, facing: PI, ...gear } });
  const bare = hold({}),
    worn = hold({ bracers: true });
  near(bare.rel('smash', 'ring'), [43]);
  assert(bare.count('quaked') === 1 && !worn.count('quaked') && worn.seen('guard').some((e) => e.braced));
  assert(!trial('targon', 'butt', { x: 0, z: 8 }, still(0, 8)).count('hurt'));
}
{
  // 荒冢勾魂・崩山絕刑：先拉後劈。沒有踏沙靴，拉扯多一倍。
  const pulled = (on) => {
    let from = 0,
      to = 0;
    trial('targon', 'tomb', { x: 0, z: 14 }, (t, s) => {
      if (!t.foe.move) return;
      const d = hypot(t.at.x - base.x, t.at.z - base.z);
      if (s < F(72)) from = d;
      if (s < F(97)) to = d;
    }, { pinned: false, late: true, gear: { treads: on } });
    return from - to;
  };
  const light = pulled(false),
    heavy = pulled(true);
  assert(light > 5 && heavy < light * 0.62 && heavy > 1, JSON.stringify([light, heavy]));
  const r = trial('targon', 'tomb', { x: 0, z: 5 }, still(0, 5), { late: true, long: true });
  near(r.rel('smash', 'grave'), [149]);
  // 離地以前就往外跑，斧頭落下來已經不在圈裡。沙浪還是要躲。
  const run = trial('targon', 'tomb', { x: 0, z: 6 }, (t, s) => t.spot(0, s > F(110) ? 15 : 6), { late: true });
  assert(!run.seen('hurt').some((e) => e.amount > run.duel.hero.max * 0.25));
}
{
  const at = { from: meadow };
  near(trial('lancer', 'court', { x: 0, z: 3 }, still(0, 3), at).rel('smash'), [34, 64, 96]);
  const star = trial('lancer', 'star', { x: 0, z: 6 }, still(0, 6), at);
  near(star.rel('smash'), [58, 80]);
  assert(star.duel.ill.has('sundered'));
  assert(!trial('lancer', 'star', { x: 0, z: 6 }, (t, s) => t.spot(s > F(46) ? 5 : 0, 6), at).count('hurt'), '往旁邊閃還挨打');
}
{
  // 補過釉的獵犬咬住槍桿，絆倒槍騎一次。
  const t = table([{ id: 'lancer', kind: 'lancer', level: 60, ...meadow }, { id: 'hound1', kind: 'hound', level: 58, x: meadow.x + 8, z: meadow.z }], { from: { x: meadow.x + 9.5, z: meadow.z } }),
    [lord, dog] = t.duel.foes;
  Object.assign(lord, { home: { ...meadow }, state: 'idle' });
  Object.assign(lord, { x: meadow.x - 30 });
  t.duel.hero.glaze = 1;
  t.run(DT, { pinned: true });
  t.duel.hero.glaze = 0;
  assert(!t.duel.mend('hound1'), '沒有補瓷釉就修不了');
  t.duel.hero.glaze = 1;
  assert(t.duel.ailing?.id === 'hound1' && t.duel.mend('hound1'));
  t.run(4, { pinned: true });
  assert(t.seen('mended')[0]?.kind === 'hound' && dog.mended);
  Object.assign(lord, { x: meadow.x, z: meadow.z, state: 'chase', wait: 99 });
  const at = { x: meadow.x, z: meadow.z + 6 };
  Object.assign(t.at, at);
  const star = lord.plan.moves.find((m) => m.id === 'star');
  t.run(1, { pinned: true });
  Object.assign(lord, { ...meadow, state: 'attack', t: 0, facing: 0 });
  lord.move = { plan: star, done: 0, areas: new Map(), total: star.total, seized: false };
  t.run(2, { pinned: true });
  assert(t.count('trip') === 1 && dog.helped && trip.hold === 2.5, '獵犬沒有來幫忙');
}
{
  // 貼著身的時候只有鋼爪夠得著，獵犬照樣要一直出手，不能咬一次就只繞圈。
  const t = table([{ ...patrol[0] }], { from: { x: patrol[0].x, z: patrol[0].z + 3 } });
  t.run(25, {}, () => void (t.duel.hero.hp = t.duel.hero.max));
  assert(t.count('wind') >= 6, `獵犬二十五秒只出手 ${t.count('wind')} 次`);
}

// ---- 五聲塔鐘 ----
{
  assert.deepEqual(bells.map((b) => b.id), kindred);
  const gaps = bells.slice(1).map((b, i) => b.at - bells[i].at);
  assert(gaps[3] > gaps[0] * 1.5, '第五聲要等久一點');
  const log = [],
    c = createCarillon({ strike: (i) => log.push(i), bell: () => {}, unbar: (k) => log.push('door' + (k >= 1)), creak: () => log.push('creak'), done: () => log.push('done') });
  c.hold();
  assert(c.pending && !c.update(1) && !log.length);
  c.play(2);
  for (let n = 0; n < 60 * 25; n++) c.update(DT);
  assert.deepEqual(log.filter((v) => typeof v === 'number'), [0, 1, 2, 3, 4]);
  assert(log.indexOf('creak') > log.indexOf(4) && log.at(-1) === 'done' && !c.pending && log.includes('doortrue'));
  assert(doorAt(0) === 0 && doorAt(99) === 1);
}

// ---- 進度 ----
{
  const now = rough();
  assert(!achieved('pin-bridge-1', { burls: [] }, undefined, undefined, undefined, undefined, now));
  assert(achieved('pin-bridge-2', { burls: [] }, undefined, undefined, undefined, undefined, { ...now, bridges: 2 }));
  // 撬過楔子的一定過了三座橋，存檔裡的進度也不會倒退。
  assert.equal(lay({ cleared: true }, now).bridges, 3);
  assert.equal(lay({ bridges: 2 }, { ...now, bridges: 1 }).bridges, 2);
}

// 自動玩家：看預警躲、偶爾彈反、趁破綻出劍技。藥量照扣。
function play(kind, seed) {
  const boss = kind === 'targon',
    foe = boss ? { ...executioner[0] } : { id: kind, kind, level: 60, ...meadow },
    from = boss ? { x: base.x, z: base.z + 10 } : { x: meadow.x, z: meadow.z + 9 },
    camp = boss ? [foe] : [foe, { ...patrol[1], x: meadow.x + 9, z: meadow.z - 5 }],
    duel = createDuel({ level: 62, rules, camp, roll: dice(seed * 733) }),
    luck = dice(seed * 91),
    at = { ...from },
    q = duel.foes[0];
  Object.assign(duel.hero, { treads: true, bracers: true, cloak: true });
  Object.assign(duel.hero.kit, { high: 2 });
  if (boss) duel.pry();
  let time = 0,
    low = 1,
    parried = 0,
    lost = {},
    plan = null,
    mood = 0,
    omens = [];
  while (time < 600 && q.state !== 'dead' && !duel.hero.dead) {
    const { hero } = duel,
      d = hypot(q.x - at.x, q.z - at.z),
      way = atan2(q.x - at.x, q.z - at.z),
      m = q.move;
    if (!hero.lock) hero.lock = q.id;
    if (m && plan !== m) ((plan = m), (mood = luck()));
    if (!m) omens = omens.filter((o) => o.id !== q.id);
    omens = omens.filter((o) => o.until > time);
    const wave = duel.traps.find((t) => t.kind === 'wave' && !t.done),
      risk = omens.filter((o) => within(o.area, at.x, at.z)).sort((a, b) => a.until - b.until)[0],
      left = risk ? risk.until - time : 9,
      reach = 1 + q.plan.body;
    let go = q.up || q.state === 'rise' ? null : d > reach + 0.6 ? way : null;
    if (risk && mood < 0.88) {
      const ways = Array.from({ length: 12 }, (_, k) => way + (k * PI) / 6);
      go = ways.map((a) => [a, [0.8, 1.6, 2.4, 3.4, 5, 7].find((s) => !within(risk.area, at.x + sin(a) * s, at.z + cos(a) * s)) ?? 9]).sort((a, b) => a[1] - b[1])[0][0];
      const swing = m?.plan.beats.find((b) => b.key === risk.key && b.do === 'blow' && !(b.just < 0));
      if (mood < 0.22 && swing) {
        if (left < 0.09) duel.do('guard', true);
      } else if (left < 0.2 && !hero.act) duel.do('dodge', go);
    }
    if (wave && !hero.act && abs(wave.near + ((wave.far - wave.near) * (wave.t + 0.05)) / wave.life - hypot(at.x - wave.x, at.z - wave.z)) < 2) duel.do('dodge', way + PI);
    if (hero.guard && !risk) duel.do('guard', false);
    const ripe = q.state === 'stagger' || (m && m.plan.open && q.t > m.plan.open[0] && q.t < m.plan.open[1] - 0.4);
    if (!risk && d < reach + 1 && !q.up && q.state !== 'rise' && !hero.act && !hero.guard) ripe ? duel.do('skill', way, 'horizontal_square') : !m && duel.do('attack', way);
    if (hero.hp < hero.max * 0.35) duel.do('crystal');
    if (hero.hp < hero.max * 0.6 && left > 0.9) duel.do('potion');
    const wish = duel.step(DT, at, { facing: go, moving: go !== null });
    if (wish.push) ((at.x += wish.push.x), (at.z += wish.push.z));
    if (!wish.hold && go !== null) ((at.x += sin(go) * PACE.run * wish.pace * DT), (at.z += cos(go) * PACE.run * wish.pace * DT));
    for (const e of wish.events) {
      parried += e.type === 'parry';
      if (e.type === 'hurt') lost[m?.plan.id ?? '-'] = round((lost[m?.plan.id ?? '-'] ?? 0) + (100 * e.amount) / hero.max);
      if (e.type === 'omen') omens.push({ id: e.id, key: e.key, area: e.area, until: time + e.time + 0.02 });
    }
    low = min(low, hero.hp / hero.max);
    time += DT;
  }
  return { kind, seed, time: round(time), left: +(q.hp / q.max).toFixed(2), low: +low.toFixed(2), parried, dead: duel.hero.dead, lost: JSON.stringify(lost) };
}
const results = ['targon', 'lancer'].flatMap((k) => Array.from({ length: 10 }, (_, i) => play(k, i + 1)));
if (process.argv.includes('--show')) console.table(results);
const won = (k) => results.filter((r) => r.kind === k && !r.dead && r.left === 0);
assert(won('targon').length >= 6 && results.filter((r) => r.kind === 'targon').every((r) => r.low < 0.75), '自動玩家的勝負不合理：' + JSON.stringify(results.slice(0, 10)));
assert(won('targon').every((r) => r.time > 70 && r.time < 420), JSON.stringify(won('targon')));
assert(won('lancer').length >= 7 && won('lancer').every((r) => r.time < 170), JSON.stringify(results.slice(10)));
for (const k of ['sundered', 'sunken', 'lamed', 'quaked']) assert(ailments[k].name && ailments[k].glyph);
spanned.clear();
console.log(`階硯鎮楔：吊橋 ${cuts.length} 座（要 ${cuts.map((c) => c.need).join('、')} 份重）、石塊 ${stones.length} 塊，塔爾貢 ${quarries.targon.moves.length} 招、槍騎 ${quarries.lancer.moves.length} 招，自動玩家 ${won('targon').length}/10、${won('lancer').length}/10 場打贏 PASS`);
