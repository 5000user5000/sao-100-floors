// ai_assisted: true · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { field, FIELD_N } from './disc/field.js';

const lib = new URL('../floor-041/three.module.min.js',import.meta.url).href;
registerHooks({resolve:(name,ctx,next)=>next(name==='three' ? lib : name,ctx)});
const { PerspectiveCamera } = await import(lib);
const { DiscTerrain } = await import('./disc/terrain.js');

test('terrain reuses unchanged patches and invalidates on eye, lens and LOD changes', () => {
  // Flat field, actual quadtree. No WebGL context needed.
  const previous=field.H;
  field.H=new Float32Array(FIELD_N*FIELD_N);
  let ground;
  try { ground=new DiscTerrain(null,{},{}); } finally { field.H=previous; }
  const camera=new PerspectiveCamera(56,1.6,.1,2600);
  camera.position.set(1555,72,500);
  camera.lookAt(1555,0,-100);
  const visit=ground._visit;
  let visits=0;
  ground._visit=function(...args){ visits++; return visit.apply(this,args); };
  ground.update(camera);
  assert.ok(ground.count>0 && visits>0);
  const version=ground.attr.version;
  visits=0;
  ground.update(camera);
  assert.equal(visits,0);
  camera.position.x+=1e-7;
  ground.update(camera);
  assert.ok(visits>0);
  assert.equal(ground.attr.version,version);
  assert.equal(ground.u.uEye.value.x,camera.position.x);
  camera.fov=32;
  camera.updateProjectionMatrix();
  ground.update(camera);
  assert.equal(ground.attr.version,version+1);
  ground.lod=4;
  ground.update(camera);
  assert.equal(ground.attr.version,version+2);
  camera.position.z-=400;
  ground.update(camera);
  assert.equal(ground.attr.version,version+3);
  assert.equal(ground.geo.instanceCount,ground.count);
  assert.equal(ground.attr.updateRanges[0].count,ground.count*4);
});
