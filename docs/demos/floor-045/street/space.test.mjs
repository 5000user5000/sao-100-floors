// Run with node space.test.mjs. No npm install needed.
import assert from 'node:assert/strict';
import {canStand, move, height, columns, eye, radius, walk, run} from './space.mjs';

assert.equal(eye,1.58);
assert.equal(radius,.31);
assert.ok(walk<run);
for (const [x,z] of columns) assert.ok(!canStand(x,z));
assert.ok(!canStand(0,-15));
assert.ok(!canStand(0,22));
assert.ok(!canStand(6,8));

for(const s of [-1,1]) {
  const p={x:0,z:15};
  function to(x,z){
    move(p,x-p.x,z-p.z);
    assert.ok(Math.hypot(p.x-x,p.z-z)<.001,JSON.stringify(p));
    assert.equal(p.y,eye+height(p.x,p.z));
  }
  to(0,2);to(7*s,2);to(7*s,3.5);to(11.8*s,3.5);
  to(11.8*s,-7);assert.ok(Math.abs(p.y-eye-.6)<.001);
  to(11.8*s,-15);assert.ok(Math.abs(p.y-eye-1.2)<.001);
  to(8.5*s,-15);assert.ok(Math.abs(p.y-eye-.6)<.001);
  to(4*s,-15);to(2*s,-15);to(2*s,-11);
  move(p,0,40);assert.ok(p.z<22);
}
console.log('Both circuits, grade, columns, canal and bounds OK');
