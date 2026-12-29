// F040 co-creation | AI assisted
// Field combat is independent of the practice rooms. World coordinates are x and s=-z.
import {advance,gate,walkable} from './jaileum.mjs';
import {arts} from './encounter.mjs';
import {equipment,inventory} from './shop.mjs';

export const saveKey='aincrad.f040.hunt.v1';
export const required=level=>Math.round(120*level**1.85);
export const capacity=h=>100+10*(h.level-56);
export const points=h=>3*(h.level-56)-h.str-h.agi;
export const speedBonus=h=>1+Math.min(.3,h.agi*.015);
export const moveBonus=h=>speedBonus(h)+h.bag.boots*equipment.boots;
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.s-b.s);
export const respawn=9;

export function playerStats(raw){
  const initial={level:56,xp:0,col:0,kills:0,str:0,agi:0,bag:inventory()};
  try{
    const obj=JSON.parse(raw);
    const fields=['level','xp','col','kills','str','agi'];
    if(!fields.every(k=>Number.isSafeInteger(obj[k])&&obj[k]>=0))return initial;
    if(obj.level<56||obj.level>100||points(obj)<0||obj.xp>=required(obj.level))return initial;
    for(const k of fields)initial[k]=obj[k];
    initial.bag=inventory(obj.bag);
  }catch{}
  return initial;
}
export function allocate(h,stat){
  if(points(h)<=0||!['str','agi'].includes(stat))return false;
  h[stat]++;return true;
}
// In this solo trial the player receives the last hit bonus.
export function earn(h,m){
  const lead=h.level-m.level;
  const xp=Math.round(m.base*1.15*(lead>=12?0:lead>=8?.1:1));
  const col=m.col;
  h.kills++;h.col+=col;h.xp+=xp;
  const was=h.level;
  while(h.xp>=required(h.level)){h.xp-=required(h.level);h.level++}
  return {xp,col,levels:h.level-was};
}
export function spawn(){
  return [
    [-2.65,82,0],[7,89,1],[-6,95,0],[19,99,1],[-31,111,0],[36,131,1],[-38,161,1],[-54,161,0],
    [-59,183,1],[-65,189,0],[-60,211,0],[-64,216,1],[-68,238,1],[-57,232,0],
    [17,182,1],[16,198,0],[81,219,0],[81,234,1],[16,246,1],[55,279,1],
    [-34,270,0],[-61,336,1],[2,341,0],[39,392,1],[-37,438,0],[35,450,1]
  ].map(([x,s,k],i)=>{
    const tier=s>260||x< -48&&s>170?2:s>120?1:0;
    const max=(k?96:60)+tier*12;
    return {x,s,home:{x,s},phase:i*2.4,index:k?2:3,name:k?'狗頭人':'史萊姆',
      level:54+k*2+tier,max,hp:max,power:(k?12:7)+tier*2,base:(k?44000:30000)+tier*5000,
      col:(k?126:72)+tier*18,wait:0,aggro:false,charge:0,cool:0,flash:0,pace:0,dir:Math.PI};
  });
}
export function clearPath(a,b,locked){
  const n=Math.ceil(distance(a,b)/.25);
  for(let i=1;i<=n;i++){
    if(!walkable(a.x+(b.x-a.x)*i/n,a.s+(b.s-a.s)*i/n,.44,locked))return false;
  }
  return true;
}
function allowed(p,m,locked){
  return p.s>gate&&m&&m.hp>0&&distance(p,m)<=15&&clearPath(p,m,locked);
}
function calm(m){
  m.dash=null;m.aggro=false;m.charge=m.cool=0;
}
export function createHunt(stats=playerStats()){
  return {stats,hp:capacity(stats),get max(){return capacity(this.stats)},mobs:spawn(),target:null,move:'',age:0,queue:'',auto:false,rest:0,clock:0,hit:0};
}
export function interrupt(h){
  h.auto=false;h.queue='';h.target=null;h.move='';h.age=0;
}
export function relocate(h){
  interrupt(h);
  for(const m of h.mobs)calm(m);
}
export function closest(h,p,locked){
  let best=null,d=Infinity;
  for(const m of h.mobs){
    const gap=distance(p,m);
    if(gap<d&&allowed(p,m,locked)){best=m;d=gap}
  }
  return best;
}
export function request(h,p,locked,move='slash',auto=false,chosen=null){
  if(!arts[move]||p.s<=gate)return false;
  const m=chosen||(allowed(p,h.target,locked)?h.target:closest(h,p,locked));
  if(!allowed(p,m,locked)||h.move&&h.target!==m)return false;
  h.target=m;h.queue=move;h.auto=auto;
  return true;
}
function stepTo(a,b,step,locked){
  const gap=distance(a,b);
  if(gap<=.001)return;
  const t=Math.min(1,step/gap);
  const next=advance(a,(b.x-a.x)*t,(b.s-a.s)*t,locked);
  a.x=next.x;a.s=next.s;a.y=next.y;
}
// advance() subdivides motion so a frame can never skip a wall or the locked grille.
export function tickHunt(h,p,locked,dt,moving=false,held=false){
  const events=[];
  if(dt<=0||h.hp<=0)return events;
  h.clock+=dt;
  const st=h.stats;
  if(h.target&&!allowed(p,h.target,locked))interrupt(h);
  if(moving&&h.auto){h.auto=false;h.queue='';if(!h.move)interrupt(h)}
  if(p.s<=gate)h.hp=capacity(st);
  if(held&&!h.move&&!h.queue)request(h,p,locked);
  for(const m of h.mobs){
    m.drop=Math.max(0,(m.drop||0)-dt);
    m.flash=Math.max(0,m.flash-dt);
    if(m.wait>0){
      m.wait=Math.max(0,m.wait-dt);
      if(!m.wait){m.hp=m.max;m.x=m.home.x;m.s=m.home.s;m.pace=0}
      continue;
    }
    const gap=distance(p,m);
    const hearing=m.index===2?8:4.2;
    if(!m.aggro&&gap<=hearing&&allowed(p,m,locked)){m.aggro=true;m.cool=m.index===2?0:.69}
    if(m.aggro&&(!allowed(p,m,locked)||distance(m.home,p)>18))calm(m);
    const old={x:m.x,s:m.s};
    if(m.aggro){
      m.dir=Math.atan2(p.x-m.x,m.s-p.s);
      m.cool=Math.max(0,m.cool-dt);
      if(m.dash&&m.charge===0){
        stepTo(m,m.dash,dt*14,locked);m.dash.time-=dt;
        if(distance(m,p)<1.6||m.dash.time<=0||distance(m,m.dash)<.2){
          if(distance(m,p)<1.6){
            const amount=Math.max(1,m.power+4-st.bag.vest*equipment.vest);
            h.hp=Math.max(0,h.hp-amount);h.rest=4;events.push({type:'hurt',m,amount});
          }
          m.dash=null;m.cool=2.2;
          if(!h.hp){relocate(h);events.push({type:'down'});return events}
        }
      }else if(m.charge>0){
        m.charge=Math.max(0,m.charge-dt);
        if(!m.charge&&!m.dash){
          if(gap<=2.65){
            const amount=Math.max(1,m.power-st.bag.vest*equipment.vest);
            h.hp=Math.max(0,h.hp-amount);h.rest=4;
            events.push({type:'hurt',m,amount});
            if(!h.hp){relocate(h);events.push({type:'down'});return events}
          }
          m.cool=1.45;
        }
      }else if(m.index===2&&gap>3&&gap<8.1&&!m.cool){
        m.charge=.88;m.dash={x:p.x,s:p.s,time:.65};
      }else if(gap>1.72)stepTo(m,p,Math.min(gap-1.7,dt*3.9),locked);
      else if(!m.cool)m.charge=.65;
    }else{
      const dest={x:m.home.x,s:m.home.s+Math.sin(h.clock*.75+m.phase)*1.7};
      stepTo(m,dest,dt*1.75,locked);
      if(distance(old,m)>.001)m.dir=Math.atan2(m.x-old.x,old.s-m.s);
      m.hp=Math.min(m.max,m.hp+dt*8);
    }
    m.pace=Math.min(1,distance(old,m)/dt);
  }
  h.rest=Math.max(0,h.rest-dt);
  if(!h.rest&&!h.mobs.some(m=>m.aggro))h.hp=Math.min(capacity(st),h.hp+dt*10);
  const m=h.target;
  if(!m)return events;
  if(!h.move&&(h.queue||h.auto)){
    if(distance(p,m)>2.15){
      if(moving){interrupt(h);return events}
      stepTo(p,m,Math.min(distance(p,m)-1.85,dt*7*moveBonus(st)),locked);
      return events;
    }
    h.move=h.queue||'slash';h.age=0;h.queue='';h.hit=0;
  }
  if(!h.move)return events;
  const art=arts[h.move];h.age+=dt*speedBonus(st);
  while(h.hit<art.hits.length&&h.age>=art.hits[h.hit]){
    h.hit++;
    if(distance(p,m)>3.15||!clearPath(p,m,locked))continue;
    const amount=Math.min(Math.ceil(m.hp),art.damage+5+2*(st.level-56)+st.str*2+st.bag.bracer*equipment.bracer);
    m.hp=Math.max(0,Math.ceil(m.hp)-amount);m.aggro=true;m.flash=.17;h.rest=3;
    events.push({type:'hit',m,amount});
    if(!m.hp){
      m.wait=respawn;m.drop=1.1;calm(m);
      const gains=earn(st,m);
      if(gains.levels)h.hp=capacity(st);
      events.push({type:'kill',m,...gains});
      interrupt(h);break;
    }
  }
  if(h.age>=art.hits.at(-1)+art.recovery){
    h.move='';h.age=0;
    if(!h.auto&&!h.queue)h.target=null;
  }
  return events;
}
