/**
 * 第 47 層 回憶之丘與繁花之城 — 粒子系統
 * 職責：花瓣、花粉、螢火蟲、蝴蝶、蜜蜂、鳥
 * 來源：原單檔 index.html 第 2045–2045 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：CAP, FIELDS, M, SPH, TAU, anim, cnv, petalC, pick, prepGeo, reduced, rng, rr, scene, softC, tex
 * 匯出（kernel 共享）：makeParticles
 */

let kernel;



/* ---------- 粒子：花瓣 / 花粉 / 螢火蟲 / 蝴蝶 / 蜜蜂 / 鳥 ---------- */
function makeParticles(){
  // 飄落花瓣（跟隨玩家循環）
  const N=kernel.reduced?180:380,pos=new Float32Array(N*3),dat=[]; // 減量抵銷 art-polish InstancedMesh 花瓣
  for(let i=0;i<N;i++){dat.push({x:kernel.rr(-46,46),y:kernel.rr(0,17),z:kernel.rr(-46,46),ph:kernel.rr(0,kernel.TAU),sp:kernel.rr(.35,.95),sw:kernel.rr(.6,1.8)});
    pos.set([dat[i].x,dat[i].y,dat[i].z],i*3)}
  const g=new kernel.THREE.BufferGeometry();g.setAttribute("position",new kernel.THREE.BufferAttribute(pos,3));
  {const pc=new Float32Array(N*3),cc=new kernel.THREE.Color(),pcols=[0xff6b9d,0xfff9f0,0xffc83d,0xffb7cf];
   for(let i=0;i<N;i++){cc.set(pcols[i%4]);pc.set([cc.r,cc.g,cc.b],i*3)}
   g.setAttribute("color",new kernel.THREE.BufferAttribute(pc,3));}
  const petals=new kernel.THREE.Points(g,new kernel.THREE.PointsMaterial({size:.24,map:kernel.tex(kernel.petalC,false),transparent:true,opacity:.95,depthWrite:false,sizeAttenuation:true,vertexColors:true}));
  petals.frustumCulled=false;kernel.scene.add(petals);
  // 花粉光塵
  const N2=420,pos2=new Float32Array(N2*3),dat2=[];
  for(let i=0;i<N2;i++){dat2.push({x:kernel.rr(-40,40),y:kernel.rr(.3,4.5),z:kernel.rr(-40,40),ph:kernel.rr(0,kernel.TAU)});
    pos2.set([dat2[i].x,dat2[i].y,dat2[i].z],i*3)}
  const g2=new kernel.THREE.BufferGeometry();g2.setAttribute("position",new kernel.THREE.BufferAttribute(pos2,3));
  const pollen=new kernel.THREE.Points(g2,new kernel.THREE.PointsMaterial({size:.09,map:kernel.tex(kernel.softC,false),transparent:true,opacity:.75,color:0xffe6a8,depthWrite:false,blending:kernel.THREE.AdditiveBlending}));
  pollen.frustumCulled=false;kernel.scene.add(pollen);
  // 螢火蟲
  const N3=340,pos3=new Float32Array(N3*3),dat3=[];
  for(let i=0;i<N3;i++){const f=kernel.pick(kernel.FIELDS);
    dat3.push({x:f[0]+kernel.rr(-f[2],f[2]),z:f[1]+kernel.rr(-f[3],f[3]),y:kernel.rr(.5,2.6),ph:kernel.rr(0,kernel.TAU),sp:kernel.rr(.4,1.1)});
    if(i%4===0){dat3[i].x=kernel.rr(-16,16);dat3[i].z=kernel.rr(-90,30)}
    pos3.set([dat3[i].x,dat3[i].y,dat3[i].z],i*3)}
  const g3=new kernel.THREE.BufferGeometry();g3.setAttribute("position",new kernel.THREE.BufferAttribute(pos3,3));
  const fireflies=new kernel.THREE.Points(g3,new kernel.THREE.PointsMaterial({size:.17,map:kernel.tex(kernel.softC,false),transparent:true,opacity:0,color:0xc4f28a,depthWrite:false,blending:kernel.THREE.AdditiveBlending}));
  fireflies.frustumCulled=false;kernel.scene.add(fireflies);
  kernel.anim.petals={pts:petals,dat,pos};kernel.anim.pollen={pts:pollen,dat:dat2,pos:pos2};
  kernel.anim.fireflies={pts:fireflies,dat:dat3,pos:pos3};
  // 蝴蝶：左右翅 InstancedMesh
  const wingC=kernel.cnv(128,128,(g4,w,h)=>{g4.clearRect(0,0,w,h);
    const gr=g4.createRadialGradient(6,64,4,6,64,120);
    gr.addColorStop(0,"#fff3da");gr.addColorStop(.45,"#ffb7cf");gr.addColorStop(1,"#c44f8a");
    g4.fillStyle=gr;
    g4.beginPath();g4.moveTo(4,62);
    g4.quadraticCurveTo(30,2,86,6);g4.quadraticCurveTo(126,12,112,46);
    g4.quadraticCurveTo(100,68,66,66);
    g4.quadraticCurveTo(104,78,96,106);g4.quadraticCurveTo(84,128,44,112);
    g4.quadraticCurveTo(12,98,4,62);g4.fill();
    g4.strokeStyle="rgba(70,30,60,.85)";g4.lineWidth=4;g4.stroke();
    g4.fillStyle="rgba(255,255,255,.95)";
    for(const [x,y,r] of [[86,30,9],[58,44,6],[74,94,7],[102,52,5]]){g4.beginPath();g4.arc(x,y,r,0,7);g4.fill()}
    g4.fillStyle="#3a2438";
    for(const [x,y,r] of [[86,30,4],[74,94,3.4]]){g4.beginPath();g4.arc(x,y,r,0,7);g4.fill()}
  });
  const NB=42;
  const wingG=new kernel.THREE.PlaneGeometry(.42,.42);wingG.translate(.21,0,0);wingG.rotateX(-Math.PI/2);
  const wingM=new kernel.THREE.MeshStandardMaterial({map:kernel.tex(wingC,false),alphaTest:.4,side:kernel.THREE.DoubleSide,roughness:.7,emissive:0xffffff,emissiveIntensity:.14});
  wingM.emissiveMap=wingM.map;
  const wl=new kernel.THREE.InstancedMesh(wingG,wingM,NB), wr2=new kernel.THREE.InstancedMesh(wingG,wingM,NB);
  const bodyG=kernel.CAP(.028,.2).clone();bodyG.rotateX(Math.PI/2);
  const bodies=new kernel.THREE.InstancedMesh(bodyG,new kernel.THREE.MeshStandardMaterial({color:0x3a2c34,roughness:.8}),NB);
  for(const m of [wl,wr2,bodies]){m.instanceMatrix.setUsage(kernel.THREE.DynamicDrawUsage);m.frustumCulled=false;kernel.scene.add(m)}
  const c=new kernel.THREE.Color(),bcols=[0xffffff,0xc4d8ff,0xffe0a8,0xd8c4ff,0xffc4c4,0xb8ecd8];
  const bdat=[];
  for(let i=0;i<NB;i++){
    const f=i%3===0?null:kernel.pick(kernel.FIELDS);
    bdat.push({cx:f?f[0]:kernel.rr(-12,12),cz:f?f[1]:kernel.rr(-70,24),r:kernel.rr(3,11),h:kernel.rr(1,3.2),ph:kernel.rr(0,kernel.TAU),sp:kernel.rr(.14,.34)*(kernel.rng()>.5?1:-1),fl:kernel.rr(9,14)});
    wl.setColorAt(i,c.set(kernel.pick(bcols)));wr2.setColorAt(i,c);
  }
  kernel.anim.butterflies={wl,wr:wr2,bodies,dat:bdat};
  // 蜜蜂（小球 + 震翅感）
  const beeG=kernel.SPH(.07,9,7).clone();beeG.scale(1,.85,1.35);
  const bees=new kernel.THREE.InstancedMesh(beeG,new kernel.THREE.MeshStandardMaterial({color:0xe8b83c,roughness:.7}),26);
  bees.instanceMatrix.setUsage(kernel.THREE.DynamicDrawUsage);bees.frustumCulled=false;kernel.scene.add(bees);
  kernel.anim.bees={m:bees,dat:Array.from({length:26},()=>{const f=kernel.pick(kernel.FIELDS);
    return{cx:f[0]+kernel.rr(-6,6),cz:f[1]+kernel.rr(-5,5),r:kernel.rr(1.5,5),ph:kernel.rr(0,kernel.TAU),sp:kernel.rr(.7,1.5)}})};
  // 鳥群
  const birdG=(()=>{const items=[];
    for(const s of [-1,1]){const g5=new kernel.THREE.PlaneGeometry(1.5,.42,4,1);
      const p=g5.attributes.position;
      for(let i=0;i<p.count;i++){const t=Math.abs(p.getX(i))/.75;p.setY(i,p.getY(i)*(1-t*.7)-t*t*.12)}
      g5.translate(s*.78,0,0);items.push(kernel.prepGeo(g5,kernel.M(0,0,0,0,0,s*.16),0xffffff));}
    items.push(kernel.prepGeo(kernel.SPH(.15,9,7),kernel.M(0,0,0,0,0,0,.8,.8,2.1),0xffffff));
    return kernel.THREE.BufferGeometryUtils.mergeGeometries(items,false)})();
  const birds=new kernel.THREE.InstancedMesh(birdG,new kernel.THREE.MeshStandardMaterial({color:0x46566a,roughness:.9,side:kernel.THREE.DoubleSide}),17);
  birds.instanceMatrix.setUsage(kernel.THREE.DynamicDrawUsage);birds.frustumCulled=false;kernel.scene.add(birds);
  kernel.anim.birds={m:birds,dat:Array.from({length:17},(_,i)=>({off:i,ph:kernel.rr(0,kernel.TAU)}))};
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.makeParticles = makeParticles;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;
}
