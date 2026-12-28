// 破綻（fight/opening.js）：大招落空、或準備大招時被垂直斬打倒，那一段時間砍下去比較痛；野豬正面撞上樹和石頭，開得久一點。執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './foe-timing.js';

const { BoarHerds, LoneWolves, Fight, MOVES, home } = await load(new URL('../', import.meta.url));
const { OPENING, Openings, READS_LINE } = await import('../fight/opening.js');
const { FEEL } = await import('../fight/feel.js');
const { Brawler } = await import('../beasts/brawler.js');
const { WASP, WEED, hookKobold, koboldOf } = await import('../beasts/brawlers.js');
const { Learned } = await import('../play/learned.js');
const { createWall } = await import('../lib/walls.js');
const { pathOf, wallsAlong } = await import('../places/old-walls-plan.js');
const { MAP } = await import('../legs/current.js');
const { trunksNear } = await import('../terrain/planting.js');
const { pointOnRoad } = await import('../terrain/land.js');
const DT = 1 / 60;
const LIFE = 1e6;

const newLearned = (codes = []) => {
  const host = { learned: codes, keepLearned: code => codes.push(code) };
  return Object.assign(new Learned(host), { codes });
};

// 一隻已經在生氣的，站在 at；人在牠的 -x 那邊 away 公尺。saves：人打不打得到（false 是閃掉了）
function open(kind, { away = 3, at = home, learned = null, isHit = false, ...hard } = {}) {
  const heard = [], sparks = [], numbers = [], said = [], puffs = [];
  const isWolf = kind === 'wolf' || kind === 'north';
  const player = { x: at.x - away, y: at.y, heading: 0, height: 0, speed: 0, life: 100, isSafe: false, isDown: false, seat: null, push: { x: 0, y: 0 }, stance: null, figure: { drawSword() {} }, nudge() {}, hurt() {} };
  const sound = { at: (name, where, detail) => heard.push([name, detail]) };
  const p = { player, heard, sparks, numbers, said, puffs, isHit, seconds: 0 };
  const shared = { scene: { add() {} }, sound, puffs: { emit: (...puff) => puffs.push(puff) }, canStandAt: () => true, hurtPlayer: () => p.isHit, quality: { name: 'desktop', beasts: { simulateWithin: 500, visible: 14 }, shadows: null }, ...hard };
  const herd = isWolf ? new LoneWolves(shared, 1, kind === 'north' ? 'north-road' : 'meadow') : new BoarHerds(shared);
  const [foe] = isWolf ? herd.wolves : herd.addRoamers(1, shared.scene, { isOld: kind === 'old-boar' });
  Object.assign(foe, { isOut: true, awake: true, x: at.x, y: at.y, heading: Math.PI, home: { x: at.x, y: at.y, within: 1, seed: 3 }, mayCome: () => true, isBold: true, isStruck: true, anger: 1e6, angryFor: 1e6, life: LIFE, fullLife: LIFE, dice: () => 1 });
  if (isWolf) foe.restFor = 0;
  const effects = { slash() {}, shatter() {}, burst: (_, count, options) => sparks.push(options), number: (_, text) => numbers.push(text) };
  const fight = new Fight({ player, fauna: isWolf ? { loners: herd } : { herds: herd }, effects, sound, view: {}, canAct: () => true, hasSword: () => true, noSword() {} });
  fight.openings = new Openings({ player, sound, puffs: shared.puffs, learned, say: text => said.push(text) });
  Object.assign(p, { foe, fight, herd });
  p.run = (seconds, each) => {
    for (let t = 0; t < seconds - 1e-9; t += DT) {
      fight.update(DT, { forward: 0, right: 0 }, 0);
      if (isWolf) herd.update(DT, player, (p.seconds += DT));
      else herd.update(DT, {}, player, (p.seconds += DT), false);
      if (each?.() === true) return true;
    }
    return false;
  };
  p.until = (what, seconds = 8) => assert.ok(p.run(seconds, what), '等不到');
  p.stand = () => Object.assign(player, { x: foe.x - 1.4 * Math.cos(foe.heading), y: foe.y - 1.4 * Math.sin(foe.heading), heading: foe.heading }); // 站到牠背後
  p.cut = key => {
    p.stand();
    fight.rests[key] = 0;
    fight.move = null;
    numbers.length = sparks.length = heard.length = 0;
    fight.stopFor = 0;
    assert.ok(fight.do(key));
    p.until(() => numbers.length > 0, 1);
    return Number(numbers[0]);
  };
  return p;
}
const lasts = p => {
  const from = p.seconds;
  p.until(() => !p.foe.isOpen);
  return p.seconds - from;
};
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 2.5 * DT, `${what ?? ''} ${a.toFixed(3)}，應該是 ${b}`);

for (const kind of ['boar', 'old-boar'])
  test(`${kind}：衝過頭就露出破綻 1.4 秒，砍下去 1.3 倍，挨刀不會關掉；下一次刨地就沒了`, () => {
    const p = open(kind);
    p.until(() => p.foe.mood === 'charge');
    assert.equal(p.foe.isOpen, false);
    p.until(() => p.foe.isOpen);
    assert.equal(p.foe.mood, 'spent');
    const from = p.seconds;
    assert.equal(p.cut('basic'), 26);
    assert.equal(p.foe.mood, 'spent', '挨刀照樣喘');
    assert.equal(p.cut('basic'), 26);
    assert.equal(p.cut(1), 67);
    p.until(() => !p.foe.isOpen);
    near(p.seconds - from, OPENING.boar, '從開到關');
    p.run(2 * DT);
    assert.equal(p.foe.mood, 'threat');
    assert.equal(p.cut('basic'), 20);
  });

test('這一場結束（同伴倒下、人倒下、收回遠處）：破綻一起收掉', () => {
  for (const kind of ['boar', 'wolf']) {
    const p = open(kind, { away: 2 });
    p.until(() => p.foe.isOpen);
    p.foe.calmDown();
    assert.equal(p.foe.isOpen, false, kind);
  }
});

test('撞到人就不算：牠一樣在喘，砍下去和平常一樣，也不垂頭', () => {
  const p = open('boar', { isHit: true });
  p.until(() => p.foe.mood === 'spent');
  assert.equal(p.foe.isOpen, false);
  assert.equal(p.cut('basic'), 20);
});

test('刨地的時候挨垂直斬倒下才算：那一刀照平常，後面的才加痛。別的劍技、不是在刨地都不算', () => {
  const p = open('boar');
  p.until(() => p.foe.mood === 'threat');
  assert.equal(p.cut(2), 80);
  assert.deepEqual([p.foe.mood, p.foe.isOpen], ['down', true]);
  assert.equal(p.cut('basic'), 26);
  assert.equal(p.cut(1), 67);
  for (const key of [0, 1]) {
    const q = open('boar');
    q.until(() => q.foe.mood === 'threat');
    q.cut(key);
    assert.equal(q.foe.isOpen, false, MOVES[key].name);
  }
  const r = open('boar', { isHit: true });
  r.until(() => r.foe.mood === 'spent');
  r.cut(2);
  assert.deepEqual([r.foe.mood, r.foe.isOpen], ['down', false]);
});

for (const kind of ['wolf', 'north'])
  test(`${kind}：撲空站穩 0.9 秒，露出破綻，挨刀不會關掉；咬中照舊半秒，不算`, () => {
    const p = open(kind, { away: 2 });
    p.until(() => p.foe.isOpen);
    const from = p.seconds;
    assert.equal(p.cut('basic'), 26);
    assert.ok(p.foe.bite, '還在站穩');
    p.until(() => !p.foe.isOpen);
    near(p.seconds - from, 0.9);
    const q = open(kind, { away: 2, isHit: true });
    q.until(() => q.foe.bite?.isHalted);
    q.run(0.7, () => assert.equal(q.foe.isOpen, false));
    const r = open(kind, { away: 2 });
    r.until(() => r.foe.chargesIn !== null);
    r.cut(2);
    assert.ok(r.foe.isOpen && r.foe.liesFor > 0);
  });

test('狗頭人、草、蜂：大招落空才算，照現在的秒數；小招落空、打到人都不算；準備大招時被打倒也算', () => {
  const swing = (about, id, isHit) => {
    const foe = new Brawler(0, { ...about, attacks: about.attacks.filter(attack => attack.id === id) });
    const player = { x: 0, y: 0, speed: 0, isDown: false };
    Object.assign(foe, { x: 1.5, y: 0, heading: Math.PI, awake: true, restFor: 0, dice: () => 1 });
    const pack = { wolves: [foe], sinceBite: 9 };
    const step = () => foe.follow(DT, foe.hunt(DT, player, { pack, runs: 0, hurtPlayer: () => isHit }), { turns: 5, ease: 0.1 });
    let shown = null;
    return { foe, step, player, open: () => {
      let seconds = 0;
      for (let t = 0; t < 4; t += DT) {
        step();
        if (foe.isOpen) (seconds += DT), (shown ??= foe.hunt(0, player, { pack, runs: 0, hurtPlayer: () => isHit }).pose);
        else if (seconds) break;
      }
      return { seconds, shown };
    } };
  };
  for (const [about, big, small] of [[koboldOf('hill-trail'), 'smash', 'jab'], [koboldOf('marsh'), 'smash', 'jab'], [hookKobold(), 'hook'], [WEED, 'spit', 'vine'], [WASP, 'sting', 'bite']]) {
    const attack = about.attacks.find(({ id }) => id === big);
    const { seconds, shown } = swing(about, big, false).open();
    near(seconds, attack.stuck, about.name);
    assert.equal(shown, attack.spent, `${about.name}：樣子不一樣`);
    assert.equal(swing(about, big, true).open().seconds, 0, `${about.name}：打到人`);
    if (small) assert.equal(swing(about, small, false).open().seconds, 0, `${about.name}：小招`);
    const { foe, step, player } = swing(about, big, false);
    while (foe.chargesIn === null) step();
    foe.strike(1, player, MOVES[2]);
    assert.ok(foe.isOpen, `${about.name}：準備大招時被打倒`);
    if (!small) continue;
    const other = swing(about, small, false);
    while (other.foe.chargesIn === null) other.step();
    other.foe.strike(1, other.player, MOVES[2]);
    assert.equal(other.foe.isOpen, false, `${about.name}：準備小招時被打倒`);
  }
});

test('砍在破綻上：火花大一倍、偏白，多一層裂開的低音，普攻停 0.09 秒；劍技和最後一擊的停頓照舊', () => {
  const p = open('boar');
  p.until(() => p.foe.isOpen);
  p.cut('basic');
  const [spark] = p.sparks;
  assert.equal(p.fight.stopFor, 0.09);
  assert.ok(p.heard.some(([name]) => name === 'crack') && p.heard.some(([name, detail]) => name === 'cut' && detail.weight === 'basic'));
  p.cut(1);
  assert.equal(p.fight.stopFor, FEEL.stops.skill);
  p.until(() => !p.foe.isOpen);
  p.cut('basic');
  assert.equal(p.fight.stopFor, FEEL.stops.basic);
  assert.ok(!p.heard.some(([name]) => name === 'crack'));
  assert.equal(spark.size, 2 * p.sparks[0].size);
  assert.notEqual(spark.color, p.sparks[0].color);
});

test('看得出來、聽得到：一直喘，每一口都有白氣；關了就停，沒有破綻時什麼都不多', () => {
  const p = open('boar');
  p.until(() => p.foe.isOpen);
  assert.ok(!p.heard.some(([name]) => name === 'pant'));
  const before = p.puffs.length;
  lasts(p);
  const pants = p.heard.filter(([name]) => name === 'pant').length;
  assert.ok(pants >= 3, `喘 ${pants} 口`);
  assert.ok(p.puffs.length - before >= 5 * pants);
  assert.ok(p.puffs.slice(before).every(([at, { vy }]) => at.y > p.foe.height && vy > 0), '往上冒');
  p.run(0.8);
  assert.equal(p.heard.filter(([name]) => name === 'pant').length, pants);
  const bright = night => {
    const q = open('boar');
    q.fight.openings.night = () => night;
    q.until(() => q.foe.isOpen);
    q.puffs.length = 0;
    q.until(() => q.heard.some(([name]) => name === 'pant'));
    return q.puffs.at(-1)[1].color[0];
  };
  assert.ok(bright(1) > 3 * bright(0), '夜裡的白氣要亮一點才看得到');
});

// 一次大招，衝的時候閃
const dodgeOnce = p => {
  p.until(() => p.foe.mood === 'charge');
  p.fight.rests.dodge = 0;
  assert.ok(p.fight.do('dodge'));
  p.until(() => p.foe.isOpen);
  p.run(0.1);
  Object.assign(p.player, { x: p.foe.x - 3, y: p.foe.y }); // 站回來，等下一次
  p.until(() => !p.foe.isOpen);
};

test('閃開五次大招以後變 1.5 倍，只說一次「你看得懂牠了。」；換一頁也接著數', () => {
  const learned = newLearned();
  const p = open('boar', { learned });
  for (let i = 1; i <= 4; i++) {
    dodgeOnce(p);
    assert.deepEqual([p.fight.openings.dodged, p.fight.openings.share], [i, 1.3]);
  }
  assert.deepEqual(p.said, []);
  const q = open('boar', { learned: newLearned(learned.codes) });
  dodgeOnce(q);
  assert.deepEqual(q.said, [READS_LINE]);
  q.until(() => q.foe.isOpen);
  assert.equal(q.cut('basic'), 30);
  dodgeOnce(q);
  assert.deepEqual(q.said, [READS_LINE]);
  const r = open('boar', { learned: newLearned(learned.codes) });
  dodgeOnce(r);
  assert.deepEqual([r.said, r.fight.openings.share], [[], 1.5]);
  assert.equal(open('boar', { learned: newLearned(['lessons']) }).fight.openings.share, 1.3, '以前學完三課的人，從頭數');
});

test('只是走開、沒有閃，不算看懂；別的話還在說就等一下再說', () => {
  const p = open('boar');
  p.until(() => p.foe.isOpen);
  p.run(0.2);
  assert.equal(p.fight.openings.dodged, 0);
  let isTalking = true;
  const said = [];
  p.fight.openings.own = 4;
  p.fight.openings.say = text => (isTalking ? false : void said.push(text));
  p.until(() => !p.foe.isOpen);
  dodgeOnce(p);
  assert.deepEqual(said, []);
  isTalking = false;
  p.run(0.1);
  assert.deepEqual(said, [READS_LINE]);
});

// ---- 撞樹、撞石頭

const openGround = (() => {
  for (let along = 60; along < 1500; along += 5)
    for (const right of [-45, -35, -25, 25, 35, 45]) {
      const p = pointOnRoad(along, right);
      if ([-8, 0, 8].every(dx => [-8, 0, 8].every(dy => trunksNear(p.x + dx, p.y + dy).every(one => Math.hypot(one.x - p.x, one.y - p.y) > 11)))) return { ...home, x: p.x, y: p.y };
    }
  return null;
})();
const charge = (kind, hard, more) => {
  const p = open(kind, { at: openGround, away: 6, ...hard, ...more });
  p.until(() => p.foe.mood === 'charge');
  p.until(() => p.foe.mood === 'spent');
  return p;
};
// 擋在牠和人中間
const STONE = { x: openGround.x - 3, y: openGround.y, radius: 0.9 };
const WALL = createWall({ x: openGround.x - 3, y: openGround.y - 4 }, { x: openGround.x - 3, y: openGround.y + 4 });

for (const kind of ['boar', 'old-boar'])
  for (const [name, hard] of [['大石頭', { stones: [STONE] }], ['舊石牆', { stoneWalls: [WALL] }]])
    test(`${kind}：正面撞上${name}，當場停住，破綻開 2 秒，倍數一樣`, () => {
      const p = charge(kind, hard);
      assert.ok(p.foe.x > STONE.x && p.foe.speed === 0);
      assert.ok(p.heard.some(([kind, detail]) => kind === 'crash' && detail === 'stone') && p.heard.some(([kind]) => kind === 'halt'));
      const from = p.seconds;
      assert.equal(p.cut('basic'), 26);
      p.until(() => !p.foe.isOpen);
      near(p.seconds - from, 2);
    });

test('漢諾的欄杆照樣擋，但不給好處：還是 1.4 秒，沒有撞上去的聲音', () => {
  const p = charge('boar', { walls: [WALL] });
  assert.ok(p.foe.x > WALL.x);
  near(lasts(p), 1.4);
  assert.ok(!p.heard.some(([kind]) => kind === 'crash'));
});

test('擦過去的滑開，不算撞上；先撞到人的也不算', () => {
  const p = charge('boar', { stones: [{ ...STONE, y: STONE.y + 1.25 }] });
  assert.ok(p.foe.x < STONE.x && !p.heard.some(([kind]) => kind === 'crash'));
  const q = charge('boar', { stones: [{ ...STONE, x: openGround.x - 7.6 }] }, { away: 5, isHit: true });
  assert.deepEqual([q.foe.isOpen, q.foe.isHalted], [false, true]);
});

test('撞到的那棵樹晃一下、掉幾片葉子', () => {
  const tree = (() => {
    for (let along = 60; along < 1500; along += 5) for (const right of [-45, -35, -25, 25, 35, 45]) {
      const p = pointOnRoad(along, right);
      for (const one of trunksNear(p.x, p.y)) if ([-6, 0, 6].every(dx => trunksNear(one.x + dx, one.y).every(other => Math.hypot(other.x - one.x, other.y - one.y) < 0.01 || Math.abs(other.y - one.y) > other.radius + 2))) return one;
    }
    return null;
  })();
  const shaken = [];
  const p = open('boar', { at: { ...home, x: tree.x + 3.5, y: tree.y }, away: 7, shakeTree: (at, heading) => shaken.push([at.x, at.y, Math.cos(heading)]) });
  p.until(() => p.foe.mood === 'charge');
  p.puffs.length = 0;
  p.until(() => p.heard.some(([kind]) => kind === 'crash'));
  assert.deepEqual(shaken.map(([x, y]) => [x, y]), [[tree.x, tree.y]]);
  assert.ok(shaken[0][2] < -0.9, '往撞的方向晃');
  assert.ok(p.puffs.filter(([at, { color }]) => color[1] > color[0] * 0.9 && color[2] < 0.1 && at.y > p.foe.height + 2).length >= 12, '葉子從樹冠掉下來');
  near(lasts(p), 2);
});

test('草原上的舊石牆真的在，都標成石頭；門口欄杆不是', async () => {
  const walls = MAP.oldWalls.flatMap(line => wallsAlong(pathOf(line, 1.3)));
  assert.ok(walls.length > 20 && walls.every(({ isStone, length }) => isStone && length > 0.3));
  const { FENCE_WALLS } = await import('../legs/meadow/field-fence.js');
  assert.ok(FENCE_WALLS.every(({ isStone }) => !isStone));
});

// ---- 撞上以後：退開、坐下、白氣往外散

for (const kind of ['boar', 'old-boar'])
  test(`${kind}：撞上以後斜著退半公尺離開石頭，再一屁股坐下；從撞上那一刻起 2 秒都砍得到`, () => {
    const p = open(kind, { at: openGround, away: 6, stones: [STONE] });
    p.until(() => p.heard.some(([name]) => name === 'crash'));
    const from = { x: p.foe.x, y: p.foe.y }, away = () => Math.hypot(p.foe.x - STONE.x, p.foe.y - STONE.y), was = away();
    assert.ok(p.foe.isOpen);
    const poses = [], seen = [];
    const began = p.seconds;
    p.until(() => {
      if (p.foe.isOpen) (poses.push(p.foe.pose), seen.push(Math.hypot(p.foe.x - from.x, p.foe.y - from.y)));
      return !p.foe.isOpen;
    });
    near(p.seconds - began, OPENING.crash);
    assert.ok(Math.abs(Math.max(...seen) - 0.5) < 0.02, `退了 ${Math.max(...seen)}`);
    assert.ok(away() > was + 0.2 && p.foe.x > from.x, '離石頭遠了，不是往前');
    const sits = poses.indexOf('dazed');
    assert.ok(sits * DT > 0.3 && sits * DT < 0.45, `第 ${sits * DT} 秒坐下`);
    assert.ok(poses.slice(sits).every(pose => pose === 'dazed') && !poses.slice(0, sits).includes('dazed'), '坐下就坐到喘完');
    p.run(3 * DT);
    assert.notEqual(p.foe.pose, 'dazed');
    const q = open(kind, { away: 6 });
    q.until(() => q.foe.isOpen);
    assert.equal(q.foe.pose, 'spent', '沒撞到東西的不坐');
  });

test('退的時候不會退到人身上；後面有樹、石頭就停在外面', () => {
  const free = open('boar', { at: openGround, away: 6, stones: [STONE] });
  free.until(() => free.heard.some(([name]) => name === 'crash'));
  const start = { x: free.foe.x, y: free.foe.y };
  free.run(0.5);
  const way = Math.atan2(free.foe.y - start.y, free.foe.x - start.x);
  for (let where = -1.5; where < 1.6; where += 0.25) { // 人站在牠後面，左右都試
    const p = open('boar', { at: openGround, away: 6, stones: [STONE] });
    p.until(() => p.foe.mood === 'charge');
    p.until(() => p.foe.x < start.x + 0.15);
    Object.assign(p.player, { x: start.x + 1.1 * Math.cos(where), y: start.y + 1.1 * Math.sin(where) });
    p.until(() => p.heard.some(([name]) => name === 'crash'));
    let closest = Infinity;
    p.run(1, () => void (closest = Math.min(closest, Math.hypot(p.foe.x - p.player.x, p.foe.y - p.player.y))));
    assert.ok(closest > 0.95, `人在 ${where.toFixed(2)}，最近 ${closest}`);
    assert.ok(p.foe.pose === 'dazed' && p.foe.isOpen);
  }
  const other = { x: start.x + 1 * Math.cos(way), y: start.y + 1 * Math.sin(way), radius: 0.4 }; // 只留 0.15 公尺
  const q = open('boar', { at: openGround, away: 6, stones: [STONE] });
  q.until(() => q.heard.some(([name]) => name === 'crash'));
  q.herd.stones.push(other);
  q.run(1);
  for (const rock of [STONE, other]) assert.ok(Math.hypot(q.foe.x - rock.x, q.foe.y - rock.y) > rock.radius + 0.44, '夾在中間也不穿進去');
  assert.ok(Math.hypot(free.foe.x - other.x, free.foe.y - other.y) < other.radius + 0.45, '真的有擋到');
});

// 每一口白氣從哪裡冒、往哪散
const breaths = (p, seconds) => {
  p.puffs.length = 0;
  p.until(() => p.heard.some(([name]) => name === 'pant') && p.puffs.some(([, { color }]) => color[2] > 0.9), seconds);
  return p.puffs.filter(([, { color }]) => color[2] > 0.9);
};

test('撞樹的白氣往外側散：從人那邊看，往牠露出來的那一邊', () => {
  for (const side of [1, -1]) {
    const stone = { ...STONE, y: STONE.y - side * 0.25 };
    const p = open('boar', { at: openGround, away: 6, stones: [stone] });
    p.until(() => p.heard.some(([name]) => name === 'crash'));
    const turned = Math.sin(p.foe.heading);
    for (const [at, { vx, vz }] of breaths(p, 2)) {
      assert.ok((-at.z - p.foe.y) * side > 0.2, '從頭歪的那一邊冒');
      assert.ok(-vz * side > 0.5, '往旁邊散');
    }
    p.run(0.6);
    assert.ok((Math.sin(p.foe.heading) - turned) * side > 0.6, '身體也歪過去，看得到側面');
    p.heard.length = 0;
    for (const [, { vx, vz }] of breaths(p, 1)) assert.ok(-vz * side > 0.7 && -vz * side > 3 * Math.abs(vx), '往旁邊散，不往樹上吹');
  }
});

for (const kind of ['wolf', 'north'])
  test(`${kind}：撲空趴下，臉和白氣在不靠人的那一邊，冒得比背高；0.9 秒裡不轉身，喘完就轉過來`, () => {
    for (const side of [1, -1]) {
      const p = open(kind, { away: 2 });
      p.until(() => p.foe.bite?.seconds > 0.62);
      Object.assign(p.player, { x: p.foe.x - 1, y: p.foe.y + side * 1.6 }); // 閃到一邊
      p.until(() => p.foe.isOpen);
      const { heading } = p.foe;
      const toLeft = Math.sign(Math.sin(Math.atan2(p.player.y - p.foe.y, p.player.x - p.foe.x) - heading));
      assert.equal(p.foe.body.looksTo, -toLeft);
      const puffs = breaths(p, 0.8);
      for (const [at, { vy, life }] of puffs) {
        const left = -Math.sin(heading) * (at.x - p.foe.x) + Math.cos(heading) * (-at.z - p.foe.y);
        assert.ok(left * -toLeft > 0.2, '嘴側');
        assert.ok(at.y - p.foe.height < 0.4, '嘴在地上');
        assert.ok(at.y - p.foe.height + vy * life > 0.8);
      }
      assert.ok(puffs.some(([at, { vy, life }]) => at.y - p.foe.height + vy * life > p.foe.tall * 1.3), '高過背');
      p.until(() => (assert.equal(p.foe.heading, heading), p.foe.openFor < 2 * DT));
      const off = () => Math.abs(Math.atan2(Math.sin(Math.atan2(p.player.y - p.foe.y, p.player.x - p.foe.x) - p.foe.heading), Math.cos(Math.atan2(p.player.y - p.foe.y, p.player.x - p.foe.x) - p.foe.heading)));
      p.run(0.8);
      assert.ok(off() < 0.2, `喘完看著人，差 ${off()}`);
    }
  });

test('手機的白氣是電腦的 1.3 倍大', () => {
  const size = isPhone => {
    const p = open('boar');
    p.fight.openings.isPhone = isPhone;
    p.until(() => p.foe.isOpen);
    return breaths(p, 1)[0][1].radius;
  };
  assert.ok(Math.abs(size(true) / size(false) - 1.3) < 1e-9);
});

test('牠喘氣的空檔也算還在打：地名等這一場完了才出來；跑遠了、牠氣消了就放行', () => {
  const p = open('boar', { away: 3 });
  p.until(() => p.foe.isOpen);
  assert.deepEqual([p.fight.isBusy, p.fight.isEngaged], [false, true]);
  Object.assign(p.player, { x: p.foe.x - 23 });
  assert.equal(p.fight.isEngaged, false);
  Object.assign(p.player, { x: p.foe.x - 5 });
  p.foe.anger = 0;
  p.foe.setMood('calm', 0);
  assert.equal(p.fight.isEngaged, false);
});

test('閃完牠才開始出招的，不算閃開', () => {
  const p = open('boar');
  const { openings } = p.fight;
  const foe = { kind: 'boar', x: p.player.x + 3, y: p.player.y, height: 0, tall: 0.9, heading: 0, isOpen: false, chargesIn: null, mood: 'calm', openedBy: 'missed' };
  const play = (seconds, more, isSliding = false) => {
    Object.assign(foe, more);
    for (let t = 0; t < seconds; t += 1 / 60) openings.update(1 / 60, [foe], isSliding);
  };
  openings.own = 0;
  play(0.3, {}, true);
  play(0.6, {});
  play(0.6, { mood: 'charge' });
  play(0.1, { mood: 'spent', isOpen: true });
  assert.equal(openings.own, 0, '先閃，牠才來');
  play(0.1, { isOpen: false });
  play(0.3, { mood: 'charge' });
  play(0.3, {}, true);
  play(0.4, {});
  play(0.1, { mood: 'spent', isOpen: true });
  assert.equal(openings.own, 1, '牠衝過來的時候閃的');
});
