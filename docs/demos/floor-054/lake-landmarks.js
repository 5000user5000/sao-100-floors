// ai_assisted: true · human_reviewed: true · MIT
import * as T from 'three';

// East landing, in the town scene. The shore itself has its own coordinates.
export const LAKE_TURN=Object.freeze({x:7,z:-7,halfWidth:2.66,lintel:4.06});

// The timber platform is outside the hunting ground. Use the same boundary
// for the overlook prompt, target acquisition and both sides of melee.
export const BLUFF=Object.freeze({x:10.4,z:-33.5,range:2.54});
export const onBluff=p=>Math.hypot(p.x-BLUFF.x,p.z-BLUFF.z)<=BLUFF.range;

// The lantern pavilion shares the red roof, eight supports and brass
// spindle with the one visible through the ballroom's main arch.
export function lanternPavilion({drum,strut,face,lamp,lights},x,z,r,base=0){
  const {sin,cos,PI}=Math,tau=2*PI;
  const shade=(color,intensity)=>new T.Color(color).multiplyScalar(intensity);
  const cream=0xf3d4a4,slate=0x465070,bronze=0xb37144,gilt=0xedb759,
    iron=0x324451,amber=0xffb458,red=0xa83837;
  const cyl=(type,color,y,d,h,style)=>drum(type,color,x,base+y*r,z,d*r,h*r,style);
  cyl('stone',slate,-.62,4.34,3.07);
  cyl('iron',gilt,.94,4.55,.18);
  cyl('stone',cream,1.16,4.12,.24);
  cyl('iron',iron,1.38,4.59,.21);
  for(let j=0;j<8;j++){
    const a=tau*(j+.5)/8,u=x+1.74*r*cos(a),v=z+1.74*r*sin(a);
    drum('stone',cream,u,base+3.37*r,v,.21*r,4.09*r);
    for(const y of [1.73,5.12])drum('iron',bronze,u,base+y*r,v,.41*r,.29*r);
    lamp(u,base+5.1*r,v,.132*r);
  }
  cyl('iron',gilt,2.08,1.66,1.42,'cap');
  cyl('glow',shade(0xffbc50,2.74),3.58,1.53,1.98,'cap');
  cyl('iron',bronze,4.68,1.17,.347,'cap');
  cyl('iron',iron,5.11,.143,.75);
  for(const y of [2.64,3.312,3.79,4.13])lights.push([x,base+y*r,z,5.8*r]);
  cyl('iron',iron,5.34,4.78,.316);
  cyl('iron',gilt,5.59,4.92,.19);
  for(let i=0;i<16;i++){
    const at=(a,t)=>{
      const radius=2.29*cos(t*PI/2)*r+.16*r;
      return [x+radius*cos(a),base+r*(5.672+2.41*sin(t*PI/2)),z+radius*sin(a)];
    };
    const a=tau*i/16,b=tau*(i+1)/16;
    for(let j=0;j<9;j++){
      const t=j/9,u=(j+1)/9;
      face('paint',i%2?red:0xbf4032,[at(a,t),at(a,u),at(b,u),at(b,t)]);
      if(i%2===0)strut('iron',gilt,at(a,t),at(a,u),.055*r);
    }
  }
  cyl('iron',gilt,8.14,.86,.25);
  cyl('iron',iron,8.85,.52,1.44,'cone');
  cyl('glow',amber,9.65,.128,.366);
  lights.push([x,base+9.62*r,z,r*2.68]);
}
