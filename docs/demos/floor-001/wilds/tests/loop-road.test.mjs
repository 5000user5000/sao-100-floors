// 出門那一圈：三堂課、炭車、看得到的劍（play/lessons.js、legs/meadow/loop-table.js、coal-cart.js）。執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import './load-map.js';

const THREE = `const it = () => new Proxy(function () {}, { get: (t, key) => (key === Symbol.toPrimitive ? () => 0 : key === 'then' ? undefined : it()), apply: () => it(), construct: () => it(), set: () => true }); export const SphereGeometry = it(), MeshBasicMaterial = it(), Vector3 = it(); export class Mesh { constructor() { this.visible = true; this.isMesh = true; this.position = { x: 0, y: 0, z: 0 }; this.scale = { setScalar() {} }; } clone() { return new Mesh(); } } export class Group { constructor() { this.children = []; this.visible = true; this.position = { set(x, y, z) { Object.assign(this, { x, y, z }); } }; this.rotation = { set() {} }; } add(...all) { this.children.push(...all); } }`;
const FAKES = {
  'people/sword-arm.js': 'export const swingAt = (key, share, more) => ({ key, share, ...more });',
  'beasts/boar-body.js': 'export class BoarBody { constructor() { this.mesh = { visible: false }; this.push = 0; } update() {} }',
  'beasts/horse-body.js': 'export class HorseBody { constructor() { this.mesh = { position: { set() {} }, rotation: {} }; } update() {} }',
  'beasts/fur.js': 'export const createFurMaterial = () => ({ material: {}, mud: { value: 0 }, setMud() {} });',
  'beasts/footing.js': 'export const groundUnder = () => null; export const standOnGround = () => {}; export const raiseDust = () => {}; export const throwSoil = () => {};',
  'play/hand-lamp.js': 'export const createLamp = () => ({ position: { set() {} } });',
  'people/person.js': 'export const looseSword = () => ({ visible: true, rotation: { set() {} }, position: { set() {} }, rotateZ() { return this; }, rotateX() { return this; } });',
  'places/cart-model.js': 'export const CART = { seat: 1.02, bed: 0.72, wheel: 0.52 }; export const buildCart = () => ({ body: [], wheel: [] }); export const seatOnCart = group => ({ x: group.position.x, y: -group.position.z, sits: {} });',
};
registerHooks({
  resolve(name, context, next) {
    if (name === 'three') return { url: `data:text/javascript,${encodeURIComponent(THREE)}`, shortCircuit: true };
    const found = next(name, context);
    const fake = Object.keys(FAKES).find(file => found.url.endsWith(`/${file}`));
    return fake ? { url: `data:text/javascript,${encodeURIComponent(FAKES[fake])}`, shortCircuit: true } : found;
  },
});
globalThis.matchMedia = () => ({ matches: false });
const { Fight } = await import('../fight/fight.js');
const { BoarHerds } = await import('../beasts/boars.js');
const { straysFrom } = await import('../beasts/strays.js');
const { STRAYS } = await import('../legs/meadow/boar-places.js');
const { CART, LESSON, LESSONS } = await import('../legs/meadow/loop-table.js');
const { CoalCart } = await import('../legs/meadow/coal-cart.js');
const { Learned } = await import('../play/learned.js');
const { Lessons } = await import('../play/lessons.js');
const { Counter, COUNTER } = await import('../legs/meadow/counter.js');
const { SWORDS, swordNamed } = await import('../people/swords.js');
const { ROAD_LENGTH, STOP_AT, distanceToRoad, pointOnRoad } = await import('../terrain/land.js');

const DT = 1 / 60;
const quality = { name: 'desktop', beasts: { simulateWithin: 500, visible: 14 }, shadows: null };

// 一個走在路上的新人。knows：外殼說他學過什麼，null 是還沒說
function walk({ knows = [], isTouch = false, isGuest = false } = {}) {
  const sent = [];
  const host = { learned: knows, keepLearned: code => sent.push(code) };
  const sound = { at() {} };
  const player = {
    x: 0, y: 0, along: 0, offRoad: 0, heading: 0, height: 0, speed: 0, life: 100, isSafe: false, isDown: false, seat: null, push: { x: 0, y: 0 }, stance: null,
    figure: { drawSword() {} }, nudge() {}, hurt(damage) { player.life -= damage; player.hits = (player.hits ?? 0) + 1; },
  };
  const herds = new BoarHerds({ scene: { add() {} }, quality, strays: straysFrom(STRAYS), puffs: {}, sound, hurtPlayer: (...hit) => fight.takes(...hit) });
  const effects = { slash() {}, burst() {}, shatter() {}, number() {} };
  const fight = new Fight({ player, fauna: { herds }, effects, sound, view: {}, canAct: () => true, hasSword: () => true, noSword() {} });
  const roam = {};
  const hud = { keep: text => (p.text = text), teach: text => p.praise.push(text) };
  const learned = new Learned(host);
  const lessons = new Lessons({ table: LESSONS, range: LESSON, herds, roam, fight, hud, learned, isTouch, keepsLoot: () => !isGuest });
  let clock = 0;
  const of = id => herds.boars.filter(boar => boar.home.lesson === id);
  const p = {
    host, sent, player, herds, fight, roam, lessons, of, text: null, praise: [],
    run(seconds, each) {
      for (let t = 0; t < seconds; t += DT) {
        clock += DT;
        each?.();
        if (fight.timeFor(DT) > 0) {
          fight.update(DT, { forward: 0, right: 0 }, player.heading);
          if (fight.slide) Object.assign(player, { x: player.x + player.stance.slide.x * DT, y: player.y + player.stance.slide.y * DT });
          herds.update(DT, {}, player, clock, false);
        }
        lessons.update(player, false);
      }
      return p;
    },
    // 站到第 along 公尺；beside：站在這頭旁邊幾公尺、面向牠
    at(along, right = 0) {
      Object.assign(player, pointOnRoad(along, right), { along });
      return p;
    },
    beside(boar, away = 1.9) {
      const { along } = LESSONS.find(({ id }) => id === boar.home.lesson).boars[0];
      return Object.assign(player, { x: boar.x - away, y: boar.y, heading: 0, along }) && p;
    },
  };
  return p;
}

test('課在哪：離路夠遠不擋人，一課一課往前，兩頭靠得夠近一刀掃得到', () => {
  const alongs = LESSONS.map(({ boars }) => boars[0].along);
  assert.deepEqual(alongs, [...alongs].sort((a, b) => a - b));
  for (const { x, y } of straysFrom(STRAYS)) assert.ok(distanceToRoad(x, y) > 7, '不擋路');
  const [a, b] = straysFrom(STRAYS).filter(({ lesson }) => lesson === 'sweep');
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 1 && Math.hypot(a.x - b.x, a.y - b.y) < 2.5);
  for (const { line, keys, touch } of LESSONS) for (const text of [keys, touch]) assert.ok([...`${line}（${text}）`].length <= 28, text);
  for (const { x, y } of straysFrom(STRAYS)) assert.ok(distanceToRoad(x, y) < LESSON.seen - 2, '走在路上就會看到那句話');
});

const textOf = (id, by = 'keys') => {
  const { line, [by]: hint } = LESSONS.find(one => one.id === id);
  return `${line}（${hint}）`;
};

test('第一課：三十公尺內才有一句話；打倒了說一句，就不再出現；牠不還手，但外殼看得到正在打', () => {
  const p = walk();
  const [boar] = p.at(40).run(DT).of('swing');
  p.beside(boar, 33).run(1);
  assert.deepEqual([p.text, boar.pose], [null, 'graze']);
  p.beside(boar, 28).run(0.2);
  assert.deepEqual([p.text, p.lessons.targets], [textOf('swing'), [boar]]);
  p.beside(boar).run(0.1);
  p.fight.do('basic');
  p.run(0.5);
  assert.deepEqual([p.text, p.sent], [textOf('swing'), []], '砍中一下還不算');
  assert.ok(boar.isAngry, '還是算打起來了：外殼照這個問伺服器掉什麼');
  p.run(8, () => p.fight.do('basic'));
  assert.deepEqual([p.sent, p.praise, p.player.life], [['swing'], [LESSONS[0].done], 100]);
  p.run(1);
  assert.equal(p.text, null);
});

test('沒登入的人拿不到皮：打倒了，不提皮', () => {
  const p = walk({ isGuest: true });
  const [boar] = p.at(40).run(DT).of('swing');
  p.beside(boar).run(9, () => p.fight.do('basic'));
  assert.deepEqual([p.sent, p.praise], [['swing'], ['打倒了。']]);
});

test('第二課：刨地才說；沒閃到，下一次刨地說「再看一次」，最多兩次；衝的時候閃開就會了', () => {
  const p = walk({ knows: ['swing'] });
  const [boar] = p.at(150).run(DT).of('dodge');
  p.beside(boar).run(0.5);
  assert.equal(p.text, null, '還沒惹牠');
  p.fight.do('basic');
  p.run(0.5); // 那一刀落完
  const heard = [];
  const listen = () => p.text !== heard.at(-1) && heard.push(p.text);
  p.run(30, () => {
    boar.anger = 20;
    listen();
  });
  assert.deepEqual(heard.filter(Boolean), [textOf('dodge'), LESSONS[1].again, LESSONS[1].again]);
  assert.ok(p.player.hits > 2 && !p.sent.includes('dodge'), '站著挨撞不算，也不會卡住');
  p.run(12, () => {
    boar.anger = 20;
    if (boar.mood !== 'charge' || boar.hasHit || p.sent.includes('dodge')) return;
    p.player.heading = Math.atan2(p.player.y - boar.y, p.player.x - boar.x) + Math.PI / 2;
    p.fight.do('dodge');
  });
  assert.ok(p.sent.includes('dodge') && p.praise.includes(LESSONS[1].done), '說滿兩次以後閃開，還是算');
});

// 惹牠，等牠衝到面前往旁邊閃。回傳那句話出來的時候牠在做什麼
function dodgeAside(p, boar) {
  let said = null;
  p.run(12, () => {
    boar.anger = 20;
    said ??= p.praise.length ? { mood: boar.mood, life: p.player.life, left: boar.moodSeconds, ahead: (p.player.x - boar.x) * Math.cos(boar.heading) + (p.player.y - boar.y) * Math.sin(boar.heading) } : null;
    if (said || boar.mood !== 'charge' || boar.hasHit || Math.hypot(boar.x - p.player.x, boar.y - p.player.y) > 2.6) return;
    p.player.heading = Math.atan2(p.player.y - boar.y, p.player.x - boar.x) + Math.PI / 2;
    p.fight.do('dodge');
  });
  return said;
}
test('第二課：牠從旁邊衝過去的那一刻就說「跟上去打」，不等牠停', () => {
  assert.equal(LESSONS[1].done, '牠停不下來。跟上去打。');
  const p = walk({ knows: ['swing'] });
  const [boar] = p.at(150).run(DT).of('dodge');
  p.beside(boar, 5).run(0.1);
  Object.assign(boar, { anger: 20, isStruck: true });
  const said = dodgeAside(p, boar);
  assert.deepEqual([said.mood, p.praise, said.life], ['charge', [LESSONS[1].done], 100]);
  assert.ok(said.left > 0.5, `離牠停下來還有 ${said.left} 秒`);
  assert.ok(said.ahead < 0 && said.ahead > -0.6, `剛過去 ${said.ahead}`);
});

test('第二課那一頭，第一次的破綻 2 秒，第二次起 1.4；別的野豬一直是 1.4；撞到人的那次不算用掉', () => {
  const lasts = (p, boar) => {
    for (let i = 0; i < 1200 && !boar.isOpen; i++) p.run(DT, () => (boar.anger = 20));
    assert.ok(boar.isOpen);
    let seconds = 0;
    while (boar.isOpen) p.run(DT / 2, () => ((boar.anger = 20), (seconds += DT)));
    return seconds;
  };
  const near = (a, b) => assert.ok(Math.abs(a - b) < 3 * DT, `${a} 應該是 ${b}`);
  const p = walk({ knows: ['swing'] });
  const [boar] = p.at(150).run(DT).of('dodge');
  p.beside(boar, 3).run(0.1);
  Object.assign(boar, { anger: 20, isStruck: true });
  for (let i = 0; i < 600 && !boar.isHalted; i++) p.run(DT, () => (boar.anger = 20)); // 先挨一下
  assert.ok(boar.isHalted);
  p.fight.takes = () => false; // 之後都沒打到
  near(lasts(p, boar), 2);
  near(lasts(p, boar), 1.4);
  const q = walk({ knows: ['swing'] });
  const [other] = q.at(300).run(DT).of('sweep');
  q.beside(other, 3).run(0.1);
  Object.assign(other, { anger: 20, isStruck: true });
  q.fight.takes = () => false;
  near(lasts(q, other), 1.4);
});

test('第二課：斜著閃，牠擦過身邊但沒受傷，也算閃開', () => {
  const p = walk({ knows: ['swing'] });
  const [boar] = p.at(150).run(DT).of('dodge');
  p.beside(boar).run(0.1);
  p.fight.do('basic');
  let touched = false;
  p.run(8, () => {
    if (p.sent.includes('dodge')) return;
    // 迎著牠斜斜滑過去：碰到的那一刻正好打不到
    if (boar.mood === 'charge' && Math.hypot(boar.x - p.player.x, boar.y - p.player.y) < 1.8 && !boar.hasHit) {
      p.player.heading = Math.atan2(boar.y - p.player.y, boar.x - p.player.x) + Math.PI + 0.5; // 沒按方向是往後跳，所以先背對
      p.fight.do('dodge');
    }
    touched ||= boar.hasHit && !boar.isHalted;
  });
  assert.ok(touched, '真的有碰到，不然這個測試沒有意義');
  assert.deepEqual([p.player.life, p.lessons.missed, p.sent], [100, 0, ['dodge']]);
});

test('第三課：劍技的鈕和那句話同時出現；一刀掃到兩頭才算；兩頭不會一起衝', () => {
  const p = walk({ knows: ['swing', 'dodge'] });
  const { along } = LESSONS[2].boars[0];
  const [one, two] = p.at(along - 30).run(DT).of('sweep');
  p.beside(one, 34);
  p.player.along = along - 34;
  p.run(0.1);
  assert.deepEqual([p.text, p.fight.knowsSkills, p.fight.do(0)], [null, false, false]);
  Object.assign(p.player, { x: (one.x + two.x) / 2 - 1.7, y: (one.y + two.y) / 2, heading: 0, along: along - 1 });
  p.run(0.1);
  assert.deepEqual([p.text, p.fight.knowsSkills], [textOf('sweep'), true]);
  p.fight.do(0);
  p.run(0.6);
  assert.deepEqual([p.text, p.sent, p.praise], [null, ['skills', 'sweep'], [LESSONS[2].done]]);
  let both = 0;
  p.run(20, () => (both += one.isComing && two.isComing ? 1 : 0));
  assert.equal(both, 0);
  assert.ok(p.player.hits > 0);
});

// 手機直拿沿路跑，鏡頭看著前面七公尺的路：左右各看得到 0.27 弧度
function isSeenUpright(at, along) {
  const [here, ahead] = [pointOnRoad(along), pointOnRoad(along + 7)];
  const way = Math.atan2(ahead.y - here.y, ahead.x - here.x);
  const lens = { x: here.x - Math.cos(way) * 5.2 + Math.sin(way) * 0.42, y: here.y - Math.sin(way) * 5.2 - Math.cos(way) * 0.42 };
  const off = Math.atan2(at.y - lens.y, at.x - lens.x) - way;
  return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.27;
}
test('每一課的野豬，手機直拿沿路走過去都看得到：提示出現的時候在畫面裡，之前也看得到一段', () => {
  for (const home of straysFrom(STRAYS)) {
    const { along } = LESSONS.find(({ id }) => id === home.lesson).boars[0];
    for (let back = 29; back < 44; back++) assert.ok(isSeenUpright(home, along - back), `${home.lesson} 離 ${back} 公尺看不到`);
  }
});

test('第二課：刨地的那一頭，箭頭指得到', () => {
  const p = walk({ knows: ['swing'] });
  const [boar] = p.at(150).run(DT).of('dodge');
  p.beside(boar).run(0.1);
  assert.deepEqual(p.lessons.targets, []);
  p.fight.do('basic');
  p.run(3, () => p.text && assert.deepEqual(p.lessons.targets, [boar]));
});

test('第三課早一點說：三十公尺，窄的畫面也還看得到兩頭；鈕跟著一起；走近、走遠都不會一閃一閃', () => {
  const p = walk({ knows: ['swing', 'dodge'] });
  const { along, right } = LESSONS[2].boars[0];
  p.at(along - 31.5).run(DT * 2);
  assert.deepEqual([p.text, p.lessons.isTeachingSkills, p.lessons.targets], [null, false, []]);
  p.at(along - 26).run(DT * 2);
  assert.deepEqual([p.text, p.lessons.isTeachingSkills, p.lessons.targets.length], [textOf('sweep'), true, 2]);
  p.at(along - 34).run(DT * 2);
  assert.equal(p.text, textOf('sweep'));
  p.at(along - 40).run(DT * 2);
  assert.deepEqual([p.text, p.lessons.targets, right < 10], [null, [], true]);
});

test('課跟著人走：在別處先遇到刨地的、先打倒別頭，也算', () => {
  const p = walk();
  const [boar] = p.at(LESSONS[2].boars[0].along - 20).run(DT).of('sweep');
  p.beside(boar, 2).run(0.1);
  p.fight.do('basic');
  p.run(1.2);
  assert.equal(p.text, textOf('dodge'), '一次只有一句，急的先');
});

test('一路跑過去也行：劍技照樣出現，跑回來也還在', () => {
  const p = walk();
  p.at(900).run(0.1);
  assert.ok(p.fight.knowsSkills);
  p.at(60).run(0.1);
  assert.ok(p.fight.knowsSkills);
});

test('學過的人：沒有課、劍技一開始就在、多的三頭不在，第一頭照樣走動、會還手；什麼都不用回報', () => {
  const p = walk({ knows: ['lessons'] });
  p.at(60).run(0.2);
  assert.deepEqual([p.text, p.fight.knowsSkills], [null, true]);
  assert.deepEqual(p.herds.boars.map(({ isAway }) => isAway), [false, true, true, true]);
  assert.deepEqual([p.of('swing')[0].home.stands, p.of('swing')[0].isMeek], [false, false]);
  p.beside(p.of('swing')[0]);
  p.fight.do(0);
  p.run(1);
  p.at(900).run(0.1);
  assert.deepEqual(p.sent, []);
  assert.equal(p.roam.isKept(p.of('dodge')[0].home), false);
});

test('外殼還沒說學過沒有：不搶著上課、不收走劍技，那幾處先不放四處走動的', () => {
  const p = walk({ knows: null });
  p.at(60).run(0.2);
  assert.deepEqual([p.text, p.fight.knowsSkills, p.sent], [null, true, []]);
  assert.ok(p.roam.isKept(p.of('dodge')[0].home));
  p.host.learned = ['lessons'];
  p.run(0.1);
  assert.equal(p.text, null);
});

test('用手指玩的人看到的是鈕的名字', () => {
  const p = walk({ isTouch: true });
  p.at(20).run(0.1);
  p.beside(p.of('swing')[0]).run(0.1);
  assert.equal(p.text, textOf('swing', 'touch'));
});

test('直接打開：記在這個瀏覽器；存不了也照玩', () => {
  const kept = {};
  globalThis.localStorage = { getItem: key => kept[key] ?? null, setItem: (key, value) => (kept[key] = value) };
  new Learned(null).add('swing');
  assert.ok(new Learned(null).has('swing') && !new Learned(null).has('dodge'));
  globalThis.localStorage = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } };
  const blocked = new Learned(null);
  blocked.add('swing');
  assert.ok(blocked.isKnown && blocked.has('swing'));
  delete globalThis.localStorage;
});

test('炭車：隨時都在里程石旁；到了村子，人走開才回去；離火堆那一邊夠遠', () => {
  const cart = new CoalCart({ scene: { add() {} }, quality, materials: {} });
  for (const { x, y } of cart.solids) assert.ok(Number.isFinite(x) && Number.isFinite(y), '還沒走第一格，車也有位置：不然碰到它的人會變成 NaN');
  for (const along of [3, STOP_AT.milestone - 60, CART.waitsAt - 3]) {
    cart.update(DT, pointOnRoad(along));
    assert.ok(cart.isWaiting, String(along)); // 在它旁邊重新整理，也還在
  }
  cart.isRiding = true;
  cart.comeToVillage();
  cart.rollIn();
  const village = pointOnRoad(CART.arrivesAt);
  for (let t = 0; t < 12; t += DT) cart.update(DT, village);
  assert.ok(cart.along === CART.arrivesAt && cart.speed < 0.1);
  cart.isRiding = false;
  cart.update(DT, village);
  assert.equal(cart.isWaiting, false);
  cart.update(DT, pointOnRoad(CART.arrivesAt - 200));
  assert.ok(cart.isWaiting);
  assert.ok(CART.right < 0, '火堆在路的右邊');
  assert.ok(CART.arrivesAt > ROAD_LENGTH - 60 && CART.arrivesAt < ROAD_LENGTH - 50, '停在柵欄外');
});

test('劍的清單：不認得的畫起始的那把', () => {
  assert.equal(new Set(Object.values(SWORDS)).size, Object.keys(SWORDS).length);
  assert.deepEqual([swordNamed('bronze'), swordNamed('axe'), swordNamed(null), swordNamed('toString')], ['bronze', 'starter', 'starter', 'starter']);
});

test('給羅夫看皮：當場給的，他先看完才把劍放上來；以前就看過的，劍本來就在；外殼還沒說的時候不動', () => {
  const heard = [];
  const open = () => new Counter({ scene: { add() {} }, sound: { at: kind => heard.push(kind) } });
  const rolf = { isHome: false, pose: 'whet', body: {} };
  const here = { x: COUNTER.x + 1, y: COUNTER.y };
  const old = open();
  old.update(DT, here, rolf, null, 'starter');
  old.update(DT, here, rolf, true, 'starter');
  assert.deepEqual([old.sword.visible, rolf.gesture], [true, undefined]);
  const now = open();
  now.update(DT, here, rolf, false, 'starter');
  now.update(DT, here, rolf, true, 'starter');
  assert.deepEqual([now.sword.visible, rolf.gesture], [false, 'sittakes']);
  const did = new Set();
  let seconds = 0;
  for (; !now.sword.visible && seconds < 20; seconds += DT) {
    now.update(DT, here, rolf, true, 'starter');
    did.add(rolf.gesture);
  }
  assert.ok(seconds > 5 && seconds < 9, String(seconds));
  assert.deepEqual([[...did], rolf.body.spin > 3, heard.at(-1)], [['sittakes', 'sitholdhide', 'sitfeelhide', null], true, 'thud']);
  now.update(DT, here, rolf, true, 'bronze');
  assert.equal(now.sword.visible, false, '買走了');
});

test('換了一把劍才讓鏡頭看一眼：第一次知道手上是什麼、空手、同一把都不算', async () => {
  const { Deeds } = await import('../play/deeds.js');
  const figure = { wield() {}, wearSword() {} };
  const deeds = new Deeds({ townsfolk: { people: [], deeds: new Set() } });
  const seen = [];
  Object.assign(deeds, { player: { figure }, onNewSword: code => seen.push(code) });
  for (const code of [null, 'starter', 'starter', 'bronze', 'bronze', 'none', 'starter']) deeds.wield(code);
  assert.deepEqual(seen, ['bronze', 'starter']);
});

test('先打倒的是狼、獨牙：沒有野豬皮，不算第一課，也不說「皮留著」；野豬、老野豬都算，不必是路邊那一頭', () => {
  for (const [foe, passes] of [[{ kind: 'wolf' }, false], [{ kind: 'tusk' }, false], [{ kind: 'boar' }, true], [{ kind: 'old-boar', alike: 'boar' }, true]]) {
    const p = walk().at(40).run(DT);
    p.fight.onHit('basic', [{ ...foe, isGone: true }]);
    assert.deepEqual([p.sent, p.praise], passes ? [['swing'], [LESSONS[0].done]] : [[], []], foe.kind);
  }
});

test('城裡、村子裡，拔著劍也不擺劍技的鈕；「跟誰說話」才不會疊在上面', () => {
  const main = readFileSync(new URL('../main.js', import.meta.url), 'utf8');
  assert.match(main, /const showsFight = \(\) => !player\.inTown && /);
  assert.match(main, /skillRow\.update\([^;]*!player\.inTown/);
});

test('羅夫：有皮才停手看腰袋，走開再來才重看，交皮接回翻面', () => {
  const counter = new Counter({ scene: { add() {} }, sound: { at() {} } });
  const rolf = { ...COUNTER, pose: 'whet', isSettled: true };
  const approach = (away, ready, shown = false) => {
    counter.update(0.1, { ...COUNTER, x: COUNTER.x + away, heading: 0 }, rolf, shown, 'starter', ready);
    if (rolf.gesture === 'atpouch') assert.ok(Math.abs(rolf.looksAt.y - COUNTER.y + 0.13) < 1e-6);
    else assert.ok(!rolf.looksAt);
    return rolf.gesture ?? null;
  };
  assert.equal(approach(2, false), null);
  assert.equal(approach(6, true), null);
  const gestures = Array.from({ length: 40 }, () => approach(3, true));
  assert.deepEqual([...new Set(gestures)], ['pausewhet', 'atpouch', null]);
  assert.ok(gestures.slice(16).every(g => g === null));
  approach(6, true);
  assert.equal(approach(2, true), 'pausewhet');
  assert.equal(approach(2, false, true), 'sittakes');
  for (let i = 0; i < 100; i++) approach(2, true, true);
  approach(6, true, true);
  assert.equal(approach(2, true, true), null);
});

test('坐起的後一句跟著角色，不算一課；還不知道就不猜', async () => {
  const { sittingUp, FALLS } = await import('../play/rest-words.js');
  const host = { learned: null, keepLearned(code) { this.learned.push(code); } };
  const one = new Learned(host);
  assert.equal(sittingUp(true, one), FALLS.isWatched);
  host.learned = ['lessons'];
  assert.equal(sittingUp(true, one), FALLS.isWatched + '再倒一次，會有人來抬你。');
  assert.equal(sittingUp(false, one), FALLS.isAlone);
  assert.equal(sittingUp(true, new Learned(host)), FALLS.isWatched);
  assert.deepEqual(host.learned, ['lessons', 'sat-up']);
  host.learned = [];
  assert.equal(sittingUp(false, new Learned(host)), FALLS.isAlone + '再倒一次，會有人來抬你。');
});
