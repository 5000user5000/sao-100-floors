// ai_assisted: true · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import {simplifySurface} from './yorin-surface.js';
import {createSurfaceQueue} from './yorin-parts.js';

// A single planar patch with an interior subdivision. The outer rim is
// shared with a neighbouring chunk in the actual model and must not move.
function patch() {
  const p = new Int16Array(7*4), normal = new Int16Array(7*4);
  const matter = new Uint8Array(7*4), color = new Uint16Array(7*4);
  const uv = new Uint16Array(7*2), joints = new Uint8Array(7*4);
  const weights = new Uint8Array(7*4), index = new Uint32Array(18);
  for (let i=0;i<7;i++) {
    const angle=i*Math.PI/3;
    if (i!==6) {
      p[i*4]=Math.round(60*Math.cos(angle));
      p[i*4+1]=Math.round(60*Math.sin(angle));
      index.set([6,i,(i+1)%6],3*i);
    }
    normal[i*4+2]=32767;
    weights[i*4]=255;
    joints[i*4]=9;
    uv[i*2]=500+p[i*4];
    uv[i*2+1]=500+p[i*4+1];
  }
  return {p,normal,color,matter,uv,joints,weights,index,scale:.84,offsetY:.9,hair:false};
}

test('retessellation preserves the rim, area, winding and all packed attributes',()=>{
  const a=patch();
  const b=simplifySurface(a);
  assert.equal(b.index.length,12);
  for (const k of ['p','normal','joints','weights','matter','uv','color']) {
    assert.deepEqual(b[k],a[k].slice(0,6*(k==='uv'?2:4)));
  }
  let area=0;
  for (let i=0;i<b.index.length;i+=3) {
    const [x,y,z]=b.index.slice(i,i+3).map(n=>4*n);
    const p=b.p;
    const twice=(p[y]-p[x])*(p[z+1]-p[x+1])-(p[y+1]-p[x+1])*(p[z]-p[x]);
    assert.ok(twice>0);
    area+=twice;
  }
  assert.equal(area,6*60*52);
});

test('protect face, jewellery, geometry, open seams, pigment, normals, UVs and skin binding',()=>{
  for (const change of [
    a=>a.offsetY=1.52, a=>a.matter[25]=230, a=>a.p[26]=6,
    a=>a.index=a.index.slice(0,15), a=>a.color[24]=6000, a=>a.normal[24]=1800,
    a=>a.uv[12]=540, a=>a.joints[24]=7, a=>a.weights[24]=247
  ]) {
    const a=patch();
    change(a);
    const before=a.index.slice();
    assert.deepEqual(simplifySurface(a).index,before);
  }
});

test('worker unavailable keeps original geometry usable', async()=>{
  const q=createSurfaceQueue(), g=patch(), copy=structuredClone(g);
  await q.add(g,null,false);
  q.stop();
  assert.deepEqual(g,copy);
});
