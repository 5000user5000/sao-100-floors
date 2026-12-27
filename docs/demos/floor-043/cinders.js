// 凱爾薩斯和鹿神出招時的火、弧光、熱縫和星盤，以及凱爾薩斯飛在多高、在哪裡盤旋。
// 規則在 warden.js，薄片和光帶在 embers.js，這裡把每件事排成看得見的動作。
import { T } from './kit.js';
import { SCARLET, WHITE } from './embers.js';

const { sin, cos, min, max, hypot, PI, random } = Math;
const F = (n) => n / 60,
  clamp = (v) => min(1, max(0, v)),
  smooth = (t) => ((t = clamp(t)), t * t * (3 - 2 * t)),
  UP = new T.Vector3(0, 1, 0),
  BLUE = new T.Color(0.7, 1.1, 1.9),
  sparks = [[2.8, 1.9, 0.8], [2.6, 0.7, 0.16], [1.6, 0.2, 0.08]],
  stars = [[1.1, 1.5, 2.4], [2, 2.2, 2.6], [2, 1.5, 0.7]];
// 盤旋的圈子和高度。
const RING = 27,
  HIGH = 21;

// 飛行：傳回離地多高，並把 spot 換成畫面上的位置。b 上記著盤旋到哪裡。
export function flight(q, b, spot) {
  if (q.kind !== 'kael') return 0;
  const m = q.move?.plan.id,
    t = q.t;
  if (q.state === 'bound') {
    const a = b.age * 0.2;
    b.perch = { x: q.home.x + sin(a) * RING, z: q.home.z + cos(a) * RING, up: HIGH + 1.6 * sin(b.age * 0.7), yaw: a + PI / 2 };
    spot.set(b.perch.x, spot.y, b.perch.z);
    b.yaw = b.perch.yaw;
    return b.perch.up;
  }
  if (q.state === 'rise' && b.perch) {
    // 先朝空地轉過來，再一頭栽下。
    const k = clamp((t - 0.35) / 0.6) ** 2;
    spot.x = b.perch.x + (q.x - b.perch.x) * k;
    spot.z = b.perch.z + (q.z - b.perch.z) * k;
    return b.perch.up * (1 - k);
  }
  if (q.state !== 'attack') return 0;
  if (m === 'cinder') return 6 * smooth((t - F(8)) / F(13)) * (1 - clamp((t - F(54)) / F(6)) ** 2);
  if (m === 'zenith') return t < F(36) ? 15 * clamp((t - F(31)) / F(5)) ** 2 : t < F(193) ? 30 : 30 * (1 - clamp((t - F(193)) / F(7)) ** 1.4);
  return 0;
}
export const hidden = (q) => {
  const s = q.state === 'attack' && q.move?.plan.gone;
  return !!s && q.t >= s[0] && q.t < s[1];
};

// body(id) 傳回怪物的胸口，shards 是碎片。
export function createCinders({ embers, shards, heightAt, body }) {
  const wells = new Map(),
    walls = new Map(),
    threads = [];
  const ground = (x, z, up = 0) => new T.Vector3(x, heightAt({ x, z }) + up, z),
    // 範圍裡離起點 d 公尺的地方。
    on = (a, d, up = 0) => ground(a.x + sin(a.facing) * d, a.z + cos(a.facing) * d, up);
  const acts = {
    slip({ x, z, facing, far, time }) {
      const area = { x, z, facing, length: far, width: 1 };
      embers.fly(on(area, 0, 1.1), on(area, far, 1.1), facing, { size: 2.6, time, tint: WHITE });
      embers.burn(area, { life: 0.34, size: 1.1, many: 1.8, heat: 1, sweep: time });
      // 地上留一條燒紅的細縫，三十四格時爆開。
      embers.line(area, (t) => (t < F(21) ? 0.35 + 0.9 * (t / F(21)) ** 2 : 1.25 - (t - F(21)) * 6), { tint: SCARLET });
    },
    smash({ id, move, key, area, tone, flame }) {
      const p = body(id);
      if (move === 'flurry' && tone !== undefined) {
        const s = tone % 2 ? -1 : 1,
          away = new T.Vector3(sin(area.facing), 0, cos(area.facing));
        embers.fly(p.clone().addScaledVector(away, 0.5), p.clone().addScaledVector(away, 1.7), area.facing, { size: 2.3 + tone * 0.12, time: 0.13, tilt: s * (0.25 + 0.12 * (tone % 3)), tint: SCARLET.clone().lerp(WHITE, tone / 6) });
        shards.chips(p.clone().addScaledVector(away, 2.4), away, 8, sparks, 2.6);
        return true;
      }
      if (key === 'rise') return embers.burn(area, { life: 0.75, size: 2.6, many: 3.2, heat: 1, sweep: 0.16 }), true;
      if (key === 'seam' || key === 'across' || key === 'down') {
        embers.burn(area, { life: 0.5, size: 2.1, many: 2.4, heat: 0.7 });
        for (let d = 1; d < area.length; d += 2) shards.chips(on(area, d, 0.3), UP, 3, sparks, 3);
        return true;
      }
      if (key === 'core') {
        embers.slam(area.x, area.z, 5.2);
        for (let k = 0; k < 40; k++) {
          const a = (k / 40) * 2 * PI,
            r = area.radius * (0.35 + 0.65 * random()),
            q = ground(area.x + sin(a) * r, area.z + cos(a) * r, -0.1);
          embers.flame(q.x, q.y, q.z, 2.2 + random() * 1.6, 0.6 + random() * 0.4, { tone: 1 });
        }
        return true;
      }
      if (key === 'ray') {
        embers.ray(p.clone().add({ x: sin(area.facing), y: 0.1, z: cos(area.facing) }), area.facing, area.length - 1);
        embers.line(area, (t) => 1.2 - t * 3, { tint: BLUE });
        return true;
      }
      return false;
    },
    flare({ id }) {
      const p = body(id);
      shards.chips(p, UP, 34, sparks, 3.4);
      for (const a of [0.8, -0.8]) embers.fly(p, p, 0, { size: 2.2, time: 0.12, tilt: a, tint: WHITE });
    },
    // 半空甩下來的弧光，飛到十字的中心。
    fling({ id, area }) {
      const from = body(id),
        to = on(area, area.length / 2, 0.6);
      embers.fly(from, to, area.facing + PI / 2, { size: 3, time: F(12), tilt: 0.3, tint: WHITE });
    },
    vanish({ id }) {
      const p = body(id);
      embers.slam(p.x, p.z, 3);
      for (let k = 0; k < 14; k++) embers.flame(p.x + random() - 0.5, p.y + k * 0.8 - 1, p.z + random() - 0.5, 1.6, 0.5, { delay: k * 0.012, tone: 1, vy: 3 });
    },
    // 一道殘影橫過場地，留下還沒炸開的火線。
    streak({ area, time }) {
      embers.fly(on(area, 0, 1.3), on(area, area.length, 1.3), area.facing, { size: 2.4, time, tint: WHITE });
      const n = 14;
      for (let k = 0; k < n; k++) {
        const p = on(area, ((k + random()) / n) * area.length, 0);
        embers.flame(p.x, p.y, p.z, 0.8, 0.6, { delay: (time * k) / n, tone: 0.5 });
      }
      threads.push(embers.line(area, (t) => (t < 3 ? 0.34 + 0.1 * sin(t * 21) + 0.3 * smooth(t / 2.4) : -1), { tint: SCARLET }));
    },
    plunge({ x, z, id }) {
      const p = body(id);
      for (let k = 0; k < 20; k++) embers.flame(p.x, heightAt(p) + 24 - k * 1.2, p.z, 1.8, 0.4, { delay: k * 0.006, tone: 1, vy: -8 });
    },
    threads({ lines }) {
      for (const o of threads.splice(0)) embers.drop(o);
      for (const a of lines) {
        embers.burn(a, { life: 0.55, size: 1.9, many: 0.95, heat: 0.75 });
        embers.line(a, (t) => 0.95 - t * 2.8, { tint: WHITE });
      }
    },
    blaze({ trap: t }) {
      const a = t.area;
      if (t.look === 'rift') return void walls.set(t.id, [embers.line(a, (s) => min(1, s * 9) * 0.8 * clamp((t.life - s) * 3), { tint: BLUE })]);
      const wall = t.look === 'wall';
      walls.set(t.id, [embers.line(a, (s) => min(1, s * 9) * 0.8 * clamp((t.life - s) * 3), { tint: SCARLET })]);
      if (wall) {
        const n = Math.ceil(a.length * 3);
        t.beds = Array.from({ length: n }, (_, k) => on(a, ((k + random()) / n) * a.length, -0.12));
      } else t.beds = Array.from({ length: 12 }, (_, k) => on(a, ((k + random()) / 12) * a.length, -0.12));
      t.fed = 0;
      t.big = wall ? 1.7 : 0.8;
    },
    well({ trap: t }) {
      wells.set(t.id, embers.dial(t));
    },
    collapse({ trap: t }) {
      embers.slam(t.x, t.z, t.r * 0.8, false);
      shards.chips(ground(t.x, t.z, 0.4), UP, 50, stars, 4);
    },
    brace: ({ id }) => shards.chips(body(id), UP, 10, stars, 1.6),
    riposte: ({ id }) => shards.chips(body(id), UP, 18, stars, 3),
    mirror({ id, at }) {
      const p = new T.Vector3(at.x, at.y + 1.2, at.z);
      embers.ray(p, random() * 6, 12);
      shards.chips(p, UP, 40, stars, 4);
    },
  };
  return {
    cast: (e) => acts[e.type]?.(e) ?? false,
    clear(t) {
      const w = wells.get(t.id);
      if (w && t.t < t.life) embers.drop(w);
      wells.delete(t.id);
      if (t.t < t.life) for (const o of walls.get(t.id) ?? []) embers.drop(o);
      walls.delete(t.id);
    },
    // 火牆要一直添新的火苗，熄滅前才一起矮下去。
    feed(traps) {
      for (const t of traps) {
        if (!t.beds || t.gone || t.life - t.t < 0.25) continue;
        const due = Math.floor(t.t / 0.34) + 1;
        if (t.fed >= due) continue;
        t.fed = due;
        for (const p of t.beds) if (random() < 0.8) embers.flame(p.x, p.y, p.z, t.big * (0.75 + 0.5 * random()), min(0.8, t.life - t.t + 0.15), { delay: random() * 0.3, tone: 0.25 });
      }
    },
    // 大招落地以後，盔甲縫裡冒蒸汽。
    vapour(q, p, dt) {
      if (q.move?.plan.id === 'zenith' && q.t > F(206) && random() < dt * 22) embers.puff(p.x + random() - 0.5, p.y + random() * 0.8, p.z + random() - 0.5, 0.7, 1, { vy: 1.6 + random(), grow: 2 });
      if (q.kind === 'kael' && (q.state === 'rise' ? q.t < 0.95 : q.up && q.t > F(50)) && random() < dt * 60) embers.flame(p.x, p.y - 0.6, p.z, 1, 0.35, { tone: 0.5 });
    },
    reset() {
      wells.clear();
      walls.clear();
      threads.length = 0;
      embers.clear();
    },
  };
}
