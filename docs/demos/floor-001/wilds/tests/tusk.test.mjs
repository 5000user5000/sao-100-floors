import test from 'node:test';
import assert from 'node:assert/strict';
import { canStandAt, isSafeAt } from './roam-walk.mjs';
const { Tusk } = await import('../legs/meadow/tusk.js');
const { MOVES, FULL_LIFE } = await import('../fight/moves.js');
const { distance } = await import('../lib/math.js');

function field() {
  const sounds = [], hits = [];
  const f = new Tusk({ scene: { add() {} }, quality: { name: 'phone' }, canStandAt,
    sound: { at: (kind, where, action) => sounds.push(action) },
    hurtPlayer(d) { hits.push(Math.round(d * FULL_LIFE / 100)); return true; } });
  const p = { x: f.x - 8, y: f.y, along: 880, nudge() {} };
  const run = ticks => { for (let i = 0; i < ticks; i++) f.update(1 / 30, p); };
  return { f, p, run, sounds, hits };
}

test('山坡上只有警告，不先動手。普攻不延後衝撞，劍技能打斷', () => {
  const { f, p, run, sounds, hits } = field();
  assert.ok(canStandAt(f.x, f.y) && !isSafeAt(f));
  run(300);
  assert.deepEqual(sounds, ['warn']);
  assert.deepEqual(hits, []);
  f.strike(20, p, MOVES.basic);
  run(30);
  const left = f.chargesIn;
  assert.ok(left > 0);
  f.strike(20, p, MOVES.basic);
  assert.equal(f.chargesIn, left);
  f.strike(52, p, MOVES[1]);
  assert.equal(f.chargesIn, null);
  run(90);
  assert.deepEqual(hits, [400]);
  p.isDown = true;
  run(240);
  assert.ok(distance(f, p) >= 25);
  assert.equal(f.life, 1150);
  assert.equal(f.isAngry, false);
});

test('衝過去、喘氣、倒下後才散開', () => {
  const { f, p, run, sounds, hits } = field();
  run(90);
  f.strike(600, p, MOVES[2]);
  assert.ok(f.limps);
  run(5);
  assert.equal(f.mood, 'roar');
  run(65);
  assert.equal(f.mood, 'charge');
  p.y += 5;
  run(60);
  assert.ok(f.x < p.x - 3);
  assert.deepEqual(hits, []);
  assert.ok(f.strike(600, p, MOVES.basic));
  let broken = 0;
  f.scatter = () => broken++;
  let hush, flew = false;
  f.flight = (dt, t) => { if (t >= 0) flew = true; };
  f.sound.hush = seconds => { hush = seconds; };
  run(45);
  assert.equal(broken, 0);
  assert.ok(sounds.includes('fall'));
  run(16);
  assert.equal(hush, 1.5);
  assert.ok(flew);
  assert.equal(broken, 0);
  run(45);
  assert.equal(broken, 0);
  run(10);
  assert.equal(broken, 1);
  assert.deepEqual(f.targets, []);
});

test('有獨牙的草原，日野才多兩句', async () => {
  const { Fireside } = await import('../play/fireside.js');
  const { HINO, TUSK_LINES } = await import('../play/rest-words.js');
  const fire = new Fireside({ learned: { has: () => true }, storage: () => null });
  for (const line of HINO.rounds) assert.equal(fire.sits({ hasHost: true, hasTusk: true }), line);
  for (const line of TUSK_LINES) assert.equal(fire.sits({ hasHost: true, hasTusk: true }), line);
  assert.equal(fire.sits({ hasHost: true, hasTusk: true }), null);
});

test('牙尖的空間只留在正面，重生回原坡，不在眼前重現', () => {
  const { f, p, run } = field();
  run(75);
  assert.ok(f.clearance(p) > 2.65);
  assert.ok(f.clearance({ x: f.x, y: f.y + 3 }) < 1.5);
  f.x += 6;
  f.strike(1150, p, MOVES[2]);
  run(120);
  f.backIn = 0;
  run(5);
  assert.ok(f.isGone);
  p.x -= 100;
  run(1);
  assert.ok(!f.isGone && f.life === 1150 && distance(f, f.home) < .01);
});

test('路過時聽見遠哼，畫面外的提示只說一次', () => {
  const { f, p, run, sounds } = field();
  p.x -= 200;
  p.along = 300;
  let lines = 0;
  f.onDistantCall = () => ++lines;
  run(5);
  assert.equal(lines, 0);
  p.along = 330;
  run(980);
  assert.deepEqual(sounds, ['far', 'far']);
  assert.equal(lines, 1);
});

test('跳過前面幾課、第一頭就打倒獨牙：有背包也不提皮', async () => {
  const { Lessons } = await import('../play/lessons.js');
  const { LESSONS, LESSON } = await import('../legs/meadow/loop-table.js');
  const fight = {}, lines = [];
  new Lessons({ table: LESSONS, range: LESSON, herds: { boars: [] }, fight,
    hud: { teach: text => lines.push(text) }, learned: { isKnown: true, hasLesson: () => false, addLesson() {} }, keepsLoot: () => true });
  fight.onHit(1, [{ kind: 'tusk', isGone: true }]);
  assert.deepEqual(lines, []);
});

test('只指路邊那頭；先打倒別處的野豬也算會了；獨牙身邊不指路、不教三課、不結課', async () => {
  const { Lessons } = await import('../play/lessons.js');
  const { LESSONS, LESSON } = await import('../legs/meadow/loop-table.js');
  const tusk = { kind: 'tusk', x: 80, y: 0 }, player = { x: 0, y: 0, along: 70 };
  const boar = { kind: 'boar', x: 2, y: 0, home: { lesson: 'swing' } };
  const stray = { kind: 'boar', x: 1, y: 0 };
  const fight = { foes: [stray] }, done = new Set();
  let line, praised = 0;
  const lessons = new Lessons({ table: LESSONS, range: LESSON, herds: { boars: [boar] }, tusk, fight,
    hud: { keep: text => line = text, teach: () => praised++ },
    learned: { isKnown: true, hasLesson: id => done.has(id), addLesson: id => done.add(id) } });
  lessons.update(player);
  assert.equal(line, null);
  fight.foes.push(boar);
  lessons.update(player);
  assert.deepEqual(lessons.targets, [boar], '近一點的別頭在旁邊，也只指路邊那頭');
  fight.onHit(1, [{ ...stray, isGone: true }]);
  assert.deepEqual([[...done], praised], [['swing'], 1], '別頭也算會了');
  done.clear();
  tusk.x = 8;
  for (const stage of ['swing', 'dodge', 'sweep']) {
    stray.isComing = stage === 'dodge';
    stray.chargesIn = .5;
    lessons.update(player);
    assert.deepEqual([line, lessons.near, lessons.targets], [null, null, []]);
    fight.onHit(0, [stray, { ...tusk, isGone: true }]);
    assert.ok(!done.has(stage) && praised === 1);
    done.add(stage);
  }
});

test('劍技打斷後，換三種斬法都不能再拖下一衝', () => {
  const { f, p, run, hits } = field();
  run(90);
  f.strike(30, p, MOVES.basic);
  run(20);
  f.strike(42, p, MOVES[1]);
  assert.equal(f.mood, 'hurt');
  run(20);
  assert.ok(f.chargesIn > 0);
  for (const key of [2, 0, 1]) {
    const before = f.chargesIn;
    f.strike(42, p, MOVES[key]);
    assert.equal(f.chargesIn, before);
    run(6);
  }
  run(50);
  assert.deepEqual(hits, [400]);
  assert.equal(f.protectedRuns, 0);
});

test('半血只吼一次，衝過頭後回身重新刨地再衝', () => {
  const { f, p, run, sounds } = field();
  run(90);
  f.strike(600, p, MOVES.basic);
  run(70);
  p.y += 5;
  const states = new Set();
  for (let i = 0; i < 135; i++) {
    run(1);
    states.add(f.mood);
  }
  assert.ok(states.has('pivot') && states.has('threat'));
  assert.equal(sounds.filter(s => s === 'roar').length, 1);
  assert.equal(sounds.filter(s => s === 'rush').length, 2);
  assert.equal(sounds.filter(s => s === 'grind').length, 2);
});

test('補輪廓只在 150 公尺外；遠處不超過 1.8 倍，每走近一步視角都變大', async () => {
  const { silhouetteAt, FRAME } = await import('../legs/meadow/tusk-table.js');
  assert.ok(FRAME.growth >= 1 && FRAME.growth <= 1.25);
  let size = 0;
  for (let d = 690; d >= 1; d -= .25) {
    const scale = silhouetteAt(d);
    if (d <= 150) assert.equal(scale, 1);
    else assert.ok(scale > 1 && scale <= 1.8);
    assert.ok(scale / d > size);
    size = scale / d;
  }
});

test('台頂能站；正面留給長牙的距離仍在普攻範圍，起手也從新牙尖算', async () => {
  const { f, p, run } = field();
  const { isInArc } = await import('../fight/moves.js');
  const { contact, SUMMIT } = await import('../legs/meadow/tusk-table.js');
  assert.ok(SUMMIT.right >= 170 && SUMMIT.right <= 200);
  run(90);
  p.heading = 0;
  p.x = f.x - f.clearance(p);
  assert.ok(isInArc(p, f, MOVES.basic));
  assert.ok(Math.abs(distance(p, f) - contact(2.73)) < .01);
  p.x = f.x - 14.1;
  f.start('hurt');
  f.decide(p, distance(f, p), 1 / 30);
  assert.ok(f.chargesIn > 0);
});

test('獨牙衝過頭，喘的三秒都是破綻，挨刀不會關掉；撞到人的那次不算；發作、回身、刨地都收掉', () => {
  const { f, p, run } = field();
  f.hurtPlayer = () => false; // 閃掉了
  run(90);
  f.strike(20, p, MOVES.basic);
  while (f.mood !== 'spent') run(1);
  assert.ok(f.isOpen);
  run(1);
  assert.equal(f.pose, 'spent');
  let ticks = 2;
  while (f.isOpen) {
    if (ticks % 12 === 0) f.strike(1, p, MOVES[ticks % 24 ? 1 : 'basic']);
    run(1);
    ticks++;
  }
  assert.ok(Math.abs(ticks / 30 - 3.1) < 0.1, `${ticks / 30}`);
  while (!f.isOpen) run(1); // 下一次衝過頭
  f.strike(580, p, MOVES.basic); // 半血：發作
  run(1);
  assert.deepEqual([f.mood, f.isOpen], ['roar', false]);
  while (f.mood !== 'pivot') run(1);
  assert.equal(f.isOpen, false, '發作後第一次衝過頭，馬上回身，不喘');
  const other = field();
  other.run(90);
  other.f.strike(20, other.p, MOVES.basic);
  while (other.f.mood !== 'spent') other.run(1);
  assert.equal(other.f.isOpen, false);
});

test('坡上遠遠那一聲：一短、隔一下、一長，和畫面上那句一樣', async () => {
  const { VOICES } = await import('../sound/voices.js');
  const calls = [];
  VOICES.tusk({ voice: made => calls.push(made), noise() {} }, 'far');
  assert.equal(calls.length, 2);
  const [short, long] = calls;
  assert.ok(short.seconds < 0.25 && long.seconds > 0.5);
  assert.ok(long.after > (short.after ?? 0) + short.seconds + 0.15, '中間有停');
});
