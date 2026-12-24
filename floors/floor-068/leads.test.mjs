// Floor 068 · MIT · AI-assisted · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { city } from '../../docs/demos/floor-068/level/index.js';
import { crowd } from '../../docs/demos/floor-068/level/south.js';
import { createWalk } from '../../docs/demos/floor-068/walk.js';

const walk = createWalk(city);
const walker = (x, z) => ({ pos: { x, y: 19.7, z }, radius: .32, tall: 1.72, air: false, vy: 0 });

test('the north edge catches a rider knocked back at the pier ladder exit', () => {
  const body = walker(22.19, -163);
  walk.slide(body, .2, -1);
  assert.ok(!body.air && body.pos.z > -163.6);
});

for (const speed of [3.7, 5.9]) for (const fps of [20, 60]) {
  test(`pier to clerestory and back at ${speed} m/s and ${fps} Hz`, () => {
    // plan.ramp extends the walking surface 2 cm at both ends, so check the flat
    // landing beyond the slope, not the overlapping point at x=22.2.
    const body = walker(22.4, -162);
    for (const end of [15, 22.4]) {
      for (let i = 0; i < 4 * fps; i++) {
        const dx = end - body.pos.x;
        if (Math.abs(dx) < .01) break;
        walk.slide(body, Math.sign(dx) * Math.min(Math.abs(dx), speed / fps), 0);
        assert.ok(!body.air);
      }
      assert.ok(Math.abs(body.pos.x - end) < .01, 'stopped at x=' + body.pos.x);
      assert.ok(Math.abs(body.pos.y - (end === 15 ? 27.2 : 19.7)) < .01);
    }
  });
}

test('whoever is on the slates can step back onto the leads anywhere along them', () => {
  // An unseen wall at x=18.6 once stopped them at x=18.08, and the only way round was the far north end.
  for (let z = -171; z <= -120; z += 1) for (const x of [15, 17.5]) {
    const y = walk.floorAt(x, z, 18.6).y, body = { ...walker(x, z), pos: { x, y, z } };
    for (let i = 0; i < 200 && body.pos.x < 20.3; i++) { walk.slide(body, .06, 0, 2.2); walk.settle(body, 1 / 60); }
    assert.ok(body.pos.x >= 20.3 && Math.abs(body.pos.y - 15.2) < .05, 'stopped at ' + Object.values(body.pos));
  }
});

test('the stair in the wardens\u2019 hall is stone all the way through', () => {
  // Only the top half metre once stopped a body, so from 2.3 m up one could walk into the masonry from the side.
  for (let z = -123; z >= -130.8; z -= .3) {
    const body = { ...walker(42.6, z), pos: { x: 42.6, y: 0, z } };
    for (let i = 0; i < 60; i++) { walk.slide(body, .06, 0, 2.2); walk.settle(body, 1 / 60); }
    assert.ok(body.pos.x < 43.2, 'inside the stair at ' + Object.values(body.pos));
  }
  for (const x of [43.9, 45, 46.2]) { // And it can still be climbed and come down again.
    const body = { ...walker(x, -121.6), pos: { x, y: 0, z: -121.6 } };
    for (const [way, y] of [[-1, 6.6], [1, 0]]) {
      for (let i = 0; i < 170; i++) { walk.slide(body, 0, way * .06, 2.2); walk.settle(body, 1 / 60); }
      assert.ok(Math.abs(body.pos.y - y) < .05, 'stopped at ' + Object.values(body.pos));
    }
  }
});

test('the gallery over the dining hall is open to the landing, and the door below it is still a door', () => {
  const go = (x, y, z, dx) => { const body = { ...walker(x, z), pos: { x, y, z } }; for (let i = 0; i < 80; i++) { walk.slide(body, dx, 0, 2.2); walk.settle(body, 1 / 60); } return body.pos; };
  for (const z of [-101, -107.6, -114]) {
    const out = go(39.5, 6.6, z, .06); assert.ok(out.x > 43 && Math.abs(out.y - 6.6) < .05, 'held at ' + Object.values(out));
    assert.ok(out.x < 44.3, 'over the rail at ' + Object.values(out));
    assert.ok(go(43, 6.6, z, -.06).x < 40);
  }
  assert.ok(go(39.5, 0, -101.4, .06).x > 42.5, 'the door below is shut');
  assert.ok(go(39.5, 0, -110, .06).x < 40.8, 'the wall below is open');
});

test('nothing is drawn standing on the landing between the pier rungs and the arch', () => {
  // The pier and its pinnacle once rose through the middle of it, with nothing to stop a body walking through them.
  const inside = city.parts.filter(p => (p.k === 'box' || p.k === 'turn') && p.at[0] > 21.4 && p.at[0] < 23.4 && p.at[2] > -163.4 && p.at[2] < -161.4).filter(p => {
    const top = p.at[1] + (p.k === 'box' ? p.size[1] : Math.max(...p.form.map(f => f[1]))); return top > 19.75 && p.at[1] < 21.5;
  });
  assert.deepEqual(inside.map(p => p.at), []);
  const body = walker(22.19, -163); // Where the rungs let you go.
  for (const [x, z] of [[22.3, -162], [15, -162]]) for (let i = 0; i < 200; i++) { const dx = x - body.pos.x, dz = z - body.pos.z, d = Math.hypot(dx, dz); if (d < .1) break; walk.slide(body, dx / d * .06, dz / d * .06, 2.2); walk.settle(body, 1 / 60); }
  assert.ok(body.pos.x < 15.2 && Math.abs(body.pos.y - 27.2) < .01, 'stopped at ' + Object.values(body.pos));
});

test('the watch on the leads keeps to the boards, though the traveller need not', () => {
  const cross = foe => { const body = { ...walker(20.4, -140), pos: { x: 20.4, y: 15.2, z: -140 }, foe }; for (let i = 0; i < 100; i++) { walk.slide(body, -.06, 0, 1); walk.settle(body, 1 / 60); } return body.pos.x; };
  assert.ok(cross(true) > 18.8); assert.ok(cross(false) < 15);
  assert.equal(walk.ray(20.4, 16.4, -140, 16, 18.4, -140), 1, 'sight and arrows pass');
});

test('what looks like stone or timber is, at the granary bins, the foot of the White Tower and the end of the leads', () => {
  for (const [name, from, to] of [['west bin', [-59.6, -8, 48.4], [-60.8, 50.4]], ['east bin', [-49.8, -8, 49.4], [-51, 51.4]], ['tower', [46, 0.54, -23.6], [45.97, -26.3]], ['last pier', [22.2, 13.5, -176], [22.9, -178]], ['gap by the footbridge', [20.4, 15.2, -122], [22.9, -122]]]) {
    const [x, y, z] = from, body = { ...walker(x, z), pos: { x, y: walk.floorAt(x, z, y + 1).y, z } }, far = Math.hypot(to[0] - x, to[1] - z);
    for (let i = 0; i < 120; i++) { walk.slide(body, (to[0] - x) / far * .03, (to[1] - z) / far * .03, 2.2); walk.settle(body, 1 / 60); }
    assert.ok(Math.hypot(body.pos.x - to[0], body.pos.z - to[1]) > .45, name + ' let a body in to ' + Object.values(body.pos));
  }
});

test('from the terrace one really can see the kneeling in the plaza', () => {
  const [x, y, z] = city.sites.terrace, seen = p => walk.ray(x, y + 1.6, z, p.x, .8, p.z) >= 1;
  assert.ok(crowd.filter(seen).length > crowd.length / 2);
});

test('there is stone under every step through the front door of the cathedral', () => {
  for (let z = -107; z > -111; z -= .05) for (const x of [-2.6, 0, 2.6]) {
    const y = walk.floorAt(x, z, .3).y, top = Math.max(...city.parts.map(p => p.k === 'slab' && x >= p.r[0] && x <= p.r[2] && z >= p.r[1] - .001 && z <= p.r[3] + .001 && p.y < 1 && p.y > -1 ? p.y
      : p.k === 'box' && !p.yaw && p.tag === 'north' && Math.abs(x - p.at[0]) <= p.size[0] / 2 && Math.abs(z - p.at[2]) <= p.size[2] / 2 + .001 && p.at[1] < .1 && p.size[1] < 1 ? p.at[1] + p.size[1] : -Infinity));
    assert.ok(Math.abs(top - y) < .2, `at ${[x, z]} one walks at ${y} and the stone is at ${top}`);
  }
  for (const [from, way] of [[-112, 1], [-105, -1]]) { const body = { ...walker(0, from), pos: { x: 0, y: walk.floorAt(0, from, .4).y, z: from } }; walk.gate('front', true); for (let i = 0; i < 130; i++) { walk.slide(body, 0, way * .06, 2.2); walk.settle(body, 1 / 60); } assert.ok(Math.abs(body.pos.z - from) > 6, 'stopped at ' + Object.values(body.pos)); }
});
