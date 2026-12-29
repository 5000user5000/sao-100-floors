import test from 'node:test';
import assert from 'node:assert/strict';
import {createHunt,playerStats} from '../../../docs/demos/floor-040/hunt.mjs';
import {swordPhase,encounter,step,input,landings,onWalk,stairMove,stairTarget,threatened,gap,pillars}
  from '../../../docs/demos/floor-040/encounter.mjs';

test('injured players carry their level-based HP through both rooms and crystal healing',()=>{
  const health=createHunt(playerStats());
  health.stats.level=59;
  health.hp=123;
  const guard=encounter(true,'',350,health);
  assert.deepEqual([guard.hero.hp,guard.hero.max],[123,130]);
  assert.equal(guard.enemy.max,100);
  for(let i=0;i<100&&guard.hero.hp===123;i++)step(guard,.08);
  assert.equal(health.hp,110);
  const boss=encounter(false,'',350,health);
  assert.deepEqual([boss.hero.hp,boss.hero.max],[110,130]);
  assert.equal(boss.enemy.max,7500);
  assert.ok(input(boss,'heal'));
  assert.equal(health.hp,130);
  assert.equal(boss.hero.hp,130);
  assert.equal(boss.hero.potions,1);
});

test('a crystal heals at most 42 HP even when the player has over 100 max HP',()=>{
  const health={hp:62,max:140};
  const f=encounter(false,'',350,health);
  assert.ok(input(f,'heal'));
  assert.equal(health.hp,104);
  assert.equal(f.hero.max,140);
});

test('two stairs rise six metres and meet only at the turns',()=>{
  const p={x:-12,z:12,y:0};
  for(const [i,[x,z]] of landings.entries()){
    const dx=(x-p.x)/96,dz=(z-p.z)/96;
    for(let n=0;n<96;n++)stairMove(p,dx,dz);
    assert.ok(gap(p,{x,z})<1e-8);assert.equal(p.y,[0,3,3,6,6,6][i]);
  }
  const side={x:-12,z:8};
  for(let n=0;n<50;n++)stairMove(side,.25,0);
  assert.equal(side.x,-9.5);
});

test('cell rows block direct shortcuts between catwalks',()=>{
  assert.ok(!onWalk(1,12));
  assert.ok(!onWalk(12,2));
  assert.ok(onWalk(1,-7));
  assert.ok(onWalk(12,-20));
});

test('guidance reaches the door from every gallery and inside edge',()=>{
  for(let x=-14.5;x<=14.5;x+=.5)for(let z=-22.5;z<=14.5;z+=.5){
    const p={x,z};
    if(!onWalk(x,z))continue;
    const door={x:12,z:-20};
    for(let n=0;n<200&&gap(p,door)>.25;n++){
      const [tx,tz]=landings[stairTarget(p)];
      const k=Math.min(1,.594/Math.hypot(tx-p.x,tz-p.z));
      stairMove(p,(tx-p.x)*k,(tz-p.z)*k);
    }
    assert.ok(gap(p,door)<=.25,`guide stuck from ${x},${z}`);
  }
});

function windup(){
  const f=encounter();
  f.hero.z=0;
  step(f,.02);
  assert.equal(f.enemy.mode,'wind');
  return f;
}

test('a combo lands three times, then only switch can interrupt recovery',()=>{
  const f=windup();
  assert.ok(input(f,'combo'));
  step(f,.93);
  assert.equal(f.enemy.hp,7434);
  for(const key of ['slash','combo','roll'])assert.equal(input(f,key),false);
  assert.ok(input(f,'swap'));
  assert.equal(input(f,'swap'),false);
  step(f,.6);
  assert.equal(f.hero.hp,100);
  assert.equal(f.enemy.hp,7418);
  assert.equal(f.enemy.mode,'rest');
  step(f,.2);
  assert.ok(input(f,'slash'));
  step(f,.3);
  assert.equal(f.enemy.hp,7397);
});

test('the sweep respects its locked angle and a timed roll',()=>{
  const idle=windup(),roll=windup();
  assert.ok(threatened(idle));
  step(idle,1.5);
  assert.equal(idle.hero.hp,80);
  step(roll,1.14);
  assert.ok(input(roll,'roll',{x:0,z:-1}));
  step(roll,.35);
  assert.equal(roll.hero.hp,100);
  assert.equal(roll.evades,1);
  roll.hero.z=roll.enemy.z-2;
  assert.equal(threatened(roll),false);
});

test('a pillar blocks the swing and the boss can walk around it',()=>{
  const f=encounter();
  Object.assign(f.hero,{x:11,z:2});
  Object.assign(f.enemy,{x:11,z:-3});
  assert.equal(threatened(f),false);
  f.hero.z=5;
  for(let i=0;i<150&&f.enemy.mode==='chase';i++){
    step(f,.025);
    assert.ok(pillars.every(p=>gap(f.enemy,p)>2));
  }
  assert.equal(f.enemy.mode,'wind');
  assert.ok(threatened(f));
});

test('phase two follows a sweep, phase three alternates',()=>{
  for(const [hp,phase] of [[4510,2],[2260,3]]){
    const f=encounter();
    f.hero.z=-1;f.enemy.hp=hp;
    input(f,'slash');step(f,.3);
    assert.equal(f.enemy.phase,phase);
    // Let the attack begun in the old phase finish before checking the new pattern.
    step(f,f.enemy.left+.02);
    assert.equal(f.enemy.mode,'rest');
    f.hero.hp=100;
    for(const follow of phase===2?[true,true]:[false,true]){
      f.hero.z=f.enemy.z+3;
      step(f,f.enemy.left+.04);
      assert.equal(f.enemy.mode,'wind');
      assert.equal(f.enemy.follow,follow);
      step(f,f.enemy.left+.02);
      assert.equal(f.enemy.mode,follow?'turn':'rest');
      if(follow){
        step(f,.95);
        assert.equal(f.enemy.mode,'rest');
      }
    }
  }
});

test('crystals respect maximum HP, cooldown, and the two-use limit',()=>{
  const f=encounter();
  assert.equal(input(f,'heal'),false);
  f.hero.hp=80;
  assert.ok(input(f,'heal'));
  assert.equal(f.hero.hp,100);
  f.hero.hp=30;step(f,.5);
  assert.equal(input(f,'heal'),false);
  step(f,2.6);
  const before=f.hero.hp;
  assert.ok(input(f,'heal'));
  assert.equal(f.hero.hp,before+42);
  step(f,3.1);
  assert.equal(f.hero.potions,0);
  assert.equal(input(f,'heal'),false);
});

test('both encounters stop on victory or loss and retry is a fresh fight',()=>{
  for(const guard of [false,true]){
    const f=encounter(guard);
    step(f,60);
    assert.equal(f.result,'loss');
    assert.equal(input(f,'heal'),false);
    const retry=encounter(guard);
    assert.equal(retry.enemy.hp,guard?100:7500);
    assert.equal(retry.hero.hp,100);
    retry.enemy.hp=10;
    retry.hero.z=retry.enemy.z+2.5;
    input(retry,'slash');step(retry,.4);
    assert.equal(retry.result,'win');
    const elapsed=retry.clock;
    step(retry,10);
    assert.equal(retry.clock,elapsed);
  }
});

test('sword skills use an equipped slot, proficiency and recovery, without another timer',()=>{
  const f=encounter(false,'',349);
  f.hero.z=0;
  assert.equal(input(f,'combo'),false);
  f.hero.slots=[];
  assert.equal(input(f,'slash'),false);
  f.hero.slots=['straight_sword'];
  assert.ok(input(f,'slash'));
  step(f,.55);
  assert.equal(f.hero.proficiency,350);
  assert.ok(input(f,'combo'));
  assert.equal(swordPhase(f.hero),'預備');
  step(f,.29);
  assert.equal(swordPhase(f.hero),'連擊中');
  step(f,.55);
  assert.equal(swordPhase(f.hero),'硬直');
  assert.equal(input(f,'combo'),false);
  step(f,.81);
  assert.ok(input(f,'combo'));
  const max=encounter(false,'',1000);
  max.hero.z=0;input(max,'combo');step(max,1);
  assert.equal(max.hero.proficiency,1000);
});

test('a timed parry interrupts pursuit but an early parry fails',()=>{
  for(const late of [true,false]){
    const f=windup();
    f.enemy.follow=true;
    step(f,f.enemy.left-(late?.18:.40));
    assert.ok(input(f,'parry'));
    step(f,.41);
    assert.equal(f.hero.hp,late?100:80);
    assert.equal(f.enemy.mode,late?'rest':'turn');
    assert.equal(f.events.some(e=>e.type==='deflect'),late);
  }
});

test('a pillar catches the strike, cancels its follow-up and exposes the core',()=>{
  const f=windup();
  Object.assign(f.enemy,{x:11,z:-2.5,yaw:0,follow:true});
  Object.assign(f.hero,{x:11,z:2});
  step(f,f.enemy.left+.01);
  assert.equal(f.enemy.mode,'rest');
  assert.ok(f.enemy.left>2);
  assert.equal(f.hero.hp,100);
  assert.ok(f.events.some(e=>e.type==='stagger'));
});

test('win event credits the killing blow exactly once',()=>{
  for(const owner of ['player','ally']){
    const f=windup();f.enemy.hp=1;
    input(f,owner==='player'?'slash':'swap');step(f,2);
    assert.deepEqual(f.events.filter(x=>x.type==='win').map(x=>x.lastAttack),[owner]);
  }
});

test('120 degree sword arc samples each contact, even with assistance on',()=>{
  for(const [degrees,hit] of [[180,false],[91,false],[61,false],[52,true],[0,true]]){
    const f=windup();f.hero.z=-1;f.hero.yaw=Math.PI+degrees*Math.PI/180;
    input(f,'slash');step(f,.3);assert.equal(f.enemy.hp<f.enemy.max,hit);
  }
  const f=windup();f.hero.aimAssist=false;input(f,'slash');step(f,.3);
  assert.equal(f.enemy.hp,f.enemy.max);
});

test('hitstop leaves the encounter clock and input timers running',()=>{
  const f=windup();input(f,'combo');step(f,.27);assert.ok(f.hitstop>0&&f.shake>0);
  step(f,.13);assert.ok(Math.abs(f.clock-.42)<1e-7);assert.equal(f.hitstop,0);
});

test('stamina spending, exhaustion, stationary and defensive recovery',()=>{
  for(const [key,cost] of [['combo',36],['roll',28],['parry',20]]){
    const f=encounter();f.hero.stamina=cost-1;assert.ok(!input(f,key));
    f.hero.stamina=cost;input(f,key);assert.equal(f.hero.stamina,0);assert.equal(f.hero.fatigue,.55);
  }
  const f=encounter();f.hero.stamina=0;step(f,.5);assert.ok(Math.abs(f.hero.stamina-9)<1e-6);
  input(f,'swap');step(f,.5);assert.ok(Math.abs(f.hero.stamina-21)<1e-6);
});

test('two parries open a three second window with one execution',()=>{
  const f=windup();f.hero.z=-1;
  for(let i=0;i<2;i++){
    Object.assign(f.enemy,{mode:'wind',left:.1});input(f,'parry');step(f,.26);
  }
  assert.equal(f.enemy.mode,'down');assert.equal(f.enemy.duration,3);
  input(f,'slash');step(f,.6);input(f,'slash');step(f,.6);
  assert.equal(f.events.filter(x=>x.type==='execute').length,1);
  assert.equal(f.enemy.max-f.enemy.hp,165);
});

import {attacks} from '../../../docs/demos/floor-040/encounter.mjs';
for(const [mode,skill] of Object.entries(attacks)){
  for(const response of ['hit','roll','parry','swap'])test(mode+' / '+response,()=>{
    const f=windup();assert.equal(pillars.length,12);assert.ok(skill.wind>=.6);
    Object.assign(f.enemy,{mode,left:.19,duration:skill.wind,cells:[{x:0,z:0}]});
    if(response==='swap')Object.assign(f.ally,{x:0,z:-2});
    if(response!=='hit')assert.ok(input(f,response));
    step(f,.25);assert.equal(f.hero.hp,response==='hit'?100-skill.power:100);
    assert.ok(f.events.some(x=>x.type===({hit:'hurt',parry:'deflect',roll:'avoid',swap:'counter'})[response]));
  });
}
test('a chain caught by a column exposes the boss',()=>{
  const f=windup();Object.assign(f.enemy,{x:11,z:-4,mode:'chain',left:.01});
  step(f,.02);assert.equal(f.enemy.duration,2.6);
});

test('ally can draw aggro, fall and be rescued nearby',()=>{
  const f=windup();f.ally.hp=5;input(f,'swap');step(f,.2);assert.equal(f.enemy.target,'ally');
  step(f,1.3);assert.equal(f.ally.hp,0);f.hero.z=8;assert.ok(!input(f,'swap'));
  f.hero.z=f.ally.z;assert.ok(input(f,'swap'));assert.equal(f.ally.hp,45);
});
test('autonomous ally damage is capped to eight per three seconds',()=>{
  const f=windup();step(f,5.8);assert.equal(f.events.filter(x=>x.type==='assist').length,1);
});

import {simulate} from './simulate-battle.mjs';
test('timed play succeeds within three to six minutes, rushing fails',()=>{
  const win=simulate(true);
  assert.equal(win.result,'win');assert.ok(win.time>=180&&win.time<=360);
  assert.equal(simulate(false).result,'loss');
});

test('each phase mixes its own special attacks after two opening sweeps',()=>{
  for(const [phase,round,expected] of [[1,3,'stomp'],[2,4,'chain'],[3,3,'cave']]){
    const f=encounter();f.hero.z=-1;Object.assign(f.enemy,{phase,round:round-1});
    step(f,.02);assert.equal(f.enemy.mode,expected);assert.ok(f.enemy.left>.6);
    if(phase===3)assert.equal(f.enemy.cells.length,5);
  }
});
