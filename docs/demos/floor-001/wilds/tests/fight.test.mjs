// 即時打鬥（fight/、beasts/boars.js 還手的部分），配假的身體和畫面。執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import './load-map.js';

// 畫面要有 three 才跑得動，這裡只看決定得對不對
const THREE = `const it = () => new Proxy(function () {}, { get: (t, key) => (key === Symbol.toPrimitive ? () => 0 : key === 'then' ? undefined : it()), apply: () => it(), construct: () => it(), set: () => true }); export const SphereGeometry = it(), MeshBasicMaterial = it(); export class Mesh { constructor() { this.visible = true; this.userData = {}; this.position = { x: 0, y: 0, z: 0 }; this.scale = { setScalar() {} }; } clone() { return new Mesh(); } }`;
const FAKES = {
  'beasts/wolf-body.js': 'export class WolfBody { constructor() { this.mesh = { visible: false }; this.bones = { head: { getWorldPosition() {} } }; } update(dt, speed, pose) { this.shown = pose; } }',
  'people/sword-arm.js': 'export const swingAt = (key, share, more) => ({ key, share, ...more });',
  'beasts/boar-body.js': 'export class BoarBody { constructor() { this.mesh = { visible: false }; this.push = 0; } update() {} }',
  'beasts/fur.js': 'export const createFurMaterial = () => ({ material: {}, mud: { value: 0 }, setMud() {} });',
  'beasts/footing.js': 'export const groundUnder = () => null; export const standOnGround = () => {}; export const raiseDust = () => {}; export const throwSoil = () => {};',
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
const { SkillRow, touchButtons } = await import('../fight/buttons.js');
const { DODGE, FULL_LIFE, MOVES, damageOf, shownLife } = await import('../fight/moves.js');
const { hardOnesIn } = await import('../fight/foes.js');
const { CrestScene } = await import('../legs/meadow/crest-scene.js');
const { BoarHerds } = await import('../beasts/boars.js');
const { STRAYS, placeInHerd } = await import('../legs/meadow/boar-places.js');
const { WolfPack } = await import('../legs/meadow/wolves.js');
const { strayPlace, straysFrom } = await import('../beasts/strays.js');
const { STOP_AT, SPOTS, distanceToRoad, nearestOnRoad } = await import('../terrain/land.js');

const DT = 1 / 60;
const TABLE = JSON.parse(readFileSync(new URL('../legs/meadow/routine.json', import.meta.url)));
const GROUPS = { boars: { id: 'boars', at: 'herd-meadow', doing: 'graze' }, sow: { id: 'sow', at: 'wallow', doing: 'wallow' } };

// 一頭野豬站在玩家正前方 away 公尺。other：再加別的動物
function open({ away = 1.8, fauna = {}, can = () => true, hasSword = true } = {}) {
  const heard = [];
  const shown = [];
  const sound = { at: kind => heard.push(kind) };
  const home = { ...straysFrom([STRAYS[0]])[0] };
  const player = {
    x: home.x - away, y: home.y, heading: 0, height: 0, speed: 0, life: 100, isSafe: false, isDown: false, seat: null, push: { x: 0, y: 0 }, stance: null,
    figure: { drawSword(isOut) { player.isOut = isOut; } },
    nudge() {},
    hurt(damage) { player.life -= damage; },
  };
  const quality = { name: 'desktop', beasts: { simulateWithin: 500, visible: 14 }, shadows: null };
  const herds = new BoarHerds({ scene: { add() {} }, quality, groups: TABLE.groups.filter(({ kind }) => kind === 'boar'), placeInHerd, strays: [home], puffs: {}, sound, hurtPlayer: (...hit) => fight.takes(...hit) });
  const effects = { slash: slash => shown.push(['slash', slash]), burst() {}, shatter: () => shown.push(['shatter']), number: (_, text, kind) => shown.push(['number', text, kind]) };
  const fight = new Fight({ player, fauna: { herds, ...fauna }, effects, sound, view: {}, canAct: can, hasSword: () => hasSword, noSword: () => heard.push('no-sword') });
  const boar = herds.boars.at(-1);
  let clock = 0;
  const p = {
    fight, player, herds, boar, heard, shown,
    intent: { forward: 0, right: 0 },
    yaw: 0,
    run(seconds, each) {
      for (let t = 0; t < seconds - 1e-9; t += DT) {
        fight.update(DT, p.intent, p.yaw);
        const { slide } = player.stance ?? {};
        if (slide) Object.assign(player, { x: player.x + slide.x * DT, y: player.y + slide.y * DT });
        if (!p.isStill) herds.update(DT, GROUPS, player, (clock += DT), false);
        each?.();
      }
      return p;
    },
    numbers: () => shown.filter(([kind]) => kind === 'number').map(([, text]) => text),
  };
  herds.update(DT, GROUPS, player, 0, true);
  Object.assign(boar, { x: home.x, y: home.y, awake: true });
  boar.setMood('spent', 1e6); // 先讓牠站著，要還手的測試自己改
  return p;
}

test('快慢、距離、冷卻和第 28 層一樣：兩層之間不用重學', async () => {
  const { CHOSEN } = await import('../../../floor-028/scent-rules.js');
  for (const [key, mine] of Object.entries(MOVES)) {
    const theirs = CHOSEN.skills[key];
    assert.deepEqual([mine.range, mine.arc, mine.lasts, mine.rest, mine.push], [theirs.range, theirs.arcDeg, theirs.dur, theirs.cd, theirs.push], mine.name);
  }
  assert.deepEqual([DODGE.far, DODGE.lasts, DODGE.untouchable, DODGE.rest], [CHOSEN.dodge.dist, CHOSEN.dodge.dur, CHOSEN.dodge.iframe, CHOSEN.dodge.cd]);
});

test('只按攻擊：八下打倒一頭，三秒多；左右交替；倒了就不在場上，碎一次', () => {
  const p = open();
  p.isStill = true;
  p.fight.held = true;
  let seconds = 0;
  while (!p.boar.isGone && seconds < 9) p.run(DT, () => (seconds += DT));
  assert.deepEqual(p.numbers(), Array(8).fill('20'));
  assert.ok(seconds > 3 && seconds < 3.8, String(seconds));
  assert.deepEqual(p.shown.filter(([kind]) => kind === 'slash').slice(0, 4).map(([, { mirrored }]) => mirrored), [false, true, false, true]);
  assert.equal(p.shown.filter(([kind]) => kind === 'shatter').length, 1);
  assert.ok(!p.herds.targets.includes(p.boar));
});

test('普通攻擊不打斷上一招；劍技能接在尾巴，太早不行', () => {
  const { fight, run } = open();
  assert.equal(fight.do(1), true);
  run(0.1);
  assert.deepEqual([fight.do('basic'), fight.do(0)], [false, false]);
  run(MOVES[1].lasts * 0.72 - 0.1);
  assert.equal(fight.do('basic'), false);
  assert.equal(fight.do(0), true);
  assert.equal(fight.do(1), false); // 還在冷卻
});

test('早按一點點會記著，早太多就算了', () => {
  const p = open();
  p.fight.press('basic');
  p.run(0.2);
  p.fight.press('basic');
  p.run(0.3);
  assert.ok(p.fight.move, '接著出第二下');
  const late = open();
  late.fight.press(2);
  late.run(0.1);
  late.fight.press('basic'); // 垂直斬還要 0.6 秒
  late.run(0.75);
  assert.equal(late.fight.move, null);
});

test('出招會轉向前方的野豬；背後的打不到，遠的也打不到', () => {
  const p = open();
  p.isStill = true;
  p.run(DT);
  p.player.heading = 1;
  p.fight.do('basic');
  assert.ok(Math.abs(p.player.heading) < 0.01);
  for (const more of [{ heading: Math.PI, away: 1.8 }, { heading: 0, away: 6 }]) {
    const miss = open({ away: more.away });
    miss.isStill = true;
    miss.player.heading = more.heading;
    miss.fight.do('basic');
    miss.run(0.42);
    assert.deepEqual([miss.boar.life, miss.numbers()], [160, []]);
  }
});

test('退開兩步喝完藥水，身體背對著牠：站著按攻擊，朝鏡頭看的那一隻打；正在走、鏡頭也沒看牠就不轉', () => {
  const facing = ({ heading = Math.PI, yaw = 0, forward = 0 } = {}) => {
    const p = open();
    Object.assign(p, { isStill: true, yaw, intent: { forward, right: 0 } });
    p.player.heading = heading;
    p.run(DT);
    p.fight.do('basic');
    p.run(0.42);
    return p.boar.life < 160;
  };
  assert.ok(facing());
  assert.ok(!facing({ forward: -1 })); // 正往後走：照人走的方向
  assert.ok(!facing({ yaw: Math.PI }));
});

test('邊退邊打：正在跟自己打、構得到的，轉過去砍；太遠的、沒在打的不轉，腳照樣往後走', () => {
  const swing = ({ away = 1.8, isAngry = true, key = 'basic' } = {}) => {
    const p = open({ away });
    Object.assign(p, { isStill: true, intent: { forward: -1, right: 0 } });
    p.player.heading = Math.PI;
    p.boar.anger = isAngry ? 9 : 0;
    p.run(DT);
    p.fight.do(key);
    const { heading } = p.player;
    p.run(0.5);
    return { hits: p.boar.life < 160, turned: Math.abs(heading) < 0.01, step: p.fight.move?.step };
  };
  assert.deepEqual([swing().hits, swing().turned], [true, true]);
  assert.ok(swing({ key: 1 }).hits, '劍技也一樣');
  assert.ok(!swing({ away: 4 }).turned, '砍不到就照人跑的方向，不會把逃走的人轉回去');
  assert.ok(!swing({ isAngry: false }).turned, '沒在打的不碰');
});

test('被前後夾住還退著打：先砍構得到、正在打的，不轉去看前面構不到的，或在吃草的', () => {
  const swing = (other, forward = -1) => {
    const p = open();
    Object.assign(p, { isStill: true, intent: { forward, right: 0 } });
    p.player.heading = Math.PI;
    p.boar.anger = 9;
    const far = { x: p.player.x - 4, y: p.player.y, height: 0, tall: 1.2, isGone: false, isComing: false, chargesIn: null, isAngry: true, strike() { far.isStruck = true; }, ...other };
    p.fight.fauna.loners = { targets: [far] };
    p.run(DT);
    p.fight.do('basic');
    p.run(0.5);
    return [p.boar.life < 160, Boolean(far.isStruck)];
  };
  assert.deepEqual(swing({}), [true, false], '前面四公尺還有一隻狼');
  assert.deepEqual(swing({ isAngry: false }), [true, false], '前面在吃草的');
  assert.deepEqual(swing({}, 0), [false, false], '站著不變：照舊先看前方');
});

test('一下一下點著退打：兩刀之間一直面向牠，腳照樣往後；停手、用跑的、牠倒了就照平常轉身', () => {
  const p = open();
  Object.assign(p, { isStill: true, intent: { forward: -1, right: 0, runs: false } });
  p.boar.anger = 9;
  const walk = seconds => {
    let turned = 0;
    let isHeld = true;
    p.run(seconds, () => {
      const before = p.player.heading;
      if (!p.player.stance?.isFixed) p.player.heading = Math.PI; // play/player.js：沒固定就轉去面向走的方向
      isHeld &&= Boolean(p.player.stance?.isFixed);
      turned += Math.abs(p.player.heading - before);
      p.boar.x = p.player.x + 1.8; // 一路追著
    });
    return { turned, isHeld };
  };
  p.run(DT);
  for (let i = 0; i < 5; i++) {
    p.fight.do('basic');
    const { turned, isHeld } = walk(0.75);
    assert.ok(isHeld && turned < 0.01, `第 ${i} 刀轉了 ${turned}`);
  }
  p.fight.do('basic');
  assert.ok(!walk(1.3).isHeld, '停手 0.6 秒以後');
  p.fight.do('basic');
  p.intent.runs = true;
  assert.ok(!walk(0.6).isHeld, '用跑的是在逃');
  p.intent.runs = false;
  p.fight.do('basic');
  walk(0.45);
  p.boar.isGone = true;
  assert.ok(!walk(0.1).isHeld, '牠倒了');
});

test('自己挑的那一隻搆得到又在前方：先砍牠；搆不到、在背後，照原本的', () => {
  // 野豬 A 在正前方 1.5 公尺。B 由玩家挑，擺在 (x, y)
  const swing = ({ x, y, isPicked = true, forward = 0, heading = 0, yaw = 0, key = 'basic', aIsAt = 1.5, ...other }) => {
    const p = open({ away: aIsAt });
    Object.assign(p, { isStill: true, yaw, intent: { forward, right: 0 } });
    p.player.heading = heading;
    p.boar.anger = 9;
    const b = { x: p.player.x + x, y: p.player.y + y, height: 0, tall: 1.2, isGone: false, isComing: false, chargesIn: null, isAngry: true, strike() { b.isStruck = true; }, ...other };
    p.fight.fauna.loners = { targets: [b] };
    p.fight.view.eye = { picked: isPicked ? b : null };
    p.run(DT);
    p.fight.do(key);
    const faces = Math.round((p.player.heading * 180) / Math.PI);
    p.run(0.5);
    return [faces, Boolean(b.isStruck)];
  };
  assert.deepEqual(swing({ x: 0, y: 2.5, isPicked: false }), [0, false], '沒挑：砍最近的 A');
  assert.deepEqual(swing({ x: 0, y: 2.5 }), [90, true], '挑了 B：砍 B');
  assert.deepEqual(swing({ x: 0, y: 2.5, key: 1 }), [90, true], '劍技也一樣');
  assert.deepEqual(swing({ x: 0, y: 4 }), [0, false], 'B 搆不到：不為了牠放掉眼前的');
  assert.deepEqual(swing({ x: -2.5, y: 0 }), [0, false], 'B 在背後：照原本的');
  assert.deepEqual(swing({ x: -2.5, y: 0, yaw: Math.PI }), [180, true], '按了「換一隻」，鏡頭看著 B、身體還朝著 A：砍 B');
  assert.deepEqual(swing({ x: 0, y: 2.5, isGone: true }), [0, false], 'B 倒了');
  // 退著打：兩隻都在背後追，身體背對著、鏡頭看著牠們。挑了 B 就砍 B，沒挑照退打的規則砍近的
  const back = { forward: -1, heading: Math.PI, x: 2.4, y: 1.2 };
  assert.deepEqual(swing({ ...back, isPicked: false })[0], 0);
  assert.deepEqual(swing(back), [27, true]);
  assert.deepEqual(swing({ ...back, x: -4, y: 0 })[0], 0, '挑的在另一頭又搆不到：照退打的規則');
});

test('閃避：照鏡頭的方向滑四公尺半；沒按方向往後跳；取消揮劍；開頭打不到，後面打得到', () => {
  const p = open({ away: 20 });
  p.isStill = true;
  const from = { ...p.player };
  p.fight.do('basic');
  Object.assign(p, { intent: { forward: 0, right: 1 }, yaw: Math.PI / 2 }); // 鏡頭朝北，按右邊：往東
  assert.equal(p.fight.do('dodge'), true);
  p.run(DT);
  assert.equal(p.fight.move, null);
  p.fight.takes(14, p.boar, '野豬');
  p.fight.takes(14, p.boar, '野豬');
  assert.deepEqual([p.player.life, p.numbers()], [100, ['閃開']]); // 只說一次
  p.run(0.33);
  assert.ok(Math.abs(p.player.x - from.x - DODGE.far) < 0.35 && Math.abs(p.player.y - from.y) < 0.01, String(p.player.x - from.x));
  assert.equal(p.fight.do('dodge'), false); // 還在冷卻
  p.fight.takes(14, p.boar, '野豬');
  assert.equal(p.player.life, 86);
  const back = open({ away: 20 });
  back.isStill = true;
  const x = back.player.x;
  back.run(DT);
  back.fight.do('dodge');
  back.run(0.4);
  assert.ok(back.player.x < x - 4);
});

test('方向和閃避同一格按下：往按的方向閃，不是往後跳；手機的鈕也一樣', () => {
  for (const press of [p => p.fight.press('dodge'), p => assert.equal(touchButtons(p.fight).acts[0].act(), true)]) {
    const p = open({ away: 20 });
    p.isStill = true;
    p.run(0.2); // 站著
    const x = p.player.x;
    press(p); // 這一刻還沒有人讀過新的方向
    Object.assign(p, { intent: { forward: 0, right: 1 }, yaw: Math.PI / 2 });
    p.run(0.4);
    assert.ok(p.player.x > x + 4, `往右 ${p.player.x - x}`);
  }
});

test('同一格先閃避再出招：先閃，招留到閃完才出，不會沒出來卻冷卻', () => {
  const p = open({ away: 20 });
  p.isStill = true;
  p.run(DT);
  p.fight.press('dodge');
  p.fight.press(1);
  assert.equal(p.fight.rests[1], 0, '還沒出就不冷卻');
  p.run(0.2);
  assert.ok(p.fight.slide && !p.fight.move && p.fight.rests[1] === 0);
  p.run(0.17);
  assert.equal(p.fight.move?.key, 1);
  for (const rate of [10, 17, 20, 24, 30, 40, 48, 60, 144]) { // 慢的手機也一樣
    const { fight } = open({ away: 20 });
    const step = () => fight.update(1 / rate, { forward: 0, right: 0 }, 0);
    step();
    fight.press('dodge');
    fight.press(1);
    let came = false;
    for (let t = 0; t < 0.6; t += 1 / rate) (step(), (came ||= fight.move?.key === 1));
    assert.ok(came, `每秒 ${rate} 格`);
  }
  const thumbs = touchButtons(open({ away: 20 }).fight).acts;
  assert.deepEqual([thumbs[0].act(), thumbs[2].act()], [true, false], '手機的鈕自己會記著');
});

test('挨打：跳出來的數字和左上角剩下的血對得上；普通攻擊會斷，劍技不會；安全的地方不會受傷', () => {
  for (const [key, goesOn] of [['basic', false], [2, true]]) {
    const { fight, player, numbers } = open();
    fight.do(key);
    fight.takes(14, { x: player.x + 1, y: player.y }, '野豬');
    assert.equal(Boolean(fight.move), goesOn);
    assert.deepEqual([numbers(), shownLife(player.life)], [['86'], FULL_LIFE - 86]);
  }
  const { fight, player } = open();
  player.isSafe = true;
  fight.takes(14, { x: 0, y: 0 }, '野豬');
  assert.equal(player.life, 100);
});

test('打不倒的：叮一聲、說打不動、人退一步；帶崽的母豬也是，不會被打倒', () => {
  const kobold = { x: 0, y: 0, body: { mesh: { visible: true } } };
  const p = open({ away: 20, fauna: { kobolds: { all: [kobold] } } });
  p.isStill = true;
  Object.assign(kobold, { x: p.player.x + 1.5, y: p.player.y });
  p.fight.do('basic');
  p.run(0.42);
  assert.deepEqual(p.numbers(), ['打不動']);
  assert.ok(p.heard.includes('clang') && p.player.push.x < 0);
  const sow = p.herds.boars.find(({ groupId }) => groupId === 'sow');
  sow.awake = true;
  assert.ok(!p.herds.targets.some(({ groupId }) => groupId === 'sow') && p.herds.family.includes(sow));
});

test('野豬還手：被打就一直追著衝；衝起來普通攻擊擋不住，垂直斬可以；刨地時說得出幾秒後衝', () => {
  const p = open({ away: 3 });
  assert.equal(p.boar.chargesIn, null);
  p.boar.strike(20, p.player, MOVES.basic);
  assert.equal(p.boar.mood, 'hurt');
  const moods = [];
  p.run(6, () => moods.at(-1) !== p.boar.mood && moods.push(p.boar.mood));
  assert.deepEqual(moods.slice(0, 5), ['hurt', 'threat', 'charge', 'spent', 'threat']);
  assert.ok(p.player.life < 100, '站著不動會被撞');
  p.boar.setMood('charge', 1);
  p.boar.strike(20, p.player, MOVES.basic);
  assert.equal(p.boar.mood, 'charge');
  p.boar.strike(20, p.player, MOVES[2]);
  assert.equal(p.boar.mood, 'down');
  p.boar.setMood('threat', 0.9);
  assert.equal(p.boar.chargesIn, 0.9);
  assert.ok(p.boar.isComing && p.fight.isBusy);
  p.player.isSafe = true;
  p.run(4);
  assert.equal(p.boar.isAngry, false, '進了安全的地方就算了');
});

test('打了就跑：離開衝得到的範圍，牠停下來看，不再刨地，也不算在打；走回去牠還記得', () => {
  for (const away of [14.6, 21]) {
    const p = open();
    p.boar.strike(20, p.player, MOVES.basic);
    p.fight.sinceBlow = 0;
    Object.assign(p.player, { x: p.boar.x - away });
    p.run(4.5, () => (p.player.x = p.boar.x - away));
    let coming = 0;
    p.run(8, () => ((p.player.x = p.boar.x - away), (coming += p.boar.isComing || p.fight.isBusy ? DT : 0)));
    assert.equal(coming, 0, `${away} 公尺外還在衝著人來 ${coming.toFixed(1)} 秒`);
  }
  const p = open();
  p.boar.strike(20, p.player, MOVES.basic);
  p.run(1, () => (p.player.x = p.boar.x - 15));
  p.run(3, () => (p.player.x = p.boar.x - 8));
  assert.ok(['threat', 'charge', 'spent'].includes(p.boar.mood), p.boar.mood);
});

test('衝到一半被打死：不再算衝著人來，小地圖上也沒有牠', () => {
  const p = open();
  p.boar.setMood('charge', 1.5);
  p.boar.push = { x: 3, y: 0 };
  p.boar.strike(999, p.player, MOVES.basic);
  assert.ok(p.boar.isGone);
  assert.equal(p.herds.anyAngry, false);
  assert.equal(p.fight.isBusy, false);
});

test('打不動的就是看得到的：躲進洞裡、還沒出現的不算', () => {
  const beast = (more, visible = true) => ({ x: 0, y: 0, body: { mesh: { visible } }, ...more });
  const count = fauna => hardOnesIn(fauna).length;
  assert.equal(count({ patrols: [{ all: [beast({}), beast({}, false)] }], scouts: { all: [beast({}, false)] }, kobolds: { all: [beast({})] }, walkers: { plants: [beast({ awake: false }), beast({ awake: true })] } }), 3);
});

test('往旁邊讓就躲得開衝撞', () => {
  const p = open({ away: 4 });
  p.boar.anger = 9;
  p.boar.setMood('threat', 0.2);
  p.run(0.25);
  assert.equal(p.boar.mood, 'charge');
  p.player.y += 2.5;
  p.run(1.4);
  assert.equal(p.player.life, 100);
});

test('打倒的過四分鐘、人也走遠了才回來，血是滿的', () => {
  const p = open();
  p.boar.strike(999, p.player, MOVES.basic);
  p.run(3);
  assert.ok(p.boar.isGone);
  p.boar.backIn = 0;
  p.run(1);
  assert.ok(p.boar.isGone, '人還在旁邊，不要憑空冒出來');
  p.player.x += 80;
  p.run(DT);
  assert.deepEqual([p.boar.isGone, p.boar.life], [false, 160]);
});

test('打中的瞬間完全停住，時間到才恢復', () => {
  const p = open();
  p.fight.do('basic');
  p.run(0.21);
  assert.equal(p.boar.life, 140);
  let stopped = 0;
  for (let i = 0; i < 30; i++) {
    const beat = p.fight.timeFor(DT);
    assert.ok(beat >= 0);
    stopped += DT - beat;
  }
  assert.ok(Math.abs(stopped - .05) < 1e-9, String(stopped));
});

test('對空氣揮幾下不算在打：旁邊的人還可以說話；真的打到才算，過一會兒就好', () => {
  const p = open({ away: 15 });
  p.isStill = true;
  p.fight.do('basic');
  p.run(0.42);
  assert.equal(p.fight.isBusy, false);
  p.fight.takes(14, p.boar, '野豬');
  assert.equal(p.fight.isBusy, true);
  p.run(4.1);
  assert.equal(p.fight.isBusy, false);
});

test('身上沒有劍：挨打以後算在打，手上不會冒出劍', () => {
  const bare = open({ hasSword: false });
  bare.isStill = true;
  bare.fight.takes(5, bare.boar, '野豬');
  bare.run(1);
  assert.deepEqual([bare.fight.isBusy, Boolean(bare.player.isOut), bare.player.stance?.holds ?? null, bare.fight.pose], [true, false, null, null]);
  const armed = open();
  armed.isStill = true;
  armed.fight.takes(5, armed.boar, '野豬');
  armed.run(1);
  assert.deepEqual([armed.player.isOut, armed.player.stance.holds], [true, 'sword']);
});

test('不能動手的時候什麼都不做；沒有劍會說一聲；倒下或坐下就停', () => {
  const no = open({ can: () => false });
  assert.deepEqual([no.fight.do('basic'), no.fight.do(0), no.fight.do('dodge')], [false, false, false]);
  const bare = open({ hasSword: false });
  bare.fight.do('basic');
  assert.deepEqual([bare.fight.move, bare.heard.includes('no-sword')], [null, true]);
  const p = open();
  Object.assign(p.fight, { held: true });
  p.run(0.1);
  p.player.isDown = true;
  p.run(DT);
  assert.deepEqual([p.fight.move, p.fight.held, p.player.stance], [null, false, null]);
});

test('路邊落單的野豬：站得住的地方、不出範圍、不擋在路中間', () => {
  for (const home of straysFrom(STRAYS)) {
    assert.ok(distanceToRoad(home.x, home.y) - home.within > 2);
    for (let clock = 0; clock < 200; clock += 11) {
      const at = strayPlace(home, clock, x => x > home.x);
      assert.ok(Math.hypot(at.x - home.x, at.y - home.y) <= home.within && at.x >= home.x);
    }
  }
});

// ---- 灰狼

// 兩段路的狼，玩家站在第一隻面前 away 公尺
function openWolves({ away = 2, doing = 'stalk', place = 'wolf-crest' } = {}) {
  const p = open({ away: 200 });
  p.isStill = true;
  const at = SPOTS[place];
  const pack = new WolfPack({ scene: { add() {} }, quality: { name: 'desktop', beasts: { simulateWithin: 500 }, shadows: null }, sound: { at: kind => p.heard.push(kind) }, hurtPlayer: (...hit) => p.fight.takes(...hit) });
  p.fight.fauna = { pack };
  Object.assign(p.player, { x: at.x, y: at.y, along: 100, offRoad: 40, isSafe: false });
  const group = { id: 'wolves', at: place, doing };
  let clock = 0;
  const live = (dt = DT) => pack.update(dt, group, p.player, (clock += dt), 0);
  live();
  for (const [i, wolf] of pack.wolves.entries()) Object.assign(wolf, { x: at.x + (i ? 60 + i * 5 : away), y: at.y, heading: Math.PI, awake: true });
  const run = p.run;
  p.run = (seconds, each) => run(seconds, () => (live(), each?.()));
  return Object.assign(p, { pack, wolf: pack.wolves[0], live });
}

test('灰狼打得倒：十二下；倒了就不在場上，整群都算進打得到的名單', () => {
  const p = openWolves();
  assert.ok(p.pack.targets.includes(p.wolf));
  let hits = 0;
  while (!p.wolf.isGone && hits < 40) hits += p.wolf.strike(damageOf(MOVES.basic), p.player, MOVES.basic) || 1;
  assert.equal(hits, 12);
  assert.ok(!p.pack.targets.includes(p.wolf) && !p.wolf.isComing);
  p.live();
  assert.equal(p.wolf.object.visible, false);
  p.wolf.backIn = 0;
  p.live();
  assert.ok(p.wolf.isGone, '人還在旁邊，不要冒出來');
  p.player.x += 100;
  p.live();
  assert.deepEqual([p.wolf.isGone, p.wolf.life], [false, 240]);
});

test('砍一隻，整群馬上撲過來，不先低吼；撲之前看得到還有幾秒', () => {
  const p = openWolves({ doing: 'cower' }); // 縮在牆下的本來不咬人
  p.run(1);
  assert.equal(p.pack.isAngry, false);
  p.wolf.strike(20, p.player, MOVES.basic);
  const warned = [];
  p.run(3, () => p.wolf.chargesIn !== null && warned.push(p.wolf.chargesIn));
  assert.ok(p.pack.isAngry && p.pack.wolves.slice(0, 3).every(wolf => wolf.isComing));
  assert.ok(warned.length * DT >= 0.5 && warned.every((left, i) => !i || left < warned[i - 1] || left > 0.5), '先壓低半秒以上');
  assert.ok(p.player.life < 100, '站著不動會被咬');
});

test('撲過來的時候往旁邊讓就咬不到；砍下去會打斷', () => {
  const p = openWolves();
  p.wolf.strike(1, p.player, MOVES.basic);
  for (let i = 0; i < 400 && !(p.wolf.bite?.seconds > 0.58); i++) p.run(DT);
  assert.ok(p.wolf.bite);
  p.player.y += 2.2;
  p.run(0.5);
  assert.equal(p.player.life, 100);
  for (let i = 0; i < 600 && !(p.wolf.bite?.seconds > 0.2 && p.wolf.bite.seconds < 0.5); i++) p.run(DT);
  p.wolf.dice = () => 1; // 這一刀沒撐住（撐住的在 nerve.test.mjs）
  p.wolf.strike(20, p.player, MOVES.basic);
  assert.deepEqual([p.wolf.bite, p.wolf.chargesIn], [null, null]);
});

test('砍一下就停手：十幾秒後狼群自己算了，可以跟人說話；追的時候四隻都來', () => {
  const p = openWolves({ doing: 'cower' });
  p.wolf.strike(20, p.player, MOVES.basic);
  p.run(2);
  assert.ok(p.pack.isAngry && p.pack.wolves.every(wolf => wolf.isComing), '第四隻也來');
  p.run(16, () => (p.player.life = 100));
  p.fight.sinceBlow = 9;
  assert.deepEqual([p.pack.isAngry, p.wolf.isAngry, p.fight.isBusy], [false, false, false]);
});

test('作息表上牠們會在的每個地方（白天的窩、傍晚的丘頂、夜裡的菜田外、雨天的林緣）都會還手；跑得夠遠才算了', () => {
  const { plan, rain } = TABLE.groups.find(({ id }) => id === 'wolves');
  assert.deepEqual([...new Set([...plan, ...rain].map(({ at }) => at))].sort(), ['field-copse', 'wolf-crest', 'wolf-den', 'wood-edge']);
  for (const { at: place, doing } of [...plan, ...rain]) {
    const p = openWolves({ place, doing });
    p.player.along = nearestOnRoad(p.player.x, p.player.y).along;
    p.wolf.strike(20, p.player, MOVES.basic);
    p.run(3);
    assert.ok(p.pack.isAngry && p.player.life < 100, place);
    p.player.x += 200;
    p.run(0.1);
    assert.equal(p.pack.isAngry, false, place);
  }
});

test('咬中之後馬上被砍、被打倒：下一隻一樣要等', () => {
  for (const damage of [20, 999]) {
    const p = openWolves();
    for (const [i, wolf] of p.pack.wolves.entries()) Object.assign(wolf, { x: p.player.x + 2.2 * Math.cos(i * 2), y: p.player.y + 2.2 * Math.sin(i * 2), restFor: 0 });
    p.wolf.strike(1, p.player, MOVES.basic);
    const hits = [];
    let seconds = 0;
    p.run(9, () => {
      seconds += DT;
      if (p.player.life < 100) {
        hits.push(seconds);
        p.player.life = 100;
        p.pack.wolves.find(({ bite }) => bite).strike(damage, p.player, MOVES.basic);
      }
    });
    assert.ok(hits.length >= 2);
    assert.ok(hits.every((at, i) => !i || at - hits[i - 1] > 1.6), hits.map(at => at.toFixed(2)).join(' '));
  }
});

test('一刀就倒的（受傷、消氣以後再砍）：別隻一樣追上來', () => {
  const p = openWolves({ doing: 'cower' });
  p.wolf.strike(200, p.player, MOVES.basic);
  p.run(18, () => (p.player.life = 100));
  assert.ok(!p.pack.isAngry);
  p.wolf.strike(60, p.player, MOVES.basic);
  assert.ok(p.wolf.isGone);
  p.run(1, () => (p.player.life = 100));
  assert.ok(p.pack.isAngry && p.pack.wolves.slice(1).every(wolf => wolf.isComing));
  p.run(18, () => (p.player.life = 100));
  assert.ok(!p.pack.isAngry, '也會算了');
});

test('身上的武器和護具：砍的、挨的照伺服器給的數字；沒給就照起始那把劍', () => {
  const p = open();
  p.fight.numbers = { boar: { hp: 160, strike: 62, through: 50 } };
  let fallen = null;
  p.fight.onBeaten = foe => (fallen = foe.kind);
  p.fight.takes(14, { kind: 'boar', x: p.player.x + 1, y: p.player.y }, '野豬');
  assert.deepEqual([p.numbers(), p.player.life], [['43'], 93]);
  p.fight.takes(14, { kind: 'wolf', x: p.player.x + 1, y: p.player.y }, '灰狼');
  assert.equal(p.player.life, 79);
  assert.deepEqual([damageOf(MOVES.basic, 62), damageOf(MOVES.basic), damageOf(MOVES[2], 62)], [31, 20, 124]);
  const boar = p.boar;
  boar.hasLife(200);
  assert.deepEqual([boar.life, boar.fullLife], [200, 200]);
  boar.life = 150;
  boar.hasLife(160);
  assert.deepEqual([boar.life, boar.fullLife], [150, 200], '打到一半的不改');
  boar.life = 1;
  p.player.life = 100;
  p.fight.hurtFor = 0;
  p.fight.do('basic');
  p.run(0.5);
  assert.equal(fallen, 'boar');
});

test('打倒的狼不參加傍晚的嚎叫', () => {
  const p = openWolves({ doing: 'howl' });
  p.wolf.strike(999, p.player, MOVES.basic);
  assert.equal(p.pack.howl(0, 5), null);
  assert.equal(p.wolf.howlSeconds, 0);
  assert.equal(p.pack.howl(1, 5), p.pack.wolves[1]);
  // 整場走一遍：帶頭的倒了，那一聲就不叫，別隻和遠方的回應照舊
  const from = [];
  const scene = new CrestScene({ pack: p.pack, sound: { at: (_, source) => from.push(source.index ?? '遠方') }, camera: { camera: { aspect: 1 } } });
  const passing = { player: { along: STOP_AT.wolf - 110, offRoad: 0, speed: 0 }, wolves: { doing: 'howl' }, isRaining: false, night: 0, onEnd: () => from.push('完') };
  for (let i = 0; i < 18 / DT; i++) scene.update(DT, passing);
  assert.deepEqual(from, [2, 1, 3, '遠方', '完']);
});

test('把砍過的那一隻打倒：其他的照樣追上來，不會馬上沒事', () => {
  const p = openWolves({ doing: 'cower' });
  p.wolf.strike(20, p.player, MOVES.basic);
  p.live();
  p.wolf.strike(999, p.player, MOVES.basic);
  p.run(2, () => (p.player.life = 100));
  assert.ok(p.pack.isAngry && p.pack.wolves.slice(1).every(wolf => wolf.isComing));
});

test('一次只有一隻撲，兩次之間隔一秒以上', () => {
  const p = openWolves();
  for (const [i, wolf] of p.pack.wolves.entries()) Object.assign(wolf, { x: p.player.x + 2.2 * Math.cos(i * 2), y: p.player.y + 2.2 * Math.sin(i * 2) });
  p.wolf.strike(1, p.player, MOVES.basic);
  const hits = [];
  let seconds = 0;
  let life = 100;
  p.run(11, () => {
    seconds += DT;
    assert.ok(p.pack.wolves.filter(({ bite }) => bite).length <= 1);
    if (p.player.life < life) hits.push(seconds);
    life = p.player.life = 100;
  });
  assert.ok(hits.length >= 3, `咬到 ${hits.length} 次`);
  assert.ok(hits.every((at, i) => !i || at - hits[i - 1] > 1.6), hits.map(at => at.toFixed(1)).join(' '));
});

test('跑進安全的地方、倒下：狼群算了，人可以說話', () => {
  for (const change of [{ isSafe: true }, { isDown: true }]) {
    const p = openWolves();
    p.wolf.strike(20, p.player, MOVES.basic);
    p.run(1);
    assert.equal(p.fight.isBusy, true);
    Object.assign(p.player, change);
    p.run(0.2);
    p.fight.sinceBlow = 9;
    assert.deepEqual([p.pack.isAngry, p.wolf.isAngry, p.fight.isBusy], [false, false, false]);
  }
});

// ---- 按鍵

function element() {
  const on = {};
  return { on, style: { setProperty() {} }, classList: { toggle() {} }, hidden: true, append() {}, setAttribute() {}, addEventListener: (type, fn) => (on[type] ??= []).push(fn), tell(type, event) { for (const fn of on[type] ?? []) fn({ button: 0, pointerType: 'mouse', buttons: 1, timeStamp: 0, clientX: 0, clientY: 0, preventDefault() {}, target: {}, ...event }); } };
}
function openRow({ isOn = true, isBlocked = () => false } = {}) {
  const page = element();
  const canvas = element();
  Object.assign(globalThis, { addEventListener: page.addEventListener, document: { querySelector: element, createElement: element, addEventListener: page.addEventListener } });
  const pressed = [];
  const fight = { isOn, held: false, press: what => pressed.push(what), forget: () => fight.forgot++, forgot: 0, stateOf: () => ({ left: 0, of: 1, lit: false }) };
  new SkillRow({ fight, canvas, isBlocked });
  return { page, canvas, pressed, fight };
}

test('滑鼠：點一下攻擊；拖曳、慢慢按不算；右鍵和側鍵是三招', () => {
  const { page, canvas, pressed } = openRow({ isOn: false });
  canvas.tell('pointerdown', { clientX: 100 });
  canvas.tell('pointerup', { clientX: 102, timeStamp: 90 });
  assert.deepEqual(pressed.splice(0), ['basic']);
  canvas.tell('pointerdown', { clientX: 100 });
  canvas.tell('pointermove', { clientX: 140 });
  canvas.tell('pointerup', { clientX: 100, timeStamp: 90 }); // 拖出去又拖回來
  canvas.tell('pointerdown', {});
  canvas.tell('pointerup', { timeStamp: 800 });
  assert.deepEqual(pressed, []);
  canvas.tell('mousedown', { button: 2 });
  page.tell('mouseup', { button: 2, timeStamp: 90 });
  canvas.tell('mousedown', { button: 2 });
  page.tell('mouseup', { button: 2, timeStamp: 90, clientX: 60 });
  canvas.tell('mousedown', { button: 3 });
  canvas.tell('mousedown', { button: 4 });
  assert.deepEqual(pressed, [0, 1, 2]);
});

test('按住：旁邊有野豬才連續揮，再拖就是邊打邊轉；放開、切走都會停', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { page, canvas, fight } = openRow();
  canvas.tell('pointerdown', {});
  t.mock.timers.tick(301);
  assert.equal(fight.held, true);
  canvas.tell('pointermove', { clientX: 200 });
  assert.equal(fight.held, true);
  canvas.tell('pointerup', { timeStamp: 900 });
  assert.equal(fight.held, false);
  canvas.tell('pointerdown', {});
  t.mock.timers.tick(301);
  page.tell('blur');
  assert.equal(fight.forgot, 1, '早按的也不算了');
  assert.equal(fight.held, false);
  const calm = openRow({ isOn: false });
  calm.canvas.tell('pointerdown', {});
  t.mock.timers.tick(301);
  assert.equal(calm.fight.held, false);
});

test('沒收到放開：滑鼠移回來、在畫布外放開、切走分頁，都會停', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const starts = ({ canvas }) => (canvas.tell('pointerdown', {}), t.mock.timers.tick(301));
  const ways = { 移回來時左鍵沒按著: ({ canvas }) => canvas.tell('pointermove', { buttons: 0 }), 在別的地方放開: ({ page }) => page.tell('mouseup', { button: 0 }), 切走分頁: ({ page }) => page.tell('visibilitychange') };
  for (const [name, way] of Object.entries(ways)) {
    const row = openRow();
    starts(row);
    assert.equal(row.fight.held, true);
    way(row);
    assert.equal(row.fight.held, false, name);
  }
  const early = openRow(); // 還沒滿 0.3 秒就漏收：之後也不能自己揮起來
  early.canvas.tell('pointerdown', {});
  early.canvas.tell('pointermove', { buttons: 0 });
  t.mock.timers.tick(400);
  assert.equal(early.fight.held, false);
  const p = open({ away: 20 });
  p.fight.held = true;
  p.fight.canAct = () => false; // 說起話來、選單開了：放開的那一下收不到
  p.run(DT);
  p.fight.canAct = () => true;
  p.run(DT);
  assert.equal(p.fight.move, null);
});

test('鍵盤：空白鍵閃避、1 2 3 和 Q F 是劍技；焦點在鈕上、按著 Ctrl、不能動的時候不算', () => {
  const { page, pressed } = openRow();
  for (const code of ['Space', 'Digit1', 'Digit2', 'Digit3', 'KeyQ', 'KeyF']) page.tell('keydown', { code });
  assert.deepEqual(pressed.splice(0), ['dodge', 0, 1, 2, 0, 2]);
  page.tell('keydown', { code: 'Space', target: { closest: () => ({}) } });
  page.tell('keydown', { code: 'Digit1', ctrlKey: true });
  page.tell('keydown', { code: 'Digit1', repeat: true });
  assert.deepEqual(pressed, []);
  const blocked = openRow({ isBlocked: () => true });
  blocked.page.tell('keydown', { code: 'Digit1' });
  assert.deepEqual(blocked.pressed, []);
});

test('沒做過的人看得到「左鍵攻擊　空白鍵閃避」，兩樣都做過就收起來', () => {
  const { fight, run } = open({ away: 20 });
  const page = element();
  Object.assign(globalThis, { addEventListener: page.addEventListener, document: { querySelector: element, createElement: element, addEventListener: page.addEventListener } });
  const row = new SkillRow({ fight, canvas: element(), isBlocked: () => false });
  const isHidden = () => (row.update(true), row.hint.hidden);
  assert.equal(isHidden(), false);
  fight.do('basic');
  run(0.5);
  assert.equal(isHidden(), false);
  fight.do('dodge');
  run(DT);
  assert.equal(isHidden(), true);
});

test('手機的鈕：攻擊按住會連續；做不到的時候說做不到，鈕自己會記著', () => {
  const { main, acts } = touchButtons(open({ can: () => false }).fight);
  assert.deepEqual([main.repeat, main.act(), acts.length], [true, false, 4]);
  const p = open();
  const live = touchButtons(p.fight);
  assert.equal(live.main.act(), true);
  p.run(1);
  assert.equal(live.acts[1].act(), true);
  const seen = new Set();
  p.run(MOVES[0].rest + 0.1, () => seen.add(live.acts[1].state().left));
  assert.ok(seen.size > 8 && seen.size <= 17, `冷卻的圈換了 ${seen.size} 次`); // 每格都換，手機會掉格
  assert.equal(live.acts[1].state().left, 0);
});

test('血條讓開上課的那句話：在上面就放到它下面，留得下驚嘆號；在下面就放到它上面；沒碰到的不動', async () => {
  const { clearOf } = await import('../fight/foes.js');
  const top = { left: 14, right: 376, top: 252, bottom: 328 }; // 直拿的手機
  assert.equal(clearOf(top, [228, 326], 844), 420);
  assert.equal(clearOf(top, [228, 400], 844), 420, '名字露在外面，驚嘆號會伸進去的也讓');
  for (const at of [[228, 430], [228, 240], [440, 326]]) assert.equal(clearOf(top, at, 844), at[1]);
  const low = { left: 400, right: 880, top: 520, bottom: 560 }; // 電腦
  assert.equal(clearOf(low, [640, 540], 720), 516);
  assert.equal(clearOf(low, [640, 300], 720), 300);
});

test('頭上的小三角：只給最近的兩隻；倒了的、太遠的沒有；在村子裡都沒有', async () => {
  const { toMark } = await import('../fight/foes.js');
  const foe = (x, more) => ({ x, y: 0, isGone: false, awake: true, ...more });
  const foes = [foe(30), foe(10), foe(20), foe(50), foe(5, { isGone: true })];
  assert.deepEqual(toMark(foes, { x: 0, y: 0, isSafe: false }).map(({ x }) => x), [10, 20]);
  assert.deepEqual(toMark(foes, { x: 0, y: 0, isSafe: false }, ({ x }) => x > 10).map(({ x }) => x), [20, 30], '畫面外的不佔名額');
  assert.deepEqual(toMark([foe(43)], { x: 0, y: 0, isSafe: false }), []);
  assert.deepEqual(toMark(foes, { x: 0, y: 0, isSafe: true }), []);
});

test('衝到人就反彈，只撞一次，沒有穿到背後', () => {
  const p = open({ away: 3 });
  p.boar.heading = Math.PI;
  p.boar.anger = 9;
  p.boar.setMood('threat', .1);
  let nearest = Infinity;
  p.run(1.35, () => { nearest = Math.min(nearest, p.boar.x - p.player.x); });
  assert.ok(nearest > 1 - 6.8 * DT, '碰到的那一格就停，不再往裡擠');
  assert.ok(p.boar.x - p.player.x > 1.25, '再退出來');
  assert.equal(p.player.life, 86);
});

test('撞到人停住以後：普攻砍不斷這一次衝撞，喘完才輪到下一次；閃掉的照樣衝過去，不停在人旁邊', () => {
  const start = (more = {}) => {
    const p = open({ away: 3 });
    p.boar.heading = Math.PI;
    p.boar.setMood('threat', .1);
    p.boar.anger = 9;
    return Object.assign(p, more);
  };
  const [left, cut] = [start(), start()].map((p, i) => {
    const moods = [];
    let frames = 0;
    p.run(6, () => {
      frames++;
      if (i && p.boar.isHalted && !p.cutAt && p.boar.mood === 'charge') {
        p.cutAt = frames;
        const { x } = p.boar;
        p.boar.strike(20, p.player, MOVES.basic);
        p.boar.slideBack(.4);
        assert.ok(p.boar.x > x + .05, '停著的時候砍得退');
        assert.equal(p.boar.mood, 'charge');
      }
      if (p.boar.mood !== moods.at(-1)?.[1]) moods.push([frames, p.boar.mood]);
    });
    return moods.slice(0, 4);
  });
  assert.deepEqual(cut, left);
  const p = start();
  let through = false;
  p.run(1.9, () => {
    p.fight.untouchable = 1;
    through ||= p.boar.x < p.player.x - 1;
  });
  assert.ok(through && p.player.life === 100 && !p.heard.includes('halt'));
});

test('停頓中按閃避：恢復的第一格就閃開，那一格撞上來的打不到', () => {
  const p = open();
  p.isStill = true;
  p.fight.press(0);
  while (!(p.fight.stopFor > 0)) p.run(DT);
  assert.equal(p.fight.timeFor(DT), 0);
  p.fight.beat = 0;
  assert.equal(p.fight.do('basic'), false, '出招還是等停完');
  p.fight.press('dodge');
  p.fight.timeFor(1);
  p.fight.update(DT, p.intent, 0);
  p.fight.takes(14, p.boar, '野豬');
  assert.ok(p.fight.slide);
  assert.equal(p.player.life, 100);
});

test('普攻、劍技、最後一擊分開停；不吃掉跨過停頓的半格', () => {
  for (const [key, life, pause] of [['basic', 160, .05], [0, 160, .13], [1, 1, .20]]) {
    const p = open();
    p.boar.life = life;
    p.fight.do(key);
    p.run(.3);
    assert.equal(p.fight.stopFor, pause);
    assert.ok(Math.abs(p.fight.timeFor(pause + .01) - .01) < 1e-8);
  }
});

test('反手看連段；普攻不震，劍技只轉俯仰', () => {
  const basic = .05, back = .07, skill = .13, last = .20, hurt = .15;
  for (const [key, pause, degrees] of [['basic', basic, 0], ['back', back, 0], [0, skill, .3], ['kill', last, .7], ['hurt', hurt, .5]]) {
    const { fight, boar, player, run } = open();
    if (key === 'hurt') fight.takes(10, boar);
    else {
      if (key === 'kill') boar.life = 1;
      if (key === 'back') {
        fight.press('basic');
        run(.46);
        fight.timeFor(basic);
      }
      fight.press(key === 'back' || key === 'kill' ? 'basic' : key);
      run(.27);
    }
    assert.equal(fight.stopFor, pause);
    assert.equal(fight.timeFor(pause / 2), 0);
    assert.ok(Math.abs(fight.timeFor(pause / 2 + .01) - .01) < 1e-8);
    let pitch = 0;
    fight.effects.update = () => {};
    const camera = { rotateX: x => pitch = x, updateMatrixWorld() {} };
    fight.show(DT, camera, true);
    assert.ok(Math.abs(pitch * 180 / Math.PI - degrees) < 1e-8);
    fight.isStill = true;
    pitch = 0;
    fight.show(DT, camera, true);
    assert.equal(pitch, 0);
    if (key === 'hurt') {
      run(.5 - pause - .01);
      assert.ok(fight.do('basic'));
      assert.equal(player.life, 90);
    }
  }
});

test('踏入只補劍長，按後退或中途改按後退就不再踏，不擴大原有判定', () => {
  for (const [away, backAt, far] of [[1.5, Infinity, 0], [2.1, Infinity, .50], [3, Infinity, .6], [3, 0, 0], [3, 4, null]]) {
    const other = { x: 0, y: 0, strike() { assert.fail('原在範圍外'); } };
    const p = open({ away, fauna: { loners: { targets: [other] } } });
    p.isStill = true;
    const x = p.player.x;
    Object.assign(other, { x: x + 3.4, y: p.player.y });
    p.player.stepIn = (step, by) => { p.player.x += by; return by; };
    p.fight.update(DT, p.intent, 0);
    p.fight.press('basic');
    for (let i = 0; i < 12; i++) {
      if (i === backAt) p.intent.forward = -1;
      p.run(DT);
      assert.equal(p.boar.life, i === 11 ? 140 : 160);
      if (i === 3 && far === null) other.at = p.player.x;
    }
    if (far === null) assert.ok(p.player.x === other.at && other.at > x && other.at < x + .6);
    else assert.ok(Math.abs(p.player.x - x - far) < 1e-8);
  }
});

test('野豬挨劍技兩隻前蹄抬起來，後退至少半公尺；撞上當格停蹄聲', () => {
  const p = open();
  const x = p.boar.x;
  p.boar.strike(20, p.player, MOVES[0]);
  p.run(DT);
  assert.ok(p.boar.body.impact.rears && p.boar.body.impact.force === 1);
  p.run(.32);
  assert.ok(p.boar.x - x >= .5);
  const q = open();
  q.boar.setMood('threat', .1);
  q.run(1);
  assert.deepEqual(q.heard.filter(s => ['charge', 'halt'].includes(s)), ['charge', 'halt']);
});

test('慢一格跨過判定時，定住的是刀口，動作時間沒有倒退', () => {
  for (const key of ['basic', 0, 1, 2]) {
    const { fight, player, intent } = open();
    fight.update(DT, intent, 0);
    fight.press(key);
    let time = 0;
    while (time < MOVES[key].lasts * .45) {
      time += 1 / 30;
      fight.update(1 / 30, intent, 0);
    }
    assert.ok(Math.abs(player.stance.arm.swing.share - .45) < 1e-9);
    assert.ok(Math.abs(fight.move.share - time / MOVES[key].lasts) < 1e-9);
  }
});

test('照 main.js 的順序：往前跑、按「換一隻」回頭看著 B，腳還往前，出刀砍 B 不砍 A；自動看著對手開或關都一樣', async () => {
  const { EYE, FightEye } = await import('../play/fight-eye.js');
  for (const isOn of [true, false]) {
    const p = open({ away: 1.4 });
    Object.assign(p, { isStill: true, yaw: 0, intent: { forward: 1, right: 0, runs: true } });
    Object.assign(p.player, { heading: 0, speed: 5.6 });
    Object.assign(p.boar, { anger: 9 });
    const b = { x: p.player.x - 1.6, y: p.player.y, height: 0, tall: 1.2, isGone: false, isComing: false, chargesIn: null, isAngry: true, sinceHit: Infinity, kind: 'boar', heading: 0, speed: 0, strike() { b.isStruck = true; } };
    p.fight.fauna.loners = { targets: [b] };
    const eye = new FightEye({ isOn });
    p.fight.view = { eye, yaw: 0 };
    const frame = dt => {
      const steering = eye.steer(dt, p.intent, p.player, p.fight.view.yaw);
      p.yaw = steering;
      p.run(dt);
      p.fight.view.yaw += eye.update(dt, { player: p.player, foes: [p.boar, b], yaw: p.fight.view.yaw, half: 0.27, rig: EYE.tall, fight: p.fight, mayPlay: true });
    };
    frame(1 / 60);
    eye.target = p.boar;
    assert.ok(eye.next(p.player, p.fight));
    for (let i = 0; i < 17; i++) frame(1 / 60);
    assert.equal(eye.picked, b);
    assert.ok(Math.cos(p.fight.view.yaw) < -0.5 && Math.cos(p.yaw) > 0.9, '鏡頭看著後面，腳往前');
    Object.assign(b, { x: p.player.x - 2.3, y: p.player.y });
    p.fight.do('basic');
    assert.equal(p.fight.faced, b, isOn ? '開' : '關');
  }
});

test('一刀同時打倒一隻、砍中另一隻的破綻：停頓照打倒的，先後不影響', async () => {
  const { FEEL } = await import('../fight/feel.js');
  for (const isDeadFirst of [true, false]) {
    const p = open({ away: 2 });
    const made = (y, dies) => ({ x: p.player.x + 2, y: p.player.y + y, height: 0, tall: 0.9, kind: 'boar', isGone: false, isOpen: !dies, isComing: false, chargesIn: null, isAngry: true, body: null, strike: () => dies });
    const pair = [made(0, true), made(0.25, false)];
    if (!isDeadFirst) pair.reverse();
    const stops = [];
    const { fight } = p;
    fight.effects.shatter = () => {};
    p.boar.isGone = true;
    fight.fauna.loners = { targets: pair };
    p.player.heading = 0;
    p.yaw = 0;
    p.run(DT);
    fight.do('basic');
    for (let i = 0; i < 30; i++) {
      p.run(DT);
      stops.push(fight.stopFor ?? 0);
    }
    assert.ok(Math.max(...stops) > FEEL.stops.open + 0.02, `${isDeadFirst}：${Math.max(...stops)}`);
  }
});
