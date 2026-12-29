// 風蝕岸壁：從冰岸距離場取樣，岩柱依稜線高低成簇。雪帽、斷層與水線共用一個實例網格。
import * as T from 'three';
import { lakeSD,pathD } from './world.js';
import { reserved } from './outposts.js';
import { rng,TAU,noise } from './util.js';
import { sites } from './ledger.js';
import { CHESTS,PLATES,LAMPS } from './data.js';

function granite(){
  const p=[],colors=[],r=rng(221),corners=[];
  for(let j=0;j<7;j++){
    const a=TAU*j/7+r()*.23;
    corners.push([Math.sin(a)*(.86+r()*.27),Math.cos(a)*(.86+r()*.27),r()*.104]);
  }
  const bands=[
    [-.45,1,'#485362'],[.19,1.04,'#536279'],[.45,.94,'#758195'],
    [.47,.86,'#424655'],[.51,.95,'#687585'],[.87,.88,'#909baa'],
    [.86,.95,'#c5d6e5'],[.97,.86,'#eef5fc'],[1.03,.01,'#ffffff']
  ];
  const pt=(i,j)=>{
    const [h,d]=bands[i],[x,z,w]=corners[j%7];
    return [d*x+.11*h,h+w*(i<3?.2:1),d*z-.09*h];
  };
  for(let i=0;i<bands.length-1;i++)for(let j=0;j<7;j++){
    const a=pt(i,j),b=pt(i,j+1),c=pt(i+1,j),d=pt(i+1,j+1);
    p.push(...a,...b,...c,...c,...b,...d);
    const color=new T.Color(bands[i+1][2]).multiplyScalar(.8+.21*r());
    for(let k=0;k<6;k++)colors.push(color.r,color.g,color.b);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();
  return g;
}

export function rim(W){
  const r=rng(223),cells=new Map(),obj=new T.Object3D();
  const keep=[...PLATES,...CHESTS,...LAMPS,...Object.values(sites).map(o=>[o.x,o.z])];
  const ok=(x,z,size)=>!reserved(x,z,size)&&pathD(x,z)>size+5&&Math.hypot(x+262,z+40)>32
    && Math.hypot(x-70,z+372)>31 && Math.hypot(x,z+60)<370
    && keep.every(([a,b])=>(a-x)**2+(b-z)**2>(size+9)**2);
  function stone(x,z,radius,h,a){
    const y=Math.max(0,W.ground(x,z));
    const id=Math.floor(x/75)+','+Math.floor(z/75);
    if(!cells.has(id))cells.set(id,[]);
    obj.position.set(x,y-.08,z);obj.rotation.set(0,a,0);
    obj.scale.set(radius,h,radius*(.68+r()*.36));obj.updateMatrix();
    cells.get(id).push(obj.matrix.clone());
    if(h>.82)W.col.circle(x,z,radius*.91,h*1.16);
  }
  // 北與西北岸留出登岸缺口，南岸只有零散浮冰碎石。
  for(let i=0;i<185;i++){
    const a=TAU*i/185,dx=Math.sin(a),dz=Math.cos(a);
    let lo=145,hi=290;
    for(let j=0;j<10;j++){
      const d=(lo+hi)/2;
      if(lakeSD(dx*d,dz*d-110)<0)lo=d;else hi=d;
    }
    const x=dx*lo,z=dz*lo-110;
    if(Math.abs(x)<64 && z>0)continue;
    const ridge=z<-120 && noise(x*.016,z*.016)>.43;
    if(ridge && ok(x,z,13)){
      const h=5+12*noise(x*.022,z*.022);
      for(let j=0;j<6;j++){
        const t=(j-2.5)*2.23,d=3+r()*5;
        const u=x+dx*d+dz*t,v=z+dz*d-dx*t;
        if(ok(u,v,3))stone(u,v,1.7+r()*1.52,h*(.46+r()*.69),a+r()*.52);
      }
    }
    if(r()>.72&&!ridge)continue;
    for(let j=0;j<8;j++){
      const t=r()*10-5,d=r()*9-5,u=x+dx*d+dz*t,v=z+dz*d-dx*t;
      const size=.19+r()**3*1.3;
      if(ok(u,v,size))stone(u,v,size,Math.min(.79,size*(.4+r()*.58)),a+r()*2);
    }
  }
  const geo=granite(),mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.92});
  for(const list of cells.values()){
    const o=new T.InstancedMesh(geo,mat,list.length);
    list.forEach((m,i)=>o.setMatrixAt(i,m));
    o.computeBoundingSphere();o.receiveShadow=true;o.name='shore';
    W.g.add(o);
  }
}
