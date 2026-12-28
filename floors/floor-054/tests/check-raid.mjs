// AI-assisted · human_reviewed: true
// Unit tests use the Demo's own Three.js, ground warnings and combat. In place of
// rendering, Canvas texture writes are discarded. Actions, coordinates and HP
// are supplied directly, so these are independent of browser acceptance.
import {register} from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
const demo=new URL('../../../docs/demos/floor-054/',import.meta.url);
const three=new URL('../floor-041/three.module.min.js',demo);
register('data:text/javascript,'+encodeURIComponent(`
  export function resolve(id,ctx,next){
    return id==='three'?{url:${JSON.stringify(three.href)},shortCircuit:true}:next(id,ctx);
  }
`));
const noop=()=>{};
const canvas={
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createRadialGradient:()=>({addColorStop:noop}),putImageData:noop,fillRect:noop,
};
globalThis.document={createElement:()=>({getContext:()=>canvas})};
globalThis.location={search:''};
const T=await import('three');
const {createBattle}=await import(new URL('combat.js',demo));
const {createRaid}=await import(new URL('raid.js',demo));

function fight(size,route='raid',low=true){
  const p=new T.Vector3(0,0,.35),g={zone:'boss',stats:{hp_max:10000},hp:10000,p,raidLow:low};
  const group=new T.Group(),record={hits:[],wins:[],wipes:0};
  const fx={note:noop,play:noop,number:noop,mark:noop,
    hurt(d){record.hits.push(d);g.hp-=d},
    win(o){record.wins.push(o)},wipe(){record.wipes++},
  };
  const b=createBattle(g,{boss:{group},outside:{group:new T.Group()}},{has:k=>k===route,world:{raidSize:size}},fx);
  b.reset();
  let t=0;
  function tick(seconds=1/60){
    for(let i=0;i<Math.round(seconds*60);i++) b.update(t+=1/60,1/60);
  }
  function wait(stage){
    for(let i=0;i<670&&b.stage!==stage;i++)tick();
    assert.equal(b.stage,stage);
  }
  function open(){
    p.set(0,0,.35);b.swap();tick(.3);
    p.set(1.9,0,2);tick(.74);
    assert.equal(b.stage,'stun');p.z=-.9;
  }
  function finish(assist=false){
    if(assist){
      tick(.28);b.strike(true);tick(.85);b.strike(true);tick(.57);
    }else{
      tick(.13);b.strike(false);tick(.48);b.strike(false);tick(.63);b.strike(true);
    }
    p.set(0,0,5.2);
  }
  return {p,g,b,group,record,tick,wait,open,finish,hud:()=>b.hud.raid};
}

for(const size of [2,6,36]){
  test(size+' 人 狀態線與硬直分離，救援不會自動破甲，回到中線照樣收劍',()=>{
    const {g,p,b,tick,hud}=fight(size);
    g.hp=4600;tick();assert.equal(hud().alive,size);assert.equal(hud().saves,0);
    g.hp=4500;tick();assert.equal(hud().saves,0);
    g.hp=4400;tick();assert.equal(hud().saves,1);
    tick(2);assert.equal(hud().heals,1);assert.equal(g.hp,6900);
    assert.equal(b.stage,'ready');assert.equal(b.hud.ratio,1);
    b.reset();g.hp=10000;b.recover();tick(.3);
    assert.equal(hud().saves,1);assert.equal(hud().heals,0);
    b.swap();p.set(-2,0,2);tick(.2);assert.equal(b.stage,'dash');
    p.x=.5;tick();assert.equal(b.stage,'cancel');
    tick(2);assert.equal(b.hud.passes,0);assert.equal(b.hud.ratio,1);
    b.dispose();
  });
  test(size+' 人 預警前硬直，救援者真的成為目標、受擊和撤離',()=>{
    const {g,p,b,group,tick,hud,wait,open,finish,record}=fight(size);
    open();finish();b.recover();wait('thrust');
    const {lockedId,aim}=hud();
    assert.ok(lockedId>0);assert.ok(Math.abs(aim)>.12);
    const party=group.getObjectByName('F054 · Vale Companies');
    const marker=party.children.at(-1);
    assert.ok(marker.visible);const before=marker.position.clone();
    tick(1.65);assert.deepEqual(hud().victims,[]);
    tick(.05);assert.ok(hud().victims.includes(lockedId));
    assert.equal(hud().lastHit.id,lockedId);assert.equal(hud().lastHit.loss,0);
    assert.equal(hud().lastHit.allies.find(m=>m.id===lockedId).loss,2015);
    assert.ok(hud().retreating>0);
    if(size===2)assert.equal(hud().partnerHp,85);
    if(size===36)assert.ok(hud().escorting>0);
    tick(.3);assert.ok(marker.position.distanceTo(before)>.75);
    assert.equal(g.hp,10000);assert.deepEqual(record.hits,[]);
    b.dispose();
  });
  test(size+' 人 預警後才救援，本招固定且禁止在紅區內補血',()=>{
    const {g,p,b,tick,hud,wait,open,finish,record}=fight(size);
    open();finish();p.set(0,0,.35);b.crystal();wait('thrust');
    assert.equal(hud().lockedId,0);
    const aim=hud().aim;
    g.hp=7000;b.recover();tick(1.53);
    assert.equal(hud().saves,1);assert.equal(hud().lockedId,0);assert.equal(hud().aim,aim);
    assert.equal(hud().heals,0);assert.equal(g.hp,7000);
    tick(.19);assert.deepEqual(record.hits,[3250]);
    assert.equal(hud().lastHit.loss,3250);assert.ok(hud().lastHit.exposed);
    p.z=5;tick(.82);assert.equal(hud().heals,1);assert.equal(g.hp,6250);
    assert.deepEqual(record.hits,[3250]);
    b.dispose();
  });
  for(const route of ['raid','teach'])for(const assist of size>2?[false,true]:[false]){
    test(size+' 人 '+route+' 普通換手三次 '+(assist?'隊友':'玩家')+'尾刀只結算一次',()=>{
      const {b,record,tick,open,finish,wait,hud}=fight(size,route);
      for(let phase=1;phase<=3;phase++){
        wait('ready');open();assert.equal(b.hud.phase,phase);
        assert.equal(b.hud.window,5.6);
        if(size===36)assert.equal(hud().team,phase%2?1:2);
        finish(assist);
      }
      tick(2.5);assert.equal(record.wins.length,1);
      const o=record.wins[0];
      assert.equal(o.playerLast,!assist);assert.equal(o.size,size);
      assert.equal(o.playerDamage+o.aiDamage,25200);
      assert.equal(o.aiDamage,assist?240:0);
      assert.equal(o.exp,assist?1981:2300);
      assert.equal(record.wipes,0);assert.deepEqual(record.hits,[]);
      b.dispose();
    });
  }
}

test('36 人 降低遠隊動作更新率前後，鎖定、地上紅區、受擊、誘鉤、貢獻相同',()=>{
  function replay(low){
    const {p,b,record,tick,open,finish,wait,hud}=fight(36,'teach',low),trace=[];
    open();finish(true);b.recover();wait('thrust');
    trace.push(hud());tick(1.7);trace.push(hud());
    for(const side of [-1,1]){
      wait('hook');trace.push(hud());
      p.set(side*3.6,0,-.8);b.swap();assert.match(b.hud.cue, /退到紅區外/);p.z=3.5;tick(2);
      assert.equal(b.stage,'caught');trace.push(hud());
      wait('ready');open();assert.equal(b.hud.window,side<0?6.6:5.6);
      finish(true);
    }
    tick(2.4);assert.equal(record.wins.length,1);b.dispose();
    return {trace,record};
  }
  assert.deepEqual(replay(true),replay(false));
});

test('36 人 全員撤離只觸發一次失敗，重試重置陣容和補給',()=>{
  const p=new T.Vector3(),g={p,hp:13444,stats:{hp_max:13444}};
  let n=0;
  const r=createRaid(new T.Group(),g,{wipe(){n++},play:noop,note:noop},new T.Vector3(0,0,-4),()=> 'Oak');
  r.reset(36,new T.Vector3());r.recover();r.tally(null,140);
  for(let i=0;i<2;i++)r.damageCohort({covers:()=>true},18000);
  assert.equal(n,1);assert.equal(r.hud().alive,1);
  r.reset(36,new T.Vector3());assert.equal(r.hud().alive,36);
  assert.equal(r.hud().saves,0);assert.equal(r.hud().playerDamage,0);
  assert.equal(r.hud().partnerHp,100);assert.equal(r.hud().team,1);r.dispose();
});

for(const size of [2,6,36]){
  test(size+' 人 第三階段首刺預警中呼救，出第二刺才會換目標',()=>{
    const {p,b,tick,hud,open,finish,wait}=fight(size);
    open();finish();wait('ready');open();finish();wait('hook');
    p.set(0,0,.35);b.crystal();wait('thrust');assert.equal(hud().lockedId,0);
    const aim=hud().aim;
    tick(.1);b.recover();p.set(0,0,5);tick(2.11);
    assert.equal(hud().lockedId,0);assert.equal(hud().aim,aim);
    assert.equal(hud().lastHit.id,0);assert.equal(hud().lastHit.loss,0);
    tick(.26);assert.equal(b.stage,'thrust');assert.ok(hud().lockedId>0);
    const next=hud().lockedId;assert.notEqual(hud().aim,aim);
    tick(1.7);assert.equal(hud().lastHit.id,next);
    assert.ok(hud().victims.includes(next));b.dispose();
  });
}

test('6 人 前鋒倒下保留存活數，後衛接班仍可換手',()=>{
  const p=new T.Vector3(),g={p,hp:13444,stats:{hp_max:13444}};
  const r=createRaid(new T.Group(),g,{wipe:assert.fail,play:noop,note:noop},new T.Vector3(0,0,-4),()=> 'Oak');
  r.reset(6,new T.Vector3(1,0,1));r.damageCohort({covers:(x,z)=>x===1&&z===1},18000,'thrust');
  assert.equal(r.hud().alive,5);assert.ok(!r.ally.down);assert.equal(r.ally.hp,8400);
  assert.equal(r.hud().lastHit.allies[0].hp,0);r.dispose();
});

test('左右柱都扣在露出的柱角，回腰後短鉤接回握柄',async()=>{
  const {createLancer}=await import(new URL('lancer.js',demo));
  const {postStrike}=await import(new URL('post.js',demo));
  const room=new T.Group(),king=createLancer(),chips=postStrike(room);
  room.add(king.root);king.root.position.z=-4;
  for(const side of [-1,1]){
    const post={x:side*4.65,z:-1.08},phase=side<0?2:3;
    king.root.rotation.y=Math.atan2(post.x,2.92);
    king.update(1,1/60,{move:'hook',progress:.7,phase,tether:1});
    chips(post,'caught',.4,king);
    const tip=king.blade.localToWorld(new T.Vector3(-.37,1.72,0));
    assert.ok(tip.distanceTo(new T.Vector3(side*4.24,1.422,-.688))<1e-6);
    assert.ok(king.blade.position.length()>.8);
    chips(post,'ready',0,king);assert.equal(king.blade.position.length(),0);
  }
  king.dispose();chips.dispose();assert.equal(room.children.length,0);
});
