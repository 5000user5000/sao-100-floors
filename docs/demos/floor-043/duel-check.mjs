// 戰鬥規則的檢查。無需瀏覽器。營地會搬到測試用的位置，血量和傷害照正式數值，不補血。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDuel, JUST, wrap } from './duel.js';
import { camp, decay, entrance, expToNext, kinds, loot, MEADOW, skills } from './duel-plan.js';
import { zoneOf } from './walk.js';
import { covers } from '../../shared/ground-warn/ground-warn-core.js';
import { hpMax, skillTiming } from '../../shared/stats/stats-core.js';

const { sin, cos, hypot, atan2, abs, PI } = Math;
const rules = JSON.parse(readFileSync(new URL('../../shared/stats/stats-rules.json', import.meta.url)));
const manifest = JSON.parse(readFileSync(new URL('./asset-manifest.json', import.meta.url)));
const DT = 1 / 60;
// 固定的亂數，每次結果相同。
const dice = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const lone = (kind, z = 2, level = 56) => [{ id: 'a', kind, level, x: 0, z }];
function table(spots, opts = {}) {
  const duel = createDuel({ level: 56, rules, camp: spots, roll: dice(7), ...opts }),
    at = { x: 0, z: 0 },
    log = [];
  const run = (sec, input = {}, each) => {
    for (let n = Math.round(sec / DT); n--; ) {
      const wish = duel.step(DT, at, { facing: null, ...input });
      if (wish.push) ((at.x += wish.push.x), (at.z += wish.push.z));
      log.push(...wish.events);
      // 傳回 stop 就提早結束。
      if ([...wish.events, null].some((e) => each?.(e) === 'stop')) return;
    }
  };
  const count = (type) => log.filter((e) => e.type === type).length;
  return { duel, at, log, run, count, foe: duel.foes[0], ready: () => (duel.do('attack', 0), run(0.5)) };
}
// 讓怪物站著不動，單獨看玩家這一邊。
const freeze = (t) => t.duel.foes.forEach((q) => Object.assign(q, { state: 'stagger', t: -999, hold: 0, facing: PI }));

// 資料：招式和仓庫的技能檔對得上，怪物模型在外置素材清單裡，營地在淺紫花海。
for (const s of skills) {
  const doc = readFileSync(new URL(`../../../systems/skills/sword-skills/${s.id.replaceAll('_', '-')}.md`, import.meta.url), 'utf8'),
    startup = +doc.match(/startup: (\d+)/)[1],
    post = +doc.match(/post_motion_delay_sec: ([\d.]+)/)[1];
  assert(abs(s.pre * 60 - startup) < 1e-6 && s.post === post, s.id + ' 和技能檔不一致');
  assert.equal(s.hits.length, +doc.match(/^hits: (\d+)/m)[1], s.id);
  assert(s.hits.every((h) => h.at > s.pre && h.at < s.end));
}
for (const k of Object.values(kinds)) {
  assert(manifest.files[k.model], k.model);
  for (const d of k.drops) assert(loot[d.id], d.id);
}
for (const q of [...camp, entrance]) assert.equal(zoneOf(q), MEADOW);
for (const src of ['duel.js', 'duel-plan.js']) assert(!/mana|chant|\bMP\b|魔法|詠唱/i.test(readFileSync(new URL(src, import.meta.url), 'utf8')), src);
assert.equal(expToNext(1), 120);
assert.deepEqual([decay(56, 56), decay(64, 56), decay(68, 56)], [1, 0.1, 0]);

// 第一次按攻擊是拔劍，不會空揮出傷害。
{
  const t = table(lone('puppet'));
  freeze(t);
  t.duel.do('attack', 0);
  t.run(0.3);
  assert(t.duel.hero.armed && t.count('hit') === 0);
}
// 普通攻擊三段相接，每段打中一次。
{
  const t = table(lone('shears', 1.6));
  freeze(t);
  t.ready();
  t.duel.do('attack', 0);
  t.run(1.6, {}, (e) => e?.type === 'slash' && e.index < 2 && t.duel.do('attack', 0));
  assert.deepEqual(t.log.filter((e) => e.type === 'slash').map((e) => e.index), [0, 1, 2]);
  assert.equal(t.count('hit'), 3);
}
// 劍技：起手、出招、收招硬直。硬直沒過完，攻擊、劍技、閃避、格擋都不行。
for (const s of skills) {
  const t = table(lone('shears', 1.8));
  freeze(t);
  t.ready();
  assert(t.duel.do('skill', 0, s.id));
  t.run(s.pre - 0.03);
  assert(t.count('stance') === 1 && t.count('launch') === 0 && t.count('hit') === 0, s.id + ' 起手就出招');
  t.run(s.end - s.pre + 0.06);
  assert.equal(t.count('launch'), 1);
  assert.equal(t.count('hit'), s.hits.length, s.id);
  assert.equal(t.duel.hero.act.kind, 'stiff');
  for (const act of ['attack', 'dodge']) assert(!t.duel.do(act, 0), s.id + ' 硬直中還能' + act);
  assert(!t.duel.do('skill', 0, 'slant') && !t.duel.do('guard', true));
  const { time } = t.log.find((e) => e.type === 'stiff');
  // 收招時間由共用數值規則依武器和敏捷換算，不自己縮短。
  assert.equal(time * 1000, skillTiming({ pre_motion_ms: s.pre * 1000, post_motion_delay_ms: s.post * 1000 }, t.duel.stats, rules).post_motion_delay_ms);
  assert(time >= 0.4);
  t.run(time + 0.05);
  assert(t.duel.do('attack', 0), s.id + ' 硬直結束後動不了');
}
// 出招以後不能取消，起手時可以放棄。
{
  const t = table(lone('shears', 1.8));
  freeze(t);
  t.ready();
  t.duel.do('skill', 0, 'horizontal_square');
  t.run(0.1);
  assert(t.duel.do('dodge', PI) && t.duel.hero.act.kind === 'dodge');
  t.run(1);
  t.duel.do('skill', 0, 'horizontal_square');
  t.run(0.4);
  assert(!t.duel.do('dodge', PI));
}
// 架勢決定劍技。
{
  const t = table(lone('puppet', 3));
  freeze(t);
  assert.deepEqual([null, 0, PI / 2, -PI / 2, PI].map((a) => t.duel.poseOf(a)), ['slant', 'rage_spike', 'horizontal', 'horizontal', 'vertical_arc']);
}
// 怪物打中的範圍就是地上標的範圍。每招都先亮預警，站在外面不會受傷。
for (const [kind, plan] of Object.entries(kinds))
  for (const move of plan.moves) {
    for (const inside of [true, false]) {
      const t = table(lone(kind, 0));
      const q = t.foe;
      Object.assign(q, { state: 'chase', t: 0, wait: 99, facing: 0, x: 0, z: 0, hp: q.max * 0.4 });
      const only = plan.moves;
      q.plan = { ...plan, moves: [{ ...move, late: false, from: 0, to: 99 }] };
      q.wait = 0;
      // 依預警範圍站在裡面或外面。
      let told = null;
      t.at.z = 2;
      t.run(6, {}, (e) => {
        if (e?.type === 'wind') told = e;
        if (told && !told.done) {
          const far = (move.area.radius ?? move.area.length) + 1.2,
            r = inside ? 1.6 : far;
          t.at.x = told.area.x + sin(told.area.facing) * r;
          t.at.z = told.area.z + cos(told.area.facing) * r;
          assert.equal(covers(told.area, t.at.x, t.at.z), inside);
        }
        if (e?.type === 'drop') return (told.done = true), 'stop';
      });
      assert(told.time >= 0.6, move.id + ' 預警太短');
      assert.equal(t.count('hurt') > 0, inside, `${kind}.${move.id} ${inside ? '站在範圍裡沒事' : '站在範圍外受傷'}`);
      q.plan = { ...plan, moves: only };
    }
  }
// 彈反：打中前零點二秒內舉劍，不掉血，對方失去平衡。舉太早只算格擋。
for (const [lead, want] of [[JUST * 0.6, 'parry'], [0.5, 'guard']]) {
  const t = table(lone('shears', 1.9));
  Object.assign(t.foe, { state: 'chase', wait: 0, facing: PI });
  t.foe.plan = { ...t.foe.plan, moves: [t.foe.plan.moves[0]] };
  t.duel.hero.armed = true;
  let due = null;
  t.run(3, {}, (e) => {
    if (e?.type === 'wind') due = e.time;
    if (due !== null && !e && (due -= DT) <= lead) (t.duel.do('guard', true), (due = null));
    if (e?.type === 'parry' || e?.type === 'guard') return 'stop';
  });
  assert(t.count(want) > 0, want + ' ' + t.log.map((e) => e.type));
  if (want === 'parry') assert(t.foe.state === 'stagger' && t.duel.hero.hp === t.duel.hero.max);
}
// 鐵頭功擋不住，普通攻擊會被彈開，劍技打得斷。
{
  const t = table(lone('puppet', 3.4));
  t.duel.hero.armed = true;
  Object.assign(t.foe, { state: 'chase', wait: 0, facing: PI });
  t.foe.plan = { ...t.foe.plan, moves: [t.foe.plan.moves[2]] };
  t.run(3, {}, (e) => (e?.type === 'wind' && t.duel.do('guard', true), e?.type === 'crushed' && 'stop'));
  assert.equal(t.count('crushed'), 1);
  const u = table(lone('puppet', 1.6));
  u.duel.hero.armed = true;
  const charge = () => Object.assign(u.foe, { state: 'attack', t: 0, facing: PI, x: 0, z: 1.6, move: { plan: kinds.puppet.moves[2], done: 0, area: { x: 0, z: 1.6, facing: PI, length: 6, width: 1 } } });
  charge();
  u.duel.do('attack', 0);
  u.run(0.35);
  assert(u.count('recoil') === 1 && u.log.find((e) => e.type === 'hit').ping);
  u.run(1.5);
  u.foe.hp = u.foe.max;
  charge();
  u.duel.do('skill', 0, 'slant');
  u.run(0.4);
  assert(u.foe.state === 'stagger');
}
// 紅線束縛時吃到織命絞殺就是處決。
{
  const hit = (bound) => {
    const t = table(lone('shears', 1.9));
    Object.assign(t.foe, { state: 'chase', wait: 0, facing: PI });
    t.foe.plan = { ...t.foe.plan, moves: [{ ...t.foe.plan.moves[2], late: false }] };
    t.run(3, {}, (e) => (bound && t.foe.t > 1.2 && t.foe.state === 'attack' && t.duel.ill.apply('bound'), e?.type === 'hurt' && 'stop'));
    return t.log.find((e) => e.type === 'hurt').amount;
  };
  assert(hit(true) > hit(false) * 1.9);
}
// 血量歸零就倒下，重來時滿血。安全區裡怪物不追，也不會受傷。
{
  const t = table(lone('puppet', 2));
  t.run(120, {}, (e) => e?.type === 'death' && 'stop');
  assert(t.duel.hero.dead && t.duel.hero.hp === 0);
  assert(!t.duel.do('attack', 0) && !t.duel.do('crystal'));
  t.duel.revive();
  assert.equal(t.duel.hero.hp, hpMax(56));
  const s = table(lone('puppet', 2), { safe: () => true });
  s.run(20);
  assert.equal(s.count('hurt') + s.count('alert'), 0);
}
// 結晶立即補血，藥水慢慢補。
{
  const t = table(lone('puppet', 200));
  t.duel.hero.hp = 1000;
  assert(t.duel.do('potion'));
  t.run(1);
  const mid = t.duel.hero.hp;
  assert(mid > 1000 && mid < 1000 + t.duel.hero.max * 0.2);
  t.duel.do('crystal');
  assert(t.duel.hero.hp > mid + t.duel.hero.max * 0.4);
  assert(!t.duel.do('crystal'), '只有一顆');
}
// 自動玩家從頭打完整個營地：會讀預警、會閃、會趁失衡用劍技。只證明打得完，不代表難度調好了。
{
  const results = [];
  for (let seed = 1; seed <= 12; seed++) {
    const duel = createDuel({ level: 56, rules, camp, roll: dice(seed * 911) }),
      at = { ...entrance },
      kills = [];
    let time = 0,
      foe = null,
      low = 1,
      danger = null;
    while (time < 420 && kills.length < camp.length && !duel.hero.dead) {
      foe = duel.foes.filter((q) => q.state !== 'dead').sort((a, b) => hypot(a.x - at.x, a.z - at.z) - hypot(b.x - at.x, b.z - at.z))[0];
      const d = hypot(foe.x - at.x, foe.z - at.z),
        way = atan2(foe.x - at.x, foe.z - at.z),
        hero = duel.hero;
      const m = foe.move;
      if (m && m.plan.wind - foe.t < 0.16 && m.plan.wind > foe.t && covers(m.area, at.x, at.z)) duel.do('dodge', wrap(m.area.facing + (m.area.halfAngle >= PI ? 0 : PI / 2)));
      else if (hero.hp < hero.max * 0.35 && duel.do('crystal')) danger = time;
      else if (hero.hp < hero.max * 0.55 && !m) duel.do('potion');
      else if (d < 2.6 && !hero.act) foe.state === 'stagger' ? duel.do('skill', way, 'horizontal_square') : duel.do('attack', way);
      const wish = duel.step(DT, at, { facing: d > 1.7 ? way : null, moving: d > 1.7 });
      if (wish.push) ((at.x += wish.push.x), (at.z += wish.push.z));
      else if (!wish.hold && d > 1.7) ((at.x += sin(way) * 4.6 * wish.pace * DT), (at.z += cos(way) * 4.6 * wish.pace * DT));
      for (const e of wish.events) if (e.type === 'kill') kills.push(e);
      low = Math.min(low, hero.hp / hero.max);
      time += DT;
    }
    results.push({ seed, time: Math.round(time), kills: kills.length, low: +low.toFixed(2), dead: duel.hero.dead });
    if (kills.length === 4) {
      const e = kills.find((k) => k.kind === 'shears');
      assert(e.last && e.items.some((i) => i.id === 'mat_f043_crimson_blade' && i.qty === 2) && e.items.some((i) => i.id === 'mat_f043_tung_oil'));
    }
  }
  if (process.argv.includes('--show')) console.table(results);
  assert(results.filter((r) => r.kills === 4).length >= 8, JSON.stringify(results));
  assert(results.some((r) => r.low < 0.75), '怪物完全沒有威脅');
}
console.log(`戰鬥規則：${skills.length} 招劍技、${Object.values(kinds).reduce((n, k) => n + k.moves.length, 0)} 種怪物招式、營地 ${camp.length} 隻 PASS`);
