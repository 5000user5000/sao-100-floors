// 好幾件事同時可以做的時候，哪一顆鈕先（play/near-actions.js）；好幾件事都想轉鏡頭的時候，聽誰的（play/follow-camera.js）。
// 執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import './load-map.js';
import { nearActions, offerFor } from '../play/near-actions.js';
import { seats } from '../play/touch/layout.js';
import { glanceAt } from '../legs/meadow/glance.js';
import { Wayside } from '../play/wayside.js';
import { EYE } from '../play/fight-eye.js';
const three = (() => {
  try {
    return pathToFileURL(createRequire(import.meta.url).resolve('three')).href;
  } catch {
    return null;
  }
})();
const drawn = three ? test : (name, run) => test(name, { skip: '沒有裝 three' }, run); // 要用到 three 的
if (three) registerHooks({
  resolve(id, ctx, next) {
    if (id === 'three') return { url: three, shortCircuit: true };
    if (id.startsWith('three/addons/')) return { url: new URL(`../examples/jsm/${id.slice(13)}`, three).href, shortCircuit: true };
    return next(id, ctx);
  },
});
const { Deeds } = !three ? {} : await import('../play/deeds.js');
const { FollowCamera } = !three ? {} : await import('../play/follow-camera.js');
const THREE = !three ? null : await import('three');

const pill = text => ({ key: text, text, go() {} });
const TALK = pill('跟羅夫說話');
const WATCH = pill('看牠');
const shown = parts => nearActions({ hail: null, deed: null, watch: null, isGlance: false, ...parts }).map(({ text }) => text);

test('兩件一起出現：每一種都照表排', () => {
  for (const [parts, wanted] of [
    [{}, []],
    [{ hail: TALK }, ['跟羅夫說話']],
    [{ watch: WATCH }, ['看牠']],
    [{ deed: pill('看一眼'), isGlance: true }, ['看一眼']],
    [{ hail: TALK, watch: WATCH }, ['跟羅夫說話', '看牠']],
    [{ hail: TALK, watch: pill('換一隻') }, ['跟羅夫說話', '換一隻']],
    [{ hail: TALK, deed: pill('看一眼'), isGlance: true }, ['跟羅夫說話', '看一眼']],
    [{ watch: WATCH, deed: pill('看一眼'), isGlance: true }, ['看牠', '看一眼']],
    ...['進城', '坐後面', '坐在火堆旁', '坐下休息'].flatMap(text => [
      [{ hail: TALK, deed: pill(text) }, ['跟羅夫說話', text]],
      [{ watch: WATCH, deed: pill(text) }, [text, '看牠']],
    ]),
  ]) assert.deepEqual(shown(parts), wanted, wanted.join('＋'));
});

test('三件一起出現：只有兩格，最後面的收掉；「看一眼」讓給「看牠」，「看牠」讓給開門、上車、坐下', () => {
  for (const text of ['進城', '坐後面', '坐在火堆旁', '坐下休息']) assert.deepEqual(shown({ hail: TALK, deed: pill(text), watch: WATCH }), ['跟羅夫說話', text]);
  assert.deepEqual(shown({ hail: TALK, deed: pill('看一眼'), watch: WATCH, isGlance: true }), ['跟羅夫說話', '看牠']);
});

test('「看一眼」已經擺在格子上，怪來了一樣讓出來', () => {
  const glance = { hail: TALK, deed: pill('看一眼'), isGlance: true };
  const keys = parts => nearActions({ watch: null, ...parts }).map(({ key }) => key);
  let sat = seats([null, null], keys(glance));
  assert.ok(sat.includes('看一眼'));
  sat = seats(sat, keys({ ...glance, watch: WATCH }));
  assert.deepEqual(sat, ['跟羅夫說話', '看牠']);
});

// 真的 Deeds：同一個地方什麼都有，一件一件拿掉，看輪到誰
drawn('順手的事只出一件：上車 → 火堆 → 說話 → 開門 → 路邊小事 → 椅子、躺下、坐下休息 → 看一眼', () => {
  const player = { x: 24, y: 0, heading: Math.PI, speed: 6, life: 100 };
  const deeds = new Deeds({ townsfolk: { nearest: null, people: [], deeds: new Set() }, say() {} });
  deeds.wayside = new Wayside([{ kind: 'cairn', x: 0, y: 0 }]);
  deeds.glance = glanceAt(deeds.wayside.spots, { fight: {}, fauna: {}, isTouch: true, say() {}, hud: { messageSeconds: 0 }, view: {} });
  const offer = () => {
    deeds.update(0.02, player, {});
    return deeds.offer?.text;
  };
  deeds.findOffer = () => ({ text: '坐後面' });
  deeds.townsfolk.nearest = { info: { name: '羅夫' } };
  deeds.exits.push({ spot: player, reach: 1, text: '進城' });
  assert.equal(offer(), '坐後面');
  deeds.findOffer = () => null;
  assert.equal(offer(), '跟羅夫說話');
  deeds.townsfolk.nearest = null;
  assert.equal(offer(), '進城');
  deeds.exits.pop();
  assert.equal(offer(), '看一眼');
  Object.assign(player, { speed: 0, life: 40 });
  assert.equal(offer(), '坐下休息', '站著、血少了：先坐下');
  Object.assign(player, { x: 1, speed: 6 });
  assert.equal(offer(), '放一顆石頭上去');
});

test('打鬥、上課、倒下、換頁的時候不出順手的事；坐在車上一定下得了車；拔著劍不提坐下', () => {
  const door = { text: '進城' };
  assert.equal(offerFor({ offer: door }), door);
  assert.equal(offerFor({ offer: null }), null);
  for (const why of ['isDown', 'isLeaving', 'isBusy']) assert.equal(offerFor({ offer: door, [why]: true }), null, why);
  assert.equal(offerFor({ offer: door, isBusy: true, isRiding: true }), door);
  assert.equal(offerFor({ offer: door, isDrawn: true }), door);
  assert.equal(offerFor({ offer: { rests: true }, isDrawn: true }), null);
  assert.equal(offerFor({ offer: { canLook: () => false } }), null);
  assert.ok(offerFor({ offer: { canLook: () => true } }));
});

test('說話（包括把皮給他看）、看腰上的新劍的時候，右手這兩格是空的', () => {
  const main = readFileSync(new URL('../main.js', import.meta.url), 'utf8');
  assert.match(main, /thumbs\?\.update\(beat, canPlay\(\) && view\.hip === null[^?]*\? nearActions\([\s\S]*?\)\s*: \[\]\);/);
  assert.match(main, /const canPlay = \(\) => [^;]*!host\?\.holdsPlayer;/);
  assert.match(main, /hail: free && host\?\.hail/);
  assert.match(main, /watch: free && fightWatch\.pill/);
});

test('字讓開右手的鈕：上面那一格有鈕就讓到它上面；橫拿時「坐下」不在鈕的底下', () => {
  const css = readFileSync(new URL('../wilds.css', import.meta.url), 'utf8');
  assert.match(css, /\.touch:has\(\.tc-pill \+ \.tc-pill:not\(\[hidden\]\)\) #tell \{ bottom: calc\(394px/);
  assert.match(css, /@media \(max-height: 480px\) \{ \.touch #sit \{ top: 0; right: calc\(100% \+ 10px\)/);
});

// ---- 鏡頭聽誰的

const DT = 1 / 60;
const SPOT = { x: 18, y: 6 };
function lens() {
  const view = new FollowCamera(new THREE.PerspectiveCamera(62, 390 / 844), { distance: 5.2 });
  const player = { x: 0, y: 0, height: 0, speed: 6, heading: 0, walls: [], solids: [], figure: { mesh: new THREE.Group() } };
  const fight = { isDrawn: false, sinceSwing: Infinity };
  view.battle = { foes: [], fight, mayPlay: true };
  const boar = (x, y) => ({ x, y, height: 0, tall: 0.9, kind: 'boar', heading: 0, speed: 0, isAngry: true, chargesIn: null, sinceHit: Infinity, bite: null });
  const forward = { forward: 1, right: 0 };
  const it = { view, player, fight, boar, feet: [], seen: [], threat: false };
  it.run = seconds => {
    for (let t = 0; t < seconds - 1e-9; t += DT) {
      it.feet.push(view.steer(DT, forward, player));
      view.update(DT, player, 9, it.threat);
      it.seen.push(view.yaw + view.glance.yaw);
    }
    return it.seen.at(-1);
  };
  it.run(DT);
  return it;
}
const jumps = seen => Math.max(...seen.slice(1).map((yaw, i) => Math.abs(yaw - seen[i])));

drawn('看一眼的時候按看牠：從現在的角度接著轉，不先彈回來；腳照樣往前', () => {
  const it = lens();
  it.view.lookAside(SPOT);
  it.run(0.4);
  assert.ok(it.view.glance.yaw > 0.25);
  it.view.battle.foes = [it.boar(-6, -3)];
  it.fight.isDrawn = true;
  it.run(DT); // 這一格知道有牠；還在逃跑，不會自己轉
  it.view.lookAside(SPOT);
  it.run(0.3);
  const from = it.seen.length;
  assert.ok(it.view.eye.look(it.player));
  it.run(EYE.looks + DT);
  assert.equal(it.view.aside, null);
  assert.equal(it.view.glance.yaw, 0);
  assert.ok(jumps(it.seen.slice(from - 1)) < 0.35, `一格最多轉 ${jumps(it.seen.slice(from - 1)).toFixed(2)}`);
  assert.ok(Math.cos(it.view.yaw - Math.atan2(-3, -6)) > 0.8, '看到牠了');
  assert.deepEqual(new Set(it.feet), new Set([0]));
});

drawn('玩家自己拖，贏過每一種', () => {
  for (const what of ['看牠', '看塘邊', '看一眼', '有怪過來']) {
    const it = lens();
    if (what === '看牠' || what === '有怪過來') it.view.battle.foes = [it.boar(-6, 0)];
    if (what === '有怪過來') Object.assign(it.player, { speed: 0 }), (it.fight.isDrawn = true);
    it.run(DT);
    if (what === '看牠') it.view.eye.look(it.player);
    if (what === '看塘邊') it.view.eye.look(it.player, { x: -9, y: 2 });
    if (what === '看一眼') it.view.lookAside(SPOT);
    it.run(0.1);
    it.view.turn({ yaw: 0.1, tilt: 0 });
    it.view.isHeld = true;
    const { yaw } = it.view;
    it.run(0.5);
    assert.equal(it.view.yaw, yaw, what);
    assert.equal(it.view.glance.yaw, 0, what);
  }
});

drawn('有怪過來：看一眼、看塘邊都讓開；按過的看牠照樣轉完', () => {
  const glance = lens();
  glance.view.lookAside(SPOT);
  glance.run(0.3);
  glance.threat = true;
  glance.run(DT);
  assert.equal(glance.view.aside, null);
  const pond = lens();
  pond.view.eye.look(pond.player, { x: -9, y: 2 });
  pond.run(0.1);
  assert.ok(pond.view.eye.sight);
  pond.view.battle.foes = [pond.boar(7, 0)];
  pond.run(DT);
  assert.equal(pond.view.eye.sight, null);
  assert.equal(pond.view.eye.target, pond.view.battle.foes[0]);
  const look = lens();
  const [near, far] = [look.boar(-6, 0), look.boar(5, -5)];
  look.view.battle.foes = [near];
  look.run(DT);
  look.view.eye.look(look.player);
  look.run(0.1);
  look.view.battle.foes.push(far);
  look.threat = true;
  look.run(EYE.looks);
  assert.equal(look.view.eye.picked, near);
  assert.ok(Math.cos(look.view.yaw - Math.PI) > 0.8);
});

test('正回頭看的時候，前面的東西不出「看一眼」；轉回前面又有', () => {
  const player = { x: 24, y: 0, heading: Math.PI, speed: 6 };
  const view = { yaw: Math.PI };
  const glance = glanceAt([{ kind: 'cairn', x: 0, y: 0 }], { fight: {}, fauna: {}, isTouch: true, say() {}, hud: { messageSeconds: 0 }, view });
  assert.equal(glance(player, {})?.text, '看一眼');
  view.yaw = 0.3;
  assert.equal(glance(player, {}), null);
  view.yaw = Math.PI - 0.5;
  assert.equal(glance(player, {})?.text, '看一眼');
});

drawn('沒有在打也能看塘邊那一幕：四分之一秒轉到，直拿的畫面裡有，腳照樣往前；只轉一次', () => {
  const it = lens();
  const sight = { x: -11, y: 3 };
  assert.equal(it.view.eye.look(it.player), false, '沒有戲、沒有怪：按了沒事');
  assert.ok(it.view.eye.look(it.player, sight));
  it.run(EYE.looks + DT);
  const spot = new THREE.Vector3(sight.x, 0.6, -sight.y).project(it.view.camera);
  assert.ok(Math.abs(spot.x) < 0.6 && spot.z < 1, `在畫面的 ${spot.x.toFixed(2)}`);
  assert.deepEqual(new Set(it.feet), new Set([0]));
  assert.equal(it.view.eye.isLooking, false);
  assert.equal(it.view.eye.picked, null, '不是要砍的');
  const { yaw } = it.view;
  it.run(0.5);
  assert.equal(it.view.yaw, yaw);
});

drawn('正被帶去看風景的時候按「看牠」：牠在直拿的畫面裡，不會被風景推出去', () => {
  const it = lens();
  it.view.focus = { x: 0, y: 15, height: 0, zoom: 1.1 };
  it.run(1.5);
  assert.ok(it.view.glance.yaw > 0.5);
  it.view.battle.foes = [it.boar(-6, 0)];
  it.run(DT);
  const from = it.seen.length;
  it.view.eye.look(it.player);
  it.run(EYE.looks + DT);
  const spot = new THREE.Vector3(-6, 0.5, 0).applyMatrix4(new THREE.Matrix4()).project(it.view.camera);
  assert.ok(Math.abs(spot.x) < 0.8 && spot.z < 1, `在畫面的 ${spot.x.toFixed(2)}`);
  assert.ok(jumps(it.seen.slice(from - 1)) < 0.4);
  it.run(1.2);
  assert.ok(Math.abs(it.view.glance.yaw) < 0.01, '還在看牠：風景等一等');
});

drawn('抬頭看風景的時候按「看牠」：上下的角度慢慢回到原本的，不會一直抬著頭；關掉「看著對手」也一樣', () => {
  const it = lens();
  it.view.eye.isOn = false;
  const { tilt } = it.view;
  it.view.focus = { x: 0, y: 15, height: 12, zoom: 1.1 };
  it.run(1.5);
  const raised = it.view.glance.tilt;
  assert.ok(Math.abs(raised) > 0.2);
  it.view.battle.foes = [it.boar(-6, 0)];
  it.run(DT);
  it.view.eye.look(it.player);
  it.run(DT);
  assert.ok(Math.abs(it.view.glance.tilt - raised) < 0.05, '不跳');
  it.view.focus = null;
  it.run(4);
  assert.ok(Math.abs(it.view.tilt + it.view.glance.tilt - tilt) < 0.02);
});
