import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createLand } from '../docs/demos/floor-024/land.js';
import { createCity } from '../docs/demos/floor-024/city-map.js';
import { mapData } from '../docs/demos/floor-024/map-state.js';
import { flags } from '../docs/demos/floor-024/flags.js';
import { modules, pieces, detail, reach, lengthOf, pointAt } from '../docs/demos/floor-024/causeway.js';

const read = name => JSON.parse(readFileSync(new URL('../docs/demos/floor-024/world/'+name+'.json',import.meta.url)));
const land = createLand(mapData(read('data'),read('shapes'),new Set([flags.channelOpen])),createCity(read('city')));
const roads = land.grades;

test('modules of each canal road are about 8 m, meet end to end, and follow the road height', () => {
  assert.equal(roads.length,2);
  for (const road of roads) {
    const list = modules(road);
    assert.ok(list.length > 50,road.id);
    list.forEach((m,i) => {
      assert.ok(m.chord > 7 && m.chord < 9,road.id+' '+i+' '+m.chord);
      if (i) assert.deepEqual(m.from,list[i-1].to);
      assert.ok(Math.abs(m.h0-road.heightAt(...m.from)) < 1e-9);
      assert.ok(m.h1 >= m.h0 - 1e-9,'the roads only climb');
    });
    assert.deepEqual(list[0].from,road.points[0]);
    assert.ok(Math.hypot(...list.at(-1).to.map((v,k) => v-road.points.at(-1)[k])) < 1e-6);
    assert.ok(Math.abs(list.reduce((sum,m) => sum+m.chord,0)-lengthOf(road.points)) < 3,'the chords add up to the road');
  }
});
test('one platform half way with timber about it, and the ends carry no rail', () => {
  for (const road of roads) {
    const list = modules(road), mid = list.findIndex(m => m.platform);
    assert.equal(list.filter(m => m.platform).length,1);
    assert.ok(Math.abs(mid-list.length/2) <= 1);
    assert.ok(list.filter(m => m.kind === 'timber').every((m,_,all) => Math.abs(m.index-mid) <= 4));
    assert.equal(list[0].rails || list.at(-1).rails,false);
    assert.ok(list.slice(1,-1).every(m => m.rails));
    assert.equal(pointAt(road.points,0)[0],road.points[0][0]);
  }
});
test('the platform opens the left rail and leaves the right one whole', () => {
  const [road] = roads, list = modules(road), plain = pieces(list[2]), opened = pieces(list.find(m => m.platform));
  assert.deepEqual(plain.map(p => p[0]),['Stone_8','Rail_8']);
  assert.ok(!opened.some(p => p[0] === 'Rail_8'));
  assert.equal(opened.filter(p => p[0] === 'Rail_2' && p[3]).length,4);
  assert.equal(opened.filter(p => p[0] === 'Rail_2' && !p[3]).length,2);
  assert.equal(opened[0][0],'Timber_8');
});
test('detail: the full model within 40 m on a laptop and 25 m on a phone, Low to 80 m, the far rail beyond', () => {
  assert.deepEqual([reach.laptop,reach.phone],[40,25]);
  assert.equal(detail('Rail_8',39,reach.laptop),'Rail_8');
  assert.equal(detail('Rail_8',30,reach.phone),'Rail_8_Low');
  assert.equal(detail('Rail_8',80,reach.laptop),'Rail_8_Low');
  assert.equal(detail('Rail_8',81,reach.laptop),'Rail_8_Far');
  assert.equal(detail('Stone_8',500,reach.phone),'Stone_8_Low');
});
test('causeway-kit.glb holds every piece and level that the modules ask for', () => {
  const file = readFileSync(new URL('../docs/demos/floor-024/causeway-kit.glb',import.meta.url));
  const json = JSON.parse(file.subarray(20,20+file.readUInt32LE(12)).toString());
  const names = new Set(json.nodes.map(n => n.name));
  const asked = new Set(['Platform','Bollard']);
  for (const road of roads) for (const m of modules(road)) for (const [name] of pieces(m)) asked.add(name);
  for (const name of asked) for (const level of [name,name+'_Low']) assert.ok(names.has(level),level);
  assert.ok(names.has('Rail_8_Far'));
});
