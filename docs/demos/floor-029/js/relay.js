// 渡誌的驛站和拾取點，沿用鎮上的材質、積雪、燈暈及風向。
import * as THREE from 'three';
import { mat4, snowSlab } from './build.js';
import { sites, stamps, seams, legs } from './ledger.js';
const brass='#e7ac59', blue='#225363', dark='#5a3e30', red='#bb442c', oak='#ac7854';

export function buildRelay(W,k,flags) {
  const wood=(x,y,z,w,h,d,c=dark,rz=0)=>k.box('wood',w,h,d,mat4(x,y,z,0,0,rz),c);
  const pin=(x,y,z,r,h,c=brass)=>k.cyl('iron',r,r,h,mat4(x,y,z),c,10);
  const snow=(x,y,z,w,d)=>k.add('snow',snowSlab(w,d,.12,12,6,4),mat4(x,y,z));
  function crate(x,y,z,a,c) {
    k.at(mat4(x,y,z,0,a),()=>{
      k.box('boards',.72,.48,.56,mat4(0,.24,0),c);
      for(const s of [-1,1]) {
        k.box('iron',.05,.505,.59,mat4(s*.22,.24,0),'#454440');
        wood(0,.23,s*.305,.76,.062,.035,oak,s*.49);
      }
      snow(-.1,.48,.02,.48,.52);
    });
  }
  function shelter(id) {
    for(const s of [-1,1]) {
      wood(s*1.38,1.21,0,.18,3.5,.21);
      for (const h of [.24,.34,1.04,2.56]) pin(s*1.38,h,0,.16,.064);
      wood(s*.99,2.36,0,.14,1.06,.15,oak,-s*.89);
      k.at(mat4(.92*s,3.09,0,0,0,-s*.36),()=>{
        k.box('tile',2.04,.15,2.25,mat4(),blue);
        snow(0,.08,0,2.09,2.29);
        for(const z of [-1.08,1.08]) {
          wood(0,-.13,z,2.14,.19,.14);
          wood(0,-.10,z*1.07,2.12,.045,.03,brass);
        }
        for(let i=0;i<5;i++) k.cyl('ice',.006,.038,.12+.115*(i%3),mat4(s*1.01,-.13,-.78+i*.34),'#bce6ff');
      });
    }
    wood(0,2.7,0,3.4,.16,.2);
    k.box('boards',2.58,1.45,.14,mat4(0,1.61,-.21),blue);
    for(const s of [-1,1]) {
      for(let i=0;i<3;i++) {
        const x=(i-1)*.61;
        k.box('cloth',.51,.71,.018,mat4(x,1.77,-.21+s*.09,0,0,.11-i*.09),'#ffedc2');
        for(let j=0;j<4;j++) wood(x,1.91-j*.09,-.21+s*.105,j%2?.35:.23,.025,.014,dark);
        k.cyl('iron',.047,.047,.03,mat4(x+.12,1.55,-.21+s*.118,1.57),red);
      }
      k.lantern(1.08,2.04,s*.48,1.1);
      k.beam('iron',[1.08,2.3,s*.48],[1.08,2.76,s*.48],.024,.024,brass);
    }
    wood(0,.84,0,2.8,.14,.91,oak);
    k.lampAt(1.08,2.04,.5);
    crate(-.52,.93,.23,.14,id==='west'?red:oak);
    crate(.91,.05,.14,.04,blue);
    if(id==='weigh') {
      pin(.54,1.28,.29,.04,.76);
      wood(.54,1.58,.29,.77,.06,.06,brass);
      for(const s of [-1,1]) {
        pin(.54+.31*s,1.39,.29,.012,.36);
        k.cyl('iron',.13,.17,.048,mat4(.54+.31*s,1.2,.29),brass);
      }
    }
  }
  function chime() {
    for(const s of [-1,1]) {
      wood(s*.74,1.05,0,.18,3,.18);
      wood(s*.74,.28,0,.25,.25,1.02);
      pin(s*.74,2.05,0,.15,.15);
      wood(s*.52,2.12,0,.09,.77,.1,oak,-s*.75);
    }
    wood(0,2.47,0,2.16,.21,.29);
    snow(0,2.58,0,2.21,.32);
    for(const [b,t,h,y] of [[.5,.38,.13,1.33],[.39,.27,.58,1.68],[.27,.14,.15,2.04],[.07,.07,.33,2.22]]) k.cyl('iron',b,t,h,mat4(0,y,0),brass,16);
    for(const h of [1.41,1.52,1.91]) pin(0,h,0,.73-h*.22,.044,blue);
    pin(0,1,0,.039,.66);pin(0,.81,0,.092,.22,red);
    k.lantern(.94,2,0,.82);
  }
  const points=Object.values(sites);
  for(const s of points) {
    const {x,z,id,kind}=s, y=W.floorY(x,z), a=({post:1.8,west:2.83,east:3.4,weigh:-.72})[id] || 0;
    if(W.onIce(x,z)) W.ice.thicken(x,z,6,.89);
    const prominent=kind==='hut'||kind==='bell';
    if(prominent) {
      const h=kind==='hut'?4.7:3.7;
      k.at(mat4(x,y,z),()=>pin(0,h-.67,0,.037,1.7));
      for(let j=0;j<3;j++) flags.push({x,y:y+h-.31*j,z,yaw:-.4,color:[red,'#ffe7ac',blue][j]});
    }
    k.at(mat4(x,y,z,0,a),()=>{
      if(kind==='hut') shelter(id);
      else if(kind==='bell') chime();
      else if(kind==='stamp'){
        pin(0,.4,0,.104,1.13,blue);
        pin(0,.84,0,.15,.1);pin(0,.1,0,.19,.18);
        k.cyl('iron',.205,.205,.105,mat4(0,1.02,0,.5),brass,12);
        k.cyl('cloth',.152,.152,.12,mat4(0,1.02,0,.5),red,12);
        k.box('cloth',.17,.02,.17,mat4(0,1.082,.034,.5,.78),'#fff2c9');
      } else if(kind==='seam') {
        if(s.mat==='resin'){
          k.cyl('wood',.39,.33,.71,mat4(0,.14,0),dark);
          snow(0,.49,0,.48,.53);
          for(const a of [-.6,0,.6]) pin(.3*Math.sin(a),.41,.3*Math.cos(a),.07,.26,brass);
        } else if(s.mat==='wire'){
          for(let j=0;j<8;j++) pin(0,.12+j*.056,0,j===0||j===7?.39:.3,.052,j===0||j===7?dark:'#db8448');
          pin(0,.31,0,.1,.62,oak);
        } else {
          for(let i=-2;i<=2;i++) k.cyl('cloth',.135,.024,.61+.1*(i%2),mat4(i*.133,.26,.14*(i%2),.12*i,0,-.28*i),['#5799ad','#93e5ee','#c6ffff'][Math.abs(i)],5);
        }
      } else {
        if(kind==='skiff'){
          for(const r of [-1,1]) {
            wood(0,.24,r*.6,3.7,.66,.1,blue);
            wood(0,.59,r*.6,3.8,.07,.12,brass);
            wood(2.18*r,.48,0,1.04,.5,1.24,oak,.56*r);
            for(let j=0;j<3;j++) wood(r*(.4+j*.59),.52,0,.22,.09,1.15,oak);
          }
        }
        wood(-.86,1,0,.11,2.45,.12);
        wood(-.61,2.11,0,.76,.11,.11);
        k.lantern(-.35,1.76,0,.92);
        crate(.17,kind==='skiff'?.57:0,0,-.11,blue);
        crate(.18,kind==='skiff'?1.09:.53,.04,.05,id==='pier'?red:oak);
      }
    });
    if(id==='west') {
      // 雪線驛的郵橇停在車道外。兩片撬板有各自的滑軌和彎頭。
      const xx=x+2.65, zz=z+.42, ay=-.59;
      k.at(mat4(xx,W.floorY(xx,zz),zz,0,ay),()=>{
        for(const q of [-1,1]){
          wood(0,.17,q*.43,2.54,.16,.11,oak);
          wood(0,.065,q*.43,2.55,.05,.12,brass);
          wood(1.49,.31,q*.43,.62,.17,.12,oak,.56);
          wood(-1.17,.71,q*.43,.12,1.11,.13,dark,.22);
          wood(.05,.77,q*.43,2.23,.12,.08,red);
        }
        for(let j=-3;j<=3;j++)wood(j*.35,.36,0,.31,.15,1.04);
        crate(-.48,.45,0,0,blue); crate(.36,.45,0,-.03,red);
        for(const q of [-1,1])k.beam('cloth',[-.95,.38,q*.51],[.92,1.04,-q*.45],.037,.046,red);
        k.beam('wood',[-1.29,1.23,.55],[-1.29,1.23,-.55],.09,.09,oak);
        k.lantern(-1.29,1.49,-.42,.7);
      });
      W.col.box(xx,zz,2.92,1.04,ay,1.1);
    }
    if(prominent || kind==='skiff') W.col.box(x,z,kind==='hut'?3:kind==='skiff'?5:1.79,kind==='skiff'?1.3:.87,a,prominent?3.4:1.2);
    else W.col.circle(x,z,kind==='stamp'?.15:kind==='seam'?.31:.62,kind==='seam'?.62:1.1,y-.1);
    if(!prominent && !['stamp','seam'].includes(kind)) W.col.circle(x-.86,z,.11,2.3);
  }
  // 拓印、採集和委託的提示共用一次繪製，離開視野便不提交。
  const jewels=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),new THREE.MeshBasicMaterial(),points.length);
  jewels.frustumCulled=false; jewels.name='渡誌'; W.g.add(jewels);
  const color=new THREE.Color();
  return G=>{
    const V=G.voyage, P=G.p.p, t=G.time;
    let n=0;
    const mark=(s,h,c)=>{
      if(!s||Math.abs(P.x-s.x)>56||Math.abs(P.z-s.z)>56) return;
      const y=W.floorY(s.x,s.z)+h+.09*Math.sin(t*2.1+s.x);
      jewels.setMatrixAt(n,mat4(s.x,y,s.z,0,t*1.7,0,.1,.19,.1));
      jewels.setColorAt(n++,color.set(c).multiplyScalar(1.65));
    };
    for(const s of stamps) if(V.available(s)) mark(s,1.55,'#ffba48');
    for(const s of seams) if(V.available(s)) mark(s,1.15,'#5ef7f2');
    for(const l of legs) mark(sites[l.steps[V.step[l.id]]?.[0]],3.08,'#c1aeff');
    jewels.count=n; jewels.visible=n>0;
    if(n) jewels.instanceMatrix.needsUpdate=jewels.instanceColor.needsUpdate=true;
  };
}
