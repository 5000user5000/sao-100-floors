import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mapData } from '../docs/demos/floor-024/map-state.js';
import { createLand } from '../docs/demos/floor-024/land.js';
import { createCity } from '../docs/demos/floor-024/city-map.js';
import { slide } from '../docs/demos/floor-024/walk.js';
import { flowerSpots, tuftSpots } from '../docs/demos/floor-024/isle-props.js';

const read = name => JSON.parse(readFileSync(new URL(`../docs/demos/floor-024/world/${name}.json`,import.meta.url)));
const land = createLand(mapData(read('data'),read('shapes')),createCity(read('city')));
const isle = land.islands.find(i => i.ring), {center:[cx,cy],radius} = isle.ring;
// Solid scenery has a radius; bushes on top of the bank and stones low on the shore are only seen.
const rocks = land.props.filter(p => /^(Ledge|Boulder|Bush)/.test(p.kind) && p.radius);
const bank = land.props.filter(p => /^Ledge/.test(p.kind));

test('flowers stay off the sand, the boards, the rocks and the tree', () => {
  const spots = flowerSpots(land);
  assert.ok(spots.length > 1200 && spots.length < 3800,`${spots.length}`);
  for (const {x,y} of spots) {
    assert.ok(Math.hypot(x-cx,y-cy) > radius+2.7);
    assert.ok(land.clearance(x,y) > .35);
  }
});
test('grass tufts fringe the ring without blocking it', () => {
  const tufts = tuftSpots(land);
  assert.ok(tufts.length > 80,`${tufts.length}`);
  for (const {x,y} of tufts) {
    assert.ok(Math.hypot(x-cx,y-cy) > radius-.6);
    assert.ok(land.clearance(x,y) > .2);
  }
});
test('the bank pieces follow the north shore end to end', () => {
  assert.equal(bank.length,9);
  const ends = bank.map(({center:[x,y],rot,length}) => {
    const a = rot*Math.PI/180, h = length/2;
    return [[x-h*Math.cos(a),y-h*Math.sin(a)],[x+h*Math.cos(a),y+h*Math.sin(a)]];
  });
  for (let i=1;i<ends.length;i++) assert.ok(Math.hypot(ends[i][0][0]-ends[i-1][1][0],ends[i][0][1]-ends[i-1][1][1]) < .2,`gap before ${i}`);
  for (const {center:[x,y]} of bank) assert.ok(y > cy+4,'north of the ring');
});
test('the rock bank is solid, leaves a walk around the ring and is not a closed wall', () => {
  for (const {center:[x,y],kind} of rocks) assert.equal(land.stand(x,y),null,kind);
  let open = 0;
  for (let i=0;i<72;i++) {
    const a = i*Math.PI/36, at = r => land.stand(cx+r*Math.cos(a),cy+r*Math.sin(a));
    // The ring touches the tree's foot, so the walk beside it ends there.
    const [tx,ty] = isle.spots.tree.center, [px,py] = [cx+(radius+.9)*Math.cos(a),cy+(radius+.9)*Math.sin(a)];
    if (Math.hypot(px-tx,py-ty) > isle.spots.tree.radius+.35) assert.equal(at(radius+.9),.8,'beside the ring at '+i*5);
    if (at(radius+2.7) !== null) open++;
  }
  assert.ok(open > 40,`${open} of 72`);
});
// Walks straight ahead from all around and needs to come out sideways, never to stop in a pocket.
test('nobody gets stuck at the tree, the rocks or the things on the island', () => {
  // The low and high bushes make a hedge along the bank on purpose; a walker turns back there, the way to it is open (see the bush test).
  const hedge = rocks.filter(p => /^Bush_(Low|High)/.test(p.kind));
  const things = [...rocks.filter(p => !/^Bush_(Low|High)/.test(p.kind)),...Object.values(isle.spots)];
  for (const {center:[x,y],length = 0,radius:r} of things) for (let i=0;i<24;i++) {
    const a = i*Math.PI/12, far = r+length/2+.8, p = {x:x+far*Math.cos(a),z:-(y+far*Math.sin(a))};
    if (land.stand(p.x,-p.z) === null || hedge.some(h => Math.hypot(h.center[0]-p.x,h.center[1]+p.z) < h.radius+1.2)) continue;
    const start = {...p}, side = [-Math.sin(a),-Math.cos(a)];
    for (let k=0;k<60;k++) slide(p,-Math.cos(a)*.05,Math.sin(a)*.05,{land});
    const held = {...p};
    let best = 0;
    for (const way of [1,-1]) {
      const q = {...held};
      for (let k=0;k<40;k++) slide(q,side[0]*way*.05,side[1]*way*.05,{land});
      best = Math.max(best,Math.hypot(q.x-held.x,q.z-held.z));
    }
    assert.ok(best > .5 || Math.hypot(held.x-start.x,held.z-start.z) > 2,`${x},${y} from ${i*15}: ${best}`);
  }
});

test('the ring keeps 1.5 m from every tree root, clears the trunk and the empty ground behind the bank is open', () => {
  for (const {center:[x,y],radius:r,kind} of land.props.filter(p => /root/i.test(p.kind) || p.radius && p.center[1] < 700 && p.center[1] > 694)) {
    assert.ok(Math.hypot(x-cx,y-cy)-r-radius >= 1.5,`${kind} at ${x},${y}`);
  }
  const [tx,ty] = isle.spots.tree.center;
  assert.ok(Math.hypot(cx-tx,cy-ty)-isle.spots.tree.radius-radius >= 0,'the ring does not enter the tree');
  // The strip between the ring and the north bank stays free of solids and walkable: x 393 to 407, from the ring edge to 1 m short of the bank.
  for (let x=393;x<=407;x+=.5) for (let y=cy+Math.sqrt(Math.max(0,radius**2-(x-cx)**2))+.5;y<=cy+radius+1.5;y+=.5) {
    assert.equal(land.stand(x,y),.8,`${x},${y}`);
  }
});
test('the recorder lets a walker aimed at him slide past', () => {
  const [rx,ry] = isle.spots.recorder.center;
  for (const a of [0,Math.PI/2,Math.PI,-Math.PI/2]) {
    const p = {x:rx+3*Math.cos(a),z:-(ry+3*Math.sin(a))};
    if (land.stand(p.x,-p.z) === null) continue;
    for (let k=0;k<240;k++) slide(p,-Math.cos(a)*.05,Math.sin(a)*.05,{land});
    assert.ok(Math.hypot(p.x-rx,-p.z-ry) > 1.2,`stopped at the recorder from ${a}`);
  }
});

test('the low and high bushes sit on the bank edge, solid, and leave a clear way to the ring', () => {
  const low = land.props.filter(p => p.kind === 'Bush_Low'), high = land.props.filter(p => p.kind === 'Bush_High');
  assert.deepEqual([low.length,high.length],[6,4]);
  const bank = land.props.filter(p => /^Ledge/.test(p.kind));
  for (const {center:[x,y],radius:r,kind} of [...low,...high]) {
    assert.ok(r > 0 && x >= 393 && x <= 407 && y >= 715.5 && y <= 718,`${kind} at ${x},${y}`);
    assert.ok(Math.hypot(x-cx,y-cy)-r-radius >= 3,`${kind} too near the ring`);
    assert.ok(x < 398 || x > 402,`${kind} blocks the middle`);
    assert.equal(land.stand(x,y),null,`${kind} is solid`);
  }
  // Between the ring's north edge and the nearest bush there is a way at least 3 m wide, and the middle opens up to the bank.
  const near = Math.min(...[...low,...high].map(({center:[x,y],radius:r}) => y-r-(cy+Math.sqrt(Math.max(0,radius**2-(x-cx)**2)))));
  assert.ok(near >= 3,`${near}`);
  const gap = Math.min(...[...low,...high].filter(p => p.center[0] < 400).map(p => 398-p.center[0]-p.radius)), same = Math.min(...[...low,...high].filter(p => p.center[0] > 400).map(p => p.center[0]-p.radius-402));
  assert.ok(gap >= 0 && same >= 0);
  for (let y=cy+radius;y<=715.5;y+=.25) for (const x of [398.5,400,401.5]) assert.equal(land.stand(x,y),.8,`${x},${y}`);
});
test('a walker leaves the ring to the north, goes up to the bank and comes back', () => {
  const p = {x:400,z:-(cy+radius-1)};
  for (let k=0;k<200;k++) slide(p,0,-.05,{land});
  assert.ok(-p.z > 715,`${-p.z}`);
  for (let k=0;k<200;k++) slide(p,0,.05,{land});
  assert.ok(-p.z < cy+radius-.5,`${-p.z}`);
  for (const dx of [-3,3]) {
    const q = {x:400+dx,z:-(cy+radius+1)};
    for (let k=0;k<160;k++) slide(q,0,-.05,{land});
    assert.ok(land.stand(q.x,-q.z) !== null && -q.z > 713,`${q.x},${-q.z}`);
  }
});
