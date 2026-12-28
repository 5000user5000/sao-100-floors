// MIT · ai_assisted: true · human_reviewed: true
// Return the crossguard mark to the player at the foot of the north gate.
import * as T from 'three';
import {batch} from './machinery.js';

export function firstStep(parent){
  const root=new T.Group(),vignette=new T.Group();
  parent.add(root);root.add(vignette);root.visible=false;
  root.name='上行梯・第六人';vignette.name='舟的盾與小雨的花冠';
  const brass=0xfbc56a,blue=0x1c4066,stone=0x78758a,cream=0xf9dcb2;
  const leaf=new T.DodecahedronGeometry(.5);
  batch(root,b=>{
    for(let i=0;i<7;i++){
      const y=.155*(i+1),z=-16.93-i*.44;
      b(stone,0,y*.5,z,4.84,y,.44);
      b(cream,0,y,z,4.84,.035,.44);
      b(blue,0,y+.022,z,2.1,.024,.445);
      b(brass,0,y-.038,z+.225,4.8,.034,.03);
      for(const s of [-1,1]){
        b(brass,s*.97,y+.04,z,.045,.01,.44);
        b(i%2?0x746485:0x988784,s*2.15,y*.5+.26,z,.51,y+.52,.44);
        b(cream,s*2.15,y+.54,z,.56,.055,.46);
      }
    }
    for(const s of [-1,1]){
      const x=s*2.12;
      b(blue,x,.69,-16.96,.56,1.37,.57);
      for(const y of [.16,.36,1.21,1.42])b(brass,x,y,-16.96,.66,.075,.67);
      b(cream,x,1.63,-16.96,.42,.42,.42,Math.PI/4);
      b(brass,x,.83,-16.66,.28,.28,.07,Math.PI/4);
      b(blue,x,.83,-16.61,.17,.17,.045,Math.PI/4);
    }
  });
  vignette.position.set(1.57,.795,-16.61);vignette.rotation.set(-.23,-.27,.07);
  const shape=new T.Shape();
  shape.moveTo(0,-.55);shape.quadraticCurveTo(.392,-.26,.392,-.052);
  shape.lineTo(.39,.365);shape.quadraticCurveTo(0,.6,-.39,.365);
  shape.lineTo(-.392,-.052);shape.quadraticCurveTo(-.392,-.26,0,-.55);
  const plate=new T.ExtrudeGeometry(shape,{depth:.041,bevelSegments:2,bevelSize:.012,bevelThickness:.008});
  batch(vignette,b=>{
    b(0x51363a,0,0,-.065,1.11,1.11,1,0,0,plate);
    b(brass,0,0,-.022,1.07,1.07,1,0,0,plate);
    b(blue,0,0,.021,.94,.94,.85,0,0,plate);
    for(const s of [-1,1]){
      for(const j of [-1,1])b(brass,s*.105,.015+j*.148,.082,.027,.38,.023,s*j*.61);
      for(let i=0;i<4;i++)b(cream,s*.333,-.094+i*.135,.082,.037,.037,.038,0,0,leaf);
    }
    b(brass,0,.035,.089,.19,.19,.13,0,0,leaf);
    b(0x7efaea,0,.035,.149,.098,.098,.053,0,0,leaf);
    b(0x633b43,-.273,.274,.089,.29,.04,.02,.43);
    b(0xfff9db,-.273,.29,.104,.29,.018,.02,.43);
    // A silk tie passes over the rim. The left-hand notch remains visible.
    b(0xfe4662,.15,.479,.094,.085,.16,.046,-.14);
    for(const s of [-1,1])b(0xed3f59,.14+s*.058,.274,.163,.048,.39,.031,s*.29);
    for(let i=0;i<40;i++){
      const a=i*Math.PI/20,x=.145+.26*Math.cos(a),y=.23+.258*Math.sin(a);
      b(i%2?0x92cf54:0x397c49,x,y,.177,.07,.145,.05,a+.58*(i%2?1:-1),0,leaf);
      if(i%5)continue;
      for(let j=0;j<5;j++){
        const u=j*Math.PI*.4;
        b(i%10?0xff91a5:0xfff3cd,x+.043*Math.cos(u),y+.043*Math.sin(u),.225,.084,.064,.044,u,0,leaf);
      }
      b(brass,x,y,.25,.063,.063,.036,0,0,leaf);
    }
  });
  return {root,block:{x:0,z:-18.38,w:4.93,d:3.6,h:1.8}};
}
