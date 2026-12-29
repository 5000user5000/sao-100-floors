// MIT · ai_assisted: true · human_reviewed: false
// 月桂城雨後。靜止的落葉、花瓣及背風處的石縫草，不加入碰撞或互動清單。
import * as T from 'three';

export function rainTraces(group){
  // Art-directed pockets with their own stable seed, independent of the town's RNG.
  let seed=541307;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=list=>list[Math.floor(rand()*list.length)];
  const {PI,cos,sin}=Math,tau=2*PI;
  const positions=[],colors=[],tint=new T.Color();
  function tri(c,a,b,d,base=1,mid=1,tip=1){
    positions.push(...a,...b,...d);
    tint.setHex(c);
    for(const k of [base,mid,tip])colors.push(tint.r*k,tint.g*k,tint.b*k);
  }
  // The gutter edging and drain grates in outside.js rise above the two paving levels.
  function height(x,z){
    const d=Math.abs(x);
    if(z<13.91){
      if(d>=3.345&&d<3.435)return .021;
      if(d>=3.465&&d<3.815)return .022;
      if(d>=3.815&&d<3.95)return .013;
    }
    return d>=3.98&&d<=8.36&&z<=18.5?.004:0;
  }
  function axis(x,z,a){
    const dx=cos(a),dz=sin(a),y=height(x,z);
    return (l,w,h)=>[x+l*dx-w*dz,y+h,z+l*dz+w*dx];
  }
  const moss=[0x405335,0x546337,0x61753d,0x556344];
  const grit=[0x75685c,0x6a6666,0x998574,0x8d8073,0x51494b];
  const herbs=[0x6e8944,0x698035,0xa9ad47,0x426949,0x678f5b];
  const autumn=[0xc57328,0xe3a938,0xc55032,0xe7bd53,0xa95028,0xc6a55b];
  const fresh=[0xe37978,0xe3aa9a,0xdda32d,0xeae0be,0xc54861];
  // Stone chips have a raised, off-centre cap. Moss spreads into low, uneven pads.
  function mound(x,z,w,d,h,plant){
    const at=axis(x,z,rand()*tau),n=plant?7:5;
    const c=pick(plant?moss:grit),cap=at(.08*w,-.07*d,h);
    const ring=[],feet=[];
    for(let j=0;j<n;j++){
      const angle=tau*j/n,r=.78+.36*rand(),u=w*cos(angle)*r,v=d*sin(angle)*r;
      feet.push(at(u,v,-.002));
      ring.push(at(u*.74,v*.74,h*(.39+.42*rand())));
    }
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      tri(c,ring[j],cap,ring[k],.68,1.16,.74);
      tri(c,feet[j],ring[j],ring[k],.39,.72,.62);
      tri(c,feet[j],ring[k],feet[k],.39,.65,.46);
    }
  }
  // Blades arch away from each tuft, narrowing above a shared shaded crown.
  function tuft(x,z,h){
    const start=tau*rand(),n=h>.12?8:5;
    for(let i=0;i<n;i++){
      const a=start+2.4*i,at=axis(x,z,a);
      const t=h*(.61+.58*rand()),bend=t*(.25+rand()*.69),w=.009+t*.048;
      const left=at(.013,-w*.53,0),right=at(.013,w*.53,0);
      const l=at(.31*bend,-w,.63*t),r=at(.31*bend,w,.63*t);
      const end=at(bend,.018*(rand()-.5),t*(1.11-.29*bend/t));
      const c=pick(herbs);
      tri(c,left,right,r,.21,.26,.74);
      tri(c,left,r,l,.21,.74,.93);
      tri(c,l,r,end,.92,.76,1.37);
    }
  }
  // A raised vein folds each laurel leaf. A washed petal instead cups around its centre.
  function fallen(x,z,a,len,petal){
    const at=axis(x,z,a),w=len*(petal?.39:.204),c=pick(petal?fresh:autumn);
    const curl=rand()*.016;
    const root=at(-len*.47,0,.003),spine=at(0,0,petal?.004:.012);
    const tip=at(len*.53,.05*len,.007+curl);
    for(const s of [-1,1]){
      const edge=at(len*(petal?.157:-.028),w*s,petal?.012+curl*.27:.005);
      tri(c,root,edge,spine,.53,.91,1.08);
      tri(c,spine,edge,tip,1.08,.91,1.19);
    }
  }
  function pocket(x,z,r,h,across=false){
    // Roots sit in joints beside the planter walls and at the foot of the gate.
    for(let j=-1;j<=1;j++){
      const u=r*.66*j,v=(rand()-.5)*r*.36;
      const px=x+(across?u:v),pz=z+(across?v:u);
      mound(px,pz,r*(.21+.24*rand()),r*.31,.014+.018*rand(),true);
      tuft(px,pz,h*(.57+.57*rand()));
      if(j)tuft(px+.07*cos(u*23),pz+.063*sin(u*21),h*.48);
    }
    for(let i=0;i<4;i++){
      const w=.019+rand()*.043,a=rand()*tau;
      mound(x+cos(a)*r*.78,z+sin(a)*r,w,w*(.48+rand()*.32),w*.62,false);
    }
  }
  // Florist, stall and two stone tree beds. Leave the path to the green doors clear.
  for(const [x,z,r,h] of [
    [-6.84,.66,.41,.23],[-6.98,1.52,.28,.16],[-6.18,2.64,.17,.1],
    [-6.08,5.63,.16,.145],[-6.64,7.23,.49,.23],[-5.43,.59,.31,.16],
    [-5.28,-1.62,.32,.19],[-4.96,7.78,.19,.17],[-4.78,9.73,.42,.21],
    [-4.28,-4.18,.22,.17],[-4.69,-5.98,.26,.16],[-7.49,10.15,.48,.25],
    [-7.54,13.91,.48,.29],[4.31,2.54,.31,.22],[4.35,.95,.18,.11],
    [4.55,-.81,.16,.12],[6.54,4.3,.32,.16],[7.11,9.48,.33,.22],
    [5.38,-2.16,.27,.18],[6.01,10.57,.22,.23],[7.42,12.61,.43,.23],
    [-7.25,15.44,.3,.17],[-7.21,16.91,.43,.24]
  ])pocket(x,z,r,h);
  for(const side of [-1,1]){
    for(const [x,z,r,h] of [[3.88,19.21,.42,.29],[5.51,18.02,.49,.23],
      [6.38,18.01,.34,.33],[7.69,18.09,.49,.27],[8.4,17.89,.29,.22]]){
      pocket(x*side,z,r,h,true);
    }
    // Thin shoots along the outside edge of the brass rain channels.
    for(const row of [0,2,5,8,11,14,16]){
      const z=13.4-row*1.04+.5;
      if((side<0&&Math.abs(z-4)<1.4)||(side>0&&Math.abs(z-7)<1.6))continue;
      tuft(3.99*side,z,.059+rand()*.08);
      tuft(4.026*side,z+.095,.044+rand()*.04);
      mound(4.085*side,z-.072,.039,.027,.021,false);
    }
  }
  // Drifts curve into the gutter. Pink and ivory petals collect beside the flower cart.
  function drift(x,z,dx,dz,count,spread,petals=false){
    for(let i=0;i<count;i++){
      const t=rand(),s=spread*(rand()+rand()-1);
      const u=x+t*dx+s+.13*sin(t*6),v=z+t*dz+spread*(rand()-.5);
      if(Math.abs(u)<3.36)continue;
      fallen(u,v,rand()*tau,(.078+.091*rand())*(petals?.65:1),petals);
    }
  }
  drift(-4.92,5.36,.98,1.53,67,.63,true);
  drift(-5.91,1.63,1.35,1.18,28,.39,true);
  drift(-5.52,7.91,1.92,3.07,54,.54);
  drift(4.66,.24,-1.13,3.25,57,.65);
  drift(-4.63,-5.63,.91,4.56,46,.49);
  drift(7.04,17.81,-3.61,-1.11,32,.67);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const material=new T.MeshStandardMaterial({
    side:T.DoubleSide,vertexColors:true,roughness:.58,metalness:0
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name='月桂城・雨後花痕';
  mesh.receiveShadow=true;
  mesh.visible=false;
  group.add(mesh);
  return {
    setVisible(visible){mesh.visible=!!visible},
    dispose(){mesh.removeFromParent();geometry.dispose();material.dispose()}
  };
}
