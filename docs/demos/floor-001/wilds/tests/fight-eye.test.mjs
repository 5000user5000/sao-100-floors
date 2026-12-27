// 打鬥的鏡頭（play/fight-eye.js）：看誰、轉多少、什麼時候放手。執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { EYE, FightEye, awayFor, bulkOf, farShareOf, lensAt, secondsFor, selfAt, shapeOf, slantOf, yawFor, zoomFor } from '../play/fight-eye.js';
import { wrapAngle } from '../lib/math.js';

const DT = 1 / 60;
const boar = (x, y, more = {}) => ({ kind: 'boar', x, y, heading: 0, speed: 0, tall: 0.9, isAngry: true, isComing: false, chargesIn: null, mood: 'spent', isGone: false, ...more });
const drawn = { isDrawn: true, sinceSwing: 0.1, slide: null };
const player = (more = {}) => ({ x: 0, y: 0, heading: 0, speed: 0, ...more });
// 跑 seconds 秒，回傳最後朝哪；each(第幾格, 朝哪)：每一格順便做什麼
function run(eye, { me = player(), foes, yaw = 0, seconds = 1, fight = drawn, half = 0.6, rig = EYE.wide, mayPlay = true, each = () => {} }) {
  for (let i = 0; i < seconds / DT; i++) {
    each(i, yaw);
    eye.turned(0, DT);
    yaw += eye.update(DT, { player: me, foes, yaw, half, rig, fight, mayPlay });
  }
  return yaw;
}
// 牠在畫面橫的哪裡：-1 左邊緣、1 右邊緣
function shownAt(me, foe, yaw, rig, half) {
  const lens = lensAt(me, yaw, rig);
  return -Math.tan(wrapAngle(Math.atan2(foe.y - lens.y, foe.x - lens.x) - yaw - slantOf(rig))) / Math.tan(half);
}

test('擺位：各種螢幕、遠近，牠都在中間偏右，自己在牠左邊、不擋住牠', () => {
  for (const [name, half] of [['wide', 0.67], ['square', 0.57], ['tall', 0.27]]) {
    for (const away of [1.6, 3, 5, 8]) {
      const rig = EYE[name];
      const foe = boar(away * Math.cos(1), away * Math.sin(1));
      const yaw = yawFor(player(), foe, rig, half);
      const at = shownAt(player(), foe, yaw, rig, half);
      const self = shownAt(player(), player(), yaw, rig, half);
      assert.ok(at > 0 && at < 0.5, `${name} ${away} 公尺：${at.toFixed(2)}`);
      assert.ok(self < at - 0.2, `${name} ${away} 公尺：自己在 ${self.toFixed(2)}`);
    }
  }
  // 拉到最近的時候，整個人（連披風寬半公尺）也沒有被切到
  for (const [name, plain] of [['wide', 0.79], ['square', 0.64], ['tall', 0.277]]) {
    const rig = EYE[name];
    const half = Math.atan(plain / rig.zoom);
    assert.ok(selfAt(rig) + Math.atan(0.25 / rig.away) < half, `${name}：自己 ${selfAt(rig).toFixed(2)}，畫面半邊 ${half.toFixed(2)}`);
  }
  assert.deepEqual([0.46, 1.44, 1.78].map(shapeOf), ['tall', 'square', 'wide']);
});

test('拉近幾倍：近身和五公尺外都讓牠佔四分之一以上；大的不會塞滿，站得比較遠', () => {
  const sees = 2 * Math.tan((24 * Math.PI) / 180);
  const share = (foe, away) => (bulkOf(foe) * zoomFor(foe, away, sees, EYE.wide)) / (away * sees);
  for (const away of [4.5, 6, 8]) assert.ok(share(boar(0, 0), away) >= 0.25, `${away}`);
  const wolf = { kind: 'wolf', tall: 1.2 };
  assert.ok(share(wolf, 5) < 0.6);
  assert.ok(awayFor(EYE.wide, wolf) > awayFor(EYE.wide, boar(0, 0)));
  assert.ok(Math.abs(awayFor(EYE.wide, boar(0, 0), 2) - awayFor(EYE.wide, boar(0, 0)) - EYE.perFoe) < 1e-9, '多一隻退半公尺');
  assert.ok(awayFor(EYE.wide, boar(0, 0), 9) <= EYE.wide.away + EYE.mostBack + 0.02);
  assert.equal(zoomFor(wolf, 1, sees, EYE.wide), 1, '不會推得比平常還遠');
});

// 牠突然到了 angle 那個方向，回傳每一格的速度，和幾秒後回到畫面裡、幾秒停下
function whip(angle, { rig = EYE.wide, half = 0.6, turns } = {}) {
  const eye = new FightEye();
  if (turns) eye.turns = turns;
  const foe = boar(4, 0);
  let yaw = run(eye, { foes: [foe], rig, half, seconds: 1.5 });
  Object.assign(foe, { x: 4 * Math.cos(angle), y: 4 * Math.sin(angle) });
  const wanted = yawFor(player(), foe, rig, half);
  const paces = [];
  let [back, rest] = [null, null];
  for (let i = 0; i < 120; i++) {
    eye.turned(0, DT);
    const step = eye.update(DT, { player: player(), foes: [foe], yaw, half, rig, fight: drawn, mayPlay: true });
    yaw += step;
    paces.push(step / DT);
    const left = Math.abs(wrapAngle(wanted - yaw));
    if (back === null && left < half) back = i * DT;
    if (rest === null && i && !step && !eye.turn) rest = i * DT;
  }
  return { paces, back, rest, left: wrapAngle(wanted - yaw) };
}

test('電腦和平板：牠離開五公尺就退回平常距離、少拉近一點，靠過來再拉近；手機不變', () => {
  const sees = 2 * Math.tan((24 * Math.PI) / 180);
  for (const rig of [EYE.wide, EYE.square]) {
    assert.equal(farShareOf(rig, 4), 0);
    assert.equal(farShareOf(rig, 6), 1);
    assert.ok(farShareOf(rig, 5) > 0.3 && farShareOf(rig, 5) < 0.7, '慢慢換，不會來回跳');
    assert.ok(zoomFor(boar(0, 0), 11, sees, rig, 1) < zoomFor(boar(0, 0), 11, sees, rig, 0));
  }
  assert.equal(farShareOf(EYE.tall, 9), 0);
});

test('轉多久：90 度以內半秒，再多慢慢放到 0.8 秒；手機再慢一點；快的那一種都在半秒內', () => {
  assert.ok(secondsFor(Math.PI / 2) <= 0.5 && secondsFor(0.3) <= 0.5);
  assert.ok(Math.abs(secondsFor(Math.PI) - 0.8) < 1e-9);
  assert.ok(secondsFor(2.4) > 0.5 && secondsFor(2.4) < 0.8);
  assert.ok(secondsFor(2, EYE.turns, EYE.tall.slower) > secondsFor(2));
  for (const off of [0.2, 1, 2, 3.1]) assert.ok(secondsFor(off, EYE.quick) <= 0.5);
});

test('轉得平順：頭尾緩、中間最快，不衝過頭，停得下來', () => {
  for (const angle of [0.9, 1.6, 2.6, -2.6]) {
    const { paces, rest, left } = whip(angle);
    const speeds = paces.map(Math.abs);
    const peak = speeds.indexOf(Math.max(...speeds));
    assert.ok(Math.abs(left) < 0.02, `${angle} 停在該看的地方`);
    assert.ok(paces.every(pace => pace * Math.sign(angle) >= -0.01), '不會折返');
    assert.ok(rest <= 0.85, `${rest}`);
    assert.ok(peak * DT > rest * 0.3 && peak * DT < rest * 0.7, '中間最快');
    assert.ok(speeds[0] < 1.2 && Math.max(...speeds) < 6.2, `${Math.max(...speeds)}`);
    for (let i = 1; i < speeds.length; i++) assert.ok(Math.abs(speeds[i] - speeds[i - 1]) < 1.2, '一格之內不會突然變快');
  }
});

test('衝到旁邊半秒內、衝到背後 0.8 秒內回到畫面裡；快的那一種都在半秒內', () => {
  assert.ok(whip(1.5).back <= 0.5);
  assert.ok(whip(3).back <= 0.8);
  assert.ok(whip(3, { rig: EYE.tall, half: 0.27 }).back <= 0.8, '直拿的手機');
  assert.ok(whip(3, { turns: EYE.quick }).back <= 0.5);
});

test('牠還好好地在畫面裡，鏡頭就不動', () => {
  const eye = new FightEye();
  const foe = boar(4, 0);
  const yaw = yawFor(player(), foe, EYE.wide, 0.6);
  const still = run(eye, { foes: [foe], yaw, each: i => { foe.y = -0.6 * Math.sin(i / 8); } });
  assert.equal(still, yaw);
});

test('玩家一轉就聽玩家的；停手一會才再帶；點一下滑鼠的抖動不算', () => {
  const eye = new FightEye();
  const foe = boar(0, 4);
  const settled = run(eye, { foes: [foe], seconds: 1.5 });
  eye.turned(0.01, DT);
  assert.ok(eye.sinceTurned > EYE.yields, '抖一下不算');
  eye.turned(0.2, DT);
  assert.equal(eye.update(DT, { player: player(), foes: [foe], yaw: settled + 1, half: 0.6, rig: EYE.wide, fight: drawn, mayPlay: true }), 0);
  const held = run(eye, { foes: [foe], yaw: settled + 1, seconds: EYE.yields - 0.1 });
  assert.equal(held, settled + 1, '這段時間完全不動');
  const wanted = yawFor(player(), foe, EYE.wide, 0.6);
  assert.ok(Math.abs(wrapAngle(run(eye, { foes: [foe], yaw: held, seconds: 2 }) - wanted)) < 0.05, '之後才帶回來');
});

test('按著還沒放開：停著不動也聽玩家的，放開才開始算', () => {
  const eye = new FightEye();
  const foe = boar(0, 4);
  for (let i = 0; i < 300; i++) {
    eye.turned(0, DT, true);
    assert.equal(eye.update(DT, { player: player(), foes: [foe], yaw: 0, half: 0.6, rig: EYE.wide, fight: drawn, mayPlay: true }), 0);
  }
  assert.equal(run(eye, { foes: [foe], seconds: EYE.yields - 0.1 }), 0);
  assert.ok(run(eye, { foes: [foe], seconds: 1.5 }) > 0.5);
});

test('一直輕輕拖著也算在轉', () => {
  const eye = new FightEye();
  for (let i = 0; i < 60; i++) eye.turned(0.006, DT);
  assert.ok(eye.sinceTurned < 0.1);
});

test('看誰：認定一隻就不亂換；打到別隻、牠倒下、按鍵、自己轉過去看，才換', () => {
  const eye = new FightEye();
  const [near, side] = [boar(3, 0), boar(0, 3.5)];
  const foes = [near, side, boar(5, 5, { isAngry: false })];
  run(eye, { foes, seconds: 0.2 });
  assert.equal(eye.target, near);
  near.x = 5;
  run(eye, { foes, seconds: 0.2 });
  assert.equal(eye.target, near, '別隻比較近也不換');
  side.sinceHit = 0;
  run(eye, { foes, seconds: DT });
  assert.equal(eye.target, side, '打到牠了');
  side.sinceHit = 1;
  assert.ok(eye.next(player()));
  assert.equal(eye.target, near);
  near.isGone = true;
  run(eye, { foes, seconds: EYE.lingers - 0.1 });
  assert.equal(eye.target, null, '最後一擊先看著牠倒下');
  run(eye, { foes, seconds: 0.2 });
  assert.equal(eye.target, side, '再看下一隻');
  assert.equal(eye.beaten, 1);
  assert.equal(eye.next(player()), false, '只剩一隻');
  near.isGone = false;
  eye.turned(0.5, DT);
  for (let i = 0; i < 20; i++) {
    eye.turned(0, DT);
    eye.update(DT, { player: player(), foes, yaw: 0, half: 0.6, rig: EYE.wide, fight: drawn, mayPlay: true });
  }
  assert.equal(eye.target, near, '玩家自己轉到牠面前');
});

test('停頓中按 R 換一隻：不會因為剛打到原來那隻，又切回去；再打到一次才換回來', () => {
  const eye = new FightEye();
  const [a, b] = [boar(3, 0), boar(0, 3.5)];
  const foes = [b, a];
  run(eye, { foes, seconds: DT });
  a.sinceHit = 0;
  run(eye, { foes, seconds: DT });
  assert.equal(eye.target, a);
  a.sinceHit = DT; // 停著的時候秒數不走
  eye.wasTurning = true; // 剛自己轉過鏡頭也一樣
  assert.ok(eye.next(player()));
  run(eye, { foes, seconds: 0.2 });
  assert.equal(eye.target, b);
  a.sinceHit = 0;
  run(eye, { foes, seconds: DT });
  assert.equal(eye.target, a);
});

// 按「看牠」以後跑 seconds 秒。回傳最後朝哪
const bearingTo = (me, foe) => Math.atan2(foe.y - me.y, foe.x - me.x);
test('看牠：只有一隻，按一下 0.25 秒轉過去；關掉自動看著對手的人也一樣，只轉這一次', () => {
  for (const isOn of [true, false])
    for (const [rig, half] of [[EYE.wide, 0.6], [EYE.tall, 0.27]])
      for (const at of [[-4, 0.3], [0.5, 4], [3, -4]]) {
        const eye = new FightEye({ isOn });
        const foe = boar(...at);
        const still = { isDrawn: false, sinceSwing: Infinity }; // 還沒拔劍，背後的本來不會轉
        eye.isOn = false;
        let yaw = run(eye, { foes: [foe], fight: still, rig, half });
        assert.equal(yaw, 0, '沒按以前不動');
        eye.isOn = isOn;
        assert.ok(eye.look(player()));
        yaw = run(eye, { foes: [foe], yaw, fight: still, rig, half, seconds: EYE.looks + DT });
        assert.ok(Math.abs(shownAt(player(), foe, yaw, rig, half)) < 0.75, `${at} 在畫面裡：${shownAt(player(), foe, yaw, rig, half)}`);
        assert.ok(Math.abs(wrapAngle(yaw - yawFor(player(), foe, rig, half))) < 0.02);
        if (isOn) continue;
        Object.assign(foe, { x: -foe.x, y: -foe.y });
        assert.equal(run(eye, { foes: [foe], yaw, fight: still, rig, half }), yaw, '之後牠跑到背後，不跟');
      }
});

test('看牠：十五公尺內才挑得到，挑了以後二十公尺才放；牠還在動也看得到；自己動手轉鏡頭就停', () => {
  const eye = new FightEye({ isOn: false });
  const foe = boar(-(EYE.within + 1), 0);
  run(eye, { foes: [foe], seconds: DT });
  assert.equal(eye.look(player()), false);
  foe.x = -(EYE.within - 1);
  run(eye, { foes: [foe], seconds: DT });
  assert.ok(eye.look(player()));
  foe.x = -(EYE.lets - 1);
  let yaw = run(eye, { foes: [foe], seconds: 0.3 });
  assert.equal(eye.picked, foe);
  assert.ok(Math.abs(shownAt(player(), foe, yaw, EYE.wide, 0.6)) < 0.75);
  foe.x = -(EYE.lets + 1);
  run(eye, { foes: [foe], yaw, seconds: DT });
  assert.equal(eye.picked, null);
  Object.assign(foe, { x: 0, y: 5 });
  run(eye, { foes: [foe], yaw: 0, seconds: DT });
  eye.look(player());
  yaw = run(eye, { foes: [foe], each: () => { foe.x -= 6 * DT; }, seconds: EYE.looks });
  assert.ok(Math.abs(shownAt(player(), foe, yaw, EYE.wide, 0.6)) < 0.75, '一邊轉牠一邊跑');
  eye.look(player());
  yaw = run(eye, { foes: [foe], seconds: 0.1 });
  eye.turned(0.2, DT);
  assert.equal(eye.update(DT, { player: player(), foes: [foe], yaw, half: 0.6, rig: EYE.wide, fight: drawn, mayPlay: true }), 0);
});

test('逃跑時按：鏡頭回頭看一眼，按著的方向不變；放開再按，或自己把鏡頭轉回前面，才照鏡頭的方向', () => {
  const forward = { forward: 1, right: 0 };
  for (const isOn of [true, false])
    for (const others of [[], [boar(-6, 2)]]) {
      const eye = new FightEye({ isOn });
      const me = player({ speed: 6 });
      const foes = [boar(-5, 0), ...others];
      const flees = { me, foes, fight: { isDrawn: true, sinceSwing: 3, slide: null } };
      eye.steer(DT, forward, me, 0);
      assert.equal(run(eye, { ...flees, each: (i, at) => eye.steer(DT, forward, me, at) }), 0, '本來就不把人轉回去');
      assert.ok(others.length ? eye.next(me, flees.fight) : eye.look(me));
      const feet = [];
      let yaw = run(eye, { ...flees, each: (i, at) => feet.push(eye.steer(DT, forward, me, at)) });
      assert.ok(Math.abs(wrapAngle(yaw - bearingTo(me, eye.target))) < 0.6, '看得到牠');
      assert.deepEqual(new Set(feet), new Set([0]), '腳照樣往前');
      eye.turned(0.5, DT);
      assert.equal(eye.steer(DT, forward, me, 1.5), 0, '鏡頭轉到一半，不掉頭往牠那裡跑');
      eye.turned(0.5, DT);
      assert.equal(eye.steer(DT, forward, me, 0.2), 0.2, '轉回前面了，照鏡頭');
      eye.look(me);
      yaw = run(eye, { ...flees, yaw: 0.2 });
      eye.steer(DT, { forward: 0, right: 0 }, me, yaw);
      assert.ok(Math.abs(wrapAngle(eye.steer(DT, forward, me, yaw) - yaw)) < 0.01, '放開再按');
    }
});

test('一邊逃一邊回頭看：看 1.5 秒，花 0.35 秒自己轉回跑的方向，腳不歪；再按就再看一次', () => {
  const forward = { forward: 1, right: 0 };
  for (const isOn of [true, false])
    for (const what of ['foe', 'sight']) {
      const eye = new FightEye({ isOn });
      const me = player({ speed: 6 });
      const foes = what === 'foe' ? [boar(-6, 1)] : [];
      const flees = { me, foes, fight: { isDrawn: true, sinceSwing: 3, slide: null } };
      eye.steer(DT, forward, me, 0);
      run(eye, { ...flees, seconds: DT });
      const feet = [];
      const each = (i, at) => feet.push(eye.steer(DT, forward, me, at));
      for (let again = 0; again < 2; again++) {
        assert.ok(eye.look(me, { x: -9, y: 2 }));
        let yaw = run(eye, { ...flees, each, seconds: EYE.looks + EYE.returns.after - 0.1 });
        assert.ok(Math.abs(yaw) > 2, '還在看');
        yaw = run(eye, { ...flees, each, yaw, seconds: 0.1 + EYE.returns.seconds + 4 * DT });
        assert.ok(Math.abs(wrapAngle(yaw)) < 0.01, `轉回來了，差 ${wrapAngle(yaw).toFixed(2)}`);
        assert.equal(run(eye, { ...flees, each, yaw, seconds: 1 }), yaw, '不再自己轉過去');
      }
      assert.ok(feet.every(way => Math.abs(wrapAngle(way)) < 0.01), '腳照樣往前');
    }
});

test('站著、正在打、自己拖了鏡頭：不自動轉回來', () => {
  const forward = { forward: 1, right: 0 };
  for (const why of ['站著', '在打', '拖了']) {
    const eye = new FightEye({ isOn: false });
    const me = player({ speed: why === '站著' ? 0 : 6 });
    const scene = { me, foes: [boar(-6, 1)], fight: { isDrawn: true, sinceSwing: why === '在打' ? 0.5 : 3, slide: null } };
    const push = why === '站著' ? { forward: 0, right: 0 } : forward;
    eye.steer(DT, push, me, 0);
    run(eye, { ...scene, seconds: DT });
    eye.look(me);
    let yaw = run(eye, { ...scene, each: (i, at) => eye.steer(DT, push, me, at), seconds: 0.5 });
    if (why === '拖了') eye.turned(0.2, DT);
    const was = yaw;
    yaw = run(eye, { ...scene, yaw, each: (i, at) => eye.steer(DT, push, me, at), seconds: 3 });
    assert.equal(yaw, was, why);
  }
});

test('劍還沒拔出來時按「換一隻」：自己按的一定轉過去，不像自動的那樣先不轉', () => {
  const eye = new FightEye();
  const foes = [boar(4, 0), boar(-5, 1)];
  const calm = { isDrawn: false, sinceSwing: Infinity, slide: null };
  assert.equal(run(eye, { foes, fight: calm }), 0);
  assert.ok(eye.next(player(), calm));
  const yaw = run(eye, { foes, fight: calm, seconds: EYE.looks + DT });
  assert.equal(eye.target, foes[1]);
  assert.ok(Math.abs(shownAt(player(), foes[1], yaw, EYE.wide, 0.6)) < 0.75);
});

test('挑的那一隻：按換一隻、看牠都算；打到別隻、牠倒下、自己轉去看別隻，就不算了', () => {
  const eye = new FightEye();
  const [near, side] = [boar(3, 0), boar(0, 3.5)];
  const foes = [near, side];
  run(eye, { foes, seconds: 0.2 });
  assert.equal(eye.picked, null, '自動看的不算');
  assert.ok(eye.next(player()));
  assert.equal(eye.picked, side);
  side.sinceHit = near.sinceHit = 0; // 一刀掃到兩隻
  run(eye, { foes, seconds: DT });
  assert.equal(eye.picked, side);
  side.sinceHit = near.sinceHit = 1;
  run(eye, { foes, seconds: DT });
  near.sinceHit = 0;
  run(eye, { foes, seconds: DT });
  assert.deepEqual([eye.target, eye.picked], [near, null]);
  near.sinceHit = 1;
  eye.next(player());
  side.isGone = true;
  run(eye, { foes, seconds: DT });
  assert.equal(eye.picked, null);
});

test('鈕上寫什麼：一隻「看牠」、兩隻以上「換一隻」、沒在打就沒有；鍵盤 R 也是這一顆', async () => {
  const keys = {};
  const node = () => ({ style: {}, append() {}, setAttribute() {} });
  const kept = { addEventListener: globalThis.addEventListener, document: globalThis.document, matchMedia: globalThis.matchMedia };
  Object.assign(globalThis, { addEventListener: (name, fn) => { keys[name] = fn; }, matchMedia: () => ({ matches: true }), document: { createElement: node, body: { append() {}, classList: { toggle() {} } } } });
  try {
    const { FightWatch } = await import('../play/fight-watch.js');
    const eye = new FightEye();
    let mayPlay = true;
    const watch = new FightWatch({ eye, player: player(), fight: drawn, canvas: { addEventListener() {} }, isTouch: true, canPlay: () => mayPlay, say() {} });
    assert.equal(eye.isOn, false, '容易暈的人先關著');
    const foes = [boar(0, 4)];
    assert.equal(watch.pill, null);
    run(eye, { foes, seconds: DT });
    assert.equal(watch.pill.text, '看牠');
    const press = () => keys.keydown({ code: 'KeyR' });
    mayPlay = false;
    press();
    assert.equal(run(eye, { foes }), 0, '不能動的時候不理');
    mayPlay = true;
    press();
    const yaw = run(eye, { foes });
    assert.ok(yaw > 1);
    watch.pill.go();
    foes.push(boar(0, -4));
    run(eye, { foes, yaw, seconds: DT });
    assert.equal(watch.pill.text, '換一隻');
    press();
    assert.equal(eye.picked, foes[1]);
    assert.ok(run(eye, { foes, yaw }) !== yaw, '關掉的人按「換一隻」也轉這一次');
  } finally {
    Object.assign(globalThis, kept);
  }
});

test('不惹牠的野獸、不能打的時候、太遠的，都不管', () => {
  const eye = new FightEye();
  assert.equal(run(eye, { foes: [boar(0, 3, { isAngry: false })] }), 0);
  assert.equal(run(eye, { foes: [boar(0, EYE.within + 1)] }), 0);
  assert.equal(run(eye, { foes: [boar(0, 3)], mayPlay: false }), 0);
  assert.equal(eye.target, null);
});

test('關掉以後鏡頭不自己轉；邊緣的光還在', () => {
  const eye = new FightEye({ isOn: false });
  assert.equal(run(eye, { foes: [boar(0, 4, { chargesIn: 0.5, mood: 'threat' })] }), 0);
  assert.ok(eye.threats.left > 0.9);
});

test('還沒開打，不會突然把人轉到背後；背對著牠跑走也不轉', () => {
  const foe = boar(-5, 1, { isAngry: false, isComing: true, chargesIn: 1, mood: 'threat' });
  assert.equal(run(new FightEye(), { foes: [foe], fight: { isDrawn: false, sinceSwing: Infinity } }), 0);
  const eye = new FightEye();
  const flees = { me: player({ speed: 6 }), foes: [boar(-5, 0)], fight: { isDrawn: true, sinceSwing: 3 } };
  assert.equal(run(eye, flees), 0);
  assert.ok(run(eye, { ...flees, fight: drawn }) !== 0, '邊跑邊打就要看');
});

test('邊緣的光：看不到又要撲來的才亮，在牠那一邊；看得到、只是站著的不亮', () => {
  const still = { isDrawn: false, sinceSwing: Infinity };
  const lit = (foe, yaw = 0) => {
    const eye = new FightEye({ isOn: false });
    run(eye, { foes: [foe], yaw, fight: still, seconds: 0.5 });
    return Object.entries(eye.threats).filter(([, share]) => share > 0.5).map(([side]) => side);
  };
  const comes = { chargesIn: 0.6, mood: 'threat' };
  assert.deepEqual(lit(boar(0, 5, comes)), ['left']);
  assert.deepEqual(lit(boar(0, -5, comes)), ['right']);
  assert.deepEqual(lit(boar(-6, 0.4, comes)), ['behind']);
  assert.deepEqual(lit(boar(6, 0, comes)), []);
  assert.deepEqual(lit(boar(0, 5)), [], '在喘氣');
  assert.deepEqual(lit(boar(0, 5, { mood: 'charge' })), ['left']);
  assert.deepEqual(lit(boar(0, 5, { bite: {} })), ['left']);
  assert.deepEqual(lit(boar(0, 5, { bite: {}, isOpen: true })), [], '撲空了，露出破綻');
});

test('按著的方向：鏡頭自己轉到背後時不跟著掉頭，放開再按才照新的；沒在打就和原來一樣', () => {
  const eye = new FightEye();
  const foe = boar(3, 0);
  const forward = { forward: 1, right: 0 };
  const still = { forward: 0, right: 0 };
  let yaw = run(eye, { foes: [foe] });
  assert.ok(Math.abs(eye.steer(DT, forward, player(), yaw)) < 0.01, '往前就是往牠那裡');
  foe.x = -4;
  yaw = run(eye, { foes: [foe], yaw, each: (i, at) => assert.ok(Math.abs(wrapAngle(eye.steer(DT, forward, player(), at))) < 0.6, '還是往原來那邊走') });
  eye.steer(DT, still, player(), yaw);
  assert.ok(Math.abs(wrapAngle(eye.steer(DT, forward, player(), yaw) - Math.PI)) < 0.1);
  const calm = new FightEye();
  for (const at of [0, 0.4, 2, -1]) {
    calm.update(DT, { player: player(), foes: [], yaw: at, half: 0.6, rig: EYE.wide, fight: drawn, mayPlay: true });
    calm.turned(0.3, DT);
    assert.equal(calm.steer(DT, forward, player(), at), at);
  }
});

test('背後有怪、還沒拔劍：鏡頭沒有轉過去，往前就還是鏡頭的前面；拔了劍、放開再按，才是往牠那裡', () => {
  const eye = new FightEye();
  const foe = boar(-8, 0, { isAngry: false, isComing: true, chargesIn: 1, mood: 'threat' });
  const [forward, still] = [{ forward: 1, right: 0 }, { forward: 0, right: 0 }];
  eye.steer(DT, still, player(), 0);
  assert.equal(run(eye, { foes: [foe], fight: { isDrawn: false, sinceSwing: Infinity } }), 0);
  eye.steer(DT, still, player(), 0); // 站著的每一格都在算
  assert.equal(eye.steer(DT, forward, player(), 0), 0);
  const yaw = run(eye, { foes: [foe], fight: drawn });
  assert.equal(eye.steer(DT, forward, player(), yaw), 0, '一直按著的，不跟著鏡頭掉頭');
  eye.steer(DT, still, player(), yaw);
  assert.ok(Math.abs(wrapAngle(eye.steer(DT, forward, player(), yaw) - Math.PI)) < 0.1);
});

test('打倒過幾隻，就不必再寫驚嘆號', () => {
  const eye = new FightEye();
  for (let i = 0; i < EYE.knows; i++) {
    assert.equal(eye.knowsThem, false);
    const foe = boar(3, 0);
    run(eye, { foes: [foe], seconds: DT * 2 });
    foe.isGone = true;
    run(eye, { foes: [foe], seconds: DT * 2 });
  }
  assert.equal(eye.knowsThem, true);
});

test('剛打倒一隻、鏡頭還停著的時候按「換一隻」：馬上看最近的那隻', () => {
  const eye = new FightEye();
  const [dead, near, far] = [boar(2, 0), boar(0, 4), boar(-7, 0)];
  const foes = [dead, near, far];
  run(eye, { foes, seconds: 0.3 });
  assert.equal(eye.target, dead);
  dead.isGone = true;
  run(eye, { foes, seconds: 0.1 });
  assert.equal(eye.target, null, '先停一下');
  assert.ok(eye.next(player(), drawn));
  assert.equal(eye.picked, near);
  assert.ok(run(eye, { foes, seconds: 0.4 }) > 1);
});

test('兩隻都貼在身上：換了一隻，鏡頭就轉到那一隻', () => {
  const eye = new FightEye();
  const foes = [boar(0.8, 0), boar(-0.9, 0)];
  const calm = { isDrawn: false, sinceSwing: Infinity, slide: null };
  let yaw = run(eye, { foes, fight: calm, seconds: 1 });
  assert.ok(eye.next(player(), calm));
  yaw = run(eye, { foes, yaw, fight: calm, seconds: 1 });
  assert.equal(eye.target, foes[1]);
  assert.ok(Math.cos(yaw - bearingTo(player(), foes[1])) > 0.3, `朝 ${yaw.toFixed(2)}`);
});
