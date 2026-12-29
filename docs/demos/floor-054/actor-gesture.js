// MIT · ai_assisted: true · human_reviewed: false
// Clip curves from S03 and expression timing from S30, retargeted to the
// original floor rig. Faces use brow, lip and lash bones in a single draw.
import * as T from 'three';
import {createExpression} from '../../shared/avatar/expression.js';
import {applyFallbackPose,FALLBACK_DURATIONS} from '../../shared/avatar/pose-fallback.js';

const {sin}=Math, {lerp, smoothstep}=T.MathUtils;
export function features({eyes,wink,mouth,brows,corners,kind}) {
  const clock=createExpression();
  let talking=false, lastHit=0, speech=0;
  function face({smile=0,hurt=0,blink=0}={},portrait=true) {
    const close=blink*(1-Math.max(hurt,smile));
    eyes.scale.y=(1-.92*close)*(1-.72*hurt-.16*smile);
    wink.scale.y=portrait?1-.93*blink*smile:1;
    eyes.position.y=.055+.002*smile;
    mouth.scale.y=1+speech*2.1+hurt*.71+smile*.31;
    mouth.scale.x=1+.35*smile-.15*hurt;
    for(let i=0;i<2;i++) {
      const s=i*2-1;
      brows[i].position.y=.091+smile*(i?.007:.004)-hurt*.008;
      brows[i].rotation.z=s*(.30*hurt-.105*smile);
      corners[i].position.y=.003+.0031*smile-.007*hurt-.002*speech;
    }
  }
  return {
    face,
    update(t,{talk,hit,wave}) {
      if(hit>lastHit) clock.hurt();
      if(!talking&&talk) clock.smile(kind==='partner'?2.7:1.75);
      talking=talk; lastHit=hit;
      speech=wave*(.42+.34*sin(t*18)+.2*sin(t*29));
      face(clock.weights(t),false);
    }
  };
}

// Capture only the arm chain. F054 keeps both planted feet and the original
// scarf simulation while the 11-bone shared pose supplies arm motion.
export function gestures({limbs,chest,head}) {
  const [right,left]=limbs;
  const bones={hips:new T.Object3D(),leftArm:new T.Object3D(),leftForeArm:new T.Object3D(),
    rightArm:new T.Object3D(),rightForeArm:new T.Object3D()};
  function clip(name,time) {
    applyFallbackPose(bones,{clipName:name,time,clipProg:(time/FALLBACK_DURATIONS[name])%1});
  }
  function lift({s,arm,elbow,hand},weight,pitch,spread,curl,cross=0,wrist=0) {
    arm.rotation.x=lerp(arm.rotation.x,pitch,weight);
    arm.rotation.y=lerp(arm.rotation.y,0,weight);
    arm.rotation.z=lerp(arm.rotation.z,s*spread,weight);
    elbow.rotation.x=lerp(elbow.rotation.x,curl,weight);
    elbow.rotation.y=lerp(elbow.rotation.y,-s*cross,weight);
    hand.rotation.z=s*weight*wrist;
  }
  function greet(side,time,amount){
    clip('Wave',time);
    lift(side,amount,bones.leftArm.rotation.x-.22,bones.leftArm.rotation.z-.34,
      bones.leftForeArm.rotation.x-1.14,.32,.23*sin(time*10));
  }
  function pose({id}, {since,time,slot}) {
    const w=smoothstep(since,0,.36);
    const side=slot==='left'?-1:slot==='right'?1:0;
    const main=side>0?left:right,other=main===left?right:left;
    chest.rotation.y=lerp(chest.rotation.y,-side*.16,w);
    head.rotation.y=lerp(head.rotation.y,side*.13,w);
    head.rotation.z=lerp(head.rotation.z,side*.11+.055,w);
    head.rotation.x=lerp(head.rotation.x,-.05,w);
    if(id==='wave'){
      greet(main,time,w);
      lift(other,w,.09,.15,-1.2,.78);
    }else if(id==='cheer'){
      clip('Victory',Math.min(.8,since));
      lift(main,w,bones.rightArm.rotation.x,.36,bones.rightForeArm.rotation.x);
      if(!side)lift(other,w,-2.63,.36,-.21);
      else lift(other,w,-.32,.21,-1.49,.57);
    }else if(id==='heart'){
      for(const part of limbs)lift(part,w,-.72,.11,-1.54,1.12,.75);
      head.rotation.z+=w*(side?.06:-.19);
    }else if(id==='salute'){
      lift(main,w,-1.075,.51,-1.8,1.16,-.41);
      lift(other,w,.17,.22,-.44);
      head.rotation.z*=1-w;
    }
  }
  return {pose,greet};
}
