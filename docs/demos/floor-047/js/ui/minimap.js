/**
 * 第 47 層 回憶之丘與繁花之城 — 小地圖與標記
 * 職責：小地圖、區域與目標標記
 * 來源：原單檔 index.html 第 5534–5634 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：$, CHAPEL, FIELDS, FIELD_COL, GATE, INN, POND, SHRINE, anim, colliders, flashZone, monsters, npcs, pathX, player, quest, scene, softC, started, tex, treeSpots, zoneCur, zoneT
 * 匯出（kernel 共享）：buildMarker, drawMapBase, drawMinimap, marker, questTarget, updateZone
 */

let kernel;
let mapBase, mapT, ZONES;


function drawMapBase(){
  const g=mapBase.getContext("2d"),S=472/240;
  const X=x=>236+x*S, Z=z=>236+(z+24)*S;
  g.fillStyle="#33513a";g.fillRect(0,0,472,472);
  for(let i=0;i<2600;i++){g.globalAlpha=.25;g.fillStyle=Math.random()>.5?"#40654a":"#2a4432";
    g.beginPath();g.arc(Math.random()*472,Math.random()*472,2+Math.random()*7,0,7);g.fill()}
  g.globalAlpha=1;
  for(const f of kernel.FIELDS){
    g.globalAlpha=.72;g.fillStyle="#"+kernel.FIELD_COL[f[4]].toString(16).padStart(6,"0");
    g.beginPath();g.ellipse(X(f[0]),Z(f[1]),f[2]*S,f[3]*S,0,0,7);g.fill();
  }
  g.globalAlpha=1;
  const hg=g.createRadialGradient(X(0),Z(-86),4,X(0),Z(-86),38*S);
  hg.addColorStop(0,"#f6e3ec");hg.addColorStop(.4,"#e8a8c4");hg.addColorStop(1,"rgba(216,140,174,0)");
  g.fillStyle=hg;g.beginPath();g.arc(X(0),Z(-86),38*S,0,7);g.fill();
  g.fillStyle="#3d7d9e";g.beginPath();g.arc(X(kernel.POND.x),Z(kernel.POND.z),kernel.POND.r*S,0,7);g.fill();
  g.strokeStyle="#c98a6a";g.lineWidth=5;g.lineCap="round";g.beginPath();
  for(let z=-20;z>=-86;z-=2){const x=kernel.pathX(z);z===-20?g.moveTo(X(x),Z(z)):g.lineTo(X(x),Z(z))}
  g.stroke();
  g.fillStyle="#b8a888";
  g.fillRect(X(-5.2),Z(-24),10.4*S,70*S);
  g.beginPath();g.arc(X(0),Z(20),15.5*S,0,7);g.fill();
  g.fillRect(X(-30),Z(-7.2),60*S,6.4*S);
  g.fillStyle="#8a6a52";
  for(const c of kernel.colliders)if(c.hw&&Math.abs(c.x)<46&&c.z>-30&&c.z<62){
    g.save();g.translate(X(c.x),Z(c.z));g.rotate(-c.ry);
    g.fillRect(-c.hw*S,-c.hd*S,c.hw*2*S,c.hd*2*S);g.restore();
  }
  g.fillStyle="#5d8a6a";
  for(const s of kernel.treeSpots){g.beginPath();g.arc(X(s.x),Z(s.z),2.6,0,7);g.fill()}
}

function drawMinimap(dt){
  mapT-=dt;if(mapT>0)return;mapT=.12;
  const c=kernel.$("minimap"),g=c.getContext("2d");
  const S=472/240, scale=1.55;
  g.clearRect(0,0,236,236);
  g.save();
  g.beginPath();g.arc(118,118,118,0,7);g.clip();
  const px=236+kernel.player.pos.x*S, pz=236+(kernel.player.pos.z+24)*S;
  g.drawImage(mapBase,px-118/scale,pz-118/scale,236/scale,236/scale,0,0,236,236);
  const toM=(x,z)=>[118+(x-kernel.player.pos.x)*S*scale,118+(z-kernel.player.pos.z)*S*scale];
  // 地標
  const marks=[[kernel.SHRINE.x,kernel.SHRINE.z,"#ffd9ec"],[kernel.GATE.x,kernel.GATE.z,"#8ad4f2"],[kernel.CHAPEL.x,kernel.CHAPEL.z,"#ffffff"],[kernel.INN.x,kernel.INN.z,"#a8e8c8"]];
  for(const [x,z,col] of marks){const [mx,mz]=toM(x,z);
    if(Math.hypot(mx-118,mz-118)>112)continue;
    g.fillStyle=col;g.strokeStyle="rgba(0,0,0,.6)";g.lineWidth=1.6;
    g.beginPath();g.moveTo(mx,mz-6);g.lineTo(mx+5,mz);g.lineTo(mx,mz+6);g.lineTo(mx-5,mz);g.closePath();g.fill();g.stroke();}
  for(const m of kernel.monsters){if(m.dead>0)continue;const [mx,mz]=toM(m.pos.x,m.pos.z);
    if(Math.hypot(mx-118,mz-118)>112)continue;
    g.fillStyle=m.alert>=1?"#ff3b30":"#e86a5e";g.beginPath();g.arc(mx,mz,3.4,0,7);g.fill()}
  for(const n of kernel.npcs){const [mx,mz]=toM(n.pos.x,n.pos.z);
    if(Math.hypot(mx-118,mz-118)>112)continue;
    g.fillStyle=n.id==="rei"?"#ffd23e":"#7de08a";g.beginPath();g.arc(mx,mz,n.id==="rei"?4.2:3,0,7);g.fill()}
  // 任務目標
  const tgt=kernel.questTarget();
  if(tgt){let [mx,mz]=toM(tgt[0],tgt[1]);
    const d=Math.hypot(mx-118,mz-118);
    if(d>104){mx=118+(mx-118)/d*104;mz=118+(mz-118)/d*104}
    const pu=1+Math.sin(performance.now()*.006)*.22;
    g.strokeStyle="#ffd23e";g.lineWidth=2.4;
    g.beginPath();g.arc(mx,mz,8*pu,0,7);g.stroke();
    g.fillStyle="#ffd23e";g.beginPath();g.arc(mx,mz,3.4,0,7);g.fill();}
  // 探索標記（世界擴充）：寶箱/花種/觀景點/特色建築
  if(kernel.explore&&kernel.expansionState){
    const dot=(x,z,col,r)=>{const [mx,mz]=toM(x,z);
      if(Math.hypot(mx-118,mz-118)>112)return;
      g.fillStyle=col;g.strokeStyle="rgba(0,0,0,.55)";g.lineWidth=1.2;
      g.beginPath();g.arc(mx,mz,r,0,7);g.fill();g.stroke();};
    for(const c of kernel.explore.chests)if(!kernel.expansionState.chests.includes(c.id))dot(c.x,c.z,"#ffd23e",3.6);
    for(const s of kernel.explore.seeds)if(!kernel.expansionState.seeds.includes(s.id))dot(s.x,s.z,"#ff8fb8",3.2);
    for(const v of kernel.explore.viewpoints)dot(v.x,v.z,"#8ad4f2",3.2);
    for(const b of kernel.buildings||[])if(b.featured)dot(b.x,b.z,"#ffffff",2.6);
  }
  // 玩家箭頭
  g.translate(118,118);g.rotate(Math.atan2(Math.sin(kernel.player.yaw),-Math.cos(kernel.player.yaw))+Math.PI);
  g.fillStyle="#fff";g.strokeStyle="#1c2c3c";g.lineWidth=2;
  g.beginPath();g.moveTo(0,-10);g.lineTo(6.5,7);g.lineTo(0,3.4);g.lineTo(-6.5,7);g.closePath();g.fill();g.stroke();
  g.restore();
  g.fillStyle="rgba(255,255,255,.92)";g.font="900 13px 'Noto Sans TC'";g.textAlign="center";
  g.fillText("N",118,17);
}

function questTarget(){
  if(kernel.quest.stage===0)return [kernel.anim.rei.pos.x,kernel.anim.rei.pos.z];
  if(kernel.quest.stage===1||kernel.quest.stage===2)return [kernel.SHRINE.x,kernel.SHRINE.z];
  return null;
}

function updateZone(dt){
  let best=null,bd=1e9;
  for(const z of ZONES){const d=Math.hypot(kernel.player.pos.x-z[0],kernel.player.pos.z-z[1]);
    if(d<z[2]&&d<bd){bd=d;best=z}}
  const name=best?best[3]:"弗洛莉亞";
  if(name!==kernel.zoneCur){
    kernel.zoneCur=name;kernel.$("zonename").textContent=name;
    // 切換即觸發新區名（flashZone 內先取消前一標題淡出 timer）；淡出由該 timer 負責
    if(kernel.started)kernel.flashZone(name,best?best[4]:"47TH FLOOR · FLORIA");
  }
}

function buildMarker(){
  kernel.marker=new kernel.THREE.Group();
  const m=new kernel.THREE.Mesh(new kernel.THREE.OctahedronGeometry(.3),
    new kernel.THREE.MeshStandardMaterial({color:0xffd23e,emissive:0xf2a81d,emissiveIntensity:1.6,roughness:.25}));
  m.scale.y=1.7;kernel.marker.add(m);
  const sp=new kernel.THREE.Sprite(new kernel.THREE.SpriteMaterial({map:kernel.tex(kernel.softC,false),color:0xffd23e,transparent:true,opacity:.65,depthWrite:false,blending:kernel.THREE.AdditiveBlending}));
  sp.scale.set(2.2,2.2,1);kernel.marker.add(sp);
  kernel.scene.add(kernel.marker);
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.drawMapBase = drawMapBase;
  kernel.drawMinimap = drawMinimap;
  kernel.questTarget = questTarget;
  kernel.updateZone = updateZone;
  kernel.buildMarker = buildMarker;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ---------- 小地圖 / 區域 / 目標標記 ---------- */
mapBase = document.createElement("canvas");
mapBase.width=mapBase.height=472;

mapT = 0;

ZONES = [
  [0,-86,17,"回憶之丘","HILL OF MEMORIES"],
  [0,20,17,"弗洛莉亞廣場","FLORIA PLAZA"],
  [-24,-4,15,"婚禮教堂","WEDDING CHAPEL"],
  [24,-2,15,"庭園旅館","GARDEN INN"],
  [40,-50,16,"花田池塘","FLOWER POND"],
  [0,-8,17,"花街","FLOWER STREET"],
  [0,41,11,"轉移門","TELEPORT GATE"],
  [0,-52,30,"花丘草原","FLOWER FIELDS"],
  [0,-146,27,"巨花競技場","GIANT BLOOM ARENA"],
  [0,-120,44,"巨大花森林","FOREST OF GIANT FLOWERS"],
];
}
