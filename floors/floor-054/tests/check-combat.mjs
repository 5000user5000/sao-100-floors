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
const {machineRoom}=await import(new URL('machinery.js',demo));
const {createBattle}=await import(new URL('combat.js',demo));
function fight(route="raid"){
  const p=new T.Vector3(0,0,.35),g={zone:'boss',stats:{hp_max:13444},hp:13444,p,cool:0};
  const group=new T.Group(),machines=machineRoom(group,'boss');
  const record={hits:[],won:0,calls:0};
  const fx={
    hurt(d){record.hits.push(d);g.hp-=d;return false},
    play(s){if(s==='call')record.calls++},
    mark:noop,number:noop,note:noop,win(){record.won++}
  };
  const battle=createBattle(g,{boss:{group,machines},outside:{group:new T.Group()}},{has:key=>key===route},fx);
  battle.reset();

  let time=0;
  const dt=1/60;
  function tick(seconds=dt){
    for(let i=0;i<Math.round(seconds/dt);i++){
      time+=dt;
      g.cool=Math.max(0,g.cool-dt);
      machines.update(dt,p,[battle.ally]);
      battle.update(time,dt);
    }
  }
  return {p,g,battle,machines,record,tick};
}

function openLane(a,side){
  a.p.set(0,0,.35);
  a.battle.swap();
  assert.equal(a.battle.stage,'yield');
  a.tick(.34);
  a.p.set(side*1.9,0,2);
  a.tick(.74);
  assert.equal(a.battle.stage,'stun');
  a.p.z=-.9;
}
function endPhase(a){
  for(let i=0;i<3;i++){a.battle.strike(true);a.tick(.63)}
}
for(const route of ['raid','teach']){
  test(route+' 回話後須主動讓位，遲退、直退、橫移、提早搶回劍路都會取消',()=>{
    const a=fight(route);
    a.p.set(2,0,2);a.battle.swap();
    assert.equal(a.battle.stage,'ready');
    for(const [x,z,interrupt] of [[0,.35],[0,2.6],[1.92,.35],[2,2,true]]){
      a.p.set(0,0,.35);a.battle.swap();
      assert.match(a.battle.hud.cue,/斜退/);
      a.p.set(x,0,z);
      if(interrupt){
        a.tick(.25);assert.equal(a.battle.stage,'dash');
        a.p.x=.75;a.tick(.15);
      }else a.tick(2.65);
      assert.equal(a.battle.stage,'cancel');
      a.battle.strike(true);assert.equal(a.battle.hud.ratio,1);
      a.tick(1.5);assert.equal(a.battle.stage,'ready');
    }
    assert.equal(a.battle.hud.misses,4);
    openLane(a,-1);
    assert.equal(a.battle.hud.passes,1);
    assert.deepEqual(a.record.hits,[]);
    a.battle.dispose();
  });
  test(route+' 三次獨立換手，重斬不可跨階或重複結算，退場時鎖住南門',async()=>{
    const a=fight(route);
    const {story}=await import(new URL('story.js',demo));
    const main=story({...a.g,battle:a.battle},{has:()=>false},{},{},noop,noop);
    a.p.z=16;
    assert.ok(main.points().some(q=>q.id==='exit'));
    for(let phase=1;phase<=3;phase++){
      openLane(a,phase===2?-1:1);
      assert.equal(a.battle.hud.passes,phase);
      endPhase(a);
      for(let i=0;i<10;i++)a.battle.strike(true);
      if(phase<3){
        assert.equal(a.battle.hud.ratio,(3-phase)/3);
        a.p.z=3;
        const moves=new Set();
        for(let i=0;i<800&&a.battle.stage!=='ready';i++){
          moves.add(a.battle.stage);a.tick();
        }
        assert.deepEqual([...moves],phase===1?['guard','thrust','hook']:['guard','hook','thrust']);
        assert.equal(a.battle.stage,'ready');
      }
    }
    a.p.z=16;assert.deepEqual(main.points(),[]);
    a.tick(6);
    assert.equal(a.record.won,1);
    assert.deepEqual(a.record.hits,[]);
    a.battle.dispose();
  });
}
test('一次預警只命中一次，逾時後正面受刺，橫移可閃，側翼會被短鉤命中',()=>{
  const a=fight();
  openLane(a,1);a.tick(5.7);
  assert.equal(a.battle.stage,'thrust');
  a.p.set(0,0,.35);a.tick(1.48);
  assert.deepEqual(a.record.hits,[]);
  a.tick(.8);assert.deepEqual(a.record.hits,[3250]);
  a.tick(.35);assert.equal(a.battle.stage,'ready');
  openLane(a,-1);endPhase(a);a.tick(6.5);
  assert.deepEqual(a.record.hits,[3250,2700]);
  a.battle.dispose();
});
test('留在側面連續重擊不能自動換手或清場',()=>{
  const a=fight();
  openLane(a,1);
  for(let i=0;i<50;i++){a.battle.strike(true);a.tick(.6)}
  assert.equal(a.battle.hud.ratio,2/3);
  assert.equal(a.record.calls,1);
  assert.equal(a.record.won,0);
  a.battle.dispose();
});
test('左門的門檻有人先停、讓開後右門才開，重置撤銷回呼',()=>{
  const rig=machineRoom(new T.Group(),'tower');
  const f=rig.frames[1],p={x:f.x,z:f.z};
  let n=0;
  assert.ok(f.start(true,()=>n++));
  rig.update(2,p);assert.ok(f.waiting);assert.equal(n,0);
  p.z+=2;
  rig.update(.25,p);assert.ok(f.busy);
  f.reset(false);rig.update(2,p);assert.equal(n,0);
  assert.ok(f.start(true,()=>n++));rig.update(1.6,p);rig.update(2,p);
  assert.equal(n,1);assert.equal(f.north.position.y,4.05);
});
test('舊存檔回訪開梯，不需再選同伴或討伐',async()=>{
  const {story}=await import(new URL('story.js',demo));
  const machines=machineRoom(new T.Group(),'tower');
  const g={zone:'tower',site:{machines},p:{x:0,z:-33}};
  let arrival;
  const ui={say:(a,b,choices)=>choices[0][1]()};
  const main=story(g,{world:{lift:true,brake:true},has:k=>k==='cleared'},ui,{},()=>assert.fail('Unexpected grant'),(...args)=>arrival=args);
  main.points().find(q=>q.id==='bronze').use();
  assert.deepEqual(arrival,['boss','clear']);
});
test('左右柱喊退，離開攻擊範圍才扣住短鉤，斷招仍要交棒破甲',()=>{
  const a=fight();
  for(const side of [-1,1]){
    openLane(a,side);endPhase(a);
    a.p.set(side*3.6,0,-.8);
    for(let i=0;i<310&&a.battle.stage!=='hook';i++)a.tick();
    assert.equal(a.battle.stage,'hook');
    a.p.x*=-1;assert.equal(a.battle.points().length,0);
    a.p.x*=-1;const prompt=a.battle.points()[0];
    assert.equal(prompt.id,'bait');
    prompt.use();a.p.z=2.6;
    a.tick(2);
    assert.equal(a.battle.stage,'caught');
    assert.equal(a.battle.hud.armored,true);
    const ratio=a.battle.hud.ratio;
    a.p.z=-1;a.battle.strike(true);
    assert.equal(a.battle.hud.ratio,ratio);
    a.tick(1.7);assert.equal(a.battle.stage,'ready');
  }
  assert.equal(a.battle.hud.caught,2);
  assert.deepEqual(a.record.hits,[]);
  a.battle.dispose();
});
test('喊退後仍站在柱邊會吃到回身鉤',()=>{
  const a=fight();
  openLane(a,-1);endPhase(a);a.p.set(-3.5,0,-.35);
  a.tick(3.6);a.battle.swap();a.tick(2.1);
  assert.deepEqual(a.record.hits,[2700]);
  assert.equal(a.battle.hud.caught,0);
  a.battle.dispose();
});
test('從金圈和花冠門兩側起步，走到任一列退路最後一個箭頭就能讓位',async()=>{
  const {stepLength,yielded}=await import(new URL('rescue.js',demo));
  for(const x of [-1.85,-1.43,-1.1,0,1.1,1.43,1.85])for(const side of [-1,1]){
    const d=stepLength(x,side);
    assert.ok(yielded({x,z:.35},{x:x+d*side,z:.35+.84*d}));
  }
});
test('左右柱安全邊緣原地喊退，未進紅區不得誘鉤或跳過連刺',()=>{
  const a=fight();
  for(const side of [-1,1]){
    openLane(a,side);endPhase(a);
    a.p.set(side*4.65,0,.8);
    for(let i=0;i<310&&a.battle.stage!=='hook';i++)a.tick();
    assert.equal(a.battle.stage,'hook');
    a.battle.swap();a.tick(2.9);
    assert.equal(a.battle.hud.caught,0);
    assert.deepEqual(a.record.hits,[]);
    assert.equal(a.battle.stage,side===1?'thrust':'ready');
  }
  a.battle.dispose();
});
test('左柱成功誘鉤只延長下一次破甲，同樣晚四秒才出刀可以補完第三次重擊',()=>{
  const hits=[];
  for(const bait of [false,true]){
    const a=fight();
    openLane(a,-1);endPhase(a);
    a.p.set(-3.6,0,-.8);
    while(a.battle.stage==='thrust'||a.battle.stage==='guard')a.tick();
    assert.equal(a.battle.stage,'hook');
    if(bait)a.battle.swap();
    a.p.z=2.6;a.tick(3.8);
    assert.equal(a.battle.stage,'ready');
    openLane(a,-1);
    assert.equal(a.battle.hud.window,bait?6.6:5.6);
    // openLane has already used about .08s. L is sampled at 42% of the .85s clip.
    a.tick(4+.85*.42);
    let count=0;
    for(let i=0;i<3;i++){
      const ratio=a.battle.hud.ratio;
      a.battle.strike(true);
      count+=Number(a.battle.hud.ratio<ratio);
      a.tick(.85);
    }
    hits.push(count);
    assert.equal(a.battle.hud.bonus,0);
    assert.equal(a.battle.hud.phase,bait?3:2);
    a.battle.dispose();
  }
  assert.deepEqual(hits,[2,3]);
});
test('花庭甲收腿後固定衝線，殘柱截線，側移無傷而正面只扣一次',async()=>{
  const {rushLine,charge}=await import(new URL('charge.js',demo));
  const line=rushLine({x:-.9,z:-30},{x:-1,z:-26});
  assert.equal(line.wall,true);
  assert.equal(rushLine({x:-.9,z:-30},{x:3,z:-27}).wall,false);
  assert.ok(line.area.length<4.6);
  const {covers}=await import(new URL('../../shared/ground-warn/ground-warn-core.js',demo));
  for(const p of [{x:-1,z:-26},{x:1,z:-26}]){
    const hits=[];
    const m={rush:{...line,age:0},pos:new T.Vector3(),w:{progress:noop,land:noop,covers:(x,z)=>covers(line.area,x,z)}};
    const fx={hurt:d=>hits.push(d),play:noop,mark:noop,number:noop};
    let status;
    for(let i=0;i<130;i++)status=charge(m,p,1/60,fx);
    assert.equal(status.stun,1);
    assert.deepEqual(hits,p.x<0?[1100]:[]);
  }
});
test('下沉花壇有角色時不升，捷徑存檔可立即通過',()=>{
  const rig=machineRoom(new T.Group(),'tower'),p={x:3,z:-10};
  const blocked=()=>rig.update(1.3,p).some(b=>b.z===-14);
  assert.ok(blocked());rig.openBypass(true);assert.ok(!blocked());
  p.z=-14;rig.openBypass(false);assert.ok(!blocked());
  p.z=-10;assert.ok(blocked());
  rig.openBypass(true,true);assert.ok(rig.bypassOpen);
});

test('花冠門與王房 · 左右和兩位同伴，搶回中線收劍，門前原地重試',async()=>{
  const {story}=await import(new URL('story.js',demo));
  const {laneBlocked}=await import(new URL('rescue.js',demo));
  for(const side of [-1,1])for(const route of ['raid','teach']){
    assert.equal(laneBlocked({x:side*1.15}),false);
    assert.equal(laneBlocked({x:side*1.1499}),true);
    const p=new T.Vector3(),group=new T.Group(),machines=machineRoom(group,'outside');
    const g={p,zone:'outside',site:{group,machines},npcs:Object.fromEntries(['shuo','hemo','baicen','partner','zhou'].map(k=>[k,{root:{position:{x:0,z:0}}}]))};
    const saved=[],main=story(g,{has:k=>k===route||saved.includes(k),world:{}},{note:noop},{play:noop},(key,opts,done)=>{saved.push(key);done?.()},noop);
    const tick=n=>{for(let i=0;i<n;i++){main.update(1/60);machines.update(1/60,p)}};
    main.reset();
    for(const early of [true,false]){
      const a=fight(route);
      p.set(0,0,-46.6);main.points().find(x=>x.id==='arch').use();
      for(const [x,dz] of [[0,0],[1.9,0],[0,1.6]]){
        p.set(x,0,-46.6+dz);tick(180);assert.equal(main.rehearsal,'draw');
      }
      a.battle.swap();
      for(let n=0;n<180;n++){
        const x=side*(early&&n>=15?.75:1.9);
        g.yaw=n*.02;p.set(x,0,-45);a.p.set(x,0,1.95);
        tick(1);a.tick();
      }
      assert.equal(a.battle.hud.misses,Number(early));
      assert.equal(a.battle.hud.passes,Number(!early));
      assert.deepEqual(saved,early?[]:['sample']);
      a.battle.dispose();
    }
    main.reset();assert.equal(main.rehearsal,'done');main.dispose();
  }
});

test('花庭甲 · 3 種步頻 × 5 條路徑，撞柱與接觸時才判傷',async()=>{
  const {rushLine,charge}=await import(new URL('charge.js',demo));
  for(const fps of [30,60,120])for(const mode of ['stay','dodge','after','column','headOn']){
    const wall=mode==='column',x=wall?-1.2:2;
    const m={pos:new T.Vector3(x,0,-30),w:{progress:noop,land:noop}};
    m.rush={...rushLine(m.pos,{x,z:-25}),age:0};
    const hits=[];
    for(let i=0;i<fps*2&&m.rush;i++){
      const t=i/fps;
      const p={x:x+(mode==='dodge'&&t>1.33||mode==='after'&&t<1.73?2:0),z:wall?-23:mode==='headOn'?-25-5*Math.max(0,t-1.26):-25};
      charge(m,p,1/fps,{mark:noop,play:noop,number:noop,hurt:d=>{
        assert.ok(m.pos.distanceTo(new T.Vector3(p.x,0,p.z))<=.811);
        hits.push(d);
      }});
    }
    if(wall)assert.ok(m.pos.z<-25.5);
    assert.deepEqual(hits,['stay','headOn'].includes(mode)?[1100]:[],fps+' '+mode);
  }
});
test('金扉高度與碰撞一致，重新踏進正下降的左門也不會夾人',()=>{
 const rig=machineRoom(new T.Group(),'tower'),f=rig.frames[1],p={x:f.x,z:f.z+2};
 f.start(true);rig.update(.31,p);
 const high=f.lift.position.y;p.z=f.z;rig.update(.5,p);
 assert.equal(f.lift.position.y,high);assert.ok(f.waiting);
 p.z=f.z+2;
 for(let i=0;i<115;i++){
   const boxes=rig.update(1/60,p);
   assert.equal(boxes.some(q=>q.z===-24&&q.x===2.75),f.north.position.y<2.08);
   assert.equal(boxes.some(q=>q.z===-21&&q.x===-3.8),f.lift.position.y<2.08);
 }
 assert.equal(f.wet,true);
});
test('花徑的風只吹動花頭，不移根部，開線前花叢已讓路',async()=>{
  const {meadow}=await import(new URL('flowers.js',demo));
  const group=new T.Group(),update=meadow(group);
  const p=group.children[0].geometry.attributes.position;
  update(0,0,-25);const rest=p.array.slice();
  update(.4,0,-25);
  let roots=0,heads=0;
  for(let i=0;i<p.count;i++){
    if(rest[3*i+1]===Math.fround(.042)){
      roots++;
      assert.equal(p.getX(i),rest[3*i]);assert.equal(p.getZ(i),rest[3*i+2]);
    }else if(p.getX(i)!==rest[3*i])heads++;
  }
  assert.ok(roots>=3*840);assert.ok(heads>roots);
  const game=fight('raid');game.g.zone='outside';game.p.set(-.9,0,-24.25);
  game.tick(.05);
  assert.equal(game.battle.garden,'idle');
  assert.ok(game.battle.chargeAge>0);
  game.battle.dispose();
});

test('由花徑往白尾崖移動，第二隻花庭甲止步，觀景七秒後仍能回去迎戰',()=>{
  for (const z of [-33.06,-33.55,-34.02]){
    const {p,g,battle,tick,record}=fight();
    g.zone='outside';p.set(0,0,z);
    for(let i=0;i<128;i++){p.x+=.075;tick()}
    assert.equal(battle.closest(),null,'觀景台仍被鎖定，鏡頭會回到劍士');
    tick(7);assert.deepEqual(record.hits,[]);
    p.set(2.6,0,-38);tick(2);
    assert.ok(battle.closest());assert.ok(record.hits.includes(950));
  }
});
