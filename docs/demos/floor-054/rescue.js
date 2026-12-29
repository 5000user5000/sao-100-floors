// ai_assisted: true · human_reviewed: true
// One rule for both the practice arch and the duel. The lane is in world space.
// Saving only a start point prevents a step taken before the call from counting.
import * as T from 'three';
export function yielded(start,p){
  return Math.abs(p.x)>=1.55 && Math.abs(p.x-start.x)>=1.15 && p.z-start.z>=.95;
}
export const laneBlocked=p=>Math.abs(p.x)<1.15;
// The dashed edge marks the blocked lane. One geometry for both rails.
export function crossing(group,start=-47.7,name=''){
  const a=[];
  for(const side of [-1,1])for(let i=0;i<8;i++){
    const x=side*1.15,z=i*.54;
    for(const [u,v] of [[-.045,0],[.045,0],[.045,.36],[-.045,0],[.045,.36],[-.045,.36]])
      a.push(x+u,.11,z+v);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(a,3));
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false});
  const rail=new T.Mesh(geo,mat);rail.name=name;rail.visible=false;rail.position.z=start;group.add(rail);
  return {show(clear,end){
      rail.visible=true;mat.color.set(clear?0x72ffdf:0xffbd5e);
      if(end!=null)rail.scale.z=(end-start)/4.14;
    },
    brake(){mat.color.set(0xff9154)},
    hide(){rail.visible=false},dispose(){geo.dispose();mat.dispose();rail.removeFromParent()}};
}
export function stepLength(x,side){
  // Even from the far edge of the ring the last arrow must clear the lane.
  return Math.max(2.27,1.8-x*side);
}
export function createFootwork(group){
  const root=new T.Group();
  group.add(root);
  const material=new T.MeshBasicMaterial({color:0xffdf82,transparent:true,opacity:.85,
    depthWrite:false,side:T.DoubleSide,toneMapped:false});
  const ring=new T.Mesh(new T.RingGeometry(1.26,1.43,48),material);
  ring.rotation.x=-Math.PI/2;
  root.add(ring);
  // Paired chevrons trace the two diagonals. They appear only after the reply.
  const marks=new T.BufferGeometry();
  const points=new T.BufferAttribute(new Float32Array(36*3),3);
  marks.setAttribute('position',points);
  function trace(origin){
    let i=0;
    for(const side of [-1,1])for(const fraction of [.5,.75,1]){
      const d=stepLength(origin,side)*fraction;
      for(const [u,v] of [[0,0],[-.73,0],[-.22,-.22],[0,0],[-.22,-.22],[0,-.7]]){
        points.setXYZ(i++,side*(d+u),0,d*.84+v);
      }
    }
    points.needsUpdate=true;
    marks.computeBoundingSphere();
  }
  const arrows=new T.Mesh(marks,material);
  root.add(arrows);
  root.visible=false;
  return {
    show(x,z,active){
      root.position.set(x,.119,z);root.visible=true;ring.visible=!active;arrows.visible=active;
      if(active)trace(x);
      material.color.set(active?0x78ffed:0xffdc76);
    },
    hide(){root.visible=false},
    dispose(){ring.geometry.dispose();marks.dispose();material.dispose();root.removeFromParent()}
  };
}
