// F040 · original co-op encounter rules. Units: seconds and metres.
import {clamp} from './routes.mjs';
export function support(relay){
  return {potions:relay==='creek'?3:2,swapTime:relay==='bridge'?4:5.2};
}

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
export const landings=[[-12,12],[-12,-12],[0,-12],[0,12],[12,12],[12,-12]];
export const rivets=[2,3,4,5];
export const pillars=[-11,11].flatMap(x=>[-10,0,10].map(z=>({x,z})));
export const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const facing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
export const heading=(angle)=>({x:Math.sin(angle),z:Math.cos(angle)});
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const sectorWidth=2.24;
export function stairsHeight(x,z){
  const flight=x < -6 ? 0 : x > 6 ? 2 : 1;
  const u=clamp((9+(flight===1?z:-z))/18,0,1);
  return 4*flight + Math.floor(u*24+.000001)/6;
}
const halfWidth=2.5, innerEdge=12-halfWidth;
// Aim along the current flight or landing. On turns, steer toward the
// centre until the next corridor is clear, even after a manual shortcut.
export function stairTarget({x,z}){
  if(x<=-innerEdge && z>-11)return 1;
  if(z<=-innerEdge && x<-1)return 2;
  if(Math.abs(x)<=halfWidth && z<11)return 3;
  if(z>=innerEdge && x<11)return 4;
  return 5;
}
export function stairMove(p,dx,dz){
  // Overlapping rectangular flights, joined only at full-width landings.
  const valid=(x,z)=>Math.abs(z)<=14.5 && Math.abs(x)<=14.5 &&
    (Math.min(Math.abs(x+12),Math.abs(x),Math.abs(x-12))<=halfWidth ||
    (x<0&&z<=-innerEdge)||(x>=0&&z>=innerEdge));
  if(valid(p.x+dx,p.z))p.x+=dx;
  if(valid(p.x,p.z+dz))p.z+=dz;
  p.y=stairsHeight(p.x,p.z);
}

function unit(x,z,hp){
  return {x,z,hp,max:hp,yaw:0,stride:0,pace:0,flash:0};
}
export function encounter(guard=false,relay='',proficiency=350){
  const hero=unit(0,guard?1:8,100),enemy=unit(0,guard?-5:-4,guard?100:500);
  const ally=unit(-2,hero.z+1,1);
  Object.assign(hero,{yaw:Math.PI,move:'',age:0,hit:0,lock:0,iframe:0,roll:0,
    slots:['straight_sword'],proficiency:clamp(Number.isFinite(proficiency)?Math.trunc(proficiency):350,0,1000),parry:0,rollCD:0,swapCD:0,healCD:0,...support(relay)});
  Object.assign(enemy,{mode:'chase',left:0,duration:1,phase:1,round:0,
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
  f.events.push({type,x:at.x,z:at.z,value});
}
function damage(f,amount,source){
  const e=f.enemy;
  if(e.hp<=0)return;
  e.hp=Math.max(0,e.hp-amount);e.flash=.12;
  log(f,source,e,amount);
  const phase=f.guard?1:e.hp<=150?3:e.hp<=300?2:1;
  if(phase>e.phase&&e.hp>0){
    e.phase=phase;e.round=0;log(f,'phase',e,phase);
  }
  if(e.hp===0){f.result='win';log(f,'win',e)}
}
export function input(f,key,dir={x:0,z:0}){
  if(f.result)return false;
  const {hero:h,enemy:e}=f;
  const aim=facing(h,e);
  // The ally can be called even during the player's post-skill recovery.
  if(key==='swap'&&h.swapCD<=0){
    h.swapCD=h.swapTime;f.cover=2.35;f.switches++;log(f,'swap',h);return true;
  }
  if(h.lock>0||h.roll>0)return false;
  if(key==='roll'&&h.rollCD<=0){
    h.roll=.38;h.rollCD=1.18;h.iframe=.48;
    h.vector=Math.hypot(dir.x,dir.z)>.1?dir:heading(aim+Math.PI);
    h.yaw=Math.atan2(h.vector.x,h.vector.z);
    log(f,'roll',h);return true;
  }
  if(key==='heal'&&h.potions&&h.hp<h.max&&h.healCD<=0){
    const n=Math.min(42,h.max-h.hp);
    h.hp+=n;h.potions--;h.healCD=3;h.lock=.42;log(f,'heal',h,n);return true;
  }
  if(key==='parry'){
    h.parry=.28;h.lock=.68;h.yaw=aim;log(f,'parry',h);return true;
  }
  const art=arts[key];
  if(!art||!h.slots.includes('straight_sword')||h.proficiency<art.threshold)return false;
  h.move=key;h.age=0;h.hit=0;h.lock=art.hits.at(-1)+art.recovery;h.yaw=aim;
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
export function threatened(f){
  const {enemy:e,hero:h}=f;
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
function swing(f){
  const {enemy:e,hero:h,ally:a}=f;
  const counter=e.mode==='turn';
  log(f,'sweep',e);
  if(f.cover>0&&gap(a,e)<=e.radius){
    log(f,'block',a);damage(f,16,'counter');mode(e,'rest',1.72);return;
  }
  if(threatened(f)&&h.parry>0){
    h.lock=.12;h.parry=0;log(f,'deflect',h);mode(e,'rest',1.36);return;
  }
  // The iron ring catches on a stone pillar, cancelling a follow-up.
  if(!f.guard&&gap(h,e)<=e.radius&&Math.abs(wrap(facing(e,h)-e.yaw))<=sectorWidth/2&&obstructed(e,h)){
    log(f,'stagger',e);mode(e,'rest',2.1);return;
  }
  if(threatened(f)&&h.iframe<=0){
    const n=f.guard?13:counter?25:17+3*e.phase;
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
  f.clock+=dt;f.cover=Math.max(0,f.cover-dt);
  for(const who of [h,e,a]){who.flash=Math.max(0,who.flash-dt);who.pace=0}
  for(const key of ['iframe','lock','rollCD','parry','swapCD','healCD'])
    h[key]=h[key]<=dt+1e-8?0:h[key]-dt;
  if(h.roll>0){
    shift(h,h.vector,Math.min(h.roll,dt)*10.8);h.roll=Math.max(0,h.roll-dt);
  }else if(h.move){
    const art=arts[h.move];
    h.age+=dt;
    if(h.age<.23){
      h.yaw=facing(h,e);
      shift(h,heading(h.yaw),Math.min(Math.max(0,gap(h,e)-e.size-.85),dt*9));
    }
    const timings=art.hits;
    if(h.age>=timings[h.hit]){
      h.hit++;
      if(gap(h,e)<=e.size+1.95&&(f.guard||!obstructed(e,h))){
        const n=art.damage;
        if(h.hit===timings.length)h.proficiency=Math.min(1000,h.proficiency+1);
        damage(f,e.mode==='rest'?Math.ceil(n*1.35):n,'hit');
      }else log(f,'miss',h);
    }
    if(!h.lock)h.move='';
  }else if(!h.lock&&Math.hypot(dir.x,dir.z)>.01){
    shift(h,dir,dt*6.6);h.yaw=Math.atan2(dir.x,dir.z);
  }else h.yaw=facing(h,e);
  if(f.result)return;
  keepApart(h,e,e.size+.35);constrain(h,f,.36);
  // Swap pulls the fencer into the active lane, then back to the flank.
  const side=heading(facing(e,h)+.95);
  const target=f.cover>0?{x:e.x+Math.sin(e.yaw)*(e.size+.6),z:e.z+Math.cos(e.yaw)*(e.size+.6)}
    :{x:h.x+side.x*2.2,z:h.z+side.z*2.2};
  if(gap(a,target)>.06)shift(a,heading(facing(a,target)),Math.min(gap(a,target),dt*(f.cover?18:7)));
  constrain(a,f,.35);a.yaw=facing(a,e);
  e.left=Math.max(0,e.left-dt);
  if(e.mode==='chase'){
    e.yaw=facing(e,h);
    if(gap(e,h)>e.radius-.9){
      pursue(e,h,dt*(3.4+e.phase*.45));
    }else{
      e.round++;
      e.follow=e.phase===2||(e.phase===3&&e.round%2===0);
      mode(e,'wind',f.guard?1.6:1.58-.16*e.phase);
      log(f,'wind',e);
    }
  }else if(e.left<=0){
    if(e.mode==='wind'||e.mode==='turn')swing(f);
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
