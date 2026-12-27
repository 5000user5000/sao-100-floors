// 人物、對話和第一個任務的檢查。無需瀏覽器，任務紀錄用記憶體裡的替身。
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { memoryAdapter, openSave } from '../../shared/aincrad-save/save.js';
import { createQuestLog } from '../../shared/quest-log/quest-log.js';
import { createInteractTargets } from '../../shared/interact/target.js';
import { gate, point, step } from './layout.js';
import { createGround, lead, townSolids, zoneOf } from './walk.js';
import { owesAct, recordAct } from './passage.js';
import { payBill, shortOf, takeLoot } from './purse.js';
import { expToNext } from './duel-plan.js';
import { FLOOR, OIL, QUEST, bearing, bill, everyScene, gifts, goals, people, quests, sceneOf, spots, stageOf } from './story.js';

const { hypot, sin, cos, PI } = Math;
const solids = townSolids(),
  ground = createGround({ footing: () => 0, solids });

// 站位：在城裡，不陷進牆或攤位，面前兩公尺站得了人，模型檔都在。
for (const p of spots.values()) {
  assert.equal(zoneOf(p), 'city', p.id);
  const others = createGround({ footing: () => 0, solids: solids.filter((o) => hypot(o.x - p.x, o.z - p.z) > 1e-6) });
  assert(others.free(p.x, p.z), p.id + ' 站在障礙裡');
  assert(!ground.free(p.x, p.z), p.id + ' 可以直接穿過去');
  if (p.id === 'telescope') continue;
  assert(ground.free(p.x + 1.8 * sin(p.yaw), p.z + 1.8 * cos(p.yaw)), p.id + ' 面前站不下人');
}
for (const p of people) assert(existsSync(new URL(p.model, import.meta.url)), p.model);

// 不用傳送，從廣場沿街走得到每一處互動距離以內。
function travel(p, to, stop) {
  for (let n = 0; n < 12000; n++) {
    const d = hypot(to.x - p.x, to.z - p.z);
    if (d < stop) return p;
    const q = ground.move(p, ((to.x - p.x) / d) * 0.15, ((to.z - p.z) / d) * 0.15);
    if (hypot(q.x - p.x, q.z - p.z) < 0.004) return null;
    p = q;
  }
  return null;
}
const street = (i, r, x = 0) => {
  const [e, , s] = point(i * step, r, x, 0);
  return { x: e, z: s };
};
const routes = {
  hazel: [street(1, 100)],
  corin: [street(1, 100)],
  selena: [{ x: -4, z: -22 }],
  marla: [street(3, 60, 8), street(3, 150, 7)],
  luna: [street(1, 100), street(1, 360, 7)],
  telescope: [street(1, 100), street(1, gate - 20, 7)],
  val: [street(1, 100), street(1, gate - 20, 7)],
  desk: [street(2, 60, 7), street(2, gate - 60, 7)],
  alden: [street(2, 60, 7), street(2, gate - 60, 7)],
};
for (const [id, stops] of Object.entries(routes)) {
  let p = ground.settle({ x: 0, z: 11.5 });
  // 繞開廣場正中的傳送門。
  for (const to of [{ x: 9 * Math.sign(stops[0].x || 1), z: 6 }, ...stops]) p = p && travel(p, to, 1.5);
  assert(p && travel(p, spots.get(id), 2.5), '走不到 ' + id);
}

// 對話：每一段都有中英文，選項指得到，做得到的事只有接任務和各步驟，也都走得出來。
const steps = [...quests.values()].flatMap((q) => q.steps),
  deeds = ['accept', 'accept-oil', ...steps.map((s) => s.id)],
  stages = [...Object.keys(goals), 'ready', 'filled', 'oiled'];
const pair = (t, where) => assert(t.length === 2 && t.every((s) => typeof s === 'string' && s.trim()), where);
let lines = 0;
for (const [id, own] of Object.entries(everyScene)) {
  assert(spots.has(id), id);
  pair(spots.get(id).name, id);
  for (const [stage, nodes] of Object.entries(own)) {
    assert(['any', ...Object.keys(goals)].includes(stage), id + ' ' + stage);
    const seen = new Set(['start']);
    for (const name of seen) {
      const node = nodes[name];
      assert(node?.lines.length, `${id}.${stage}.${name}`);
      for (const t of node.lines) {
        pair(t, `${id}.${stage}.${name}`);
        assert(!/魔法|附魔|magic/i.test(t.join()), '本層沒有魔法');
        lines++;
      }
      for (const c of node.choices ?? []) {
        pair(c.text, id);
        for (const d of c.do ?? []) assert(deeds.includes(d), d);
        if (c.to) seen.add(c.to);
      }
    }
    assert.equal(seen.size, Object.keys(nodes).length, `${id}.${stage} 有走不到的段落`);
  }
}
for (const id of spots.keys()) for (const stage of stages) assert(sceneOf(id, stage).start, id + ' ' + stage);

// 任務：照順序走，跳步無效，重開續做，獎勵只有一份，壞掉的紀錄不覆寫。
const box = new Map(),
  storage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) },
  open = () => createQuestLog({ quests, storage });
let log = open();
assert.equal(stageOf(log), 'new');
assert.equal((await log.advance(FLOOR, QUEST, 'see-five-marks')).ok, false, '沒接任務也能前進');
assert.equal(box.size, 0, '還沒接任務就寫了紀錄');
assert((await log.accept(FLOOR, QUEST)).ok);
assert.equal((await log.advance(FLOOR, QUEST, 'take-blueprint')).ok, false, '跳過了前面的步驟');
for (const id of ['hear-corin', 'see-five-marks', 'ask-val']) {
  assert.equal(stageOf(log), id);
  assert(!owesAct({ world_flags: { flag_f043_arrived: true } }, id), '還沒到幕末就要發東西');
  assert((await log.advance(FLOOR, QUEST, id)).ok);
  log = open();
}
assert.equal(stageOf(log), 'take-blueprint');
assert((await log.advance(FLOOR, QUEST, 'take-blueprint')).ok);
assert.equal(stageOf(log), 'ready');
const twin = open(),
  prizes = await Promise.all([log.claim(FLOOR, QUEST), twin.claim(FLOOR, QUEST), log.claim(FLOOR, QUEST)]);
assert.deepEqual(prizes.filter(Boolean).map((p) => p.id), ['key_f043_five_realm_blueprint']);
assert.equal(stageOf(open()), 'done');
// 第二件事：第一幕走完才接得到，剪娘那一步靠戰利品推進，付完帳才算完成。
assert((await log.accept(FLOOR, OIL)).ok);
assert.equal(stageOf(log), 'cut-shears');
assert.equal((await log.advance(FLOOR, OIL, 'fill-flask')).ok, false, '沒打剪娘就能灌油');
assert((await log.advance(FLOOR, OIL, 'cut-shears')).ok);
log = open();
assert.equal(stageOf(log), 'fill-flask');
assert((await log.advance(FLOOR, OIL, 'fill-flask')).ok);
assert.equal(stageOf(log), 'filled');
assert(await log.claim(FLOOR, OIL));
assert.equal(await log.claim(FLOOR, OIL), null);
assert.equal(stageOf(open()), 'oiled');
const [key] = box.keys();
box.set(key, '{');
log = open();
await log.accept(FLOOR, QUEST);
assert.equal(box.get(key), '{');
assert(log.warning);
// 直達網址只在記憶體裡走。
const guest = createQuestLog({ quests, memoryOnly: true, storage: { getItem: assert.fail, setItem: assert.fail } });
await guest.accept(FLOOR, QUEST);
assert.equal(stageOf(guest), 'hear-corin');

// 每一步的指引都指向說得出那一步的人或物，那一步也只有一處做得到。
for (const { id } of steps) {
  // 打怪的一步不在對話裡完成。
  if (goals[id].place) {
    assert.equal(zoneOf(goals[id].place), 'F06', id);
    continue;
  }
  const doers = [...spots.keys()].filter((who) => Object.values(sceneOf(who, id)).some((n) => n.choices?.some((c) => c.do?.includes(id))));
  assert.deepEqual(doers, [goals[id].at], id);
}
const oilers = [...spots.keys()].filter((who) => Object.values(sceneOf(who, 'done')).some((n) => n.choices?.some((c) => c.do?.[0] === 'accept-oil')));
assert.deepEqual(oilers, [goals.done.at]);
// 隔著城牆時先指向木門，走到門口才指向花海。回程也一樣。
{
  const shears = goals['cut-shears'].place,
    marla = spots.get('marla'),
    gateway = lead(marla, shears);
  assert(gateway !== shears && hypot(gateway.x - point(2 * step, gate)[0], gateway.z - point(2 * step, gate)[2]) < 6);
  assert.equal(lead(gateway, shears), shears);
  assert(lead(shears, marla) !== marla);
}
const givers = [...spots.keys()].filter((who) => Object.values(sceneOf(who, 'new')).some((n) => n.choices?.some((c) => c.do?.[0] === 'accept')));
assert.deepEqual(givers.sort(), ['corin', 'hazel']);

// 幕末：旗標和兩件東西進共用存檔，只給一次，別的資料不動，之後被劇情收走也不補。
const save = openSave({ floor: FLOOR, adapter: memoryAdapter(), legacy: null });
await save.patch((w) => w.setWorld({ viewer: { last: 'C01' } }));
const before = (await save.load()).doc;
assert(!owesAct(before, 'new') && !owesAct(null, 'done') && owesAct(before, 'hear-corin') && owesAct(before, 'done'));
await save.patch((w) => recordAct(w, 'new', gifts));
assert.deepEqual((await save.load()).doc.world_flags, before.world_flags);
await save.patch((w) => recordAct(w, 'hear-corin', gifts));
let { doc } = await save.load();
assert.equal(doc.world_flags.flag_f043_arrived, true);
assert(!('flag_f043_story_act1' in doc.world_flags) && !doc.key_items.length && owesAct(doc, 'done'));
for (let i = 0; i < 2; i++) assert((await save.patch((w) => recordAct(w, 'done', gifts))).ok);
({ doc } = await save.load());
assert.equal(doc.world_flags.flag_f043_story_act1, true);
assert(!owesAct(doc, 'done'));
assert.deepEqual(doc.key_items.map((k) => k.item_id), ['key_f043_five_realm_blueprint']);
const oil = doc.inventory.items.filter((i) => i.item_id === 'gear_f043_root_oil');
assert.equal(oil.length, 1);
assert(oil[0].key_item && oil[0].indestructible && oil[0].category === 'equipment' && oil[0].qty === 1);
for (const k of ['player', 'progression', 'floor043_world']) assert.deepEqual(doc[k], before[k], k + ' 被改動');
await save.patch((w) => w.removeKeyItem('gear_f043_root_oil', { reason: '測試' }));
await save.patch((w) => recordAct(w, 'done', gifts));
assert(!(await save.load()).doc.inventory.items.some((i) => i.item_id === 'gear_f043_root_oil'));
// 戰利品和帳單：一次寫完，不夠就整筆不動，灌過不再收錢，升級時多的經驗留到下一級。
{
  const before = (await save.load()).doc,
    { level } = before.player;
  const lack = await save.patch(payBill);
  assert(!lack.ok, '沒有材料也能付帳');
  assert.deepEqual((await save.load()).doc.player, before.player);
  const over = 25,
    gain = { exp: expToNext(level) + over, col: 420, items: [{ id: 'mat_f043_crimson_blade', qty: 2 }, { id: 'mat_f043_tung_oil', qty: 1 }] };
  assert((await save.patch((w) => takeLoot(w, gain))).ok);
  const rich = (await save.load()).doc;
  assert.equal(rich.player.level, level + 1);
  assert.equal(rich.player.exp, over);
  assert(rich.player.hp_max > before.player.hp_max);
  const have = (d) => (id) => d.inventory.items.filter((o) => o.item_id === id).reduce((n, o) => n + o.qty, 0);
  assert.equal(shortOf(have(rich), rich.player.col), null);
  assert.equal(shortOf(have(rich), bill.col - 1), 'col');
  for (let i = 0; i < 2; i++) assert((await save.patch(payBill)).ok);
  const paid = (await save.load()).doc;
  assert.equal(paid.player.col, rich.player.col - bill.col);
  for (const id of Object.keys(bill.items)) assert.equal(have(paid)(id), 0);
  assert.equal(paid.world_flags.flag_f043_root_oil_filled, true);
}
save.close();

// 每個互動點各自分得開，提示哪個就啟動哪個。
for (const p of spots.values()) {
  let used = null;
  const pick = createInteractTargets({ range: 2.6 });
  pick.update([...spots.values()].map((s) => ({ id: s.id, distance: hypot(s.x - p.x, s.z - p.z - 1.5), use: () => (used = s.id) })));
  assert.equal(pick.getInteractTarget(), p.id);
  assert.equal(pick.dispatch({ id: 'world.interact', target: 'other' }), 'rejected');
  pick.dispatch({ id: 'world.interact', target: p.id });
  assert.equal(used, p.id);
}
// 指引箭頭：正前方為零，右手邊為正，跟著鏡頭轉。
const near = (a, b) => assert(Math.abs(a - b) < 1e-9, a + ' ' + b);
near(bearing({ x: 0, z: 0 }, { x: 0, z: -5 }, 0), 0);
near(bearing({ x: 0, z: 0 }, { x: 5, z: 0 }, 0), PI / 2);
near(bearing({ x: 0, z: 0 }, { x: -5, z: 0 }, PI / 2), 0);
console.log(`PASS ${people.length} people, ${spots.size} reachable spots, ${lines} lines, quest order, resume, single reward, save handover`);
