import test from 'node:test';
import assert from 'node:assert/strict';
import { CANYON, createCanyon, gustAt, halfWidth, locate, placeAt, windAt } from '../canyon-rules.js';

const dt = 1 / 30, RUN = 8.8;
/** One who walks as danac-walker.js does, on the floor of the canyon. */
function man(s0 = 1) {
  const canyon = createCanyon(), p = { ...placeAt(s0) }, at = () => locate(p.x, p.z), events = [];
  const step = (s, side, v = RUN) => {
    const w = windAt(p.x, p.z, canyon.t), a = at(), q = placeAt(a.s + Math.max(-3, Math.min(3, s - a.s)), side), d = Math.hypot(q.x - p.x, q.z - p.z) || 1, f = v ? Math.min(1, d / 0.3) : 0, own = v * (1 - (1 - CANYON.drag) * w.power), from = a.s;
    p.x += ((q.x - p.x) / d * f * own + w.x * CANYON.push * w.power) * dt; p.z += ((q.z - p.z) / d * f * own + w.z * CANYON.push * w.power) * dt;
    let b = at(); const m = halfWidth(b.s) - 0.45; if (b.d > m) { Object.assign(p, placeAt(b.s, Math.sign(b.side) * m)); b = at(); }
    const c = canyon.shut(b); if (c) { const e = placeAt(c.s + (from < c.s ? -1.76 : 1.76), b.side); p.x = e.x; p.z = e.z; }
    const e = canyon.update(dt, p); if (e) events.push(e); return e;
  };
  const go = (s, side, limit = 60) => { for (let k = 0; k < limit / dt; k++) { const a = at(); if (Math.abs(a.s - s) < 0.7 && Math.abs(a.side - side) < 0.7) return true; step(s, side); } return false; };
  const rest = (until) => { for (let k = 0; k < 40 / dt && !until(); k++) { const a = at(); step(a.s, a.side, 0); } };
  return { canyon, p, at, step, go, rest, events, wind: () => gustAt(canyon.t) };
}
const free = (m) => { for (const b of m.canyon.beetles) b.state = 'gone'; };
/** From overhang to overhang; leaves each one `late` seconds after the wind has risen. */
function out(m, late) { for (const e of [...CANYON.eaves].reverse()) { m.go(e.s, e.side * 2.5, 20); m.rest(() => m.wind().phase === 'calm'); m.rest(() => m.wind().phase === 'warn'); const t = m.canyon.t; m.rest(() => m.canyon.t - t >= late); } m.go(2, 0, 20); }

test('running in without a thought ends at the first beetle', () => { const m = man(); let far = 0; while (m.canyon.t < 90) { m.step(214, 0); far = Math.max(far, m.at().s); } assert.ok(far < CANYON.necks[0]); });
test('in by the rocks, each beetle thrown over by a gust, and out with the wind', () => {
  const m = man();
  for (const r of CANYON.rocks) {
    assert.ok(m.go(r.s - 2.5, r.off), `rock at ${r.s}`); const b = m.canyon.beetles.find((q) => q.state === 'low' && q.s > r.s && q.s - r.s < 8);
    if (b) { m.rest(() => m.wind().phase === 'warn' && m.wind().left < 0.9); assert.ok(m.canyon.knock(m.p.x, m.p.z)); m.rest(() => b.state !== 'up'); assert.equal(b.state, 'over'); }
    m.rest(() => m.wind().phase === 'calm' && m.wind().left > 4);
  }
  assert.ok(m.go(CANYON.nest, 0)); m.canyon.take(); out(m, 0); assert.ok(m.canyon.carrying); assert.ok(m.at().s < 4);
});
test('a beetle that rears in still air only lies down again', () => { const m = man(61); m.go(60.5, CANYON.rocks[2].off); m.rest(() => m.wind().phase === 'blow'); m.rest(() => m.wind().phase === 'calm'); assert.ok(m.canyon.knock(m.p.x, m.p.z)); m.rest(() => m.events.length); assert.deepEqual(m.events, ['missed']); });
test('running out without a thought always loses the tube, leaving late mostly keeps it, too late does not', () => {
  for (let wait = 0; wait < 10; wait++) { const m = man(CANYON.nest); free(m); m.rest(() => m.canyon.t >= wait); m.canyon.take(); while (m.at().s > 3 && m.canyon.carrying) m.step(0, 0); assert.equal(m.canyon.carrying, false, `${wait}`); }
  for (const late of [0, 1, 2, 3]) { const m = man(CANYON.nest); free(m); m.canyon.take(); out(m, late); assert.ok(m.canyon.carrying, `${late} s`); }
  const m = man(CANYON.nest); free(m); m.canyon.take(); out(m, 5); assert.equal(m.canyon.carrying, false);
});
test('every place along the course is found again', () => { for (let s = 1; s < CANYON.length - 1; s += 2) for (const k of [-0.7, 0, 0.7]) { const side = k * halfWidth(s), q = placeAt(s, side), a = locate(q.x, q.z); assert.ok(Math.abs(a.s - s) < 1.6 && Math.abs(a.side - side) < 0.6, `${s} ${side.toFixed(1)} ${a.s.toFixed(1)} ${a.side.toFixed(1)}`); } });
