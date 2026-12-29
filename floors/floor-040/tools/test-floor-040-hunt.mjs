import test from 'node:test';
import assert from 'node:assert/strict';
import {allocate,capacity,clearPath,createHunt,earn,moveBonus,playerStats,points,relocate,request,required,respawn,spawn,speedBonus,tickHunt} from '../../../docs/demos/floor-040/hunt.mjs';
import {walkable} from '../../../docs/demos/floor-040/jaileum.mjs';
import {drink,purchase} from '../../../docs/demos/floor-040/shop.mjs';

const start=()=>({x:0,s:76});
function run(h,p,seconds,held=false){
  const log=[];
  for(let i=0;i<Math.round(seconds*50);i++)log.push(...tickHunt(h,p,false,.02,false,held));
  return log;
}
test('all field spawns and patrols fit the ground',()=>{
  const list=spawn();
  assert.equal(list.length,26);
  for(const m of list){
    assert.ok(m.level>=54&&m.level<=58);
    for(const offset of [-1.7,0,1.7])assert.ok(walkable(m.x,m.s+offset));
  }
});
test('single target auto chase pays once, then respawns and pays again',()=>{
  const h=createHunt(),p=start(),m=h.mobs[0];
  assert.ok(request(h,p,false,'slash',true));
  const log=run(h,p,4);
  assert.equal(log.filter(e=>e.type==='hit').length,3);
  assert.equal(log.filter(e=>e.type==='kill').length,1);
  assert.equal(h.stats.col,72);assert.equal(h.stats.xp,34500);
  assert.equal(m.hp,0);assert.ok(m.wait>0);
  assert.equal(request(h,p,false,'slash',true,m),false);
  const wait=m.wait;
  tickHunt(h,p,false,0);
  assert.equal(m.wait,wait);
  run(h,p,respawn);
  assert.equal(m.hp,m.max);assert.equal(h.stats.kills,1);
  assert.ok(request(h,p,false,'combo',false,m));run(h,p,2);
  assert.equal(h.stats.kills,2);assert.equal(h.stats.col,144);
});
test('safe zone, range, cliff and locked gate prevent field hits',()=>{
  const h=createHunt(),m=h.mobs[0];
  assert.equal(request(h,{x:0,s:4},false),false);
  assert.equal(request(h,{x:0,s:64.2},false),false);
  m.s=67;assert.equal(request(h,{x:0,s:64},false),false);
  assert.ok(!clearPath({x:-26,s:112},{x:-20,s:108},false));
  const a={x:-62,s:219},b={x:-62,s:225};
  assert.ok(clearPath(a,b,false));assert.ok(!clearPath(a,b,true));
  Object.assign(m,b);
  assert.equal(request(h,a,true,'slash',true,m),false);
});
test('movement and relocation cancel pursuit, including a queued hit',()=>{
  const h=createHunt(),p=start();
  request(h,p,false,'slash',true);
  tickHunt(h,p,false,.05,true);
  assert.equal(h.target,null);
  request(h,p,false,'combo');relocate(h);
  run(h,p,4);assert.equal(h.stats.kills,0);assert.deepEqual(p,start());
});
test('one hit provokes retaliation, pausing holds all timers and defeat retains loot',()=>{
  const h=createHunt(),p=start();h.hp=1;h.rest=10;h.stats.col=77;
  request(h,p,false);run(h,p,1.5);
  const prev=JSON.stringify(h);
  assert.deepEqual(tickHunt(h,p,false,0),[]);assert.equal(JSON.stringify(h),prev);
  const events=run(h,p,2);
  assert.ok(events.some(e=>e.type==='down'));assert.equal(h.stats.col,77);
  assert.ok(!h.mobs.some(m=>m.aggro));
});
test('held input can farm, no automatic damage without a player command',()=>{
  const p=start(),h=createHunt();
  run(h,p,6);assert.equal(h.stats.kills,0);assert.equal(h.hp,100);
  run(h,p,9,true);assert.ok(h.stats.kills>=2);
});
test('level gains carry excess EXP and points persist without overspending',()=>{
  const st=playerStats(),m=spawn()[0];
  for(let i=0;i<6;i++)earn(st,m);
  assert.equal(st.level,57);assert.equal(st.xp,207000-required(56));assert.equal(capacity(st),110);
  assert.equal(points(st),3);assert.equal(allocate(st,'col'),false);
  for(const k of ['str','str','agi'])assert.ok(allocate(st,k));
  assert.ok(speedBonus(st)>1);assert.equal(allocate(st,'str'),false);
  assert.deepEqual(playerStats(JSON.stringify(st)),st);
  for(const raw of ['bad','{}',JSON.stringify({...st,col:-1}),JSON.stringify({...st,str:9})]){
    assert.deepEqual(playerStats(raw),playerStats());
  }
});
test('experience decays by level gap but Col remains available',()=>{
  const h=playerStats(),m=spawn()[0];
  h.level=m.level+8;assert.equal(earn(h,m).xp,3450);
  h.level=m.level+12;assert.equal(earn(h,m).xp,0);assert.equal(h.col,144);
});

test('old saves retain their progress and a first kill pays for a potion',()=>{
  const old={level:57,xp:900,col:0,kills:6,str:1,agi:2};
  const st=playerStats(JSON.stringify(old));
  assert.deepEqual(st,{...old,bag:{potion:0,bracer:0,vest:0,boots:0}});
  assert.equal(purchase(st,'potion'),false);
  earn(st,spawn()[0]);
  assert.equal(purchase(st,'potion'),true);
  assert.equal(st.col,22);
  assert.equal(st.bag.potion,1);
  assert.equal(purchase(st,'potion'),false);
  assert.equal(purchase(st,'unknown'),false);
  assert.deepEqual(playerStats(JSON.stringify(st)),st);
  const damaged=playerStats(JSON.stringify({...st,bag:{potion:-1,vest:2,bracer:1,boots:'1'}}));
  assert.deepEqual(damaged.bag,{potion:0,bracer:1,vest:0,boots:0});
  assert.equal(damaged.col,22);
});

test('potion cap, capped healing and no consumption at full HP or on defeat',()=>{
  const h=createHunt(),st=h.stats;
  st.col=500;
  for(let i=0;i<9;i++)assert.ok(purchase(st,'potion'));
  assert.equal(purchase(st,'potion'),false);assert.equal(st.col,50);
  assert.equal(drink(h),0);h.hp=0;assert.equal(drink(h),0);
  assert.equal(st.bag.potion,9);
  h.hp=50;assert.equal(drink(h),40);assert.equal(drink(h),10);
  assert.equal(h.hp,100);assert.equal(st.bag.potion,7);
  st.bag.potion=0;h.hp=1;assert.equal(drink(h),0);assert.equal(h.hp,1);
});

test('owned gear persists, cannot be purchased twice and affects field hits, defence and travel',()=>{
  const st=playerStats();st.col=3000;
  for(const key of ['bracer','vest','boots']){
    assert.ok(purchase(st,key));
    assert.equal(purchase(st,key),false);
  }
  assert.equal(st.col,160);
  const equipped=playerStats(JSON.stringify(st));
  assert.equal(moveBonus(equipped),1.1);assert.equal(speedBonus(equipped),1);
  function exchange(stats){
    const h=createHunt(stats),p=start();
    assert.ok(request(h,p,false));
    const events=run(h,p,4);
    return ['hit','hurt'].map(type=>events.find(e=>e.type===type).amount);
  }
  const [hit,hurt]=exchange(playerStats());
  assert.deepEqual(exchange(equipped),[hit+4,hurt-2]);
});

test('kobold hears within eight metres and rushes the last known position',()=>{
  for(const dodge of [false,true]){
    const h=createHunt(),m=h.mobs[1];h.mobs=[m];const p={x:m.x,s:m.s-6};
    run(h,p,.6);assert.ok(m.dash&&m.charge>0);
    if(dodge)p.x+=4;
    run(h,p,1);assert.equal(h.hp,dodge?100:84);
  }
});
test('a single visible pickup accompanies each immediate reward',()=>{
  const h=createHunt(),m=h.mobs[0];m.hp=1;const p=start();
  request(h,p,false,'slash',true);run(h,p,1.2);assert.ok(m.drop>0);
  run(h,p,2);assert.equal(m.drop,0);assert.equal(h.stats.col,72);
});

import {simulateCol} from './simulate-col.mjs';

test('an old inventory stays equipped even with less than the new gear prices',()=>{
  const saved=playerStats();
  saved.col=12;
  Object.assign(saved.bag,{vest:1,boots:1});
  const loaded=playerStats(JSON.stringify(saved));
  assert.deepEqual(loaded,saved);
  assert.equal(purchase(loaded,'boots'),false);
  assert.equal(loaded.col,12);
});

test('the outdoor route affords a bracer before the lever and boots on the way to the tower',()=>{
  const a=simulateCol('route',300);
  assert.ok(a.purchaseAt.bracer<a.lever&&a.lever<a.purchaseAt.boots&&a.purchaseAt.boots<a.tower);
  assert.ok(a.net===a.balance+a.gearCost&&a.deaths===0);
});
