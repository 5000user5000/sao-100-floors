import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createLand } from '../docs/demos/floor-024/land.js';
import { createCity } from '../docs/demos/floor-024/city-map.js';
import { mapData, createMapState } from '../docs/demos/floor-024/map-state.js';
import { readFlags, setFlag, flags } from '../docs/demos/floor-024/flags.js';
import { field as reedShore } from '../docs/demos/floor-024/reed-ground.js';
import { field as chamber } from '../docs/demos/floor-024/chamber-plan.js';
import { resample } from '../docs/demos/floor-024/causeway.js';
import { slide } from '../docs/demos/floor-024/walk.js';
import { speeds, wish } from '../docs/demos/floor-024/mover.js';

const read = name => JSON.parse(readFileSync(new URL('../docs/demos/floor-024/world/'+name+'.json',import.meta.url)));
const world = read('data'), shapes = read('shapes'), city = createCity(read('city'));
const open = new Set([flags.channelOpen]);
const build = on => createLand(mapData(world,shapes,on),city,[reedShore,chamber]);
const land = build(open);
const memory = () => { const data = new Map(); return {getItem:k => data.get(k) ?? null,setItem:(k,v) => data.set(k,v)}; };
const legs = ['reed-shore--old-sluice','old-sluice--bellback-arena'].map(id => land.grades.find(g => g.id === id));

test('the road to the control desk is always open, and the hall leg opens with the flag', () => {
  const closed = build(new Set());
  assert.deepEqual(closed.grades.filter(g => g.open).map(g => g.id),['reed-shore--old-sluice']);
  assert.equal(closed.grades.find(g => g.id === 'old-sluice--bellback-arena')?.open,false,'built, but not walkable until the flag');
  assert.deepEqual(legs.map(g => g?.id),['reed-shore--old-sluice','old-sluice--bellback-arena']);
  const state = createMapState(mapData(world,shapes,new Set()),() => memory(),false);
  assert.equal(state.routes.find(r => r.id === 'old-sluice--bellback-arena').open,false);
  assert.equal(createMapState(mapData(world,shapes,open),() => memory(),false).routes.find(r => r.id === 'old-sluice--bellback-arena').open,true);
});

test('flags come from the store, the URL or review mode, and unknown names are ignored', () => {
  const store = memory();
  assert.equal(readFlags(store).size,0);
  assert.equal(readFlags(store,{review:true}).has(flags.channelOpen),true);
  assert.equal(readFlags(store,{listed:'nonsense,'+flags.channelOpen}).has(flags.channelOpen),true);
  assert.equal(readFlags(store,{listed:'nonsense'}).size,0);
  assert.equal(setFlag(store,flags.channelOpen),true);
  assert.equal(readFlags(store).has(flags.channelOpen),true);
  assert.equal(setFlag(store,'nonsense'),false);
  store.setItem('floor-024:flags','{broken');
  assert.equal(readFlags(store).size,0);
  assert.equal(setFlag(store,flags.channelOpen),false,'an unreadable record is left as it is');
});

test('the road climbs from the reed shore to the floor of the lock hall in one even slope', () => {
  const [first,second] = legs;
  assert.ok(reedShore.on(...first.points[0]),'the first leg starts on the shore');
  assert.ok(chamber.on(...second.points.at(-1)),'the last leg ends inside the hall');
  assert.equal(first.heightAt(...first.points[0]),.8);
  assert.equal(second.heightAt(...second.points.at(-1)),5.2);
  assert.deepEqual(first.points.at(-1),second.points[0]);
  assert.ok(Math.abs(first.heightAt(...first.points.at(-1))-second.heightAt(...second.points[0])) < 1e-9);
  const steps = resample(first.points);
  for (let i=1;i<steps.length;i++) {
    const rise = first.heightAt(...steps[i].at)-first.heightAt(...steps[i-1].at);
    assert.ok(rise >= 0 && rise < .1,'slope at '+steps[i].run);
  }
});

// Holds forward and turns towards each point in turn, as main.js does.
function walkTo(p, from, points) {
  const ground = {city,land:{stand:(x,z,y) => land.stand(x,z,y)}};
  let y = from;
  for (const [x,m] of points) {
    for (let i=0;Math.hypot(x-p.x,-m-p.z) > 1;i++) {
      assert.ok(i < 20000,'stuck at '+p.x.toFixed(1)+', '+(-p.z).toFixed(1)+' on the way to '+x+', '+m);
      const [dx,dz] = wish({forward:1,right:0,yaw:Math.atan2(-m-p.z,p.x-x)}).map(v => v*speeds.walk*.05);
      slide(p,dx,dz,{city,land:{stand:(px,pz) => land.stand(px,pz,y)}});
      y = land.stand(p.x,-p.z,y) ?? assert.fail('off the ground at '+p.x.toFixed(1)+', '+(-p.z).toFixed(1));
    }
  }
  return y;
}

test('a walker goes from the reed shore to the lock hall on foot and arrives at the hall floor', () => {
  const p = {x:-5,z:-1460};
  const way = [[0,1462],...legs.flatMap(g => g.points).filter(([,y]) => y > 1470),[-4,2910]];
  const y = walkTo(p,.8,way);
  assert.equal(y,5.2);
  assert.ok(chamber.on(p.x,-p.z));
  assert.ok(chamber.stand(p.x,-p.z,5.2) !== null || land.stand(p.x,-p.z,5.2) === 5.2);
});

test('the road is named for the walker and does not trap one who steps off its side', () => {
  assert.equal(land.road(0,1900)?.name,'水閘石階');
  assert.equal(land.road(-4,2600)?.name,'檢修廊');
  assert.ok(Math.abs(land.stand(0,1900,1.9)-1.84) < .01);
  assert.equal(land.stand(2.6,1900,1.84),null,'beside the road is not ground');
  assert.equal(land.stand(0,1900,.8),null,'the slope is too high for the shore level');
  const side = land.along(2.0,1900);
  assert.ok(Math.abs(Math.abs(side[1])-1) < 1e-6 && Math.abs(side[0]) < 1e-6,'slides along the road edge '+side);
});
