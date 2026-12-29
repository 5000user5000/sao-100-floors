// MIT · ai_assisted: true · human_reviewed: false
import * as T from 'three';

// Cluster in actors.js bind space, with separate cells for each dominant
// joint. Keep an actual vertex nearest the cell centre so its position,
// garment colour and both skin weights still describe the same point.
function simplify(geometry, step, base) {
  const {position:p,skinIndex:j,skinWeight:w}=geometry.attributes;
  const cells=new Map(), source=[], distance=[], remap=new Uint32Array(p.count);
  for(let i=0;i<p.count;i++){
    const joint=w.getY(i)>w.getX(i)?j.getY(i):j.getX(i);
    const x=p.getX(i)/step,y=p.getY(i)/step,z=p.getZ(i)/step;
    const u=Math.floor(x),v=Math.floor(y),t=Math.floor(z);
    // A F054 body spans fewer than 64 cells on every axis.
    const key=((joint*64+u)*64+v)*64+t;
    const d=(x-u-.5)**2+(y-v-.5)**2+(z-t-.5)**2;
    let id=cells.get(key);
    if(id===undefined){
      id=cells.size;
      cells.set(key,id);
    }
    if(distance[id]===undefined||d<distance[id]){
      source[id]=i;distance[id]=d;
    }
    remap[i]=id;
  }

  const faces=[],seen=new Set(),n=source.length,indices=geometry.index.array;
  const origin=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3();
  for(let i=0;i<indices.length;i+=3){
    const a=remap[indices[i]],b=remap[indices[i+1]],c=remap[indices[i+2]];
    if(a===b||b===c||c===a)continue;
    // Double-sided, so opposite windings also collapse to a single face.
    const lo=Math.min(a,b,c),hi=Math.max(a,b,c);
    const key=(lo*n+hi)*n+(a+b+c-lo-hi);
    if(seen.has(key))continue;
    seen.add(key);
    origin.fromBufferAttribute(p,source[a]);
    ab.fromBufferAttribute(p,source[b]).sub(origin);
    ac.fromBufferAttribute(p,source[c]).sub(origin);
    if(ab.cross(ac).lengthSq()<1e-16)continue;
    faces.push(base+a,base+b,base+c);
  }
  return {source,faces};
}

// Build after the street cast has spawned. The main scene updates matrixWorld
// before the mirror pass. Only the packed GPU palette belongs to this mesh.
export function reflectedCast(scene,group){
  const actors=[],bones=[],inverses=[],positions=[],colors=[],joints=[],weights=[];
  let count=0;
  const roots=scene.children.filter(o=>o.name==='f054-hero')
    .concat(group.children.filter(o=>o.name.startsWith('f054-')));
  for(const root of roots){
    const body=root.children.find(o=>o.isSkinnedMesh);
    if(!body)continue;
    const {position,color,skinIndex,skinWeight}=body.geometry.attributes;
    const base=positions.length/3;
    const {source,faces}=simplify(body.geometry,root.name==='f054-hero'?.056:.105,base);
    for(const i of source){
      positions.push(position.getX(i),position.getY(i),position.getZ(i));
      colors.push(color.getX(i),color.getY(i),color.getZ(i));
      joints.push(bones.length+skinIndex.getX(i),bones.length+skinIndex.getY(i),0,0);
      weights.push(skinWeight.getX(i),skinWeight.getY(i),0,0);
    }
    bones.push(...body.skeleton.bones);
    inverses.push(...body.skeleton.boneInverses);
    actors.push({root,body,faces,source,base,color,version:color.version});
    count+=faces.length;
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4));
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  geometry.setIndex(new T.Uint16BufferAttribute(count,1));
  const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const mesh=new T.SkinnedMesh(geometry,material);
  mesh.name='f054-reflected-cast';
  mesh.frustumCulled=false;
  mesh.bind(new T.Skeleton(bones,inverses),new T.Matrix4());

  function update(night=0){
    material.color.setRGB(1-.56*night,.94-.46*night,.91-.29*night);
    let dirty=false;
    for(const actor of actors){
      const {root,body,color,source,base}=actor;
      const visible=root.visible&&body.visible&&root.parent?.visible;
      if(actor.visible!==visible){actor.visible=visible;dirty=true}
      // Recolour the wreath only on an equipment change.
      if(color.version!==actor.version){
        const dest=geometry.attributes.color;
        for(let i=0;i<source.length;i++)dest.copyAt(base+i,color,source[i]);
        dest.needsUpdate=true;
        actor.version=color.version;
      }
    }
    if(!dirty)return;
    let end=0;
    for(const {visible,faces} of actors)if(visible){
      geometry.index.array.set(faces,end);
      end+=faces.length;
    }
    geometry.index.needsUpdate=true;
    geometry.setDrawRange(0,end);
    mesh.visible=end>0;
  }
  update();
  function dispose(){
    mesh.removeFromParent();
    mesh.skeleton.dispose();
    geometry.dispose();
    material.dispose();
  }
  return {mesh,update,dispose};
}
