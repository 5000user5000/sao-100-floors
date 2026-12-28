// 主線第 1 章：三劍的教學（quest/lesson.mjs）與任務進度（quest/main.mjs，存檔用共用的任務日誌）
import test from 'node:test';
import assert from 'node:assert/strict';
const { C } = await import('./finale-bots.mjs'),
  { CFG } = C,
  D = await import('../road/duel.mjs'),
  { createLesson, LESSON, dodged, ANGLE } = await import('../quest/lesson.mjs'),
  { createStory, STEPS, BUILT, QUEST, FLOOR } = await import('../quest/main.mjs'),
  { SAFE, DIRS } = await import('../rules/config.mjs');
D.setup(CFG);
const T = 1 / 60,
  WAYS = ['left', 'right', 'back', 'fwd'],
  // 種子小的時候，前幾個數都很小，先轉幾次
  seeded = s => {
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    r(), r(), r();
    return r;
  };

// 開始一次練習：玩家站在她面前三公尺。act(g, her, 事件) 每一格呼叫
function lesson({ seed = 5, more = false, act = () => {}, sec = 90, limit } = {}) {
  const g = D.newWalk(seeded(seed)),
    L = createLesson({ home: { x: 0, z: 0 }, rnd: seeded(seed) }),
    log = [];
  g.foes = [];
  g.shades = [];
  Object.assign(g.player, { x: 0, z: 3 });
  L.start(g, { x: 0, z: 0, f: 0 }, more);
  for (let i = 0; i < sec * 60 && (L.on || !i); i++) {
    act(g, L.her, log);
    D.step(g, T, limit);
    log.push(...g.events.splice(0).map(e => ({ ...e, at: g.time })));
  }
  return { g, L, log, teach: log.filter(e => e.type === 'teach') };
}
// 看到縫之後 react 秒，往 way(k) 閃
const player = (way, react = 0.5) => {
  let seen = -1;
  return (g, her) => {
    if (her.state === 'tele' && her.t > react && seen !== her.teleId) {
      seen = her.teleId;
      const w = way(her.k);
      if (w) D.press(g, 'dodge', w);
    }
  };
};

test('三劍的順序是一橫、一直、一斜；斜的兩個方向都會出現', () => {
  const slants = new Set();
  for (let seed = 1; seed < 40; seed++) {
    const { teach, L } = lesson({ seed, act: player(k => SAFE[k][0]) }),
      kinds = teach.filter(e => e.step === 'tele').map(e => e.k);
    assert.equal(kinds.length, 3);
    assert.deepEqual(kinds.slice(0, 2), [0, 1]);
    slants.add(kinds[2]);
    assert.equal(teach.at(-1).step, 'done');
    assert.equal(teach.at(-1).misses, 0);
    assert.equal(L.on, false);
  }
  assert.deepEqual([...slants].sort(), [2, 3]);
});
test('閃法和團長的落櫻斬一樣：每個方向的縫，只有該閃的那一邊閃得開', () => {
  for (let k = 0; k < 4; k++)
    for (const w of WAYS) {
      const her = { x: 0, z: 0, teleAt: 1 };
      assert.equal(dodged(k, { x: 0, z: 3, dodge: { dir: w, at: 1.5 } }, her), SAFE[k].includes(w), `${DIRS[k]} 往 ${w}`);
      assert.equal(dodged(k, { x: 0, z: 3, dodge: { dir: w, at: 0.5 } }, her), false, '前兆開始之前閃的不算');
    }
  assert.equal(ANGLE.length, 4);
});
test('閃錯不扣血，同一劍再揮一次，直到閃過', () => {
  let tries = 0;
  const { g, teach } = lesson({ act: player(k => (++tries <= 2 ? (k === 0 ? 'left' : 'fwd') : SAFE[k][0])) }),
    cuts = teach.filter(e => e.step === 'cut');
  assert.equal(g.player.hp, g.player.max);
  assert.notEqual(g.player.state, 'down');
  assert.deepEqual(cuts.map(e => [e.k, e.ok]).slice(0, 3), [
    [0, false],
    [0, false],
    [0, true],
  ]);
  assert.equal(cuts.filter(e => e.ok).length, 3);
  assert.equal(teach.at(-1).misses, 2);
});
test('只是走開、格擋或站著不動都不算閃開', () => {
  for (const act of [
    () => {},
    g => D.press(g, 'guard'),
    (g, her) => Object.assign(g.input, { x: her.state === 'tele' ? 1 : 0, y: 0 }),
  ]) {
    const { g, teach } = lesson({ act, sec: 25 }),
      cuts = teach.filter(e => e.step === 'cut');
    assert.ok(cuts.length >= 4);
    // 往旁邊走繞著她轉，距離不變，所以連第一劍都過不了
    assert.ok(cuts.every(e => !e.ok));
    assert.equal(g.player.hp, g.player.max);
  }
});
test('前兆至少 0.8 秒，看到縫之後慢慢反應也來得及', () => {
  assert.ok(LESSON.tele >= 0.8 && LESSON.quick >= 0.8);
  const { teach } = lesson({ act: player(k => SAFE[k][0], 1.6) });
  assert.equal(teach.at(-1).step, 'done');
  assert.equal(teach.at(-1).misses, 0);
});
test('他的劍砍不到她，她不會倒下；提醒看花瓣', () => {
  const { g, teach } = lesson({
    sec: 20,
    act: g => {
      D.press(g, 'attack');
    },
  });
  assert.ok(teach.some(e => e.step === 'struck'));
  assert.equal(g.shade?.hp, undefined);
});
test('走遠了練習就停，鏡頭放開；她不會離開練習的位置太遠', () => {
  let far = 0;
  const { g, L, teach } = lesson({
    sec: 30,
    act: (g, her) => {
      Object.assign(g.input, { x: 0, y: -1, run: true });
      far = Math.max(far, Math.hypot(her.x, her.z));
    },
  });
  assert.equal(teach.at(-1).step, 'left');
  assert.equal(L.on, false);
  assert.equal(D.locked(g), false);
  assert.ok(far <= LESSON.roam + LESSON.step);
});
test('她走不過去、他又不過來：提醒一次，不會一直催', () => {
  const { teach } = lesson({
    sec: 12,
    act: g => {
      Object.assign(g.player, { x: 0, z: 10.5 });
    },
  });
  assert.equal(teach.filter(e => e.step === 'far').length, 1);
  assert.ok(!teach.some(e => e.step === 'tele'));
});
test('之後再來練習：四個方向各一次，前兆短一點', () => {
  const { teach } = lesson({ more: true, act: player(k => SAFE[k][0]) }),
    kinds = teach.filter(e => e.step === 'tele').map(e => e.k);
  assert.deepEqual([...kinds].sort(), [0, 1, 2, 3]);
  const at = teach.filter(e => e.step !== 'done'),
    lead = at[1].at - at[0].at;
  assert.ok(Math.abs(lead - LESSON.quick) < 0.05, String(lead));
});

/* ---------- 進度 ---------- */
const shelf = (seed = {}) => {
  const m = new Map(Object.entries(seed));
  return { m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};
test('步驟照順序走，做到第幾步就停在第幾步', async () => {
  const s = await createStory({ memory: true }).ready;
  assert.equal(STEPS.length, 12);
  assert.equal(s.next, 'take-oath');
  assert.equal(s.done('read-petals'), false, '不能跳步');
  assert.equal(s.done('take-oath'), true);
  assert.equal(s.done('take-oath'), false, '同一步不能做兩次');
  assert.equal(s.done('read-petals'), true);
  assert.equal(s.at, BUILT);
  assert.equal(s.next, null, '後面還沒有做');
  assert.ok(s.passed('take-oath') && s.passed('read-petals') && !s.passed('light-windows'));
});
test('重新打開網頁，從上次做到的地方接著做', async () => {
  const storage = shelf(),
    a = await createStory({ storage }).ready;
  a.done('take-oath');
  await new Promise(r => setTimeout(r, 20));
  const saved = JSON.parse(storage.m.get('aincrad-quest-log.v1'));
  assert.equal(Object.keys(saved.quests).length, 1);
  assert.equal(Object.values(saved.quests)[0].done, 1);
  const b = await createStory({ storage }).ready;
  assert.equal(b.next, 'read-petals');
  // 別的樓層的任務紀錄不能被洗掉
  const other = { version: saved.version, quests: { ...saved.quests, 'f7/else': { done: 2, claimed: false } } };
  storage.m.set('aincrad-quest-log.v1', JSON.stringify(other));
  const c = await createStory({ storage }).ready;
  c.done('read-petals');
  await new Promise(r => setTimeout(r, 20));
  const after = JSON.parse(storage.m.get('aincrad-quest-log.v1')).quests;
  assert.deepEqual(after['f7/else'], { done: 2, claimed: false });
  assert.equal(FLOOR, 93);
  assert.ok(QUEST);
});
test('日誌還沒載完就走的步驟，載完後補寫；載不到也能玩', async () => {
  const storage = shelf(),
    s = createStory({ storage });
  assert.equal(s.done('take-oath'), true);
  await s.ready;
  await new Promise(r => setTimeout(r, 20));
  assert.equal(s.next, 'read-petals');
  assert.equal(Object.values(JSON.parse(storage.m.get('aincrad-quest-log.v1')).quests)[0].done, 1);
  const warn = console.warn;
  console.warn = () => {};
  const lost = await createStory({ load: () => Promise.reject(new Error('沒有網路')) }).ready;
  console.warn = warn;
  assert.equal(lost.next, 'take-oath');
  assert.equal(lost.done('take-oath'), true);
});
test('從頭再走一次：這次遊玩從第一步開始，存檔不會退回去', async () => {
  const storage = shelf(),
    s = await createStory({ storage }).ready;
  s.done('take-oath');
  s.done('read-petals');
  await new Promise(r => setTimeout(r, 20));
  s.replay();
  assert.equal(s.next, 'take-oath');
  assert.equal(s.done('take-oath'), true);
  await new Promise(r => setTimeout(r, 20));
  assert.equal(Object.values(JSON.parse(storage.m.get('aincrad-quest-log.v1')).quests)[0].done, 2);
  assert.equal((await createStory({ storage }).ready).at, 2);
});
test('檢查用的入口不寫玩家的存檔；存檔壞掉時保留原檔', async () => {
  const storage = shelf(),
    s = await createStory({ memory: true, storage }).ready;
  s.done('take-oath');
  await new Promise(r => setTimeout(r, 20));
  assert.equal(storage.m.size, 0);
  const bad = shelf({ 'aincrad-quest-log.v1': '{壞掉' }),
    t = await createStory({ storage: bad }).ready;
  t.done('take-oath');
  await new Promise(r => setTimeout(r, 20));
  assert.equal(bad.m.get('aincrad-quest-log.v1'), '{壞掉');
  assert.equal(t.next, 'read-petals');
});
