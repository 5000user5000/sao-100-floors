// 《減壓古窯》的檢查：熱浪、十二秒噴氣、掩體、分流管、隔熱斗篷，淺白花海的幼鹿和鹿神，凱爾薩斯的四招。無需瀏覽器。
// 血量和傷害照正式數值，不補血。為了單獨看一條規則，會把目標搬到測試用的位置、直接指定招式。
// 自動玩家只證明打得完，不代表難度調好了。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDuel, wrap } from './duel.js';
import { ailments, cog, loot, mend, planOf, wilds } from './duel-plan.js';
import { caches, canyon, chords, court, covers, crags, furnace, heat, herd, inCanyon, inHeat, kilnSolids, kilns, lane, oven, pipe, relief, rests, shelter, stash, vale, valve, vent } from './kiln-plan.js';
import { bed, local, worldPoint } from './realm-plan.js';
import { zoneOf } from './walk.js';
import { step } from './layout.js';
import { covers as within } from '../../shared/ground-warn/ground-warn-core.js';

const { sin, cos, hypot, atan2, abs, PI, min, max } = Math;
const rules = JSON.parse(readFileSync(new URL('../../shared/stats/stats-rules.json', import.meta.url)));
const manifest = JSON.parse(readFileSync(new URL('./asset-manifest.json', import.meta.url)));
const DT = 1 / 60,
  F = (n) => n / 60;
const dice = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
function table(camp, seed = 7, more = {}) {
  const duel = createDuel({ level: 59, rules, camp, roll: dice(seed), ...more }),
    at = { x: 0, z: 0 },
    log = [];
  let clock = 0;
  duel.hero.calm = 0;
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
  return { duel, at, log, run, seen, count: (t) => seen(t).length, foe: duel.foes[0] };
}
const one = (kind, z = 2, extra = {}) => ({ id: kind, kind, level: 59, x: 0, z, ...extra });

// ---- 位置 ----
for (const o of [...covers.map((c) => c.at), pipe, relief, valve, court, ...rests, ...caches]) assert.equal(zoneOf(o), 'W04');
for (const q of [...herd, stash]) assert.equal(zoneOf(q), 'F07');
for (const c of [...caches, stash]) assert(loot[c.gift.id], c.id);
for (const k of Object.values(kilns)) {
  for (const d of k.drops) assert(loot[d.id], d.id);
  if (k.model) assert(manifest.files[k.model], k.model);
}
assert(planOf('kael') === kilns.kael && loot[cog]);
assert.equal(new Set(wilds.map((q) => q.id)).size, wilds.length);
for (const src of ['kiln-plan.js', 'warden.js']) assert(!/mana|chant|\bMP\b|魔法|詠唱/i.test(readFileSync(new URL(src, import.meta.url), 'utf8')), src);
// 花叢裡的怪物散開來站，彼此不成排也不圍成圈。
for (const a of herd) for (const b of herd) if (a !== b) assert(hypot(a.x - b.x, a.z - b.z) > 14, a.id + b.id);
// 峽道走得通：沿中線往前，左右至少有一處空得出兩公尺寬。掩體後面站得下人。
const walls = kilnSolids(),
  blocked = (p, r = 0.45) => walls.some((o) => (o.r ? hypot(p.x - o.x, p.z - o.z) < o.r + r : abs((p.x - o.x) * o.c - (p.z - o.z) * o.s) < o.hw + r && abs((p.x - o.x) * o.s + (p.z - o.z) * o.c) < o.hd + r));
for (let r = 1110; r < 1500; r += 1.5) {
  let run = 0,
    best = 0;
  for (let x = -10; x <= 10; x += 0.5) best = max(best, (run = blocked(lane(r, x)) ? 0 : run + 0.5));
  assert(best >= 3, `r=${r} 只剩 ${best} 公尺`);
}
for (const c of covers) {
  const p = lane(c.r - 1.6, c.x - vale(c.r - 1.6));
  assert(shelter(p)?.id === c.id && !blocked(p), c.id + ' 後面站不了人');
  assert(!shelter(lane(c.r + 2, c.x - vale(c.r + 2))), c.id + ' 前面也算躲到');
}
// 掩體之間跑得到：疾跑每秒六公尺，十二秒的平息時間綽綽有餘，用走的（三公尺）大多也來得及，走不完全程。
const stops = [canyon.from, ...covers.map((c) => c.r), canyon.to];
for (let i = 1; i < stops.length; i++) assert(stops[i] - stops[i - 1] < 6 * vent.calm * 0.8, '第 ' + i + ' 段太長');
assert(canyon.to - canyon.from > 6 * vent.calm * 2.5);
// 開闊地沒有擋住花脈：岩塊只佔兩側。
const smothered = crags.filter((c) => bed(3, c.x, c.r) > 0.35).length;
assert(smothered < crags.length * 0.3, '岩牆壓到太多花 ' + smothered);

// ---- 熱浪和噴氣 ----
const calmFoe = [one('puppet', -400)];
const stand = (p, wear = {}, sec = 1, more) => {
  const t = table(calmFoe, 7);
  Object.assign(t.at, { x: p.x, z: p.z });
  Object.assign(t.duel.hero, wear);
  const hp = t.duel.hero.hp;
  t.run(sec, { pinned: true, ...more });
  return { ...t, lost: (hp - t.duel.hero.hp) / t.duel.hero.max };
};
const early = lane(1100);
assert(abs(stand(early, {}, 4).lost - 4 * heat.bare) < 0.004);
assert.equal(stand(early, { cloak: true }, 4).lost, 0);
assert(abs(stand(early, { salve: 60 }, 4).lost - heat.bare) < 0.004);
assert(stand(early, {}, 90).duel.hero.hp >= 1, '熱浪直接燒死人');
{
  // 平息十二秒、預警、噴四秒，再回到平息。
  const c = stand(covers[0].at, { cloak: true }, 40);
  const t = c.log.filter((e) => ['hiss', 'vent', 'lull'].includes(e.type)).map((e) => [e.type, e.clock]);
  assert.deepEqual(t.slice(0, 4).map((e) => e[0]), ['hiss', 'vent', 'lull', 'hiss']);
  assert(abs(t[0][1] - vent.calm) < 0.05 && abs(t[1][1] - t[0][1] - vent.warn) < 0.05 && abs(t[3][1] - t[2][1] - vent.calm) < 0.05);
}
const full = vent.calm + vent.warn + vent.blow + 0.1,
  open = lane(1230),
  lee = lane(covers[2].r - 1.6, covers[2].x - vale(covers[2].r - 1.6));
{
  const bare = stand(open, {}, full),
    cloak = stand(open, { cloak: true }, full),
    hid = stand(lee, { cloak: true }, full);
  assert(bare.duel.hero.dead, '什麼都沒穿還撐得過一輪噴氣');
  assert(cloak.lost > 0.08 && cloak.lost < 0.2, '斗篷減傷 ' + cloak.lost);
  assert.equal(hid.lost, 0, '躲在掩體後面還是受傷');
  // 蒸汽把人往城的方向推。
  const t = table(calmFoe);
  Object.assign(t.at, open);
  t.duel.hero.cloak = true;
  t.run(full);
  assert(local(3, t.at)[1] < 1230 - 6);
}
// 砍斷分流管以後噴得比較短也比較弱。關上總閥就全部停了。
{
  const t = table([{ id: 'pipe', kind: 'pipe', level: 57, ...pipe }]);
  Object.assign(t.at, lane(1326, 5.6));
  Object.assign(t.duel.hero, { armed: true, cloak: true, facing: atan2(pipe.x - t.at.x, pipe.z - t.at.z) });
  t.run(vent.calm - 0.2, { pinned: true }, () => (t.duel.do('attack', t.duel.hero.facing), t.count('sever') && 'stop'));
  assert(t.count('sever') === 1 && t.duel.kiln.eased, '一輪平息之內砍不斷分流管');
  const cut = t.seen('sever')[0].clock;
  assert(cut > 3 && cut < vent.calm - 0.5, '砍斷要 ' + cut);
  t.run(30, { pinned: true });
  assert(abs(t.seen('lull')[0].clock - t.seen('vent')[0].clock - vent.eased) < 0.05);
  const n = t.count('vent');
  t.duel.shut();
  t.duel.hero.cloak = false;
  t.run(30, { pinned: true });
  assert(t.count('vent') === n && t.duel.hero.scald === 0);
}
assert(!inCanyon(court) && !inCanyon(valve));

// ---- 幼鹿 ----
{
  // 發現人先站住報信。沒打斷，鹿神就趕過來。一挨打就叫不出聲。
  const t = table([one('fawn', 8), one('stag', 40)]);
  t.run(4);
  assert(t.count('call') === 1 && t.count('called') === 1 && t.duel.foes[1].state !== 'idle', JSON.stringify(t.log.map((e) => e.type)));
  const u = table([one('fawn', 1.8), one('stag', 40)]);
  u.duel.hero.armed = true;
  u.run(3, { pinned: true }, () => void (u.foe.state === 'call' && u.duel.do('attack', 0)));
  assert(u.count('hush') === 1 && u.count('called') === 0 && u.duel.foes[1].state === 'idle');
}
{
  // 過載衝鋒撞到岩石就卡住。
  const rush = (solid) => {
    const t = table([one('fawn', 8)], 7, { solid });
    t.foe.plan = { ...t.foe.plan, moves: t.foe.plan.moves.filter((m) => m.id === 'rush') };
    Object.assign(t.foe, { state: 'chase', wait: 0, called: true });
    t.run(2.2, { pinned: true });
    return t;
  };
  assert(rush(() => false).count('hurt') === 1);
  const j = rush((p) => p.z < 4 && p.z > 3);
  assert(j.count('hurt') === 0 && j.seen('stagger')[0].why === 'jammed');
}
{
  // 帶著校準微齒輪、沒拔劍，走近不會被攻擊。換好以後帶路去找箱子，鹿神舉盾時替人卡住牠一次。
  const t = table([one('fawn', 1.8)]);
  t.duel.hero.cog = 1;
  t.run(1, { pinned: true });
  assert(t.count('alert') === 0);
  Object.assign(t.foe, { x: 0, z: 1.8 });
  assert(t.duel.mend('fawn'));
  t.run(mend.dur + 0.1);
  assert(t.foe.mended && t.count('mended') === 1);
  const g = table([{ id: 'fawn', kind: 'fawn', level: 57, x: stash.x + 14, z: stash.z }]);
  Object.assign(g.foe, { mended: true, voice: 1, t: 0 });
  g.run(14, { pinned: true }, () => void Object.assign(g.at, { x: g.foe.x + 2, z: g.foe.z }));
  assert(hypot(g.foe.x - stash.x, g.foe.z - stash.z) < 2.3, '沒有帶到箱子旁');
  const s = table([one('stag', 3), one('fawn', 8)]);
  s.duel.foes[1].mended = true;
  s.foe.plan = { ...s.foe.plan, moves: s.foe.plan.moves.filter((m) => m.id === 'ratchet') };
  Object.assign(s.foe, { state: 'chase', wait: 0 });
  s.run(12, { pinned: true });
  assert(s.count('jam') === 1 && s.duel.foes[1].helped === 'sat');
}

// ---- 鹿神和凱爾薩斯 ----
function trial(kind, id, spot, act, wear = {}) {
  const t = table([one(kind, 0)]),
    q = t.foe,
    last = q.plan.moves.find((m) => m.id === id).last;
  Object.assign(t.at, spot);
  t.duel.kiln.shut = true;
  Object.assign(q, { state: 'chase', wait: 0, facing: atan2(spot.x, spot.z), hp: q.max * (last ? 0.4 : 0.9), rage: last ? 0 : 99 });
  q.plan = { ...q.plan, moves: q.plan.moves.filter((m) => m.id === id || (kind === 'stag' && m.id === 'moon')).map((m) => ({ ...m, from: m.id === id ? -9 : 98, to: 99, odds: 1 })) };
  Object.assign(t.duel.hero, { armed: true, facing: atan2(-spot.x, -spot.z), ...wear });
  let start = null;
  t.run(7, {}, (e, now) => {
    if (e?.type === 'begin' && start === null) start = now + (q.move.plan.lead ?? 0);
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
  // 光束：斗篷在最後八格格開，只受四分之一的傷，鹿神晃一下，十幾秒內不再用光束。
  const ray = trial('stag', 'starlight', { x: 0, z: 12 }, parryAt(72), { cloak: true });
  assert(ray.count('mirror') === 1 && ray.count('hurt') === 0 && ray.q.dim > 5);
  assert(trial('stag', 'starlight', { x: 0, z: 12 }, parryAt(72)).count('mirror') === 0, '沒斗篷也格得開');
  assert.equal(trial('stag', 'starlight', { x: 0, z: 12 }).count('hurt'), 1);
  // 齒盾：正面砍上去換來一記橫掃，繞到背後就砍得動。
  const r = trial('stag', 'ratchet', { x: 0, z: 2 }, (t, s) => void (s > F(20) && !t.did && ((t.did = 1), t.duel.do('attack', PI))));
  assert(r.count('riposte') === 1 && r.count('hit') === 0 && r.seen('begin')[1]?.move === 'moon');
  // 引力場：站著不動會被拉進去炸，兩秒內跑出去就沒事。
  const w = trial('stag', 'orbit', { x: 0, z: 7 });
  assert(w.count('well') === 1 && w.count('hurt') === 1);
  const run = trial('stag', 'orbit', { x: 0, z: 7 }, (t) => void (t.count('well') && (t.at.z += (5.2 * t.duel.ill.pace) / 60)));
  assert.equal(run.count('hurt'), 0, '跑不出引力場');
}
{
  // 時間和 field-bosses.md 的格數一致。
  const a = trial('kael', 'flash', { x: 0, z: 6 }, stay({ x: 0, z: 6 }));
  near(a.rel('slip'), [13]);
  near(a.rel('smash'), [14, 34]);
  assert(a.count('hurt') === 2 && a.duel.ill.has('scorched') | 1);
  // 往旁邊一閃，兩段都碰不到。
  const side = trial('kael', 'flash', { x: 0, z: 6 }, (t, s) => void (s > F(3) && !t.did && ((t.did = 1), t.duel.do('dodge', PI / 2))));
  assert.equal(side.count('hurt'), 0);
  // 不會衝出場地。
  assert(hypot(a.q.x, a.q.z) <= court.radius);
  const b = trial('kael', 'flurry', { x: 0, z: 3 }, stay({ x: 0, z: 3 }));
  assert.equal(b.rel('smash').length, 8);
  near(b.rel('smash').slice(0, 6), [23, 35, 47, 59, 71, 83]);
  near(b.rel('flare'), [111]);
  // 第 111 到 120 格舉劍才彈得開，打斷之後硬直九十格，也不會留下熱縫。
  const p = trial('kael', 'flurry', { x: 0, z: 3 }, (t, s) => (stay({ x: 0, z: 3 })(t), parryAt(117)(t, s)));
  assert(p.count('parry') === 1 && p.count('blaze') === 0 && abs(p.seen('stagger')[0].time - 1.5) < 0.01, JSON.stringify(p.log.map((e) => e.type)));
  const soon = trial('kael', 'flurry', { x: 0, z: 3 }, (t, s) => (stay({ x: 0, z: 3 })(t), parryAt(108)(t, s)));
  assert(soon.count('parry') === 0, '太早舉劍也彈得開');
  // 十字：兩道火牆留三秒。飛在半空時砍不到，落地後一記劍技就能逼退。
  const c = trial('kael', 'cinder', { x: 0, z: 8 });
  near(c.rel('fling'), [25, 31]);
  near(c.rel('smash'), [41, 41]);
  assert.equal(c.seen('blaze').filter((e) => e.trap.look === 'wall').length, 2);
  near(c.rel('blaze'), [61, 61]);
  const spot = trial('kael', 'cinder', { x: 0, z: 2 }, (t, s) => {
    stay({ x: 0, z: 2 })(t);
    if (s > F(56) && !t.did) t.did = t.duel.do('skill', PI, 'slant');
  });
  assert(spot.count('stagger') === 1, '落地時的零韌性沒有作用');
  // 備用洩壓口：吹散一道火牆，衝得牠站不穩。
  const g = table([one('relief', 1.8), one('kael', 6)]);
  g.duel.kiln.shut = true;
  Object.assign(g.duel.foes[1], { state: 'chase', wait: 99 });
  g.duel.hero.armed = true;
  for (const x of [5, 9]) g.duel.traps.push({ kind: 'blaze', look: 'wall', id: 'w' + x, from: 'kael', x, z: 0, t: 0, life: 9, every: 9, next: 9, dmg: 0, area: { x, z: 0, facing: 0, length: 1, width: 1 } });
  g.run(3, { pinned: true }, () => (g.duel.do('attack', 0), g.count('gush') && 'stop'));
  assert(g.count('gush') === 1 && g.duel.traps.length === 1 && g.seen('stagger')[0]?.why === 'blown');
}
{
  // 大招：八條殘焰依序劃過，最後一條之後中央落下。線與線之間有站得住的地方。
  const z = trial('kael', 'zenith', { x: 0, z: 30 });
  assert.equal(z.count('streak'), 8);
  near(z.rel('streak'), Array.from({ length: 8 }, (_, k) => 54 + 15 * k));
  near(z.rel('vanish'), [36]);
  near(z.rel('threads'), [206]);
  let safe = 0,
    tried = 0;
  for (let x = -13; x <= 13; x += 3.7)
    for (let y = -13; y <= 13; y += 3.7) {
      if (hypot(x, y) > 14 || hypot(x, y) < 4.6) continue;
      tried++;
      safe += trial('kael', 'zenith', { x, z: y }, stay({ x, z: y })).count('hurt') === 0;
    }
  assert(safe / tried > 0.3 && safe / tried < 0.85, `殘焰之間 ${safe}/${tried} 處站得住`);
  assert(trial('kael', 'zenith', { x: 1, z: 1 }, stay({ x: 1, z: 1 })).count('hurt') >= 1);
  const w = trial('kael', 'zenith', { x: 0, z: 3 }, (t, s) => void (s < F(34) && t.duel.do('attack', PI)));
  assert(w.count('hit') === 0, '霸體期間砍得動');
}
// 總閥沒關，凱爾薩斯在天上盤旋，碰不到也鎖定不了。關上才俯衝下來，倒下就不再出現。
{
  const t = table([one('kael', 2)]);
  t.duel.hero.armed = true;
  t.duel.do('attack', 0);
  t.run(1);
  assert(t.foe.state === 'bound' && t.count('hit') === 0 && !t.duel.do('lock'));
  t.duel.shut();
  t.run(kilns.kael.entry + 0.2);
  assert(t.count('sealed') === 1 && t.count('rise') === 1 && t.foe.state === 'chase');
  Object.assign(t.foe, { hp: 1, x: t.at.x, z: t.at.z + 1.8, state: 'stagger', t: -9, hold: 0 });
  t.run(1.5, {}, () => (t.duel.do('attack', 0), t.count('kill') && 'stop'));
  assert(t.seen('kill')[0]?.items.length === 2);
  t.at.z = 200;
  t.run(120);
  assert.equal(t.foe.state, 'dead');
}

// 自動玩家：看預警躲、偶爾彈反、趁破綻出劍技。
function play(kind, seed) {
  const duel = createDuel({ level: 59, rules, camp: [one(kind, 0)], roll: dice(seed * 733) }),
    luck = dice(seed * 91),
    at = { x: 0, z: kind === 'kael' ? 14 : 9 },
    q = duel.foes[0];
  duel.kiln.shut = true;
  duel.hero.cloak = true;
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
    if (m && plan !== m) ((plan = m), (mood = luck()));
    if (!m) omens = [];
    omens = omens.filter((o) => o.until > time);
    // 站在預警裡就往外走，快來不及才閃。
    const risk = [...omens.filter((o) => within(o.area, at.x, at.z)), ...duel.traps.filter((t) => t.kind === 'blaze' && within(t.area, at.x, at.z)).map((t) => ({ area: t.area, until: time + 9 }))].sort((a, b) => a.until - b.until)[0],
      left = risk ? risk.until - time : 9;
    let go = q.up || m?.plan.last ? null : d > 2.6 ? way : null;
    if (risk && mood < 0.9) {
      const ways = Array.from({ length: 12 }, (_, k) => way + (k * PI) / 6),
        out = ways.map((a) => [a, [0.8, 1.6, 2.4, 3.4, 5].find((s) => !within(risk.area, at.x + sin(a) * s, at.z + cos(a) * s)) ?? 9]).sort((a, b) => a[1] - b[1])[0];
      go = out[0];
      const swing = m?.plan.beats.find((b) => b.key === risk.key && b.do === 'blow' && b.blade && !(b.just < 0));
      if (mood < 0.25 && swing) {
        if (left < 0.09) duel.do('guard', true);
      } else if (left < 0.2 && !hero.act) duel.do('dodge', go);
    }
    if (hero.guard && !risk) duel.do('guard', false);
    const ripe = q.state === 'stagger' || (m && m.plan.open && q.t > m.plan.open[0]);
    if (!risk && d < 3 && !q.up && !hero.act && !hero.guard && m?.plan.id !== 'ratchet') ripe ? duel.do('skill', way, 'horizontal_square') : !m && duel.do('attack', way);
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
// 熱只在斷層裡面，隔壁兩片花海和城裡都不熱。峽道上不放擋路的岩堆。
for (let r = heat.from + 5; r < 1450; r += 25) {
  assert(inHeat(worldPoint(3, 0, r)), 'r ' + r);
  for (const a of [2.5, 3.5]) assert(!inHeat({ x: r * sin(a * step), z: -r * cos(a * step) }), '花海也在發燙 ' + r);
}
// 關閥的地方離降落點二十幾公尺，鎖定要撐得住，鏡頭才轉得過去。
assert(Math.hypot(valve.x - court.x, valve.z - court.z) < 34, '閥門離空地太遠，鎖不住');
const results = ['kael', 'stag'].flatMap((k) => Array.from({ length: 10 }, (_, i) => play(k, i + 1)));
if (process.argv.includes('--show')) console.table(results);
const won = (k) => results.filter((r) => r.kind === k && !r.dead && r.left === 0);
assert(won('kael').length >= 6 && results.filter((r) => r.kind === 'kael').every((r) => r.low < 0.6), '自動玩家的勝負不合理：' + JSON.stringify(results.slice(0, 10)));
assert(won('kael').every((r) => r.time > 75 && r.time < 420), JSON.stringify(won('kael')));
assert(won('stag').length >= 7 && won('stag').every((r) => r.time < 150), JSON.stringify(results.slice(10)));
for (const k of ['jarred', 'drawn', 'scorched']) assert(ailments[k].name && ailments[k].glyph);
assert(chords.length === 8 && oven.r > court.radius && furnace.length === 3 && wrap(7) < PI);
console.log(`減壓古窯：峽道 ${covers.length} 處掩體、凱爾薩斯 ${kilns.kael.moves.length} 招、鹿神 ${kilns.stag.moves.length} 招，自動玩家 ${won('kael').length}/10、${won('stag').length}/10 場打贏 PASS`);
