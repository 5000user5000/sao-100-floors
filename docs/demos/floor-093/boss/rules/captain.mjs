// 她每一步做什麼：走位、照前兆出劍、收招。下一招怎麼選在 choose.mjs，起手在 tell.mjs，插在地上的根紋在 rings.mjs。
import * as ART from './arts.mjs';
import { awake, crew, claim } from './crew.mjs';
import { CFG } from './config.mjs';
import { say2, SCENES, stepScene } from './finale.mjs';
import { tempo, set, target, toward, bounds, say, dist, boost, turn, onPath, go, wrap } from './base.mjs';
import { keeps, OATH, breakOath } from '../../core/oath.mjs';
import { choose, opened, rest, usable } from './choose.mjs';
import { expose } from './harm.mjs';
import { TOOLS } from './tools.mjs';
import { dueArt, stepArt } from './last-arts.mjs';
import { strike } from './strikes.mjs';
import { follow, prepare, telegraph } from './tell.mjs';

const { max, min, PI, sin, cos, abs, hypot } = Math;

function stalk(g) {
  // 無光之影：先往反方向虛晃，再繞到位。每一步都亮起腳下的花瓣
  const b = g.boss,
    q = b.veil,
    p = target(g),
    m = CFG.moves.shadow,
    k = min(1, b.t / m.dark),
    s = k * k * (3 - 2 * k);
  const f = toward(p, q) + q.off * s + q.feint * sin(PI * min(1, k * 1.15)) * (1 - s * 0.6),
    r = q.d + (m.near - q.d) * s;
  if (k < 1) {
    b.x = p.x + sin(f) * r;
    b.z = p.z + cos(f) * r;
    bounds(b);
  }
  b.f = toward(b, p);
  if (q.n < m.steps && k >= (q.n + 0.6) / m.steps) {
    q.n++;
    say(g, 'step', { x: b.x, z: b.z, n: q.n, last: q.n === m.steps });
  }
}

function fan(g) {
  // 花影齊斬：從她原本的位置散開
  const b = g.boss,
    m = CFG.moves.echo,
    k = min(1, b.t / m.fan),
    s = k * k * (3 - 2 * k),
    p = target(g);
  b.x = b.veil.x + (b.goal.x - b.veil.x) * s;
  b.z = b.veil.z + (b.goal.z - b.veil.z) * s;
  if (b.t < m.lock) {
    b.f = toward(b, p);
    for (const c of b.echo) c.f = toward(c, p);
  }
}

export function stepBoss(g, dt) {
  const b = g.boss,
    B = CFG.boss,
    C = CFG.moves[b.move];
  b.t += dt;
  b.dark = max(0, b.dark - dt);
  if (b.veil && b.state !== 'tele' && b.state !== 'strike') b.veil = b.echo = null;
  if (b.locked && b.state !== 'root') {
    b.rootT -= dt;
    if (b.rootT <= 0 && (b.state === 'move' || b.state === 'recover')) expose(g);
  }
  // 選好之後換了目標，或有人倒下：重選
  if (b.next && !usable(g, b.next) && b.next !== dueArt(g)) {
    b.queue = [];
    b.chain = 0;
    b.next = choose(g);
  }
  if (SCENES.includes(b.state)) return stepScene(g, dt, TOOLS);
  if (b.state === 'art') return stepArt(g, dt, TOOLS);
  const t = target(g),
    f = toward(b, t),
    d = dist(b, t);
  switch (b.state) {
    case 'intro':
    case 'pause':
      turn(b, f, B.turn * dt);
      if (b.t >= b.dur) rest(g);
      break;
    case 'claim':
      claim(g, TOOLS);
      break;
    case 'sign':
      turn(b, f, B.turn * dt);
      if (b.t >= b.dur) telegraph(g);
      break;
    case 'move': {
      turn(b, f, B.turn * dt);
      b.gap -= dt;
      const wait = keeps(g, 'retreat') && b.target === 'player' && b.chain < 2 && d > OATH.hold.boss;
      if (wait && !b.waits) say2(g, 'oathWait');
      if ((b.waits = wait)) break; // 立誓：不追退者，你退開她就停下來等
      const m = CFG.moves[b.next],
        stop = m.start - 0.6,
        linked = b.chain > 1,
        v = ((d > B.glideFrom || linked) && b.bar > 0 ? B.glide : B.speed) * boost(g) * (onPath(g) ? CFG.path.speed : 1);
      if (d > stop) go(b, f, min(d - stop, v * dt));
      let held = false;
      if (b.bar === 0) {
        const L = B.leash,
          r = dist(b, L);
        if (r > L.r) {
          // 衝過頭才會站在外面：走回來，不能一格就拉回去（2026-12-25 檢查抓到：踏雪之後瞬移四公尺）
          const back = min(r - L.r, (d > stop ? 2 : 1) * B.speed * dt);
          b.x -= ((b.x - L.x) / r) * back;
          b.z -= ((b.z - L.z) / r) * back;
          held = true;
        }
      }
      bounds(b);
      const d2 = dist(b, t);
      // 批次 3：等下一招時繞著對手橫移，不站在原地
      if (b.gap > 0 && d2 < m.start + 0.8 && !linked) {
        if (b.t < dt * 1.5) b.circle = g.rnd() < 0.5 ? 1 : -1;
        const v = B.pace * min(1, b.t * 4) * dt * b.circle;
        b.x += cos(f) * v;
        b.z -= sin(f) * v;
        bounds(b);
      }
      // 追不上，連招就斷了
      if (b.gap <= 0 && d2 <= m.start && abs(wrap(f - b.f)) < 0.4) {
        b.bored = 0;
        prepare(g);
      } else if (linked && b.t > 1.2) {
        b.queue = [];
        b.chain = 0;
        b.next = null;
        set(b, 'recover', B.after);
      } else if (held || d2 > 9) {
        // 追不到玩家時改找隊友
        b.bored += dt;
        const q = crew(g).find(awake);
        if (b.bored > B.bored && b.target === 'player' && q) {
          b.bored = 0;
          b.target = q.who;
          q.tank = true;
          q.tankT = CFG.switch.hold;
          if (!usable(g, b.next) || !(b.opening || b.forced)) b.next = choose(g);
          say(g, 'bored');
        }
      }
      break;
    }
    case 'tele':
      if (ART.move(g, dt)) {
        /* 批次 3：墜櫻、十字霜自己管位置 */
      } else if (b.move === 'shadow') stalk(g);
      else if (b.move === 'echo') fan(g);
      else if (b.t < C.lock) turn(b, f, B.turn * dt);
      if (b.t < b.dur) break;
      if (b.move === 'stance') {
        set(b, 'recover', C.recover);
        say2(g, 'lowered');
        break;
      }
      strike(g);
      break;
    case 'strike': {
      const k = min(1, b.t / (b.move === 'dash' || ART.swift(b.move) ? 0.24 : 0.1));
      b.x = b.from.x + (b.goal.x - b.from.x) * k;
      b.z = b.from.z + (b.goal.z - b.from.z) * k;
      if (b.t < b.dur) break;
      const more = b.guarded && keeps(g, 'resolve') ? OATH.guard : 0; // 立誓：信念不可動搖，正面格擋後破綻多半秒
      // 批次 3：連斬還沒完
      if (C.then && awake(t)) {
        follow(g, C.then);
        break;
      }
      // 連著彈開幾劍，破綻就多幾分
      if (b.parried) {
        const flow = b.answered ? 0.25 * max(0, b.clean - 1) : 0;
        b.queue = [];
        b.chain = 0;
        set(b, 'stagger', (b.answered ? opened(g, C.parried) : C.parried) + flow);
        say(g, 'stagger', { long: C.parried + flow > 2 });
        if (flow) say2(g, 'flow', { n: b.clean });
      } else if (b.queue.length && b.target === 'player') set(b, 'link', B.link);
      else if (C.dim) {
        b.chain = 0;
        set(b, 'dim', B.dim + more);
        b.dark = B.dim + more;
        say(g, 'dim');
      } else {
        set(b, 'recover', (b.chain > 1 ? B.after : C.recover) * (b.target === 'player' ? tempo(g, 'recover') : 1) + more);
        b.chain = 0;
        b.queue = [];
      }
      break;
    }
    case 'link':
      turn(b, f, B.turn * dt);
      if (b.t >= b.dur) {
        if (b.queue.length) rest(g, true);
        else rest(g);
      }
      break;
    case 'recover':
    case 'stagger':
    case 'dim':
      if (b.state === 'dim' && b.move === 'dash') turn(b, f, 14 * dt); // 衝過去後立刻轉身：她從不背對敵人
      if (b.t >= b.dur) rest(g);
      break;
    case 'root':
      if (b.t >= b.dur) {
        b.rootT = CFG.root.again;
        say(g, 'rootGone');
        rest(g);
      }
      break;
  }
}

// 立誓：信念不可動搖，開戰後不能退到外圈重整。她自己追到外圈的不算
const FIGHT = ['move', 'sign', 'tele', 'strike', 'link', 'recover', 'stagger', 'dim'];

export function stand(g, dt) {
  const b = g.boss,
    p = g.player,
    C = OATH.court;
  if (!keeps(g, 'resolve')) return;
  if (!awake(p) || !FIGHT.includes(b.state) || hypot(p.x, p.z) < C.r || dist(p, b) < C.far) {
    g.awayT = 0;
    return;
  }
  if (!g.awayT) say2(g, 'oathWarn', { id: 'resolve' });
  if ((g.awayT += dt) > C.sec) breakOath(g, 'resolve', say2);
}
