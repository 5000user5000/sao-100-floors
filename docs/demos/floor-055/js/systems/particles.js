/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 粒子系統
 * 職責：風雪、峽谷塵、碎裂碎片池
 * 來源：原單檔 index.html 第 1689–1735 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：V3, clamp, makeTex, rnd, rr, scene, std
 * 匯出（kernel 共享）：burst, dustPts, dustSeed, emberPts, emberSeed, snowPts, snowSeed, updateShards
 */

let kernel;
let spriteTex, shardPool, shardIdx, shardMesh, _shM, _shQ, _shE, _shS, _shC;



/* ============ particles: wind snow, canyon dust, shards ============ */
function softSprite(){
  return kernel.makeTex(64,64,function(g){
    var gr=g.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(0.4,"rgba(255,255,255,.6)");
    gr.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=gr;g.fillRect(0,0,64,64);
  },false);
}

function makePoints(n,color,size,opacity){
  var g=new kernel.THREE.BufferGeometry();
  g.setAttribute("position",new kernel.THREE.Float32BufferAttribute(new Float32Array(n*3),3));
  var m=new kernel.THREE.Points(g,new kernel.THREE.PointsMaterial({color:color,size:size,map:spriteTex,
    transparent:true,opacity:opacity,depthWrite:false,sizeAttenuation:true}));
  m.frustumCulled=false;kernel.scene.add(m);return m;
}

function burst(x,y,z,n,color,speed,up){
  /* 碎片池上限220、環狀覆寫最舊；InstancedMesh單一draw call（原220個別Mesh尖峰已消除） */
  if(!_shC)_shC=new kernel.THREE.Color();
  for(var i=0;i<n;i++){
    var idx=shardIdx++%shardPool.length,s=shardPool[idx];
    s.pos.set(x+kernel.rr(-.3,.3),y+kernel.rr(-.6,.8),z+kernel.rr(-.3,.3));
    var a=kernel.rnd()*6.283,sp=(speed||4.5)*kernel.rr(0.4,1.25);
    s.v.set(Math.cos(a)*sp,kernel.rr(1,4.5)+(up||0),Math.sin(a)*sp);
    s.life=kernel.rr(0.7,1.5);s.max=s.life;
    s.spin.set(kernel.rr(-9,9),kernel.rr(-9,9),kernel.rr(-9,9));
    s.rot.set(0,0,0);s.scale=kernel.rr(0.6,1.9);
    if(shardMesh){shardMesh.setColorAt(idx,_shC.set(color||0xbfe4f6));
      if(shardMesh.instanceColor)shardMesh.instanceColor.needsUpdate=true;}
  }
}

function updateShards(dt){
  if(!shardMesh)return;
  if(!_shM){_shM=new kernel.THREE.Matrix4();_shQ=new kernel.THREE.Quaternion();
    _shE=new kernel.THREE.Euler();_shS=new kernel.V3();}
  var dirty=false;
  for(var i=0;i<shardPool.length;i++){
    var s=shardPool[i];
    if(s.life<=0)continue;
    dirty=true;s.life-=dt;
    if(s.life<=0){shardMesh.setMatrixAt(i,_shM.compose(s.pos,_shQ.identity(),_shS.set(0,0,0)));continue}
    s.v.y-=6.5*dt;s.v.multiplyScalar(1-0.9*dt);
    s.pos.addScaledVector(s.v,dt);
    s.rot.x+=s.spin.x*dt;s.rot.y+=s.spin.y*dt;
    var sc=s.scale*kernel.clamp(s.life/s.max*1.6,0,1); /* 縮小代淡出（instance無個別opacity） */
    _shQ.setFromEuler(_shE.set(s.rot.x,s.rot.y,s.rot.z));
    shardMesh.setMatrixAt(i,_shM.compose(s.pos,_shQ,_shS.set(sc,sc,sc)));
  }
  if(dirty)shardMesh.instanceMatrix.needsUpdate=true;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.burst = burst;
  kernel.updateShards = updateShards;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

spriteTex = softSprite();

kernel.snowPts = makePoints(900,0xeaf2fa,0.16,0.85);
kernel.snowSeed = [];

for(var i=0;i<900;i++)kernel.snowSeed.push([kernel.rnd(),kernel.rnd(),kernel.rnd(),kernel.rr(0.5,1.6)]);

kernel.dustPts = makePoints(420,0xd8b083,0.2,0.4);
kernel.dustSeed = [];

for(var i2=0;i2<420;i2++)kernel.dustSeed.push([kernel.rnd(),kernel.rnd(),kernel.rnd(),kernel.rr(0.5,1.4)]);

kernel.emberPts = makePoints(160,0xffb45e,0.13,0.9);
kernel.emberSeed = [];

for(var i3=0;i3<160;i3++)kernel.emberSeed.push([kernel.rnd(),kernel.rnd(),kernel.rnd()]);


/* shard burst pool (SAO death shatter) */
shardPool = [];

(function(){
  var geo=new kernel.THREE.TetrahedronGeometry(0.13);
  shardMesh=new kernel.THREE.InstancedMesh(geo,kernel.std({color:0xffffff,emissive:0x3a7ca8,emissiveIntensity:0.55,
    roughness:.15,transparent:true,opacity:0.95}),220);
  shardMesh.instanceMatrix.setUsage(kernel.THREE.DynamicDrawUsage);
  shardMesh.frustumCulled=false;shardMesh.castShadow=false;
  var _m=new kernel.THREE.Matrix4(),_c=new kernel.THREE.Color(0xbfe4f6);
  for(var i=0;i<220;i++){
    shardMesh.setMatrixAt(i,_m.makeScale(0,0,0));shardMesh.setColorAt(i,_c);
    shardPool.push({pos:new kernel.V3(0,-99,0),v:new kernel.V3(),life:0,max:1,scale:1,
      rot:new kernel.V3(),spin:new kernel.V3()});
  }
  kernel.scene.add(shardMesh);
})();

shardIdx = 0;
}
