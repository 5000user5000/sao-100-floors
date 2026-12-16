import {clamp} from './jaileum.mjs';

export const weatherTypes=[
  {id:'cloud_breaks',label:'晴間多雲',weight:.55,fog:.012,sun:2.45,wind:1.9},
  {id:'valley_mist',label:'荒原濃霧',weight:.30,fog:.037,sun:1.35,wind:2.9},
  {id:'highland_thunder',label:'高地雷雨',weight:.15,fog:.025,sun:.76,wind:5.4}
];
export const interval=45;
export function forecast(value){
  let sum=0;
  return weatherTypes.find(w=>(sum+=w.weight)>value)||weatherTypes.at(-1);
}
export function climate(random=Math.random){
  let mode='auto',target=weatherTypes[0],remaining=interval;
  let mist=0,rain=0,clock=0;
  return {
    select(id){
      if(id!=='auto'&&!weatherTypes.some(w=>w.id===id))return;
      mode=id;remaining=interval;
      target=mode==='auto'?forecast(random()):weatherTypes.find(w=>w.id===id);
    },
    get mode(){return mode},
    update(dt,p){
      clock+=dt;
      if(mode==='auto'&&(remaining-=dt)<=0){
        remaining+=interval;target=forecast(random());
      }
      const a=1-Math.exp(-dt*1.65);
      mist+=(+(target===weatherTypes[1])-mist)*a;
      rain+=(+(target===weatherTypes[2])-rain)*a;
      const mix=key=>(1-mist-rain)*weatherTypes[0][key]+mist*weatherTypes[1][key]+rain*weatherTypes[2][key];
      return {label:target.label,remaining:Math.ceil(remaining),mist,rain,
        fog:mix('fog')+mist*clamp(-p.y/2,0,1)*.018,
        sun:mix('sun'),wind:clamp(mix('wind')+.46*Math.sin(clock*.83)+.25*Math.sin(clock*1.92),1.5,6)};
    }
  };
}
