// ai_assisted: true · human_reviewed: false
import test from 'node:test';
import assert from 'node:assert/strict';
import { tailor, fastenCape } from './yorin-cut.js';

const frame = { elements: [.84,0,0,0,0,.84,0,0,0,0,.84,0,0,.84,-.11,1] };
function attribute(rows) {
  return {
    count:rows.length,
    getComponent:(i,k)=>rows[i][k],
    setXYZW(i,...values) {rows[i]=values;},
    setW(i,w) {rows[i][3]=w;}, getX:i=>rows[i][0], getY:i=>rows[i][1], getZ:i=>rows[i][2], getW:i=>rows[i][3],
    setXYZ(i,x,y,z) { rows[i]=[x,y,z]; }
  };
}
function fit(hair,points,normals,matter,cloth) {
  const packed = points.map(([x,y,z])=>[x/.84,(y-.84)/.84,(z+.11)/.84]);
  const attributes = { position:attribute(packed), normal:attribute(normals), _matter:attribute(matter), color:attribute(cloth) };
  tailor({attributes},frame,hair);
  for (const n of normals) assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);
  return packed.map(([x,y,z])=>[.84*x,.84*y+.84,.84*z-.11]);
}

test('fringe lifts off the brow and the silver comb rotates as a rigid piece',()=>{
  const p = [[.034,1.536,.09],[.098,1.583,.04],[.11,1.59,.025]];
  const out = fit(true,p,p.map(()=>[0,0,1]),[[.5,0],[.5,.8],[.5,.7]],[]);
  const span = a=>Math.hypot(...a[1].map((v,i)=>v-a[2][i]));
  assert.ok(out[0][1]>p[0][1] && out[1][2]>p[1][2]);
  assert.ok(Math.abs(span(out)-span(p))<1e-6);
});

test('the two sides of the hem flare together and the boots stay put',()=>{
  const p = [[.23,.36,-.17],[-.23,.36,-.17],[.13,.36,-.17]];
  const out = fit(false,p,p.map(()=>[0,0,-1]),[],[[0,0,0,1],[0,0,0,1],[0,0,0,0]]);
  assert.ok(out[0][0]>p[0][0] && out[1][0]<p[1][0]);
  assert.ok(out[2].every((v,i)=>Math.abs(v-p[2][i])<1e-6));
});

test('the wing is pinned, the edge can move and the arm keeps its original weights',()=>{
  const joints = [[1,2,3,4],[1,2,3,0],[2,3,4,0]];
  const weights = joints.map(()=>[.6,.25,.15,0]);
  const attrs = {
    position:attribute([.127,.223,.133].map(x=>[x/.84,(1.3-.84)/.84,.199/.84])),
    _matter:attribute(joints.map(()=>[.7,0,0,0])),
    skinIndex:attribute(joints), skinWeight:attribute(weights),
    color:attribute(joints.map(()=>[1,1,1,.4]))
  };
  fastenCape({attributes:attrs},frame,['Chest','Cape01','ArmL','Spine','Neck'].map(name=>({name})));
  assert.equal(weights[0][joints[0].indexOf(0)],1);
  assert.ok(weights[1][3]>0 && weights[1][3]<1);
  assert.deepEqual(weights[2],[.6,.25,.15,0]);
  for (const w of weights) assert.ok(Math.abs(w.reduce((a,b)=>a+b,0)-1)<1e-6);
});
