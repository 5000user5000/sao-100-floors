// Floor 049 · mill yard. ai_assisted: true · human_reviewed: false
import {mill,contour} from '../render/wilds.js';

// All parts are baked into the mill's existing vertex-colour batch.
export function buildHarvest(T,terrain,part){
  const ground=terrain.userData.apronY, base=ground(mill.x,mill.z);
  const height=(u,d)=>ground(mill.x+u,mill.z+d)-base;
  const rot=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z));
  const stalk=new T.CylinderGeometry(.18,.32,.69,9,1,true);
  const crown=new T.CylinderGeometry(.29,.17,.43,9);
  const band=new T.CylinderGeometry(.2,.2,.052,10,1,true);
  const grain=new T.OctahedronGeometry(1,0);
  function sheaf(u,y,d,s){
    part(0xc48633,u,y+.345*s,d,s,s,s,null,stalk);
    part(0xe7a63c,u,y+.895*s,d,s,s,s,null,crown);
    for(const h of [.63,.703]) part(0x8c4427,u,y+h*s,d,s,s,s,null,band);
    for(let j=0;j<10;j++){
      const a=j*2.4,r=j<7?.235:.09;
      const x=Math.cos(a)*s,z=Math.sin(a)*s;
      part(j%3?0xffc348:0xffde7a,u+r*x,y+(1.1+.065*Math.sin(j))*s,d+r*z,
        .103*s,.185*s,.108*s,rot(0,-a,-r*1.5),grain);
      part(j%2?0xf2be52:0xe6a33d,u+.245*x,y+.31*s,d+.245*z,
        .045*s,.67*s,.038*s,rot(0,-a,.205));
    }
  }
  // Sit on the bare shoulder between the wheat and the dry-stone sill.
  for(const [u,row,s] of [[-19,2,1.1],[-18.26,2,.95],[-8,2,1.04],
    [-7.26,2,1.18],[6,2,.94],[6.7,2,1.08],[14,3,1.03],[15,3,.88]]){
    const d=contour(u,row)-.79;
    sheaf(u,height(u,d)-.08,d,s);
  }

  // Park across the apron to the left of the mill door, shafts towards it.
  const u=-5.7,d=-7.4, y=(height(u,d-.74)+height(u,d+.74))*.5-.025;
  const timber=0x6e3824, oak=0xbb7741, iron=0x433840;
  const cart=(col,x,h,z,...args)=>part(col,u+x,y+h,d+z,...args);
  const tyre=new T.TorusGeometry(.49,.048,5,20);
  const rim=new T.TorusGeometry(.435,.065,5,20);
  const hub=new T.CylinderGeometry(.105,.105,.28,10);
  cart(iron,0,.53,0,.12,.12,1.78);
  for(let j=-2;j<=2;j++) cart(j%2?oak:0x935632,0,.72,j*.233,1.9,.09,.223);
  for(const side of [-1,1]){
    const z=side*.74;
    cart(iron,0,.53,z,1,1,1,null,tyre);
    cart(timber,0,.53,z,1,1,1,null,rim);
    for(let j=0;j<5;j++) cart(oak,0,.53,z,.86,.055,.064,rot(0,0,j*Math.PI/5));
    cart(timber,0,.53,z,1,1,1,rot(Math.PI/2,0,0),hub);
    cart(0xe2ab52,0,.53,z+side*.15,.12,.12,.043);
    cart(timber,.68,.625,side*.41,3.46,.113,.106);
    cart(iron,2.17,.625,side*.41,.08,.125,.119);
    const foot=height(u+.81,d+side*.41)-y-.05;
    cart(timber,.81,(.62+foot)/2,side*.41,.106,.62-foot,.106);
    for(const x of [-.86,.86]){
      cart(timber,x,.99,side*.595,.09,.75,.09);
      cart(iron,x,1.32,side*.595,.11,.077,.11);
    }
    for(let j=0;j<3;j++){
      const h=.84+j*.171;
      cart(j===1?0x9b532d:oak,0,h,side*.538,1.91,.14,.06);
      cart(oak,side*.92,h,0,.06,.14,1.01);
    }
    for(let j=-1;j<=1;j++) sheaf(u+j*.58,y+.765,d+side*.248,.75+.08*Math.cos(side+j));
  }
  for(const geom of [stalk,crown,band,grain,tyre,rim,hub]) geom.dispose();
}
