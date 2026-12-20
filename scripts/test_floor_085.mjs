// 第 85 層試玩資料與幾何檢查：node scripts/test_floor_085.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Collider } from '../docs/demos/floor-085/collide.js';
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
const glbJson = (f) => { const b = readFileSync(f); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); };
const tris = (j) => j.meshes.reduce((s, m) => s + m.primitives.reduce((a, p) => a + (p.indices != null ? j.accessors[p.indices].count / 3 : 0), 0), 0);
test('第二階段模型齊全：建築 8 種、魔物 3 種、Boss，各有 _low，低模三角數較少', () => {
  const need = ['gate', 'stele', 'shop', 'inn', 'house-a', 'house-b', 'grotto', 'bridge'].map((b) => `bld_${b}`).concat(['foe_treefolk', 'foe_mushroom', 'foe_crab', 'boss_trihead']);
  for (const f of need) {
    const hi = glbJson(join(DIR, 'models', `${f}.glb`)), lo = glbJson(join(DIR, 'models', `${f}_low.glb`));
    assert.ok(tris(lo) <= tris(hi), f);
    assert.ok(tris(hi) < 16000, `${f} ${tris(hi)}`);
    assert.ok(!(hi.extensionsUsed || []).some((e) => /draco|meshopt|basisu/i.test(e)), `${f} needs a decoder`);
  }
});
test('模型大小：每個 glb ≤ 3MB、內嵌貼圖 ≤ 500KB', () => {
  for (const f of readdirSync(join(DIR, 'models'))) {
    const p = join(DIR, 'models', f);
    assert.ok(statSync(p).size <= 3 * 1024 * 1024, f);
    const j = glbJson(p);
    for (const im of j.images || []) assert.ok(j.bufferViews[im.bufferView].byteLength <= 500 * 1024, `${f} texture`);
  }
});
test('建築有 COL_* 碰撞盒與 P_* 互動點；魔物與 Boss 動作齊全', () => {
  for (const b of ['gate', 'shop', 'inn', 'house-a', 'house-b', 'grotto', 'bridge', 'stele']) {
    const names = glbJson(join(DIR, 'models', `bld_${b}.glb`)).nodes.map((n) => n.name);
    assert.ok(names.some((n) => n.startsWith('COL_')), b);
    assert.ok(names.some((n) => n.startsWith('P_')), b);
  }
  assert.ok(glbJson(join(DIR, 'models', 'bld_house-a.glb')).nodes.some((n) => n.name === 'HouseA_SideR'));
  for (const f of ['treefolk', 'mushroom', 'crab']) {
    const clips = glbJson(join(DIR, 'models', `foe_${f}.glb`)).animations.map((a) => a.name);
    for (const c of ['Idle', 'Walk', 'Attack', 'Hit', 'Death']) assert.ok(clips.includes(c), `${f} ${c}`);
  }
  const boss = glbJson(join(DIR, 'models', 'boss_trihead.glb'));
  for (const c of ['Idle', 'Roar', 'RegrowRight']) assert.ok(boss.animations.some((a) => a.name === c), c);
  assert.ok(boss.nodes.some((n) => n.name === 'HeadRight'));
});
test('碰撞：旋轉矩形與圓擋住玩家，旁邊可通過', () => {
  const c = new Collider();
  c.addBox(10, 10, 4, 1, Math.PI / 4, 'wall');
  c.addCircle(-5, 3, 0.5, 'tree');
  assert.ok(c.blocked(10, 10));
  assert.ok(c.blocked(10 + 3 * Math.SQRT1_2, 10 + 3 * Math.SQRT1_2));
  assert.ok(!c.blocked(10 + 3, 10 - 3));
  assert.ok(c.blocked(-5.6, 3, 0.4) && !c.blocked(-6.2, 3, 0.4));
  assert.ok(!c.blocked(100, 100));
  // 跨格的物件在各格都查得到
  c.addBox(16, 0, 3, 3, 0);
  assert.ok(c.blocked(14.5, 0) && c.blocked(17.5, 0));
});
console.log(`# ${n} tests passed`);
