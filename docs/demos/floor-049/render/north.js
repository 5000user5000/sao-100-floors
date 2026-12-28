// Floor 049 · North Ridge routes. ai_assisted: true · human_reviewed: false
import {landing} from './lowlands.js';
import {lake,cave,shore} from './basin.js';
import {crossing} from '../scenes/hollow-layout.js';
const {west:x,z}=crossing;
export const court={x:8,z:-588,y:497};
export const ropeway={x:-292,z:-295,endX:landing.x,endZ:landing.z};
const fork=[x,z-64], bank=shore(0,1.18);
export const northTrails=[
  [[x,z-45],fork,[-291,-407],[-335,-431],[-396,-438],[-429,-476],bank],
  [fork,[-189,-395],[-130,-417],[-95,-463],[-31,-485],[44,-481],[87,-510],[71,-534],[28,-538],[court.x,-546],[court.x,court.z+30]],
  [[court.x+32,court.z],[71,-596],[102,-615],[172,-622]],
  [[-130,-417],[-54,-412],[13,-430],[86,-410],[151,-446],[166,-505],[128,-533],[87,-510]],
  [[-291,-407],[-326,-492],[-312,-547],[-352,-598],[-425,-614],shore(-.88,1.18)],
  Array.from({length:49},(_,i)=>shore(i*Math.PI/24,1.18)),
  [shore(-Math.PI*.55,1.18),[lake.x-20,lake.z-87],[lake.x-20,lake.z-82]],
  [shore(Math.PI*.61,1.18),[cave.x-2,cave.z-18],[cave.x,cave.z-1]]
];
const segments=northTrails.flatMap(path=>path.slice(1).map(([u,v],i)=>{
  const [a,b]=path[i],dx=u-a,dz=v-b;
  return {a,b,dx,dz,len:Math.hypot(dx,dz)};
}));
export function nearTrail(x,z,r){
  if(z> -340 || z< -655 || x< -760 || x>260)return false;
  for(const {a,b,dx,dz,len} of segments){
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(len*len)));
    if((x-a-dx*t)**2+(z-b-dz*t)**2<r*r)return true;
  }
  return false;
}
export function northRoads(T,terrain,fogMats){
  const p=[],c=[],height=terrain.userData.apronY;
  for(const {a,b,dx,dz,len} of segments){
    const n=Math.ceil(len/1.3);
    let prev;
    for(let i=0;i<=n;i++){
      const x=a+dx*i/n,z=b+dz*i/n,w=2.5+.36*Math.sin(x/9+z/13);
      const row=[-1,-.8,0,.8,1].map(f=>{
        const u=x+f*w*dz/len,v=z-f*w*dx/len;
        return [u,height(u,v)+.108,v];
      });
      if(prev)for(let k=0;k<4;k++){
        const shade=.94+.055*Math.sin(x*2);
        for(const j of [prev[k],row[k],prev[k+1],prev[k+1],row[k],row[k+1]]){
          p.push(...j);
          c.push(...(k===0||k===3?[.29,.235,.095]:[.6*shade,.425*shade,.217*shade]));
        }
      }
      prev=row;
    }
  }
  // Blend the corners of adjacent ribbons, even at a three-way fork.
  for(const path of northTrails)for(const [x,z] of path){
    const w=2.5+.36*Math.sin(x/9+z/13);
    const edge=(i,r)=>[x+Math.cos(i*Math.PI/8)*r,z+Math.sin(i*Math.PI/8)*r];
    for(let i=0;i<16;i++){
      for(const [u,v] of [[x,z],edge(i,w),edge(i+1,w)]){
        p.push(u,height(u,v)+.116,v); c.push(.565,.401,.204);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
  geo.computeVertexNormals();
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  fogMats.push(mat);
  const mesh=new T.Mesh(geo,mat);
  mesh.name='North Ridge bridleways'; mesh.receiveShadow=true; terrain.add(mesh);
}
