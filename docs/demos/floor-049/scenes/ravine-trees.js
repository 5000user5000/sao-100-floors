// Bankside broadleaves and wind-pruned conifers, in the ravine's colour batches.
// ai_assisted: true · human_reviewed: false
import {randomStream} from '../render/ravine.js';
const TAU=Math.PI*2, turn=2.399963;
const pineNeedles=[0x275346,0x365f42,0x315454,0x446540];
const oakLeaves=[0x607d35,0x738e37,0x54722f,0x446936,0x768936];
const bark=[0x553f30,0x634731,0x44362b,0x664b32];
const offset=([x,y,z],angle,r,h)=>[x+Math.cos(angle)*r,y+h,z+Math.sin(angle)*r];

export function buildTreeTools({tri}){
  // No shared stream consumption: rebuilding a distant cell must leave the
  // neighbouring cliff and flower seeds alone.
  let rand;
  const seed=(x,z)=>Math.imul(Math.round(x*100),73856093)^Math.imul(Math.round(z*100),19349663);
  const pick=palette=>palette[Math.floor(rand()*palette.length)];
  // Tapered sections meet at a common ring. The part below the first fork
  // stays centred on the trunk collider even when the crown leans downriver.
  function limb(points,radii,n,colour,phase){
    let prev;
    for(let i=0;i<points.length;i++){
      const ring=[];
      for(let k=0;k<n;k++) ring.push(offset(points[i],phase+k*TAU/n,radii[i],0));
      if(prev) for(let k=0;k<n;k++){
        const j=(k+1)%n, light=.67+.36*(k%2)+rand()*.17;
        tri(prev[k],ring[k],prev[j],colour,light);
        tri(prev[j],ring[k],ring[j],colour,light*.92);
      }
      prev=ring;
    }
  }

  function roots(base,r,angle,colour){
    for(let k=0;k<5;k++){
      const a=angle+turn*k, tip=offset(base,a,r*(2.4+rand()*2.6),-.17);
      const ankle=offset(base,a,r*.69,r*(1.5+rand()*1.7));
      const bend=offset(base,a+.19,r*1.7,r*.51);
      for(const side of [-1,1]){
        const heel=offset(base,a+side*.7,r,-.13);
        tri(ankle,heel,bend,colour,side>0?.97:.71);
        tri(heel,tip,bend,side>0?colour:0x504728,.85);
      }
    }
  }

  // Each spray has a raised spine, drooping shoulders and a turned-up tip.
  // Successive whorls rotate and narrow so light breaks through at the edges.
  function fir(x,y,z,h,r,near){
    const base=[x,y,z], lean=rand()*TAU, tilt=h*(.016+rand()*.053);
    const axis=t=>offset(base,lean,tilt*t*t,h*t);
    const wood=pick(bark), needle=pick(pineNeedles);
    const first=Math.max(2.16/h+.086,.21+rand()*.15);
    const levels=near?8:5, spread=h*(.136+rand()*.093);
    limb([[x,y-(near?.64:2.6),z],axis(.37),axis(.94)],[r,r*.77,r*.09],near?6:3,wood,lean);
    if(near) roots(base,r,lean,wood);
    for(let i=0;i<levels;i++){
      const f=i/levels, t=first+(.96-first)*f;
      const count=(near?8:5)-Math.floor(f*3);
      const joint=axis(t), high=axis(Math.min(1,t+.18));
      for(let j=0;j<count;j++){
        const a=lean+turn*i+TAU*(j+rand()*.28)/count;
        const w=spread*(1-f*.88)*(.75+rand()*.46), drop=w*(.05+rand()*.32);
        const tip=offset(joint,a,w,-drop+.025*h);
        const left=offset(joint,a-3.8/count,w*.72,-drop);
        const right=offset(joint,a+3.8/count,w*.8,-drop*.85);
        const light=(.65+f*.52)*(.78+rand()*.44);
        tri(high,left,tip,needle,light);
        tri(high,tip,right,needle,light*1.15);
        if(near){
          tri(left,joint,right,needle,light*.61);
          tri(left,tip,right,needle,light*.8);
        }
      }
    }
  }

  // Stagger the sunny and shaded rings. The upper lobes and lower skirts
  // overlap, so the crown stays deep when seen from the opposite bank.
  function crown(p,w,depth,colour,a,n,light,far){
    const top=offset(p,a,w*.22,depth*.62), bottom=offset(p,a,-w*.12,-depth*.38);
    const upper=[],lower=[];
    for(let i=0;i<n;i++){
      const theta=a+TAU*(i+.25*rand())/n;
      upper.push(offset(p,theta,w*(.59+rand()*.39),depth*(.18+rand()*.25)));
      lower.push(offset(p,theta-.26,w*(.68+rand()*.42),-depth*(.02+rand()*.21)));
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n, u=upper[i],v=lower[i];
      tri(u,top,upper[j],colour,light*(1.06+rand()*.39));
      tri(u,upper[j],lower[j],colour,light*(.89+rand()*.23));
      tri(v,u,lower[j],colour,light*(.63+rand()*.3));
      tri(v,lower[j],bottom,colour,light*(.41+rand()*.25));
      if(!far && i%2===0){
        const theta=a+TAU*(i+.42)/n;
        const flank=offset(p,theta,w*(1.05+rand()*.29),depth*(.04+rand()*.25));
        const fringe=offset(flank,theta-.74,w*.23,-depth*(.14+rand()*.17));
        const cap=offset(flank,theta+.5,-w*.22,depth*.24);
        const tint=pick(oakLeaves);
        tri(u,cap,upper[j],tint,light*1.28);
        tri(u,flank,cap,tint,light);
        tri(cap,flank,upper[j],tint,light*1.12);
        tri(v,flank,u,tint,light*.87);
        tri(v,fringe,flank,tint,light*.93);
        tri(flank,fringe,lower[j],tint,light*.78);
        tri(flank,lower[j],upper[j],tint,light*.95);
      }
    }
  }

  function tree(x,y,z,h,r,far=false){
    const key=seed(x,z), shape=randomStream(key^91803);
    rand=randomStream(key);
    if(rand()<.42) return fir(x,y,z,h,r,!far);
    const base=[x,y,z], wood=pick(bark), phase=rand()*TAU;
    const fork=[x,y+Math.max(2.35,h*(.22+rand()*.15)),z];
    const crook=offset(base,phase,h*.069,h*.56);
    const apex=offset(crook,phase-.82,h*.082,h*.283);
    const spring=z>72 && (Math.abs(x-400)<52 || Math.abs(x-192)<34);
    const autumn=z>72 && x>1800;
    const leaves=spring?[0xcf8590,0xe4acaf,0x839847,0x9da547]:autumn?[0xbb6831,0xe3a847,0x647435]:oakLeaves;
    const hue=pick(leaves), span=h*(.21+rand()*.09);
    limb([[x,y-.72,z],fork,crook,apex],[r,r*.87,r*.59,r*.19],far?3:6,wood,phase);
    if(!far) roots(base,r,phase,wood);
    for(let i=0;i<4;i++){
      const a=phase+turn*i, start=i<2?fork:crook;
      const elbow=offset(start,a+.37,span*.6,h*(.081+shape()*.074));
      const bud=offset(elbow,a-.28,span*(.34+shape()*.57),h*(.11+shape()*.067));
      const shade=.88+i*.072, w=span*(.71+shape()*.31);
      if(far){
        tri(offset(start,a+1.57,r*.54,0),offset(start,a-1.57,r*.54,0),bud,wood,.84);
        crown(bud,w*1.25,w*1.65,hue,a,4,shade,true);
        continue;
      }
      limb([start,elbow,bud],[r*.57,r*.39,r*.13],3,wood,a);
      crown(bud,w*1.1,w*1.64,hue,a,7,shade,false);
    }
    crown(apex,span*(far?1.16:1.02),span*1.58,hue,phase,far?4:8,1.16,far);
  }
  function pine(x,y,z,h,r){
    rand=randomStream(seed(x,z));
    fir(x,y,z,h,r,false);
  }
  return {pine,tree};
}
