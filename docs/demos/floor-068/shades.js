// The shadow of whoever is near: soft, on whatever stone is behind them, away from whichever lamp is closest · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { air } from './surface.js';

const { hypot, min, max } = Math, FAR = 15, near = new T.Vector3();
// The moon has a real shadow map. Lamps, a lantern in your hand and a bell on a staff have this instead:
// every body is a round-ended post, and the stone works out for itself how much of the light the post leaves it.
export function createShades(game) {
  const { hero, touch } = game, { uBodyA, uBodyB, uBodyCast, uBodies } = air, most = touch ? 3 : uBodyA.value.length, found = [];
  let used = 0;
  const post = (ax, ay, az, bx, by, bz, r, strength, far) => { const q = found[used] ??= {}; used++; q.a = [ax, ay, az]; q.b = [bx, by, bz]; q.r = r; q.k = strength; q.far = far; };
  // A light inside somebody's reach is being carried by them, and does not throw their own shadow back over them.
  const own = (q, l) => { near.set(l.x, l.y, l.z); const [ax, ay, az] = q.a, dx = q.b[0] - ax, dy = q.b[1] - ay, dz = q.b[2] - az, k = min(1, max(0, ((l.x - ax) * dx + (l.y - ay) * dy + (l.z - az) * dz) / (dx * dx + dy * dy + dz * dz || 1))); return hypot(l.x - ax - dx * k, l.y - ay - dy * k, l.z - az - dz * k) < q.r + 0.42; };
  return {
    update() {
      const { pos } = game, p = hero.body.position; used = 0; found.length = 0;
      if (hero.avatar.group.visible) post(p.x, p.y + 0.2, p.z, p.x, p.y + (game.seat ? 0.7 : 1.5), p.z, 0.24, 1, 0);
      for (const f of game.fight.foes) {
        if (!f.body?.visible || f.shade === 0 || f.there && !f.there()) continue; const far = hypot(f.pos.x - pos.x, f.pos.y - pos.y, f.pos.z - pos.z); if (far > FAR) continue;
        const [q, r = q] = f.spheres(), lo = q.y < r.y ? q : r, hi = lo === q ? r : q, k = 1 - max(0, (far - FAR + 4) / 4), thick = f.boss ? 0.62 : min(0.6, lo.r * 0.62);
        // Somebody on their feet reaches the ground. Something on four legs is as long as it is.
        if (hypot(hi.x - lo.x, hi.z - lo.z) > (hi.y - lo.y) * 1.2 + 0.2) post(lo.x, lo.y - 0.1, lo.z, hi.x, hi.y - 0.1, hi.z, thick, k, far); else post(f.pos.x, f.pos.y + thick, f.pos.z, hi.x, hi.y + hi.r * 0.6, hi.z, thick, k, far);
      }
      for (const q of Object.values(game.folk.people)) { const root = q.actor?.root; if (!root?.visible) continue; const far = hypot(q.pos.x - pos.x, q.pos.y - pos.y, q.pos.z - pos.z); if (far < FAR) post(q.pos.x, q.pos.y + 0.24, q.pos.z, q.pos.x, q.pos.y + 1.4, q.pos.z, 0.25, 1 - max(0, (far - FAR + 4) / 4), far); }
      found.sort((x, y) => x.far - y.far); const n = min(most, found.length); uBodies.value = n; const [lantern, , other] = air.uCarry.value;
      for (let i = 0; i < n; i++) { const q = found[i]; uBodyA.value[i].set(...q.a, q.r); uBodyB.value[i].set(...q.b, q.k); uBodyCast.value[i].set(lantern.w > 0 && !own(q, lantern) ? q.k : 0, other.w > 0 && !own(q, other) ? q.k : 0); }
    },
  };
}
