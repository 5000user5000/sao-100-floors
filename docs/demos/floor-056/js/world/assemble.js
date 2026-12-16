/**
 * 第 56 層 帕尼村與巨樹古道 — 世界組裝
 * 職責：依序建造各區、木門掛載、遠距 LOD
 * 來源：原單檔 index.html 第 4634–4692 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：GATE_X, __yield, buildCanyon, buildCreatures, buildDoorLeaf, buildDummy, buildFortress, buildGate, buildNPCs, buildPalisade, buildSnake, buildStoryAndLife, buildTree, buildVillage, collideSeg, creatures, dog, flushBuckets, npcs, prep, scatterNature, scene, smallTree
 * 匯出（kernel 共享）：doorOpen, doorS, doorTarget, setActorLOD, updateDoorColliders
 */

let kernel;
let doorN, doorColliders;


function updateDoorColliders(){
  const a=kernel.doorS.rotation.y;
  const lx=3.62-3.62*Math.cos(a),lz=3.62*Math.sin(a);
  doorColliders.south.x1=kernel.GATE_X;doorColliders.south.z1=3.62;
  doorColliders.south.x2=kernel.GATE_X-lz;doorColliders.south.z2=lx;
}

/* Far LOD: one merged mesh per material instead of a dozen articulated
   parts. Full joint animation returns well before talking or fighting
   range, so the saving is invisible where the player can judge it. */
function attachFarLOD(a,root){
  root.updateMatrixWorld(true);
  const inv=new kernel.THREE.Matrix4().copy(root.matrixWorld).invert(),byMat=new Map();
  root.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh)return;
    const g=kernel.prep(o.geometry);
    g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    if(!byMat.has(o.material))byMat.set(o.material,[]);
    byMat.get(o.material).push(g);
  });
  const far=new kernel.THREE.Group();
  byMat.forEach((list,mat)=>{
    const m=new kernel.THREE.Mesh(kernel.THREE.BufferGeometryUtils.mergeGeometries(list,false),mat);
    m.castShadow=true;m.receiveShadow=true;far.add(m);
  });
  a._parts=root.children.slice();a._far=far;far.visible=false;root.add(far);
}

function setActorLOD(a,d,farD){
  if(!a._far)return;
  const far=d>farD;
  if(a._farOn===far)return;
  a._farOn=far;a._far.visible=far;
  a._parts.forEach(p=>p.visible=!far);
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.updateDoorColliders = updateDoorColliders;
  kernel.setActorLOD = setActorLOD;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ══════════ build the world ══════════ */
await kernel.__yield();

kernel.buildPalisade();
await kernel.__yield();
kernel.buildGate();
kernel.buildVillage();
await kernel.__yield();
kernel.buildTree();
await kernel.__yield();
kernel.buildFortress();
kernel.buildCanyon();

kernel.smallTree(-15,-15.5,1.05,.04);
kernel.smallTree(13,14.5,.9,-.05);
kernel.smallTree(24,-17.5,1.15,.03);

kernel.smallTree(-30,17,.85,.06);
kernel.smallTree(38,17,1.2,0);
kernel.smallTree(-16,-44,1.1,-.04);

kernel.buildStoryAndLife();

await kernel.__yield();

kernel.flushBuckets(kernel.scene,true);

kernel.scatterNature();

doorN = kernel.buildDoorLeaf(1);
kernel.doorS = kernel.buildDoorLeaf(-1);

(function(){ // hinges in gate-local space (+x south), then placed in the world
  const gate=new kernel.THREE.Group();gate.position.set(kernel.GATE_X,0,0);gate.rotation.y=-Math.PI/2;
  doorN.position.set(-3.62,0,0);   // north leaf extends +x, carries the bolt, stays shut
  kernel.doorS.position.set(3.62,0,0);    // south leaf extends -x, swings inward
  gate.add(doorN,kernel.doorS);kernel.scene.add(gate);
})();

kernel.doorOpen = 1;
kernel.doorTarget = 1;
     // south leaf starts ajar toward the canyon view
doorColliders = {
  north:kernel.collideSeg(kernel.GATE_X,-3.62,kernel.GATE_X,0,.19,{dynamic:true,y0:-.35,y1:6.38,kind:"door"}),
  south:kernel.collideSeg(kernel.GATE_X,3.62,kernel.GATE_X,0,.19,{dynamic:true,y0:-.35,y1:6.38,kind:"door"}),
};

kernel.doorS.rotation.y=-kernel.doorOpen*1.68;
kernel.updateDoorColliders();

await kernel.__yield();

kernel.buildSnake();
kernel.buildNPCs();
kernel.buildCreatures();
kernel.buildDummy();

kernel.npcs.forEach(n=>attachFarLOD(n,n.root));

kernel.creatures.forEach(c=>{if(c.type!=="youngsnake")attachFarLOD(c,c.root)});

attachFarLOD(kernel.dog.userData,kernel.dog);
}
