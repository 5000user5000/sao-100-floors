/**
 * 第 47 層 回憶之丘與繁花之城 — 玩家本體
 * 職責：玩家狀態與本體
 * 來源：原單檔 index.html 第 4153–4160 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：BOX, CONE, CYL, M, MAT, RBOX, SPH, TAU, TOR, V3, anim, charMat, lathe, makeChar, partMesh, pick, rr, scene
 * 匯出（kernel 共享）：bouquetMesh, buildPlayer, player, quest, swordBase, swordTip
 */

let kernel;


function buildPlayer(){
  const ch=kernel.makeChar({female:false,hair:0x232c38,style:"short",top:0x1e3448,top2:0xb8ccd8,
    coat:true,scarf:0x22776a,bottom:0x232833,boots:0x36281c,boots2:0x8a9aa8,tallBoots:true,
    gloves:0x33404e,longSleeves:true,eyes:"#2e5a6e",face:"kind",scale:1.05,belt:0x2c2118,hero:true,gripR:true,skin:0xf2c8a8});
  kernel.player.ch=ch;kernel.scene.add(ch.root);
  // 背後劍鞘
  ch.torso.add(kernel.partMesh([
    [kernel.RBOX(.075,.92,.045,.02),kernel.M(.1,.18,-.138,0,0,.52),0x2c3440],
    [kernel.BOX(.085,.09,.055),kernel.M(-.12,.56,-.138,0,0,.52),0xc9a04d],
    [kernel.BOX(.085,.06,.055),kernel.M(.32,-.18,-.138,0,0,.52),0x8a9aa8],
  ],kernel.charMat));
  // 單手劍「花信」
  const sword=new kernel.THREE.Group();
  sword.position.set(0,-.29,.015);sword.rotation.x=.22;
  ch.armR.el.add(sword);
  const bladeShape=new kernel.THREE.Shape();
  bladeShape.moveTo(-.042,0);bladeShape.lineTo(.042,0);bladeShape.lineTo(.03,-.98);
  bladeShape.quadraticCurveTo(.028,-1.12,0,-1.22);
  bladeShape.quadraticCurveTo(-.028,-1.12,-.03,-.98);bladeShape.closePath();
  const bladeG=new kernel.THREE.ExtrudeGeometry(bladeShape,{depth:.014,bevelEnabled:true,bevelThickness:.006,bevelSize:.006,bevelSegments:1});
  bladeG.translate(0,0,-.007);
  const blade=new kernel.THREE.Mesh(bladeG,new kernel.THREE.MeshStandardMaterial({color:0xd8e6f0,roughness:.14,metalness:.95,envMapIntensity:1.5,emissive:0x3a6e8a,emissiveIntensity:.08}));
  blade.position.y=-.16;blade.castShadow=true;sword.add(blade);
  kernel.anim.blade=blade;
  sword.add(kernel.partMesh([
    [kernel.BOX(.012,.9,.03),kernel.M(0,-.62,0),0x9fc4d8],                       // 血槽光
    [kernel.RBOX(.26,.045,.07,.02),kernel.M(0,-.145,0),0xc9a04d],                 // 護手
    [kernel.SPH(.05,10,8),kernel.M(-.14,-.13,0,0,0,0,1,.7,.7),0xe8c96a],
    [kernel.SPH(.05,10,8),kernel.M(.14,-.13,0,0,0,0,1,.7,.7),0xe8c96a],
    [kernel.SPH(.045,10,8),kernel.M(0,-.145,.045),0x2e8a7a],                      // 花信水晶
    [kernel.CYL(.026,.03,.24,11),kernel.M(0,0,0),0x2c2118],                       // 握柄
    [kernel.TOR(.032,.009),kernel.M(0,.06,0,0,Math.PI/2),0xc9a04d],
    [kernel.TOR(.032,.009),kernel.M(0,-.05,0,0,Math.PI/2),0xc9a04d],
    [kernel.lathe([[.001,.2],[.045,.16],[.055,.12],[.02,.1]],12),kernel.M(),0xe8c96a],
  ],kernel.MAT.metal));
  kernel.swordTip=new kernel.THREE.Object3D();kernel.swordTip.position.y=-1.36;sword.add(kernel.swordTip);
  kernel.swordBase=new kernel.THREE.Object3D();kernel.swordBase.position.y=-.2;sword.add(kernel.swordBase);
  kernel.player.sword=sword;
  // 花束（買花後抱在左手）
  kernel.bouquetMesh=new kernel.THREE.Group();
  kernel.bouquetMesh.position.set(0,-.3,.05);kernel.bouquetMesh.rotation.x=2.7;kernel.bouquetMesh.visible=false;
  ch.armL.el.add(kernel.bouquetMesh);
  const bItems=[[kernel.CONE(.17,.5,13),kernel.M(0,.12,0,0,0,Math.PI),0xf2e3d0],
    [kernel.TOR(.07,.025),kernel.M(0,-.05,0,0,Math.PI/2),0xe86a7a]];
  for(let i=0;i<13;i++){const a=i/13*kernel.TAU,d=i?kernel.rr(.05,.15):0;
    const px=Math.cos(a)*d,pz=Math.sin(a)*d,py=.4+kernel.rr(0,.12);
    for(let k=0;k<6;k++){const pa=k/6*kernel.TAU;
      bItems.push([kernel.SPH(.055,8,6),kernel.M(px+Math.cos(pa)*.05,py,pz+Math.sin(pa)*.05,0,0,0,1,.55,1),kernel.pick([0xff8fb8,0xffffff,0xf2a0c0,0xffd23e])]);}
    bItems.push([kernel.SPH(.035,8,6),kernel.M(px,py+.03,pz),0xffd23e]);}
  kernel.bouquetMesh.add(kernel.partMesh(bItems,kernel.charMat));
  // 劍光拖尾
  const N=22;
  const g=new kernel.THREE.BufferGeometry();
  g.setAttribute("position",new kernel.THREE.BufferAttribute(new Float32Array(N*2*3),3));
  g.setAttribute("uv",new kernel.THREE.BufferAttribute(new Float32Array(N*2*2),2));
  const idx=[];for(let i=0;i<N-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
  g.setIndex(idx);
  const uv=g.attributes.uv;
  for(let i=0;i<N;i++){uv.setXY(i*2,i/(N-1),0);uv.setXY(i*2+1,i/(N-1),1)}
  const trail=new kernel.THREE.Mesh(g,new kernel.THREE.ShaderMaterial({transparent:true,depthWrite:false,side:kernel.THREE.DoubleSide,
    blending:kernel.THREE.AdditiveBlending,uniforms:{uOn:{value:0},uCol:{value:new kernel.THREE.Color(0x6fd4e8)}},
    vertexShader:"varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:`varying vec2 v;uniform float uOn;uniform vec3 uCol;
      void main(){float a=pow(v.x,1.6)*(1.-abs(v.y-.5)*1.2)*uOn;
        gl_FragColor=vec4(mix(uCol,vec3(1.),v.y*.7),a*.85);}`}));
  trail.frustumCulled=false;kernel.scene.add(trail);
  kernel.anim.trail={m:trail,hist:[],N};
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.buildPlayer = buildPlayer;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ---------- 玩家 ---------- */
kernel.player = {
  pos:new kernel.V3(0,0,30.5),vel:new kernel.V3(),yaw:Math.PI,vy:0,y:0,grounded:true,
  hp:8450,maxhp:8450,col:12480,speed:0,atk:0,atkT:0,atkQueue:0,hurtT:0,
  sitting:null,hasFlower:null,buff:0,moving:false,sprint:false,stamina:100,jumps:0,dashT:0,
};

kernel.quest = {stage:0};
}
