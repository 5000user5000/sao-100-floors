// MIT · ai_assisted: true · human_reviewed: true
// Audit both directions of every road at three fixed simulation frequencies.
import assert from 'node:assert/strict';
import {radius,links,places,exits,canWalk,door,travel,advance,endpoint,loadTrail} from "../../../docs/demos/floor-054/country.js";
const full={has:()=>true,world:{lift:true,brake:true}};
const edges=Object.keys(places);
assert.equal(radius,2350);assert.equal(edges.length,8);assert.equal(links.length,9);
for(let n=0;n<32;n++){
 const journal={has:k=>Boolean(n&({sample:1,shared:2,cleared:16}[k]||0)),world:{lift:Boolean(n&4),brake:Boolean(n&8)}};
 const passage=Boolean(n&1&&((n&12)===12||(n&16)));
 for(let i=0;i<9;i++){
  const expected=[true,true,true,true,true,true,Boolean(n&1),passage,(n&3)===3][i];
  assert.equal(canWalk(i,journal),expected);
  const r=links[i];
  for(const key of [r.a,r.b]){
   const result=exits(key,journal).find(e=>e.id===i);assert.equal(result.open,expected);
   const loaded=loadTrail({...travel(i,true),home:key},key,journal,false);
   assert.equal(Boolean(loaded),expected)
  }
 }
 assert.equal(Boolean(door('tower',journal)),Boolean(n&1));
 const end=door('press',journal);
 if(!journal.has('cleared'))assert.deepEqual(end,passage?['tower','door']:null);
}
let total=0,n=0,rounds=0,maxError=0;
for(const i of links.keys()){
 const r=links[i],d= r.length;
 const a=places[r.a],b=places[r.b],horizontal=Math.hypot(b[0]-a[0],b[2]-a[2]),vert=b[1]-a[1];
 assert.ok(d>=Math.hypot(horizontal,vert)-1e-6);
 total+=d;
 for(const hz of [30,60,120])for(const forward of [true,false]){
  const [src,dest]=forward?[r.a,r.b]:[r.b,r.a];
  let state=travel(i,forward),count=0;
  assert.ok(exits(src,full).some(x=>x.key===dest&&x.open&&x.forward===forward));
  let prev=advance(state,0),p=prev;
  for(let k=0;k<Math.ceil(d*hz/6);k++){
   p=advance(state,state.sign*6/hz);
   const distance=Math.hypot(p.x-prev.x,p.y-prev.y,p.z-prev.z);
   if(k!==Math.ceil(d*hz/6)-1)maxError=Math.max(maxError,Math.abs(distance-6/hz));
   assert.ok(distance<=6/hz+1e-7);
   assert.ok(Math.hypot(p.x,p.z)<radius);
   if(k%450===8){
    const loaded=loadTrail({...state,home:src},src,full,false);
    assert.deepEqual(loaded,state);state=loaded;
   }
   prev=p;n++;count++;
  }
  assert.equal(endpoint(state),dest);
  const q=places[dest];
  assert.ok(Math.hypot(q[0]-p.x,q[1]-p.y,q[2]-p.z)<.00001);
  for(const offset of [100,-100]){
   advance(state,0,offset);assert.equal(Math.abs(state.offset),i===7?2.48:3.47)
  }
  rounds++;
 }
 console.log('route',i,r.a,'→',r.b,...[horizontal,vert,d,d/6,d/13,d/54].map(s=>s.toFixed(3)))
}
console.log({combinations:32,rounds,n,total,maxError});
