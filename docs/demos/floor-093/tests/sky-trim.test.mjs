// 天空只算地平線以上（core/sky-trim.mjs）：算出來的高度對不對、上游少了東西時會不會壞。
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSkyTrim } from '../core/sky-trim.mjs';

const RAD = Math.PI / 180,
  camera = (fov = 66, look = 0) => ({ fov, matrixWorld: { elements: { 9: -look } } }),
  sky = (height = 800) => {
    const box = [];
    return {
      skyMesh: { renderOrder: -100 }, skyProjMesh: { renderOrder: -99 },
      _lowRT: { width: 400, height, scissorTest: false, scissor: { set: (...a) => box.splice(0, 4, ...a) } },
      box,
    };
  };

test('地平線在畫面多高：平看時在正中間下面一點，抬頭整片都要算，低頭幾乎不必算', () => {
  const at = deg => createSkyTrim({ sky: sky(), camera: camera() }).horizon(Math.sin(deg * RAD));
  // 平看：地平線在正中間，再往下多留 8 度
  assert.ok(Math.abs(at(0) - (0.5 - Math.tan(8 * RAD) / Math.tan(33 * RAD) / 2)) < 1e-9);
  assert.equal(at(40), 0);
  assert.ok(at(-16.4) > 0.55 && at(-16.4) < 0.65, String(at(-16.4)));
  assert.ok(at(-60) > 0.95);
  // 越往下看，要算的越少
  for (let d = 40; d > -70; d -= 5) assert.ok(at(d - 5) >= at(d), String(d));
});

test('要算的那一段一直到畫面最上緣，中間沒有漏', () => {
  for (const look of [-0.9, -0.3, 0, 0.3, 0.9]) {
    const s = sky(),
      trim = createSkyTrim({ sky: s, camera: camera(50, look) });
    trim.update();
    const [x, y, w, h] = s.box;
    assert.equal(s._lowRT.scissorTest, true);
    assert.deepEqual([x, w, y + h], [0, 400, 800]);
    assert.ok(h > 0);
  }
});

test('天空排在不透明的東西之後；上游沒有這些東西時照原本的畫', () => {
  const s = sky();
  createSkyTrim({ sky: s, camera: camera() });
  assert.ok(s.skyMesh.renderOrder > 0 && s.skyProjMesh.renderOrder > s.skyMesh.renderOrder);
  for (const none of [null, {}, { skyMesh: {} }])
    assert.doesNotThrow(() => createSkyTrim({ sky: none, camera: camera() }).update());
});
