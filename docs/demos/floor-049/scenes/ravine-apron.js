// Shallow, slope-conforming stone flakes and ground cover. The large masses
// stay on the far side of the walkable boundary.
import {randomStream} from '../render/ravine.js';

export function buildApron({mass,tri,select,pine,ground,length}){
  const r=randomStream(49833);
  const green=[0x69883c,0x94aa41,0x508044,0x576b36];
  const colour=()=>green[Math.floor(r()*green.length)];
  const slab=[[0,.8,.44],[.47,1,.83],[.96,.69,1.2]];
  function shale(x,z,w){
    const h=.08+r()*.21, peak=[x,ground(x,z)+h,z], ring=[];
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3, u=x+w*Math.sin(a)*(.72+r()*.28),v=z+w*.55*Math.cos(a);
      ring.push([u,ground(u,v)-.07,v]);
    }
    const cap=r()<.48?colour():0x8a8382;
    for(let i=0;i<6;i++) tri(ring[i],peak,ring[(i+1)%6],i<2?0x565568:cap,.7+r()*.39);
  }
  function fern(x,y,z,w){
    const base=[x,y-.08,z], leaf=colour();
    for(let i=0;i<8;i++){
      const a=i*2.4+z,dx=Math.cos(a)*w,dz=Math.sin(a)*w;
      const tip=[x+dx,y+w*(.44+r()*.42)-.37*dz,z+dz];
      const left=[x+dx*.39-dz*.18,y+w*.66,z+dz*.39+dx*.18];
      const right=[x+dx*.39+dz*.18,y+w*.58,z+dz*.39-dx*.18];
      tri(base,left,right,leaf,.52);
      tri(left,tip,right,leaf,.91+r()*.46);
    }
  }
  for(let x=0;x<length;x+=3+8*r()){
    const z=-50-24*r();
    select(x,z);
    for(let i=0;i<10;i++){
      const u=x+9*r(), v=z+5*r();
      if(Math.abs(u-400)<5) continue;
      shale(u,v,.5+1.56*r());
      if(i%3===0) fern(u,ground(u,v),v,.55+.62*r());
    }
  }
  select(400,-80);
  // Broken tree line above the spring, leaving a notch for the headwater.
  for(let i=0;i<86;i++){
    const x=345+r()*110,z=-123-r()*45;
    if(Math.abs(x-396)<5 && z> -145) continue;
    const h=9+r()*26;
    pine(x,ground(x,z)-1.2,z,h,.019*h);
  }
  // Fractured shoulders step down beside both cascades. The nearest side
  // of the lowest shelf stays behind z=-76, clear of the sloping path.
  for(const side of [-1,1]){
    for(let i=0;i<32;i++){
      const x=400+side*(11+r()*26), z=-82-r()*33;
      const w=2.3+r()*4, h=4+r()*15;
      const y=ground(x,z);
      mass(x,y-w*2.4,z,w,h+w*2.4,w*.76,slab,0x575964,colour(),7,side*.21);
      if(i%2===0) pine(x,y+h-.85,z,7+r()*9,.24);
      for(let j=0;j<3;j++){
        const u=x+(r()-.5)*w, v=z+w*.42;
        mass(u,y+h-1.25,v,1+r(),1.55+r()*1.36,1.35,slab,0x456437,colour(),6,.2);
      }
    }
    for(let j=0;j<28;j++){
      const x=400+side*(6+r()*36),z=-78-r()*6;
      const w=1.4+r()*2.6;
      const y=ground(x,z);
      mass(x,y-w*1.75,z,w,w*2.95,w*.48,slab,0x525660,colour(),6,.25*side);
      if(j%3===0) pine(x,y+w,z,5+11*r(),.21);
      for(let k=0;k<4;k++){
        fern(x+(r()-.5)*w,y+w*.96,z+w*.26,1+r()*1.45);
      }
    }
    for(let i=0;i<75;i++){
      const z=-74+27*r(), t=(z+69)/24;
      const x=400+Math.sin(t*8)*t*3+side*(2.1+r()*7);
      shale(x,z,.53+r()*1.21);
      fern(x,ground(x,z)+.09,z,.52+r()*.81);
    }
  }
}
