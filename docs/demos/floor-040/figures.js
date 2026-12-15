import * as T from 'three';
import {box,shape,sphere,paint,lit,put} from './world.js';
const joint=(p,x,y,z)=>put(p,new T.Group(),x,y,z);
const cone=(p,m,x,y,z,r,h,n=6)=>shape(p,new T.ConeGeometry(r,h,n),m,x,y,z);
const tube=(p,m,x,y,z,a,b,h,n=10)=>shape(p,new T.CylinderGeometry(a,b,h,n),m,x,y,z);
const steel=paint(0x9caeb6,{metalness:.38,roughness:.32}),gold=paint(0xe3b264,{metalness:.3});
const boot=paint(0x352d30),ivory=paint(0xf9efda),dark=paint(0x192337),aqua=lit(0x88fcff);
const jewel=(p,m,x,y,z,r)=>shape(p,new T.OctahedronGeometry(r),m,x,y,z);

// Each outfit has a separate silhouette, with independently rigged elbows, knees and cloth.
export function scout(color=0x175468){
  const alt=color!==0x175468;
  const root=new T.Group(),b=joint(root,0,.91,0);
  const coat=paint(color),hair=paint(alt?0x6a3428:0x43364b),skin=paint(0xf1c19f);
  const sash=paint(alt?0xe7ad4b:0x61d9d4);
  const chest=(m,y,a,d,h)=>{const t=tube(b,m,0,y,0,a,d,h);t.scale.z=.64;return t};
  chest(coat,.27,.235,.16,.5);chest(dark,-.04,.17,.225,.23);
  chest(steel,.38,.228,.21,.176);chest(gold,.285,.212,.2,.028);
  chest(boot,.055,.193,.193,.08);box(b,gold,0,.052,.126,.094,.074,.022);
  for(const k of [-1,1]){
    box(b,boot,.17*k,.04,.078,.086,.104,.09);
    box(b,gold,.17*k,.055,.126,.06,.018,.01);
    const flap=box(b,coat,k*.161,-.13,.005,.12,.28,.242);
    flap.rotation.z=k*.15;
  }
  box(b,boot,0,.259,.146,.055,.53,.024).rotation.z=.52;
  jewel(b,aqua,0,.39,.169,.045);
  chest(sash,.51,.196,.224,.108);
  chest(coat,.561,.19,.197,.044);
  const head=joint(b,0,.71,0);
  sphere(head,skin,0,0,.009,.132,.164,.139);
  sphere(head,hair,0,.057,-.032,.157,.155,.166);
  for(let i=0;i<17;i++){
    const a=i*2*Math.PI/17;
    const lock=joint(head,0,.028,0);lock.rotation.y=a;
    const front=Math.cos(a)>.55;
    const length=(front?.124:.228)+.036*Math.sin(i*7);
    const strand=cone(lock,hair,0,.055-length*.38,.135,.066,length,5);
    strand.rotation.set(3.28+Math.cos(i)*.22,0,.25);
    strand.scale.z=.61;
  }
  if(alt){
    const tail=joint(head,0,.085,-.145);
    sphere(tail,gold,0,0,-.01,.055,.056,.04);
    cone(tail,hair,0,-.123,-.09,.089,.39).rotation.x=3.59;
  }
  for(const k of [-1,1]){
    sphere(head,skin,k*.13,-.018,.008,.018,.04,.025);
    sphere(head,ivory,k*.053,-.016,.135,.033,.022,.009);
    sphere(head,dark,k*.053,-.016,.14,.016,.023,.009);
    sphere(head,aqua,k*.052,-.01,.15,.005,.005,.003);
    box(head,hair,k*.053,.012,.143,.059,.007,.009).rotation.z=.12*k;
  }
  box(head,paint(0xb16f5f),0,-.086,.13,.033,.005,.004);
  const coatTail=joint(b,0,.46,-.132);
  for(const k of [-1,1]){
    const half=joint(coatTail,.09*k,0,0);half.rotation.z=.12*k;
    const l=alt?.41:.84;
    box(half,coat,0,-l/2,0,.215,l,.043);
    box(half,gold,0,-l+.018,-.024,.22,.024,.009);
    box(half,sash,.085*k,-l/2,-.024,.012,l,.009);
  }
  // A sheathed blade reads across the back even from the default follow camera.
  const sheath=joint(b,0,.25,-.257);sheath.rotation.z=-.63;
  box(sheath,dark,0,-.21,0,.086,1.04,.067);
  for(const y of [.29,.21,-.5,-.71])box(sheath,gold,0,y,0,.103,.038,.083);
  const blade=joint(sheath,0,.34,0);
  const flash=new T.MeshStandardMaterial({color:0xd8edf7,metalness:.58,roughness:.19,emissive:0x51d7ff});
  const point=jewel(blade,flash,0,-.54,0,.08);point.scale.set(.73,7,.31);
  box(blade,gold,0,0,0,.34,.036,.067);
  box(blade,boot,0,.147,0,.046,.28,.052);
  for(let i=0;i<5;i++)box(blade,steel,0,.07+i*.04,0,.052,.012,.059);
  jewel(blade,aqua,0,.309,0,.048);
  const limbs=[-1,1].map(k=>{
    const hip=joint(b,k*.103,-.063,0),knee=joint(hip,0,-.416,0);
    tube(hip,dark,0,-.205,0,.096,.073,.416);
    tube(hip,boot,0,-.289,0,.089,.088,.062);
    tube(knee,boot,0,-.174,0,.079,.064,.36);
    tube(knee,steel,0,-.135,0,.089,.069,.24,7);
    sphere(knee,steel,0,-.014,.057,.076,.09,.055);
    tube(knee,gold,0,-.27,0,.071,.074,.024);
    sphere(knee,boot,0,-.372,.05,.082,.071,.16);
    const arm=joint(b,k*.24,.429,0),fore=joint(arm,0,-.298,0);
    tube(arm,coat,0,-.143,0,.073,.06,.297);
    for(let i=0;i<(k<0?3:2);i++){
      const pauldron=tube(arm,i===1?gold:steel,0,.014-i*.054,0,.085,.12,.10,8);
      pauldron.rotation.z=k*.16;
    }
    tube(fore,boot,0,-.145,0,.06,.046,.29);
    tube(fore,steel,0,-.133,0,.072,.052,.191,8);
    tube(fore,gold,0,-.232,0,.059,.058,.023);
    sphere(fore,boot,0,-.295,.008,.052,.072,.057);
    return {k,hip,knee,arm,fore};
  });
  const hand=joint(limbs[1].fore,0,-.30,0);
  hand.rotation.x=-1.87;
  const shade=shape(root,new T.CircleGeometry(.37,28),new T.MeshBasicMaterial({color:0x12202b,transparent:true,opacity:.24,depthWrite:false}),0,.024,0);
  shade.rotation.x=-Math.PI/2;shade.castShadow=false;
  return {root,pose(t,stride,walk,combat=null){
    const cut=combat?.move&&combat.age<(combat.move==='combo'?.97:.4);
    const moving=walk>.02;
    if(blade.parent!==(combat?hand:sheath)){
      (combat?hand:sheath).add(blade);
      blade.position.y=combat?-.12:.34;
    }
    point.visible=!!combat;
    flash.emissiveIntensity=cut?1.6:.04;
    head.rotation.y=moving?0:Math.sin(t*.66)*.1;
    b.position.y=.91+.007*Math.sin(t*2.9)+.038*Math.abs(Math.cos(stride))*walk;
    b.rotation.set(.145*walk,cut?.94*Math.sin(combat.age*11-1.8):0,combat?.guard?.14:0);
    coatTail.rotation.x=.08+.15*walk+.034*Math.sin(t*3);
    sheath.position.z=-.251-.042*walk;
    for(const {k,hip,knee,arm,fore} of limbs){
      const swing=Math.sin(stride)*k*walk;
      hip.rotation.x=-.66*swing;
      knee.rotation.x=.07+Math.max(0,Math.cos(stride)*k)*.85*walk;
      arm.rotation.x=.55*swing;arm.rotation.z=k*.104;
      fore.rotation.x=-.19-walk*.67;
    }
    if(combat){
      const r=limbs[1];r.arm.rotation.z=cut?.88:.30;
      r.arm.rotation.x=cut?-1.24:combat.guard?-1.38:-.28;r.fore.rotation.x=-.52;
      if(combat.roll>0){
        b.rotation.x=(1-combat.roll/.38)*Math.PI*2;b.position.y=.74;
        for(const {hip,knee} of limbs){hip.rotation.x=-1.34;knee.rotation.x=1.68}
      }
    }
  }};
}

export function beast(kind){
  const wolf=kind==='wolf',root=new T.Group(),body=joint(root,0,wolf?.77:.76,0);
  const fur=paint(wolf?0x627992:0x794535),mane=paint(wolf?0xc8e4e5:0x382f38);
  const snout=paint(wolf?0xe1e6de:0x473033),eye=lit(0xff623d);
  const bulk=(p,m,x,y,z,a,b,c)=>{
    const o=shape(p,new T.IcosahedronGeometry(1,1),m,x,y,z);o.scale.set(a,b,c);return o;
  };
  bulk(body,fur,0,0,0,wolf?.323:.49,wolf?.355:.55,.80);
  const neck=joint(body,0,.056,.57),head=joint(neck,0,.12,.21);
  bulk(neck,mane,0,.04,-.076,wolf?.39:.505,wolf?.46:.55,.41);
  bulk(head,fur,0,0,0,.29,.31,.385);
  bulk(head,snout,0,-.107,.308,.199,.137,.252);
  bulk(head,dark,0,-.078,.497,.132,.085,.085);
  const legs=[];
  for(const side of [-1,1]){
    const ear=cone(head,fur,side*.19,.316,-.05,.132,wolf?.35:.22,4);ear.rotation.z=-side*.25;
    bulk(head,dark,side*.177,.04,.257,.076,.055,.045);
    bulk(head,eye,side*.176,.038,.284,.049,.028,.028);
    const brow=bulk(head,fur,side*.171,.092,.257,.094,.038,.074);
    brow.rotation.z=side*.32;
    if(wolf){
      const inside=cone(head,paint(0x34435a),side*.19,.316,.007,.076,.198,4);
      inside.rotation.z=-side*.25;
    }
    for(const lift of [-1,1]){
      bulk(body,mane,side*(wolf?.261:.392),.103,.28+lift*.118,.059,.091,.16).rotation.x=-.36;
    }
    if(!wolf){
      cone(head,ivory,side*.217,-.017,.41,.059,.398).rotation.z=-side*.38;
      cone(head,gold,side*.328,.178,.042,.098,.57).rotation.set(-.93,0,-side*.74);
    }
    for(let i=0;i<4;i++){
      const tuft=cone(neck,mane,side*(.26+i*.021),.24-i*.109,-.242,.172,.49,5);
      tuft.rotation.set(-1.96,0,-side*.54);
    }
    for(const end of [-1,1]){
      const upper=joint(body,side*(wolf?.205:.30),-.073,end*.484);
      const lower=joint(upper,0,-.317,end*.054);
      bulk(upper,fur,0,-.141,0,.132,.262,.149);
      tube(lower,dark,0,-.152,0,.082,.056,.309,7);
      bulk(lower,mane,0,-.311,.04,.083,.064,.125);
      legs.push({upper,lower,side,end});
    }
  }
  for(let i=0;i<5;i++)cone(body,mane,0,(wolf?.33:.495)-i*.013,.313-i*.181,.115,wolf?.22:.31).rotation.x=-.72;
  const tail=joint(body,0,.081,-.65);
  bulk(tail,fur,0,-.103,-.243,.125,.136,.39);
  cone(tail,mane,0,-.18,-.56,.124,.327).rotation.x=-1.91;
  return {root,pose(t,stride,pace,attention=0){
    body.position.y=(wolf?.77:.76)+Math.abs(Math.cos(stride))*.045*pace+.014*Math.sin(t*3);
    neck.rotation.x=(wolf?.08:.21)+.16*Math.sin(t*2)+.06*pace;
    neck.rotation.x+=attention*(wolf?-.43:.79);
    neck.rotation.y=.14*Math.sin(t*.93)+attention*(wolf?.38:.08);tail.rotation.y=.41*Math.sin(t*3);
    for(const {upper,lower,side,end} of legs){
      const f=side*end;
      upper.rotation.x=f*Math.sin(stride)*.45*pace;
      lower.rotation.x=Math.max(0,f*Math.cos(stride))*.52*pace;
    }
  }};
}
