import test from 'node:test';
import assert from 'node:assert/strict';
import './load-map.js';
import { glanceAt } from '../legs/meadow/glance.js';
import { MAP } from '../legs/current.js';
import { createRequire, registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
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
import { Wayside } from '../play/wayside.js';

function road(kind = 'cairn', isTouch = false) {
  const player = { x: 24, y: 0, heading: Math.PI, speed: 6.2, life: 100 };
  const looks = [], view = { lookAside: spot => looks.push(spot) };
  const said = [], fight = {}, fauna = {}, hud = { messageSeconds: 0 };
  const say = (...words) => said.push(words);
  const deeds = new Deeds({ townsfolk: { nearest: null, deeds: new Set() }, say });
  deeds.wayside = new Wayside([{ kind, x: 0, y: 0 }]);
  deeds.glance = glanceAt(deeds.wayside.spots, { fight, fauna, isTouch, say, hud, view });
  const offer = (isRaining = false) => {
    deeds.update(.02, player, { isRaining });
    return deeds.offer?.text;
  };
  return { looks, player, said, fight, fauna, hud, deeds, offer };
}

drawn('草原九種各有晴雨兩句；別的東西沒有', () => {
  const lines = new Set();
  for (const kind of MAP.roadside) for (const rain of [true, false]) {
    const { deeds, offer, said } = road(kind);
    assert.equal(offer(rain), '看一眼');
    deeds.act();
    assert.equal(said[0][2], 4);
    lines.add(said[0][1]);
  }
  assert.equal(lines.size, 18);
  assert.ok(lines.has('雨落進水槽裡。水本來就是滿的。'));
  assert.equal(road('boat').offer(), undefined);
});

drawn('前方二十四公尺按一下，跑步不停、只說一次；走近還能放石頭', () => {
  const { player, deeds, said, offer } = road();
  player.y = .1;
  assert.equal(offer(), undefined);
  player.y = 0;
  assert.equal(offer(), '看一眼');
  deeds.act();
  deeds.act();
  assert.deepEqual(said, [['', '一疊石頭，疊得比你高。上面夾著一條布。', 4]]);
  assert.equal(player.speed, 6.2);
  assert.equal(deeds.busy, null);
  assert.equal(offer(true), undefined);
  player.x = 2;
  assert.equal(offer(), '放一顆石頭上去');
});

drawn('上車、說話、開門、走近做小事，全比看一眼優先', () => {
  const { deeds, player, offer, hud } = road();
  hud.messageSeconds = 1;
  assert.equal(offer(), undefined);
  hud.messageSeconds = 0;
  hud.waiting = { line: ["早川", 1] };
  assert.equal(offer(), undefined);
  delete hud.waiting.line;
  deeds.findOffer = () => ({ text: '坐後面' });
  assert.equal(offer(), '坐後面');
  deeds.findOffer = () => null;
  deeds.townsfolk.nearest = { info: { name: '羅夫' } };
  assert.equal(offer(), '跟羅夫說話');
  deeds.townsfolk.nearest = null;
  deeds.exits.push({ spot: player, reach: 1, text: '開門' });
  assert.equal(offer(), '開門');
  deeds.exits.pop();
  player.x = 1;
  assert.equal(offer(), '放一顆石頭上去');
});

drawn('打鬥、追兵和桌機拔劍都不出，兩格之間拔劍也不能看', () => {
  const { fight, fauna, offer, deeds, said } = road();
  fauna.isThreatening = true;
  assert.equal(offer(), undefined);
  fauna.isThreatening = false;
  fight.isBusy = true;
  assert.equal(offer(), undefined);
  fight.isBusy = false;
  assert.equal(offer(), '看一眼');
  fight.isDrawn = true;
  assert.equal(deeds.offer.canLook(), false);
  deeds.act();
  assert.equal(said.length, 0);
  assert.equal(offer(), undefined);
  const phone = road('chair', true);
  phone.fight.isDrawn = true;
  assert.equal(phone.offer(), '看一眼');
});

test('走近的車、踏板和水槽也和看見的一樣', () => {
  for (const [kind, nth, words] of [
    ['cart', 0, '剩一個輪子，只會原地轉。車底下有很小聲的吱吱叫，你就不推了。'],
    ['stile', 2, '踏板中間凹下去一塊，是一隻腳的形狀。比你的小一點。'],
    ['spring', 0, '冰的，有一點石頭的味道。杯子邊緣磨得很圓，很多人喝過。'],
  ]) {
    const way = new Wayside([{ kind, x: 0, y: 0 }]);
    way.spots[0].nth = nth;
    let line;
    way.offer({ x: 0, y: 1 }, { doFor: (_, seconds, done) => done(), say: (_, text) => line = text }).act();
    assert.equal(line, words);
  }
});

drawn('只看前面，十公尺收鈕；減少動態只出字', () => {
  const { player, offer, deeds, looks, fight, said } = road();
  player.heading = 0;
  assert.equal(offer(), undefined);
  player.heading = Math.PI;
  player.x = 10.01;
  assert.equal(offer(), '看一眼');
  player.x = 10;
  deeds.act();
  assert.equal(offer(), undefined);
  assert.deepEqual(looks, []);
  player.x = 17;
  fight.isStill = true;
  assert.equal(offer(), '看一眼');
  deeds.act();
  assert.deepEqual(looks, []);
  assert.equal(said.length, 1);
  const normal = road();
  normal.offer();
  normal.deeds.act();
  assert.deepEqual(normal.looks, normal.deeds.wayside.spots);
});

const { FollowCamera } = !three ? {} : await import('../play/follow-camera.js');
const THREE = !three ? null : await import('three');
function camera() {
  const view = new FollowCamera(new THREE.PerspectiveCamera(62, 390 / 844), { distance: 5 });
  const player = { x: 0, y: 0, height: 0, walls: [], solids: [], figure: { mesh: new THREE.Group() } };
  view.lookAside({ x: 18, y: 6 });
  return { view, player, step: (dt, stop) => view.update(dt, player, 0, stop) };
}

drawn('三成秒到位、跟著看有上限、半秒回來；直跑方向不跟著轉', () => {
  const { view, player, step } = camera();
  step(.15);
  assert.ok(Math.abs(view.glance.yaw - Math.atan2(6,18) / 2) < 1e-6);
  step(.15);
  assert.ok(Math.abs(view.glance.yaw - Math.atan2(6,18)) < 1e-6);
  player.x = 10;
  step(.05);
  const peak = view.glance.yaw;
  assert.ok(peak > .3 && peak <= 25 * Math.PI / 180);
  assert.equal(view.steer(.05, { forward: 1, right: 0 }, player), 0);
  player.x = 15;
  step(.05);
  step(.25);
  assert.ok(Math.abs(view.glance.yaw - peak / 2) < 1e-6);
  step(.25);
  assert.equal(view.glance.yaw, 0);
});

drawn('自己拖、按住鏡頭或怪物趕來，同格交還，不再回頭', () => {
  for (const cause of ['turn','hold','threat']) {
    const { view, step } = camera();
    step(.3);
    assert.ok(view.glance.yaw > .2);
    if (cause === 'turn') view.turn({ yaw: .1, tilt: 0 });
    if (cause === 'hold') view.isHeld = true;
    step(.02, cause === 'threat');
    assert.equal(view.glance.yaw, 0);
    assert.equal(view.aside, null);
  }
});

const { KINDS } = !three ? {} : await import('../places/roadside.js');
const { Sketch } = !three ? {} : await import('../places/house-sketch.js');
drawn('三檔石龕都不用窗燈，燈芯併進燈身；水槽邊有杯、椅背在坐向後面', () => {
  for (const level of [0, 1, 2]) {
    const shrine = new Sketch(level), chair = new Sketch(level), spring = new Sketch(level);
    KINDS.shrine(shrine);
    assert.equal(shrine.lights.length, 0);
    assert.ok(shrine.parts.some(p => p.skin === 'plain' && p.color === '#e6dcc0'));
    assert.ok(shrine.parts.some(p => p.skin === 'plain' && p.color.r > 1));
    KINDS.spring(spring, 1);
    assert.ok(spring.parts.some(p => p.color === '#a08058'));
    KINDS.chair(chair);
    assert.ok(chair.seats[0].points[1][2] > 0);
    const back = chair.parts.filter(p => p.positions.some((n,i) => i % 3 === 1 && n > .6));
    assert.equal(back.length, 4);
    assert.ok(back.every(p => p.positions.every((n,i) => i % 3 !== 2 || n < 0)));
  }
});
