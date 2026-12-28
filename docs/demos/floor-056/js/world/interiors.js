/**
 * 第 56 層 帕尼村與巨樹古道 — 可進入建築（世界大擴充）
 * 職責：9 間岩鑿屋室內、雲帆商隊驛站大廳（外觀+室內）、動態門扇與門碰撞、
 *       家具/壁爐/吊燈、室內燈光池、瞭望台警鐘、帳篷內裝。
 * 依賴（kernel 共享）：EXP56, HOUSES, MAT, P, RB, CYL, SPH, CONE, TOR, PLANE,
 *   archPlane, beam, bigGlowPts, clamp, collide, collideBox, collideSeg, damp,
 *   fireSrc, flushBuckets, glowPts, glowTexture, groundH, haloMaterialParams,
 *   houseDoorTrims, houseFacades, lanternHead, lathe, npcs, pop, push,
 *   put, scene, supportBox, supportRamp, tube, worldPt, Col, THREE, SFX
 * 匯出（kernel 共享）：buildings, buildInteriors, updateInteriors, buildingAt
 *
 * 設計：岩屋立面已在 village.js 開拱門洞、主岩體後移；本模組在岩體內建
 * 內牆襯裡（碰撞 kind:"house" 兼相機/遮擋判定，牆高含防翻牆）、地板支撐、
 * 天花支撐與家具。門扇為動態群組，碰撞段隨門扇角度即時更新，玩家/NPC
 * 靠近自動開門，互動可手動開關（hold 計時）。
 */

let kernel;
let interiorLights = [];

const ROLE_TINT = {home:0x7a4a3a, granary:0x8a6a3a, mason:0x5a4a38,
  gatekeeper:0x3d4a42, lodge:0x354a52, station:0x2e4a52};

function localToWorld(b, lx, lz){
  const c = Math.cos(b.ry), s = Math.sin(b.ry);
  return {x: b.x + lx*c + lz*s, z: b.z - lx*s + lz*c};
}
function worldToLocal(b, x, z){
  const c = Math.cos(b.ry), s = Math.sin(b.ry), dx = x-b.x, dz = z-b.z;
  return {x: dx*c - dz*s, z: dx*s + dz*c};
}
function wallSeg(b, ax, az, bx, bz, y1){
  const A = localToWorld(b, ax, az), B = localToWorld(b, bx, bz);
  return kernel.collideSeg(A.x, A.z, B.x, B.z, .17,
    {y0: b.floorY-1.2, y1: b.floorY+(y1||b.h+1.4), kind:"house"});
}
function furnBox(b, lx, lz, hx, hz, y1, kind){
  const p = localToWorld(b, lx, lz);
  return kernel.collideBox(p.x, p.z, hx, hz, b.ry,
    {y0: b.floorY-.2, y1: b.floorY+y1, kind: kind||"furniture", los:false});
}
/* 家具互動登記（systems/furniture.js）：local 座標+朝向向量轉世界 */
function regFurn(b, kind, lx, lz, dirx, dirz, name, opts){
  if(!kernel.addFurniture) return;
  const p = localToWorld(b, lx, lz);
  const c = Math.cos(b.ry), s = Math.sin(b.ry);
  const wx = dirx*c + dirz*s, wz = -dirx*s + dirz*c;
  kernel.addFurniture(kind, p.x, b.floorY, p.z, Math.atan2(wx, wz),
    name, opts||{});
}

/* ── 家具零件（local 座標，呼叫前已 push 建築變換）── */
function bed(lx, lz, ry, blanket, b){
  kernel.push(lx, 0, lz, {ry: ry||0});
  kernel.put("log", kernel.RB(1.15,.32,2.3,.04), 0,.28,0,{uv:1.1});
  kernel.put("fabric", kernel.RB(1.02,.16,2.1,.05), 0,.5,.02,{col:blanket||0x7a4a3a});
  kernel.put("fabric", kernel.RB(.72,.14,.5,.05), 0,.56,-.78,{col:0xe8dcc2});
  kernel.put("log", kernel.RB(1.15,.95,.1,.03), 0,.62,-1.16,{uv:1.1});
  kernel.pop();
  if(b) regFurn(b, "bed", lx, lz, Math.sin(ry||0), Math.cos(ry||0),
    b.name+"的床", {topY:b.floorY+.58});
}
function tableSet(lx, lz, ry, w, b){
  w = w||1.9;
  kernel.push(lx, 0, lz, {ry: ry||0});
  for(let i=0;i<4;i++) kernel.put("interiorWood", kernel.RB(w,.09,.34,.015), 0,.78,-.52+i*.35,{uv:1.2});
  [[-w/2+.15,-.5],[w/2-.15,-.5],[-w/2+.15,.5],[w/2-.15,.5]].forEach(p=>
    kernel.put("log", kernel.CYL(.055,.07,.78,8), p[0],.39,p[1]));
  [-1,1].forEach(s=>{
    kernel.put("wood", kernel.RB(.46,.07,.44,.02), s*(w/2+.42),.47,0,{uv:1});
    kernel.put("log", kernel.RB(.46,.62,.06,.015), s*(w/2+.62),.82,0);
    [[-.18,-.16],[.18,-.16],[-.18,.16],[.18,.16]].forEach(o=>
      kernel.put("log", kernel.CYL(.03,.035,.47,7), s*(w/2+.42)+o[0],.23,o[1]));
  });
  kernel.pop();
  if(b) [-1,1].forEach(s=>regFurn(b, "chair",
    lx + s*(w/2+.42)*Math.cos(ry||0), lz - s*(w/2+.42)*Math.sin(ry||0),
    -s*Math.cos(ry||0), s*Math.sin(ry||0), b.name+"的椅子", {seatY:.52}));
}
function shelf(lx, lz, ry, seed, b){
  kernel.push(lx, 0, lz, {ry: ry||0});
  [-.72,.72].forEach(px=>kernel.put("log", kernel.RB(.09,2.05,.34,.02), px,1.02,0));
  const cols=[0xb8543f,0x2e4a52,0xc8a468,0x354f36,0x6d3f46,0xd8c9a4,0x24466b];
  for(let r=0;r<4;r++){
    kernel.put("wood", kernel.RB(1.55,.07,.36,.015), 0,.32+r*.5,0,{uv:1.1});
    let bx=-.64;
    for(let i=0;i<7;i++){
      const bw=.1+((seed+i*3+r*7)%5)*.022, bh=.3+((seed+i+r)%4)*.045;
      kernel.put("fabric", kernel.RB(bw,bh,.24,.008), bx+bw/2,.36+r*.5+bh/2,0,
        {col:cols[(seed+i+r*2)%cols.length], rz: i===6?.16:0});
      bx+=bw+.035;
    }
  }
  kernel.pop();
  if(b) regFurn(b, "cabinet", lx + Math.sin(ry||0)*.45,
    lz + Math.cos(ry||0)*.45, Math.sin(ry||0), Math.cos(ry||0),
    b.name+"的書櫃", {desc:"書脊與瓶罐排得整齊，夾著幾張手寫的備忘紙條。"});
}
function fireplace(b, lx, lz, ry){
  kernel.push(lx, 0, lz, {ry: ry||0});
  kernel.put("stone", kernel.RB(1.7,2.5,.62,.09), 0,1.25,-.1,{uv:1.7});
  kernel.put("dark", kernel.archPlane(1.0,1.25), 0,.08,.24);
  kernel.put("stone", kernel.RB(1.95,.16,.8,.04), 0,1.62,.02,{uv:1.4});
  kernel.put("stone", kernel.RB(2.0,.12,1.05,.03), 0,.06,.42,{uv:1.4});
  for(let i=0;i<5;i++)
    kernel.put("log", kernel.CYL(.055,.07,.78,7), (i-2)*.13,.24,.3,{rz:1.25+(i%3)*.14, ry:i*.7});
  const fp = kernel.worldPt(0,.42,.34);
  kernel.fireSrc.push({p:fp, s:.82}); kernel.bigGlowPts.push(fp);
  kernel.lanternHead(-.62,1.95,.28,.78); kernel.lanternHead(.62,1.95,.28,.78);
  kernel.pop();
  furnBox(b, lx, lz, .92, .48, 2.5, "fireplace");
}
function barrelLocal(b, lx, lz, s){
  s = s||1;
  kernel.push(lx, 0, lz, {s:s});
  kernel.put("wood", kernel.lathe([[.30,0],[.37,.14],[.40,.45],[.37,.78],[.30,.92]],14), 0,0,0,{uvx:3,uv:1});
  [.16,.5,.8].forEach(y=>kernel.put("iron", kernel.TOR(y===.5?.405:.375,.026), 0,y,0,{rx:Math.PI/2}));
  kernel.pop();
  const p = localToWorld(b, lx, lz);
  kernel.collide(p.x, p.z, .42*s, {y0:b.floorY-.2, y1:b.floorY+.95*s, kind:"barrel", los:false});
}
function sackLocal(b, lx, lz, s){
  s = s||1;
  kernel.put("rope", kernel.SPH(.42,12,9), lx,.32*s,lz,{sx:s,sy:.82*s,sz:.92*s,uv:1.6});
  kernel.put("rope", kernel.CYL(.09*s,.15*s,.2*s,8), lx,.72*s,lz);
  const p = localToWorld(b, lx, lz);
  kernel.collide(p.x, p.z, .4*s, {y0:b.floorY-.2, y1:b.floorY+.75*s, kind:"sack", los:false});
}
function crateLocal(b, lx, lz, s, ry, y){
  s = s||1; y = y||0;
  kernel.push(lx, y, lz, {ry: ry||0, s:s});
  kernel.put("wood", kernel.RB(.86,.72,.86,.02), 0,.36,0,{uv:1});
  [[0,.72,.44],[0,.05,.44],[0,.72,-.44],[0,.05,-.44]].forEach(p=>
    kernel.put("log", kernel.RB(.94,.1,.06,.015), p[0],p[1],p[2]));
  kernel.put("log", kernel.RB(.1,.86,.05,.015), 0,.38,.45,{rz:.72});
  kernel.pop();
  if(y===0) furnBox(b, lx, lz, .47*s, .47*s, .78*s, "crate");
}
function rug(lx, lz, w, d, col){
  kernel.put("fabric", kernel.PLANE(w,d), lx,.085,lz,{rx:-Math.PI/2, col:col});
  kernel.put("fabric", kernel.PLANE(w*.82,d*.8), lx,.095,lz,{rx:-Math.PI/2, col:0xc48f5e}); // 室內淺木色地毯芯
}

/* 牆面/門淡出——玩家在室內、相機在牆外時淡到 0.15，過肩鏡頭不被牆擋。
   淡出根可以是單一 mesh 或整個 Group（門扇群組含鐵釘/門環、門框柱）：
   applyFadeOpacity 一律 traverse 所有子 mesh 同步 opacity，材質先克隆
   （共用 MAT 不能被單棟淡出污染），陣列材質逐一處理。 */
export const FADE_OPACITY = 0.15;
export function applyFadeOpacity(root, op){
  if(!root) return 0;
  let count = 0;
  const visit = o=>{
    if(!o || !o.material) return;
    if(!o.userData) o.userData = {};
    if(!o.userData._fadeMatCloned){
      o.material = Array.isArray(o.material)
        ? o.material.map(m=>m.clone()) : o.material.clone();
      o.userData._fadeMatCloned = true;
    }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for(const m of mats){
      if(op >= .99){
        if(m.transparent || m.opacity !== 1){
          m.transparent = false; m.opacity = 1; m.depthWrite = true;
          m.needsUpdate = true;
        }
      }else{
        if(!m.transparent){ m.transparent = true; m.needsUpdate = true; }
        m.opacity = op;
        m.depthWrite = op > .6;
      }
    }
    count++;
  };
  if(typeof root.traverse === "function") root.traverse(visit);
  else visit(root);
  root.visible = op > .03;
  return count;
}
function registerFade(b, root){
  if(root) (b.fadeMeshes = b.fadeMeshes || []).push(root);
  return root;
}
function fadeMesh(b, matKey, pieces){
  const geos = pieces.map(([geo,x,y,z,o])=>{
    const g = kernel.prep(geo, o||{});
    g.applyMatrix4(kernel.M4.clone().multiply(kernel.composeM(x,y,z,o||{})));
    return g;
  });
  const m = new kernel.THREE.Mesh(
    kernel.THREE.BufferGeometryUtils.mergeGeometries(geos,false),
    kernel.MAT[matKey].clone());
  m.castShadow = true; m.receiveShadow = true;
  kernel.scene.add(m);
  return registerFade(b, m);
}
export function shellFadeTarget(b, px, pz, cx, cz){
  const p = worldToLocal(b, px, pz), c = worldToLocal(b, cx, cz);
  const pIn = Math.abs(p.x) < b.w/2 && p.z < .45 && p.z > -b.d-.3;
  const cIn = Math.abs(c.x) < b.w/2+.2 && c.z < .65 && c.z > -b.d-.5;
  return (pIn && !cIn) ? FADE_OPACITY : 1;
}

/* ── 室內殼：地板/內牆/天花/窗光/吊燈 ── */
function buildShell(b){
  const hw = b.w/2, hd = b.d;           // local: 前牆 z=0，室內往 -z 深 hd
  kernel.push(b.x, b.floorY, b.z, {ry:b.ry});
  // 地板木板 + 支撐
  for(let i=0;i<Math.floor(b.d/.62);i++)
    kernel.put("interiorWood", kernel.RB(b.w-.7,.09,.58,.015), 0,.03,-.35-i*.62,{uvx:3.2,uv:1});
  const fc = localToWorld(b, 0, -hd/2);
  kernel.supportBox(fc.x, fc.z, hw-.2, hd/2+.25, b.ry, b.floorY+.08, {kind:"interiorfloor", thick:.16});
  // 天花 + 樑 + 支撐（跳躍撞頂、屋頂不可穿入）；閣樓挑高（見 buildLoft）
  const wallH = b.kind==="station" ? 4.9 : 5.35;
  if(b.kind!=="station"){
    kernel.put("interiorDark", kernel.RB(b.w-.5,.14,hd+.3,.03), 0,5.42,-hd/2,{uvx:3,uvy:2,uv:1});
    kernel.supportBox(fc.x, fc.z, hw-.2, hd/2+.25, b.ry, b.floorY+5.5, {kind:"roof", thick:.18});
  }else{
    // 驛站雙坡屋頂下只封中央屋脊支撐，不讓天花板戳出屋面
    kernel.supportBox(fc.x, fc.z, hw-.2, 1.1, b.ry, b.floorY+5.3, {kind:"roof", thick:.18});
  }
  for(let i=0;i<4;i++)
    kernel.put("log", kernel.CYL(.09,.11,b.w-.6,9), 0,3.28,-.7-i*(hd-1.2)/3,{rz:Math.PI/2});
  // 內牆襯裡（挑高至閣樓天花；碰撞牆段更高防翻牆）
  const wallMat = b.kind==="station" ? "wood" : "chisel";
  const dx = b.doorLx, gap = .78;
  const frontH = b.kind==="station" ? 3.9 : wallH;
  const leftW = (dx-gap)-(-hw+.3), rightW = (hw-.3)-(dx+gap);
  const wallPieces = [ // UV repeat 依牆寬/高（wallUV）
    [kernel.RB(b.w-.6,wallH,.22,.04), 0,wallH/2,-hd, kernel.wallUV(b.w-.6,wallH)],
    [kernel.RB(.22,wallH,hd,.04), -(hw-.42),wallH/2,-hd/2, kernel.wallUV(hd,wallH)],
    [kernel.RB(.22,wallH,hd,.04), (hw-.42),wallH/2,-hd/2, kernel.wallUV(hd,wallH)],
    [kernel.RB(gap*2+.2,frontH-2.81,.22,.04), dx,(frontH+2.81)/2,-.32, kernel.wallUV(gap*2+.2,frontH-2.81)],
  ];
  if(leftW>.1) wallPieces.push([kernel.RB(leftW,frontH,.22,.04), -hw+.3+leftW/2,frontH/2,-.32, kernel.wallUV(leftW,frontH)]);
  if(rightW>.1) wallPieces.push([kernel.RB(rightW,frontH,.22,.04), dx+gap+rightW/2,frontH/2,-.32, kernel.wallUV(rightW,frontH)]);
  fadeMesh(b, wallMat, wallPieces);
  // 室內窗光（對應外牆窗，暖光拱窗 + 窗框）
  [-hw*.52, hw*.52].forEach((wx,i)=>{
    if(Math.abs(wx-dx)<1.3) return;
    kernel.put("window", kernel.archPlane(.82,1.35), wx,1.25,-.44,{ry:Math.PI});
    kernel.put("log", kernel.RB(.07,1.3,.06,.01), wx,1.9,-.47);
    kernel.put("log", kernel.RB(.86,.07,.06,.01), wx,1.92,-.47);
    kernel.glowPts.push(kernel.worldPt(wx,1.95,-.7));
  });
  // 吊燈兩盞
  [-hd*.32,-hd*.72].forEach(lz=>{
    kernel.put("iron", kernel.CYL(.018,.018,.62,6), 0,3.1,lz);
    kernel.lanternHead(0,2.72,lz,.95);
  });
  // 閣樓後牆圓窗光
  kernel.put("window", new kernel.THREE.CircleGeometry(.46,20), 0,4.05,-hd+.14);
  kernel.put("log", kernel.TOR(.46,.05), 0,4.05,-hd+.16);
  kernel.glowPts.push(kernel.worldPt(0,4.05,-hd+.5));
  if(kernel.buildLoft) kernel.buildLoft(b);
  // 門口橫幅（角色色）+ 門牌燈
  kernel.put("fabric", kernel.PLANE(1.7,.52), dx,3.28,.34,{col:ROLE_TINT[b.kind]||0x7a4a3a});
  kernel.put("brass", kernel.SPH(.07,9,7), dx,3.28,.4);
  kernel.pop();
  // 碰撞牆段
  wallSeg(b, -hw+.3,-hd, hw-.3,-hd);
  wallSeg(b, -hw+.42,0, -hw+.42,-hd);
  wallSeg(b,  hw-.42,0,  hw-.42,-hd);
  wallSeg(b, -hw+.3,-.32, dx-gap,-.32);
  wallSeg(b, dx+gap,-.32, hw-.3,-.32);
  // 外牆面兩側封口（立面邊緣到內牆，避免鑽進岩體縫）
  wallSeg(b, -hw+.42,.45, -hw+.42,-.32);
  wallSeg(b,  hw-.42,.45,  hw-.42,-.32);
}


/* ── 各角色家具 ── */
function furnish(b, idx){
  const hw = b.w/2, hd = b.d;
  kernel.push(b.x, b.floorY, b.z, {ry:b.ry});
  rug(0, -hd*.52, Math.min(3.6,b.w-2.4), 2.5, ROLE_TINT[b.kind]||0x7a4a3a);
  if(b.kind==="granary"){
    // 糧袋列、箱堆、秤、帳桌
    // 糧袋列避開門心通道（doorLx=-1.5，袋列在 -2.55 與 -0.55 兩側）
    for(let i=0;i<4;i++){ sackLocal(b, -2.55, -1.1-i*.92, 1.12); sackLocal(b, -.55, -1.5-i*.92, .95); }
    crateLocal(b, hw-2.35,-1.2,1.05,.2); crateLocal(b, hw-2.3,-1.25,.85,.7,.8);
    crateLocal(b, hw-2.4,-2.5,1,-.15); barrelLocal(b, hw-1.1,-3.7,1); barrelLocal(b, hw-2,-3.9,.9);
    tableSet(.4,-hd+.95,0,1.7,b); furnBox(b,.4,-hd+.95,.95,.62,.85);
    kernel.put("brass", kernel.CYL(.04,.05,1.5,8), -1.7,.75,-hd+1.1);
    kernel.put("brass", kernel.CYL(.55,.4,.1,14), -1.7,1.52,-hd+1.1);
    kernel.put("iron", kernel.RB(1.15,.05,.05,.01), -1.7,1.78,-hd+1.1);
    shelf(hw-1.0,-hd+.42,0,idx*3+1,b); furnBox(b,hw-1.0,-hd+.42,.82,.26,2.1);
    regFurn(b,"item",-1.7,-hd+1.1,0,1,"糧倉秤",{desc:"秤盤還沾著穀粉，帳本上的數字工整得像刻的。"});
  }else if(b.kind==="mason"){
    // 石像坯（動態三階段，minigames 驅動）+ 工作台 + 石料 + 工具架
    const statue = new kernel.THREE.Group();
    const sp = localToWorld(b, -1.55, -hd+1.55);
    statue.position.set(sp.x, b.floorY, sp.z); statue.rotation.y = b.ry+.5;
    const stages = [];
    const mkStage = (build)=>{
      const c = new kernel.Col(); build(c);
      const m = c.mesh(); m.castShadow = true; statue.add(m); stages.push(m); return m;
    };
    mkStage(c=>{ c.put(kernel.RB(1.05,1.9,.95,.1),0x8d97a1,0,1.28,0,{});
      c.put(kernel.RB(1.25,.36,1.1,.05),0x6d7680,0,.18,0,{}); });
    mkStage(c=>{ c.put(kernel.RB(1.25,.36,1.1,.05),0x6d7680,0,.18,0,{});
      c.put(kernel.CYL(.34,.48,1.15,12),0x9aa4ae,0,.94,0,{});
      c.put(kernel.SPH(.34,14,11),0xaab4be,0,1.82,0,{sy:1.12});
      c.put(kernel.CYL(.11,.13,.85,9),0x9aa4ae,.52,1.18,.1,{rz:-.5}); });
    mkStage(c=>{ c.put(kernel.RB(1.25,.36,1.1,.05),0x6d7680,0,.18,0,{});
      c.put(kernel.CYL(.3,.46,1.2,14),0xb4bcc4,0,.96,0,{});
      c.put(kernel.SPH(.31,16,12),0xc2cad2,0,1.86,0,{sy:1.14});
      c.put(kernel.CONE(.3,.42,12),0x8d97a1,0,2.28,0,{});
      c.put(kernel.CYL(.1,.12,.9,9),0xb4bcc4,.5,1.24,.14,{rz:-.62});
      c.put(kernel.CYL(.1,.12,.8,9),0xb4bcc4,-.48,1.16,.1,{rz:.45});
      c.put(kernel.TOR(.3,.045),0xc8a468,0,1.52,.3,{rx:.5}); });
    stages[1].visible = stages[2].visible = false;
    kernel.scene.add(statue);
    kernel.masonStatue = {group:statue, stages:stages, stage:0, x:sp.x, z:sp.z, y:b.floorY};
    furnBox(b,-1.55,-hd+1.55,.68,.62,2.3,"statue");
    tableSet(1.35,-hd+1.05,0,2.1,b); furnBox(b,1.35,-hd+1.05,1.12,.62,.85);
    for(let i=0;i<4;i++)
      kernel.put("stone", kernel.RB(.72,.5,.55,.06), hw-2.25,.25+i*.02,-1.1-i*.78,{ry:i*.24,uv:1.4});
    furnBox(b,hw-2.25,-2.3,.5,1.75,.6,"stoneblock");
    shelf(-hw+1.0,-hd+.42,0,idx*5+2,b); furnBox(b,-hw+1.0,-hd+.42,.82,.26,2.1);
    barrelLocal(b, hw-.95,-1.0,.92);
    /* Gemini 二包夜間差異：石匠爐——白天餘燼亮、夜間熄爐（灰蓋+微光，updateInteriors 切換） */
    {const fp = localToWorld(b, hw-1.15, -hd+.85);
     kernel.push(hw-1.15, 0, -hd+.85, {});
     kernel.put("stone", kernel.CYL(.62,.78,.85,13), 0,.42,0,kernel.wallUV(3.9,.85));
     kernel.put("dark", kernel.CYL(.5,.5,.1,13), 0,.86,0);
     kernel.put("iron", kernel.TOR(.55,.05), 0,.9,0,{rx:Math.PI/2});
     kernel.pop();
     const emberMat = new kernel.THREE.MeshStandardMaterial({color:0x3a2018,
       emissive:0xff7a2a, emissiveIntensity:1.35, roughness:.9});
     const ember = new kernel.THREE.Mesh(kernel.SPH(.42,13,9), emberMat);
     ember.scale.y = .38; ember.position.set(fp.x, b.floorY+.9, fp.z);
     kernel.scene.add(ember);
     const ash = new kernel.THREE.Mesh(kernel.SPH(.46,13,9),
       new kernel.THREE.MeshStandardMaterial({color:0x8a857c, roughness:1}));
     ash.scale.y = .3; ash.position.set(fp.x, b.floorY+.94, fp.z); ash.visible = false;
     kernel.scene.add(ash);
     kernel.masonForge = {emberMat:emberMat, ash:ash, x:fp.x, z:fp.z};
     furnBox(b, hw-1.15, -hd+.85, .68, .68, 1.0, "forge");}
    // 工具架：鑿子鎚子
    kernel.push(-hw+.62,0,-2.4,{ry:Math.PI/2});
    kernel.put("log", kernel.RB(1.7,1.5,.08,.02), 0,1.35,0);
    for(let i=0;i<5;i++){
      kernel.put("iron", kernel.CYL(.02,.03,.62,7), -.62+i*.31,1.42,.1,{rz:.12});
      kernel.put("log", kernel.CYL(.025,.03,.4,7), -.62+i*.31,1.05,.1);
    }
    kernel.pop();
  }else if(b.kind==="gatekeeper"){
    fireplace(b, -hw+1.15, -hd+.55, 0);
    bed(hw-1.05, -hd+1.45, 0, 0x3d4a42, b); furnBox(b,hw-1.05,-hd+1.45,.62,1.2,.72,"bed");
    tableSet(.2,-2.3,0,1.8,b); furnBox(b,.2,-2.3,.98,.62,.85);
    shelf(hw-1.0,-1.15,Math.PI/2,idx*7+3,b); furnBox(b,hw-.55,-1.15,.3,.82,2.1);
    // 搖椅 + 狗窩 + 故事地毯邊的木凳
    kernel.push(-1.15,0,-2.5,{ry:.6});
    kernel.put("wood", kernel.RB(.62,.07,.58,.02), 0,.46,0);
    kernel.put("wood", kernel.RB(.62,.85,.07,.02), 0,.95,-.3,{rx:-.16});
    [-.26,.26].forEach(px=>kernel.put("log", kernel.tube([[px,.06,-.5],[px,0,0],[px,.06,.5]],.035,10,6),0,0,0));
    kernel.pop(); furnBox(b,-1.15,-2.5,.42,.42,.9,"chair");
    regFurn(b,"chair",-1.15,-2.5,Math.sin(.6),Math.cos(.6),"守門人的搖椅",{seatY:.52});
    kernel.put("fabric", kernel.CYL(.52,.58,.2,14), 1.5,.16,-1.35,{col:0x6d4a2c});
    kernel.put("fabric", kernel.CYL(.4,.44,.14,14), 1.5,.3,-1.35,{col:0xd8c9a4});
    barrelLocal(b,-.9,-3.8,.9);
    regFurn(b,"item",1.5,-1.35,0,1,"狗窩旁的舊鈴鐺",{desc:"鈴鐺擦得很亮，守門人每天都會摸一摸。"});
  }else if(b.kind==="lodge"){
    bed(-hw+1.05,-hd+1.45,0,0x354a52,b); furnBox(b,-hw+1.05,-hd+1.45,.62,1.2,.72,"bed");
    bed(hw-1.05,-hd+1.45,0,0xb8543f,b); furnBox(b,hw-1.05,-hd+1.45,.62,1.2,.72,"bed");
    tableSet(.55,-2.82,0,2.4,b); furnBox(b,.55,-2.82,1.28,.62,.85);
    kernel.put("fabric", kernel.PLANE(1.7,1.0), .55,.84,-2.82,{rx:-Math.PI/2,col:0xd8c9a4});
    shelf(0,-hd+.42,0,idx*3+4,b); furnBox(b,0,-hd+.42,.82,.26,2.1);
    barrelLocal(b,hw-1.0,-2.6,.95); crateLocal(b,hw-1.05,-1.15,.95,.3);
  }else if(b.kind==="station"){
    // 櫃台、委託板、貨架、床位、壁爐、地圖桌
    kernel.push(0,0,-hd+1.25,{});
    for(let i=0;i<5;i++) kernel.put("wood", kernel.RB(4.6,.13,.3,.015), 0,1.06,-.55+i*.3,{uv:1.3});
    kernel.put("woodDark", kernel.RB(4.6,.95,.14,.02), 0,.52,.62,{uvx:3,uv:1});
    [-2.1,2.1].forEach(px=>kernel.put("log", kernel.RB(.16,1.06,1.25,.02), px,.53,0));
    kernel.put("brass", kernel.SPH(.09,10,8), -1.6,1.22,.2);
    kernel.put("fabric", kernel.RB(.5,.06,.36,.01), .8,1.16,.1,{col:0xd8c9a4,ry:.2});
    kernel.pop(); furnBox(b,0,-hd+1.25,2.35,.72,1.18,"counter");
    // 委託公告板（後牆）
    kernel.put("wood", kernel.RB(2.9,1.65,.1,.025), -2.6,1.95,-hd+.3,{uv:1.3});
    for(let i=0;i<8;i++)
      kernel.put("rope", kernel.PLANE(.42,.56), -3.75+(i%4)*.76,2.28-Math.floor(i/4)*.72,-hd+.38,{rz:(i%3-1)*.09});
    shelf(2.9,-hd+.42,0,9,b); furnBox(b,2.9,-hd+.42,.82,.26,2.1);
    // 左側讓給閣樓樓梯，床位移到閣樓床卷
    bed(hw-1.05,-1.7,-Math.PI/2,0xc8a468,b); furnBox(b,hw-1.25,-1.7,1.2,.62,.72,"bed");
    fireplace(b, hw-1.15, -hd+.55, 0);
    tableSet(0,-2.9,0,2.0,b); furnBox(b,0,-2.9,1.08,.62,.85);
    /* Gemini 二包夜間差異：驛站旅人圍茶——茶壺/茶杯常設，蒸氣夜間才顯（updateInteriors） */
    {const tp = localToWorld(b, 0, -2.9);
     const tea = new kernel.THREE.Group();
     tea.position.set(tp.x, b.floorY+.84, tp.z); tea.rotation.y = b.ry;
     const tc = new kernel.Col();
     tc.put(kernel.SPH(.17,14,11), 0x2e4a52, 0,.13,0,{sy:.82});
     tc.put(kernel.CYL(.05,.07,.09,9), 0xb08a4a, 0,.28,0,{});
     tc.put(kernel.tube([[.14,.16,0],[.26,.22,0],[.32,.3,0]],.032,8,6), 0x2e4a52, 0,0,0,{});
     tc.put(kernel.TOR(.1,.022), 0x2e4a52, -.2,.16,0,{});
     [[-.55,.25],[.55,.25],[-.55,-.28],[.55,-.28]].forEach(p=>{
       tc.put(kernel.CYL(.075,.055,.09,10), 0xe8dcc2, p[0],.045,p[1],{});
       tc.put(kernel.CYL(.062,.062,.015,10), 0xc48f5e, p[0],.085,p[1],{});
     });
     const tm = tc.mesh(); tm.castShadow = true; tea.add(tm);
     for(let i=0;i<3;i++){
       const sp = new kernel.THREE.Sprite(new kernel.THREE.SpriteMaterial(Object.assign(
         kernel.haloMaterialParams(kernel.glowTexture(), .32, kernel.THREE),
         {color:0xffe9c8})));
       sp.position.set((i-1)*.14,.55+i*.22,(i%2)*.1-.05); sp.scale.set(.5,.7,1);
       tea.add(sp);
     }
     tea.visible = false; kernel.scene.add(tea);
     kernel.stationTea = tea;}
    regFurn(b,"item",0,-2.9,0,1,"驛站茶桌",{desc:"茶壺還溫著，杯緣留著商隊的路線記號。"});
    crateLocal(b,-hw+1.0,-hd+.85,1,.2); crateLocal(b,-hw+1.05,-hd+.8,.8,.8,.78);
    barrelLocal(b,hw-1.0,-3.4,.95);
  }else{ // home variants
    const flip = idx%2 ? 1 : -1;
    fireplace(b, flip*(hw-1.15), -hd+.55, 0);
    bed(-flip*(hw-1.05), -hd+1.45, 0, [0x7a4a3a,0x6d3f46,0x40584a,0x354f36][idx%4], b);
    furnBox(b,-flip*(hw-1.05),-hd+1.45,.62,1.2,.72,"bed");
    tableSet(flip*.5,-2.35,0,1.8,b); furnBox(b,flip*.5,-2.35,.98,.62,.85);
    shelf(-flip*(hw-1.0),-1.2,Math.PI/2,idx*11+1); furnBox(b,-flip*(hw-.55),-1.2,.3,.82,2.1);
    barrelLocal(b, flip*(hw-1.0), -3.85, .9);
    if(idx%3===0) crateLocal(b, -flip*(hw-1.05), -3.1, .92, .35);
    if(idx%3===1) sackLocal(b, flip*(hw-1.9), -1.2, 1);
    // 牆上掛毯 + 花瓶
    kernel.put("fabric", kernel.PLANE(1.25,1.7), -flip*1.6,1.95,-hd+.16,{ry:0,col:ROLE_TINT.home});
    kernel.put("brass", kernel.lathe([[.02,0],[.13,.03],[.16,.2],[.08,.34]],11), flip*.5,.83,-2.35);
    regFurn(b,"item",flip*.5,-2.35,0,1,b.name+"的桌上花瓶",{desc:"插著山坡上的野花，水換得很勤。"});
  }
  kernel.pop();
}

/* ── 動態門扇 ── */
function buildDoor(b){
  const hingeL = {x:b.doorLx-.72, z:.1};
  const hinge = localToWorld(b, hingeL.x, hingeL.z);
  const g = new kernel.THREE.Group();
  g.position.set(hinge.x, b.floorY, hinge.z);
  const c = new kernel.Col();
  for(let i=0;i<4;i++){
    const hh = 2.86-Math.abs(i-1.5)*.14;
    c.put(kernel.RB(.35,hh,.09,.015), [0x6d4a2c,0x7a5230,0x654628,0x75502e][i], .19+i*.36, hh/2+.04, 0,{});
  }
  [.55,1.5,2.42].forEach(y=>{
    c.put(kernel.RB(1.42,.17,.05,.01), 0x3a4148, .72,y,.07,{});
    for(let i=0;i<5;i++) c.put(kernel.SPH(.045,8,6), 0x8d97a1, .16+i*.29,y,.11,{sz:.6});
  });
  c.put(kernel.TOR(.15,.028), 0xb08a4a, 1.24,1.42,.13,{rx:.18});
  c.put(kernel.SPH(.06,9,7), 0xb08a4a, 1.24,1.6,.09,{});
  const mesh = c.mesh(); mesh.castShadow = true; mesh.receiveShadow = true;
  g.add(mesh); kernel.scene.add(g);
  registerFade(b, g); // 整扇門（含鐵釘/門環子 mesh）隨牆面淡出
  const end = localToWorld(b, hingeL.x+1.44, hingeL.z);
  const collider = kernel.collideSeg(hinge.x, hinge.z, end.x, end.z, .1,
    {dynamic:true, y0:b.floorY-.3, y1:b.floorY+2.95, kind:"door", los:false});
  b.door = {group:g, hinge:hinge, collider:collider, open:0, target:0, holdT:0, holdOpen:false,
    cx: localToWorld(b, b.doorLx, 0).x, cz: localToWorld(b, b.doorLx, 0).z,
    out: localToWorld(b, b.doorLx, 2.5), in: localToWorld(b, b.doorLx, -1.8)};
  g.rotation.y = b.ry;
}
function updateDoor(b, dt){
  const d = b.door; if(!d) return;
  d.holdT = Math.max(0, d.holdT-dt);
  let want = d.holdT>0 ? (d.holdOpen?1:0) : 0;
  if(d.holdT<=0){
    const near = (x,z,r)=>Math.hypot(x-d.cx, z-d.cz)<r;
    if(kernel.P && kernel.P.started && near(kernel.P.pos.x, kernel.P.pos.z, 2.35) &&
       Math.abs(kernel.P.pos.y-b.floorY)<2.6) want = 1;
    else if(kernel.npcs) for(const n of kernel.npcs){
      if(near(n.pos.x, n.pos.z, 2.9) && Math.abs(n.pos.y-b.floorY)<2.6){ want = 1; break; }
    }
  }
  const prev = d.open;
  d.target = want;
  d.open = kernel.damp(d.open, want, 5.2, dt);
  if(Math.abs(d.open-want)<.01) d.open = want;
  if((prev<.12 && d.open>=.12) || (prev>.88 && d.open<=.88)){
    if(kernel.P && Math.hypot(kernel.P.pos.x-d.cx, kernel.P.pos.z-d.cz)<13 && kernel.SFX) kernel.SFX.creak();
  }
  const a = b.ry - d.open*2.75;   // 外開門：不擋室內樓梯與家具動線
  d.group.rotation.y = a;
  d.collider.x1 = d.hinge.x; d.collider.z1 = d.hinge.z;
  d.collider.x2 = d.hinge.x + Math.cos(a)*1.44;
  d.collider.z2 = d.hinge.z - Math.sin(a)*1.44;
}

/* ── 驛站大廳外觀 ── */
function buildStationHall(b){
  const hw = b.w/2, hd = b.d;
  const gy = b.floorY;
  kernel.push(b.x, gy, b.z, {ry:b.ry});
  // 石基 + 木牆外殼（前牆留門窗洞，內牆襯裡在 buildShell）
  kernel.put("stone", kernel.RB(b.w+.7,.7,hd+.9,.1), 0,-.28,-hd/2+.1,{uvx:4,uv:1});
  const dx = b.doorLx, gap = .82;
  const leftW = (dx-gap)-(-hw), rightW = hw-(dx+gap);
  fadeMesh(b, "wood", [ // 外牆隨室內牆淡出，UV 依牆寬高
    [kernel.RB(b.w,3.9,.26,.05), 0,1.95,-hd-.14, kernel.wallUV(b.w,3.9)],
    [kernel.RB(.26,3.9,hd,.05), -(hw+.05),1.95,-hd/2, kernel.wallUV(hd,3.9)],
    [kernel.RB(.26,3.9,hd,.05), (hw+.05),1.95,-hd/2, kernel.wallUV(hd,3.9)],
    [kernel.RB(leftW,3.9,.26,.05), -hw+leftW/2,1.95,.14, kernel.wallUV(leftW,3.9)],
    [kernel.RB(rightW,3.9,.26,.05), dx+gap+rightW/2,1.95,.14, kernel.wallUV(rightW,3.9)],
    [kernel.RB(gap*2+.3,.95,.26,.05), dx,3.42,.14, kernel.wallUV(gap*2+.3,.95)],
  ]);
  // 拱窗（外）+ 窗框 + 吊燈
  [-3.1,3.1].forEach(wx=>{
    kernel.put("dark", kernel.archPlane(1.15,1.8), wx,1.35,.3);
    kernel.put("window", kernel.archPlane(.95,1.62), wx,1.42,.36);
    kernel.put("log", kernel.RB(.08,1.6,.07,.01), wx,2.2,.4);
    kernel.put("log", kernel.RB(1.0,.08,.07,.01), wx,2.24,.4);
    kernel.glowPts.push(kernel.worldPt(wx,2.2,.85));
  });
  kernel.lanternHead(dx+1.45,2.75,.75,1.05);
  kernel.lanternHead(dx-1.45,2.75,.75,1.05);
  // 門廊：柱、斜屋簷、招牌橫幅、台階
  [-2.3,2.3].forEach(px=>{
    kernel.put("log", kernel.CYL(.11,.14,3.15,10), dx+px,1.57,1.85);
    kernel.put("stone", kernel.CYL(.32,.42,.4,10), dx+px,.2,1.85,{uv:1.3});
    kernel.beam("log",[dx+px,2.6,1.85],[dx+px*.86,3.3,.5],.065);
    const p = localToWorld(b, dx+px, 1.85);
    kernel.collide(p.x, p.z, .22, {y0:gy-.4, y1:gy+3.2, kind:"porchpost", los:false});
  });
  kernel.put("shingle", kernel.RB(6.4,.11,2.7,.03), dx,3.52,1.05,{rx:.3,uvx:3.6,uvy:1.3,uv:1});
  kernel.put("fabric", kernel.PLANE(3.4,.78), dx,3.02,.42,{col:0x2e4a52});
  kernel.put("brass", kernel.SPH(.1,10,8), dx,3.02,.5);
  for(let i=0;i<3;i++)
    kernel.put("stone", kernel.RB(2.7-i*.35,.16,.66,.04), dx,-.05-i*.14,1.05+i*.42,{uv:1.3});
  const s0 = localToWorld(b, dx, 2.5), s1 = localToWorld(b, dx, .55);
  kernel.supportRamp(s0.x, s0.z, kernel.groundH(s0.x,s0.z)+.06, s1.x, s1.z, gy+.08, 2.1,
    {kind:"steps", thick:.16});
  // 雙坡屋頂 + 屋脊 + 煙囪 + 旗
  [-1,1].forEach(s=>{
    kernel.put("shingle", kernel.RB(b.w+1.5,.14,hd*.72,.04), 0,4.85,-hd/2+s*hd*.27,{rx:s*.58,uvx:5,uvy:1.8,uv:1});
  });
  kernel.put("log", kernel.CYL(.13,.15,b.w+1.3,10), 0,5.72,-hd/2,{rz:Math.PI/2});
  [-1,1].forEach(s=>{
    const sh = new kernel.THREE.Shape();
    sh.moveTo(-hd/2-.2,3.85); sh.lineTo(hd/2+.2,3.85); sh.lineTo(0,5.75); sh.closePath();
    kernel.put("wood", new kernel.THREE.ShapeGeometry(sh), s*(hw+.12),0,-hd/2,
      {ry:s>0?Math.PI/2:-Math.PI/2, uv:.3});
  });
  kernel.put("stone", kernel.CYL(.36,.5,2.7,11), hw-1.6,5.5,-hd+.9,{uv:1.7});
  kernel.put("dark", kernel.CYL(.3,.3,.1,11), hw-1.6,6.88,-hd+.9);
  // 旗杆 + 雲帆旗（動態旗幟由 exploration 掛，這裡留杆）
  kernel.put("log", kernel.CYL(.05,.07,3.4,8), -hw+.7,6.4,-hd/2);
  kernel.put("brass", kernel.SPH(.1,10,8), -hw+.7,8.15,-hd/2);
  kernel.pop();
  b.flagAt = localToWorld(b, -hw+.7, -hd/2); b.flagY = gy+7.55;
}

/* ── 瞭望台警鐘（西門南台）── */
function buildWatchBell(){
  const x=-34.25, z=7.4, deckY=4.46;
  kernel.push(x, deckY, z, {ry:Math.PI/2});
  [-.62,.62].forEach(px=>{
    kernel.put("log", kernel.CYL(.09,.12,2.7,9), px,1.35,0);
    kernel.put("stone", kernel.CYL(.26,.34,.34,9), px,.17,0,{uv:1.3});
  });
  kernel.put("log", kernel.CYL(.07,.08,1.7,9), 0,2.62,0,{rz:Math.PI/2});
  kernel.put("shingle", kernel.RB(2.0,.09,1.15,.03), 0,3.02,.18,{rx:.42,uvx:1.6,uv:1});
  kernel.put("shingle", kernel.RB(2.0,.09,1.15,.03), 0,3.02,-.18,{rx:-.42,uvx:1.6,uv:1});
  kernel.pop();
  kernel.collide(x-.0, z-.62, .2, {y0:deckY, y1:deckY+2.7, kind:"bellpost", los:false});
  kernel.collide(x-.0, z+.62, .2, {y0:deckY, y1:deckY+2.7, kind:"bellpost", los:false});
  const pivot = new kernel.THREE.Group();
  pivot.position.set(x, deckY+2.56, z);
  const c = new kernel.Col();
  c.put(kernel.CYL(.05,.05,.34,8), 0x3a4148, 0,-.14,0,{});
  c.put(kernel.lathe([[.03,-.86],[.3,-.84],[.36,-.62],[.34,-.34],[.2,-.12],[.05,-.06]],18),
    0xb08a4a, 0,0,0,{});
  c.put(kernel.TOR(.35,.04), 0x8a6a34, 0,-.84,0,{rx:Math.PI/2});
  c.put(kernel.SPH(.09,10,8), 0x3a4148, 0,-.92,0,{});
  c.put(kernel.CYL(.018,.018,1.7,6), 0x8a764f, .3,-1.55,0,{});
  const bell = c.mesh(); bell.castShadow = true;
  pivot.add(bell); kernel.scene.add(pivot);
  kernel.watchBell = {pivot:pivot, x:x, y:deckY+1.7, z:z, swingT:0, rings:0};
}

/* ── 帳篷內裝（床卷/燈/箱）── */
function tentInteriors(){
  const tents = [[58.5,17.5,-.55],[61.5,13.5,-.9],[67,9.5,-.35],[72.5,13,-.7],[76,7.5,-.2]];
  tents.forEach((t,i)=>{
    const y = kernel.groundH(t[0],t[1]);
    kernel.push(t[0], y, t[1], {ry:t[2]});
    kernel.put("fabric", kernel.RB(.85,.16,2.1,.05), -.55,.16,.45,{col:[0x7a4a3a,0x2e4a52,0x5d6873][i%3]});
    kernel.put("fabric", kernel.RB(.6,.12,.42,.04), -.55,.3,-.35,{col:0xe8dcc2});
    kernel.put("wood", kernel.RB(.62,.5,.62,.02), .75,.25,-.75,{uv:1});
    kernel.lanternHead(.2,1.55,.9,.8);
    kernel.pop();
    if(kernel.addFurniture){
      const c=Math.cos(t[2]),sn=Math.sin(t[2]);
      kernel.addFurniture("bed", t[0]+(-.55)*c+.45*sn, y, t[1]-(-.55)*sn+.45*c,
        Math.atan2(sn,c), "帳篷床卷", {topY:y+.3});
    }
  });
}

function buildInteriors(){
  kernel.buildings = [];
  kernel.HOUSES.forEach((hs, idx)=>{
    const [x,z,ry,w,h] = hs;
    const role = kernel.EXP56.houseRoles[idx];
    const b = {id:role.id, name:role.name, kind:role.kind, idx:idx,
      x:x, z:z, ry:ry, w:w-.15, d:6.4, h:h, floorY:0, /* 2026-12-27 室內擴大：深 4.9→6.4m（岩體同步後移，見 village.js） */ doorLx:(idx%3-1)*1.5};
    b.local = (lx,lz)=>localToWorld(b,lx,lz);
    b.toLocal = (wx,wz)=>worldToLocal(b,wx,wz);
    b.stairSide = role.kind==="granary"||role.kind==="mason" ? 1
      : role.kind==="gatekeeper"||role.kind==="lodge" ? -1 : (idx%2 ? 1 : -1);
    // NPC 室內站位避開家具碰撞盒；via* 是進出該站位的繞行路點（反向即出口）
    const hw = b.w/2, flip = b.stairSide;
    let main = [0,-1.3], work = [0,-1.3], sleep = [-flip*(hw-2.15),-3.45];
    let viaMain = [[b.doorLx,-1.05]], viaWork = [[b.doorLx,-1.05]],
        viaSleep = [[b.doorLx,-1.05],[-flip*.95,-1.35]];
    if(b.kind==="mason"){ main = work = [-1.55,-2.3]; sleep = [0,-2.85];
      viaMain = viaWork = viaSleep = null; }
    else if(b.kind==="lodge"){ main = [-1.75,-1.25]; work = [.55,-1.55];
      sleep = [-1.35,-3.8]; viaMain = viaWork = viaSleep = null; }
    else if(b.kind==="gatekeeper"){ main = sleep = [-1.25,-1.25]; work = [.2,-1.2];
      viaMain = viaWork = viaSleep = [[b.doorLx,-1.05]]; }
    else if(b.kind==="granary"){ main = work = sleep = [0,-1.3];
      viaMain = viaWork = viaSleep = null; }
    const via = arr=>arr ? arr.map(p=>localToWorld(b,p[0],p[1])) : null;
    b.spots = {
      main: localToWorld(b, main[0], main[1]),
      work: localToWorld(b, work[0], work[1]),
      sleep: localToWorld(b, sleep[0], sleep[1]),
      viaMain: via(viaMain), viaWork: via(viaWork), viaSleep: via(viaSleep),
      doorIn: localToWorld(b, b.doorLx, -1.8),
      doorOut: localToWorld(b, b.doorLx, 2.5),
    };
    buildShell(b); furnish(b, idx); buildDoor(b);
    if(kernel.houseFacades && kernel.houseFacades[idx])
      registerFade(b, kernel.houseFacades[idx]);
    if(kernel.houseDoorTrims && kernel.houseDoorTrims[idx])
      registerFade(b, kernel.houseDoorTrims[idx]); // 門框柱與立面/門扇同步淡出
    kernel.buildings.push(b);
  });
  // 雲帆商隊驛站大廳（新建可進入建築）
  const sh = kernel.EXP56.stationHall;
  const gy = kernel.groundH(sh.x, sh.z);
  const b = {id:"station-hall", name:sh.name, kind:"station",
    x:sh.x, z:sh.z, ry:sh.ry, w:sh.w, d:sh.d, h:sh.h, floorY:gy+.14, doorLx:0};
  b.local = (lx,lz)=>localToWorld(b,lx,lz);
  b.toLocal = (wx,wz)=>worldToLocal(b,wx,wz);
  b.stairSide = -1;
  b.spots = {
    main: localToWorld(b, 0, -1.6),
    work: localToWorld(b, 0, -b.d+2.0),      // 櫃台後（依擴大後深度）
    viaWork: [localToWorld(b,1.55,-1.85), localToWorld(b,1.9,-b.d+2.0)],
    sleep: localToWorld(b, 1.9, -1.7),
    doorIn: localToWorld(b, 0, -1.8),
    doorOut: localToWorld(b, 0, 2.9),
  };
  buildStationHall(b); buildShell(b); furnish(b, 20); buildDoor(b);
  kernel.buildings.push(b);
  buildWatchBell();
  tentInteriors();
  kernel.flushBuckets(kernel.scene, true);
  // 室內燈光池：只給玩家所在/最近建築兩盞真光，其餘靠 emissive+glow（效能）
  interiorLights = [0,1].map(()=>{
    const L = new kernel.THREE.PointLight(0xff9e3d, 0, 13, 1.8); // 室內暖光 accent #FF9E3D
    kernel.scene.add(L); return L;
  });
}

function buildingAt(x, z, y){
  if(!kernel.buildings) return null;
  for(const b of kernel.buildings){
    const l = worldToLocal(b, x, z);
    if(Math.abs(l.x) < b.w/2 && l.z < .45 && l.z > -b.d-.3 &&
       (y==null || Math.abs(y-b.floorY) < 3.2)) return b;
  }
  return null;
}

function updateInteriors(dt, time){
  if(!kernel.buildings) return;
  for(const b of kernel.buildings) updateDoor(b, dt);
  // 牆面/門框淡出（玩家室內、相機牆外）
  if(kernel.P && kernel.P.started && kernel.camera){
    for(const b of kernel.buildings){
      if(!b.fadeMeshes) continue;
      const target = shellFadeTarget(b, kernel.P.pos.x, kernel.P.pos.z,
        kernel.camera.position.x, kernel.camera.position.z);
      b.fadeOpacity = kernel.damp(b.fadeOpacity==null?1:b.fadeOpacity, target, 9, dt);
      const op = b.fadeOpacity;
      for(const root of b.fadeMeshes) applyFadeOpacity(root, op);
    }
  }
  // 夜間建築差異：石匠鋪熄爐（餘燼暗+灰蓋）、驛站茶桌蒸氣
  const nightW = kernel.night||0;
  if(kernel.masonForge){
    kernel.masonForge.emberMat.emissiveIntensity =
      nightW>.55 ? .10 : 1.35+Math.sin(time*7)*.25;
    kernel.masonForge.ash.visible = nightW>.55;
  }
  if(kernel.stationTea) kernel.stationTea.visible = nightW>.35;
  // 燈光池跟隨玩家所在建築（或最近 9m 內建築門口）
  const P = kernel.P;
  let home = P && P.started ? buildingAt(P.pos.x, P.pos.z, P.pos.y) : null;
  if(!home && P && P.started){
    let bd = 10;
    for(const b of kernel.buildings){
      const d = Math.hypot(P.pos.x-b.door.cx, P.pos.z-b.door.cz);
      if(d<bd){ bd=d; home=b; }
    }
  }
  interiorLights.forEach((L,i)=>{
    if(home){
      const p = home.local(i===0?0:-home.w/4, i===0?-home.d*.45:-home.d*.78);
      L.position.set(p.x, home.floorY+2.55, p.z);
      const flick = 1+Math.sin(time*9+i*5)*.07+Math.sin(time*23+i)*.04;
      L.intensity = (kernel.night>.5?26:15)*flick;
    }else L.intensity = 0;
  });
  const bell = kernel.watchBell;
  if(bell){
    bell.swingT = Math.max(0, bell.swingT-dt);
    const a = bell.swingT>0 ? Math.sin(time*7.2)*.42*Math.min(1,bell.swingT/2.2) : 0;
    bell.pivot.rotation.z = a;
  }
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.buildInteriors = buildInteriors;
  kernel.updateInteriors = updateInteriors;
  kernel.buildingAt = buildingAt;
  kernel.shellFadeTarget = shellFadeTarget;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;
  kernel.buildInteriors();
}
