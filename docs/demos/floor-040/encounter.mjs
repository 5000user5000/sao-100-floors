// F040 co-creation | AI assisted
// F040 · original co-op encounter rules. Units: seconds and metres.
import {clamp} from './jaileum.mjs';
// F040 practice preset. Charge, contact frames and recovery replace a second skill timer.
export const arts={
  slash:{label:'短擊',threshold:0,charge:.12,hits:[.2],recovery:.35,damage:15},
  combo:{label:'三連擊',threshold:350,charge:.18,hits:[.25,.52,.83],recovery:.82,damage:22}
};
export function swordPhase(h){
  const art=arts[h.move];
  if(!art)return '';
  return h.age<art.charge?'預備':h.age<art.hits.at(-1)?'連擊中':'硬直';
}
export const landings=[[-12,12],[-12,2],[1,2],[1,-12],[12,-12],[12,-20]];

export const pillars=[-11,11].flatMap(x=>[-10,0,10].map(z=>({x,z}))).concat(
  [-14,14].flatMap(z=>[-6,6].map(x=>({x,z}))),[{x:16,z:0},{x:-16,z:0}]);
export const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const facing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
export const heading=(angle)=>({x:Math.sin(angle),z:Math.cos(angle)});
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const sectorWidth=2.24;
export function stairsHeight(x,z){
  if(x< -5)return 3*Math.floor(18*clamp((9-z)/4,0,1)+.5)/18;
  if(x<6)return 3+3*Math.floor(18*clamp((-1-z)/8,0,1)+.5)/18;
  return 6;
}
export function stairTarget({x,z}){
  if(x< -9.5&&z>2.7)return 1;
  if(x<.3&&z>=-.5)return 2;
  if(x<=3.5&&z> -11.3)return 3;
  if(x<11.3)return 4;
  return 5;
}
export function onWalk(x,z){
  return landings.slice(1).some(([u,v],i)=>{
    const [a,b]=landings[i];
    return x>=a-2.5&&x<=u+2.5&&z>=v-2.5&&z<=b+2.5;
  });
}
export function stairMove(p,dx,dz){
  if(onWalk(p.x+dx,p.z))p.x+=dx;
  if(onWalk(p.x,p.z+dz))p.z+=dz;
  p.y=stairsHeight(p.x,p.z);
}

function unit(x,z,hp){
  return {x,z,hp,max:hp,yaw:0,stride:0,pace:0,flash:0};
}
export function encounter(guard=false,_preset='',proficiency=350,health={hp:100,max:100}){
  // A new arena changes movement and cooldowns, but damage and healing use the same player.
  const hero={
    ...unit(0,guard?1:8,health.max),aimAssist:true,stamina:100,fatigue:0,
    get hp(){return health.hp},
    set hp(value){health.hp=value}
  };
  const enemy=unit(0,guard?-5:-4,guard?100:7500);
  const ally={...unit(-2,hero.z+1,90),next:3,attack:0};
  Object.assign(hero,{yaw:Math.PI,move:'',age:0,hit:0,lock:0,iframe:0,roll:0,
    slots:['straight_sword'],proficiency:clamp(Number.isFinite(proficiency)?Math.trunc(proficiency):350,0,1000),parry:0,rollCD:0,swapCD:0,healCD:0,potions:2,swapTime:5.2});
  Object.assign(enemy,{mode:'chase',posture:0,executed:false,left:0,duration:1,phase:1,round:0,
    radius:guard?4.2:5.5,size:guard?1:1.65,follow:false});
  return {guard,hero,enemy,ally,clock:0,cover:0,switches:0,evades:0,result:'',events:[]};
}
function keepApart(u,other,r){
  const dist=gap(u,other);
  if(dist>=r)return;
  const a=dist===0?0:facing(other,u);
  u.x=other.x+Math.sin(a)*r;
  u.z=other.z+Math.cos(a)*r;
}
function constrain(u,f,r){
  const k=Math.min(1,((f.guard?6.6:19.5)-r)/(Math.hypot(u.x,u.z)||1));
  u.x*=k;u.z*=k;
  if(!f.guard)for(const post of pillars)keepApart(u,post,1+r);
}
function shift(u,dir,d){
  u.x+=dir.x*d;u.z+=dir.z*d;
  u.stride+=d*1.95;u.pace=1;
}
function mode(e,name,t){
  e.mode=name;e.duration=e.left=t;
}
function log(f,type,at,value=0){
  if(['hit','counter','assist','hurt','execute'].includes(type)){
    f.hitstop=value>20?.065:.045;
    if(value>20||type==='hurt')f.shake=.11;
  }
  f.events.push({type,x:at.x,z:at.z,value});
}
function damage(f,amount,source){
  const e=f.enemy;
  if(e.hp<=0)return;
  e.hp=Math.max(0,e.hp-amount);e.flash=.12;
  log(f,source,e,amount);
  const phase=f.guard?1:e.hp<=e.max*.3?3:e.hp<=e.max*.6?2:1;
  if(phase>e.phase&&e.hp>0){
    e.phase=phase;e.round=0;log(f,'phase',e,phase);
  }
  if(e.hp===0){f.result='win';
    f.lastAttack=['counter','assist'].includes(source)?'ally':'player';
    f.events.push({type:'win',x:e.x,z:e.z,lastAttack:f.lastAttack})}
}
export const costs={combo:36,roll:28,parry:20};
function spend(h,key){
  h.stamina-=costs[key];
  if(h.stamina<.001){h.stamina=0;h.fatigue=.55}
}
export function input(f,key,dir={x:0,z:0}){
  if(f.result)return false;
  const {hero:h,enemy:e}=f;
  const aim=facing(h,e);
  // The ally can be called even during the player's post-skill recovery.
  if(key==='swap'&&!f.ally.hp){
    if(gap(h,f.ally)>2.8||h.lock||h.roll)return false;
    f.ally.hp=45;h.lock=1.1;h.swapCD=h.swapTime;log(f,'rescue',f.ally);return true;
  }
  if(key==='swap'&&h.swapCD<=0){
    h.swapCD=h.swapTime;f.cover=2.35;f.switches++;log(f,'swap',h);return true;
  }
  if(h.lock>0||h.roll>0||h.fatigue>0||h.stamina<(costs[key]||0))return false;
  if(key==='roll'&&h.rollCD<=0){
    spend(h,key);h.roll=.38;h.rollCD=1.18;h.iframe=.48;
    h.vector=Math.hypot(dir.x,dir.z)>.1?dir:heading(aim+Math.PI);
    h.yaw=Math.atan2(h.vector.x,h.vector.z);
    log(f,'roll',h);return true;
  }
  if(key==='heal'&&h.potions&&h.hp<h.max&&h.healCD<=0){
    const n=Math.min(42,h.max-h.hp);
    h.hp+=n;h.potions--;h.healCD=3;h.lock=.42;log(f,'heal',h,n);return true;
  }
  if(key==='parry'){
    spend(h,key);h.parry=.28;h.lock=.68;h.yaw=aim;log(f,'parry',h);return true;
  }
  const art=arts[key];
  if(!art||!h.slots.includes('straight_sword')||h.proficiency<art.threshold)return false;
  if(costs[key])spend(h,key);
  h.move=key;h.age=0;h.hit=0;h.lock=art.hits.at(-1)+art.recovery;
  log(f,key,h);return true;
}
function obstructed(e,h){
  const dx=h.x-e.x,dz=h.z-e.z;
  for(const p of pillars){
    const t=((p.x-e.x)*dx+(p.z-e.z)*dz)/(dx*dx+dz*dz||1);
    if(t>0&&t<1&&Math.hypot(p.x-e.x-t*dx,p.z-e.z-t*dz)<1)return true;
  }
  return false;
}
export const attacks={
  stomp:{name:'重踏震波',wind:1.05,power:23},
  chain:{name:'鎖鏈直擊',wind:1.24,power:29},
  cave:{name:'牢籠崩塌',wind:1.65,power:34}
};
export const collapseSize=e=>1+3.8*clamp(1-e.left/e.duration,0,1);
export const warned=e=>e.mode==='turn'||e.mode==='wind'||!!attacks[e.mode];
export function threatened(f){
  const {enemy:e,hero:h}=f;
  const d=gap(h,e),angle=wrap(facing(e,h)-e.yaw);
  if(e.mode==='stomp')return d<=6.3;
  if(e.mode==='chain')return d*Math.cos(angle)>=0&&d*Math.cos(angle)<=16&&Math.abs(d*Math.sin(angle))<=1.6&&!obstructed(e,h);
  if(e.mode==='cave')return e.cells.some(cell=>gap(cell,h)<=collapseSize(e));
  return gap(h,e)<=e.radius && Math.abs(wrap(facing(e,h)-e.yaw))<=sectorWidth/2 &&
    (f.guard||!obstructed(e,h));
}
function pursue(e,h,speed){
  // Walk along the nearer tangent instead of pushing into a column.
  for(const p of pillars){
    const d=gap(e,p), side=wrap(facing(e,p)-e.yaw);
    if(d>3.1||Math.abs(side)>=Math.PI/2||d*Math.abs(Math.sin(side))>2.1)continue;
    const turn=Math.asin(Math.min(1,2.1/d))-Math.abs(side);
    shift(e,heading(e.yaw-(side<0?-1:1)*turn),speed);
    return;
  }
  shift(e,heading(e.yaw),speed);
}
export const limit=e=>[0,60,80,100][e.phase];
function destabilize(f,value){
  const e=f.enemy;
  if(f.result||f.guard)return;
  e.posture+=value;
  if(e.posture>=limit(e)){
    e.posture=0;e.executed=false;mode(e,'down',3);log(f,'down',e);
  }
}
function swing(f){
  const {enemy:e,hero:h,ally:a}=f;
  const counter=e.mode==='turn';
  log(f,'sweep',e);
  if(e.mode==='chain'&&obstructed(e,{x:e.x+16*Math.sin(e.yaw),z:e.z+16*Math.cos(e.yaw)})){
    log(f,'snag',e);mode(e,'rest',2.6);return;
  }
  if(f.cover>0&&a.hp&&gap(a,e)<=e.radius){
    a.hp=Math.max(0,a.hp-(attacks[e.mode]?16:10));a.flash=.26;
    if(!a.hp){f.cover=0;log(f,'fallen',a);mode(e,'rest',1.1);return}
    log(f,'block',a);damage(f,16,'counter');mode(e,'rest',1.72);destabilize(f,20);return;
  }
  if(threatened(f)&&h.parry>0){
    h.lock=.12;h.parry=0;log(f,'deflect',h);mode(e,'rest',1.36);destabilize(f,30);return;
  }
  // The iron ring catches on a stone pillar, cancelling a follow-up.
  if(!attacks[e.mode]&&!f.guard&&gap(h,e)<=e.radius&&Math.abs(wrap(facing(e,h)-e.yaw))<=sectorWidth/2&&obstructed(e,h)){
    log(f,'stagger',e);mode(e,'rest',2.1);return;
  }
  if(threatened(f)&&h.iframe<=0){
    const n=attacks[e.mode]?.power??(f.guard?13:counter?25:17+3*e.phase);
    h.hp=Math.max(0,h.hp-n);h.flash=.27;
    shift(h,heading(facing(e,h)),.95);log(f,'hurt',h,n);
    if(!h.hp){f.result='loss';log(f,'loss',h);return}
  }else {f.evades++;log(f,'avoid',h)}
  if(!counter&&e.follow){
    e.yaw=facing(e,h);mode(e,'turn',.88);log(f,'turn',e);
  }else mode(e,'rest',e.phase===3?1.08:1.46);
}
function tick(f,dt,dir){
  const {hero:h,enemy:e,ally:a}=f;
  f.clock+=dt;f.hitstop=Math.max(0,(f.hitstop||0)-dt);f.shake=Math.max(0,(f.shake||0)-dt);f.cover=Math.max(0,f.cover-dt);
  for(const who of [h,e,a]){who.flash=Math.max(0,who.flash-dt);who.pace=0}
  for(const key of ['iframe','lock','rollCD','parry','swapCD','healCD'])
    h[key]=h[key]<=dt+1e-8?0:h[key]-dt;
  const still=Math.hypot(dir.x,dir.z)<.01;
  if(!h.lock&&!h.roll&&h.fatigue>0)h.fatigue=Math.max(0,h.fatigue-dt);
  else if(f.cover>0||h.parry>0||(!h.lock&&!h.roll&&still))
    h.stamina=Math.min(100,h.stamina+dt*(f.cover||h.parry?24:18));
  if(h.roll>0){
    shift(h,h.vector,Math.min(h.roll,dt)*10.8);h.roll=Math.max(0,h.roll-dt);
  }else if(h.move){
    const art=arts[h.move];
    h.age+=dt;
    if(h.aimAssist&&h.age<.18&&Math.abs(wrap(facing(h,e)-h.yaw))<Math.PI/3){
      h.yaw+=clamp(wrap(facing(h,e)-h.yaw),-dt*3,dt*3);
      shift(h,heading(h.yaw),Math.min(Math.max(0,gap(h,e)-e.size-.85),dt*3.6));
    }
    const timings=art.hits;
    if(h.age>=timings[h.hit]){
      h.hit++;
      if(Math.abs(wrap(facing(h,e)-h.yaw))<=Math.PI/3&&gap(h,e)<=e.size+1.95&&(f.guard||!obstructed(e,h))){
        const n=art.damage;
        if(h.hit===timings.length)h.proficiency=Math.min(1000,h.proficiency+1);
        if(e.mode==='down'&&!e.executed&&h.move==='slash'){
          e.executed=true;damage(f,150,'execute');
        }else damage(f,e.mode==='rest'?Math.ceil(n*1.35):n,'hit');
      }else log(f,'miss',h);
    }
    if(!h.lock)h.move='';
  }else if(!h.lock&&!h.fatigue&&Math.hypot(dir.x,dir.z)>.01){
    shift(h,dir,dt*6.6);h.yaw=Math.atan2(dir.x,dir.z);
  }else if(h.aimAssist)h.yaw=facing(h,e);
  if(f.result)return;
  keepApart(h,e,e.size+.35);constrain(h,f,.36);
  // Swap pulls the fencer into the front rank, then back to the flank.
  a.attack=Math.max(0,a.attack-dt);
  if(a.hp){
    const engage=f.clock>2&&gap(e,h)<9;
    const side=heading(facing(e,h)+.95);
    const target=f.cover>0?{x:e.x+Math.sin(e.yaw)*(e.size+.6),z:e.z+Math.cos(e.yaw)*(e.size+.6)}
      :engage?{x:e.x+side.x*(e.size+1),z:e.z+side.z*(e.size+1)}
      :{x:h.x+side.x*2.2,z:h.z+side.z*2.2};
    if(gap(a,target)>.06)shift(a,heading(facing(a,target)),Math.min(gap(a,target),dt*(f.cover?18:7)));
    constrain(a,f,.35);a.yaw=facing(a,e);
    if(!f.cover&&f.clock>=a.next&&gap(a,e)<e.size+1.6&&(f.guard||!obstructed(a,e))){
      a.attack=.42;a.next=f.clock+3;
      damage(f,8,'assist');if(f.result)return;
    }
  }
  const mark=f.cover&&a.hp?a:h;
  e.target=mark===a?'ally':'player';
  e.left=Math.max(0,e.left-dt);
  if(e.mode==='chase'){
    e.yaw=facing(e,mark);
    if(gap(e,mark)>e.radius-.9){
      pursue(e,mark,dt*(3.4+e.phase*.45));
    }else{
      e.round++;
      e.follow=e.phase===2||(e.phase===3&&e.round%2===0);
      // Open each phase with the familiar two tells before varying the pattern.
      const skill=f.guard||e.round<3?'':e.phase===3&&e.round%4===3?'cave':
        e.phase>=2&&e.round%4===0?'chain':e.round%2?'stomp':'';
      if(skill){
        e.follow=false;
        if(skill==='cave')e.cells=[{x:mark.x,z:mark.z},...pillars.filter((_,i)=>i%3===e.round%3)];
        mode(e,skill,attacks[skill].wind);
      }else mode(e,'wind',f.guard?1.6:1.58-.16*e.phase);
      log(f,'wind',e);
    }
  }else if(e.left<=0){
    if(warned(e))swing(f);
    else mode(e,'chase',0);
  }
  constrain(e,f,e.size*.66);constrain(h,f,.36);
}
export function step(f,seconds,dir={x:0,z:0}){
  // Keep active frames independent of render rate, including slower mobile GPUs.
  while(seconds>1e-8&&!f.result){
    const dt=Math.min(seconds,1/90);
    tick(f,dt,dir);seconds-=dt;
  }
}
