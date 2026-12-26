// 路上的亂打：空甲、花影、野獸、人偶。隨機走、隨機按、隨機格長，每一步檢查不該被打破的規則。團長戰的在 invariants.test.mjs
// 平常各打幾場；要大量找錯時：GAMES=300 FROM=1001 node --test tests/roam.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
const D = await import('../road/duel.mjs'),
  { CFG } = await import('../rules/config.mjs'),
  { ROAD } = await import('../road/road-map.mjs'),
  { trail, BEASTS, SPOTS, mouthS } = await import('../scene/mountain-map.mjs'),
  { createWild } = await import('../field/wild.mjs'),
  { createGolem } = await import('../field/golem.mjs'),
  { createOath, swear, OATHS } = await import('../core/oath.mjs');
D.setup(CFG);
const GAMES = Number(process.env.GAMES) || 4,
  FROM = Number(process.env.FROM) || 1,
  seeded = s => () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  },
  KEYS = ['attack', 'attack', 'attack', 'dodge', 'guard', 'guard', 'skill'],
  DIRS = ['left', 'right', 'fwd', 'back'],
  SKILL = Object.keys(CFG.skills),
  STEPS = [1 / 120, 1 / 60, 1 / 60, 1 / 30, 0.05],
  far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function mash(g, rnd, dt, ahead) {
  const pick = a => a[Math.floor(rnd() * a.length)],
    p = g.player;
  if (rnd() < dt * 4) {
    const k = pick(KEYS);
    D.press(g, k, k === 'dodge' ? pick(DIRS) : k === 'skill' ? pick(SKILL) : undefined);
    if (k === 'guard') g.holding = rnd();
  }
  if ((g.holding = (g.holding ?? 0) - dt) <= 0) D.release(g, 'guard');
  // 大多數時候往前走，偶爾亂跑、站住
  if (rnd() < dt * 1.5) {
    const a = rnd();
    Object.assign(
      g.input,
      a < 0.6
        ? { x: 0, y: 1, run: rnd() < 0.6 }
        : a < 0.8
          ? { x: 0, y: 0, run: false }
          : { x: rnd() * 2 - 1, y: rnd() * 2 - 1, run: rnd() < 0.5 },
    );
  }
  g.input.yaw = ahead(p) + (rnd() < 0.02 ? rnd() * 6 : 0);
  if (rnd() < dt) D.steer(g, pick(DIRS));
}
const finite = o => [o.x, o.z, o.f, o.hp].every(Number.isFinite);
// 都該在這幾秒以內結束的狀態：卡在裡面就是動不了
const SHORT = { attack: 2, skill: 4, dodge: 1.5, stun: 2.5, down: 9 };

function play(seed, { make, limit, ahead, inside, extra }) {
  const rnd = seeded(seed * 7919 + 13),
    g = make(seeded(seed), rnd),
    seen = {};
  let at = '',
    since = 0;
  const bad = (what, more = '') => (seen[what] ??= `種子 ${seed}，${g.time.toFixed(1)} 秒，${g.player.state} ${more}`);
  while (g.time < 150) {
    const dt = STEPS[Math.floor(rnd() * STEPS.length)],
      p = g.player,
      was = { x: p.x, z: p.z, state: p.state, t: p.t };
    mash(g, rnd, dt, ahead);
    D.step(g, dt, limit);
    if (!finite(p)) return (bad('玩家的位置或血不是數字'), seen);
    if (p.hp > p.max + 1e-6) bad('玩家的血超過上限', p.hp.toFixed(1));
    if (p.hp <= 0 && p.state !== 'down') bad('血歸零卻還站著');
    if (!inside(p)) bad('玩家跑出地圖', `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
    // 倒下之後從入口重來、空甲擋著退回去，會換地方；其他時候不能一格就跳走
    if (g.time > 0.2 && far(p, was) > 1.2 + 26 * dt && was.state !== 'down' && p.state !== 'down')
      bad(
        '玩家瞬移',
        `${far(p, was).toFixed(1)} 公尺，原本 ${was.state}，從 ${was.x.toFixed(0)},${was.z.toFixed(0)} 到 ${p.x.toFixed(0)},${p.z.toFixed(0)}，事件 ${g.events.map(e => e.type).join('、')}`,
      );
    // 連著揮劍時狀態不變，但秒數會從頭算
    if (p.state !== at || p.t < was.t) [at, since] = [p.state, g.time];
    else if (g.time - since > (SHORT[at] ?? Infinity)) bad('卡在 ' + at);
    extra(g, bad, dt, was);
    g.events.length = 0;
    // 常常補血，才走得到後面
    if (rnd() < dt * 0.4 && p.state !== 'down') p.hp = Math.min(p.max, p.hp + 50);
  }
  return seen;
}
const gather = (one, n) => {
  const all = {};
  for (let s = FROM; s < FROM + n; s++) for (const [k, v] of Object.entries(one(s))) (all[k] ??= []).push(v);
  return Object.fromEntries(Object.entries(all).map(([k, v]) => [k, `${v.length} 場，例如 ${v[0]}`]));
};

test(`櫻並木道亂打 ${GAMES} 場：位置、血、空甲與花影都合理`, () => {
  const all = gather(seed => {
    const last = new Map();
    return play(seed, {
      make(rnd, r) {
        const g = D.newWalk(rnd);
        g.oath = createOath();
        if (seed % 3 === 0) swear(g.oath, OATHS[Math.floor(r() * OATHS.length)]);
        // 從不同的空甲前面開始，後面的才打得到
        const from = seed % D.FOES.length;
        for (let i = 0; i < from; i++) D.skip(g);
        if (!from) g.player.z = D.FOES[0].z + 14;
        return g;
      },
      limit: q => {
        q.x = Math.max(-ROAD.side, Math.min(ROAD.side, q.x));
        q.z = Math.max(ROAD.to, Math.min(ROAD.from, q.z));
      },
      ahead: () => 0,
      inside: p => Math.abs(p.x) <= ROAD.side + 0.01 && p.z >= ROAD.to - 0.01 && p.z <= ROAD.from + 0.01,
      extra(g, bad, dt) {
        for (const e of [...g.foes, ...g.shades.filter(e => !['hide', 'gone'].includes(e.state))]) {
          // 花影沒有血量，砍中就散
          if (![e.x, e.z, e.f, e.hp ?? 0].every(Number.isFinite))
            bad('對手的位置或血不是數字', `${e.d?.kind} ${e.state} ${e.x} ${e.z} ${e.f} ${e.hp}`);
          const w = last.get(e);
          if (w && far(w, e) > 1.5 + 40 * dt && !['hide', 'rise', 'gone', 'wait'].includes(e.state) && w.state === e.state)
            bad('對手瞬移', `${e.state} ${far(w, e).toFixed(1)} 公尺`);
          last.set(e, { x: e.x, z: e.z, state: e.state });
        }
        for (const e of g.foes)
          if (!['yield', 'kneel'].includes(e.state) && g.player.z < e.d.z - D.RULE.block - 1.5)
            bad('越過還沒讓路的空甲', `第 ${e.i + 1} 具 ${e.state}`);
        if (g.cur !== null && !g.foes[g.cur]) bad('對手的編號不存在');
      },
    });
  }, GAMES);
  assert.deepEqual(all, {});
});

test(`櫻花山亂打 ${GAMES} 場：位置、血、野獸與人偶都合理`, () => {
  const all = gather(seed => {
    const last = new Map();
    return play(seed, {
      make(rnd, r) {
        const g = D.newWalk(rnd),
          // 從山路上不同的地方開始。人偶守著坑口，還沒讓路時人不會在它後面
          s0 = (((seed * 0.37) % 1) * 0.96 + 0.02) * trail.length,
          memory = { gone: new Set(), golem: s0 > mouthS - 26 ? 'yielded' : null };
        Object.assign(g, { foes: [], shades: [], oath: createOath(), home: { x: SPOTS.south.x, z: SPOTS.south.z, f: 0 } });
        if (seed % 3 === 0) swear(g.oath, OATHS[Math.floor(r() * OATHS.length)]);
        g.wild = createWild(BEASTS, { keep: e => trail.limit(e, 0.8), gone: memory.gone });
        g.wild.extra = createGolem(memory);
        const c = trail.at(s0);
        Object.assign(g.player, { x: c.x, z: c.z });
        return g;
      },
      limit: q => trail.limit(q),
      ahead: p => {
        const s = trail.near(p.x, p.z).s,
          c = trail.at(Math.min(trail.length, s + 6));
        return Math.atan2(-(c.x - p.x), -(c.z - p.z));
      },
      inside: p => trail.near(p.x, p.z).out < 0.3,
      extra(g, bad, dt) {
        for (const e of [...g.wild.beasts, g.wild.extra.foe]) {
          if (!finite(e)) bad('對手的位置或血不是數字', e.kind);
          if (e.hp > e.max + 1e-6) bad('對手的血超過上限', e.kind);
          const w = last.get(e);
          if (w && far(w, e) > 1.5 + 45 * dt && w.state === e.state)
            bad('對手瞬移', `${e.kind} ${e.state} ${far(w, e).toFixed(1)} 公尺`);
          last.set(e, { x: e.x, z: e.z, state: e.state });
        }
        const X = g.wild.extra;
        if (!X.open() && X.foe.hp <= 0) bad('人偶血歸零卻還站著', X.foe.state);
      },
    });
  }, GAMES);
  assert.deepEqual(all, {});
});
