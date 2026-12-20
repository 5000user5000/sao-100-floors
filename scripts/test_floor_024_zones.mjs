import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createZones } from '../docs/demos/floor-024/zones.js';
import { mapData } from '../docs/demos/floor-024/map-state.js';

const read = name => JSON.parse(readFileSync(new URL('../docs/demos/floor-024/world/'+name+'.json',import.meta.url)));
const world = read('data'), zones = createZones(world,mapData(world,read('shapes')).places);

const inside = {
  panareze:[[0,0],[-100,60],[112,34],[60,-110],[0,118]],
  'dawn-harbor':[[-430,0],[-436,6],[-424,-6],[-436,-6],[-424,6]],
  'pontoon-market':[[-650,0],[-745,0],[-650,100],[-560,-20],[-700,-60]],
  'duel-island':[[400,700],[382,700],[400,716],[417,705],[400,682]]
};
const outside = {
  panareze:[[-140,0],[142,0],[0,123],[140,90],[0,-126]],
  'dawn-harbor':[[-439,0],[-421,0],[-430,9],[-430,-9],[-300,0]],
  'pontoon-market':[[-765,0],[-535,0],[-650,115],[-650,-115],[-570,-85]],
  'duel-island':[[378,700],[400,722],[422,700],[400,678],[1150,0]]
};
test('five points in and out of every safe zone and the duel island', () => {
  for (const id in inside) {
    const safe = id !== 'duel-island';
    for (const point of inside[id]) {
      const zone = zones.at(point);
      assert.deepEqual([zone.id,zone.safe,zone.consentDuel],[id,safe,!safe],id+' '+point);
      assert.equal(zone.label,safe ? '安全區' : '非安全區，僅合意決鬥');
    }
    for (const point of outside[id]) assert.notEqual(zones.at(point).id,id,id+' '+point);
  }
});
test('training area covers its yard inside the safe city only', () => {
  for (const point of [[112,34],[106.5,34],[117.5,34],[112,29.5],[112,38.5]]) {
    const {training,safe} = zones.at(point);
    assert.ok(training && safe,String(point));
  }
  for (const point of [[105.5,34],[118.5,34],[112,28.5],[112,39.5],[0,0]]) assert.equal(zones.at(point).training,false);
});
test('roads are not safe and a zone is left one metre past its border', () => {
  for (const point of [[-200,0],[60,212],[250,0],[-1,140]]) {
    assert.deepEqual([zones.at(point).id,zones.at(point).safe,zones.at(point).label],[null,false,'非安全區']);
  }
  assert.equal(zones.at([-132.5,0]).id,null);
  assert.equal(zones.at([-132.5,0],'panareze').id,'panareze');
  assert.equal(zones.at([-133.1,0],'panareze').id,null);
  assert.equal(zones.at([-131.9,0]).id,'panareze');
});

test('the quest goal is not pointed at from inside a wild ground, but is in towns and on the roads', () => {
  const goal = [-430,-2.5];
  assert.equal(zones.pointer([0,2963],goal),null, 'chamber would show 3.0 km');
  assert.equal(zones.pointer([0,1460],goal),null);
  for (const point of [[0,0],[-300,0],[0,700],[-430,0]]) assert.equal(zones.pointer(point,goal),goal);
  assert.equal(zones.pointer([0,2963],null),null);
});
