// 艾芮的三劍：一橫、一直、一斜（quests/quest-main-bloom-day.md 第 1 章）。閃法和團長的「落櫻斬」同一條規則，只是揮得慢，打中也不扣血。
// 只有規則，不碰畫面，可以用 Node 測。接在 avenue/duel.mjs 上：練習時她就是「眼前的對手」（g.shade），
// 所以鏡頭、閃避的前後左右、手機的滑動，都和真的打起來一樣。
import { SAFE } from '../rules/config.mjs';
import { atan2, hypot, sin, cos, min, max, wrap, PI } from '../core/math.mjs';

export const LESSON = {
  start: 3.1, // 走到離他幾公尺才舉劍
  ready: 0.8, tele: 2.1, quick: 1.5, lock: 0.6, strike: 0.5, rest: 0.7, again: 1.3, // 秒。quick：之後再來練習時的前兆；lock：前兆走完幾成就不再跟著人轉
  reach: 3.7, chase: 8, // 橫的掃到幾公尺；直的、斜的她會往前踏，幾公尺內都追得到
  step: 0.7, speed: 2.3, roam: 4.5, // 出手往前踏多少、走路多快、離練習的位置最多幾公尺
  gone: 13, // 他走到幾公尺外，練習就先到這裡
};
// 縫的方向。順序同 DIRS：0 橫、1 直、2 左上到右下、3 右上到左下。角度同 boss/rules/tell.mjs
export const ANGLE = [0, -PI / 2, -PI / 4, (-PI * 3) / 4];

const dist = (a, b) => hypot(a.x - b.x, a.z - b.z),
  toward = (a, b) => atan2(b.x - a.x, b.z - a.z);
// 有沒有閃開。同團長的規則（boss/rules/strikes.mjs）：前兆開始之後往對的方向閃，或站在搆不到的地方。
// 慢慢走開不算：守層戰裡走開也躲不掉，這裡先放過，到時候反而會吃虧
export const dodged = (k, p, her) =>
  dist(p, her) > (k === 0 ? LESSON.reach : LESSON.chase) ||
  (!!p.dodge && p.dodge.at >= her.teleAt && SAFE[k].includes(p.dodge.dir));

// home：練習的位置 { x, z }
export function createLesson({ home, rnd = Math.random }) {
  const her = {
    who: 'airi', kind: 'airi', x: home.x, z: home.z, f: 0, state: 'off', t: 0, dur: 0, k: 0, ang: 0, teleAt: 0, teleId: 0, ok: null,
    n: 0, of: 3, row: 0, misses: 0, i: 0, idle: 0,
  };
  let list = [0],
    tele = LESSON.tele,
    from = null;
  const set = (s, dur = 0) => {
    her.state = s;
    her.t = 0;
    her.dur = dur;
  };
  const L = {
    her,
    get on() {
      return her.state !== 'off';
    },
    // at：她現在站的地方。more：之後再來練習，四個方向各一次，順序打散，前兆也短一點
    start(g, at, more = false) {
      Object.assign(her, { ...at, n: 0, row: 0, misses: 0, ok: null });
      list = more ? shuffle([0, 1, 2, 3], rnd) : [0, 1, rnd() < 0.5 ? 2 : 3];
      her.of = list.length;
      tele = more ? LESSON.quick : LESSON.tele;
      g.shade = her;
      g.wild = L;
      set('ready');
    },
    stop(g) {
      if (g.shade === her) g.shade = null;
      if (g.wild === L) g.wild = null;
      set('off');
    },
    // 以下是 duel.mjs 要的介面。她的木劍不會傷人，他的劍也砍不到她
    step(g, dt, { say }) {
      if (!L.on) return;
      const p = g.player,
        d = dist(her, p),
        f = toward(her, p);
      her.t += dt;
      if (d > LESSON.gone) {
        L.stop(g);
        return say(g, 'teach', { step: 'left' });
      }
      const turn = v => {
        her.f = wrap(her.f + max(-v * dt, min(v * dt, wrap(f - her.f))));
      };
      if (her.state === 'ready') {
        turn(5);
        // 他閃遠了就走過去；離開練習的位置太遠就停在那裡等
        const far = d > LESSON.start,
          x = her.x + sin(f) * LESSON.speed * dt,
          z = her.z + cos(f) * LESSON.speed * dt,
          room = hypot(x - home.x, z - home.z) < LESSON.roam;
        if (far && room) {
          her.x = x;
          her.z = z;
          her.t = min(her.t, LESSON.ready - 0.4);
        }
        // 她走不過去，他也不過來：過一會提醒一次
        const was = her.idle;
        her.idle = d > LESSON.reach && !room ? was + dt : 0;
        if (was < 2 && her.idle >= 2) say(g, 'teach', { step: 'far' });
        if (her.t < LESSON.ready || d > LESSON.reach) return;
        Object.assign(her, { k: list[her.n], ang: ANGLE[list[her.n]], teleAt: g.time, ok: null });
        her.teleId++;
        set('tele', tele);
        return say(g, 'teach', { step: 'tele', k: her.k });
      }
      if (her.state === 'tele') {
        if (her.t < her.dur * LESSON.lock) turn(5);
        if (her.t < her.dur) return;
        const ok = (her.ok = dodged(her.k, p, her));
        her.n += +ok;
        her.row = ok ? 0 : her.row + 1;
        her.misses += +!ok;
        from = { x: her.x, z: her.z, go: max(0, min(LESSON.step, d - 1.3)) };
        set('strike', LESSON.strike);
        if (!ok && p.state !== 'down') p.knock = { f, left: 0.45, v: 5 };
        return say(g, 'teach', { step: 'cut', k: her.k, ok, n: her.n, of: her.of });
      }
      if (her.state === 'strike') {
        const k = min(1, her.t / 0.16);
        her.x = from.x + sin(her.f) * from.go * k;
        her.z = from.z + cos(her.f) * from.go * k;
        if (her.t >= her.dur) set('rest', her.ok ? LESSON.rest : LESSON.again);
        return;
      }
      if (her.state === 'rest' && her.t >= her.dur) {
        if (her.n < her.of) return set('ready');
        L.stop(g);
        say(g, 'teach', { step: 'done', misses: her.misses });
      }
    },
    struck: (g, b, dmg, skill, say) => say(g, 'teach', { step: 'struck' }),
    reset: g => L.stop(g),
  };
  return L;
}
function shuffle(a, rnd) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
