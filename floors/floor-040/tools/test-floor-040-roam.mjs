import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {partyNames,residents,conversation,avoidResidents,closestResident} from '../../../docs/demos/floor-040/plaza.mjs';
import {battleRecord} from '../../../docs/demos/floor-040/practice.mjs';
import {flightPose,turnView,fly} from '../../../docs/demos/floor-040/flight.mjs';
import {advance,walkable,fieldY,places,door,trails,district} from '../../../docs/demos/floor-040/jaileum.mjs';

const startView=(inside=false)=>flightPose(Object.freeze({x:0,y:2,z:-3}),{x:0,y:0,z:-1},inside);

test('free camera travels with its heading independently of the original pose',()=>{
  const view=startView();
  fly(view,new Set(['KeyW']),1);
  assert.equal(view.s,15);
  turnView(view,Math.PI/.01,0);
  fly(view,new Set(['KeyW']),1);
  assert.ok(Math.abs(view.x-12)<1e-8);
  assert.ok(Math.abs(view.s-15)<1e-8);
});

test('boost respects diagonal speed and lift can be reversed',()=>{
  const view=startView();
  fly(view,new Set(['KeyD','KeyW','ShiftLeft']),1);
  assert.ok(Math.abs(Math.hypot(view.x,view.s-3)-36)<1e-8);
  fly(view,new Set(['KeyE']),1);
  assert.equal(view.y,14);
  fly(view,new Set(['KeyQ']),1);
  assert.equal(view.y,2);
});

test('indoor flight is slower and looking straight up cannot flip the camera',()=>{
  const view=startView(true);
  assert.equal(view.speed,4);
  turnView(view,0,-10000);
  assert.ok(view.elevation>1.5&&view.elevation<Math.PI/2);
  fly(view,new Set(['KeyW']),30);
  assert.equal(view.y,40);
  fly(view,new Set(['KeyC']),30);
  assert.equal(view.y,-5);
});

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
  for(const module of ['roam.js','hud.js','gallery.js','weather.mjs','practice.mjs','flight.mjs'])assert.ok(seen.has(module));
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

test('each map destination starts in the advertised district on walkable ground',()=>{
  assert.equal(places.length,16);
  for(const [name,s,x=0] of places){
    if(typeof s==='string')continue;
    assert.ok(walkable(x,s),name);
    assert.equal(district({x,s}),name);
  }
  assert.equal(trails[0].at(-1)[1],door-3);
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
        assert.ok(Math.abs(next.y-fieldY(next.x,next.s))<1e-6);
        p=next;
      }
    }
  }
});

test('the city has traversable back streets and a single gate',()=>{
  for(const x of [-18.5,0,18.5])assert.ok(walkable(x,25));
  for(const x of [-12,12])assert.ok(!walkable(x,25));
  assert.ok(walkable(0,64));
  assert.ok(!walkable(14,64));
});

test('the prison grille closes both ways and unlocks from the rear',()=>{
  const p={x:-62,s:226};
  assert.ok(advance(p,0,-10,true).s>222);
  assert.ok(advance({x:-62,s:218},0,9,true).s<222);
  const q=advance(p,0,28,true);
  assert.ok(Math.abs(q.s-250.5)<3.6);
  assert.ok(advance(q,0,-40,false).s<222);
});

test('sprinting will not pass through the cliffs or the prison walls',()=>{
  assert.ok(advance({x:0,s:85},0,70).s<109);
  assert.ok(advance({x:-62,s:235},24,0).x< -52);
  assert.ok(advance({x:-62,s:235},-24,0).x> -72);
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
  assert.deepEqual(actions('travel'),['prison','tower']);
  assert.deepEqual(actions('creatures'),['kobold','slime']);
});
