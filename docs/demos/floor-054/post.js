// ai_assisted: true · human_reviewed: true · MIT
import * as T from 'three';
import {hookArc} from './lancer.js';

// Sandstone splinters leave the catching lip along the tangent of the swing.
export function postStrike(parent){
  const flakes=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),26);
  const o=new T.Object3D();
  for(let i=0;i<flakes.count;i++)flakes.setColorAt(i,new T.Color([0xf2d697,0xf7924e,0xffedac,0x89716d][i%4]));
  flakes.frustumCulled=false;flakes.visible=false;parent.add(flakes);
  // The chain unspools with the hook. At the catch its last ring stays
  // pinned to the post. Alternating planes keep the silhouette readable.
  const links=new T.InstancedMesh(new T.TorusGeometry(.078,.029,5,8),
    new T.MeshStandardMaterial({color:0xffdf83,emissive:0xaf420a,metalness:.37,roughness:.41}),26);
  links.visible=false;links.frustumCulled=false;parent.add(links);
  const start=new T.Vector3(),end=new T.Vector3(),axis=new T.Vector3(),along=new T.Vector3(1,0,0);
  const tip=new T.Vector3(-.37,1.72,0);
  const lip=new T.Vector3();
  function chain(post,move,time,{hook,blade,root},skill){
    blade.position.set(0,0,0);
    const p=move==='hook'&&skill?time/skill.duration:0;
    const caught=move==='caught';
    links.visible=caught||p>.51&&p<.91;
    if(!links.visible)return;
    const left=post.x<0,release=left?1.65:1.12;
    let stretch;
    // The hand turns the handle. The chain puts the point on the exact
    // warning radius without scaling the arm or the weapon.
    if(caught){
      stretch=Math.min(1,Math.max(0,(release-time)/.32));
      lip.set(post.x+(left?.41:-.41),1.422,post.z+.392);
      parent.localToWorld(lip);
      if(skill&&time<.09){
        root.localToWorld(end.set(0,1.42,skill.area.radius));
        end.lerp(lip,time/.09);
      }else end.copy(lip);
    }else{
      const {radius,halfAngle}=skill.area;
      const angle=(1-2*hookArc(p))*halfAngle;
      stretch=Math.min(1,(p-.51)/.08,(.91-p)/.10);
      root.localToWorld(end.set(radius*Math.sin(angle),1.42,radius*Math.cos(angle)));
    }
    blade.position.copy(hook.worldToLocal(end)).sub(tip).multiplyScalar(stretch);
    hook.localToWorld(start.set(0,.48,0));parent.worldToLocal(start);
    blade.localToWorld(end.set(.027,.458,0));parent.worldToLocal(end);
    const length=start.distanceTo(end);
    links.count=Math.min(26,Math.ceil(length/.168));
    const sag=(.24-.194*stretch)*length;
    for(let i=0;i<links.count;i++){
      const k=(i+.5)/links.count;
      o.position.lerpVectors(start,end,k);
      o.position.y-=sag*k*(1-k)*4;
      axis.subVectors(end,start);axis.y+=sag*4*(2*k-1);
      o.quaternion.setFromUnitVectors(along,axis.normalize());
      o.rotateX(i%2?.092:1.57);
      o.scale.set(Math.max(.57,length/links.count/.112),.88,.88);
      o.updateMatrix();links.setMatrixAt(i,o.matrix);
    }
    links.instanceMatrix.needsUpdate=true;
  }
  function update(post,move,time,king,skill){
    chain(post,move,time,king,skill);
    const snag=move==='caught';
    flakes.visible=snag&&time<.9||move==='hook'&&time>.34&&time<1.96;
    if(!flakes.visible)return;
    const side=Math.sign(post.x),x=post.x-side*.41;
    for(let i=0;i<flakes.count;i++){
      const a=i*2.39996,velocity=1.2+i%6*.49;
      if(snag){
        const d=time*(2+i%4*.66);
        o.position.set(x+d*Math.cos(a),1.42+velocity*time-7*time*time,post.z+d*Math.sin(a));
        o.rotation.set(time*7,a+time*3,time*8);
        const k=o.position.y>.05?.069*(1-time):0;
        o.scale.set(k,k*2.3,k*.71);
      }else{
        const k=i/25;
        o.position.set(x+Math.cos(a)*.14,1.48+k*.67,post.z+.19*Math.sin(a));
        o.rotation.set(0,a,.1);
        const r=.032*Math.max(0,Math.sin(8*time-3*k))*(1-k);
        o.scale.set(r,2*r,r);
      }
      o.updateMatrix();flakes.setMatrixAt(i,o.matrix);
    }
    flakes.instanceMatrix.needsUpdate=true;
  }
  update.dispose=()=>{
    for(const item of [links,flakes]){
      item.removeFromParent();item.geometry.dispose();item.material.dispose();item.dispose();
    }
  };
  return update;
}
