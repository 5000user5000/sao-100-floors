// ai_assisted: true · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { fittings } from './disc/harbor-fittings.js';
import { KIT_INDEX as K } from './disc/kit-layers.js';
import { finish } from './surface-finish.js';

function panel(layer, width, depth=120) {
  const model = { label:'house_gable', cls:'kit', lod:0, sc:65.535,
    off:[-1,0,-1], ext:[2048,2048,256], v0:0, i0:0, nv:4, ni:6 };
  const positions = [0,0,depth,0,width,0,depth,0,width,1600,depth,0,0,1600,depth,0];
  const normals = Array(4).fill([0,0,127,0]).flat();
  const layers = Array(4).fill([layer,0,0,0]).flat();
  return { model, views:[positions,normals,null,null,layers,[0,1,2,0,2,3]] };
}

for (const [name,width] of [['window_leaded',850],['ashlar',1100],['timber_dark',160]]) {
  test(name+' relief is finite, fits the original bounds and stays off simplified kits',()=>{
    const { model, views } = panel(K[name],width);
    const part = fittings(model,false,views);
    assert.ok(part?.indices.length>0);
    assert.ok(part.indices.every(i=>i>=0 && i<part.vertices.length));
    for (const v of part.vertices) {
      assert.ok(v.p.every((q,i)=>Number.isInteger(q) && q>=0 && q<=model.ext[i]));
      assert.ok(v.normal.every(Number.isFinite));
      assert.ok(v.normal[2]>0);
    }
    assert.equal(fittings(model,true,views),null);
    assert.equal(fittings({...model,lod:1},false,views),null);
  });
}

test('unpaired triangles, clipped panels and unsupported surfaces remain intact',()=>{
  const { model, views } = panel(K.window_leaded,710);
  assert.equal(fittings({...model,ni:3},false,views),null);
  assert.equal(fittings({...model,ext:[2048,2048,130]},false,views),null);
  assert.equal(fittings(model,false,panel(K.canvas,710).views),null);
});

test('surface finish wraps the existing shader once and preserves its variant',()=>{
  let calls=0;
  const material = {isMeshStandardMaterial:true, customProgramCacheKey:()=> 'outfit',
    onBeforeCompile(){ calls++; }};
  finish(material,'hair');
  finish(material,'hair');
  const shader = {vertexShader:'#include <begin_vertex>',fragmentShader:'#include <normal_fragment_maps>'};
  material.onBeforeCompile(shader);
  assert.equal(calls,1);
  assert.equal(material.customProgramCacheKey(),'outfit-brine-hair');
  assert.match(shader.vertexShader,/vRest = position/);
  assert.match(shader.fragmentShader,/velvet/);
});
