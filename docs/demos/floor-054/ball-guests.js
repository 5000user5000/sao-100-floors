// ai_assisted: true · human_reviewed: true · MIT
import {createCouple} from './ball-dance.js';

// Leave clear approaches to both invitees and both tables. The swept
// footprint covers the orbit and the full skirt even between frames.
const wide=[
  [-3.78,.24,.62], [3.78,.24,-.34],
  [-3.28,-4.36,1.24], [3.28,-4.36,-.75],
  [-6.41,-2.18,2.15], [6.41,-2.18,-1.23]
];
// Choose the formation once so rotating the phone never teleports a couple
// through the player. Keep one pair framed between the invitees in portrait.
export function guests(parent,portrait=false){
  const pairs=wide.slice();
  if(portrait){
    pairs[2]=[-3.52,-4.32,1.24];
    pairs[3]=[1.78,-5.52,-.75];
  }
  const couples=pairs.map((_,i)=>createCouple(parent,i));
  const discs=pairs.map(([x,z])=>({x,z,radius:1.22}));
  return {discs,update(time,beats){
    couples.forEach(({root,update},i)=>{
      const [x,z,angle]=pairs[i];
      const swing=angle*3+beats*Math.PI/12;
      root.position.set(x+.174*Math.sin(swing),0,z+.15*Math.cos(swing));
      root.rotation.y=angle+.21*Math.cos(swing*.5);
      update(time,beats);
    });
  },dispose(){couples.forEach(c=>c.dispose())}};
}
