// MIT · AI-assisted floor blockout. Repeated volumes share geometry and draw calls.
import * as T from '../floor-041/three.module.min.js';
import {R,cell,roofY,ground,roads,streams,lakes,hits,wet,block,places} from './map.mjs';
export function build(scene){
 const {sin,cos,PI,abs,hypot}=Math, tau=2*PI;
 let seed=45;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const choose=a=>a[Math.floor(rand()*a.length)];
 const sand=0xe4cca2,iron=0x38505a,blue=0x18aebc,teal=0x177d81,gold=0xebac44;
 const matte=new T.MeshLambertMaterial({flatShading:true,side:T.DoubleSide});
 const boxGeo=new T.BoxGeometry(),cyl=new T.CylinderGeometry(.5,.5,1,10),cone=new T.ConeGeometry(.5,1,7),hedge=new T.IcosahedronGeometry(.5,0);
 const batches=new Map(),stamp=new T.Object3D();
 function add(geo,c,x,y,z,w,h,d,ry=0,rx=0){
  stamp.position.set(x,y,z);stamp.rotation.set(rx,ry,0,'YXZ');stamp.scale.set(w,h,d);stamp.updateMatrix();
  const key=geo.id+':'+sector(x,z,4);
  if(!batches.has(key))batches.set(key,{geo,rows:[]});
  batches.get(key).rows.push([stamp.matrix.clone(),new T.Color(c)]);
 }
 const box=(...a)=>add(boxGeo,...a),post=(...a)=>add(cyl,...a);
 const tiles=new Map(),tint=new T.Color();
 // Retain whole triangles at tile boundaries, including diagonal road seams.
 const sector=(x,z,n)=> Math.min(n-1,Math.floor((R+x)*n/(2*R)))*n+Math.min(n-1,Math.floor((R+z)*n/(2*R)));
 function tri(a,b,c,color){
  const id=sector(a[0],a[2],6);
  if(!tiles.has(id))tiles.set(id,{vertices:[],colors:[]});
  const {vertices,colors}=tiles.get(id);
  vertices.push(...a,...b,...c);tint.set(color);
  for(let i=0;i<3;i++)colors.push(tint.r,tint.g,tint.b);
 }
 function quad(a,b,c,d,color){tri(a,b,c,color);tri(a,c,d,color)}
 function tile(x,z){
  const r=Math.max(1,hypot(x,z)/R);return [x/r,ground(x/r,z/r),z/r];
 }
 // Pull the outermost grid cells onto the exact circular boundary.
 for(let x=-R;x<R;x+=cell)for(let z=-R;z<R;z+=cell){
  if(hypot(x+10,z+10)>R+15)continue;
  const a=tile(x,z),b=tile(x,z+cell),c=tile(x+cell,z+cell),d=tile(x+cell,z);
  const shade=sin(x/280+cos(z/140))+cos(z/200)+rand()*.34;
  const base=a[1]>165?0x9dada0:a[1]>120?0x69917e:
   abs(x-550)<450&&abs(z+1250)<370?0xbfae8e:
   abs(x+900)<530&&abs(z-845)<360?0x78ae8b:
   shade<-.35?0x82a965:shade<1?0x99b969:0xaac479;
  quad(a,b,c,d,base);
 }
 // Cut paved surfaces on the same X, Z and diagonal seams as ground().
 // Each resulting polygon lies on a single terrain plane.
 function pave(poly,color){
  let pieces=[poly];
  for(const axis of [p=>p[0],p=>p[2],p=>p[0]-p[2]]){
   const values=poly.map(axis);
   const upper=Math.max(...values);
   for(let k=(Math.floor(Math.min(...values)/cell)+1)*cell;k<upper;k+=cell){
    const next=[];
    for(const piece of pieces){
     const left=[],right=[];
     let a=piece.at(-1),u=axis(a)-k;
     for(const b of piece){
      const v=axis(b)-k;
      if(u*v<0){
       const t=u/(u-v),x=a[0]+t*(b[0]-a[0]),z=a[2]+t*(b[2]-a[2]);
       const cut=[x,ground(x,z)+.52,z];
       left.push(cut);right.push(cut);
      }
      if(v<=0)left.push(b);
      if(v>=0)right.push(b);
      a=b;u=v;
     }
     if(left.length>=3)next.push(left);
     if(right.length>=3)next.push(right);
    }
    pieces=next;
   }
  }
  for(const face of pieces)for(let j=2;j<face.length;j++)tri(face[0],face[j-1],face[j],color);
 }
 function ribbon([x,z,u,v,w],level,color,paved=false){
  const len=hypot(u-x,v-z),n=Math.ceil(len/(paved?40:6)),nx=(v-z)/len*w/2,nz=(x-u)/len*w/2;
  let l,r;
  for(let i=0;i<=n;i++){
   const a=x+(u-x)*i/n,b=z+(v-z)*i/n;
   const side=s=>[a+s*nx,ground(a+s*nx,b+s*nz)+level,b+s*nz];
   const L=side(1),D=side(-1);
   if(i){if(paved)pave([l,L,D,r],color);else quad(l,L,D,r,color)}
   l=L;r=D;
  }
  for(let [a,b] of [[x,z],[u,v]]){
   if(paved){
    pave(Array.from({length:24},(_,i)=>{
     const X=a+cos(i*tau/24)*w/2,Z=b+sin(i*tau/24)*w/2;
     return [X,ground(X,Z)+level,Z];
    }),color);
    continue;
   }
   const y=ground(a,b)+level;
   post(color,a,y-.12,b,w,.24,w);
  }
 }
 for(const [x,z,w,d] of lakes){
  for(let i=0;i<96;i++){
   const shore=a=>[x+w*cos(a),ground(x+w*cos(a),z+d*sin(a))+.28,z+d*sin(a)];
   tri([x,ground(x,z)+.28,z],shore((i+1)*tau/96),shore(i*tau/96),blue);
  }
 }
 for(const e of streams)ribbon(e,.27,e[4]<20?0x66e4df:blue);
 for(const e of roads)ribbon(e,.52,0xd5bd96,true);
 // Cylinder wall, segmented guard rail, steel trusses and the underside.
 for(let i=0;i<720;i++){
  const edge=(a,h)=>[R*sin(a),h??ground(R*sin(a),R*cos(a)),R*cos(a)];
  const a=i*tau/720,b=(i+1)*tau/720;
  quad(edge(a),edge(b),edge(b,-88),edge(a,-88),i%12===0?0xbe985c:iron);
  const x=(R-1)*sin(a),z=(R-1)*cos(a);
  post(iron,x,ground(x,z)+.8,z,1,1.6,1);
  for(const h of [.6,1.44])quad(edge(a,edge(a)[1]+h),edge(b,edge(b)[1]+h),edge(b,edge(b)[1]+h+.13),edge(a,edge(a)[1]+h+.13),iron);
  if(i%30===15){
   const X=x*.98,Z=z*.98;
   post(iron,X,105,Z,38,385,38);block(X,Z,38,38);
   for(const y of [5,120,270])post(gold,X,y,Z,47,6,47);
  }
 }
 const ceiling=new T.Mesh(new T.CircleGeometry(R,192),new T.MeshBasicMaterial({color:0xc5e3df,side:T.DoubleSide}));
 ceiling.rotation.x=PI/2;ceiling.position.y=roofY;scene.add(ceiling);
 // Central shaft and ribbed silhouette.
 for(const [w,y,h,c] of [[300,46,23,iron],[262,170,244,0xc4b28d],[298,287,26,iron],[286,80,9,teal],[286,183,10,teal],[294,272,5,gold]])
  add(new T.CylinderGeometry(.5,.5,1,72),c,0,y,0,w,h,w);
 for(let i=0;i<24;i++){
  const a=i*tau/24;
  box(iron,133*sin(a),170,133*cos(a),8,232,12,a);
 }
 box(0x163643,0,47,150,25,24,3);
 for(let i=-1;i<=1;i++)box(gold,i*12,47,152,2,24,1);
 // Buildings are dimensioned individually, never stretched from the original street.
 const canBuild=(x,z,r)=>!wet(x,z,r)&&!hits(x,z,roads,r)&&!places.some(([,a,b])=>hypot(x-a,z-b)<r+10);
 function house(x,z,w,d,f){
  const y=ground(x,z),h=f*3.25;
  box(choose([0xebe7c6,0xebc596,0xe3d7c1]),x,y+h/2-1,z,w,h+2,d);
  box(choose([teal,0xa95537,0x4c6d76]),x,y+h+.56,z,w+.7,1.12,d+.7);
  box(iron,x,y+1.15,z+d/2+.03,1.3,2.3,.1);
  for(let i=1;i<f;i++)box(0x597779,x,y+i*3.25+1.4,z+d/2+.03,w*.67,1.25,.08);
  block(x,z,w,d);
 }
 for(let x=125;x<=975;x+=25)for(let z=-1575;z<=-925;z+=25){
  if(abs(x-550)<59&&abs(z+1310)<100||abs(x-550)<90&&abs(z+1400)<72)continue;
  if(!canBuild(x,z,11)||rand()<.22)continue;
  house(x,z,9+rand()*7,10+rand()*7,2+Math.floor(rand()*3));
 }
 for(let x=-1240;x<=-960;x+=28)for(let z=-1030;z<=-770;z+=30)
  if(canBuild(x,z,10)&&rand()>.22)house(x,z,8,11,1+Math.floor(rand()*2));
 for(let x=-620;x<0;x+=50)for(let z=-714;z< -555;z+=14){
  if(canBuild(x,z,10)){box(choose([0xe59b85,0xe5ba53,0xb889ac]),x,ground(x,z)+.42,z,18,.9,6)}
 }
 for(const [x,z,n] of [[850,-1175,2],[-1110,1534,2],[1490,620,5]]){
  const y=ground(x,z);
  for(let j=-n;j<=n;j++){
   const a=x+j*8;
   if(!hits(a,z,roads,1.3)){post(iron,a,y+4,z,2,11,2);block(a,z,2,2)}
  }
  box(gold,x,y+9,z,n*16+5,2,4);
 }
 // Tree clusters are soft boundaries; keep roads and the city core clear.
 for(let i=0;i<10500;i++){
  const x=rand()*5400-2700,z=rand()*5400-2700;
  if(hypot(x,z)>2720||hypot(x,z)<220||abs(x-550)<486&&abs(z+1250)<408||
    abs(x+1100)<207&&abs(z+895)<174||abs(x+350)<420&&abs(z+650)<170)continue;
  const forest=hypot(x+1650,z+1100)<510;
  if(!forest&&sin(x/149)*cos(z/161)+rand()*.8<.53||!canBuild(x,z,5))continue;
  const h=forest?10+rand()*9:5+rand()*8,y=ground(x,z);
  box(0x765437,x,y+h*.24,z,.48,h*.58,.48);
  add(forest?cone:hedge,choose([0x236856,0x5a8846,0x387b54,0x47744b]),x,y+h*.66,z,h*.54,h*.88,h*.54);
 }
 const terrainMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true});
 for(const {vertices,colors} of tiles.values()){
 const shape=new T.BufferGeometry();
 shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 shape.computeVertexNormals();
 shape.computeBoundingSphere();
 scene.add(new T.Mesh(shape,terrainMat));
 }
 for(const {geo,rows} of batches.values()){
  const m=new T.InstancedMesh(geo,matte,rows.length);
  rows.forEach(([matrix,color],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,color)});
  m.computeBoundingSphere();m.matrixAutoUpdate=false;scene.add(m);
 }
 return ceiling;
}
