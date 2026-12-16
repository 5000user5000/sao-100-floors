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

/* Gemini 美術修正：松樹改 3 層交錯倒角錐群（截頂錐＝倒角）＋頂點噪點，
   取代交叉 alpha 卡片。單一幾何供 InstancedMesh 共用，420 株仍 1 draw call；
   每株約 340 三角面。頂點色在 #3D6B35（暗層）/#4E8040（亮層）間依噪點混合。 */
function pinePart(geo,cx,cy,cz,seed,colA,colB,noiseAmp){
  const p=geo.attributes.position,col=new Float32Array(p.count*3);
  const A=new kernel.THREE.Color(colA),B=new kernel.THREE.Color(colB),C=new kernel.THREE.Color();
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    // 位置雜湊噪點：同座標頂點位移一致，封閉幾何不裂縫
    const h=Math.sin((x+cx)*12.9898+(y+cy)*78.233+(z+cz)*37.719+seed*17.17)*43758.5453;
    const n=h-Math.floor(h),r=Math.hypot(x,z)||1;
    const d=(n-.5)*noiseAmp;
    p.setXYZ(i,x+x/r*d,y+(n-.5)*noiseAmp*.45,z+z/r*d);
    C.copy(A).lerp(B,Math.min(1,Math.max(0,n*.75+(y>0?.25:0))));
    col[i*3]=C.r;col[i*3+1]=C.g;col[i*3+2]=C.b;
  }
  geo.setAttribute("color",new kernel.THREE.BufferAttribute(col,3));
  geo.computeVertexNormals();
  return geo;
}
function pineGeometry(){
  const T=kernel.THREE,parts=[];
  // 樹幹：微傾斜的收分圓柱
  parts.push([pinePart(new T.CylinderGeometry(.15,.32,2.7,7,2),0,1.15,0,1,0x4c3826,0x6b4e33,.05),0,1.15,0,{rz:.03}]);
  // 3 層交錯：每層主截頂錐 + 3 顆外傾衛星錐，層間 ry 錯開
  const tiers=[
    {r:2.55,h:3.4,y:3.15,ry:0,   a:0x3d6b35,b:0x4e8040},
    {r:1.95,h:3.0,y:5.25,ry:.38, a:0x3d6b35,b:0x4e8040},
    {r:1.32,h:2.7,y:7.3, ry:.76, a:0x4e8040,b:0x3d6b35},
  ];
  tiers.forEach((t,ti)=>{
    parts.push([pinePart(new T.CylinderGeometry(t.r*.30,t.r,t.h,9,2),0,t.y,0,ti+2,t.a,t.b,t.r*.16),
      0,t.y,0,{ry:t.ry}]);
    for(let k=0;k<3;k++){
      const a=t.ry+k*(kernel.TAU/3)+.5,sx=Math.cos(a)*t.r*.58,sz=Math.sin(a)*t.r*.58;
      parts.push([pinePart(new T.CylinderGeometry(t.r*.16,t.r*.46,t.h*.62,7,1,true),sx,t.y-t.h*.16,sz,ti*3+k+5,t.a,t.b,t.r*.12),
        sx,t.y-t.h*.16,sz,{ry:a,rx:Math.sin(a)*.34,rz:-Math.cos(a)*.34}]);
    }
  });
  // 樹梢尖錐
  parts.push([pinePart(new T.ConeGeometry(.52,1.8,8,2),0,9.0,0,9,0x4e8040,0x3d6b35,.09),0,9.0,0,{ry:.4}]);
  return kernel.mergeList(parts);
}

/* Gemini 二包：草叢/花叢排除建築 footprint＋階梯外擴 1.0m。
   房屋室內深 4.9（interiors）、台階伸至 local z≈1.26，擴 1m → z<2.3；
   驛站深 6.4、門廊台階至 z≈2.5 → z<3.9。樓梯在 footprint 內一併排除。 */
function grassExcluded(x,z){
  const test=(bx,bz,ry,hw,front,back)=>{
    const c=Math.cos(ry),s=Math.sin(ry),dx=x-bx,dz=z-bz;
    const lx=dx*c-dz*s, lz=dx*s+dz*c;
    return Math.abs(lx)<hw+1.0 && lz<front && lz>-back-1.0;
  };
  for(const hs of kernel.HOUSES||[])
    if(test(hs[0],hs[1],hs[2],hs[3]/2,2.3,4.9))return true;
  const sh=kernel.EXP56&&kernel.EXP56.stationHall;
  if(sh&&test(sh.x,sh.z,sh.ry,sh.w/2,3.9,sh.d))return true;
  return false;
}
function scatterNature(){
  // pines on the slopes (3-tier beveled cone clusters, instanced)
  const pineGeo=pineGeometry();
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
    const v=.86+kernel.rng()*.2;C.setRGB(v,v,v);cols.push(C.clone())} // 灰階明度變化，不改頂點色色相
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
    if(grassExcluded(x,z))continue;
    gm.push(kernel.composeM(x,kernel.groundH(x,z),z,{ry:kernel.rr(0,kernel.TAU),s:kernel.rr(.7,1.6)}))}
  const grass=new kernel.THREE.InstancedMesh(grassGeo,kernel.MAT.grass,gm.length);
  gm.forEach((m,i)=>grass.setMatrixAt(i,m));
  grass.receiveShadow=true;kernel.scene.add(grass);
  // Gemini：花叢縮小 0.7x（原 scale .65–1.25 → .45–.88），3–5 株群聚靠牆角/井邊，
  // 空出中央步道（roadDist 淨空 2.1→2.6m，廣場中心半徑 7m 不種）
  const fm=[];guard=0;
  const flowerAnchors=[ // 井邊、屋牆角、柵欄邊（村內）+ 古道/驛站坡地
    [-13.4,11.2],[-6.8,11.4],[-13.8,5.0],[-16,19.5],[-3,22.5],[10,22.8],[15,18.5],
    [8,-22.5],[20,-20],[24,-5],[24,6],[-21,-14],[-20,-68],[-13,-46],[43,14],[58,-8],[-31,20],[24,20]];
  while(fm.length<360&&guard++<9000){
    const c=kernel.pick(flowerAnchors);
    const cx=c[0]+kernel.rr(-2.2,2.2),cz=c[1]+kernel.rr(-1.6,1.6);
    const cluster=3+Math.floor(kernel.rng()*3); // 每叢 3–5 株
    for(let k=0;k<cluster&&fm.length<360;k++){
      const x=cx+kernel.rr(-.55,.55),z=cz+kernel.rr(-.55,.55);
      if(roadDist(x,z)<2.6||kernel.groundH(x,z)>13||grassExcluded(x,z))continue;
      if(Math.hypot(x+11,z-1)<7)continue; // 廣場中央步道淨空
      fm.push(kernel.composeM(x,kernel.groundH(x,z),z,{ry:kernel.rr(0,kernel.TAU),s:kernel.rr(.45,.88)}));
    }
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
  kernel.grassExcluded = grassExcluded;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

ROAD_LINES = [
  [[40,2],[14,1],[-10,0],[-36,0],[-52,1],[-68,4],[-86,7],[-112,12],[-150,16]],
  [[-8,-3],[-10,-18],[-11,-35],[-15,-52],[-20,-66],[-24,-72],[-35,-78],[-37,-90],[-34,-106],[-31,-118],[-30,-125]],
  [[36,2],[52,1],[68,-3],[84,-9],[96,-13]]];
}
