import test from 'node:test';
import assert from 'node:assert/strict';
import { fitCamera, bodyDistance } from '../docs/demos/floor-024/camera-clip.js';

const at = (x, y, z) => ({x,y,z});
const none = () => Infinity;
const wallAt = distance => (o, d, far) => d.z < -.9 && distance < far ? distance : Infinity;
const boss = {capsules:[{a:[0,2,-5],b:[0,2,-5],radius:1.3}]};

test('camera keeps its wanted offset in the open and stops short of a wall behind the hero', () => {
  const out = fitCamera(at(0,2,0),at(0,.6,-5.8),none,[]);
  assert.deepEqual([out.x,out.y,out.z].map(v => +v.toFixed(2)),[0,2.6,-5.8]);
  const near = fitCamera(at(0,2,0),at(0,.6,-5.8),wallAt(3),[]);
  assert.ok(-near.z < 3-.2 && -near.z > .2,'stopped before the wall at '+near.z);
});

test('camera does not end inside a monster body or behind it', () => {
  const dir = at(0,0,-1);
  assert.ok(Math.abs(bodyDistance(at(0,2,0),dir,5.8,[boss])-(5-1.6)) < 1e-9);
  assert.equal(bodyDistance(at(0,2,-5),dir,5.8,[boss]),Infinity,'a ray from inside is left alone');
  assert.equal(bodyDistance(at(4,2,0),dir,5.8,[boss]),Infinity);
  const out = fitCamera(at(0,2,0),at(0,0,-5.8),none,[boss]);
  assert.ok(Math.hypot(out.x,out.y-2,out.z+5) > 1.3,'camera inside the shell at '+out.z);
});
