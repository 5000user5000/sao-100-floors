// F040 co-creation | AI assisted
import * as T from 'three';
import {showHealth} from './hud.js';
import {mountShop} from './shop-ui.js';
import {allocate,closest,createHunt,distance,playerStats,points,request,required,saveKey,tickHunt} from './hunt.mjs';
import {fieldY,gate} from './jaileum.mjs';
import {beast} from './figures.js';

const $=id=>document.getElementById(id);
const fmt=n=>n.toLocaleString('en-US');
function label(id,value){
  if($(id).textContent!==value)$(id).textContent=value;
}
export function hunting(scene,cursor,score){
  let raw;
  try{raw=localStorage.getItem(saveKey)}catch{}
  const h=createHunt(playerStats(raw)),st=h.stats;
  const moods=['增加野外傷害','提升野外跑速與攻擊速度'];
  function store(){
    try{localStorage.setItem(saveKey,JSON.stringify(st));$('saveWarning').hidden=true;return true}
    catch{$('saveWarning').hidden=false;return false}
  }
  function stats(){
    label('lv','LV. '+st.level);label('charLv','LV. '+st.level);
    const ratio=st.xp/required(st.level);
    label('xpText',(100*ratio).toFixed(1)+'%');
    $('xpBar').style.width=(100*ratio)+'%';
    label('cash',fmt(st.col)+' Col');
    $('quickHeal').hidden=!st.bag.potion;
    label('doseCount','×'+st.bag.potion);
    label('xpDetail',fmt(st.xp)+' / '+fmt(required(st.level)));
    label('balance',fmt(st.col)+' Col');label('kills',fmt(st.kills)+' 隻');
    label('points','可用點數 '+points(st));
    for(const [i,key] of ['str','agi'].entries()){
      const b=$(key);b.disabled=!points(st);b.title=moods[i];
      b.textContent=(i?'敏捷 AGI':'力量 STR')+'  '+st[key]+'　＋';
    }
  }
  for(const key of ['str','agi'])$(key).onclick=()=>{if(allocate(st,key)){store();stats()}};
  stats();
  const shop=mountShop(h,()=>{
    stats();showHealth(h);
    if(score.ctx&&score.on){
      score.tone(score.ctx.currentTime,74,.045,.13,'bell');
      score.tone(score.ctx.currentTime+.08,81,.04,.19,'bell');
    }
    return store();
  });
  for(const m of h.mobs){
    m.coin=new T.Mesh(new T.CylinderGeometry(.16,.16,.042,12),new T.MeshStandardMaterial({color:0xffc53d,emissive:0xb66c12,metalness:.6}));
    scene.add(m.coin);m.coin.visible=false;
    m.r=beast(m.index===2?'kobold':'slime');scene.add(m.r.root);
    m.tip=cursor(m.r.root,0xff603e,1.91);
  }
  const ring=new T.Mesh(new T.RingGeometry(.92,.99,48),new T.MeshBasicMaterial({color:0xffbb46,side:T.DoubleSide}));
  ring.rotation.x=-Math.PI/2;scene.add(ring);ring.visible=false;
  const shards=[],shard=new T.OctahedronGeometry(.085);
  const glow=new T.MeshBasicMaterial({color:0x7cefff});
  for(let i=0;i<32;i++){
    const part=new T.Mesh(shard,glow);scene.add(part);part.visible=false;shards.push(part);
  }
  const sweep=new T.Mesh(new T.RingGeometry(1.29,1.39,32,1,-.85,1.7),
    new T.MeshBasicMaterial({color:0xa4faff,side:T.DoubleSide,transparent:true,depthWrite:false}));
  sweep.visible=false;scene.add(sweep);
  const flashes=[];
  let burst=null,lootTimer=0;
  function spark(m,kill,p){
    burst={origin:{x:p.x,s:p.s},x:m.x,y:fieldY(m.x,m.s)+.8,z:-m.s,start:h.clock,kill};
  }
  function floating(n,point,hurt){
    const el=document.createElement('strong');
    el.textContent=(hurt?'−':'')+n;el.className='damage'+(hurt?' taken':'');
    $('huntHUD').append(el);
    flashes.push({el,pos:new T.Vector3(point.x,fieldY(point.x,point.s)+(hurt?1.85:1.5),-point.s),start:h.clock});
  }
  function updateLabels(camera){
    camera.updateMatrixWorld();
    for(let i=flashes.length-1;i>=0;i--){
      const {el,pos,start}=flashes[i],age=(h.clock-start)/.79;
      if(age>=1){el.remove();flashes.splice(i,1);continue}
      const q=pos.clone().project(camera);
      el.hidden=Math.abs(q.z)>1;
      el.style.left=(q.x+1)*50+'%';el.style.top=((1-q.y)*innerHeight/2-age*62)+'px';
      el.style.opacity=Math.min(1,(1-age)*3);
    }
  }
  function clear(){
    for(const f of flashes)f.el.remove();
    flashes.length=0;sweep.visible=false;burst=null;ring.visible=false;
    for(const a of shards)a.visible=false;
    $('loot').hidden=true;lootTimer=0;
  }
  function showRewards(e){
    stats();store();lootTimer=3.2;
    $('loot').hidden=false;
    $('loot').classList.toggle('levelUp',!!e.levels);
    label('lootTitle',e.levels?'LEVEL UP　Lv. '+st.level+'　·　屬性點 +3':e.m.name+'　擊破');
    label('gain','+'+fmt(e.xp)+' EXP　　+'+e.col+' Col');
  }
  function combat(p,locked,dt,moving,held){
    const events=tickHunt(h,p,locked,dt,moving,held);
    for(const e of events){
      if(e.type==='down')return false;
      if(e.type==='kill')showRewards(e);
      if(e.type==='hit'||e.type==='kill')spark(e.m,e.type==='kill',p);
      if(e.amount)floating(e.amount,e.type==='hurt'?p:e.m,e.type==='hurt');
      if(score.ctx&&score.on){
        const notes=e.type==='kill'?(e.levels?[64,71,76,80,83]:[76,83]):[e.type==='hurt'?43:66];
        notes.forEach((n,i)=>score.tone(score.ctx.currentTime+i*.095,n,.052,.21,'bell'));
      }
    }
    if(lootTimer>0&&(lootTimer-=dt)<=0)$('loot').hidden=true;
    return true;
  }
  function render(p,locked,dt,flight){
    const selected=h.target||closest(h,p,locked);
    for(const b of h.mobs){
      const root=b.r.root;
      b.coin.visible=b.drop>0;
      if(b.coin.visible){
        const q=Math.max(0,1-b.drop*1.65);
        b.coin.position.set(b.x+(p.x-b.x)*q,fieldY(b.x,b.s)+.75+Math.sin(b.drop*2.9),-b.s+(b.s-p.s)*q);
        b.coin.rotation.set(1.2,h.clock*6,0);
      }
      root.visible=(!b.wait||b.drop>.65)&&distance(flight||p,b)<23;
      if(!root.visible)continue;
      root.scale.setScalar(b.wait?(b.drop-.65)/.45:1);
      root.rotation.z=b.wait?(1.1-b.drop)*3:b.flash*.61;
      if(b.wait)continue;
      const y=fieldY(b.x,b.s);
      root.position.set(b.x,y,-b.s);
      const turn=b.dir-root.rotation.y;
      root.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*10);
      root.rotation.x=b.flash*1.2-(b.charge?.26*Math.sin(Math.PI*b.charge/.65):0);
      b.r.pose(h.clock+b.phase,h.clock*6+b.phase,b.pace);
      // Lean and lunge visually. Only the simulation can change hit distance.
      if(b.aggro&&b.cool>1.14&&b.cool<=1.45){
        const t=Math.sin(Math.PI*(1.45-b.cool)/.31);
        root.translateZ(.62*t);root.position.y+=.16*t;
      }
      b.tip.visible=!flight;
      b.tip.position.y=(b.index===2?2.04:1.52)+.06*Math.sin(h.clock*3);
    }
    if(burst){
      const age=h.clock-burst.start,life=burst.kill?.64:.24;
      sweep.visible=age<.22;
      if(sweep.visible){
        const o=burst.origin,t=age/.22;
        sweep.position.set(o.x,fieldY(o.x,o.s)+1.18-.49*t,-o.s);
        sweep.rotation.set(-Math.PI/2,0,Math.atan2(-burst.z-o.s,burst.x-o.x)+t-.5);
        sweep.material.opacity=1-t*t;sweep.scale.setScalar(1+.6*t);
      }
      for(const [i,a] of shards.entries()){
        a.visible=age<life&&(burst.kill||i<9);
        if(!a.visible)continue;
        const r=(.35+age*2.45)*(.6+i%4*.16);
        a.position.set(burst.x+r*Math.sin(i*2.4),burst.y+(i%7-3)*.13+age*(1+i%5)-age*age*5,burst.z+r*Math.cos(i*2.4));
        a.rotation.set(i+age*6,age*13,i);a.scale.setScalar(1-age/life);
      }
      if(age>=life)burst=null;
    }
    ring.visible=!!selected&&!flight;
    if(flight)return null;
    showHealth(h);
    $('prey').hidden=!selected;
    $('huntButton').hidden=p.s<=gate;
    $('huntButton').classList.toggle('active',h.auto);
    label('attackText',h.auto?'停止':'攻擊');
    document.body.classList.toggle('targeting',!!selected);
    if(selected){
      const m=selected;
      ring.position.set(m.x,fieldY(m.x,m.s)+.075,-m.s);
      ring.material.color.setHex(m.charge?(document.body.classList.contains('highContrast')?0x85ffff:0xff4127):0xffbb46);
      label('mobName','Lv. '+m.level+'　'+m.name);
      label('mobHP',Math.ceil(m.hp)+' / '+m.max);
      $('mobFill').style.width=m.hp/m.max*100+'%';
      label('mobRange',distance(m,p).toFixed(1)+' m');
      label('mobState',m.dash?'⚠ 衝撞　側移避開':m.charge?'⚠ 即將反擊　移動閃避':h.move?(h.move==='combo'?'三連擊':'短擊'):h.target?'接近中':'J 短擊　／　點怪連打');
      $('mobState').classList.toggle('warn',!!m.charge);
    }
    return selected;
  }
  function pick(ev,camera,p,locked){
    const ray=new T.Raycaster();
    ray.setFromCamera({x:ev.clientX/innerWidth*2-1,y:1-ev.clientY/innerHeight*2},camera);
    let best=null,d=Infinity;
    for(const m of h.mobs){
      if(m.wait||distance(m,p)>15)continue;
      const point=m.r.root.position.clone();point.y+=m.index===2?.94:.66;
      const hit=ray.ray.intersectSphere(new T.Sphere(point,1),new T.Vector3());
      if(hit&&hit.distanceTo(camera.position)<d){best=m;d=hit.distanceTo(camera.position)}
    }
    return request(h,p,locked,'slash',!!best,best);
  }
  return {h,render,combat,updateLabels,clear,pick,shop};
}
