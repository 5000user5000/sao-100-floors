// The people here are simulated: this shows that the rules can be got through, not that the balance is right for a person.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FERRET, HAVENS, HOMES, WIND, barred, createFerrets, safe } from '../ferret-rules.js';
import { RUIN, STONES, TREES, WALK, WAY, hold, offWay, share } from '../island-rules.js';

const dt = 1 / 30, trunks = TREES.filter((t) => t.size >= 0.4);
/** Someone who walks as danac-walker.js does. wise: steps out of the way of a ferret that crouches or glides. */
function man(start = STONES[1].arrive, homes = HOMES) {
  const pack = createFerrets(homes), p = { x: start[0], z: start[1], vx: 0, vz: 0 }, log = [];
  const step = (gx, gz, v, carrying = false) => {
    const d = Math.hypot(gx, gz) || 1, k = Math.min(1, dt * 11), own = pack.stun > 0 ? 0 : v; p.vx += (gx / d * own - p.vx) * k; p.vz += (gz / d * own - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt; hold(p, true);
    for (const t of trunks) { const r = 0.75 * t.size + 0.42, dx = p.x - t.x, dz = p.z - t.z, e = Math.hypot(dx, dz); if (e < r) { p.x = t.x + dx / e * r; p.z = t.z + dz / e * r; } }
    const e = pack.update(dt, p, { carrying }); if (e) log.push(e); return e;
  };
  const go = (x, z, { v = 8.8, wise = false, carrying = false, limit = 60, late = 0.55 } = {}) => {
    let side = 0; for (let i = 0; i < limit / dt && Math.hypot(p.x - x, p.z - z) > 1; i++) {
      let gx = x - p.x, gz = z - p.z; const f = wise && pack.all.find((q) => q.state === 'glide' || q.state === 'crouch' && q.t > late);
if (!f) side = 0; else { const nx = f.dir.z, nz = -f.dir.x; side ||= (p.x - f.x) * nx + (p.z - f.z) * nz >= 0 ? 1 : -1; gx = nx * side; gz = nz * side; } // away from the line it looks along
      if (step(gx, gz, v, carrying) === 'driven') return 'driven';
    } return Math.hypot(p.x - x, p.z - z) <= 1.1 ? 'there' : 'late';
  };
  return { pack, p, log, step, go, count: (e) => log.filter((x) => x === e).length };
}
const along = (m, way, more) => { for (const w of way) { const r = m.go(...w, more); if (r !== 'there') return r; } return 'there'; };

test('homes stand clear of path, trees and havens', () => { for (const h of HOMES) { assert.ok(offWay(h.x, h.z) > 8, `${h.x - 462}, ${h.z - 40}`); assert.ok(!safe(h.x, h.z, 4)); assert.ok(share(h.x, h.z) < WALK - 0.1); assert.ok(trunks.every((t) => Math.hypot(t.x - h.x, t.z - h.z) > t.size), `${h.x - 462}, ${h.z - 40}`); } });
test('whoever stands still in the wood is bitten, and after three bites driven back', () => { const m = man(WAY[3]); let e = null, n = 0; while (e !== 'driven' && n++ < 90 / dt) e = m.step(0, 0, 0); assert.equal(e, 'driven'); assert.equal(m.count('bite'), FERRET.bites - 1); });
test('a ferret never takes off against the wind, nor flies more than 15 m', () => {
  const m = man(WAY[3]); let flights = 0; for (let i = 0; i < 80 / dt; i++) { const a = i * dt * 0.5; m.step(Math.cos(a), Math.sin(a), 4.8); for (const f of m.pack.all) if (f.state === 'glide') { if (f.t === 0) flights++; assert.ok(f.dir.x * WIND.x + f.dir.z * WIND.z >= FERRET.cone); assert.ok(f.flown <= FERRET.glide + 0.5); } } assert.ok(flights > 2, `${flights}`);
});
test('against the wind it is less than half as fast', () => { assert.ok(FERRET.against < 0.5); assert.ok(FERRET.pace < 8.8, 'one who runs is faster'); });
test('no ferret enters the ruin or comes to the stone, and there one is not bitten', () => { for (const h of HAVENS) { const m = man([h.x, h.z]); m.pack.all.forEach((f) => { f.x = h.x - 16; f.z = h.z + 5 + f.id; f.state = 'stalk'; }); for (let i = 0; i < 25 / dt; i++) { m.step(0, 0, 0); for (const f of m.pack.all) assert.ok(!safe(f.x, f.z, -0.6)); } assert.equal(m.count('bite'), 0); assert.equal(m.pack.hunting, 0); } });
test('a tree in between keeps it from taking off', () => { const t = trunks.find((q) => share(q.x, q.z) < 0.5); assert.ok(barred(t.x - WIND.x * 6, t.z - WIND.z * 6, t.x + WIND.x * 4, t.z + WIND.z * 4)); });
test('they give up when one is far away', () => { const m = man(WAY[2]); for (let i = 0; i < 4 / dt; i++) m.step(0, 0, 0); assert.ok(m.pack.hunting > 0); Object.assign(m.p, { x: STONES[1].arrive[0], z: STONES[1].arrive[1], vx: 0, vz: 0 }); for (let i = 0; i < 12 / dt; i++) m.step(0, 0, 0); assert.equal(m.pack.hunting, 0); });
test('in and out again: stepping aside in time brings one through; walking on blindly costs bites', () => {
  const report = [], ok = [], back = [...WAY].reverse();
  for (const v of [4.8, 8.8]) {
    const a = man(), wise = along(a, WAY, { v, wise: true }), b = wise === 'there' ? along(a, [...back, STONES[1].arrive], { v, wise: true, carrying: true }) : '-'; const c = man(), blind = along(c, WAY, { v }), d = blind === 'there' ? along(c, [...back, STONES[1].arrive], { v, carrying: true }) : '-';
    report.push(`${v} m/s wise ${wise}/${b}, bites ${a.count('bite')}, misses ${a.count('miss')}; blind ${blind}/${d}, bites ${c.count('bite')}, misses ${c.count('miss')}`); ok.push(wise, b); assert.ok(c.count('bite') > 0, 'walking on blindly must cost something');
  }
  for (const v of [4.8, 8.8]) for (const late of [0.5, 0.7, 0.95]) { const a = man(), r = along(a, WAY, { v, wise: true, late }); report.push(`${v} late ${late}: ${r}, bites ${a.count('bite')} misses ${a.count('miss')}`); }
  assert.deepEqual(ok, ['there', 'there', 'there', 'there'], report.join('\n'));
});
