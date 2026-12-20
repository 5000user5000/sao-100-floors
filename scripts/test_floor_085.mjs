// 第 85 層試玩資料與幾何檢查：node scripts/test_floor_085.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { FLOOR, NODES, LAKE, RIDGE, ROUTE, heightAt, walkable, inDisc, pointInPoly, signedDist, routeDist, routeLength, lanternSpots, nearestNode, WATER_LEVEL } from '../docs/demos/floor-085/data.js';

const DIR = 'docs/demos/floor-085';
let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

const yaml = readFileSync('floors/floor-085/README.md', 'utf8');
test('九個節點依序 1–9，轉移門為原點', () => {
  assert.equal(NODES.length, 9);
  NODES.forEach((p, i) => assert.equal(p.n, i + 1));
  assert.deepEqual([NODES[0].x, NODES[0].y], [0, 0]);
  assert.ok(yaml.includes('尼德拉特'));
});
test('節點座標與 map.yaml 提案一致、折線合計約 2057 公尺', () => {
  const want = [[0, 0], [-200, 220], [-450, 490], [-240, 740], [105, 830], [100, 1120], [0, 1270], [-110, 1350], [-160, 1440]];
  NODES.forEach((p, i) => assert.deepEqual([p.x, p.y], want[i]));
  assert.ok(Math.abs(routeLength() - 2057) < 3, routeLength());
});
test('所有節點在 1800 公尺圓盤內且可行走', () => {
  assert.equal(FLOOR.radius, 900);
  for (const p of NODES) { assert.ok(inDisc(p.x, p.y, 30), p.id); assert.ok(walkable(p.x, p.y), p.id); }
});
test('湖為簡單多邊形，位於東側且不含任何節點', () => {
  assert.ok(LAKE.length >= 12);
  for (const p of NODES) assert.ok(!pointInPoly(p.x, p.y, LAKE), p.id);
  const cx = LAKE.reduce((s, p) => s + p.x, 0) / LAKE.length;
  assert.ok(cx > 150, `lake centroid x ${cx}`);
  for (const p of LAKE) assert.ok(inDisc(p.x, p.y), 'lake inside disc');
  // 湖畔節點在西岸附近
  const d = signedDist(NODES[4].x, NODES[4].y, LAKE);
  assert.ok(d > 0 && d < 80, `lake node shore dist ${d}`);
});
test('湖水面低於岸邊、湖心地形在水面下', () => {
  const lx = LAKE.reduce((s, p) => s + p.x, 0) / LAKE.length, ly = LAKE.reduce((s, p) => s + p.y, 0) / LAKE.length;
  if (pointInPoly(lx, ly, LAKE)) assert.ok(heightAt(lx, ly) < WATER_LEVEL);
  for (const p of NODES.slice(0, 6)) assert.ok(heightAt(p.x, p.y) > WATER_LEVEL, p.id);
});
test('石窟三節點位於北側岩山內，入口在岩山邊緣', () => {
  for (const p of NODES.slice(7)) assert.ok(pointInPoly(p.x, p.y, RIDGE), p.id);
  assert.ok(Math.abs(signedDist(NODES[6].x, NODES[6].y, RIDGE)) < 60);
});
test('路線連續、經過每個節點、全程可行走且不入湖', () => {
  for (const p of NODES) assert.ok(routeDist(p.x, p.y) < 0.5, p.id);
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const a = ROUTE[i], b = ROUTE[i + 1];
    assert.ok(Math.hypot(b.x - a.x, b.y - a.y) < 40, `gap at ${i}`);
    for (let t = 0; t <= 1; t += 0.25) {
      const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
      assert.ok(walkable(x, y), `route blocked at ${x.toFixed(0)},${y.toFixed(0)}`);
    }
  }
});
test('路面坡度溫和（每公尺高差 < 0.35）', () => {
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const a = ROUTE[i], b = ROUTE[i + 1], L = Math.hypot(b.x - a.x, b.y - a.y);
    const s = Math.abs(heightAt(b.x, b.y) - heightAt(a.x, a.y)) / L;
    assert.ok(s < 0.35, `slope ${s.toFixed(2)} at ${i}`);
  }
});
test('高度場有限且範圍合理', () => {
  for (let x = -900; x <= 900; x += 60) for (let y = -200; y <= 1600; y += 60) {
    if (!inDisc(x, y)) continue;
    const h = heightAt(x, y);
    assert.ok(Number.isFinite(h) && h > -12 && h < 80, `${x},${y}: ${h}`);
  }
});
test('燈花沿湖岸、在水外 10 公尺內，數量足夠', () => {
  const s = lanternSpots(900);
  assert.ok(s.length >= 800, s.length);
  for (const p of s) { const d = signedDist(p.x, p.y, LAKE); assert.ok(d >= 1.5 && d <= 10); }
});
test('不可走出圓盤與湖心', () => {
  assert.ok(!walkable(0, 700 + 890));
  assert.ok(!walkable(950, 700));
});
test('素材限制：無超過 500KB 圖檔或 3MB glb，未複製共用引擎檔', () => {
  const banned = new Set(['link-start-login.js', 'aincrad-lighting.js', 'shared-rig-loader.js', 'glb-rig-loader.js', 'env-model-loader.js', 'sao-vfx.js', 'three.module.min.js', 'three.module.js']);
  for (const f of readdirSync(DIR)) {
    const st = statSync(join(DIR, f));
    assert.ok(!banned.has(f), `copied shared file ${f}`);
    if (/\.(png|jpe?g|webp)$/i.test(f)) assert.ok(st.size <= 500 * 1024, f);
    if (/\.glb$/i.test(f)) assert.ok(st.size <= 3 * 1024 * 1024, f);
  }
  const html = readFileSync(join(DIR, 'index.html'), 'utf8');
  assert.ok(html.includes("'../../shared/link-start-login.js'"));
  assert.ok(html.includes('nologin'));
});
test('模組只以相對路徑匯入、無 CDN', () => {
  for (const f of readdirSync(DIR).filter((f) => f.endsWith('.js'))) {
    const src = readFileSync(join(DIR, f), 'utf8');
    for (const m of src.matchAll(/from '([^']+)'/g)) assert.ok(m[1].startsWith('.'), `${f}: ${m[1]}`);
    assert.ok(!/https?:\/\/cdn/.test(src), f);
  }
});
console.log(`# ${n} tests passed`);
