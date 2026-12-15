/**
 * 第 47 層 回憶之丘與繁花之城 — 花海
 * 職責：多花種 InstancedMesh 與風吹波浪
 * 來源：原單檔 index.html 第 1823–1888 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：CAP, CYL, FIELDS, HILL, M, MM, POND, SHRINE, SPH, TAU, blobGeo, cnv, colCircle, colliders, fbm, flowerSprite, groundH, pathX, pick, prepGeo, put, rng, rr, scene, tex, tube, tuftC
 * 匯出（kernel 共享）：buildFlowers, colliderNear, windUni
 */

let kernel;
let FLOWER_TYPES, _colGrid;


function windify(mat,strength){
  mat.onBeforeCompile=sh=>{
    sh.uniforms.uTime=kernel.windUni.uTime;
    sh.vertexShader="uniform float uTime;\n"+sh.vertexShader.replace("#include <begin_vertex>",
    `#include <begin_vertex>
     #ifdef USE_INSTANCING
       vec4 ipos = instanceMatrix * vec4(0.,0.,0.,1.);
       float ph = ipos.x*0.34 + ipos.z*0.26;
       float gust = sin(uTime*0.55 + ipos.x*0.045 + ipos.z*0.03)*0.5+0.5;
       float sway = (sin(uTime*1.9+ph) + sin(uTime*3.7+ph*2.3)*0.35) * (0.35+gust*0.9);
       float hh = clamp(position.y,0.,1.4);
       transformed.x += sway * hh*hh * ${strength};
       transformed.z += cos(uTime*1.5+ph*1.3) * hh*hh * ${strength} * 0.55;
     #endif`);
  };
  return mat;
}

function crossGeo(w,h,n){
  const items=[];
  for(let i=0;i<(n||3);i++){
    const g=new kernel.THREE.PlaneGeometry(w,h,1,2);g.translate(0,h/2,0);
    items.push(kernel.prepGeo(g,kernel.M(0,0,0,i*Math.PI/(n||3)),0xffffff));
  }
  return kernel.THREE.BufferGeometryUtils.mergeGeometries(items,false);
}

function colliderNear(x,z){
  if(!_colGrid||_colGrid.n!==kernel.colliders.length){
    _colGrid={n:kernel.colliders.length,map:new Map()};
    for(const c of kernel.colliders){
      const R=(c.r!==undefined?c.r:c.hw+c.hd)+2;
      for(let gx=Math.floor((c.x-R)/12);gx<=Math.floor((c.x+R)/12);gx++)
      for(let gz=Math.floor((c.z-R)/12);gz<=Math.floor((c.z+R)/12);gz++){
        const k=gx+","+gz;if(!_colGrid.map.has(k))_colGrid.map.set(k,[]);
        _colGrid.map.get(k).push(c);
      }
    }
  }
  return _colGrid.map.get(Math.floor(x/12)+","+Math.floor(z/12))||[];
}

function scatterOK(x,z,pad){
  if(Math.abs(x)<6.2+(pad||0)&&z>-24&&z<46)return false;                 // 主街
  if(Math.hypot(x,z-20)<15.8+(pad||0))return false;                      // 廣場
  if(Math.abs(z+4)<4&&x<-4&&x>-32)return false;
  if(Math.abs(z+2)<4&&x>4&&x<32)return false;
  if(z<-18&&z>-88&&Math.abs(x-kernel.pathX(z))<3.1+(pad||0))return false;       // 花道
  if(Math.hypot(x-kernel.SHRINE.x,z-kernel.SHRINE.z)<8.2)return false;
  if(Math.hypot(x-kernel.POND.x,z-kernel.POND.z)<kernel.POND.r+.6)return false;
  for(const c of kernel.colliderNear(x,z)){
    if(c.r!==undefined){const dx=x-c.x,dz=z-c.z,R=c.r+.25;if(dx*dx+dz*dz<R*R)return false}
    else if(Math.abs(x-c.x)<c.hw+c.hd&&Math.abs(z-c.z)<c.hw+c.hd){
      const dx=x-c.x,dz=z-c.z,lx=dx*c.cos-dz*c.sin,lz=dx*c.sin+dz*c.cos;
      if(Math.abs(lx)<c.hw+.3&&Math.abs(lz)<c.hd+.3)return false;}
  }
  return true;
}

function buildFlowers(){
  const perType=FLOWER_TYPES.map(()=>[]);
  // 花田色塊密植
  for(const f of kernel.FIELDS){
    const area=f[2]*f[3]*Math.PI, n=Math.floor(area*2.0*f[5]);
    for(let i=0;i<n;i++){
      const a=kernel.rr(0,kernel.TAU),d=Math.sqrt(kernel.rng());
      const x=f[0]+Math.cos(a)*d*f[2]*(1+(kernel.fbm(x0(f,a,d)*.05+9,z0(f,a,d)*.05)-.5)*.3);
      const z=f[1]+Math.sin(a)*d*f[3];
      if(!scatterOK(x,z))continue;
      const t=kernel.rng()>.86?(kernel.rng()*6)|0:f[4];
      perType[t].push([x,z,kernel.rr(.8,1.3)]);
    }
  }
  function x0(f,a,d){return f[0]+Math.cos(a)*d*f[2]}
  function z0(f,a,d){return f[1]+Math.sin(a)*d*f[3]}
  // 回憶之丘花毯（粉白相間、越頂越白）
  for(let i=0;i<4400;i++){
    const a=kernel.rr(0,kernel.TAU),d=Math.sqrt(kernel.rng())*40;
    const x=kernel.HILL.x+Math.cos(a)*d, z=kernel.HILL.z+Math.sin(a)*d;
    if(!scatterOK(x,z))continue;
    const t=d<15?(kernel.rng()>.42?4:0):kernel.rng()>.62?0:kernel.rng()>.5?4:(kernel.rng()*6)|0;
    perType[t].push([x,z,kernel.rr(.85,1.35)]);
  }
  // 花道兩側花帶
  for(let z=-22;z>-84;z-=.55){
    for(const s of [-1,1]){
      const x=kernel.pathX(z)+s*kernel.rr(2.9,5.6), zz=z+kernel.rr(-.4,.4);
      if(scatterOK(x,zz,-.4))perType[kernel.rng()>.5?0:kernel.rng()>.5?4:1].push([x,zz,kernel.rr(.9,1.25)]);
    }
  }
  // 城鎮花圃與野花
  for(let i=0;i<2600;i++){
    const x=kernel.rr(-140,140),z=kernel.rr(-155,90);
    if(!scatterOK(x,z))continue;
    if(Math.abs(x)<42&&z>-28&&z<58&&kernel.rng()>.45)continue;
    perType[(kernel.rng()*6)|0].push([x,z,kernel.rr(.7,1.1)]);
  }
  let total=0;
  { /* 六種花合併圖集：6 個 InstancedMesh -> 1 個 draw call（per-instance tile UV） */
    const TILE=280,PAD=12,atlas=kernel.cnv(TILE*3,TILE*2,(g)=>{
      FLOWER_TYPES.forEach((ft,ti)=>{
        g.drawImage(ft.c(),(ti%3)*TILE+PAD,Math.floor(ti/3)*TILE+PAD);});
    });
    const mat=windify(new kernel.THREE.MeshStandardMaterial({
      map:kernel.tex(atlas,false),alphaTest:.42,side:kernel.THREE.DoubleSide,roughness:.9,
      emissive:0xffffff,emissiveIntensity:.06,emissiveMap:null}),".085");
    mat.emissiveMap=mat.map;
    const windCompile=mat.onBeforeCompile;
    mat.onBeforeCompile=sh=>{
      windCompile(sh);
      sh.vertexShader="attribute vec2 aTile;\n"+sh.vertexShader.replace("#include <uv_vertex>",
      `#include <uv_vertex>
       vec2 tileUv = vec2((aTile.x*280.0+12.0+uv.x*256.0)/840.0, 1.0-(aTile.y*280.0+268.0-uv.y*256.0)/560.0);
       #ifdef USE_MAP
         vMapUv = tileUv;
       #endif
       #ifdef USE_EMISSIVEMAP
         vEmissiveMapUv = tileUv;
       #endif`);
    };
    const all=[];
    perType.forEach((list,ti)=>{total+=list.length;
      list.forEach(p=>all.push([p[0],p[1],p[2],ti]))});
    const geo=crossGeo(1.05,.92,3);
    const tiles=new Float32Array(all.length*2);
    all.forEach((p,i)=>{tiles[i*2]=p[3]%3;tiles[i*2+1]=Math.floor(p[3]/3)});
    geo.setAttribute("aTile",new kernel.THREE.InstancedBufferAttribute(tiles,2));
    const im=new kernel.THREE.InstancedMesh(geo,mat,all.length);
    const c=new kernel.THREE.Color();
    all.forEach(([x,z,s],i)=>{
      im.setMatrixAt(i,kernel.M(x,kernel.groundH(x,z)-.04,z,kernel.rr(0,kernel.TAU),kernel.rr(-.06,.06),kernel.rr(-.06,.06),s,s*kernel.rr(.9,1.2),s));
      im.setColorAt(i,c.setHSL(0,0,kernel.rr(.86,1.05)));
    });
    im.receiveShadow=true;kernel.scene.add(im);
  }
  // 草叢
  {
    const list=[];
    for(let i=0;i<7500;i++){
      const x=kernel.rr(-150,150),z=kernel.rr(-165,95);
      if(!scatterOK(x,z,-.3))continue;
      const d=Math.hypot(x,z+20);
      if(d>95&&kernel.rng()>.35)continue;
      list.push([x,z,kernel.rr(.7,1.35)]);
    }
    const mat=windify(new kernel.THREE.MeshStandardMaterial({map:kernel.tex(kernel.tuftC,false),alphaTest:.4,side:kernel.THREE.DoubleSide,roughness:.95}),".11");
    const im=new kernel.THREE.InstancedMesh(crossGeo(.95,.72,2),mat,list.length);
    const c=new kernel.THREE.Color();
    list.forEach(([x,z,s],i)=>{
      im.setMatrixAt(i,kernel.M(x,kernel.groundH(x,z)-.03,z,kernel.rr(0,kernel.TAU),0,0,s,s*kernel.rr(.85,1.25),s));
      im.setColorAt(i,c.setHSL(.24+kernel.rr(-.02,.03),kernel.rr(.18,.34),kernel.rr(.5,.68)));
    });
    im.receiveShadow=true;kernel.scene.add(im);
  }
  // 3D 英雄花（近景立體花，沿路與廣場）
  {
    const items=[];
    items.push([kernel.tube([[0,0,0],[.03,.4,0],[0,.82,0]],.018,7),kernel.M(),0x3d6330]);
    items.push([kernel.SPH(.17,9,7),kernel.M(-.15,.3,0,0,0,.55,1.5,.2,.6),0x4a7538]);
    items.push([kernel.SPH(.14,9,7),kernel.M(.14,.46,.04,.7,0,-.5,1.5,.2,.6),0x557f42]);
    const stemG=kernel.THREE.BufferGeometryUtils.mergeGeometries(items.map(([g,m,c])=>kernel.prepGeo(g,m,c)),false);
    const headItems=[];
    for(let i=0;i<8;i++){const a=i/8*kernel.TAU;
      headItems.push([kernel.SPH(.15,10,8),kernel.MM(kernel.M(Math.cos(a)*.15,.9,Math.sin(a)*.15,-a,0,0),kernel.M(0,0,0,0,0,-.42),kernel.M(0,0,0,0,0,0,1.35,.26,.7)),0xffffff]);}
    headItems.push([kernel.SPH(.085,10,8),kernel.M(0,.93,0,0,0,0,1,.7,1),0xffd23e]);
    const headG=kernel.THREE.BufferGeometryUtils.mergeGeometries(headItems.map(([g,m,c])=>kernel.prepGeo(g,m,c)),false);
    const list=[];
    for(let z=-23;z>-82;z-=1.1)for(const s of [-1,1]){
      const x=kernel.pathX(z)+s*kernel.rr(2.7,3.6);if(scatterOK(x,z,-.6))list.push([x,z+kernel.rr(-.5,.5)]);
    }
    for(let i=0;i<420;i++){const f=kernel.pick(kernel.FIELDS);
      const x=f[0]+kernel.rr(-f[2],f[2])*.8,z=f[1]+kernel.rr(-f[3],f[3])*.8;
      if(scatterOK(x,z))list.push([x,z]);}
    for(let i=0;i<160;i++){const a=kernel.rr(0,kernel.TAU),d=kernel.rr(9,17);
      const x=kernel.HILL.x+Math.cos(a)*d,z=kernel.HILL.z+Math.sin(a)*d;
      if(scatterOK(x,z,-.4))list.push([x,z]);}
    const sm=windify(new kernel.THREE.MeshStandardMaterial({vertexColors:true,roughness:.9}),".07");
    const hm=windify(new kernel.THREE.MeshStandardMaterial({vertexColors:true,roughness:.65,emissive:0xffffff,emissiveIntensity:.05}),".07");
    const im1=new kernel.THREE.InstancedMesh(stemG,sm,list.length);
    const im2=new kernel.THREE.InstancedMesh(headG,hm,list.length);
    const c=new kernel.THREE.Color(), cols=[0xff8fb8,0xffffff,0xffd23e,0xe86a7a,0x9a7fc9,0xf2a0c0];
    list.forEach(([x,z],i)=>{
      const s=kernel.rr(.85,1.5),m=kernel.M(x,kernel.groundH(x,z)-.03,z,kernel.rr(0,kernel.TAU),kernel.rr(-.08,.08),kernel.rr(-.08,.08),s);
      im1.setMatrixAt(i,m);im2.setMatrixAt(i,m);
      im2.setColorAt(i,c.set(kernel.pick(cols)));
    });
    im1.castShadow=im2.castShadow=false;im2.receiveShadow=true;
    kernel.scene.add(im1,im2);
  }
  // 石頭與蘑菇圈、池畔蓮花
  const ROCK_GEOS=[0,1,2,3].map(i=>kernel.blobGeo(1,i*13+5,.42));
  for(let i=0;i<150;i++){
    const x=kernel.rr(-145,145),z=kernel.rr(-160,90);
    if(!scatterOK(x,z))continue;
    const s=kernel.rr(.25,1.5);
    kernel.put("stone",ROCK_GEOS[i%4],kernel.M(x,kernel.groundH(x,z)+s*.22,z,kernel.rr(0,kernel.TAU),0,0,s,s*kernel.rr(.55,.85),s*kernel.rr(.8,1.1)),kernel.pick([0xb8b0a0,0x9aa0a4,0xc9bfa8]));
    if(s>.42)kernel.colCircle(x,z,s*.8);
  }
  for(let i=0;i<26;i++){const a=kernel.rr(0,kernel.TAU),d=kernel.rr(1.5,kernel.POND.r-1.6);
    const x=kernel.POND.x+Math.cos(a)*d,z=kernel.POND.z+Math.sin(a)*d;
    kernel.put("canopy",kernel.CYL(kernel.rr(.3,.62),kernel.rr(.34,.68),.05,13),kernel.M(x,-.36,z,kernel.rr(0,kernel.TAU)),0x3f6e42);
    if(kernel.rng()>.45){for(let k=0;k<7;k++){const pa=k/7*kernel.TAU;
        kernel.put("solid",kernel.SPH(.13,9,7),kernel.MM(kernel.M(x+Math.cos(pa)*.13,-.2,z+Math.sin(pa)*.13,-pa,0,0),kernel.M(0,0,0,0,0,-.65),kernel.M(0,0,0,0,0,0,1.2,.3,.66)),0xffb7cf);}
      kernel.put("solid",kernel.SPH(.07,8,6),kernel.M(x,-.14,z),0xffd23e);}
  }
  for(let i=0;i<40;i++){const a=i/40*kernel.TAU; // 池畔蘆葦
    const x=kernel.POND.x+Math.cos(a)*(kernel.POND.r+.2),z=kernel.POND.z+Math.sin(a)*(kernel.POND.r+.2);
    if(kernel.rng()>.75)continue;
    for(let k=0;k<5;k++){const px=x+kernel.rr(-.5,.5),pz=z+kernel.rr(-.5,.5),h=kernel.rr(1.4,2.2);
      kernel.put("solid",kernel.tube([[px,kernel.groundH(px,pz),pz],[px+kernel.rr(-.15,.15),kernel.groundH(px,pz)+h*.6,pz],[px+kernel.rr(-.3,.3),kernel.groundH(px,pz)+h,pz+kernel.rr(-.2,.2)]],.018,6),kernel.M(),0x5d7d46);
      kernel.put("solid",kernel.CAP(.05,.24),kernel.M(px+kernel.rr(-.2,.2),kernel.groundH(px,pz)+h+.12,pz),0x7a5230);}
  }
  return total;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.colliderNear = colliderNear;
  kernel.buildFlowers = buildFlowers;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ---------- 花海：多花種 InstancedMesh + 風吹波浪 ---------- */
kernel.windUni = {uTime:{value:0}};

FLOWER_TYPES = [
  {c:()=>kernel.flowerSprite("#ff9ec0","#e86a9a","#c97a08",401,"cosmos"),name:"波斯菊"},
  {c:()=>kernel.flowerSprite("#ffd23e","#e8a83c","#8a5a10",402,"daisy"),name:"金盞花"},
  {c:()=>kernel.flowerSprite("#b49ae0","#7a5fa8","#5a4480",403,"bell"),name:"風鈴草"},
  {c:()=>kernel.flowerSprite("#ff8a6a","#d94f3c","#7a2e1c",404,"tulip"),name:"鬱金香"},
  {c:()=>kernel.flowerSprite("#ffffff","#f2d3dc","#e8a83c",405,"daisy"),name:"白雛菊"},
  {c:()=>kernel.flowerSprite("#8ab8e8","#4f7fc4","#2e4a78",406,"cosmos"),name:"矢車菊"},
];

_colGrid = null;
}
