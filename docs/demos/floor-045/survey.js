// MIT · F045. Partition each terrain triangle once. Every polygon is
// [east,elevation,south]; clipping interpolates the survey plane in 3D.
import {isRidge,cell,roads,trunks,branches,gorgeEdges,lakes,waterColors,freeboard,riser,steep} from './map.mjs';
import {paving} from './districts.js';
const {sin,cos,PI,floor,abs,hypot}=Math;
const eps=1e-7;
const lift=(p,h)=>[p[0],p[1]+h,p[2]];
function split(poly,f){
 const inside=[],outside=[];
 let a=poly.at(-1),u=f(a);
 for(const b of poly){
  const v=f(b);
  if(u*v<0){
   const p=a.map((k,i)=>k+(b[i]-k)*u/(u-v));
   inside.push(p);outside.push(p);
  }
  if(v>=0)inside.push(b);
  if(v<=0)outside.push(b);
  a=b;u=v;
 }
 return [inside,outside];
}
function cut(poly,mask){
 const planes=[];
 for(const f of mask.planes){
  let lo=Infinity,hi=-Infinity;
  for(const p of poly){
   const v=f(p);lo=Math.min(lo,v);hi=Math.max(hi,v);
  }
  if(hi<=eps)return [null,[poly]];
  if(lo< -eps)planes.push(f);
 }
 const rest=[];
 for(const f of planes){
  const [a,b]=split(poly,f);
  if(a.length<3)return [null,[...rest,poly]];
  if(b.length>=3)rest.push(b);
  poly=a;
 }
 return [poly,rest];
}
function cover(poly,masks,paint,dry){
 let todo=[poly];
 for(const mask of masks){
  const next=[];
  for(const part of todo){
   const [hit,miss]=cut(part,mask);
   if(hit)paint(hit,mask);
   next.push(...miss);
  }
  todo=next;
  if(!todo.length)break;
 }
 for(const part of todo)dry(part);
}
function add(index,points,color){
 const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
 const planes=points.map(([x,z],i)=>{
  const [a,b]=points[(i+1)%points.length],L=hypot(a-x,b-z);
  return p=>((a-x)*(p[2]-z)-(b-z)*(p[0]-x))/L;
 });
 const item={planes,color};
 for(let i=floor(Math.min(...xs)/cell);i<=floor(Math.max(...xs)/cell);i++)
 for(let j=floor(Math.min(...zs)/cell);j<=floor(Math.max(...zs)/cell);j++){
  const k=i*1000+j;
  if(!index.has(k))index.set(k,[]);
  index.get(k).push(item);
 }
}
function path(index,[x,z,u,v,w],color){
 const t=Math.atan2(v-z,u-x),pts=[];
 for(const [a,b,h] of [[x,z,PI/2],[u,v,-PI/2]]){
  for(let i=0;i<=10;i++){
   const r=t+h+i*PI/10;
   pts.push([a+cos(r)*w/2,b+sin(r)*w/2]);
  }
 }
 add(index,pts,color);
}
export function survey(tri,quad){
 const rivers=new Map(),streets=new Map(),reserve=new Map();
 // Dedicated structures own their walkable surfaces, including the sluice
 // stairs, maintenance apron, ferry stair and central market promenade.
 for(const [x,z,u,v] of [[592.5,-569,597.5,-552],[580,-575.5,597.5,-569],
  [-875,1546.1,-854,1553.9],[504,-1443,596,-1231]]){
  add(reserve,[[x,z],[u,z],[u,v],[x,v]],null);
 }
 for(const [x,z,w,d] of lakes)add(rivers,Array.from({length:192},(_,i)=>[x+w*cos(i*PI/96),z+d*sin(i*PI/96)]),waterColors.main);
 for(const e of trunks)if(!gorgeEdges.has(e))path(rivers,e,waterColors.main);
 for(const e of branches)path(rivers,e,waterColors.branch);
 for(const e of [...roads].sort((a,b)=>b[4]-a[4]))if(!isRidge(e))path(streets,e,paving(e));
 function face(p,c){
  for(let j=2;j<p.length;j++)tri(p[0],p[j-1],p[j],c);
 }
 function walls(poly,planes,bottom,top,c,all){
  let a=poly.at(-1);
  for(const b of poly){
   if(hypot(a[0]-b[0],a[2]-b[2])>eps&&planes.some(f=>abs(f(a))<eps&&abs(f(b))<eps)){
    // Subtract only covered intervals. At a tributary mouth, testing a
    // whole bank by its midpoint can remove a wall or leave a spur in water.
    let spans=[[0,1]];
    for(const m of all){
     if(m.planes===planes)continue;
     let l=0,r=1;
     for(const f of m.planes){
      const u=f(a),v=f(b);
      if(u<=eps&&v<=eps){r=0;break}
      if(u<=eps)l=Math.max(l,u/(u-v));
      if(v<=eps)r=Math.min(r,u/(u-v));
      if(r<=l)break;
     }
     if(r>l)spans=spans.flatMap(([s,t])=>[[s,Math.min(l,t)],[Math.max(r,s),t]].filter(([i,j])=>j-i>eps));
    }
    const at=t=>a.map((n,k)=>n+t*(b[k]-n));
    for(const [l,r] of spans){
     const p=at(l),q=at(r);
     quad(lift(p,bottom),lift(q,bottom),lift(q,top),lift(p,top),c);
    }
   }
   a=b;
  }
 }
 function steps(p){
  const low=Math.min(...p.map(v=>v[1])),high=Math.max(...p.map(v=>v[1]));
  for(let i=floor(low/riser);i<=floor(high/riser);i++){
   const h=(i+1)*riser;
   const [above,below]=split(p,v=>v[1]-h);
   const top=h+.52-riser*.5;
   if(below.length>=3){
    face(below.map(([x,,z])=>[x,top,z]),0xb69d80);
    const edge=below.filter(v=>abs(v[1]-h)<eps);
    if(edge.length>=2){
     const [a,b]=edge;
     quad(lift(a,top-h),lift(b,top-h),lift(b,top-h+riser),lift(a,top-h+riser),0x84735f);
    }
   }
   if(above.length<3)break;
   p=above;
  }
 }
 return (x,z,a,b,c,d,soil)=>{
  const id=x/cell*1000+z/cell,water=rivers.get(id)||[],routes=streets.get(id)||[];
  if(!water.length&&!routes.length){quad(a,b,c,d,soil);return}
  for(const poly of [[a,b,c],[a,c,d]]){
   const stairs=routes.length&&steep(...poly);
   function groundPart(p,span){
    if(!span)face(p,soil);
    if(!routes.length)return;
    cover(p,reserve.get(id)||[],()=>{},unclaimed=>cover(unclaimed,routes,(part,m)=>{
     if(stairs)steps(part);
     else face(part.map(v=>lift(v,.52)),span?0xb59770:m.color);
     walls(part,m.planes,span?-.15:-.12,stairs?.61:.52,span?0x79624c:0x887861,routes);
     if(span)face(part.map(v=>lift(v,-.15)),0x756455);
    },()=>{}));
   }
   cover(poly,water,(p,m)=>{
    face(p.map(v=>lift(v,-freeboard)),m.color);
    walls(p,m.planes,-freeboard-.12,0,0x746e59,water);
    groundPart(p,true);
   },p=>groundPart(p,false));
  }
 };
}
