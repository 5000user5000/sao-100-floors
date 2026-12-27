// 她起手的那一刻：記下這一招、亮出前兆，並決定落點、花瓣的縫、分身與根紋的位置。
import * as ART from './arts.mjs';
import { CFG } from './config.mjs';
import { say2 } from './finale.mjs';
import { set, rad, target, toward, bounds, say, dist } from './base.mjs';
import { keeps, OATH } from '../../core/oath.mjs';
import { startArt } from './last-arts.mjs';
import { plant } from './rings.mjs';
import { TOOLS } from './tools.mjs';

const { max, PI, sin, cos } = Math;

// 立誓：不背擊，出招前先舉劍示意
export function prepare(g) {
  const b = g.boss;
  if (!keeps(g, 'back')) return telegraph(g);
  set(b, 'sign', OATH.sign * CFG.moves[b.next].tele);
  say2(g, 'sign', { x: b.x, z: b.z });
}

export function telegraph(g) {
  const b = g.boss,
    k = b.next,
    name = ART.nameOf(k);
  if (CFG.moves[k].art) return startArt(g, k, TOOLS);
  if (k === name) {
    b.repeat = b.last === k ? b.repeat + 1 : 1;
    b.clean = 0;
  }
  b.last = name;
  b.move = k;
  b.next = b.forced = null;
  b.opening = false;
  b.teleAt = g.time;
  b.teleId++;
  set(b, 'tele', CFG.moves[k].tele);
  b.air = 0;
  ART.begin(g, k);
  if (k === 'petal') {
    let d;
    do d = Math.floor(g.rnd() * 4);
    while (d === b.lastK && g.rnd() < 0.7);
    b.lastK = d;
    const base = [g.rnd() < 0.5 ? 0 : PI, -PI / 2, -PI / 4, (-PI * 3) / 4][d];
    b.petal = { k: d, ang: base + rad((g.rnd() - 0.5) * 12), cx: (g.rnd() - 0.5) * 0.5, cy: 1.35 + (g.rnd() - 0.5) * 0.3 };
  }
  if (k === 'embrace') {
    b.rings = [];
    b.ringStop = false;
    b.ring = plant(g);
  }
  if (k === 'echo') {
    // 位置以出招那一刻的目標為準，本體隨機站其中一格
    const p = target(g),
      m = CFG.moves.echo,
      f = toward(p, b),
      s = (keeps(g, 'crowd') ? OATH.slots : m.slots[b.bar]).map(a => ({
        x: p.x + sin(f + rad(a)) * m.out, z: p.z + cos(f + rad(a)) * m.out, f: b.f, a, dead: false,
      })),
      i = Math.floor(g.rnd() * s.length);
    b.veil = { x: b.x, z: b.z, side: 0 };
    b.goal = s.splice(i, 1)[0];
    b.echo = s;
    for (const c of [b.goal, ...s]) bounds(c);
    say(g, 'echo', { n: s.length });
  }
  if (k === 'shadow') {
    const p = target(g),
      side = [1, -1, 0][Math.floor(g.rnd() * 3)];
    b.veil = {
      x: b.x, z: b.z,
      d: max(2, dist(b, p)),
      side,
      off: rad(side * CFG.moves.shadow.side + (g.rnd() - 0.5) * 14),
      feint: rad(side ? -side * 20 : g.rnd() < 0.5 ? 42 : -42),
      n: 0,
    };
  }
  if (k === 'roots') {
    // 八塊扇形石板分內外兩圈，交錯隆起。目標腳下那一塊一定會隆起
    const t = target(g);
    b.slab = toward(b, t) - PI / 8 + (g.rnd() - 0.5) * 0.3 + (dist(b, t) < CFG.moves.roots.ring ? 0 : PI / 4);
  }
  say(g, 'tele', { move: k, chain: b.chain, of: name, n: b.swings });
}

// 批次 3：不停頓，直接接下一劍
export function follow(g, k) {
  const b = g.boss;
  b.next = k;
  telegraph(g);
}
