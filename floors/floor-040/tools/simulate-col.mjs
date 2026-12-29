// F040 co-creation | AI assisted. Deterministic field play, no user storage or rendering.
import {createHunt,tickHunt,request,closest,distance,moveBonus,relocate} from '../../../docs/demos/floor-040/hunt.mjs';
import {advance,surface} from '../../../docs/demos/floor-040/jaileum.mjs';
import {purchase,drink,goods,potion} from '../../../docs/demos/floor-040/shop.mjs';
import {pathToFileURL} from 'node:url';

const road=[[0,18],[0,67],[0,94],[-31,99],[-31,161],[-62,161],[-62,189],[-62,226],[-62,249]];
const tower=[[-62,226],[-62,189],[-62,161],[-31,161],[16,161],[16,270],[54,270],[54,312],[0,312],[0,374],[38,374],[38,450],[0,458],[0,479]];
const camp=[[0,18],[0,67],[0,86]];
const point=([x,s])=>({x,s});
const dt=.05;
export function simulateCol(mode,seconds=3600){
  if(!['route','camp'].includes(mode))throw Error('Unknown route');
  const h=createHunt(),st=h.stats,gear=goods.filter(g=>g.limit===1);
  const purchaseAt={},visits={};
  let p={x:0,s:3},path=mode==='route'?road:camp,index=0,key=false,locked=false;
  let gross=0,used=0,gearCost=0,deaths=0,pause=0,turns=0;
  for(let frame=1;frame<=Math.round(seconds/dt);frame++){
    const t=frame/20;
    if(h.max-h.hp>=potion.heal&&h.hp>0&&purchase(st,potion.id)){
      if(!drink(h))throw Error('Potion not consumed');
      used++;
    }
    for(const g of gear)if(!st.bag[g.id]&&purchase(st,g.id)){
      gearCost+=g.price;purchaseAt[g.id]=t;
    }
    let moving=false;
    if(pause>0)pause--;
    else if(!h.target){
      // An encounter on the walking route starts within hearing/nearby range.
      // At camp, wait for the next spawn without chasing beyond the west gate area.
      const m=closest(h,p,locked);
      if(m&&distance(p,m)<=(mode==='camp'&&index===2?11:8)){
        request(h,p,locked,'slash',true,m);
      }else{
        const goal=point(path[index]),gap=distance(goal,p);
        if(gap<=.35){
          if(index+1<path.length)index++;
          else if(mode==='route'){
            if(!key){key=true;locked=false;visits.lever=t}
            if(path===tower){
              visits.tower??=t;visits.colAtTower??=gross;turns++;
              path=[...tower].reverse();
            }else path=tower;
            index=1;pause=100;
          }
        }else{
          const k=Math.min(1,dt*5.5*moveBonus(st)*surface(p,0).speed/gap);
          const q=advance(p,(goal.x-p.x)*k,(goal.s-p.s)*k,locked);
          if(!key&&p.s<224&&q.s>=224&&Math.abs(q.x+62)<10)locked=true;
          p=q;moving=true;
        }
      }
    }
    for(const e of tickHunt(h,p,locked,dt,moving)){
      if(e.type==='kill'){gross+=e.col;pause=20}
      if(e.type==='down'){
        deaths++;relocate(h);p={x:0,s:3};locked=false;index=0;
        path=mode==='camp'?camp:road;pause=100;
      }
    }
  }
  const supplies=used*potion.price;
  if(gross-supplies-gearCost!==st.col)throw Error('Wallet mismatch');
  return {mode,seconds,kills:st.kills,deaths,gross,used,supplies,net:gross-supplies,gearCost,balance:st.col,purchaseAt,...visits,turns};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href&&!process.env.NODE_TEST_CONTEXT){
  for(const mode of ['route','camp'])console.log(JSON.stringify(simulateCol(mode)));
}
