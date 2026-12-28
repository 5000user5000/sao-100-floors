/**
 * 第 47 層 回憶之丘與繁花之城 — 幾何批次
 * 職責：幾何合併批次（壓 Draw Calls）
 * 來源：原單檔 index.html 第 582–656 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：MAT, V3, fbm, groundH, scene
 * 匯出（kernel 共享）：BOX, CAP, CONE, CYL, M, MM, RBOX, SPH, TOR, _c, blobGeo, flushBatches, gableGeo, hedgeGeo, lathe, partMesh, prepGeo, put, ribbonGeo, scaleUV, tube
 */

let kernel;
let batches, _q, _e, _geoCache;


function prepGeo(geo,m,color){
  let g=geo.index?geo.toNonIndexed():geo.clone();
  for(const k of Object.keys(g.attributes))if(!["position","normal","uv"].includes(k))g.deleteAttribute(k);
  if(!g.attributes.uv)g.setAttribute("uv",new kernel.THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
  if(m)g.applyMatrix4(m);
  kernel._c.set(color===undefined?0xffffff:color);
  const n=g.attributes.position.count, col=new Float32Array(n*3);
  for(let i=0;i<n;i++){col[i*3]=kernel._c.r;col[i*3+1]=kernel._c.g;col[i*3+2]=kernel._c.b}
  g.setAttribute("color",new kernel.THREE.BufferAttribute(col,3));
  return g;
}

function put(mat,geo,m,color){
  const x=m?m.elements[12]:0,z=m?m.elements[14]:0;
  /* 2026-12-27 合批：城鎮核心區（玩家主活動範圍）每材質只合併成 1 個 mesh，
     區外才用 110m 象限分格保留粗裁剪。舊 55m 格每材質最多 6-9 個 mesh，
     是靜態批次 draw calls 的最大來源之一。 */
  const town=Math.abs(x)<58&&z>-48&&z<72;
  const k=mat+"|"+(town?"town":Math.floor((x+55)/110)+","+Math.floor((z+55)/110));
  (batches[k]=batches[k]||[]).push(kernel.prepGeo(geo,m,color));
}

function flushBatches(parent){
  for(const k in batches){if(!batches[k].length)continue;
    const merged=kernel.THREE.BufferGeometryUtils.mergeGeometries(batches[k],false);
    const matName=k.split("|")[0];
    const mesh=new kernel.THREE.Mesh(merged,kernel.MAT[matName]);
    mesh.castShadow=true;mesh.receiveShadow=true;
    /* 薄片/發光/透明類不投陰影：省陰影 pass 的 draw call，視覺幾乎無差 */
    if(["cobble","brick","win","stain","lamp","cloth","carpetInn","chapelBlue","crystal"].includes(matName)
      ||matName.startsWith("awn"))mesh.castShadow=false;
    (parent||kernel.scene).add(mesh);batches[k]=[];}
}

function partMesh(items,mat){ // [[geo,matrix,color],...] -> 單一 mesh
  const gs=items.map(([g,m,c])=>kernel.prepGeo(g,m,c));
  const mesh=new kernel.THREE.Mesh(kernel.THREE.BufferGeometryUtils.mergeGeometries(gs,false),mat||kernel.MAT.solid);
  mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
}

function M(x=0,y=0,z=0,ry=0,rx=0,rz=0,sx=1,sy,sz){
  _e.set(rx,ry,rz);_q.setFromEuler(_e);
  return new kernel.THREE.Matrix4().compose(new kernel.V3(x,y,z),_q.clone(),new kernel.V3(sx,sy===undefined?sx:sy,sz===undefined?sx:sz));
}

function MM(...ms){const r=new kernel.THREE.Matrix4();for(const m of ms)r.multiply(m);return r}

function _cached(k,fn){if(!_geoCache.has(k))_geoCache.set(k,fn());return _geoCache.get(k)}

function scaleUV(g0,u,v){const g=g0.clone();const a=g.attributes.uv;if(a)for(let i=0;i<a.count;i++)a.setXY(i,a.getX(i)*u,a.getY(i)*(v===undefined?u:v));return g}

function gableGeo(w,h,d,uv){ // 屋脊沿 Z，斜面朝 ±X，山牆在 ±Z
  const x=w/2,z=d/2,u=uv||1;
  const P=[],U=[];
  function quad(a,b,c,dd,uu,vv){P.push(...a,...b,...c,...a,...c,...dd);U.push(0,0,uu,0,uu,vv,0,0,uu,vv,0,vv)}
  function tri(a,b,c){P.push(...a,...b,...c);U.push(0,0,1,0,.5,1)}
  const slope=Math.hypot(x,h);
  quad([-x,0,z],[0,h,z],[0,h,-z],[-x,0,-z],d*u,slope*u);       // 左斜面
  quad([x,0,-z],[0,h,-z],[0,h,z],[x,0,z],d*u,slope*u);          // 右斜面
  tri([-x,0,z],[x,0,z],[0,h,z]); tri([x,0,-z],[-x,0,-z],[0,h,-z]);
  quad([-x,0,-z],[x,0,-z],[x,0,z],[-x,0,z],1,1);
  const g=new kernel.THREE.BufferGeometry();
  g.setAttribute("position",new kernel.THREE.BufferAttribute(new Float32Array(P),3));
  g.setAttribute("uv",new kernel.THREE.BufferAttribute(new Float32Array(U),2));
  g.computeVertexNormals();return g;
}

function lathe(pts,seg){return new kernel.THREE.LatheGeometry(pts.map(p=>new kernel.THREE.Vector2(p[0],p[1])),Math.min(seg||20,26))}

function tube(pts,r,seg){const c=new kernel.THREE.CatmullRomCurve3(pts.map(p=>new kernel.V3(...p)));
  return new kernel.THREE.TubeGeometry(c,seg||20,r,7,false)}

function blobGeo(r,seed,amp,detail){ // 噪聲位移樹冠/籬球（Gemini：detail=1、擾動振幅 .22–.32）
  const g=new kernel.THREE.IcosahedronGeometry(r,detail===undefined?2:detail), p=g.attributes.position, v=new kernel.V3();
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);
    const n=kernel.fbm(v.x*1.4/r+seed,v.y*1.4/r+v.z*1.1/r,3);
    v.multiplyScalar(1+(n-.5)*(amp||.55));p.setXYZ(i,v.x,v.y*.86,v.z)}
  g.computeVertexNormals();return g;
}

let _hedgeIx=0;
function hedgeGeo(){ // 共享單位籬球幾何（4 種子輪替、detail=1、振幅 .27）：呼叫端以 M 縮放定尺寸，不新增 draw call
  return _cached("hedge"+(_hedgeIx++%4),()=>blobGeo(1,470+(_hedgeIx%4)*17,.27,1));
}

function ribbonGeo(pts,width,yOff,uvScale,closed){
  const P=[],U=[],I=[];let dist=0;
  for(let i=0;i<pts.length;i++){
    const p=pts[i], q=pts[Math.min(pts.length-1,i+1)], o=pts[Math.max(0,i-1)];
    let dx=q[0]-o[0],dz=q[1]-o[1];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
    if(i)dist+=Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1]);
    const w=(typeof width==="function"?width(i/(pts.length-1)):width)/2;
    for(const s of [-1,1]){const x=p[0]-dz*w*s,z=p[1]+dx*w*s;
      P.push(x,kernel.groundH(x,z)+(yOff||.06),z);U.push(s<0?0:width*(uvScale||.3),dist*(uvScale||.3))}
    if(i){const a=(i-1)*2;I.push(a,a+1,a+2,a+1,a+3,a+2)}
  }
  const g=new kernel.THREE.BufferGeometry();
  g.setAttribute("position",new kernel.THREE.BufferAttribute(new Float32Array(P),3));
  g.setAttribute("uv",new kernel.THREE.BufferAttribute(new Float32Array(U),2));
  g.setIndex(I);g.computeVertexNormals();return g;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.prepGeo = prepGeo;
  kernel.put = put;
  kernel.flushBatches = flushBatches;
  kernel.partMesh = partMesh;
  kernel.M = M;
  kernel.MM = MM;
  kernel.scaleUV = scaleUV;
  kernel.gableGeo = gableGeo;
  kernel.lathe = lathe;
  kernel.tube = tube;
  kernel.blobGeo = blobGeo;
  kernel.hedgeGeo = hedgeGeo;
  kernel.ribbonGeo = ribbonGeo;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ---------- 幾何合併批次 ---------- */
batches = {};

kernel._c = new kernel.THREE.Color();

_q = new kernel.THREE.Quaternion();
_e = new kernel.THREE.Euler();

_geoCache = new Map();

kernel.BOX = (w,h,d)=>_cached("b"+w+","+h+","+d,()=>new kernel.THREE.BoxGeometry(w,h,d));

kernel.RBOX = (w,h,d,r)=>new kernel.THREE.RoundedBoxGeometry(w,h,d,1,Math.min(r||.04,Math.min(w,h,d)/2.01));

kernel.CYL = (rt,rb,h,s)=>_cached("c"+rt+","+rb+","+h+","+(s||14),()=>new kernel.THREE.CylinderGeometry(rt,rb,h,s||14));

kernel.SPH = (r,w,h)=>{w=w||18;h=h||13;if(r<.22){w=Math.min(w,8);h=Math.min(h,6)}else if(r<.5){w=Math.min(w,12);h=Math.min(h,9)}
  return _cached("s"+r+","+w+","+h,()=>new kernel.THREE.SphereGeometry(r,w,h))};

kernel.CONE = (r,h,s)=>_cached("k"+r+","+h+","+(s||14),()=>new kernel.THREE.ConeGeometry(r,h,s||14));

kernel.CAP = (r,l)=>_cached("p"+r+","+l,()=>new kernel.THREE.CapsuleGeometry(r,l,4,10));

kernel.TOR = (r,t,a)=>new kernel.THREE.TorusGeometry(r,t,9,26,a);
}
