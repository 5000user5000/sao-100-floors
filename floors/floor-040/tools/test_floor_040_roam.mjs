import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {partyNames,residents,conversation,avoidResidents,closestResident} from '../../../docs/demos/floor-040/plaza.mjs';
import {battleRecord} from '../../../docs/demos/floor-040/practice.mjs';
import {advance,gate,fork,join,crossing,door,extent,barriers,trails,meadowY,district,mirror,piers} from '../../../docs/demos/floor-040/routes.mjs';

test('the live preview does not import the previous story or scouting modules',()=>{
  const seen=new Set();
  function visit(name){
    if(seen.has(name))return;
    seen.add(name);
    const src=readFileSync(new URL('../../../docs/demos/floor-040/'+name,import.meta.url),'utf8');
    assert.doesNotMatch(src,/偵察|偵查|核圖|白旗|攻略會議|aincrad\.f040\.survey/);
    for(const [,dep] of src.matchAll(/(?:from\s+|import\()['"]\.\/([\w.-]+)['"]/g))visit(dep);
  }
  visit('index.html');
  for(const module of ['roam.js','gallery.js','weather.mjs','practice.mjs'])assert.ok(seen.has(module));
  for(const module of ['main.js','atlas.js','relay.mjs','field.mjs','outpost.js'])assert.ok(!seen.has(module));
});

test('the plaza imports only available Floor 001 town helpers',()=>{
  const base=new URL('../../../docs/demos/floor-040/',import.meta.url);
  const world=readFileSync(new URL('world.js',base),'utf8');
  const shared=readFileSync(new URL('../floor-001/town-assets.js',base),'utf8');
  const helpers=new Set(Array.from(shared.matchAll(/export\s+(?:function|const|class)\s+(\w+)/g),m=>m[1]));
  for(const [,list] of shared.matchAll(/export\s*\{([^}]+)\}/g)){
    for(const item of list.split(','))helpers.add(item.trim().split(/\s+as\s+/).at(-1));
  }
  for(const [,list] of world.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]\.\.\/floor-001\/town-assets\.js['"]/g)){
    for(const item of list.split(',')){
      const name=item.trim().split(/\s+as\s+/)[0];
      if(name)assert.ok(helpers.has(name),'Missing Floor 001 export: '+name);
    }
  }
});

test('both paths reach the tower without a quest record or a companion',()=>{
  for(const x of [-1,1]){
    let p={x,s:3,y:0,lane:null};
    while(p.s<join){
      const next=advance(p,0,.5);
      assert.ok(next.s>p.s);
      if(next.s===crossing)assert.equal(next.y,x<0?8:-2);
      p=next;
    }
    assert.equal(p.lane,null);assert.equal(p.y,0);
  }
});

test('all marked trails work in both directions without hitting a barrier',()=>{
  for(const trail of trails)for(const path of [trail,[...trail].reverse()]){
    let p={x:path[0][0],s:path[0][1],lane:null};
    for(const [x,s] of path.slice(1)){
      const steps=Math.ceil(Math.hypot(x-p.x,s-p.s)*4);
      const dx=(x-p.x)/steps,ds=(s-p.s)/steps;
      for(let i=0;i<steps;i++){
        const next=advance(p,dx,ds);
        assert.ok(Math.hypot(next.x-p.x-dx,next.s-p.s-ds)<1e-6,`blocked at ${p.x},${p.s}`);
        assert.ok(Math.abs(next.y-meadowY(next.x,next.s))<1e-6);
        p=next;
      }
    }
  }
});

test('the meadow allows cross-country travel and meets both flat entrances',()=>{
  assert.equal(door-3,502);
  assert.equal(fork-gate,400);
  for(const s of [gate,fork])for(const x of [-6,0,6])assert.ok(meadowY(x,s)===0);
  let p={x:-55,s:99,lane:null};
  for(let i=0;i<140;i++)p=advance(p,.5,0);
  assert.equal(p.x,15);
  assert.equal(p.s,99);
  assert.equal(p.lane,null);
  assert.equal(advance(p,80,0).x,extent(99));
  assert.equal(advance(p,-80,0).x,-extent(99));
});

test('both lakes, towers, stone pillars and rock formations keep the player outside their footprints',()=>{
  for(const {x,s,r} of barriers)for(const dir of [-1,1]){
    let p={x:x+dir*(r+1),s,lane:null};
    for(let i=0;i<20;i++)p=advance(p,-dir*.25,0);
    assert.ok((p.x-x)*dir>=r+.379);
    assert.ok(Math.abs(p.s-s)<1e-6);
  }
});

test('expanded field destinations are walkable and all five arches are open',()=>{
  assert.equal(extent(mirror.s)*2,212.2);
  for(const [x,s,name] of [[-33,173,'金葉鐘丘'],[52,225,'碧鏡湖'],[5,281,'五拱水道'],[-5,359,'赤岩隘口']]){
    const p=advance({x,s,lane:null},0,0);
    assert.deepEqual([p.x,p.s,district(p)],[x,s,name]);
  }
  for(const pier of piers.slice(1)){
    const x=pier.x-9;
    let p={x,s:pier.s-8,lane:null};
    for(let i=0;i<64;i++)p=advance(p,0,.25);
    assert.equal(p.s,pier.s+8);
    assert.equal(p.x,x);
  }
});

test('training times never read or change a v0.4 save',()=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  const writes=new Map(),reads=[];
  try{
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
      getItem(k){reads.push(k);return writes.get(k)},
      setItem(k,v){writes.set(k,v)}
    }});
    const book=battleRecord();
    assert.equal(book.best,null);
    assert.equal(book.clearTime(-1),false);
    assert.equal(book.clearTime(35),true);
    assert.equal(book.clearTime(38),false);
    assert.equal(battleRecord().best,35);
    assert.deepEqual([...new Set([...reads,...writes.keys()])],['aincrad.f040.training.1']);
  }finally{
    if(original)Object.defineProperty(globalThis,'localStorage',original);
    else delete globalThis.localStorage;
  }
});

test('the party and plaza use the six current display names',()=>{
  assert.deepEqual(partyNames,{player:'Kirito',ally:'Asuna'});
  assert.deepEqual(residents.map(r=>r.name),['Klein','Lisbeth','Agil','Silica']);
});

test('all four residents can be reached from the street and cannot be walked through',()=>{
  assert.equal(closestResident({x:0,s:3}),null);
  assert.equal(closestResident({x:0,s:25}),null);
  assert.equal(residents.length,4);
  for(const person of residents){
    const p={x:Math.sign(person.x),s:person.s};
    assert.equal(closestResident(p),person);
    for(let i=0;i<30;i++){
      p.x+=Math.sign(person.x)*.25;
      avoidResidents(p);
      assert.ok(Math.hypot(p.x-person.x,p.s-person.s)>=.8199);
    }
  }
});

test('Lisbeth supplies one optional crystal per practice without stacking or persisting',()=>{
  const book=battleRecord();
  assert.equal(book.crystals,2);
  assert.equal(conversation('supplies',book.crystals)[1][0][1],'extra');
  for(let i=0;i<4;i++)book.reserveCrystal(true);
  assert.equal(book.crystals,3);
  assert.equal(conversation('supplies',book.crystals)[1][0][1],'normal');
  assert.equal(battleRecord().crystals,2);
  book.reserveCrystal(false);assert.equal(book.crystals,2);
});

test('training, weather-aware travel and both creature displays have distinct destinations',()=>{
  const actions=id=>conversation(id,2,'高地雷雨')[1].map(row=>row[1]);
  assert.deepEqual(actions('training'),['guard','stairs']);
  assert.match(conversation('travel',2,'高地雷雨')[0],/高地雷雨/);
  assert.deepEqual(actions('travel'),['bridge','creek']);
  assert.deepEqual(actions('creatures'),['wolf','boar']);
});
