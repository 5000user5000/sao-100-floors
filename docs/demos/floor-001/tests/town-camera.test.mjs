import test from 'node:test';
import assert from 'node:assert/strict';
import { blockersFrom, createTownCamera } from '../town-camera.js';

const inside = ({ x, y, z }, { min, max }) => x > min[0] && x < max[0] && y > min[1] && y < max[1] && z > min[2] && z < max[2];
// 兩棟房子夾著一條 0.8 公尺寬、東西向的巷子。
const lane = blockersFrom([
  { x: 0, z: -4.4, halfX: 6, halfZ: 4, top: 10 },
  { x: 0, z: 4.4, halfX: 6, halfZ: 4, top: 10 },
]);

test('only colliders with a height block the camera', () => {
  const { boxes, capsules } = blockersFrom([{ x: 0, z: 0, r: 1 }, { x: 5, z: 0, r: 1, top: 4 }, { x: 9, z: 0, halfX: 1, halfZ: 2, top: 3, eaves: [{ from: 2, out: 1, side: 0 }], lamps: [{ x: 7, z: 0 }] }]);
  assert.equal(capsules.length, 1);
  assert.equal(boxes.length, 3);
});

test('in the open the camera is where the player put it', () => {
  const view = createTownCamera();
  const { position } = view.update({ x: 0, y: 0, z: 0 }, 0, .1, 7.8, 1 / 60);
  assert.ok(Math.abs(position.z - 7.8 * Math.cos(.1)) < .01 && Math.abs(position.y - 1.9 - 7.8 * Math.sin(.1)) < .01);
});

test('across a narrow lane it looks down from above, outside the houses', () => {
  for (let i = 0; i < 8; i++) {
    const view = createTownCamera(), yaw = i * Math.PI / 4, hero = { x: 0, y: 0, z: 0 };
    view.setBlockers(lane);
    let position;
    for (let n = 0; n < 60; n++) ({ position } = view.update(hero, yaw, .1, 7.8, 1 / 60));
    assert.ok(!lane.boxes.some(box => inside(position, box)), `heading ${i}`);
    assert.ok(Math.hypot(position.x, position.y - 1.9, position.z) > 1.5, `heading ${i} is far enough`);
  }
});

test('walking along the lane does not shake it', () => {
  const view = createTownCamera(), hero = { x: -12, y: 0, z: 0 };
  view.setBlockers(lane);
  let last, turns = 0, way = 0, biggest = 0;
  for (; hero.x < 12; hero.x += 5 / 60) {
    const { position } = view.update(hero, 0, .1, 7.8, 1 / 60);
    if (last !== undefined) {
      const step = position.y - last;
      biggest = Math.max(biggest, Math.abs(step));
      if (Math.abs(step) > .02) { if (way && Math.sign(step) !== way) turns++; way = Math.sign(step); }
    }
    last = position.y;
  }
  assert.ok(turns <= 3, `${turns} changes of direction`);
  assert.ok(biggest < 1.8, `${biggest.toFixed(2)} m in one frame`);
});

test('it stays above the ground', () => {
  const { position } = createTownCamera(() => .65).update({ x: 0, y: 0, z: 0 }, 0, -.5, 7.8, 1 / 60);
  assert.ok(position.y >= .6);
});
