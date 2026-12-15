/**
 * 第 56 層 帕尼村與巨樹古道 — 植被散佈
 * 職責：松樹、岩石、草叢、花、旗幟
 * 來源：原單檔 index.html 第 2107–2119 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：FORT, MAT, PLANE, TAU, TREE, closestSeg, collide, collideRock, composeM, fbm, flags, groundH, leafCards, mergeList, pick, rng, rockGeo, rr, scene, supportCircle
 * 匯出（kernel 共享）：scatterNature
 */

let kernel;
let ROAD_LINES;


function roadDist(x,z){
  let d=999;
  for(const line of ROAD_LINES)for(let i=0;i<line.length-1;i++){
    const q=kernel.closestSeg(x,z,line[i][0],line[i][1],line[i+1][0],line[i+1][1]);
    d=Math.min(d,Math.hypot(x-q.x,z-q.z));
  }
  return d;
}

function scatterNature(){
  // pines on the slopes (crossed painted cards)
  const pineGeo=kernel.mergeList([
    [kernel.PLANE(5.4,10),0,4.6,0,{}],[kernel.PLANE(5.4,10),0,4.6,0,{ry:Math.PI/2}],
    [kernel.PLANE(5.4,10),0,4.6,0,{ry:Math.PI/4}]]);
  const mats=[],cols=[],C=new kernel.THREE.Color();let guard=0;
  while(mats.length<420&&guard++<6000){
    const a=kernel.rr(0,kernel.TAU),r=42+Math.pow(kernel.rng(),.72)*150,x=Math.cos(a)*r,z=Math.sin(a)*r;
    const zc=4+7*Math.sin((x+40)*.018);
    if(x<-36&&Math.abs(z-zc)<15)continue;
    if(Math.hypot(x-kernel.TREE.x,z-kernel.TREE.z)<17||Math.hypot(x-kernel.FORT.x,z-kernel.FORT.z)<26)continue;
    if(roadDist(x,z)<5.2||Math.hypot(x-47,z-10)<13||Math.hypot(x+30,z+132)<23)continue;
    if(kernel.fbm(x*.02+30,z*.02)<.42)continue;
    const s=kernel.rr(.75,1.7);
    mats.push(kernel.composeM(x,kernel.groundH(x,z)-.3,z,{ry:kernel.rr(0,kernel.TAU),s:s,sy:s*kernel.rr(.9,1.25)}));
    kernel.collide(x,z,.34*s,{y1:kernel.groundH(x,z)+9*s,kind:"pine"});
    C.setHSL(.33+kernel.rng()*.04,.2,.62+kernel.rng()*.4);cols.push(C.clone())}
  const pines=new kernel.THREE.InstancedMesh(pineGeo,kernel.MAT.pine,mats.length);
  mats.forEach((m,i)=>{pines.setMatrixAt(i,m);pines.setColorAt(i,cols[i])});
  pines.castShadow=true;pines.receiveShadow=true;kernel.scene.add(pines);
  // boulders
  const boulderGeo=kernel.rockGeo(3.3,12,.46,.3);
  const bm=[];guard=0;
  while(bm.length<260&&guard++<3000){const a=kernel.rr(0,kernel.TAU),r=38+Math.pow(kernel.rng(),.8)*140;
    const x=Math.cos(a)*r,z=Math.sin(a)*r,zc=4+7*Math.sin((x+40)*.018);
    if(x<-36&&Math.abs(z-zc)<6)continue;
    if(roadDist(x,z)<3.4||Math.hypot(x-47,z-10)<11||Math.hypot(x+30,z+132)<19||
       Math.hypot(x-kernel.TREE.x,z-kernel.TREE.z)<15||Math.hypot(x-kernel.FORT.x,z-kernel.FORT.z)<24)continue;
    const s=kernel.rr(.35,1.9),gy=kernel.groundH(x,z);
    const o={ry:kernel.rr(0,kernel.TAU),rx:(kernel.rng()-.5)*.5,sx:s,sy:s*kernel.rr(.55,.9),sz:s*kernel.rr(.7,1.1)};
    bm.push(kernel.composeM(x,gy+s*.22,z,o));
    kernel.collideRock(boulderGeo,x,gy+s*.22,z,o,{y0:gy-1,y1:gy+s*1.08,kind:"boulder"});
    if(s>.95)kernel.supportCircle(x,z,.58*s,gy+s*1.08,{kind:"boulder"})}
  const boulders=new kernel.THREE.InstancedMesh(boulderGeo,kernel.MAT.rock,bm.length);
  bm.forEach((m,i)=>boulders.setMatrixAt(i,m));
  boulders.castShadow=boulders.receiveShadow=true;kernel.scene.add(boulders);
  // grass tufts
  const grassGeo=kernel.mergeList([[kernel.PLANE(1.15,.8),0,.36,0,{}],[kernel.PLANE(1.15,.8),0,.36,0,{ry:Math.PI/2}]]);
  const gm=[];guard=0;
  while(gm.length<1100&&guard++<9000){const a=kernel.rr(0,kernel.TAU),r=Math.pow(kernel.rng(),.62)*125;
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(Math.hypot(x+11,z-1)<14)continue;                                  // not on the cobbles
    if(Math.abs(z)<3.4&&x>-40&&x<70)continue;
    const zc=4+7*Math.sin((x+40)*.018);if(x<-36&&Math.abs(z-zc)<4.4)continue;
    if(kernel.groundH(x,z)>15)continue;
    gm.push(kernel.composeM(x,kernel.groundH(x,z),z,{ry:kernel.rr(0,kernel.TAU),s:kernel.rr(.7,1.6)}))}
  const grass=new kernel.THREE.InstancedMesh(grassGeo,kernel.MAT.grass,gm.length);
  gm.forEach((m,i)=>grass.setMatrixAt(i,m));
  grass.receiveShadow=true;kernel.scene.add(grass);
  // flower drifts around the well, houses, tree road and sheltered slopes
  const fm=[];guard=0;
  const flowerCentres=[[-13,12],[8,16],[-18,-13],[16,-15],[-20,-68],[-13,-46],[43,14],[58,-8],[-31,20],[24,20]];
  while(fm.length<360&&guard++<5000){
    const c=kernel.pick(flowerCentres),x=c[0]+kernel.rr(-8,8),z=c[1]+kernel.rr(-7,7);
    if(roadDist(x,z)<2.1||kernel.groundH(x,z)>13)continue;
    fm.push(kernel.composeM(x,kernel.groundH(x,z),z,{ry:kernel.rr(0,kernel.TAU),s:kernel.rr(.65,1.25)}));
  }
  const flowers=new kernel.THREE.InstancedMesh(grassGeo,kernel.MAT.flower,fm.length);
  fm.forEach((m,i)=>flowers.setMatrixAt(i,m));
  flowers.receiveShadow=true;kernel.scene.add(flowers);
  // leaf cards for the giant tree + village trees
  const leaves=new kernel.THREE.InstancedMesh(kernel.PLANE(1,1),kernel.MAT.leaf,kernel.leafCards.length);
  kernel.leafCards.forEach((c,i)=>{leaves.setMatrixAt(i,kernel.composeM(c.x,c.y,c.z,{ry:c.ry,rx:c.rx,s:c.s}));
    C.setHSL(.29+c.t*.06,.32,.55+c.t*.55);leaves.setColorAt(i,C)});
  leaves.castShadow=true;leaves.receiveShadow=true;kernel.scene.add(leaves);
  // animated guild flags
  kernel.flags.forEach(f=>{
    const g=new kernel.THREE.PlaneGeometry(3.0*f.s,1.65*f.s,16,8);
    g.translate(1.5*f.s,0,0);
    const m=new kernel.THREE.Mesh(g,kernel.MAT.banner);
    m.position.set(f.x,f.y,f.z);m.rotation.y=f.ry;m.castShadow=false;
    m.userData.base=g.attributes.position.array.slice();
    m.userData.s=f.s;kernel.scene.add(m);f.mesh=m});
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.scatterNature = scatterNature;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

ROAD_LINES = [
  [[40,2],[14,1],[-10,0],[-36,0],[-52,1],[-68,4],[-86,7],[-112,12],[-150,16]],
  [[-8,-3],[-10,-18],[-11,-35],[-15,-52],[-20,-66],[-24,-72],[-35,-78],[-37,-90],[-34,-106],[-31,-118],[-30,-125]],
  [[36,2],[52,1],[68,-3],[84,-9],[96,-13]]];
}
