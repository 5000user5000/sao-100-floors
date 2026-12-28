// ai_assisted: true · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const lib = new URL('../floor-041/three.module.min.js',import.meta.url).href;
registerHooks({resolve: (s,ctx,next) => next(s === 'three' ? lib : s,ctx)});
const T = await import(lib);
const { KitBatch } = await import('./disc/kit-batch.js');
const pack = {
  geometry: new T.BufferGeometry(),
  models: new Map([['arch',{wall:{
    sc:1, off:[0,0,0], c:[0,0,0], r:1,
    lods:[{start:0,count:480},{start:1920,count:120},{start:2400,count:30}]
  }}]])
};
const items = [-4,-9,-20,-60,-105].map((z,i) => ({
  m:new T.Matrix4().makeTranslation(i%2,0,z), n:'arch', cls:'wall'
}));
function inspect(batch) {
  return Object.values(batch.lists).map(({n,starts,counts,ids}) => [
    n, starts.slice(0,n), counts.slice(0,n), ids.image.data.slice(0,n)
  ]);
}

test('static main and shadow lists match full rebuilds after camera and quality changes', () => {
  const camera = new T.PerspectiveCamera(56,1.5,.05,150);
  const batch = new KitBatch(pack,null,items);
  const reference = new KitBatch(pack,null,items);
  for (let i=0;i<80;i++) {
    if (i%5===0) camera.rotation.y += .17;
    if (i%11===0) camera.position.z += .5;
    camera.updateMatrixWorld();
    if (i%9===0) {camera.fov+=2;camera.updateProjectionMatrix();}
    for (const b of [batch,reference]) {
      b.shadowR = i%7 ? 30 : 9;
      b.lodBias = i%4 ? 1 : 2;
      b.castShadow = i%6!==0;
      b.minPx = i%3 ? 2 : 10;
      b.quality = i%8 ? 1 : .6;
    }
    reference.main = null;
    const h = i%13 ? 800 : 410;
    reference.update(camera,h);
    batch.update(camera,h);
    const versions = () => Object.values(batch.lists).map(l=>l.ids.version);
    const old = versions();
    batch.onBeforeShadow();
    batch.update(camera,h);
    assert.equal(batch._indirectTexture,batch.lists.main.ids);
    assert.deepEqual(inspect(batch),inspect(reference));
    assert.equal(batch.visible,reference.visible);
    assert.deepEqual(versions(),old);
  }
});
test('moving props still get fresh LOD ranges and instance IDs under a static camera', () => {
  const batch = new KitBatch(pack,null,items,{dynamic:true});
  const camera = new T.PerspectiveCamera(56,1.5,.05,150);
  batch.update(camera,720);
  const main = batch.lists.main;
  const first = main.counts[0], version = main.ids.version;
  batch.setMatrixAt(0,new T.Matrix4().makeTranslation(0,0,-12));
  batch.update(camera,720);
  assert.notEqual(first,main.counts[0]);
  assert.equal(main.ids.version,version);
  batch.setMatrixAt(0,new T.Matrix4().makeTranslation(0,0,5));
  batch.update(camera,720);
  assert.equal(main.n,items.length-1);
  assert.ok(main.ids.version>version);
});
