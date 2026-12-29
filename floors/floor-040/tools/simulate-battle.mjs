// F040 co-creation | AI assisted. Fixed 30 Hz decisions, internal 90 Hz physics.
import {encounter,input,step,gap,heading,facing,warned} from '../../../docs/demos/floor-040/encounter.mjs';
export function simulate(skilled,hp){
  const f=encounter(),{enemy:e,hero:h}=f;
  if(hp)e.hp=e.max=hp;
  while(!f.result&&f.clock<600){
    const distance=gap(h,e);
    const advance=distance>2.8?heading(facing(h,e)):undefined;
    if(!skilled){if(!advance)input(f,'combo')||input(f,'slash')}
    else if(warned(e)){
      if(e.left<.19)input(f,'parry')||input(f,'swap');
      else if(e.left>.81&&!advance)input(f,'slash');
    }else if(!advance){
      if(e.mode==='down'&&!e.executed)input(f,'slash');
      else if(e.left>1.02&&h.stamina>=63)input(f,'combo');
      else if(h.stamina>39)input(f,'slash');
    }
    step(f,1/30,advance);
  }
  return {style:skilled?'timed':'rush',result:f.result,time:+f.clock.toFixed(2),hp:h.hp,remaining:e.hp,phase:e.phase};
}
if(process.argv[1]?.endsWith('simulate-battle.mjs'))console.table([simulate(false),simulate(true)]);
