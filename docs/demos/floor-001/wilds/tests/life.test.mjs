// 血、藥水、坐下、倒下。數字照 Cardinal 的表（play/life-table.js），配假的身體。執行：node --test tests/*.test.mjs
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, WALK, near, open } from './life-stand.js';

const { shownLife } = await import('../fight/moves.js');
const { FALL, FIRES: FIRE, MENDS, POTION, sendsBack } = await import('../play/life-table.js');
const { FIRES, fireNear } = await import('../terrain/campfires.js');
const { STOP_AT, SPOTS, distanceToRoad, groundHeight } = await import('../terrain/land.js');
const { trunksNear } = await import('../terrain/planting.js');
const { Foe } = await import('../beasts/foe.js');
const { distance } = await import('../lib/math.js');
const { LowLife, LINE } = await import('../play/low-life.js');
const { Fireside } = await import('../play/fireside.js');
const { HINO, NOBODY, FALLS } = await import('../play/rest-words.js');
const { RESIDENTS } = await import('../legs/meadow/residents.js');

test('野外：挨打 8 秒後每秒回 2%，到六成；比六成多的不會掉；正在打就不回', () => {
  const p = open();
  p.hit(70).run(7.9);
  assert.equal(p.player.life, 30);
  p.run(5.1);
  near(p.player.life, 40, 0.3, '第 13 秒');
  assert.ok(p.player.isMending);
  p.run(20);
  assert.equal(p.player.life, 60);
  assert.ok(!p.player.isMending);
  const more = open();
  more.hit(20).run(40);
  assert.equal(more.player.life, 80);
  const busy = open({ isFighting: () => true });
  busy.hit(70).run(20);
  assert.equal(busy.player.life, 30);
});

test('在旅店住過：走路也回到八成', () => {
  const p = open();
  p.player.isRested = true;
  p.hit(70).run(40);
  assert.equal(p.player.life, 80);
});

test('住了一晚：馬上全滿；倒著的時候不算', () => {
  const p = open();
  p.hit(70);
  p.player.rested();
  assert.equal(p.player.life, 100);
  p.hit(200).player.rested();
  assert.equal(p.player.life, 0);
});

test('坐在地上：3 秒後每秒 3%，到八成；旁邊有人也坐著是 4.5%；一走就起來', () => {
  const run = company => {
    const p = open({ hasCompany: () => company });
    p.hit(70).run(0.5);
    assert.ok(p.deeds.sit());
    p.run(3 - 0.5);
    const from = p.player.life;
    p.run(4);
    return { p, rate: (p.player.life - from) / 4 };
  };
  near(run(false).rate, 3, 0.05, '一個人');
  near(run(true).rate, 4.5, 0.05, '兩個人');
  const { p } = run(false);
  p.run(30);
  assert.equal(p.player.life, 80);
  p.run(0.3, WALK);
  assert.deepEqual([p.player.seat, p.deeds.isResting], [null, false]);
});

test('坐著的時候挨打就站起來；正在打的時候坐不下', () => {
  const p = open();
  p.deeds.sit();
  p.hit(10).run(0.1);
  assert.equal(p.player.seat, null);
  p.deeds.canSit = () => false;
  assert.equal(p.deeds.sit(), false);
});

test('火堆旁坐下：每秒 10%，全滿；站著烤火不算；說一次「坐到火堆旁了」', () => {
  const [fire] = FIRES;
  const beside = { x: fire.x + 1.8, y: fire.y };
  const p = open();
  const sat = [];
  p.deeds.onFire = one => sat.push(one);
  p.hit(70);
  Object.assign(p.player, beside);
  p.run(4);
  assert.equal(p.player.life, 30);
  p.sitAt(beside).run(4);
  near(p.player.life, 70, 1, '4 秒');
  p.run(4);
  assert.equal(p.player.life, 100);
  assert.deepEqual(sat, [fire]);
  assert.ok(FIRE.sits > 1.8);
});

test('血少了站著：有「坐下休息」；怪就在旁邊、火堆就在附近時不說，走近了是「坐在火堆旁」', () => {
  const [fire] = FIRES;
  const offerAt = (x, y) => {
    const p = open();
    Object.assign(p.player, { x, y, life: 40, speed: 0 });
    p.run(0.1);
    return p.deeds.offer?.text ?? null;
  };
  const { player } = open();
  assert.equal(offerAt(player.x, player.y), '坐下休息');
  const p = open();
  p.player.life = 40;
  p.deeds.hasFoeNear = () => true;
  p.run(0.1);
  assert.equal(p.deeds.offer, null, '上課的那兩頭就在眼前');
  assert.ok(p.deeds.sit(), '按 X 還是坐得下');
  assert.equal(offerAt(fire.x + 6 * fire.ty, fire.y - 6 * fire.tx), null);
  assert.equal(offerAt(fire.x + 2.5, fire.y), '坐在火堆旁');
});

test('村子裡走著也回滿；里程石那種路邊的小地方照野外', () => {
  const town = open({ along: 5, right: 0 });
  town.player.life = 30;
  town.run(4);
  assert.ok(town.player.inTown);
  near(town.player.life, 50, 0.4, '城門口 4 秒');
  const stone = open({ along: STOP_AT.milestone, right: 3 });
  stone.player.life = 30;
  stone.run(60);
  assert.deepEqual([stone.player.isSafe, stone.player.inTown, stone.player.life], [true, false, 60]);
});

test('藥水：1.5 秒喝完，5 秒慢慢回 200；喝的時候走路減半；20 秒後才能再喝；自己的兩瓶', () => {
  const p = open();
  p.hit(50).run(1);
  assert.ok(p.potion.drink());
  assert.ok(p.fight.isSheathed);
  p.run(1.45, WALK);
  assert.equal(p.player.pose, 'drink');
  near(p.player.speed, 2.55 / 2, 0.05, '走多快');
  assert.equal(p.potion.left, 2, '還沒喝完');
  p.run(0.1);
  assert.deepEqual([p.potion.left, p.done], [1, [true]]);
  p.run(2.5);
  near(shownLife(p.player.life), shownLife(50) + 100, 5, '一半');
  assert.equal(p.potion.drink(), false, '20 秒內');
  p.run(2.6);
  near(shownLife(p.player.life), shownLife(50) + 200, 3, '五秒後');
  p.run(12);
  assert.equal(p.potion.drink(), false);
  p.run(3);
  assert.ok(p.potion.drink());
  p.run(25);
  assert.deepEqual([p.potion.left, p.potion.drink()], [0, false]);
  p.potion.refill();
  assert.equal(p.potion.left, POTION.own);
});

test('藥水：挨打、閃避就斷，瓶子還在，馬上可以再喝；血滿了、手上有事不能喝', () => {
  const p = open();
  assert.equal(p.potion.drink(), false, '血是滿的');
  p.hit(40).run(1);
  p.potion.drink();
  p.run(0.8).hit(5).run(0.1);
  assert.deepEqual([p.potion.isDrinking, p.player.isDrinking, p.potion.left], [false, false, 2]);
  assert.ok(p.potion.drink());
  p.run(0.8);
  p.fight.slide = {};
  p.run(0.1);
  assert.deepEqual([p.potion.isDrinking, p.potion.left], [false, 2]);
  assert.equal(p.potion.drink(), false, '正在閃');
  assert.deepEqual(p.player.heals, []);
});

test('世界記帳：喝完才問；扣到了才回血，多晚都算；沒扣到不回血、不用等；等的時候不擋路、不能再喝', () => {
  const p = open();
  const asked = [];
  p.potion.world = { left: 2, heals: 200, ask: n => asked.push(n) };
  p.hit(50).run(1);
  p.potion.drink();
  p.run(1.6);
  assert.deepEqual([asked, p.potion.left, p.player.life, p.player.heals], [[1], 1, 50, []]);
  p.run(30, WALK);
  assert.ok(p.player.speed > 2);
  assert.equal(p.potion.drink(), false, '還在等');
  const before = p.player.life;
  p.potion.world = { ...p.potion.world, left: 1 }; // 世界先說剩一瓶，再說扣到了
  assert.equal(p.potion.left, 1);
  p.potion.answer(1, true);
  p.potion.answer(1, true); // 重複的不算
  p.run(5.1);
  assert.ok(p.player.life >= Math.min(100, before + 32));
  p.player.life = 50;
  assert.ok(p.potion.drink());
  p.run(1.6);
  p.potion.answer(2, false);
  assert.deepEqual([asked, p.player.heals, p.potion.left, p.potion.rest, p.done.at(-1)], [[1, 2], [], 1, 0, false]);
  p.potion.world.left = 0;
  assert.equal(p.potion.drink(), false);
});

test('第一瓶的回答很晚才來，馬上又喝第二瓶：兩瓶都算滿，各回各的', () => {
  const p = open({ isFighting: () => true });
  p.potion.world = { left: 2, heals: 200, ask() {} };
  p.hit(85).run(1);
  p.potion.drink();
  p.run(25);
  assert.deepEqual([p.potion.rest, p.potion.state.waits], [0, true], '冷卻完了還在等：鈕要看得出來');
  p.potion.answer(1, true);
  assert.equal(p.potion.state.waits, false);
  assert.ok(p.potion.drink());
  p.run(1.6);
  p.potion.answer(2, true);
  p.run(2);
  const rate = p.player.heals.reduce((sum, { rate }) => sum + rate, 0);
  near(rate, (2 * 200) / 615 / 5 * 100, 0.1, '兩瓶一起回');
  p.run(6);
  near(p.player.life, 15 + (400 / 615) * 100, 0.5, '兩瓶');
});

test('倒下：原地坐起來，剩三成；躺著和剛起來的時候打不到；五分鐘內第二次送回安全的地方，血是滿的', () => {
  const p = open({ along: 1500 });
  p.hit(120);
  assert.deepEqual([p.player.isDown, p.falls], [true, [[null, '野豬']]]);
  p.hit(50).run(1);
  assert.equal(p.player.figure.shown, 'fallen');
  p.player.sitUp();
  assert.ok(p.deeds.sit());
  assert.equal(p.player.life, FALL.keeps);
  p.hit(50);
  assert.equal(p.player.life, FALL.keeps, '十秒內誰都打不到');
  p.run(1);
  assert.ok(p.deeds.isResting && p.player.seat, '一直坐著，等人推搖桿');
  p.run(FALL.peace + 0.1, WALK);
  p.hit(200);
  assert.equal(p.falls[1][0].id, 'milestone');
  p.player.wakeUp(p.falls[1][0]);
  assert.equal(p.player.life, 100);
  const later = open();
  later.hit(120).player.sitUp();
  later.run(11);
  later.player.fellAt -= FALL.again;
  later.hit(120);
  assert.equal(later.falls[1][0], null, '隔了五分鐘');
});

test('倒下的樣子看得完：躺平以後至少再一秒，才坐起來或轉黑', () => {
  for (const seconds of [FALL.lies, FALL.taken]) assert.ok(seconds >= FALL.drops + 1 && seconds > FALL.dims);
});

test('塔前的夜裡，倒一次就送回去', () => {
  assert.deepEqual([sendsBack('tower-road', 1), sendsBack('tower-road', 0), sendsBack('meadow', 1)], ['mender', null, null]);
  assert.equal(open({ fallsHard: () => 'kiln' }).hit(200).falls[0][0].id, 'kiln');
});

test('倒下以後，怪消氣、退到 25 公尺外；十秒過了才恢復', () => {
  const foe = Object.assign(new Foe({ kind: 'boar', name: '野豬', life: 100, tall: 1, comesBack: 9, angryFor: 20 }), { calmDown() {}, flinch() {}, x: 1, y: 0, anger: 9 });
  const player = { x: 0, y: 0, isDown: true, truceFor: 0 };
  assert.ok(Math.abs(foe.backOff(player).heading) < 0.01);
  assert.equal(foe.anger, 0);
  Object.assign(player, { isDown: false, truceFor: 5 });
  assert.ok(Math.abs(foe.backOff(player, x => x < 3).heading) > 0.9, '前面有牆就往旁邊');
  foe.x = FALL.clears + 1;
  const looks = foe.backOff(player);
  assert.deepEqual([looks.speed, looks.pose], [0, 'look'], '退夠了就回頭看著');
  assert.ok(Math.abs(Math.abs(looks.heading) - Math.PI) < 0.01);
  const bystander = Object.assign(new Foe({ kind: 'boar', name: '野豬', life: 100, tall: 1, comesBack: 9, angryFor: 20 }), { x: 60, y: 0 });
  assert.equal(bystander.backOff(player), null, '本來就遠的照做自己的事');
  Object.assign(foe, { x: 1 });
  player.truceFor = 0;
  assert.equal(foe.backOff(player), null);
});

test('打倒過的怪回來：不在人眼前，也不在 45 公尺內', () => {
  const foe = Object.assign(new Foe({ kind: 'boar', name: '野豬', life: 100, tall: 1, comesBack: 9, angryFor: 20 }), { x: 80, y: 0, isGone: true, backIn: 0 });
  assert.equal(foe.stayAway(0.1, { x: 0, y: 0, sees: () => true }), true);
  assert.equal(foe.stayAway(0.1, { x: 50, y: 0, sees: () => false }), true);
  assert.equal(foe.stayAway(0.1, { x: 0, y: 0, sees: () => false }), false);
});

test('草原的火堆：在里程石旁邊、路外、平的、沒有樹', () => {
  const [fire] = FIRES;
  assert.ok(distance(fire, SPOTS.milestone) < 20);
  assert.ok(distanceToRoad(fire.x, fire.y) > 5.5);
  assert.ok(!trunksNear(fire.x, fire.y).some(trunk => distance(trunk, fire) < 3));
  for (let i = 0; i < 8; i++) assert.ok(Math.abs(groundHeight(fire.x + 2 * Math.cos(i), fire.y + 2 * Math.sin(i)) - groundHeight(fire.x, fire.y)) < 0.5);
  assert.equal(fireNear({ x: fire.x + 1, y: fire.y }, 3), fire);
  assert.equal(fireNear({ x: fire.x + 9, y: fire.y }, 3), null);
  assert.equal(MENDS.fire.most, 100);
});

// ---- 火堆邊的話
function sitting({ knows = ['fire'] } = {}) {
  const kept = new Map();
  const storage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
  const known = new Set(knows);
  const clock = { day: '一' };
  const make = () => new Fireside({ learned: { has: code => known.has(code), add: code => known.add(code) }, storage: () => storage, day: () => clock.day });
  return { make, clock, known, fireside: make() };
}

test('日野：第一次坐下、倒下過才來、有人作伴、血是滿的、下雨、傍晚、夜裡，各說各的；同一天只說一次', () => {
  const { fireside, known, clock } = sitting({ knows: [] });
  const sit = (more = {}) => fireside.sits({ hasHost: true, ...more });
  assert.equal(sit(), HINO.firstSit);
  assert.ok(known.has('fire'));
  fireside.hasGrass = true;
  assert.equal(sit(), HINO.hasGrass);
  for (const when of ['hasCompany', 'isFull', 'isRaining', 'isEvening', 'isNight']) {
    assert.equal(sit({ [when]: true }), HINO[when]);
    assert.ok(HINO.rounds.includes(sit({ [when]: true })), `${when} 同一天第二次就說別的`);
  }
  assert.equal(fireside.leaves(), HINO.leaves);
  assert.equal(fireside.leaves(), null);
  clock.day = '二';
  assert.equal(sit({ isNight: true }), HINO.isNight, '隔天可以再說');
});

test('輪著說的：一輪九句不重複；同一天說完就安靜；隔天從頭；重新整理也記得', () => {
  const { fireside, make, clock } = sitting();
  const said = HINO.rounds.map(() => fireside.sits({ hasHost: true }));
  assert.equal(new Set(said).size, 9);
  assert.equal(fireside.sits({ hasHost: true }), null);
  assert.equal(make().sits({ hasHost: true }), null, '重新整理');
  clock.day = '二';
  assert.ok(HINO.rounds.includes(fireside.sits({ hasHost: true })));
  const half = sitting();
  const first = [1, 2, 3].map(() => half.fireside.sits({ hasHost: true }));
  half.clock.day = '二';
  const rest = [1, 2, 3, 4, 5, 6].map(() => half.fireside.sits({ hasHost: true }));
  assert.equal(new Set([...first, ...rest]).size, 9, '隔天接著昨天的那一輪');
});

test('沒有人的火堆用旁白，三句輪著', () => {
  const { fireside } = sitting();
  assert.deepEqual(NOBODY.map(() => fireside.sits({ hasHost: false })).sort(), [...NOBODY].sort());
});

test('存不了的瀏覽器：這一頁照樣記得', () => {
  const broken = new Fireside({ learned: { has: () => true, add() {} }, storage: () => { throw new Error('不能存'); } });
  assert.notEqual(broken.sits({ hasHost: true }), broken.sits({ hasHost: true }));
});

test('日野一整天都在里程石的火堆旁，下雨也不走；離火、離圓木都不擠', () => {
  const hino = RESIDENTS.find(({ id }) => id === 'hino');
  assert.equal(hino.plan.length, 1);
  const { at } = hino.plan[0];
  assert.ok(hino.staysOut && distance(at, FIRES[0]) > 1.4 && distance(at, FIRES[0]) < FIRE.sits);
  assert.ok(Math.abs(Math.atan2(FIRES[0].y - at.y, FIRES[0].x - at.x) - at.heading) < 0.01, '臉朝火');
});

test('還沒放進去的東西、輸贏、別再惹牠：都不說', () => {
  const all = [HINO, NOBODY, FALLS].flatMap(one => Object.values(one).flat()).map(line => (typeof line === 'function' ? line('里程石') : line));
  for (const line of all) assert.doesNotMatch(line, /右邊坡上|拍身上的土|贏|輸|別再惹|暫代|◆/);
});

test('血低於一半：說一次；沒喝，下次再說一次，最多兩次；喝過就不說；記不住的舊外殼不說', () => {
  const make = ({ knows = [], canKeep = true, left = 2 } = {}) => {
    const known = new Set(knows);
    const said = [];
    const player = { life: 100 };
    let talking = false;
    const potion = { left };
    const low = new LowLife({ player, potion, key: '4', learned: { has: one => known.has(one), add: one => known.add(one) }, canKeep: () => canKeep, isTalking: () => talking, say: line => said.push(line) });
    const to = life => { player.life = life; low.update(); low.update(); return said.length; };
    return { low, player, potion, said, known, to, talk: on => (talking = on) };
  };
  const p = make();
  assert.equal(p.to(51), 0);
  assert.equal(p.to(49), 1);
  assert.equal(p.said[0], LINE('4'));
  assert.equal(p.said[0], '血少了。退開兩步，喝一瓶。（4）');
  assert.equal(p.to(20), 1, '還是同一次');
  p.to(60);
  assert.equal(p.to(40), 2);
  p.to(60);
  assert.equal(p.to(40), 2, '最多兩次');
  assert.equal(make({ knows: ['low', 'low2'] }).to(30), 0, '重新進來也記得');
  const drinks = make();
  drinks.low.drank();
  assert.equal(drinks.to(30), 0);
  assert.equal(make({ knows: ['drank'] }).to(30), 0);
  assert.equal(make({ canKeep: false }).to(30), 0);
  assert.equal(make({ left: 0 }).to(30), 0, '沒有瓶子就不提');
  const busy = make();
  busy.talk(true);
  assert.equal(busy.to(30), 0, '別人的話說完再說');
  busy.talk(false);
  assert.equal(busy.to(30), 1);
  const down = make();
  down.player.isDown = true;
  assert.equal(down.to(0), 0);
});

test('在旅店醒來：夜裡、早上、下午說的不一樣；米羅不在外面的時候不說', async () => {
  assert.match(readFileSync(new URL('../main.js', import.meta.url), 'utf8'), /later\(2, \(\) => \{\s*const line = wakeLine\(/); // 開口時才看幾點，不是剛進來那一刻
  const { wakeLine } = await import('../play/rest-words.js');
  assert.match(wakeLine('olga', 8, false), /^早。……你說什麼/);
  assert.match(wakeLine('olga', 15, false), /^醒了？……你說什麼/);
  assert.match(wakeLine('olga', 23, true), /^還早。/);
  assert.match(wakeLine('milo', 6.5, false), /^早！「不要」/);
  assert.match(wakeLine('milo', 14, false), /^醒了？「不要」/);
  for (const [hour, isNight] of [[19, false], [23, true], [3, true], [6.4, false]]) assert.equal(wakeLine('milo', hour, isNight), null);
  assert.equal(wakeLine('ninka', 8, false), null);
  for (const id of ['marthe', 'olga', 'kurt', 'bettina', 'milo']) assert.match(wakeLine(id, 13, false), /^醒了？/, id);
});

test('還沒擺好的東西（沒有座標）推不動人，也不會誤報撞到欄杆', () => {
  const said = [];
  const { player } = open({ solids: [{ radius: 0.85 }], walls: [{ x: 0, y: 0, tx: 1, ty: 0, length: 9, says: '從倒下的欄杆走過去。' }], onBlocked: text => said.push(text) });
  assert.ok(Number.isFinite(player.x) && Number.isFinite(player.y));
  assert.deepEqual(said, []);
});

test('面向前面、人往後走：步子倒著踏；往前走、平常轉身走都不是', () => {
  const steps = (forward, isFixed) => {
    const p = open();
    const { player } = p;
    const yaw = player.heading;
    for (let i = 0; i < 30; i++) {
      player.stance = isFixed ? { isFixed: true } : null;
      player.update(DT, { forward, right: 0 }, yaw);
    }
    return player.figure.about.backs;
  };
  assert.deepEqual([steps(-1, true), steps(1, true), steps(-1, false)], [true, false, false]);
});
