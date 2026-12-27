// 《凝霜踏潮》的檢查：濕階、游泳、暗潮、踏冰、航標、落水自救，淺藍花海的雛怪和鴉羽，塞壬提斯的四招。無需瀏覽器。
// 血量和傷害照正式數值，不補血。為了單獨看一條規則，會把目標搬到測試用的位置、直接指定招式。
// 自動玩家只證明打得完，不代表難度調好了。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDuel } from './duel.js';
import { ailments, bell, loot, planOf, wilds } from './duel-plan.js';
import { BLUE, LEVEL, arbiter, arc, brood, buoys, court, createTide, hoard, ice, inSea, isle, landing, offing, orb, probe, refuge, rescue, sea, shove, spotOf, stairEnd, steps, swim, tide as flow, tides, winch } from './tide-plan.js';
import { createGround, PACE, zoneOf } from './walk.js';
import { gate, step, tower } from './layout.js';
import { covers as within } from '../../shared/ground-warn/ground-warn-core.js';

const { sin, cos, hypot, atan2, abs, PI, min, max, round } = Math;
const rules = JSON.parse(readFileSync(new URL('../../shared/stats/stats-rules.json', import.meta.url)));
const manifest = JSON.parse(readFileSync(new URL('./asset-manifest.json', import.meta.url)));
const DT = 1 / 60,
  F = (n) => n / 60;
const dice = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const OUT = PI - step;
const light = (n) => (sea.lit.clear(), buoys.slice(0, n).forEach((b) => sea.lit.add(b.id)));

// ---- 位置 ----
for (const q of [...brood, hoard]) assert.equal(zoneOf(q), BLUE);
for (const o of [...buoys, court, steps, ...arbiter]) assert.equal(zoneOf(o), 'W02');
for (const o of [winch, landing]) assert.equal(zoneOf(o), 'city');
for (const k of Object.values(tides)) {
  for (const d of k.drops) assert(loot[d.id], d.id);
  assert(manifest.files[k.model], k.model);
}
assert(planOf('serentis') === tides.serentis && loot[bell] && loot[hoard.gift.id]);
assert.equal(new Set(wilds.map((q) => q.id)).size, wilds.length);
for (const src of ['tide-plan.js', 'warden.js', 'duel.js']) assert(!/mana|chant|\bMP\b|魔法|詠唱/i.test(readFileSync(new URL(src, import.meta.url), 'utf8')), src);
for (const a of brood) for (const b of brood) if (a !== b) assert(hypot(a.x - b.x, a.z - b.z) > 14, a.id + b.id);
// 場地離塔身和航標夠遠，第三座航標在場地外面、收兵範圍裡面。
assert(tower - court.sea[1] - court.radius > 216 && hypot(buoys[2].x - court.x, buoys[2].z - court.z) > court.radius * 1.15 + 1);
assert(hypot(buoys[2].x - court.x, buoys[2].z - court.z) < court.radius + 14);

// ---- 游泳和暗潮 ----
// 沒有踏冰的東西：順著濕階涉水，水深過胸就游起來。
function wader({ boots = false, lit = 0, from = { ...spotOf(0, gate - 2), y: 0.05 } } = {}) {
  light(lit);
  sea.frozen = false;
  const tide = createTide({ roll: dice(5) }),
    ground = createGround({ footing: () => 0 }),
    log = [];
  tide.boots = boots;
  let p = { y: LEVEL, ...from },
    clock = 0;
  return {
    tide,
    log,
    get p() {
      return p;
    },
    get clock() {
      return clock;
    },
    count: (t) => log.filter((e) => e.type === t).length,
    go(sec, way, { sprint = false, each } = {}) {
      for (let n = round(sec / DT); n--; ) {
        const w = tide.step(DT, p, { moving: way !== null, sprint, home: zoneOf(p) === 'city' });
        log.push(...w.events.map((e) => ({ ...e, clock })));
        const v = way === null ? 0 : (sprint ? PACE.sprint : PACE.run) * w.pace * DT;
        if (v) p = ground.move(p, sin(way) * v, cos(way) * v);
        if (w.push) p = ground.move(p, w.push.x, w.push.z);
        clock += DT;
        if (each?.(w) === 'stop') return;
      }
    },
    off: () => p.x * sin(step) - p.z * cos(step) - gate,
  };
}
{
  const t = wader();
  t.go(2.2, OUT);
  assert.equal(t.tide.mode, 'wade');
  assert(t.tide.depth > 0.2 && t.tide.depth < 1.1 && t.p.y < LEVEL);
  t.go(3, OUT);
  assert(t.tide.mode === 'swim' && t.p.y === LEVEL && t.off() > stairEnd - gate);
  assert.deepEqual(t.log.map((e) => e.type), ['wade', 'swim']);
  // 岸邊的水是平的，外海把人往回推，怎麼游都到不了第一座航標。
  assert.equal(shove(spotOf(0, gate + 40)).power, 0);
  t.go(150, OUT, { sprint: true });
  const far = t.off();
  assert(far > flow.from && far < 110, `游到了 ${far.toFixed(0)} 公尺`);
  t.go(6, null);
  assert(t.off() < far - 6, '暗潮沒有把人推回來');
  // 游得回濕階，自己走上岸。
  t.go(70, OUT + PI);
  assert(t.tide.mode === 'dry' && t.off() < 0);
  assert(!t.count('wash') && !t.count('spent') && !t.count('floe'));
  assert(swim.sprint * PACE.sprint < flow.push && swim.sprint * PACE.sprint > swim.pace * PACE.run);
}
// 每點亮一座航標，暗潮弱三成。往哪裡推都朝著岸。
{
  const p = spotOf(10, 1240),
    [a, b, c, d] = [0, 1, 2, 3].map((n) => shove(p, n).power);
  assert(abs(b / a - 0.7) < 1e-9 && abs(c / a - 0.4) < 1e-9 && abs(d / a - 0.1) < 1e-9);
  for (const [x, r] of [[0, 1200], [300, 1300], [-300, 1300], [150, 1900], [-60, 2300], [20, 2700]]) {
    const q = spotOf(x, r),
      v = shove(q, 0),
      ahead = { x: q.x + v.x * 3, z: q.z + v.z * 3 },
      off = (o) => {
        const x = o.x * cos(step) + o.z * sin(step),
          r = o.x * sin(step) - o.z * cos(step),
          e = offing(x, r);
        return min(e.gate, e.side);
      };
    if (v.power) assert(off(ahead) < off(q), `${x}, ${r} 被推離了岸`);
  }
}
// ---- 踏冰 ----
{
  const t = wader({ boots: true });
  t.go(6, OUT);
  assert(t.tide.mode === 'ice' && t.p.y === LEVEL && !t.count('wade') && !t.count('swim'));
  const { floes } = t.tide;
  // 每塊七秒，間隔小於冰板的寬度，連得起來。
  for (let i = 1; i < floes.length; i++) assert(hypot(floes[i].x - floes[i - 1].x, floes[i].z - floes[i - 1].z) < ice.size * 0.75);
  t.go(3, null);
  assert(t.tide.floes.at(-1).age < ice.renew + 0.1 && t.count('crackle') > 0);
  assert(t.tide.floes.every((o) => o.age < ice.life));
  // 主倉一百五十秒，之後是靴跟那一格四十五秒，走得慢。
  const from = t.log.find((e) => e.type === 'ice').clock;
  let slow = 0;
  t.go(220, null, { each: (w) => (t.tide.thin && (slow = w.pace), t.count('spent') && 'stop') });
  const low = t.log.find((e) => e.type === 'low').clock - from,
    spent = t.log.find((e) => e.type === 'spent').clock - from;
  assert(abs(low - ice.salt) < 0.2 && abs(spent - ice.salt - ice.reserve) < 0.3 && abs(slow - ice.crawl) < 1e-9, [low, spent, slow].join());
}
{
  // 外海用完藥量：三秒內捏碎鹽包就凍得回來，不然被推回最近的航標。
  const fall = (lit) => {
    const t = wader({ boots: true, lit, from: spotOf(10, 1210) });
    t.tide.salt = 0;
    t.tide.reserve = 0.5;
    t.go(0.6, null);
    assert(t.tide.fallen && t.count('spent') === 1);
    // 腳下的冰跟著碎，人不會從完整的冰板中間穿下去。
    assert(t.log.find((e) => e.type === 'spent').floes.length && t.tide.floes.every((o) => hypot(o.x - t.at.x, o.z - t.at.z) > ice.size / 2));
    return t;
  };
  const a = fall(0);
  a.go(1, null);
  assert(a.tide.mode === 'swim');
  assert.equal(a.tide.pack(), 'rescue');
  a.go(0.1, null);
  assert(a.tide.mode === 'ice' && a.tide.salt > ice.salt - 1);
  const b = fall(0);
  b.go(rescue.time + 0.1, null);
  assert.equal(b.log.find((e) => e.type === 'wash')?.to.id, 'steps');
  const c = fall(2);
  c.go(rescue.time + 0.1, null);
  const { to } = c.log.find((e) => e.type === 'wash');
  assert.equal(to.id, 'buoy2');
  assert(hypot(to.x - buoys[1].x, to.z - buoys[1].z) < isle.radius - 0.5);
  light(0);
  assert.equal(refuge(court).id, 'steps');
}
{
  // 裝填一二秒，邊走邊裝。鹽盒低於三成五才給，六十秒一次。
  const t = wader({ boots: true, lit: 1, from: spotOf(0, 1080) });
  t.go(1, null);
  assert.equal(t.tide.box('buoy1'), -1);
  t.tide.salt = 30;
  assert.equal(t.tide.box('buoy1'), 0);
  assert(abs(t.tide.share - ice.box.fill) < 0.01);
  t.tide.salt = 30;
  assert(t.tide.box('buoy1') > 55);
  assert.equal(t.tide.pack(), 'load');
  let pace = 1;
  t.go(1.3, OUT, { each: (w) => void (pace = min(pace, w.pace)) });
  assert(t.count('loaded') === 1 && abs(pace - ice.loading) < 1e-9 && t.tide.share > 0.99);
  // 綁帶撐六十秒，每塊冰四秒半。穿著靴子用不到。
  assert.equal(t.tide.strapOn(), false);
  const s = wader({ from: spotOf(0, gate + 30) });
  assert(s.tide.strapOn());
  s.go(20, OUT);
  assert(s.tide.mode === 'ice' && s.tide.floes.every((o) => o.life === ice.strap.life));
  s.go(41, null);
  assert(s.count('unstrapped') === 1 && s.tide.mode === 'swim' && !s.tide.vent());
}
{
  // 直直走是細霜，繞著弧線跑才有粗霜。
  const curve = (turn) => {
    const t = wader({ boots: true, lit: 3, from: spotOf(0, 1300) });
    let a = 0;
    for (let n = 0; n < 150; n++) t.go(DT, (a += (turn * PACE.run * DT) / arc.length));
    return t;
  };
  assert(!curve(0).tide.floes.some((o) => o.coarse) && !curve(0.5).tide.floes.some((o) => o.coarse));
  const t = curve(1.5);
  assert(t.tide.floes.filter((o) => o.coarse).length >= 5 && t.tide.coarseAt(t.p));
  t.tide.scuff(t.p);
  assert(!t.tide.coarseAt(t.p));
}
{
  // 還沒點亮的航標附近才有試探水刃，亮了就停。
  const t = wader({ boots: true, from: spotOf(buoys[0].sea[0], buoys[0].sea[1] - 20) });
  t.go(12, null, { each: () => t.count('lash') && 'stop' });
  const [e] = t.log.filter((o) => o.type === 'lash');
  assert(abs(hypot(e.x - t.p.x, e.z - t.p.z) - probe.off) < 0.1);
  t.go(9, null);
  assert(t.count('lash') >= 3);
  sea.lit.add('buoy1');
  const n = t.count('lash');
  t.go(8, null);
  assert.equal(t.count('lash'), n);
}

// ---- 戰鬥 ----
const base = { x: court.x, z: court.z };
function table(camp, { seed = 7, level = 62, boots = true, lit = 3, at: from = base } = {}) {
  light(lit);
  sea.frozen = false;
  const duel = createDuel({ level, rules, camp, roll: dice(seed) }),
    at = { ...from },
    log = [];
  let clock = 0;
  duel.beacons.lit = lit;
  duel.tide.boots = boots;
  duel.rail.still = true;
  duel.hero.calm = 0;
  const run = (sec, input = {}, each) => {
    for (let n = round(sec / DT); n--; ) {
      const wish = duel.step(DT, at, { facing: null, ...input });
      if (wish.push && !input.pinned) ((at.x += wish.push.x), (at.z += wish.push.z));
      clock += DT;
      for (const e of wish.events) log.push({ ...e, clock });
      if ([...wish.events, null].some((e) => each?.(e, clock) === 'stop')) return wish;
    }
  };
  const seen = (type) => log.filter((e) => e.type === type);
  return { duel, at, log, run, seen, count: (t) => seen(t).length, foe: duel.foes[0], of: (k) => duel.foes.find((q) => q.kind === k) };
}
const one = (kind, extra = {}) => ({ id: kind, kind, level: 60, x: base.x, z: base.z + 2, ...extra });
{
  // 水裡拔不了劍，也不能用劍技、格擋和閃避。下水時劍收回背上。上了冰就能打。
  const t = table([one('chick', { x: 0, z: 0 })], { boots: false });
  t.duel.hero.armed = true;
  t.run(0.2);
  assert(!t.duel.hero.armed && t.seen('swim')[0].drawn);
  for (const c of [['attack'], ['skill', 0, 'slant'], ['guard', true], ['dodge', 0], ['coat']]) assert.equal(t.duel.do(...c), false, c[0]);
  t.duel.hero.kit.oil = 1;
  t.duel.do('attack');
  t.run(0.1);
  assert(t.count('soaked') >= 3 && !t.duel.hero.armed && !t.duel.hero.act);
  t.duel.hero.kit.straps = 1;
  assert(t.duel.do('salt') && t.duel.hero.kit.straps === 0);
  t.run(0.1);
  assert(t.duel.do('attack') && t.duel.hero.armed);
  // 喝藥水不受影響。
  t.duel.hero.hp *= 0.5;
  t.run(1);
  assert(t.duel.do('potion'));
}
{
  // 被捲走扣一成半，不致命。
  const t = table([one('chick', { x: 0, z: 0 })], { lit: 0 });
  Object.assign(t.duel.tide, { salt: 0, reserve: 0.2 });
  t.duel.hero.hp = 40;
  t.run(rescue.time + 0.6);
  assert(t.count('wash') === 1 && t.duel.hero.hp === 1 && !t.duel.hero.dead);
}
// 指定招式，把人放在某處，看事件落在第幾格。
function trial(kind, move, spot, each, more = {}) {
  const t = table([one(kind, { x: base.x, z: base.z, ...more.foe })], { at: { x: base.x + spot.x, z: base.z + spot.z }, ...more }),
    q = t.foe;
  Object.assign(q, { state: 'chase', facing: atan2(spot.x, spot.z), wait: 99 });
  if (more.late) q.hp = q.max * 0.45;
  t.run(DT, { pinned: true });
  const plan = q.plan.moves.find((m) => m.id === move);
  Object.assign(q, { x: base.x, z: base.z, facing: atan2(spot.x, spot.z), state: 'attack', t: -(plan.lead ?? 0), rage: 99 });
  q.move = { plan, done: 0, areas: new Map(), total: plan.total, seized: false };
  t.log.length = 0;
  const start = 1 / 60;
  t.spot = (x = spot.x, z = spot.z) => Object.assign(t.at, { x: base.x + x, z: base.z + z });
  t.run(plan.total + (plan.lead ?? 0) + 0.4, { pinned: true }, () => (each?.(t, q.t), !q.move && !more.long && 'stop'));
  t.rel = (type, key) => t.seen(type).filter((e) => !key || e.key === key).map((e) => round((e.clock - start - (plan.lead ?? 0)) * 60));
  return t;
}
const near = (got, want, slack = 2) => assert(got.length === want.length && got.every((n, i) => abs(n - want[i]) <= slack), JSON.stringify([got, want]));
const still = (x, z) => (t) => void t.spot(x, z);
{
  // 弦月掠影斬：兩刀，水刃在第十六格和第二十八格離手，之後往後躍。
  const r = trial('serentis', 'crescent', { x: 0, z: 8 }, still(0, 8), { long: true });
  near(r.rel('smash'), [16, 28]);
  near(r.rel('crest'), [16, 28, 28]);
  near(r.rel('leap'), [33]);
  assert(r.count('hurt') >= 2);
  // 第一道往旁邊讓，第二道交叉著封住兩側，要回到中間。一直站在旁邊會被掃到。
  const side = trial('serentis', 'crescent', { x: 0, z: 13 }, (t, s) => t.spot(s > F(17) && s < F(36) ? 3.3 : 0, 13), { long: true });
  assert(!side.count('hurt'), '讓開了還挨打');
  assert.equal(trial('serentis', 'crescent', { x: 0, z: 13 }, (t, s) => t.spot(s > F(17) ? 3.3 : 0, 13), { long: true }).count('hurt'), 1);
  // 身體的收招中斷不了已經離手的水刃。
  const cut = trial('serentis', 'crescent', { x: 0, z: 8 }, (t, s) => (still(0, 8)(t), s > F(17) && t.foe.move && ((t.foe.move = null), (t.foe.state = 'stagger'), (t.foe.hold = 1))), { long: true });
  assert(cut.duel.foes[0].move === null && cut.count('crest') === 1);
}
{
  const r = trial('serentis', 'riptide', { x: 0, z: 7 }, still(0, 7));
  near(r.rel('hum'), [18]);
  near(r.rel('slip'), [23]);
  near(r.rel('smash', 'thrust'), [24]);
  near(r.rel('smash', 'hook'), [42]);
  assert(r.count('hurt') >= 1);
  // 抽戟那九格把人往回拖。
  const spot = { x: 0, z: 5 };
  const t = trial('serentis', 'riptide', spot, (t, s) => (s < F(39) ? t.spot(3, 9) : null));
  assert(t.seen('smash').length === 2);
}
{
  // 漩流：去程三刀，本體消失以後換位置，接戟時整條水路塌陷。
  const r = trial('serentis', 'maelstrom', { x: 0, z: 9 }, (t, s) => t.spot(s > F(20) ? 5 : 0, 9));
  near(r.rel('chakram'), [27]);
  near(r.rel('mirage'), [35]);
  near(r.rel('appear'), [60]);
  near(r.rel('implode'), [67]);
  assert(r.duel.foes[0].up === false);
  // 站在水路上會挨炸。急排把它凍成冰柱，躲在旁邊就沒事，還回收一成半。
  const inPath = (vent) =>
    trial('serentis', 'maelstrom', { x: 0, z: 9 }, (t, s) => {
      const wheel = t.duel.traps.find((o) => o.kind === 'chakram');
      t.duel.hero.ghost = s < F(62) ? 9 : 0;
      if (wheel && !(vent && wheel.frozen)) Object.assign(t.at, s < F(50) ? { x: wheel.x + 2, z: wheel.z } : { x: (wheel.points[1].x + wheel.points[2].x) / 2, z: (wheel.points[1].z + wheel.points[2].z) / 2 });
      if (wheel?.frozen) Object.assign(t.at, { x: wheel.x + 1.6, z: wheel.z });
      if (vent && s > F(32) && wheel && !wheel.frozen) t.duel.do('vent');
    });
  const bare = inPath(false),
    cold = inPath(true);
  assert(bare.seen('hurt').filter((e) => e.heavy).length === 1 && !bare.seen('implode')[0].shield, JSON.stringify(bare.seen('hurt')));
  assert(cold.count('frozen') === 1 && cold.count('hurt') === 0 && cold.seen('implode')[0].shield);
  assert(abs(cold.duel.tide.share - (1 - ice.vent + ice.regain)) < 0.03, cold.duel.tide.share);
  assert.equal(trial('serentis', 'crescent', { x: 0, z: 8 }, (t) => void t.duel.do('vent')).count('frozen'), 0);
}
{
  // 朔月裁決墜：第四十四格鎖住落點，第五十四格落地，冰面震碎。沒躲開就掉進水裡。
  const r = trial('serentis', 'moonfall', { x: 0, z: 6 }, still(0, 6), { late: true, long: true });
  near(r.rel('hush5'), [44]);
  near(r.rel('dive'), [48]);
  near(r.rel('smash', 'moon'), [54]);
  near(r.rel('smash', 'lift'), [73]);
  near(r.rel('drizzle'), [91]);
  assert(r.count('plunged') === 1 && r.seen('shatter')[0].floes.length && r.count('swim') === 1, '冰沒有碎');
  const [first] = r.seen('hurt');
  assert(first.amount < r.duel.hero.max * 0.4);
  // 鎖定以後走開四公尺多就落空，但腳下還是有冰。
  const out = trial('serentis', 'moonfall', { x: 0, z: 6 }, (t, s) => t.spot(s > F(46) ? 5.4 : 0, 6), { late: true });
  assert(!out.count('plunged') && !out.rel('hurt').some((n) => n < 56));
  // 起手的時候砍不到。
  assert(trial('serentis', 'moonfall', { x: 0, z: 2 }, (t, s) => void (s < F(50) && t.duel.do('attack', PI)), { late: true }).count('hit') === 0);
}
{
  // 粗霜：滑過去就打滑一秒半，回收一成半藥量。只有滑行和突刺會中招。
  const lay = (move, spot) =>
    trial('serentis', move, spot, (t, s) => {
      t.spot();
      if (t.did) return;
      t.did = true;
      t.duel.tide.salt = 60;
      for (let k = 0; k < 6; k++) t.duel.tide.floes.push({ id: 900 + k, x: base.x + k - 2.5, z: base.z + 3.4, age: 0, life: 7, size: 1, turn: 0, coarse: true });
    });
  for (const m of ['crescent', 'riptide']) {
    const t = lay(m, { x: 0, z: 9 });
    assert(t.count('skid') === 1 && t.seen('stagger')[0].why === 'skid' && t.duel.tide.salt > 60 + ice.salt * 0.1, m);
  }
  assert.equal(lay('maelstrom', { x: 0, z: 9 }).count('skid'), 0);
}
// 三座航標全亮、踩著冰走近，塞壬提斯才浮上來。游過去叫不醒。
{
  for (const [lit, boots, up] of [[2, true, false], [3, false, false], [3, true, true]]) {
    const t = table([arbiter[0]], { lit, boots, at: { x: base.x + 9, z: base.z } });
    t.run(tides.serentis.entry + 0.6);
    assert.equal(['chase', 'attack'].includes(t.foe.state), up, `${lit} ${boots} ${t.foe.state}`);
    assert.equal(t.count('rise'), +up);
  }
  const t = table([arbiter[0]], { at: { x: base.x + 9, z: base.z } });
  t.duel.clear({ serentis: true });
  t.run(2);
  assert(t.foe.state === 'dead' && !t.count('rise'));
}

// ---- 淺藍花海 ----
const dryland = { lit: 0, boots: false, at: { x: 0, z: 0 } };
{
  // 雛怪倒下，冷晶囊一秒半後爆開。站遠一點就沒事。
  const kill = (z) => {
    const t = table([one('chick', { x: 0, z: 1.5 })], dryland);
    Object.assign(t.foe, { hp: 1, state: 'stagger', t: -9, hold: 0 });
    t.duel.hero.armed = true;
    t.run(2, {}, () => (t.duel.do('attack', 0), t.count('kill') && 'stop'));
    const at = t.seen('kill')[0].clock;
    t.at.z = z;
    t.run(2, { pinned: true });
    return { t, wait: t.seen('rupture')[0].clock - at };
  };
  const { t, wait } = kill(0.5);
  assert(abs(wait - orb.fuse) < 0.05 && t.count('hurt') === 1 && t.duel.ill.has('chilled'));
  assert(t.seen('kill')[0].items.some((o) => o.id === 'mat_f043_cold_powder'));
  assert.equal(kill(-6).t.count('hurt'), 0);
}
function pair(seed, bellish) {
  const t = table([one('chick', { x: 0, z: 4 }), one('gallows', { x: 0, z: 9 })], { ...dryland, seed });
  Object.assign(t.of('gallows'), { state: 'chase', wait: 99 });
  if (bellish) {
    t.duel.hero.bell = 1;
    Object.assign(t.of('chick'), { state: 'idle', x: 1.4, z: 0 });
    assert(t.duel.ailing && t.duel.mend('chick'));
    t.run(1.5, { pinned: true });
    assert(t.seen('mended')[0]?.kind === 'chick');
  }
  return t;
}
{
  // 鴉羽在旁邊：吸走冷晶囊，回血、出手快三成。
  const t = pair(3, false),
    q = t.of('gallows');
  q.hp = q.max * 0.6;
  Object.assign(t.of('chick'), { hp: 1, state: 'stagger', t: -9, hold: 0, x: 0, z: 1.5 });
  t.duel.hero.armed = true;
  t.run(2, { pinned: true }, () => (t.duel.do('attack', 0), t.count('kill') && 'stop'));
  t.run(orb.draw + 0.1, { pinned: true });
  assert(t.count('overload') === 1 && !t.count('rupture') && q.hp > q.max * 0.66 && 1 + 0.22 * q.fury > 1.27);
  t.run(orb.rage + 0.2, { pinned: true });
  assert(!q.fury && t.count('sober') === 1);
  // 拔著劍，或沒帶小鈴，牠不理人。
  assert(!t.duel.ailing);
}
{
  // 聽過小鈴的那隻把穩住的冷晶送過去：爐火澆滅，十秒慢兩成半、多吃兩成、放不出煙，掉高純度的粉。
  const t = pair(4, true),
    q = t.of('gallows');
  Object.assign(q, { state: 'chase', wait: 99, x: 0, z: 8 });
  q.hp = q.max * 0.6;
  t.run(orb.draw + 0.4, { pinned: true });
  assert(t.count('quench') === 1 && q.numb > 9 && q.dim > 9 && q.state === 'stagger');
  t.duel.hero.armed = true;
  Object.assign(q, { hp: 1, x: 0, z: 1.5, state: 'stagger', t: -9, hold: 0 });
  t.run(2, { pinned: true }, () => (t.duel.do('attack', 0), t.count('kill') && 'stop'));
  assert(t.seen('kill')[0].items.some((o) => o.id === 'mat_f043_pure_cold_powder' && o.qty === 2));
}
{
  const at = { x: 0, z: 3 };
  const r = trial('gallows', 'lash', at, still(0, 3));
  near(r.rel('smash'), [38, 76]);
  const s = trial('gallows', 'incense', at, still(0, 3), { long: true });
  near(s.rel('smash'), [54]);
  assert(s.count('blaze') === 1 && s.duel.ill.has('smothered'));
  const d = trial('gallows', 'dirge', at, still(0, 3), { late: true, long: true });
  near(d.rel('smash', 'rain'), [54, 64, 74]);
  near(d.rel('seize'), [112]);
  // 關三秒，最後一下才放開。
  assert.equal(d.duel.hero.act?.kind, 'held');
  d.run(2, { pinned: true });
  assert(d.seen('hurt').length >= 7);
  // 籠子彈出來以前離開腳下那一圈。
  const run = trial('gallows', 'dirge', at, (t, s) => t.spot(s > F(78) ? 3 : 0, 3), { late: true });
  assert(!run.count('seize'));
}

// 自動玩家：看預警躲、偶爾彈反、趁破綻出劍技。塞壬提斯那一場在冰上打，藥量照扣。
function play(kind, seed) {
  const boss = kind === 'serentis',
    from = boss ? { x: base.x, z: base.z + 12 } : { x: 0, z: 9 };
  light(3);
  const camp = boss ? [arbiter[0]] : [one(kind, { x: 0, z: 0, level: 61 }), one('chick', { x: 7, z: -5, level: 59 })],
    duel = createDuel({ level: 62, rules, camp, roll: dice(seed * 733) }),
    luck = dice(seed * 91),
    at = { ...from },
    q = duel.foes[0];
  duel.beacons.lit = 3;
  duel.tide.boots = true;
  duel.rail.open = duel.rail.still = true;
  duel.hero.cloak = duel.hero.bracers = true;
  Object.assign(duel.hero.kit, { high: 2, salt: 2 });
  if (!boss) duel.foes[1].state = 'dead';
  let time = 0,
    low = 1,
    parried = 0,
    skids = 0,
    falls = 0,
    lost = {},
    plan = null,
    mood = 0,
    omens = [];
  while (time < 600 && q.state !== 'dead' && !duel.hero.dead) {
    const { hero, tide } = duel,
      d = hypot(q.x - at.x, q.z - at.z),
      way = atan2(q.x - at.x, q.z - at.z),
      m = q.move;
    if (!hero.lock && !m) hero.lock = q.id;
    if (m && plan !== m) ((plan = m), (mood = luck()));
    if (!m) omens = [];
    omens = omens.filter((o) => o.until > time);
    const wave = duel.traps.find((t) => t.kind === 'wave' && !t.done),
      blade = duel.traps.find((t) => t.kind === 'crest' && !t.done && t.t > -0.2),
      risk = [...omens.filter((o) => within(o.area, at.x, at.z)), ...duel.traps.filter((t) => t.kind === 'blaze' && within(t.area, at.x, at.z)).map((t) => ({ area: t.area, until: time + 9 }))].sort((a, b) => a.until - b.until)[0],
      left = risk ? risk.until - time : 9,
      reach = 1 + q.plan.body;
    let go = q.up ? null : d > reach + 0.6 ? way : null;
    if (risk && mood < 0.9) {
      const ways = Array.from({ length: 12 }, (_, k) => way + (k * PI) / 6),
        out = ways.map((a) => [a, [0.8, 1.6, 2.4, 3.4, 5, 7].find((s) => !within(risk.area, at.x + sin(a) * s, at.z + cos(a) * s)) ?? 9]).sort((a, b) => a[1] - b[1])[0];
      go = out[0];
      const swing = m?.plan.beats.find((b) => b.key === risk.key && b.do === 'blow' && !(b.just < 0));
      if (mood < 0.25 && swing) {
        if (left < 0.09) duel.do('guard', true);
      } else if (left < 0.2 && !hero.act) duel.do('dodge', go);
    }
    if (wave && !hero.act && abs(wave.near + ((wave.far - wave.near) * (wave.t + 0.05)) / wave.life - hypot(at.x - wave.x, at.z - wave.z)) < 2) duel.do('dodge', way + PI);
    if (blade && !hero.act && mood < 0.8) {
      const along = (at.x - blade.x) * sin(blade.facing) + (at.z - blade.z) * cos(blade.facing),
        front = blade.near + ((blade.far - blade.near) * max(0, blade.t)) / blade.life;
      if (along > front && along - front < 4) duel.do('dodge', blade.facing + PI / 2);
    }
    if (hero.guard && !risk) duel.do('guard', false);
    const wheel = duel.traps.find((t) => t.kind === 'chakram');
    if (wheel && !wheel.frozen && mood < 0.4) duel.do('vent');
    const ripe = q.state === 'stagger' || (m && m.plan.open && q.t > m.plan.open[0] && q.t < m.plan.open[1] - 0.4);
    if (!risk && d < reach + 1 && !q.up && !hero.act && !hero.guard) ripe ? duel.do('skill', way, 'horizontal_square') : !m && duel.do('attack', way);
    if (hero.hp < hero.max * 0.35) duel.do('crystal');
    if (hero.hp < hero.max * 0.6 && left > 0.9) duel.do('potion');
    if (boss && (tide.fallen || tide.share < 0.2)) duel.do('salt');
    const wish = duel.step(DT, at, { facing: go, moving: go !== null });
    if (wish.push) ((at.x += wish.push.x), (at.z += wish.push.z));
    if (!wish.hold && go !== null) ((at.x += sin(go) * 4.6 * wish.pace * DT), (at.z += cos(go) * 4.6 * wish.pace * DT));
    for (const e of wish.events) {
      parried += e.type === 'parry';
      skids += e.type === 'skid';
      if (e.type === 'hurt') lost[m?.plan.id ?? '-'] = round((lost[m?.plan.id ?? '-'] ?? 0) + (100 * e.amount) / hero.max);
      falls += e.type === 'swim';
      if (e.type === 'omen') omens.push({ key: e.key, area: e.area, until: time + e.time + 0.02 });
      // 沒有鹽包就被推到航標旁，從鹽盒補一點再回來。
      if (e.type === 'wash') (Object.assign(at, { x: e.to.x, z: e.to.z }), tide.box(e.to.id));
    }
    if (boss && tide.mode === 'dry') tide.box('buoy3');
    low = min(low, hero.hp / hero.max);
    time += DT;
  }
  return { kind, seed, time: round(time), left: +(q.hp / q.max).toFixed(2), low: +low.toFixed(2), parried, skids, falls, salt: +duel.tide.share.toFixed(2), dead: duel.hero.dead, lost: JSON.stringify(lost) };
}
const results = ['serentis', 'gallows'].flatMap((k) => Array.from({ length: 10 }, (_, i) => play(k, i + 1)));
if (process.argv.includes('--show')) console.table(results);
const won = (k) => results.filter((r) => r.kind === k && !r.dead && r.left === 0);
assert(won('serentis').length >= 6 && results.filter((r) => r.kind === 'serentis').every((r) => r.low < 0.65), '自動玩家的勝負不合理：' + JSON.stringify(results.slice(0, 10)));
assert(won('serentis').every((r) => r.time > 70 && r.time < 420), JSON.stringify(won('serentis')));
assert(won('gallows').length >= 7 && won('gallows').every((r) => r.time < 170), JSON.stringify(results.slice(10)));
for (const k of ['chilled', 'smothered']) assert(ailments[k].name && ailments[k].glyph);
assert(inSea(court) && !inSea(landing) && steps.x && hypot(steps.x, steps.z) > gate);
light(0);
console.log(`凝霜踏潮：游泳、暗潮、踏冰 ${ice.salt}＋${ice.reserve} 秒、航標 ${buoys.length} 座，塞壬提斯 ${tides.serentis.moves.length} 招、鴉羽 ${tides.gallows.moves.length} 招，自動玩家 ${won('serentis').length}/10、${won('gallows').length}/10 場打贏 PASS`);
