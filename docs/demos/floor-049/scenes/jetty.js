// Floor 049 · reedwater landing. ai_assisted: true · human_reviewed: false
import {lake} from '../render/basin.js';
// Keep the authored boat and pier coordinates local to the basin.
export function buildJetty(T,terrain,part,ground){
  const base=lake.base-terrain.userData.apronY(lake.x,lake.z);
  const post=new T.CylinderGeometry(1,1,1,10);
  const cord=new T.CylinderGeometry(1,1,1,5,1,true);
  const up=new T.Vector3(0,1,0);
  const piece=(c,x,y,z,w,h,d,q,g)=>part(c,x-1100,y+base,z-164,w,h,d,q,g);
  const pole=(c,x,y,z,r,h)=>piece(c,x,y,z,r,h,r,null,post);
  function rod(c,a,b,r){
    const v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=v.length();
    piece(c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,len,r,
      new T.Quaternion().setFromUnitVectors(up,v.normalize()),cord);
  }
  function line(a,b,sag){
    let p=a;
    for(let k=1;k<=8;k++){
      const t=k/8, q=a.map((v,i)=>v+(b[i]-v)*t-(i===1?4*sag*t*(1-t):0));
      rod(0xb48049,p,q,.029);p=q;
    }
  }
  const oak=0x70432d, brass=0xd69a47, dark=0x392f34;
  piece(oak,1080,5.79,98.5,4.56,.19,33);
  for(let j=0;j<88;j++){
    const z=82+.375*(j+.5);
    piece([0xaf7142,0xc28953,0xb27948,0x9b5e34,0xb67b47][(j*j+3*j)%5],1080,5.924,z,4.6,.152,.357);
    for(const s of [-1,1])piece(dark,1080+1.79*s,6,z,.05,.014,.05);
  }
  for(const s of [-1,1]){
    const x=1080+2.08*s;
    piece(oak,x,5.58,98.5,.35,.39,33);
    for(let k=0;k<=8;k++){
      const z=82.5+4*k;
      pole(oak,x,3.17,z,.18,7.32);
      pole(dark,x,6.68,z,.195,.17);
      pole(brass,x,6.82,z,.197,.065);
      if(k<8)line([x,6.58,z],[x,6.58,z+4],.31);
      if(k===0 || k===8){
        pole(dark,x,6.91,z,.21,.1);
        pole(0xffce70,x,7.16,z,.158,.42);
        pole(dark,x,7.4,z,.22,.08);
        pole(brass,x,7.49,z,.075,.11);
      }
    }
  }
  // A clinker-built skiff. The hull curves up towards both stems.
  const cx=1085,cz=108.5;
  const half=t=>1.25*(1-.96*t*t);
  function edge(t,s,v){
    return [cx+s*half(t)*(.48+.52*v),3.78+.98*v+.42*t*t,cz+3.75*t];
  }
  const hull=new T.BufferGeometry();
  for(const s of [-1,1]) for(let j=0;j<14;j++){
    const a=j/7-1,b=(j+1)/7-1;
    for(let k=0;k<4;k++){
      const v=k/4,w=v+.25;
      const p=edge(a,s,v),q=edge(b,s,v),r=edge(b,s,w),u=edge(a,s,w);
      hull.setAttribute('position',new T.Float32BufferAttribute([...p,...q,...r,...p,...r,...u],3));
      part([dark,0x234c54,0x347979,0x87472d][k],-1100,base,-164,1,1,1,null,hull);
    }
    rod(brass,edge(a,s,1),edge(b,s,1),.052);
    if(j%2===1)rod(oak,edge(a,s,0),edge(a,s,1),.053);
  }
  for(let i=-7;i<=7;i++){
    const t=i/8;
    piece(oak,cx,4.09+.26*t*t,cz+3.75*t,1.39*half(t),.14,.47);
  }
  for(const t of [-.53,0,.53])piece(0xcb9152,cx,4.59,cz+t*3.75,1.94*half(t),.11,.44);
  for(const s of [-1,1]){
    rod(oak,[cx+s*.38,4.74,cz-1.94],[cx+s*.57,4.74,cz+1.94],.041);
    piece(0xad633a,cx+s*.57,4.74,cz+2.08,.23,.073,.74);
    line([1082.08,6.57,cz+4*s],edge(.83*s,-1,1),.39);
  }
  hull.dispose();post.dispose();cord.dispose();
}
