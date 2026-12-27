// ai_assisted: true · human_reviewed: false
// 巡檢後補的碰撞：鹽場石堤、核心區地標。執行：node --test docs/demos/floor-015/qa-solids.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { field, addWalkTriangle, blocked } from './disc/field.js';
import { CORE_SOLIDS } from './core-solids.js';
import { LANDMARKS } from './world-data.js';
import { CLIFF_STAIRS, stairY, cliffStairHeight, setDrawnGround, drawnGroundHeight, onDrawnGround } from './world-gorge.js';
const json = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const CX = -355, CZ = -1400, BODY = 0.35, scene = json('./disc/data/scene_saltworks.json');
const walls = json('./disc/data/solid.json').at.filter((e) => e.length === 7 && Math.abs(e[0] - CX) < 70 && Math.abs(e[1] - CZ) < 50);
/** 站在 (x, z)、腳底高度 y 的人會不會碰到牆；規則同 disc/field.js 的 pushOut */
const hit = (x, z, y) => walls.some(([ax, az, bx, bz, r, y0, y1]) => {
  if (y + 1.6 < y0 || y + 0.45 > y1) return false; const ux = bx - ax, uz = bz - az, L = ux * ux + uz * uz, t = L ? Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / L)) : 0;
  return Math.hypot(x - ax - ux * t, z - az - uz * t) < r + BODY;
});
// 平的可走面兩兩一組就是一格鹽池
const pans = new Map(); for (const t of scene.w) {
  const xs = t.map((p) => p[0]), ys = t.map((p) => p[1]), zs = t.map((p) => p[2]), b = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  if (new Set(ys).size === 1 && b[1] - b[0] >= 13.9 && b[1] <= 43 && b[3] - b[2] >= 11.9 && b[3] <= 25) pans.set(b.join(), { b, y: ys[0] });
}

test('salt pans: the middle of each pan stays walkable, apart from the props standing in it', () => {
  assert.ok(pans.size >= 30); for (const { b, y } of pans.values()) {
    let n = 0, shut = 0; for (let x = b[0] + 3; x <= b[1] - 3; x += 1) for (let z = b[2] + 3; z <= b[3] - 3; z += 1) { n++; if (hit(CX + x, CZ + z, y)) shut++; }
    assert.ok(shut / n < 0.25, `${Math.round((shut / n) * 100)}% of the pan at ${b} is walled off`);
  }
});

test('salt pans: a high bank stops anyone walking under the pan above it', () => {
  const P = [...pans.values()]; let edges = 0; for (const a of P) for (const c of P) {
    if (a.b[1] !== c.b[0] || a.b[2] !== c.b[2] || Math.abs(a.y - c.y) < 2) continue; // 東西相鄰、落差超過兩公尺
    edges++; const low = Math.min(a.y, c.y), x = CX + a.b[1]; let open = 0; for (let z = a.b[2] + 0.5; z < a.b[3]; z += 0.5) if (!hit(x, CZ + z, low)) open += 0.5;
    assert.ok(open <= 4, `gap of ${open} m between ${a.b} and ${c.b}`); // 只容許階梯口
  }
  assert.ok(edges >= 12);
});

test('core landmark solids keep every arrival point clear', () => {
  for (const s of CORE_SOLIDS) {
    assert.ok(s.maxY > s.minY && Number.isFinite(s.x + s.z)); for (const [id, l] of Object.entries(LANDMARKS)) {
      if (l.y + 1.8 < s.minY || l.y > s.maxY) continue; const dx = l.x - s.x, dz = l.z - s.z, a = s.ry || 0, lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a);
      const d = s.type === 'circle' ? Math.hypot(dx, dz) - s.r : Math.hypot(Math.max(0, Math.abs(lx) - s.hx), Math.max(0, Math.abs(lz) - s.hz)); assert.ok(d > 0.5, `${id} is ${d.toFixed(2)} m from a solid`);
    }
  }
});

test('崖壁石階的可走高度貼著台階，兩端與中間平台沒有落差', () => {
  for (const r of CLIFF_STAIRS) {
    const at = (t) => cliffStairHeight(r.ax + (r.bx - r.ax) * t, r.az + (r.bz - r.az) * t), lift = (t) => at(t) - stairY(r, t);
    for (const t of [r.t0 / 2, (1 + r.t1) / 2]) assert.ok(Math.abs(lift(t) - 0.25) < 1e-6, `${r.id} 台階處應抬高 0.25 公尺`);
    for (const t of [0, r.t0, (r.t0 + r.t1) / 2, r.t1]) assert.ok(Math.abs(lift(t)) < 1e-6, `${r.id} 平台與端點要齊平`);
    const n = Math.ceil(r.run / 0.1); // 每 10 公分的高低差都在一步之內
    for (let i = 1; i <= n; i++) assert.ok(Math.abs(at(i / n) - at((i - 1) / n)) < 0.2, `${r.id} 第 ${i} 段落差過大`);
  }
});

test('外圈高平台不能跳出邊緣，矮平台可以跳下，小缺口可以跳過', () => {
  const N = 2048, keep = field.H; field.H = new Float32Array(N * N); // 平地 0 公尺
  const deck = (x0, x1, z0, z1, y) => { addWalkTriangle([x0, y, z0], [x1, y, z0], [x1, y, z1]); addWalkTriangle([x0, y, z0], [x1, y, z1], [x0, y, z1]); };
  try {
    deck(1000, 1010, 1000, 1010, 10); deck(1012, 1020, 1000, 1010, 10); deck(1100, 1110, 1000, 1010, 1.8);
    assert.equal(blocked(1000.05, 1005, 999.95, 1005, 11.2, true), true); // 四周 10 公尺深，跳不出去
    assert.equal(blocked(1000.05, 1005, 999.95, 1005, 10, false), true);
    assert.equal(blocked(1009.95, 1005, 1010.05, 1005, 11.2, true), false); // 對面 2 公尺還有平台
    assert.equal(blocked(1005, 1005, 1005.1, 1005, 11.2, true), false); // 平台中央照常跳
    deck(1200, 1210, 1000, 1010, 10); deck(1190, 1200, 1000, 1010, 7);
    assert.equal(blocked(1200.05, 1005, 1199.95, 1005, 11.2, true), false); // 下一層平台低 3 公尺，可以跳下去
    assert.equal(blocked(1100.05, 1005, 1099.95, 1005, 3, true), false); // 1.8 公尺的矮平台跳得下去
  } finally { field.H = keep; field.tris.clear(); }
});

test('核心區踩的高度貼著畫出來的地面網格，網格較低或在圓盤外時用公式', () => {
  const n = 177, a = new Float32Array(n * n * 3), at = (i) => (i / (n - 1)) * 2 - 1; // 與 buildFloor15Terrain 相同的橢圓網格
  const fill = (h) => { for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3) { const u = at(i), v = at(j), x = u * Math.sqrt(1 - v * v / 2) * 340, z = v * Math.sqrt(1 - u * u / 2) * 340; a[k] = x; a[k + 1] = h(x, z); a[k + 2] = z; } };
  try {
    fill((x, z) => x * 0.1 - z * 0.05); setDrawnGround(a);
    for (const [x, z] of [[0, 0], [100, -50], [-200, 120], [10, 300], [-230, -230]]) assert.ok(Math.abs(drawnGroundHeight(x, z) - (x * 0.1 - z * 0.05)) < 0.02, `${x},${z}`);
    assert.ok(Number.isNaN(drawnGroundHeight(345, 0)));
    const x = 200, z = 180, f = 12;
    for (const [d, want] of [[0.5, 0.5], [-0.5, 0], [5, 0.9]]) { fill(() => f + d); assert.ok(Math.abs(onDrawnGround(f, x, z) - f - want) < 1e-3, `差 ${d}`); }
  } finally { setDrawnGround(null); }
});
