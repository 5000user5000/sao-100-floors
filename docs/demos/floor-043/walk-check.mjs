// 步行規則的檢查。無需瀏覽器，地形用 relief.js 的高度。山地的樹木岩塊要等場景搭好，這裡只測城內。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gate, half, step, span, tower, R, point } from './layout.js';
import { height } from './relief.js';
import { fields, locate } from './field-plan.js';
import { worlds, local } from './realm-plan.js';
import { BODY, PACE, STEEP, createGround, gaitOf, heading, pavementAt, setOut, townSolids, zoneOf } from './walk.js';
import { lastWalk, recordWalk, record } from './passage.js';
import { openSave, memoryAdapter } from '../../shared/aincrad-save/save.js';

const { sin, cos, hypot, PI } = Math;
const footing = (zone, p) => {
  const f = fields.indexOf(zone),
    i = worlds.indexOf(zone),
    [x, r] = f < 0 ? local(i, p) : locate(f, p);
  return height(f < 0 ? i : f, f >= 0, x, r);
};
const at = (i, r, x = 0) => {
  const [e, , s] = point(i * step, r, x, 0);
  return { x: e, y: 0, z: s };
};
const out = (p, i) => p.x * sin(i * step) - p.z * cos(i * step);
const solids = townSolids(),
  ground = createGround({ footing, solids });

// 分區：城內、四境、五片花海走得進去，海面和層緣外不行。
for (let i = 0; i < 5; i++) {
  assert.equal(zoneOf(at(i, gate - 5)), 'city');
  assert.equal(zoneOf(at(i, gate + 60)), i === 1 ? null : worlds[i]);
  assert.equal(zoneOf(at(i + 0.5, gate / cos(half) + 200)), fields[i]);
  assert.equal(zoneOf(at(i, R + 10)), null);
}
// 五條大街從街口跑得到城門。水街停在岸邊，其餘走得出去。
for (let i = 0; i < 5; i++) {
  let p = ground.settle(at(i, 135, 6));
  const d = at(i, 1);
  for (let n = 0; n < 9000 && out(p, i) < gate + 60; n++) {
    const q = ground.move(p, d.x * 0.15, d.z * 0.15);
    if (hypot(q.x - p.x, q.z - p.z) < 0.01) break;
    p = q;
  }
  if (i === 1) assert(out(p, 1) <= gate && out(p, 1) > gate - 3, '水街應停在岸邊');
  else assert(out(p, i) >= gate + 59, `第 ${i + 1} 條街走不出城門，停在 ${out(p, i).toFixed(0)}`);
}
// 四境從城門走得到主景。土境的階地直走會遇到崖壁，要繞路，所以查整片連通，不查直線。
for (const i of [0, 2, 3, 4]) {
  const cell = 1,
    wide = Math.ceil(span / cell),
    across = 2 * wide + 1,
    deep = Math.floor((R - 20 - gate) / cell),
    level = new Float32Array(across * deep).fill(NaN);
  let total = 0;
  for (let m = 0; m < deep; m++)
    for (let n = 0; n < across; n++) {
      const x = (n - wide) * cell,
        r = gate + m * cell;
      if (Math.abs(x) >= (span * (R - r)) / (R - gate) - 2) continue;
      level[m * across + n] = height(i, false, x, r);
      total++;
    }
  const seen = new Uint8Array(level.length),
    queue = [wide];
  seen[wide] = 1;
  for (let k = 0; k < queue.length; k++) {
    const c = queue[k],
      n = c % across,
      m = (c - n) / across;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      if (n + a < 0 || n + a >= across || m + b < 0 || m + b >= deep) continue;
      const t = c + a + b * across;
      if (seen[t] || !(level[t] - level[c] <= STEEP * cell * hypot(a, b))) continue;
      seen[t] = 1;
      queue.push(t);
    }
  }
  assert(seen[Math.round((tower - 15 - gate) / cell) * across + wide], worlds[i] + ' 走不到主景');
  assert(queue.length > total * 0.85, `${worlds[i]} 只走得到 ${((queue.length / total) * 100).toFixed(0)}%`);
}
// 傳送門的台階走得上去。
{
  let p = { x: 0, y: pavementAt(0, 11.5), z: 11.5 };
  for (let n = 0; n < 90; n++) p = ground.move(p, 0, -0.15);
  assert(Math.abs(p.z + 2) < 0.01 && p.y > 0.6, '走不上傳送門');
}
// 城牆擋得住，貼牆斜走會滑開。
for (const i of [0, 3]) {
  let p = { ...at(i, gate - 20, 200), y: 0.05 };
  assert(ground.free(p.x, p.z));
  const d = at(i, 1, 0.6),
    from = p;
  for (let n = 0; n < 400; n++) p = ground.move(p, d.x * 0.15, d.z * 0.15);
  assert(out(p, i) < gate - 5, '穿過了城牆');
  assert(hypot(p.x - from.x, p.z - from.z) > 25, '貼著牆走不動');
}
// 亂走：不會進到牆裡，不會站在沒有地面的地方，也不會被卡死。固定種子，每次結果相同。
let seed = 43;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
let steps = 0;
for (let k = 0; k < 160; k++) {
  const a = rand() * 2 * PI,
    r = Math.sqrt(rand()) * (k % 4 ? 850 : 2600);
  let p = ground.settle({ x: r * sin(a), z: -r * cos(a) }, 700);
  assert(p, '附近找不到落腳處');
  const from = p;
  let far = 0,
    dir = rand() * 2 * PI;
  for (let n = 0; n < 420; n++) {
    if (n % 60 === 0) dir = rand() * 2 * PI;
    const stride = (PACE.sprint * (0.3 + rand())) / 30,
      q = ground.move(p, sin(dir) * stride, cos(dir) * stride);
    steps++;
    assert(zoneOf(q) && Number.isFinite(q.y), '走到沒有地面的地方');
    assert(ground.free(q.x, q.z, BODY - 0.02), `卡進障礙 ${q.x.toFixed(1)}, ${q.z.toFixed(1)}`);
    assert(hypot(q.x - p.x, q.z - p.z) < stride + 0.9, '一步跳得太遠');
    p = q;
    far = Math.max(far, hypot(p.x - from.x, p.z - from.z));
  }
  assert(far > 2, `在 ${from.x.toFixed(1)}, ${from.z.toFixed(1)} 走不出去`);
}
// 改從別處出發的機位都有地方站。views.js 需要畫面，這裡只讀代號。
const ids = [...new Set(readFileSync(new URL('./views.js', import.meta.url), 'utf8').match(/\b[A-Z]0\d\b/g))];
// 五條大街和五境的代號由迴圈產生。
for (let i = 1; i <= 5; i++) ids.push('A0' + i, 'W0' + i);
assert.equal(ids.length, 34);
for (const id of ids) {
  const { id: other, spot } = setOut(id);
  assert(ids.includes(other), id);
  if (!spot) continue;
  const p = ground.settle(spot);
  assert(p && hypot(p.x - spot.x, p.z - spot.z) < 3, id + ' 沒有落腳處');
}
assert.equal(setOut('S01', { x: 0, y: 2, z: -500 }).id, 'A01');
assert.equal(setOut('S01', { x: 5, y: 2, z: 20 }).id, 'C01');
assert(setOut('S03', at(1, tower)).afar);
// 鏡頭會被樓房和地面擋住，空地不擋。
const house = solids.find((o) => o.hw > 6 && o.top > 8 && o.base === 0),
  aside = { x: house.x + (house.hw + 3) * house.c, y: 1.6, z: house.z - (house.hw + 3) * house.s };
assert(ground.cast(aside, { x: -house.c, y: 0, z: house.s }, 6) < 3.2);
assert(ground.cast({ x: 0, y: 1.6, z: 11.5 }, { x: 0, y: -0.6, z: 0.8 }, 6) < 3);
assert.equal(ground.cast({ x: 0, y: 1.6, z: 11.5 }, { x: 0, y: 0.1, z: 0.99 }, 4.4), Infinity);
// 方向與速度。
const held = (...k) => new Set(k);
assert.equal(heading(held(), 0), null);
assert.equal(heading(held('w', 's'), 0), null);
assert.deepEqual([heading(held('w'), 0).x, heading(held('w'), 0).z], [0, -1]);
assert(Math.abs(hypot(heading(held('w', 'd'), 1).x, heading(held('w', 'd'), 1).z) - 1) < 1e-9);
assert(gaitOf(0) < 0.06 && gaitOf(PACE.walk) < 0.48 && gaitOf(PACE.run) >= 0.48 && gaitOf(PACE.run) < 0.96 && gaitOf(PACE.sprint) >= 0.96);
// 位置存檔：壞資料不採用，去過的機位和續玩位置不變。
const save = openSave({ floor: 43, adapter: memoryAdapter(), legacy: null });
await save.patch((w) => record(w, 'C01'));
const before = (await save.load()).doc;
assert.equal(lastWalk(before), null);
await save.patch((w) => recordWalk(w, { x: 1.234, z: -5.678, yaw: 0.5 }));
const { doc } = await save.load();
assert.deepEqual(lastWalk(doc), { x: 1.23, y: 0, z: -5.68, yaw: 0.5 });
assert.deepEqual({ ...doc.floor043_world.viewer, walk: null }, { ...before.floor043_world.viewer, walk: null });
for (const k of ['player', 'progression', 'inventory', 'world_flags']) assert.deepEqual(doc[k], before[k], k + ' 被改動');
for (const walk of [null, {}, { x: 'a', z: 1, yaw: 0 }, { x: 9e9, z: 0, yaw: 0 }]) assert.equal(lastWalk({ floor043_world: { viewer: { walk } } }), null);

save.close();

console.log(`PASS 5 avenues, city walls, ${ids.length} views, ${steps} random steps, camera, saved position`);
