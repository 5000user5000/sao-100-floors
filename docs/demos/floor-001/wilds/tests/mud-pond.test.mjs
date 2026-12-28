// 泥塘對峙：狼追著人跑到大野豬旁邊就停，兩邊對著，狼退回去。真的地形、野豬、狼和 fight.js。執行：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, OUT, beyond, flee, open, pond } from './pond-run.js';

const { POND } = await import('../legs/meadow/mud-pond.js');
const { nearestOnRoad } = await import('../terrain/land.js');
const { distance, wrapAngle } = await import('../lib/math.js');
const { foesIn } = await import('../fight/foes.js');
const { MOVES } = await import('../fight/moves.js');
const { canStandAt } = await import('./roam-walk.mjs');
const HOLDS = POND.paws + POND.faces;
const chased = it => it.wolves.some(wolf => wolf.isHunting);
const facing = (a, b) => Math.abs(wrapAngle(Math.atan2(b.y - a.y, b.x - a.x) - a.heading));
const isHolding = (it, wolf) => [...it.pond.standoffs.values()].some(({ wolves }) => wolves.has(wolf));

// 被追，跑過泥塘，停在路那一側（母豬構不到人）。回到兩邊剛停下來的那一刻
async function chase(options = {}) {
  const it = await open({ at: beyond(15), ...options });
  while (!chased(it) && it.seconds < 40) it.step(it.toward(it.wolves[0], 2.55));
  assert.ok(chased(it), '走近了會過來');
  options.before?.(it);
  it.far = { x: pond.x - Math.cos(OUT) * 9, y: pond.y - Math.sin(OUT) * 9 };
  while (!it.pond.standoffs.size && it.seconds < 60) it.step(it.toward(it.far));
  assert.equal(it.pond.standoffs.size, 1, '停下來了');
  [[it.boar, it.standoff]] = it.pond.standoffs;
  const side = Math.sign(wrapAngle(Math.atan2(it.sow.y - pond.y, it.sow.x - pond.x) - OUT)) || 1;
  it.far = beyond(13, -side * 1.7); // 從母豬的另一邊跑開，不去碰牠
  return it;
}

test('兩隻狼固定在泥塘外側 30～40 公尺；白天、傍晚、下雨的白天有，晚上沒有', async () => {
  for (const [hour, rain, count] of [[9, false, 2], [12, false, 2], [17.5, false, 2], [12, true, 2], [19, false, 0], [23, false, 0], [23, true, 0], [3, false, 0]]) {
    const it = await open({ hour, rain, at: beyond(-10) });
    it.for(12);
    const out = it.wolves.filter(({ isOut }) => isOut);
    assert.equal(out.length, count, `${hour} 時${rain ? '，下雨' : ''}`);
    for (const wolf of out) {
      const far = distance(wolf, pond);
      assert.ok(far >= 30 && far <= 40, `離泥塘 ${far.toFixed(1)}`);
      assert.ok(nearestOnRoad(wolf.x, wolf.y).distance > nearestOnRoad(pond.x, pond.y).distance + 25, '在離路較遠的那一側');
      assert.ok(canStandAt(wolf.home.x, wolf.home.y));
      assert.ok(foesIn(it.fauna).includes(wolf), '劍打得到');
    }
  }
});

test('入夜、天亮的時候，不在人眼前不見或冒出來', async () => {
  const it = await open({ hour: 18.6, at: beyond(20, 0.8) });
  it.hour = 18.8;
  it.for(3);
  assert.ok(it.wolves.every(({ isOut }) => isOut), '人在旁邊：還在');
  Object.assign(it.player, beyond(-60));
  it.for(1);
  assert.ok(it.wolves.every(({ isOut }) => !isOut), '人走遠了才收');
  it.hour = 9;
  Object.assign(it.player, beyond(10));
  it.for(1);
  assert.ok(it.wolves.every(({ isOut }) => !isOut));
  Object.assign(it.player, beyond(-60));
  it.for(1);
  assert.ok(it.wolves.every(({ isOut }) => isOut));
});

test('算在場上的總數裡：手機超過六隻，看不到的、四處走動的就讓出位子', async () => {
  for (const hour of [11, 17.5]) for (let side = 0; side < 12; side++) {
    const it = await open({ phone: true, hour, roams: true, at: beyond(150, (side * Math.PI) / 6) });
    while (distance(it.player, pond) > 10 && it.seconds < 60) {
      it.step(it.toward(pond));
      const all = foesIn(it.fauna).filter(foe => !foe.isGone && foe.awake !== false && distance(foe, it.player) < 95).length;
      if (all <= 6 || !it.wolves.some(wolf => distance(wolf, it.player) < 90)) continue;
      const spare = it.fauna.roam.out.filter(one => !one.isAngry && !it.fauna.roam.isSeen(one) && distance(one, it.player) > 47);
      assert.equal(spare.length, 0, `${hour} 時，第 ${side} 個方向：${all} 隻，還有 ${spare.length} 隻可以收`);
    }
    assert.ok(it.wolves.every(({ isOut }) => isOut));
  }
});

test('狼在大野豬 8 公尺內停下來壓低；野豬先刨地 0.5 秒，轉向狼，對著 2.5 秒，往前頂一步', async () => {
  const it = await chase();
  const { boar, sow } = it;
  assert.equal(boar, sow);
  const held = it.wolves.filter(wolf => isHolding(it, wolf));
  assert.ok(Math.min(...held.map(wolf => distance(wolf, boar))) <= POND.near || Math.min(...held.map(wolf => distance(wolf, pond))) <= POND.mud + POND.edge);
  while (it.standoff.seconds < 0.1) it.step(it.toward(it.far));
  assert.equal(boar.faces.pose, 'threat');
  while (it.standoff.seconds < 1.2) it.step(it.toward(it.far));
  const [wolf] = [...it.standoff.wolves].sort((a, b) => distance(a, boar) - distance(b, boar));
  assert.ok(facing(boar, wolf) < 0.35, `野豬面向狼，差 ${facing(boar, wolf).toFixed(2)}`);
  assert.notEqual(boar.pose, 'lie');
  assert.equal(boar.faces.pose, 'charge', '不刨了，低著頭');
  assert.ok(facing(wolf, boar) < 0.6 && Math.abs(wolf.speed) < 0.6, '狼對著野豬站定');
  assert.equal(it.pond.moodFor(wolf).pose, 'growl');
  const was = { x: boar.x, y: boar.y };
  while (it.standoff.seconds < 2.7) it.step(it.toward(it.far));
  const stepped = distance(boar, was);
  assert.ok(stepped > 0.5 && stepped < 1.8, `頂了 ${stepped.toFixed(2)} 公尺`);
  assert.ok(it.pond.standoffs.size, '還在對著');
  it.for(HOLDS - 2.7 + 2 * DT);
  assert.equal(it.pond.standoffs.size, 0);
  assert.equal(boar.faces, null);
});

test('誰都不扣血、不生氣，頭上沒有驚嘆號，鏡頭沒有東西要看；人也沒有被咬', async () => {
  const it = await chase();
  const life = it.fauna.herds.boars.map(boar => boar.life);
  const bites = it.hits.length;
  while (it.pond.standoffs.size) {
    it.step(it.toward(it.far));
    for (const wolf of it.standoff.wolves) assert.ok(!wolf.isAngry && !wolf.isComing && wolf.chargesIn === null && wolf.life === wolf.fullLife);
    if (it.standoff.seconds > 0) assert.ok(!it.boar.isComing && !it.boar.isAngry && it.boar.chargesIn === null); // 本來正在趕人的，先衝完
  }
  assert.deepEqual(it.fauna.herds.boars.map(boar => boar.life), life);
  assert.equal(it.hits.length, bites);
  assert.equal(it.fauna.isThreatening, false);
});

test('對峙的時候按「看牠」轉得過去：看的是野豬和狼中間；沒有對峙就沒有這顆鈕', async () => {
  const kept = { addEventListener: globalThis.addEventListener, document: globalThis.document };
  const node = () => ({ style: {}, append() {}, setAttribute() {} });
  Object.assign(globalThis, { addEventListener() {}, document: { createElement: node, body: { append() {}, classList: { toggle() {} } } } });
  try {
    const { FightWatch } = await import('../play/fight-watch.js');
    const { FightEye } = await import('../play/fight-eye.js');
    let it;
    const eye = new FightEye();
    const watchFor = ({ player, fight, pond: mud }) => new FightWatch({ eye, player, fight, canvas: { addEventListener() {} }, isTouch: true, canPlay: () => true, say() {}, sight: () => mud.sight });
    const calm = await open({ at: beyond(12) });
    assert.equal(calm.pond.sight, null);
    assert.equal(watchFor(calm).pill, null);
    it = await chase();
    const watch = watchFor(it);
    let seen = 0;
    while (it.pond.standoffs.size) {
      const { sight } = it.pond;
      const wolf = [...it.standoff.wolves].sort((a, b) => distance(a, it.boar) - distance(b, it.boar))[0];
      assert.ok(Math.abs(distance(sight, it.boar) - distance(sight, wolf)) < 1e-6 && distance(sight, wolf) <= 10);
      assert.equal(watch.pill?.text, '看牠');
      assert.equal(Boolean(watch.pill.calls), it.standoff.seconds < 2, '剛停下來的兩秒，鈕亮著');
      it.step(it.toward(it.far));
      seen++;
    }
    assert.ok(seen * DT > 2.5);
    assert.equal(watch.pill, null);
  } finally {
    Object.assign(globalThis, kept);
  }
});

test('狼退回自己的地方；六十秒內人就在旁邊也不追，過了才會', async () => {
  const it = await chase();
  while (it.pond.standoffs.size) it.step(it.toward(it.far));
  const [wolf] = it.standoff.wolves;
  const from = distance(wolf, wolf.home);
  it.for(8, it.toward(it.far));
  assert.ok(distance(wolf, wolf.home) < from - 10, '往回走了');
  const near = beyond(24);
  let rest = 8;
  for (; rest < 58; rest += DT) {
    it.step(it.toward(near));
    assert.ok(!chased(it), `第 ${rest.toFixed(0)} 秒`);
  }
  it.for(14, it.toward(near));
  assert.ok(chased(it), '過了六十秒，照樣會追');
});

test('已經壓低要撲的：那一下先撲完才停', async () => {
  const it = await open({ at: beyond(12) });
  const [wolf] = it.wolves;
  const spot = { x: it.sow.x + Math.cos(OUT) * 5, y: it.sow.y + Math.sin(OUT) * 5 };
  Object.assign(it.player, spot);
  Object.assign(wolf, { x: spot.x + Math.cos(OUT) * 1.4, y: spot.y + Math.sin(OUT) * 1.4, heading: OUT + Math.PI, anger: 14, isStruck: true, isHunting: true, bite: { seconds: 0.1 } });
  let leapt = false;
  while (wolf.bite && it.seconds < 5) {
    it.step();
    if (wolf.bite) assert.ok(!isHolding(it, wolf));
    leapt ||= Boolean(wolf.bite?.isDone);
  }
  assert.ok(leapt && it.hits.some(({ from }) => from === wolf), '咬到了');
  it.for(0.1);
  assert.ok(isHolding(it, wolf), '撲完就停');
});

test('受了傷才來的也一樣停', async () => {
  const it = await chase({ before: ({ wolves, player }) => wolves.forEach(wolf => wolf.strike(60, player, MOVES.basic)) });
  assert.ok([...it.standoff.wolves].every(wolf => wolf.life < wolf.fullLife && !wolf.isAngry));
  it.for(6, it.toward(it.far));
  assert.ok(!chased(it));
});

test('對峙的時候砍狼：馬上結束，照平常打；而且不會又停一次', async () => {
  const it = await chase();
  const [wolf] = it.standoff.wolves;
  it.for(1);
  wolf.strike(40, it.player, MOVES.basic);
  it.step();
  assert.equal(it.pond.standoffs.size, 0);
  assert.equal(it.boar.faces, null);
  const bites = it.hits.length;
  for (let t = 0; t < 10; t += DT) {
    it.step(it.toward({ x: pond.x - Math.cos(OUT) * 1, y: pond.y - Math.sin(OUT) * 1 }));
    assert.ok(!isHolding(it, wolf));
  }
  assert.ok(it.hits.slice(bites).some(({ kind }) => kind === 'wolf'), '照樣咬人');
});

test('繞著泥塘跑不能一直用：同一隻狼三分鐘內只停一次', async () => {
  const it = await chase();
  while (it.pond.standoffs.size) it.step(it.toward(it.far));
  it.for(5, it.toward(it.far));
  for (const wolf of it.wolves) wolf.strike(20, it.player, MOVES.basic);
  let angle = OUT + Math.PI;
  const before = it.hits.filter(({ kind }) => kind === 'wolf').length;
  for (let t = 0; t < 30; t += DT) {
    angle += (3.5 / 7) * DT;
    it.step(it.toward({ x: pond.x + Math.cos(angle) * 7, y: pond.y + Math.sin(angle) * 7 }, 3.5));
    assert.equal(it.pond.standoffs.size, 0);
  }
  assert.ok(it.hits.filter(({ kind }) => kind === 'wolf').length > before, '繞圈還是會被咬');
});

test('對峙的時候人貼到母豬身邊，牠照樣先趕人', async () => {
  const it = await chase();
  while (it.sow.mood === 'charge' || it.sow.mood === 'spent') it.step(it.toward(it.far)); // 先等牠喘完
  assert.ok(it.pond.standoffs.size);
  Object.assign(it.player, { x: it.sow.x - Math.cos(OUT) * 1.6, y: it.sow.y - Math.sin(OUT) * 1.6 });
  it.for(0.4);
  assert.equal(it.sow.mood, 'threat');
});

test('四處走動的狼追到泥塘也一樣停；野豬不在泥塘的晚上不停', async () => {
  for (const [hour, stops] of [[11, true], [22, false]]) {
    const it = await open({ hour, at: beyond(-4) });
    const [wolf] = it.fauna.roam.pools.wolf;
    const from = beyond(16);
    Object.assign(wolf, { isOut: true, awake: true, isBold: true, troop: 99, rises: 0, home: { ...from, within: 3, seed: 5 }, ...from, anger: 14, isStruck: true, isHunting: true });
    let held = false;
    for (let t = 0; t < 8; t += DT) {
      it.step();
      held ||= isHolding(it, wolf);
    }
    assert.equal(held, stops, `${hour} 時`);
  }
});

test('從被追到跑進泥塘，十次有九次脫得了身；沒有對峙就不行', async () => {
  const count = async options => {
    const all = [];
    for (let seed = 1; seed <= 30; seed++) all.push(await flee(seed, options));
    const tried = all.filter(Boolean);
    assert.ok(tried.length >= 28);
    return tried.filter(({ isAway }) => isAway).length / tried.length;
  };
  assert.ok((await count({ struck: true })) >= 0.9);
  assert.ok((await count({ struck: true, wide: true, edge: true })) >= 0.9, '從狼的任一邊被追、一踏進塘邊就停');
  assert.ok((await count({ phone: true })) >= 0.9);
  assert.ok((await count({ struck: true, off: true })) < 0.5);
});

test('人踩進泥裡：狼追到塘邊就停，母豬離得遠也站起來對著牠，不跑過去；人沒進泥裡就照追', async () => {
  for (const isIn of [true, false]) {
    const it = await open({ at: beyond(12) });
    it.fauna.roam.update = () => {}; // 只放這一隻，別收走
    const [wolf] = it.fauna.roam.pools.wolf;
    const away = Math.atan2(it.sow.y - pond.y, it.sow.x - pond.x) + Math.PI; // 母豬的另一頭
    const put = far => ({ x: pond.x + Math.cos(away) * far, y: pond.y + Math.sin(away) * far });
    Object.assign(it.player, put(isIn ? 11 : 19));
    Object.assign(wolf, { isOut: true, isBold: true, awake: true, troop: 99, rises: 0, ...put(24), home: { ...put(24), within: 3, seed: 5 }, anger: 14, isStruck: true, isHunting: true });
    assert.ok(distance(put(13), it.sow) > POND.near + 2);
    const was = { x: it.sow.x, y: it.sow.y };
    it.for(3);
    assert.equal(isHolding(it, wolf), isIn);
    if (!isIn) continue;
    assert.ok(distance(wolf, pond) > POND.mud - 3, '停在塘邊');
    assert.ok(facing(it.sow, wolf) < 0.4);
    assert.ok(distance(it.sow, was) < 1.8, '頂一步，不跑過去');
    assert.equal(it.hits.length, 0);
  }
});

test('一直站在塘裡也不會一直沒事：三分鐘內同一隻狼再來，就照樣咬', async () => {
  const it = await chase();
  const spot = beyond(9, 0.5);
  it.for(150, it.toward(spot));
  for (const wolf of it.wolves) wolf.strike(1, it.player, MOVES.basic);
  const bites = it.hits.filter(({ kind }) => kind === 'wolf').length;
  it.for(20, it.toward(spot));
  assert.ok(it.hits.filter(({ kind }) => kind === 'wolf').length > bites);
});

// ---- 沿路經過

const { STOP_AT, pointOnRoad } = await import('../terrain/land.js');
const { glanceAt } = await import('../legs/meadow/glance.js');
// 沿路走：from、to 是離泥塘幾公尺（負的是還沒到）。each(走到哪了)
async function pass(it, from, to, pace, each = () => {}) {
  const way = Math.sign(to - from);
  Object.assign(it.player, pointOnRoad(STOP_AT.wallow + from), { speed: pace });
  for (let i = 0; i < 4000; i++) {
    const left = (to - (it.player.along - STOP_AT.wallow)) * way;
    if (i > 5 && left < 1) return;
    it.step(it.toward(pointOnRoad(it.player.along + 6 * way), pace));
    each(it.player.along - STOP_AT.wallow);
  }
  assert.fail('走不到');
}

test('沿路走來：一百公尺狼出發，四十五公尺開始對峙，直拿的畫面裡看得到兩秒以上；走的、跑的、兩個方向、傍晚都一樣，狼從頭到尾不追人', async () => {
  for (const [hour, way, pace] of [[11, 1, 6.2], [11, 1, 7.8], [11, 1, 2.55], [11, -1, 7.8], [17.4, 1, 6.2], [17.4, -1, 6.2]]) {
    const it = await open({ hour, at: beyond(150) });
    let seen = 0, began = null, left = null;
    await pass(it, -130 * way, 60 * way, pace, along => {
      if (it.pond.show) left ??= Math.abs(along);
      const { passing } = it.pond;
      assert.equal(it.pond.sight, null, '不是在追人，不出「看牠」');
      assert.ok(!chased(it));
      if (!passing) return;
      began ??= Math.abs(along);
      const ahead = pointOnRoad(it.player.along + 11 * way);
      const off = wrapAngle(Math.atan2(passing.y - it.player.y, passing.x - it.player.x) - Math.atan2(ahead.y - it.player.y, ahead.x - it.player.x));
      if (Math.abs(off) < 0.26) seen += DT;
    });
    const name = `${hour} 時，${way > 0 ? '去' : '回'}程，每秒 ${pace}`;
    assert.ok(left <= POND.passing.from && left > 95, name);
    assert.ok(began <= POND.passing.starts + 0.5 && began > 37, `${name}：${began?.toFixed(0)} 公尺才開始`);
    assert.ok(seen >= (pace > 7 ? 1.6 : 2), `${name}：看得到 ${seen.toFixed(1)} 秒`);
    it.for(20, it.toward(pointOnRoad(STOP_AT.wallow + 75 * way)));
    assert.ok(it.wolves.every(wolf => distance(wolf, wolf.home) < 12), '回家了');
  }
});

test('第一次一定演；四分鐘內不再演；之後兩次演一次', async () => {
  const it = await open({ at: beyond(150) });
  const went = [];
  for (let i = 0; i < 6; i++) {
    const way = i % 2 ? -1 : 1;
    let shown = false;
    await pass(it, -130 * way, 60 * way, 6.2, () => { shown ||= Boolean(it.pond.passing); });
    went.push(shown);
    if (i) it.for(260);
  }
  assert.deepEqual(went, [true, false, false, true, false, true]);
});

test('正在打、坐車、晚上不演；人先砍了演的那隻，牠才還手', async () => {
  for (const [more, hour] of [[{ isHunted: true }, 11], [{ seat: { moves: true } }, 11], [{}, 22]]) {
    const it = await open({ hour, at: beyond(150) });
    Object.assign(it.player, more);
    let shown = false;
    await pass(it, -130, 60, 6.2, () => { shown ||= Boolean(it.pond.show || it.pond.passing); });
    assert.equal(shown, false);
  }
  const it = await open({ at: beyond(150) });
  await pass(it, -130, -40, 6.2);
  const [wolf] = [...it.pond.standoffs.values()][0].wolves;
  wolf.strike(10, it.player, MOVES.basic);
  it.for(0.2);
  assert.equal(it.pond.standoffs.size, 0);
  assert.ok(wolf.isAngry);
});

test('對峙的時候出「看一眼」，二十五公尺以前都按得到，一次說一句', async () => {
  const it = await open({ at: beyond(150) });
  const [said, looks, offered] = [[], [], []];
  const glance = glanceAt([], { fight: {}, fauna: it.fauna, isTouch: true, say: (...words) => said.push(words), hud: { messageSeconds: 0 }, view: { lookAside: spot => looks.push(spot) } });
  await pass(it, -130, 20, 6.2, along => {
    const offer = glance(it.player, {});
    if (offer) offered.push(-along);
    if (offer && -along < 35) offer.act();
  });
  assert.ok(offered[0] <= POND.passing.starts + 0.5 && offered.at(-1) >= 25);
  assert.deepEqual(said, [['', '狼走到泥塘邊就停了。母豬站著，牠不敢再往前。', 4]]);
  assert.equal(looks.length, 1);
});

test('手機只畫六隻：演的那兩隻一定畫得到，總數不變；沒畫出來就不出「看一眼」。傍晚去程、雨天回程', async () => {
  for (const [hour, rain, way] of [[17.4, false, 1], [11, true, -1]]) {
    const it = await open({ phone: true, roams: true, hour, rain, at: pointOnRoad(STOP_AT.wallow - 130 * way) });
    let [on, drawn, offered] = [0, 0, 0];
    await pass(it, -130 * way, 20 * way, 6.2, () => {
      it.player.isHunted = it.fight.isBusy || it.fauna.isThreatening;
      const all = [...it.fauna.herds.boars, ...it.fauna.pond.wolves, ...it.fauna.roam.beasts.filter(one => !it.fauna.herds.boars.includes(one))];
      assert.ok(all.filter(({ body }) => body.mesh.visible).length <= 6);
      const [show] = [...it.pond.standoffs.values()].filter(({ isShow }) => isShow);
      if (!show || it.pond.untilPond <= POND.passing.ends) return;
      on++;
      const [boar] = [...it.pond.standoffs.keys()];
      assert.equal(boar, it.sow, '說的是母豬');
      if (boar.body.mesh.visible && [...show.wolves][0].body.mesh.visible) drawn++;
      if (it.pond.passing) offered++;
    });
    assert.ok(on > 60 && drawn >= on - 1 && offered >= on - 1, `${hour} 時：${on} 格，畫出來 ${drawn}，出鈕 ${offered}`);
  }
  const it = await open({ at: beyond(150) });
  await pass(it, -130, -42, 6.2);
  assert.ok(it.pond.passing);
  it.sow.body.mesh.visible = false;
  assert.equal(it.pond.passing, null);
});

test('天剛亮、一路看著前面走過來：還遠的時候狼就到了，第一次照樣演', async () => {
  const it = await open({ phone: true, hour: 5.49, at: pointOnRoad(STOP_AT.wallow - 300) });
  it.player.sees = spot => it.fauna.roam.isSeen(spot);
  let shown = false;
  let came = null;
  await pass(it, -300, 40, 7.8, along => {
    it.hour = 5.49 + it.seconds / 600;
    if (it.wolves[0].isOut) came ??= -along;
    shown ||= Boolean(it.pond.passing);
  });
  assert.ok(came > 100, `剩 ${came?.toFixed(0)} 公尺才到`);
  assert.ok(shown);
});

test('剛砍過牠們才停下來的：「看牠」照樣亮，按了看的是兩邊對著的那一幕', async () => {
  const { FightEye, EYE } = await import('../play/fight-eye.js');
  const it = await chase({ before: ({ wolves, player }) => wolves.forEach(wolf => wolf.strike(20, player, MOVES.basic)) });
  const eye = new FightEye();
  it.step(it.toward(it.far));
  const [near] = it.standoff.wolves;
  Object.assign(it.player, { x: near.x + 9, y: near.y }); // 還在會自動看著牠的距離
  for (const wolf of it.wolves) wolf.sinceHit = 3; // 三秒前才挨過打
  let yaw = it.player.heading;
  const see = () => { yaw += eye.update(DT, { player: it.player, foes: it.fight.foes, yaw, half: 0.27, rig: EYE.tall, fight: it.fight, mayPlay: true }); };
  see();
  assert.ok([...it.standoff.wolves].every(wolf => !eye.foes.includes(wolf)));
  assert.equal(eye.target, null);
  assert.ok(eye.look(it.player, it.pond.sight));
  see();
  assert.ok(eye.sight);
  const [wolf] = it.standoff.wolves;
  Object.assign(it.player, { x: wolf.x + 4, y: wolf.y });
  wolf.strike(5, it.player, MOVES.basic);
  it.step();
  see();
  assert.ok(eye.foes.includes(wolf), '再砍牠：馬上又是對手');
});

test('手機：演完以後，狼從倒退到小跑回去都還畫得到，不會一退就不見；總數不變', async () => {
  for (const [hour, rain, way] of [[17.4, false, 1], [11, true, -1]]) {
    const it = await open({ phone: true, roams: true, hour, rain, at: pointOnRoad(STOP_AT.wallow - 130 * way) });
    let [left, gone] = [0, 0];
    await pass(it, -130 * way, 60 * way, 6.2, () => {
      it.player.isHunted = it.fight.isBusy || it.fauna.isThreatening;
      const all = new Set([...it.fauna.herds.boars, ...it.fauna.pond.wolves, ...it.fauna.roam.beasts]);
      assert.ok([...all].filter(({ body }) => body.mesh.visible).length <= 6);
      const [wolf] = it.pond.leaving.keys();
      if (!wolf) return;
      left++;
      if (!wolf.body.mesh.visible) gone++;
    });
    assert.ok(left * DT > 3 && gone <= 1, `${hour} 時：退了 ${left} 格，少畫 ${gone} 格`);
  }
});
