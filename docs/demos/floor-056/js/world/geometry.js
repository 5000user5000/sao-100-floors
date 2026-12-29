/**
 * 第 56 層 帕尼村與巨樹古道 — 幾何收集器
 * 職責：倒角盒、岩石等幾何工具與依材質合併（壓 Draw Calls）
 * 來源：原單檔 index.html 第 810–871 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：MAT, TAU, V3, fbm, scene
 * 匯出（kernel 共享）：CAP, CONE, CYL, Col, M4, PLANE, RB, SPH, TOR, archPlane, beam, composeM, flushBuckets, lathe, pop, prep, push, put, rockGeo, tube
 */

let kernel;
let MStack, B, _unitRB, _unitBox;


function composeM(x,y,z,o){o=o||{};
  const q=new kernel.THREE.Quaternion().setFromEuler(new kernel.THREE.Euler(o.rx||0,o.ry||0,o.rz||0,o.order||"YXZ"));
  return new kernel.THREE.Matrix4().compose(new kernel.V3(x,y,z),q,new kernel.V3(o.sx==null?(o.s||1):o.sx,o.sy==null?(o.s||1):o.sy,o.sz==null?(o.s||1):o.sz))}

function push(x,y,z,o){MStack.push(kernel.M4);kernel.M4=kernel.M4.clone().multiply(kernel.composeM(x,y,z,o))}

function pop(){kernel.M4=MStack.pop()}

function prep(geo,o){o=o||{};
  let g=geo.index?geo.toNonIndexed():geo.clone();
  Object.keys(g.attributes).forEach(k=>{if(!["position","normal","uv","color"].includes(k))g.deleteAttribute(k)});
  if(!g.attributes.uv)g.setAttribute("uv",new kernel.THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
  if(o.uv){const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*(o.uvx||o.uv),u.getY(i)*(o.uvy||o.uv))}
  if(o.col!=null){const c=new kernel.THREE.Color(o.col),n=g.attributes.position.count,arr=new Float32Array(n*3);
    for(let i=0;i<n;i++){arr[i*3]=c.r;arr[i*3+1]=c.g;arr[i*3+2]=c.b}
    g.setAttribute("color",new kernel.THREE.BufferAttribute(arr,3))}
  return g}

/* Gemini 二包：岩壁 UV repeat 依牆寬/高（每 ~2.6m 一次重複），防大牆拉伸 */
function wallUV(w,h,base){base=base||2.6;return {uv:1,uvx:Math.max(.6,w/base),uvy:Math.max(.6,h/base)}}

function put(key,geo,x,y,z,o){o=o||{};const g=kernel.prep(geo,o);
  g.applyMatrix4(kernel.M4.clone().multiply(kernel.composeM(x||0,y||0,z||0,o)));
  (B[key]=B[key]||[]).push(g);return g}

function putM(key,geo,matrix,o){const g=kernel.prep(geo,o||{});g.applyMatrix4(kernel.M4.clone().multiply(matrix));
  (B[key]=B[key]||[]).push(g);return g}

function flushBuckets(parent,shadow){
  Object.keys(B).forEach(k=>{if(!B[k].length)return;
    const merged=kernel.THREE.BufferGeometryUtils.mergeGeometries(B[k],false);
    const m=new kernel.THREE.Mesh(merged,kernel.MAT[k]);
    m.castShadow=shadow!==false&&k!=="window"&&k!=="dark";m.receiveShadow=true;
    if((parent||kernel.scene)===kernel.scene)m.userData.bucketKey=k;
    (parent||kernel.scene).add(m);B[k]=[];});}

/* local collector for characters / moving parts */
function Col(){this.list=[]}

function lathe(pts,seg){return new kernel.THREE.LatheGeometry(pts.map(p=>new kernel.THREE.Vector2(p[0],p[1])),seg||20)}

function tube(pts,r,seg,rad){return new kernel.THREE.TubeGeometry(
  new kernel.THREE.CatmullRomCurve3(pts.map(p=>new kernel.V3(p[0],p[1],p[2]))),seg||20,r,rad||7,false)}

function beam(key,a,b,r,o){ // cylinder between two points (local space)
  const A=new kernel.V3(a[0],a[1],a[2]),Bv=new kernel.V3(b[0],b[1],b[2]),d=Bv.clone().sub(A),len=d.length();
  const q=new kernel.THREE.Quaternion().setFromUnitVectors(new kernel.V3(0,1,0),d.clone().normalize());
  const m=new kernel.THREE.Matrix4().compose(A.clone().add(Bv).multiplyScalar(.5),q,new kernel.V3(1,1,1));
  return putM(key,kernel.CYL(r*(o&&o.taper||1),r,len,(o&&o.seg)||8),m,o)}

function archShape(w,h){const s=new kernel.THREE.Shape(),r=w/2;
  s.moveTo(-r,0);s.lineTo(-r,h-r);s.absarc(0,h-r,r,Math.PI,0,true);s.lineTo(r,0);s.closePath();return s}

function archPlane(w,h){const g=new kernel.THREE.ShapeGeometry(archShape(w,h),14);
  const u=g.attributes.uv,p=g.attributes.position;
  for(let i=0;i<u.count;i++)u.setXY(i,(p.getX(i)+w/2)/w,p.getY(i)/h);return g}

/* displaced rock mass — the workhorse silhouette */
function rockGeo(seed,detail,amp,flat){
  detail=Math.round((detail||26)*.78);const g=new kernel.THREE.SphereGeometry(1,detail,Math.round(detail*.72));
  const p=g.attributes.position,v=new kernel.V3();
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);
    const n=kernel.fbm(v.x*1.7+seed*7.3,v.y*1.7+v.z*1.3+seed,4)-.5;
    const n2=kernel.fbm(v.z*4.5+seed,v.x*4.5-v.y*3,3)-.5;
    let d=1+n*(amp||.42)+n2*.14;
    v.multiplyScalar(d);
    if(flat&&v.y<-flat)v.y=-flat+(v.y+flat)*.18;
    p.setXYZ(i,v.x,v.y,v.z)}
  g.computeVertexNormals();return g}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.composeM = composeM;
  kernel.push = push;
  kernel.pop = pop;
  kernel.prep = prep;
  kernel.put = put;
  kernel.flushBuckets = flushBuckets;
  kernel.Col = Col;
  kernel.lathe = lathe;
  kernel.tube = tube;
  kernel.beam = beam;
  kernel.archPlane = archPlane;
  kernel.rockGeo = rockGeo;
  kernel.wallUV = wallUV;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ══════════ geometry collector: build rich, merge by material ══════════ */
kernel.M4 = new kernel.THREE.Matrix4();
MStack = [];

B = {};

kernel.Col.prototype.put=function(geo,col,x,y,z,o){o=Object.assign({},o||{},{col:col});const g=kernel.prep(geo,o);
  g.applyMatrix4(kernel.M4.clone().multiply(kernel.composeM(x||0,y||0,z||0,o)));this.list.push(g);return this};

kernel.Col.prototype.mesh=function(mat){const m=new kernel.THREE.Mesh(
  kernel.THREE.BufferGeometryUtils.mergeGeometries(this.list,false),mat||kernel.MAT.cloth);
  m.castShadow=true;m.receiveShadow=true;return m};


/* one cached beveled unit box, cloned + scaled — thousands of倒角 parts, near-zero build cost */
_unitRB = new kernel.THREE.RoundedBoxGeometry(1,1,1,1,.07);

_unitBox = new kernel.THREE.BoxGeometry(1,1,1);

/* beveled where the silhouette can show it, plain box for planks/trim (perf budget) */
kernel.RB = (w,h,d,r)=>{const big=Math.min(w,h,d)>.3&&w*h*d>.07;
  const g=(big?_unitRB:_unitBox).clone();g.scale(w,h,d);return g};

kernel.CYL = (rt,rb,h,s)=>new kernel.THREE.CylinderGeometry(rt,rb,h,s||12);

kernel.CONE = (r,h,s)=>new kernel.THREE.ConeGeometry(r,h,s||12);

kernel.SPH = (r,w,h)=>new kernel.THREE.SphereGeometry(r,w||16,h||11);

kernel.TOR = (r,t,a)=>new kernel.THREE.TorusGeometry(r,t,5,12,a||kernel.TAU);

kernel.CAP = (r,l)=>new kernel.THREE.CapsuleGeometry(r,l,5,12);

kernel.PLANE = (w,h)=>new kernel.THREE.PlaneGeometry(w,h);
}
