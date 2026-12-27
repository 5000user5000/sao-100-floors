// 《空車撞閘》的檢查：礦軌、九十秒衝鋒、晶裂震暈、護腕和耳栓，淺粉花海的藥罐蟲和督軍，庚鈞的四招。無需瀏覽器。
// 血量和傷害照正式數值，不補血。為了單獨看一條規則，會把目標搬到測試用的位置、直接指定招式。
// 自動玩家只證明打得完，不代表難度調好了。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDuel } from './duel.js';
import { ailments, honey, loot, mend, planOf, wilds } from './duel-plan.js';
import { BRINK, CREST, DOCK, HOIST, LENGTH, bents, boarding, bracers, caches, calls, claws, clearway, clockAt, court, crags, createRun, door, doorway, drip, events, forges, foundry, hoard, inRing, landing, LEAP, outward, paceAt, railAt, railSolids, rests, ride, ring, seconds, spotOf, swarm } from './rail-plan.js';
import { starts, worldPoint } from './realm-plan.js';
import { height } from './relief.js';
import { zoneOf } from './walk.js';
import { step, tower } from './layout.js';
import { covers as within } from '../../shared/ground-warn/ground-warn-core.js';

const { sin, cos, hypot, atan2, abs, PI, min, max } = Math;
const rules = JSON.parse(readFileSync(new URL('../../shared/stats/stats-rules.json', import.meta.url)));
const manifest = JSON.parse(readFileSync(new URL('./asset-manifest.json', import.meta.url)));
const DT = 1 / 60,
  F = (n) => n / 60;
const dice = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
function table(camp, seed = 7, more = {}) {
  const duel = createDuel({ level: 61, rules, camp, roll: dice(seed), ...more }),
    at = { x: 0, z: 0 },
    log = [];
  let clock = 0;
  duel.hero.calm = 0;
  duel.rail.still = true;
  const run = (sec, input = {}, each) => {
    for (let n = Math.round(sec / DT); n--; ) {
      const wish = duel.step(DT, at, { facing: null, ...input });
      if (wish.push && !input.pinned) ((at.x += wish.push.x), (at.z += wish.push.z));
      clock += DT;
      for (const e of wish.events) log.push({ ...e, clock });
      if ([...wish.events, null].some((e) => each?.(e, clock) === 'stop')) return;
    }
  };
  const seen = (type) => log.filter((e) => e.type === type);
  return { duel, at, log, run, seen, count: (t) => seen(t).length, foe: duel.foes[0], of: (k) => duel.foes.find((q) => q.kind === k) };
}
const one = (kind, z = 2, extra = {}) => ({ id: kind, kind, level: 60, x: 0, z, ...extra });

// ---- 位置 ----
for (const o of [court, door, claws, boarding, ...rests, ...caches]) assert.equal(zoneOf(o), 'W01');
for (const q of [...swarm, hoard]) assert.equal(zoneOf(q), 'F09');
for (const c of [...caches, hoard]) assert(loot[c.gift.id], c.id);
for (const k of Object.values(forges)) {
  for (const d of k.drops) assert(loot[d.id], d.id);
  assert(manifest.files[k.model], k.model);
}
assert(planOf('gengjun') === forges.gengjun && loot[honey]);
assert.equal(new Set(wilds.map((q) => q.id)).size, wilds.length);
for (const src of ['rail-plan.js', 'warden.js']) assert(!/mana|chant|\bMP\b|魔法|詠唱/i.test(readFileSync(new URL(src, import.meta.url), 'utf8')), src);
for (const a of swarm) for (const b of swarm) if (a !== b) assert(hypot(a.x - b.x, a.z - b.z) > 14, a.id + b.id);
// 軌道：頭在城門外，尾巴撞在閘門上。離地夠高，不穿山。彎得過去，坡頂以後一路往下。
{
  const end = railAt(LENGTH),
    head = railAt(DOCK);
  assert(hypot(end.x - doorway.x, end.r - doorway.r) < 0.1 && abs(end.yaw - PI / 2) < 0.02);
  assert(head.y - height(0, false, head.x, head.r) < 3.2, '碼頭離地太高，上不了車');
  let last = Infinity;
  for (let s = 0; s < LENGTH; s += 2) {
    const o = railAt(s),
      clear = o.y - height(0, false, o.x, o.r);
    assert(clear > (s > HOIST + 6 && s < BRINK - 6 ? 1.2 : -0.1), `第 ${s} 公尺只離地 ${clear.toFixed(1)}`);
    if (s > DOCK && s < LENGTH - 60) assert(abs(o.bend) < 1 / 17, `第 ${s} 公尺彎太急 ${(1 / o.bend).toFixed(0)}`);
    if (s > CREST + 14 && s < BRINK) assert((assert(o.y <= last + 0.02, `第 ${s} 公尺往上爬`), (last = o.y)));
    assert.equal(zoneOf(o), 'W01');
  }
  // 台地上的軌面幾乎和地面一樣高，走得過去。
  for (let x = 12; x < 56; x += 4) assert(abs(railAt(LENGTH - doorway.x + x).y - height(0, false, x, court.radius ? doorway.r : 0)) < 0.35, 'x ' + x);
}
// 決戰的台地是平的，和城裡望過去的主景錯開。
for (let k = 0; k < 24; k++) {
  const a = (k * PI) / 12,
    y = height(0, false, 34 + 20 * sin(a), 1527 + 20 * cos(a));
  assert(abs(y - 57) < 2.4, `台地 ${k} 高 ${y.toFixed(1)}`);
}
assert(tower - starts[0][1] - doorway.r > 24, "壓到主景");
assert(bents.length > 60 && bents.every((b) => b.drop > 1.5));
// 岩塊只堆在山壁腳下，不壓到台地上的花。
assert(crags.every((c) => c.x > court.radius + 34));
assert(clearway(...[34, 1527]) && !clearway(0.3, 1553) && !clearway(34, 1600));
{
  // 碼頭、營火和入場的路都站得住人。
  const walls = railSolids(),
    blocked = (p) => walls.some((o) => (o.r ? hypot(p.x - o.x, p.z - o.z) < o.r + 0.35 : abs((p.x - o.x) * o.c - (p.z - o.z) * o.s) < o.hw + 0.35 && abs((p.x - o.x) * o.s + (p.z - o.z) * o.c) < o.hd + 0.35));
  for (const p of [boarding, claws, spotOf(12, 1527), spotOf(58, 1527), landing, { x: court.x, z: court.z }]) assert(!blocked(p), JSON.stringify(p));
}

// ---- 九十秒 ----
assert(seconds > 82 && seconds < 96, '全程 ' + seconds);
assert(clockAt(CREST) < 28 && paceAt(LENGTH) > 20);
assert(events.filter((e) => e.kind === 'switch').length >= 6 && events.filter((e) => e.kind === 'spike').length >= 9);
events.reduce((a, b) => (assert(b.t - a.t >= 1, a.id), b));
assert(events.at(-1).s < LEAP - 20 && events.at(-1).s < BRINK + 10 && calls.every((c, i) => !i || c.s > calls[i - 1].s));
function rideOut(skill, seed = 3, from) {
  const run = createRun({ from }),
    luck = dice(seed),
    log = [],
    mind = new Map();
  let t = 0,
    guard = false;
  while (!run.done && t < 200) {
    let hook = 0,
      want = false;
    for (const e of run.left) {
      if (e.state !== 'live') continue;
      if (!mind.has(e.id)) mind.set(e.id, luck() < skill);
      if (!mind.get(e.id)) continue;
      if (e.kind === 'switch' && run.eta(e) < 0.6) hook = e.side;
      if (e.kind === 'spike' && run.eta(e) < 0.15) want = true;
    }
    guard = want;
    log.push(...run.step(DT, { hook, guard }));
    t += DT;
  }
  return { run, log, t, count: (k) => log.filter((e) => e.type === k).length };
}
{
  const ace = rideOut(1),
    idle = rideOut(0),
    fair = rideOut(0.7),
    spikes = events.filter((e) => e.kind === 'spike').length;
  assert(ace.count('leap') === 1 && ace.count('smash') === 1 && ace.run.force > 0.9 && ace.count('fault') === 0 && ace.count('swat') === spikes);
  assert(idle.count('bounce') === 1 && idle.count('stuck') === spikes, '什麼都不做也撞得開');
  assert(fair.count('smash') === 1, '七成準確度撞不開 ' + fair.run.force);
  assert(abs(ace.t - seconds) < 9 && ace.count('call') === calls.length);
  // 一路被釘子打中，也不會要命。
  assert(spikes * ride.scratch < 0.6);
  // 撥錯邊算失手。太早撥沒有反應，還有機會。
  const w = createRun({ from: events[0].s - 40 });
  let out = [];
  while (!out.some((e) => e.type === 'ready')) out = w.step(DT, {});
  assert(!w.step(DT, { hook: 1 }).length, '還沒到就撥得動');
  while (w.eta(w.left[0]) > 0.7) w.step(DT, {});
  assert.equal(w.step(DT, { hook: -1 })[0].type, 'fault');
  assert(createRun({ again: true }).s > HOIST);
}

// ---- 晶裂震暈 ----
{
  const spot = spotOf(4, 1200),
    calm = [one('puppet', -400)],
    hear = (wear, sec) => {
      const t = table(calm);
      t.duel.rail.still = false;
      Object.assign(t.at, spot);
      Object.assign(t.duel.hero, wear);
      t.run(sec, { pinned: true });
      return t;
    },
    bare = hear({}, 46),
    worn = hear({ bracers: true }, 46),
    waxed = hear({ plugs: 20 }, 46);
  assert(inRing(spot) && !inRing(spotOf(0, 920)) && !inRing(worldPoint(3, 0, 1200)));
  const r = bare.seen('resonate').map((e) => e.clock);
  assert(r.length === 3 && abs(r[1] - r[0] - ring.every) < 0.05 && abs(r[0] - bare.seen('toll')[0].clock - ring.warn) < 0.05);
  assert(bare.duel.hero.hp < bare.duel.hero.max && bare.duel.hero.hp > bare.duel.hero.max * 0.8);
  assert(worn.duel.hero.hp === worn.duel.hero.max && worn.seen('resonate').every((e) => e.deaf));
  assert.deepEqual(waxed.seen('resonate').map((e) => e.deaf), [true, false, false]);
  const s = hear({}, ring.every + 0.1);
  assert(s.duel.hero.act?.kind === 'stun' && !s.duel.do('attack', 0) && !s.duel.do('dodge', 0));
  const k = table(calm);
  k.duel.rail.still = false;
  Object.assign(k.at, spot);
  k.duel.hero.kit.plugs = 1;
  k.run(0.05, { pinned: true });
  assert(k.duel.do('salve') && k.duel.hero.plugs === 120 && k.duel.hero.kit.plugs === 0);
  // 在車上不會被震暈。庚鈞倒下以後礦晶不再響。
  const c = table(calm);
  c.duel.rail.still = false;
  c.duel.rail.riding = true;
  Object.assign(c.at, spot);
  c.run(40, { pinned: true });
  assert.equal(c.count('resonate'), 0);
}

// ---- 藥罐蟲和督軍 ----
{
  // 死了留下一灘藥液。斗篷擋掉四分之三，也不會被拖慢。
  const pool = (cloak) => {
    const t = table([one('vialbug', 1.6)]);
    t.duel.hero.armed = true;
    t.foe.hp = 1;
    t.run(1.5, { pinned: true }, () => (t.duel.do('attack', 0), t.count('kill') && 'stop'));
    assert(t.count('spill') === 1 && t.seen('kill')[0].items[0].id === 'mat_f043_amber_damper');
    Object.assign(t.at, { x: t.foe.x, z: t.foe.z });
    t.duel.hero.cloak = cloak;
    t.duel.hero.hp = t.duel.hero.max;
    t.run(6, { pinned: true });
    return { lost: 1 - t.duel.hero.hp / t.duel.hero.max, slow: t.duel.ill.has('amber') };
  };
  const a = pool(false),
    b = pool(true);
  assert(a.lost > 0.15 && a.slow && !b.slow && b.lost < a.lost * 0.3, JSON.stringify([a, b]));
}
const duo = (more = {}, seed = 7) => {
  const t = table([one('hornet', 30), one('vialbug', 22)], seed);
  Object.assign(t.of('hornet'), { state: 'chase', wait: 99, hp: t.of('hornet').max * 0.45, ...more });
  t.at.z = 27.5;
  return t;
};
{
  // 半血的督軍有藥罐蟲來打針。打針時挨一刀就停了。
  const t = duo({ rage: 99 });
  t.run(6, { pinned: true });
  const lord = t.of('hornet');
  assert(t.count('dripped') === 1 && abs(lord.hp / lord.max - 0.45 - drip.share) < 0.01, String(lord.hp / lord.max));
  const u = duo({ rage: 99 });
  u.duel.hero.armed = true;
  u.run(6, { pinned: true }, () => {
    const q = u.of('vialbug');
    if (q.state === 'drip') Object.assign(u.at, { x: q.x, z: q.z - 1.6 }), u.duel.do('attack', 0);
  });
  assert(u.count('spilt') >= 1 && u.count('dripped') === 0);
  // 餵過蜂蜜：糊死一瓶，狂暴延後，飛不起來，只剩單瓶的力道。
  const w = duo();
  Object.assign(w.of('vialbug'), { mended: true, state: 'idle', voice: 0 });
  w.run(6, { pinned: true });
  assert(w.count('clog') === 1 && w.of('hornet').vials === 1 && w.of('hornet').dim > 8 && w.of('hornet').rage > 8);
  Object.assign(w.of('hornet'), { wait: 0, rage: 0 });
  w.run(3, { pinned: true });
  assert(w.seen('infuse')[0]?.vials === 1 && w.of('hornet').fury === 0.5);
  w.of('hornet').wait = 99;
  w.run(21, { pinned: true });
  assert(w.of('hornet').fury === 0 && w.count('sober') === 1);
  // 再用塗油的重擊從背後撬兩下，兩瓶都廢了，狂暴不會發生。
  const x = duo({ facing: 0 });
  x.of('hornet').vials = 1;
  x.of('hornet').rage = 60;
  Object.assign(x.duel.hero, { armed: true, oil: 60 });
  x.run(12, { pinned: true }, () => {
    const q = x.of('hornet');
    Object.assign(q, { facing: 0, state: 'stagger', t: 0, hold: 9, poise: 9 });
    Object.assign(x.at, { x: q.x, z: q.z - 1.7 });
    if (x.count('uncork')) return 'stop';
    x.duel.do('skill', 0, 'slant');
  });
  assert(x.count('uncork') === 1 && x.of('hornet').vials === 0);
  Object.assign(x.of('hornet'), { state: 'chase', rage: 0, wait: 0 });
  x.run(12, { pinned: true });
  assert.equal(x.count('infuse'), 0);
  // 兩瓶都在就是全力：出手更快，每一劍都灼傷。
  const y = duo({ wait: 0 });
  y.of('vialbug').spent = true;
  y.run(3, { pinned: true });
  assert(y.of('hornet').fury === 1);
}
{
  // 帶著蜂蜜、沒拔劍，藥罐蟲不會動手，餵得下去。
  const t = table([one('vialbug', 1.8)]);
  t.duel.hero.honey = 1;
  t.run(1, { pinned: true });
  assert(t.count('alert') === 0);
  Object.assign(t.foe, { x: 0, z: 1.8 });
  assert(t.duel.mend('vialbug'));
  t.run(mend.dur + 0.1);
  assert(t.foe.mended);
}

// ---- 庚鈞 ----
function trial(kind, id, spot, act, wear = {}) {
  const t = table([one(kind, 0)]),
    q = t.foe,
    last = q.plan.moves.find((m) => m.id === id).last;
  Object.assign(t.at, spot);
  t.duel.rail.open = true;
  Object.assign(q, { state: 'chase', wait: 0, facing: atan2(spot.x, spot.z), hp: q.max * (last || wear.late ? 0.4 : 0.9), rage: last ? 0 : 99 });
  q.plan = { ...q.plan, moves: q.plan.moves.filter((m) => m.id === id || (id === 'claw' && m.id === 'wings')).map((m) => ({ ...m, from: m.id === id ? -9 : 98, to: 99, odds: 1 })) };
  Object.assign(t.duel.hero, { armed: true, facing: atan2(-spot.x, -spot.z), ...wear });
  let start = null;
  t.run(12, {}, (e, now) => {
    if (e?.type === 'begin' && start === null) start = now;
    else if (e?.type === 'begin' && e.move === id) return 'stop';
    if (e === null && start !== null) return act?.(t, now - start, q);
  });
  const rel = (type, key) => t.seen(type).filter((e) => !key || e.key === key).map((e) => Math.round((e.clock - start) * 60));
  return { ...t, q, rel };
}
const near = (a, b) => assert(a.length === b.length && a.every((v, i) => abs(v - b[i]) <= 1), `${a} 應為 ${b}`);
const stay = (spot) => (t) => void Object.assign(t.at, spot);
const parryAt = (frame) => (t, s) => void (s >= F(frame - 4) && !t.did && ((t.did = 1), t.duel.do('guard', true)));
{
  // 時間和 field-bosses.md 的格數一致。
  const front = { x: 0, z: 5 },
    a = trial('gengjun', 'claw', front, stay(front));
  near(a.rel('ringing'), [36]);
  near(a.rel('smash'), [53]);
  near(a.rel('ore'), [57, 61, 65]);
  assert(a.count('hurt') >= 1 && a.seen('hurt')[0].fling && a.duel.hero.hp > 0);
  // 三圈礦刺各打各的：站在第二圈的人只挨第二波。
  const mid = trial('gengjun', 'claw', { x: 0, z: 10 }, (t, s) => (s < F(40) ? stay({ x: 0, z: 10 })(t) : undefined));
  near(mid.rel('hurt'), [61]);
  // 閃到旁邊就沒事。
  assert.equal(trial('gengjun', 'claw', front, (t, s) => void (s > F(40) && Object.assign(t.at, { x: 7, z: 0 }))).count('hurt'), 0);
  // 半血以後，拔爪時還貼在正前方，直接接合翼。
  const greedy = (late) => trial('gengjun', 'claw', { x: 0, z: 2.4 }, (t) => void (Object.assign(t.at, { x: t.foe.x, z: t.foe.z + 2.4 }), (t.duel.hero.ghost = 9)), { late });
  assert(greedy(true).seen('begin').some((e) => e.move === 'wings') && !greedy(false).seen('begin').some((e) => e.move === 'wings'));
  assert(trial('gengjun', 'claw', front, (t, s) => (stay(front)(t), parryAt(53)(t, s))).seen('stagger')[0]?.why === 'parried');
}
{
  const spot = { x: 0, z: 9 },
    r = trial('gengjun', 'rain', spot, stay(spot));
  near(r.rel('volley'), [45]);
  near(r.rel('gale'), [94]);
  assert(r.seen('volley')[0].stakes.length === 15);
  // 鋼釘落地就往旁邊跑，起風前閃一下，出得了雷區。鋼釘擋路，也砍得斷。
  const out = trial('gengjun', 'rain', spot, (t, s) => {
    if (s > F(54) && !t.duel.hero.act) t.at.x += (5.2 * t.duel.ill.pace) / 60;
    if (s > F(76) && !t.did) t.did = t.duel.do('dodge', PI / 2);
  });
  assert(!out.rel('hurt').some((n) => n > 90), '跑不出雷區');
  const t = table([one('puppet', -400)]);
  t.duel.traps.push({ kind: 'stake', id: 's', from: 'x', x: 0, z: 1, r: 0.3, t: 0, wear: 2, wait: 0 });
  t.at.z = 0.8;
  t.duel.hero.armed = true;
  t.run(0.1);
  assert(t.at.z < 0.5, '鋼釘擋不住人');
  t.run(3, { pinned: true }, () => (t.duel.do('attack', 0), t.count('clear') && 'stop'));
  assert(t.count('clip') === 2 && !t.duel.traps.length);
}
{
  const spot = { x: 0, z: 2.5 },
    w = trial('gengjun', 'wings', spot, stay(spot));
  near(w.rel('shutter'), [14]);
  near(w.rel('smash', 'quake'), [49]);
  near(w.rel('smash', 'tips'), [55]);
  // 合翼時從正面砍只剩兩成，打不斷。
  const cut = (z, from) => trial('gengjun', 'wings', { x: 0, z: 2.5 }, (t, s) => {
    Object.assign(t.at, { x: 0, z: s < F(15) ? 2.5 : z });
    t.duel.hero.ghost = 9;
    if (s > from && !t.did) t.did = t.duel.do('attack', z > 0 ? PI : 0);
  }).seen('hit')[0];
  const wall = cut(2.5, F(16)),
    back = cut(-2.5, F(16)),
    heart = cut(2.5, F(60));
  assert(wall.shut && !back.shut && wall.amount < back.amount * 0.25 && heart.amount > wall.amount * 5, JSON.stringify([wall, back, heart]));
}
{
  // 大招：二十四格落地，之後一圈波往外掃，再留六秒重力場。
  const spot = { x: 0, z: 14 },
    v = trial('gengjun', 'verdict', spot, stay(spot));
  near(v.rel('soar'), [41]);
  near(v.rel('meteor'), [85]);
  near(v.rel('flash'), [100]);
  near(v.rel('hush5'), [110]);
  near(v.rel('smash'), [115]);
  near(v.rel('gravity'), [144]);
  assert.equal(v.count('hurt'), 1, '站在圈外只該被震波掃到');
  const roll = trial('gengjun', 'verdict', spot, (t, s) => void (Object.assign(t.at, spot), s > F(127) && !t.did && (t.did = t.duel.do('dodge', 0))));
  assert.equal(roll.count('hurt'), 0, '震波閃不掉');
  const heavy = (bracer) => {
    const t = table([one('puppet', -400)]);
    t.duel.hero.bracers = bracer;
    t.duel.traps.push({ kind: 'gravity', id: 'g', from: 'x', x: 0, z: 0, t: 0, life: 6, r: 25 });
    t.run(0.2);
    const pace = t.duel.step(DT, t.at, {}).pace,
      z = t.at.z;
    t.duel.do('dodge', 0);
    t.run(0.5);
    return { pace, far: t.at.z - z };
  };
  const [h, e] = [heavy(false), heavy(true)];
  assert(h.pace < e.pace && e.pace < 1 && h.far < e.far && h.far > 1, JSON.stringify([h, e]));
  assert(trial('gengjun', 'verdict', { x: 0, z: 3 }, (t, s) => void (s < F(34) && t.duel.do('attack', PI))).count('hit') === 0, '霸體期間砍得動');
}
// 閘門沒開，庚鈞在裡面睡著，碰不到。撞開才衝出來，倒下就不再出現。
{
  const t = table([one('gengjun', 2)]);
  t.duel.hero.armed = true;
  t.duel.do('attack', 0);
  t.run(1);
  assert(t.foe.state === 'bound' && t.count('hit') === 0 && !t.duel.do('lock'));
  t.duel.rail.still = false;
  t.duel.rail.riding = true;
  t.duel.breach();
  t.run(1);
  assert(t.foe.state === 'bound', '人還在車上就醒了');
  t.duel.rail.riding = false;
  t.run(forges.gengjun.entry + 0.2);
  assert(t.count('breach') === 1 && t.count('rise') === 1 && t.foe.state === 'chase');
  Object.assign(t.foe, { hp: 1, x: t.at.x, z: t.at.z + 2.6, state: 'stagger', t: -9, hold: 0 });
  t.run(1.5, {}, () => (t.duel.do('attack', 0), t.count('kill') && 'stop'));
  assert(t.seen('kill')[0]?.items.length === 2 && t.duel.rail.still);
}

// 自動玩家：看預警躲、偶爾彈反、趁破綻出劍技。
function play(kind, seed) {
  const duel = createDuel({ level: 61, rules, camp: [one(kind, 0, { level: kind === 'gengjun' ? 62 : 60 })], roll: dice(seed * 733) }),
    luck = dice(seed * 91),
    at = { x: 0, z: kind === 'gengjun' ? 14 : 9 },
    q = duel.foes[0];
  duel.rail.open = duel.rail.still = true;
  duel.hero.cloak = duel.hero.bracers = true;
  duel.hero.kit.high = 2;
  let time = 0,
    low = 1,
    parried = 0,
    plan = null,
    mood = 0,
    omens = [];
  while (time < 600 && q.state !== 'dead' && !duel.hero.dead) {
    const { hero } = duel,
      d = hypot(q.x - at.x, q.z - at.z),
      way = atan2(q.x - at.x, q.z - at.z),
      m = q.move;
    // 正式入口也是鎖定著打。
    if (!hero.lock && !m) hero.lock = q.id;
    if (m && plan !== m) ((plan = m), (mood = luck()));
    if (!m) omens = [];
    omens = omens.filter((o) => o.until > time);
    const wave = duel.traps.find((t) => t.kind === 'wave' && !t.done);
    const risk = [...omens.filter((o) => within(o.area, at.x, at.z)), ...duel.traps.filter((t) => t.kind === 'blaze' && within(t.area, at.x, at.z)).map((t) => ({ area: t.area, until: time + 9 }))].sort((a, b) => a.until - b.until)[0],
      left = risk ? risk.until - time : 9;
    const arm = 1 + q.plan.body;
    let go = q.up || (m?.plan.last && q.t < 2) ? null : d > arm + 0.6 ? way : null;
    if (risk && mood < 0.9) {
      const ways = Array.from({ length: 12 }, (_, k) => way + (k * PI) / 6),
        // 庚鈞的身子擋著，不能從牠身上穿過去。
        free = (x, z, s) => s < 0.5 || hypot(x - q.x, z - q.z) > q.plan.body + 0.3,
        clear = (a, s) => [0.25, 0.5, 0.75, 1].every((k) => free(at.x + sin(a) * s * k, at.z + cos(a) * s * k, s * k)),
        out = ways.map((a) => [a, [0.8, 1.6, 2.4, 3.4, 5, 7].find((s) => clear(a, s) && !within(risk.area, at.x + sin(a) * s, at.z + cos(a) * s)) ?? 9]).sort((a, b) => a[1] - b[1])[0];
      go = out[0];
      const swing = m?.plan.beats.find((b) => b.key === risk.key && b.do === 'blow' && !(b.just < 0));
      if (mood < 0.25 && swing) {
        if (left < 0.09) duel.do('guard', true);
      } else if (left < 0.2 && !hero.act) duel.do('dodge', go);
    }
    if (wave && !hero.act && abs(wave.near + ((wave.far - wave.near) * (wave.t + 0.05)) / wave.life - hypot(at.x, at.z)) < 3) duel.do('dodge', way + PI);
    if (hero.guard && !risk) duel.do('guard', false);
    const ripe = q.state === 'stagger' || (m && m.plan.open && q.t > m.plan.open[0] && q.t < m.plan.open[1] - 0.4);
    if (!risk && d < arm + 1 && !q.up && !hero.act && !hero.guard) ripe ? duel.do('skill', way, 'horizontal_square') : !m && duel.do('attack', way);
    if (hero.hp < hero.max * 0.35) duel.do('crystal');
    if (hero.hp < hero.max * 0.6 && left > 0.9) duel.do('potion');
    const wish = duel.step(DT, at, { facing: go, moving: go !== null });
    if (wish.push) ((at.x += wish.push.x), (at.z += wish.push.z));
    if (!wish.hold && go !== null) ((at.x += sin(go) * 4.6 * wish.pace * DT), (at.z += cos(go) * 4.6 * wish.pace * DT));
    for (const e of wish.events) {
      parried += e.type === 'parry';
      if (e.type === 'omen') omens.push({ key: e.key, area: e.area, until: time + e.time + 0.02 });
    }
    low = min(low, hero.hp / hero.max);
    time += DT;
  }
  return { kind, seed, time: Math.round(time), left: +(q.hp / q.max).toFixed(2), low: +low.toFixed(2), parried, dead: duel.hero.dead };
}
const results = ['gengjun', 'hornet'].flatMap((k) => Array.from({ length: 10 }, (_, i) => play(k, i + 1)));
if (process.argv.includes('--show')) console.table(results);
const won = (k) => results.filter((r) => r.kind === k && !r.dead && r.left === 0);
assert(won('gengjun').length >= 6 && results.filter((r) => r.kind === 'gengjun').every((r) => r.low < 0.65), '自動玩家的勝負不合理：' + JSON.stringify(results.slice(0, 10)));
assert(won('gengjun').every((r) => r.time > 75 && r.time < 420), JSON.stringify(won('gengjun')));
assert(won('hornet').length >= 7 && won('hornet').every((r) => r.time < 170), JSON.stringify(results.slice(10)));
for (const k of ['amber', 'venom', 'sundered', 'ringing', 'gilded']) assert(ailments[k].name && ailments[k].glyph);
assert(foundry.length === 1 && abs(outward + PI / 2) < 1e-9 && bracers.stagger > 1 && max(...events.map((e) => e.s)) < LENGTH && cos(step) < 1);
console.log(`空車撞閘：軌道 ${Math.round(LENGTH)} 公尺、${Math.round(seconds)} 秒、${events.length} 個關口，庚鈞 ${forges.gengjun.moves.length} 招、督軍 ${forges.hornet.moves.length} 招，自動玩家 ${won('gengjun').length}/10、${won('hornet').length}/10 場打贏 PASS`);
