// 亂打也不該被打破的規則。隨機按鍵、隨機格長打很多場，每一步都檢查。
// 2026-12-25 第一次這樣跑，一口氣抓到五個錯：她的血跳回六成、睡著的人被連擊一次次再打倒、連擊沒收掉、
// 兩名隊友同時擋著、第一條血時她一格被拉回四公尺。照招式一條一條寫的測試都沒碰到，因為要好幾件事剛好湊在一起。
import test from 'node:test';
import assert from 'node:assert/strict';
const { CFG, newGame, step, press, release, steer, crew, party, awake } = await import('../boss/rules/combat.mjs');

const seeded = s => () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  },
  KEYS = [
    'attack', 'attack', 'attack', 'dodge', 'dodge', 'guard', 'guard', 'skill', 'skill', 'switch', 'switch', 'aid', 'potion',
    'crystal',
  ],
  DIRS = ['left', 'right', 'fwd', 'back'],
  SKILL = Object.keys(CFG.skills),
  STEPS = [1 / 120, 1 / 60, 1 / 60, 1 / 30, 0.05],
  far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// 亂按的人很快就倒下，後面的階段打不到，所以常常補血
function mash(g, rnd, dt) {
  const pick = a => a[Math.floor(rnd() * a.length)],
    p = g.player;
  if (rnd() < dt * 5) {
    const k = pick(KEYS);
    press(g, k, k === 'dodge' ? pick(DIRS) : k === 'skill' ? pick(SKILL) : undefined);
    if (k === 'guard') g.holding = rnd() * 1.2;
  }
  if ((g.holding = (g.holding ?? 0) - dt) <= 0) release(g, 'guard');
  if (rnd() < dt * 2) Object.assign(g.input, { x: rnd() * 2 - 1, y: rnd() * 2 - 1, run: rnd() < 0.3 });
  if (rnd() < dt) steer(g, pick(DIRS));
  if (rnd() < dt * 0.5 && awake(p)) p.hp = Math.min(p.max, p.hp + 40);
}

function check(g, was, seen) {
  const b = g.boss,
    p = g.player,
    bad = (what, more = '') =>
      (seen[what] ??= `種子 ${g.seed}，${g.time.toFixed(1)} 秒，第 ${b.bar + 1} 條血，她在 ${b.state}／${b.move} ${more}`);
  // 她的血只會往下掉。換血條與第三階段末鎖在 1 不算
  if (b.bar === was.bar && b.hp > was.hp + 1e-6 && b.hp !== 1 && !['oath', 'finale'].includes(b.state))
    bad('她的血變多了', `${was.hp.toFixed(0)} → ${b.hp.toFixed(0)}`);
  for (const [i, a] of party(g).entries()) {
    if (![a.x, a.z, a.f, a.hp].every(Number.isFinite)) bad(`${a.who} 的位置或血不是數字`);
    if (far(a, { x: 0, z: 0 }) > CFG.arena.r + 0.6 && a.state !== 'gone') bad(`${a.who} 跑出場地`);
    if (a.hp > a.max + 1e-6) bad(`${a.who} 的血超過上限`);
    if (a.hp <= 0 && !['sleep', 'gone'].includes(a.state) && !g.over) bad(`${a.who} 血歸零卻還站著`);
    if (was.held[i] && !was.late[i] && a.sleeps > was.sleeps[i]) bad(`${a.who} 倒下時又被打倒一次`);
    if (was.held[i] && a.state === 'stun') bad(`${a.who} 倒下時被打醒`);
  }
  if (g.over) return;
  if (!!b.art !== (b.state === 'art')) bad('連擊的記號和她的狀態對不起來');
  if (crew(g).filter(a => a.tank && awake(a)).length > 1) bad('兩名隊友同時擋著');
  if (b.target !== 'player' && !awake(g[b.target]) && awake(p) && b.state !== 'claim') bad('她盯著倒下的隊友');
  // 無光之影熄燈、化成花瓣、撲過去替人擋的時候看不出位置，其餘時候不能一格就換地方
  if (far(b, was.b) > 2 + 40 * was.dt && !['oath', 'shield'].includes(b.state) && !['shadow', 'cross2'].includes(b.move))
    bad('她瞬移', `${far(b, was.b).toFixed(1)} 公尺`);
}

// 平常打 16 場；要大量找錯時：GAMES=500 FROM=1001 node --test tests/invariants.test.mjs
const GAMES = Number(process.env.GAMES) || 16,
  FROM = Number(process.env.FROM) || 1;
test(`亂打 ${GAMES} 場：血、位置、倒下、連擊與換人都合理`, () => {
  const seen = {},
    bars = [0, 0, 0, 0];
  for (let s = FROM; s < FROM + GAMES; s++) {
    const g = newGame(seeded(s)),
      rnd = seeded(s * 7919 + 13);
    g.seed = s;
    // 從每一條血各打一輪，第四條血才不會每次都打不到
    const from = s % 4;
    for (let i = 0; i < Math.min(from, 2); i++) {
      g.boss.bar = i + 1;
      g.boss.hp = g.boss.max = CFG.boss.hp[i + 1];
    }
    if (from === 3)
      Object.assign(g.boss, { bar: 3, hp: CFG.boss.hp[3], max: CFG.boss.hp[3], fin: { phase: 'done', n: 13, t: 0, dur: 1 } });
    while (!g.over && g.time < 240) {
      const dt = STEPS[Math.floor(rnd() * STEPS.length)],
        b = g.boss;
      mash(g, rnd, dt);
      const was = {
        dt,
        bar: b.bar, hp: b.hp, b: { x: b.x, z: b.z },
        sleeps: party(g).map(a => a.sleeps),
        held: party(g).map(a => a.state === 'sleep' || a.state === 'bound'),
        // 被細根纏住六秒沒有人救，照規則睡著（boss.md「花眠之擁」），不是又被打倒
        late: party(g).map(a => a.state === 'bound' && a.bindT <= dt * 1.01),
      };
      step(g, dt);
      check(g, was, seen);
      g.events.length = g.extra.length = g.felt.length = 0;
    }
    bars[g.boss.bar]++;
  }
  assert.deepEqual(seen, {});
  // 每一條血都真的打到了
  assert.ok(bars.filter(n => n).length >= 3, String(bars));
});
