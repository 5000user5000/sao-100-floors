// MIT · AI-assisted floor blockout. Repeated volumes share geometry and draw calls.
import * as T from '../floor-041/three.module.min.js';
import {R,cell,roofY,ground,roads,streams,lakes,hits,wet,block,places,lots} from './map.mjs';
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
   x>=-680&&x<=-240&&z>=-820&&z< -600?(z< -760?0x879e65:z< -700?0x78a775:0xa4bb74):
   x>=-800&&x<=100&&z>=-1360&&z<=-960?(x< -380?0xb5b079:0xd4be97):
   x>=100&&x<930&&z>=-880&&z<=-560?(z< -760?0xc3ac85:0xdbbf91):
   abs(x+1000)<160&&z> -1300&&z< -920?0x968b72:
   abs(x+900)<530&&abs(z-845)<360?0x78ae8b:
   shade<-.35?0x82a965:shade<1?0x99b969:0xaac479;
  quad(a,b,c,d,base);
 }
 // Cut paved surfaces on the same X, Z and diagonal seams as ground().
 // Each resulting polygon lies on a single terrain plane.
 function pave(poly,color,level=.52){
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
       const cut=[x,ground(x,z)+level,z];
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
   if(i){if(paved)pave([l,L,D,r],color,level);else quad(l,L,D,r,color)}
   l=L;r=D;
  }
  for(let [a,b] of [[x,z],[u,v]]){
   if(paved){
    pave(Array.from({length:24},(_,i)=>{
     const X=a+cos(i*tau/24)*w/2,Z=b+sin(i*tau/24)*w/2;
     return [X,ground(X,Z)+level,Z];
    }),color,level);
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
 // Contrast curb paving with the cartway. Reuse terrain triangles to avoid floating tiles.
 for(const [x,z,u,v,w] of roads){
  if(z< -1600||z> -550||x< -1240||x>1050||x===550||z===-1250&&x>450)continue;
  const len=hypot(u-x,v-z),dx=(u-x)/len,dz=(v-z)/len;
  for(const s of [-1,1]){
   const a=x+s*dz*(w/2-.8),b=z-s*dx*(w/2-.8);
   ribbon([a,b,a+dx*len,b+dz*len,1.5],.554,0xb39771,true);
  }
 }
 const underside=-88;
 // Cylinder wall, segmented guard rail, steel trusses and the underside.
 for(let i=0;i<720;i++){
  const edge=(a,h)=>[R*sin(a),h??ground(R*sin(a),R*cos(a)),R*cos(a)];
  const a=i*tau/720,b=(i+1)*tau/720;
  quad(edge(a),edge(b),edge(b,underside),edge(a,underside),i%12===0?0xbe985c:iron);
  const x=(R-1)*sin(a),z=(R-1)*cos(a);
  post(iron,x,ground(x,z)+.8,z,1,1.6,1);
  for(const h of [.6,1.44])quad(edge(a,edge(a)[1]+h),edge(b,edge(b)[1]+h),edge(b,edge(b)[1]+h+.13),edge(a,edge(a)[1]+h+.13),iron);
  if(i%30===15){
   const X=x*.98,Z=z*.98;
   const span=roofY-underside,mid=(roofY+underside)/2;
   post(iron,X,mid,Z,38,span,38);block(X,Z,38,38);
   for(let j=0;j<6;j++){
    const angle=a+j*PI/3;
    box(teal,X+18*sin(angle),mid,Z+18*cos(angle),3.8,span,3,angle);
   }
   for(let j=1;j<8;j++)post(gold,X,roofY*j/8,Z,44,5,44);
   post(iron,X,roofY-13,Z,50,26,50);
   post(gold,X,roofY-4,Z,58,8,58);
  }
 }
 const ceiling=new T.Mesh(new T.CircleGeometry(R,192),new T.MeshBasicMaterial({color:0xc5e3df,side:T.DoubleSide}));
 ceiling.rotation.x=PI/2;ceiling.position.y=roofY;scene.add(ceiling);
 // Ceiling ribs meet the centre collar and each of the 24 column capitals.
 // Keep them under the same parent so the top-down map remains unobstructed.
 const rim=(inner,outer,offset,color)=>{
  const m=new T.Mesh(new T.RingGeometry(inner,outer,192),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
  m.position.z=offset;ceiling.add(m);
 };
 const rimR=(R-1)*.98;
 rim(148,206,2,0x436770);
 rim(202,207,2.2,0xc29a56);
 rim(158,163,2.2,0xd8af65);
 rim(rimR-22,rimR+22,2,0x638689);
 rim(rimR-25,rimR-21,2.2,0xd8af65);
 const ribs=new T.InstancedMesh(boxGeo,new T.MeshBasicMaterial({color:0x81a7a6}),24);
 for(let j=0;j<24;j++){
  const a=(j+.5)*tau/24,r=(rimR+150)/2;
  stamp.position.set(r*sin(a),r*cos(a),.85);
  stamp.rotation.set(0,0,-a);
  stamp.scale.set(9,rimR-150,1.5);
  stamp.updateMatrix();ribs.setMatrixAt(j,stamp.matrix);
 }
 ribs.computeBoundingSphere();ceiling.add(ribs);
 // Continuous central core, socketed into the floor and the ceiling.
 const shaft=new T.CylinderGeometry(.5,.5,1,72);
 function drum(d,bottom,top,color){
  add(shaft,color,0,(bottom+top)/2,0,d,top-bottom,d);
 }
 const base=ground(0,0),sill=base+22,crown=roofY-30;
 drum(300,underside,sill,iron);
 drum(262,sill-2,crown+2,0xc4b28d);
 drum(298,crown,roofY,iron);
 drum(300,roofY-8,roofY,gold);
 drum(290,crown-6,crown+3,teal);
 const bays=8,pitch=(crown-sill)/bays;
 for(let k=0;k<=bays;k++){
  const y=sill+k*pitch;
  drum(284,y-5,y+5,teal);
  drum(290,y-4,y-2,gold);
  drum(292,y+3,y+5,iron);
  if(k===bays)break;
  for(let i=0;i<24;i++){
   const a=i*tau/24,b=a+PI/24;
   box(iron,133*sin(a),y+pitch/2,133*cos(a),8,pitch,12,a);
   box(0x836f55,139*sin(a),y+pitch/2,139*cos(a),3.2,pitch-8,1.5,a);
   box(iron,131*sin(b),y+pitch*.54,131*cos(b),13,pitch*.64,2,b);
   box(0x32888d,132*sin(b),y+pitch*.54,132*cos(b),9,pitch*.60,1.5,b);
   box(gold,133*sin(b),y+pitch*.54,133*cos(b),1,pitch*.61,1,b);
   if(k===bays-1||k===0){
    const top=k===bays-1;
    box(iron,139*sin(a),top?crown-13:sill+13,139*cos(a),13,32,11,a);
   }
  }
 }
 box(0x163643,0,47,150,25,24,3);
 for(let i=-1;i<=1;i++)box(gold,i*12,47,152,2,24,1);
 // Buildings are dimensioned individually, never stretched from the original street.
 const canBuild=(x,z,r)=>!(x>-1085&&x< -799&&z> -1000&&z< -842)&&!wet(x,z,r)&&!hits(x,z,roads,r)&&!places.some(([,a,b])=>hypot(x-a,z-b)<r+10);
 function house(x,z,w,d,f){
  const y=ground(x,z),h=f*3.25;
  box(choose([0xebe7c6,0xebc596,0xe3d7c1]),x,y+h/2-1,z,w,h+2,d);
  box(choose([teal,0xa95537,0x4c6d76]),x,y+h+.56,z,w+.7,1.12,d+.7);
  box(iron,x,y+1.15,z+d/2+.03,1.3,2.3,.1);
  for(let i=1;i<f;i++)box(0x597779,x,y+i*3.25+1.4,z+d/2+.03,w*.67,1.25,.08);
  block(x,z,w,d);
 }
 for(let x=125;x<=975;x+=25)for(let z=-1575;z<=-925;z+=25){
  if(x>700&&z> -1335||abs(x-550)<59&&abs(z+1310)<100||abs(x-550)<90&&abs(z+1400)<72)continue;
  if(!canBuild(x,z,11)||rand()<.22)continue;
  house(x,z,9+rand()*7,10+rand()*7,2+Math.floor(rand()*3));
 }
  // Stone plinths meet the actual slope; each facade faces the nearest street.
 for(const {id,x,z,y,base,w,d,wall,roof,side,floors,key} of lots){
  const h=floors*3.6,angle=side*PI/2,u=side%2?d:w,v=side%2?w:d;
  const front=(c,a,b,t,width,height,depth)=>box(c,x+a*cos(angle)+t*sin(angle),y+b,z-a*sin(angle)+t*cos(angle),width,height,depth,angle);
  box(0x978476,x,(base+y)/2,z,w,y-base+1.1,d);
  box(wall,x,y+h/2+.4,z,w,h,d);
  block(x,z,w,d);
  for(const s of [-1,1]){
   const pitch=.39;
   box(roof,x+s*(w/4+.15),y+h+w*.1+.83,z,d+1.1,.46,(w/2+.85)/cos(pitch),PI/2,s*pitch);
   tri([x-w/2,y+h+.65,z+s*d/2],[x+w/2,y+h+.65,z+s*d/2],[x,y+h+w*.205+.88,z+s*d/2],wall);
   for(let j=0;j<floors;j++){
    front(iron,s*(u/2+.02),j*3.6+2,0,.18,1.62,v*.62);
    for(let t=-1;t<=1;t++)front(0x6d9d9b,s*(u/2+.13),j*3.6+2,t*v*.19,.12,1.39,v*.145);
   }
   front(iron,s*(u/2-.33),h/2,v/2,.46,h,.4);
  }
  box(roof,x,y+h+.57,z,w,.37,d);
  box(iron,x,y+h+.77,z,w+.35,.23,d+.35);
  front(0x5a4435,0,1.67,v/2,id===1?2.2:1.42,2.28,.23);
  for(const s of [-1,1])front(0x41737c,s*u*.28,1.95,v/2,u*.29,1.75,.24);
  for(let j=1;j<floors;j++){
   front(iron,0,2+j*3.6,v/2,u*.81,1.74,.2);
   for(let k=-2;k<=2;k++)front(0x8fbfba,k*u*.157,2+j*3.6,v/2+.13,u*.126,1.4,.11);
  }
  front([0xe5ac45,iron,0xae5367,0x6da453,teal,0xcb6942,0x447b87][id],0,3.5,v/2+1,u-.9,.25,2.5);
  // Stairs span the plinth on sloping lots, and a stoop separates shop and cart traffic.
  const drop=y-ground(x+sin(angle)*v/2,z+cos(angle)*v/2)+.55;
  for(let k=0;k<4;k++)front(0xbd9874,0,.54-drop*(k+1)/4-.45,v/2+.28+k*.52,3.1,1.15,.55);
  if(id===2){
   for(let i=-2;i<=2;i++)front([0xe7b476,0x925677,0x297789][(i+2+key)%3],i*2,5.32,v/2+.55,1.66,2.7,.11);
  }else if(id===4||id===1){
   box(0x885548,x+w*.29,y+h+1.5,z-d*.33,2,6,2);
   box(iron,x+w*.29,y+h+4.5,z-d*.33,2.5,.6,2.5);
  }else if(id===3||id===5){
   for(let k=0;k<3;k++)front([0xde906c,0xe0b74a,0xbc7097][k],(k-1)*3,1,v/2+.43,2.75,.54,.76);
  }
 }
 // Quay copings break at crossings. The path surface remains continuous across water.
 for(const [x,z,u,v,w] of streams){
  if(x>=-605&&x<=-255&&z>=-820&&z< -600)continue;
  if(z< -1420||z> -550||x< -1220||x>1040)continue;
  const len=hypot(u-x,v-z),n=Math.ceil(len/9),dx=(u-x)/len,dz=(v-z)/len;
  for(let i=0;i<n;i++)for(const sign of [-1,1]){
   const a=x+dx*len*(i+.5)/n+sign*dz*(w/2+.64),b=z+dz*len*(i+.5)/n-sign*dx*(w/2+.64);
   if(hits(a,b,roads,5)||wet(a,b,.2)||b> -920&&b< -856&&abs(a+1000)<88)continue;
   const slope=ground(a+dx*len/n/2,b+dz*len/n/2)-ground(a-dx*len/n/2,b-dz*len/n/2);
   box(0xb69e7e,a,ground(a,b)-.28,b,1.55,1.44,hypot(len/n,slope)+.04,Math.atan2(dx,dz),-Math.atan2(slope,len/n));
  }
 }
 for(let x=-1240;x<=-960;x+=28)for(let z=-1030;z<=-770;z+=30)
  if(canBuild(x,z,10)&&rand()>.22)house(x,z,8,11,1+Math.floor(rand()*2));
 for(let x=-200;x<0;x+=50)for(let z=-714;z< -555;z+=14){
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
    x>=-910&&x<=1030&&z>=-1390&&z<=-550||abs(x+1100)<207&&abs(z+895)<174||abs(x+350)<420&&abs(z+650)<170)continue;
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
