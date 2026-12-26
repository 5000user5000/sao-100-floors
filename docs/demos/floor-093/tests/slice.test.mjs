// 大網格只畫看得到的那幾段（core/slice.mjs）、遠看換簡化的形狀（core/coarse.mjs）。真的畫出來有沒有少東西，由瀏覽器檢查 slices 逐像素比
import test from 'node:test';
import assert from 'node:assert/strict';
import './three-stub.mjs';
const { hilbert, sortFaces, join } = await import('../core/slice.mjs'),
  { fewer } = await import('../core/coarse.mjs');
const { abs, floor, hypot, sin } = Math;

// 一片起伏的地面，seg × seg 格
const land = (w, h, seg) => {
  const P = [],
    I = [];
  for (let i = 0; i <= seg; i++)
    for (let j = 0; j <= seg; j++) P.push((j / seg - 0.5) * w, sin(i * 0.7) * 2 + sin(j) * 1.5, (i / seg - 0.5) * h);
  for (let i = 0; i < seg; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j;
      I.push(a, a + 1, a + seg + 1, a + 1, a + seg + 2, a + seg + 1);
    }
  return [new Float32Array(P), new Uint32Array(I)];
};
const faces = I => Array.from({ length: I.length / 3 }, (_, f) => [I[f * 3], I[f * 3 + 1], I[f * 3 + 2]].join());

test('希爾伯特曲線：每一格剛好一個編號，相鄰的編號就是相鄰的格子', () => {
  const n = 16,
    at = [];
  for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) at[hilbert(n, x, y)] = [x, y];
  assert.equal(at.filter(Boolean).length, n * n);
  for (let i = 1; i < at.length; i++) assert.equal(abs(at[i][0] - at[i - 1][0]) + abs(at[i][1] - at[i - 1][1]), 1, i);
});
test('重排之後一個面都沒有少，頂點的先後（朝向）也沒有變', () => {
  for (const [w, h] of [
    [500, 500],
    [20, 560],
  ]) {
    const [P, I] = land(w, h, 60),
      { sorted, cells } = sortFaces(P, I);
    assert.deepEqual(faces(sorted).sort(), faces(I).sort());
    assert.equal(
      cells.reduce((t, c) => t + c.count, 0),
      I.length,
    );
    cells.forEach((c, i) => assert.equal(c.start, i ? cells[i - 1].start + cells[i - 1].count : 0));
    assert.ok(cells.length > 8 && cells.length < 260, w + '×' + h + ' 切成 ' + cells.length);
  }
});
test('每一格的球包得住那一格的每一個頂點：球在畫面外，那一格就真的看不到', () => {
  const [P, I] = land(420, 300, 50),
    { sorted, cells } = sortFaces(P, I);
  for (const c of cells)
    for (let k = c.start; k < c.start + c.count; k++) {
      const v = sorted[k] * 3;
      assert.ok(hypot(P[v] - c.x, P[v + 1] - c.y, P[v + 2] - c.z) <= c.r);
    }
});
test('連成幾段：看得到的一定在裡面，隔得近的併成一段，不配置新的物件', () => {
  const cells = Array.from({ length: 40 }, (_, i) => ({ start: i * 300, count: 300 })),
    seen = new Uint8Array(40),
    runs = [];
  for (const i of [3, 4, 5, 9, 30]) seen[i] = 1;
  const n = join(cells, seen, runs, 900);
  assert.deepEqual(
    runs.slice(0, n).map(r => [r.start, r.count]),
    [
      [900, 2100],
      [9000, 300],
    ],
  );
  for (const i of [3, 4, 5, 9, 30])
    assert.ok(runs.slice(0, n).some(r => cells[i].start >= r.start && cells[i].start + 300 <= r.start + r.count));
  const same = runs[0];
  seen.fill(0);
  seen[20] = 1;
  assert.equal(join(cells, seen, runs, 900), 1);
  assert.equal(runs[0], same);
  seen.fill(0);
  assert.equal(join(cells, seen, runs, 900), 0);
});
test('簡化的形狀：面少很多，留下來的頂點離原本不到一格；跟著不同骨頭的不會黏在一起', () => {
  const [P, I] = land(4, 4, 80),
    at = i => [P[i * 3], P[i * 3 + 1] * 0.02 + 0.1, P[i * 3 + 2]], // 起伏留在同一層格子裡，才好算應該剩多少
    bone = i => (P[i * 3] < 0 ? 0 : 1),
    n = P.length / 3,
    list = fewer(n, at, bone, I.length, i => I[i], 0.2);
  assert.ok(list.length < I.length / 8 && list.length > 300, `${I.length / 3} → ${list.length / 3}`);
  assert.equal(list.length % 3, 0);
  // 每個原本的頂點附近都還有留下來的
  const kept = [...new Set(list)].map(i => [at(i), bone(i)]);
  for (let i = 0; i < n; i += 7) {
    const [x, , z] = at(i),
      b = bone(i);
    assert.ok(
      kept.some(([q, k]) => k === b && floor(q[0] / 0.2) === floor(x / 0.2) && floor(q[2] / 0.2) === floor(z / 0.2)) ||
        kept.some(([q]) => hypot(q[0] - x, q[2] - z) < 0.45),
      `${x} ${z}`,
    );
  }
});
