// 鏡頭和人之間有石頭時挪近（core/clear-view.mjs）
import test from 'node:test';
import assert from 'node:assert/strict';
import { clearOf } from '../core/clear-view.mjs';

const me = { x: 0, y: 1.4, z: 0 },
  eye = { x: 0, y: 3.4, z: 8 };
test('中間沒有石頭：不動', () => {
  assert.equal(clearOf([], me, eye), 1);
  // 在旁邊、在背後、在鏡頭後面
  for (const [x, z] of [
    [6, 4],
    [0, -5],
    [0, 14],
  ])
    assert.equal(clearOf([{ x, y: 2, z, r: 3 }], me, eye), 1, `${x},${z}`);
});
test('中間有石頭：停在石頭前面，擋得越近挪得越近', () => {
  const at = z => clearOf([{ x: 0, y: 2, z, r: 2 }], me, eye);
  assert.ok(at(6) < 1 && at(6) * 8 < 6 - 2 * 0.9, String(at(6)));
  assert.ok(at(5) < at(6));
  // 兩塊取近的
  assert.equal(
    clearOf(
      [
        { x: 0, y: 2, z: 6, r: 2 },
        { x: 0, y: 2, z: 5, r: 2 },
      ],
      me,
      eye,
    ),
    at(5),
  );
});
test('再近也留兩成五的距離；人貼在石頭裡的那一塊不算', () => {
  assert.ok(clearOf([{ x: 0, y: 1.4, z: 2.2, r: 2 }], me, eye) >= 0.25);
  assert.equal(clearOf([{ x: 0, y: 1.4, z: 0.5, r: 2 }], me, eye), 1);
});
