// ai_assisted: true · human_reviewed: false
// 巡檢後補的碰撞：鹽場石堤、核心區地標。執行：node --test docs/demos/floor-015/qa-solids.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CORE_SOLIDS } from './core-solids.js';
import { LANDMARKS } from './world-data.js';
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
