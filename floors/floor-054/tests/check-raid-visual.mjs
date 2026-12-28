// ai_assisted: true · human_reviewed: true · MIT
// Geometry and timing probes, no real save. The browser run checks pixels and IndexedDB.
import {register} from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
const demo=new URL('../../../docs/demos/floor-054/',import.meta.url);
const three=new URL('../floor-041/three.module.min.js',demo);
register('data:text/javascript,'+encodeURIComponent(`
  export function resolve(id,c,next){return id==='three'?{url:${JSON.stringify(three.href)},shortCircuit:true}:next(id,c)}
`));
const noop=()=>{};
const canvas={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  createRadialGradient:()=>({addColorStop:noop}),putImageData:noop,fillRect:noop};
globalThis.document={createElement:()=>({getContext:()=>canvas})};
globalThis.location={search:''};
const T=await import('three');
const {createBattle}=await import(new URL('combat.js',demo));

function arena(size,route,hz=60){
  const group=new T.Group(),p=new T.Vector3(0,0,.35),hits=[];
  const g={zone:'boss',stats:{hp_max:13444},hp:13444,p};
  let t=0;
  const fx={play:noop,note:noop,mark:noop,number:noop,win:noop,hurt(d){g.hp-=d;hits.push([t,d])}};
  const b=createBattle(g,{boss:{group},outside:{group:new T.Group()}},
    {has:k=>k===route,world:{raidSize:size}},fx);
  b.reset();
  function step(n=1){for(let i=0;i<n;i++)b.update(t+=1/hz,1/hz)}
  function until(stage){
    for(let i=0;i<14*hz&&b.stage!==stage;i++)step();
    assert.equal(b.stage,stage);
    return t;
  }
  function impact(move,drawnAway=false){
    const start=until(move);
    const h=b.hud.raid,old=h.lastHit,locked=h.lockedId;
    const hp=g.hp;
    const warning=group.getObjectByName('ground-warn');
    const expected=move==='hook'?1.96:1.68;
    if(drawnAway)assert.ok(locked>0);
    while(b.hud.raid.lastHit===old){
      assert.equal(b.hud.raid.lockedId,locked);
      assert.equal(b.hud.raid.aim,h.aim);
      assert.equal(g.hp,hp);
      assert.equal(warning.visible,true);
      assert.ok(Math.abs(warning.rotation.y+Math.PI/2-h.aim)<1e-7);
      assert.ok(Math.abs(warning.material.uniforms.uProgress.value-(t-start)/expected)<1e-6);
      assert.ok(t-start<3);
      step();
    }
    const hit=b.hud.raid.lastHit;
    assert.equal(warning.material.uniforms.uProgress.value,1);
    assert.equal(hit.serial,(old?.serial??0)+1);
    assert.ok(t-start>=expected-1e-6&&t-start<=expected+1/hz+1e-6);
    assert.equal(hit.move,move);assert.equal(hit.id,locked);
    assert.equal(hit.loss,hp-g.hp);assert.equal(hit.aim,h.aim);
    if(drawnAway){
      assert.ok(hit.allies.some(m=>m.id===locked&&m.loss===2015));
      assert.equal(hit.loss,0);
    }else assert.equal(hit.loss,move==='hook'?2700:3250);
    const blade=group.getObjectByName(move==='hook'?'hook blade':'lance');
    assert.ok(blade.userData.weapon,'keep the weapon out of the camera fade');
    const end=move==='hook'?new T.Vector3(-.37,1.72,0):new T.Vector3(0,5.28,0);
    blade.localToWorld(end);
    const reach=move==='hook'?5.6:8;
    const error=Math.hypot(end.x-reach*Math.sin(h.aim),end.z+4-reach*Math.cos(h.aim));
    assert.ok(error<=.08,move+' endpoint off by '+error+' m');
    assert.ok(end.y>.92&&end.y<1.73);
    return {elapsed:t-start,error};
  }
  return {step,until,impact,group,b,p,hits};
}

for(const hz of [30,60,120])test('王街 '+hz+' Hz 鎖定、武器觸及標示終點、紅區和扣血在同一步',ctx=>{
  const {step,until,impact,group,b,p,hits}=arena(2,'raid',hz);
  try{
    b.swap();step(hz/3);p.set(2,0,2);until('stun');
    p.set(0,0,-1);b.strike(true);b.strike(true);b.strike(false);
    const thrust=impact('thrust');
    const hook=impact('hook');
    ctx.diagnostic(JSON.stringify({thrust,hook}));
    until('ready');
    assert.equal(group.getObjectByName('hook blade').position.length(),0);
    assert.deepEqual(hits.map(e=>e[1]),[3250,2700]);
  }finally{b.dispose()}
});

for(const size of [2,6,36]){
  test(size+' 人救援接槍時，轉向後的落點仍與已鎖定的地面預警相符',()=>{
    const {b,p,until,step,impact}=arena(size,'teach');
    try{
      b.swap();step(20);p.set(1.9,0,2);until('stun');
      p.set(0,0,-1);b.strike(true);b.strike(true);b.strike(false);
      p.set(0,0,5.2);b.recover();impact('thrust',true);
      assert.ok(b.hud.raid.retreating>0);
      if(size===36)assert.ok(b.hud.raid.escorting>0);
    }finally{b.dispose()}
  });
}

for(const route of ['raid','teach'])for(const size of [2,6,36]){
  test(size+' 人 '+route+' 接手前讓出主角輪廓，堵線先停步再退，讓路一次只破甲一次',()=>{
    const {p,b,step,until,group}=arena(size,route);
    try{
      for(const side of [-1,1]){
        p.set(0,0,.35);b.swap();step(22);
        assert.equal(b.stage,'yield');
        assert.ok(Math.abs(b.ally.x-p.x)>.75,'companion must be visible beside the player');
        const lane=group.getObjectByName('Aster · sword lane');
        assert.ok(lane?.visible);
        p.set(2*side,0,2);step(13);
        assert.equal(b.stage,'dash');
        p.x=0;step();
        const stopped=b.ally.clone();
        assert.equal(b.stage,'cancel');step(9);
        assert.ok(stopped.distanceTo(b.ally)<.02,'brake before falling back');
        assert.equal(b.hud.passes,0);until('ready');
        assert.equal(lane.visible,false);
      }
      p.set(0,0,.35);b.swap();step(17);p.set(1.9,0,2);until('stun');step(5);
      assert.equal(b.hud.passes,1);
      assert.equal(b.hud.misses,2);
    }finally{b.dispose()}
  });
}
