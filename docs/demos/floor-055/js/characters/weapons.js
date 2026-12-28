/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 武器
 * 職責：劍、盾等武器建模
 * 來源：原單檔 index.html 第 2828–2916 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：CPart, GOLD, bladeGeo, buildArm, buildCape, buildHair, buildLeg, buildTorso, clamp, faceMaterial, headGeo, lerp, mulberry, rnd, shadeHex, smooth, tinted, tubeGeo
 * 匯出（kernel 共享）：animateChar, makeCharacter, makeShield, makeSpear, makeSword
 */

let kernel;



/* ============ weapons ============ */
function flatGeo(g){g=g.index?g.toNonIndexed():g;g.computeVertexNormals();return g}

function makeSword(blade,guard,len){
  var p=new kernel.CPart();len=len||1.05;
  p.add(kernel.tubeGeo([[0.155,0.017,0.017,0],[0.02,0.019,0.019,0],[-0.115,0.017,0.017,0]],
    {seg:14}),0x2c2016,0,0,0,{k:"leather"});
  for(var i=0;i<7;i++)
    p.add(new kernel.THREE.TorusGeometry(0.019,0.0035,6,16),0x5a4030,0,0.13-i*0.038,0,
      {k:"leather",rx:Math.PI/2+0.35});
  p.sph(guard,0,-0.155,0,0.034,{k:"polished",sy:1.15});
  p.sph(0x8c1d18,0,-0.158,0.024,0.013,{k:"polished",sz:0.6});
  p.sph(0x8c1d18,0,-0.158,-0.024,0.013,{k:"polished",sz:0.6});
  [-1,1].forEach(function(s){   /* swept quillons */
    p.add(kernel.bladeGeo(0.17,0.030,0.020,0.035,0),guard,s*0.012,0.185,0,
      {k:"polished",eo:"YXZ",rz:s*1.78,rx:0});
    p.sph(guard,s*0.168,0.235,0,0.017,{k:"polished"});});
  p.box(guard,0,0.185,0,0.075,0.045,0.045,{k:"polished"});
  p.box(0x8c1d18,0,0.225,0,0.062,0.05,0.030,{k:"leather"});
  var bg=flatGeo(kernel.tubeGeo([[0.24+len+0.14,0.001,0.001,0],[0.24+len+0.02,0.026,0.007,0],
    [0.24+len*0.72,0.034,0.0085,0],[0.24+len*0.3,0.037,0.0095,0],[0.24,0.038,0.010,0]],
    {seg:4}));
  p.add(bg,blade,0,0,0,{k:"polished",
    shade:function(x,y,z){return Math.abs(z)>0.004?1.12:0.82}});
  [-1,1].forEach(function(s){
    p.box(kernel.shadeHex(blade,0.62),0,0.24+len*0.42,s*0.0085,0.011,len*0.78,0.004,{k:"metal"});});
  return p.mesh();
}

function makeSpear(){
  var p=new kernel.CPart();
  p.cyl(0x4a3722,0,0.7,0,0.020,0.024,2.9,{k:"leather"});
  for(var i=0;i<4;i++)
    p.add(new kernel.THREE.TorusGeometry(0.024,0.005,6,14),kernel.GOLD,0,-0.5+i*0.62,0,
      {k:"polished",rx:Math.PI/2});
  p.add(flatGeo(kernel.tubeGeo([[2.78,0.001,0.001,0],[2.52,0.052,0.010,0],[2.28,0.038,0.012,0],
    [2.14,0.016,0.014,0]],{seg:4})),0xc7d2dc,0,0,0,{k:"polished",
    shade:function(x,y,z){return Math.abs(z)>0.005?1.1:0.85}});
  p.cyl(kernel.GOLD,0,2.10,0,0.034,0.026,0.14,{k:"polished"});
  p.add(kernel.bladeGeo(0.52,0.20,0.012,0.05,0.06,[0.85,1,1,0.96,0.88,0.74,0.5,0.08]),
    0xa51f1c,0.115,2.06,0,{k:"heavy",eo:"YXZ",rz:0.10,rx:-0.06,
    shade:function(x,y,z){return Math.abs(x)<0.022?kernel.tinted(0xe9e4da,0.95):0.9+0.14*Math.sin(x*40)}});
  return p.mesh();
}

function makeShield(face,cross){
  var p=new kernel.CPart();
  function shapeGeo(sc,dep){
    var s=new kernel.THREE.Shape();
    s.moveTo(-0.34*sc,0.46*sc);s.lineTo(0.34*sc,0.46*sc);s.lineTo(0.34*sc,-0.08*sc);
    s.quadraticCurveTo(0.34*sc,-0.48*sc,0,-0.68*sc);
    s.quadraticCurveTo(-0.34*sc,-0.48*sc,-0.34*sc,-0.08*sc);s.closePath();
    return new kernel.THREE.ExtrudeGeometry(s,{depth:dep,bevelEnabled:true,bevelThickness:0.030,
      bevelSize:0.030,bevelSegments:2,curveSegments:12});}
  p.add(shapeGeo(1.05,0.045),0x8d9cae,0,0,-0.012,{k:"metal"});
  p.add(shapeGeo(1.0,0.055),face,0,0,0.004,{k:"heavy",
    shade:function(x,y,z){return 0.9+0.1*kernel.clamp((y+0.6)/1.1,0,1)}});
  p.box(cross,0,0.0,0.098,0.125,0.82,0.022,{k:"polished"});
  p.box(cross,0,0.17,0.098,0.52,0.125,0.022,{k:"polished"});
  p.sph(kernel.GOLD,0,0.17,0.105,0.085,{k:"polished",sz:0.55});
  p.sph(cross,0,0.17,0.140,0.038,{k:"polished",sz:0.5});
  for(var i=0;i<12;i++){var a=i/12*Math.PI*2;
    var x=Math.sin(a)*0.305,y=0.02+Math.cos(a)*0.42-(Math.cos(a)<0?0.10:0);
    p.sph(kernel.GOLD,x,y,0.092,0.011,{k:"polished",sz:0.6});}
  var m=p.mesh();m.scale.setScalar(0.84);return m;
}

function makeCharacter(o){
  o=o||{};
  var fem=o.female!==undefined?o.female:!!(o.longHair||o.ponytail||o.hairStyle==="bun");
  var style=o.style||(o.plate===false?"civilian":"knight");
  var R=kernel.mulberry((o.seed||7)*2654435761%2147483647+97);
  var g=new kernel.THREE.Group(),hips=new kernel.THREE.Group();hips.position.y=0.96;g.add(hips); /* 骨盆 y0.96 */
  var torso=kernel.buildTorso(o,fem,R,style).mesh();hips.add(torso);
  var head=new kernel.THREE.Group();head.position.set(0,0.576,0);hips.add(head); /* chin1.56/crown1.80 */
  var headMesh=new kernel.THREE.Mesh(kernel.headGeo(fem,o),kernel.faceMaterial(o,fem));
  headMesh.castShadow=true;head.add(headMesh);
  var hairDyn=kernel.buildHair(head,o,fem,R);
  var armL=kernel.buildArm(o,fem,-1,style),armR=kernel.buildArm(o,fem,1,style);
  hips.add(armL);hips.add(armR);
  var legL=kernel.buildLeg(o,fem,-1,style),legR=kernel.buildLeg(o,fem,1,style);
  hips.add(legL);hips.add(legR);
  var cape=null;
  if(o.cape){cape=kernel.buildCape(o,fem);hips.add(cape);}
  g.scale.setScalar((o.scale||1)*(fem?0.94:1)); /* 女 scale0.94 */
  return {g:g,hips:hips,head:head,armL:armL,armR:armR,legL:legL,legR:legR,cape:cape,
    foreL:armL.userData.fore,foreR:armR.userData.fore,
    shinL:legL.userData.shin,shinR:legR.userData.shin,
    hairDyn:hairDyn,torso:torso,hipsY:0.96,fem:fem,
    phase:kernel.rnd()*6.28,yaw:0,speed:0,mode:"idle",modeT:kernel.rnd()*4,look:0,lean:0,opt:o};
}

/* procedural animation: distance-driven gait with knees and elbows, breathing,
   role poses, cape and hair secondary motion */
function animateChar(c,t,dt){
  var sp=c.speed;                       /* m/s */
  c.phase+=sp*dt*2.55;
  var run=kernel.clamp(sp/7,0,1),walk=kernel.clamp(sp/2.4,0,1);
  var amp=0.26*walk+0.48*run, ph=c.phase;
  var s1=Math.sin(ph),s2=Math.sin(ph+Math.PI);
  var breathe=Math.sin(t*1.5+c.phase*0.1)*0.012;
  c.hips.position.y=(c.hipsY||0.96)+Math.abs(Math.cos(ph))*(0.020*walk+0.042*run)
    +breathe*0.4-(c.crouch||0)-0.035*run;
  c.hips.rotation.z=s1*0.022*walk;
  c.hips.rotation.y=s1*0.05*walk+(c.twist||0);
  c.hips.rotation.x=0.05*walk+0.18*run+(c.lean||0)+breathe*0.5;
  if(c.torso)c.torso.scale.set(1+breathe*0.55,1,1+breathe*0.9);
  c.legL.rotation.x=s1*amp-(c.legPose||0);
  c.legR.rotation.x=s2*amp+(c.legPose||0);
  c.legL.rotation.z=0.025;c.legR.rotation.z=-0.025;
  var kAmt=0.62*walk+0.85*run;
  var kL=kAmt*Math.pow(Math.max(0,-Math.cos(ph)),1.25)+0.07*walk+0.03;
  var kR=kAmt*Math.pow(Math.max(0,Math.cos(ph)),1.25)+0.07*walk+0.03;
  if(c.legPose){kL+=c.legPose*0.9;kR+=c.legPose*0.45;}
  var aL=s2*amp*0.78-0.05, aR=s1*amp*0.78-0.05, zL=0.10,zR=-0.10;
  var eL=0.38+0.55*run+0.16*s1*walk, eR=0.34+0.55*run+0.16*s2*walk;
  if(c.mode==="idle"&&sp<0.2){var idw=Math.sin(t*0.45+c.modeT*2.1);
    c.hips.rotation.z+=idw*0.018;c.hips.position.x+=idw*0.012;
    aL+=Math.sin(t*0.8+c.modeT)*0.03;aR+=Math.cos(t*0.7+c.modeT)*0.03;
    c.legL.rotation.x+=0.05;c.legR.rotation.x-=0.07;kR+=0.10;}
  var m=c.mode,mt=t+c.modeT;
  if(m==="guard"){aR=-0.14;zR=-0.06;eR=0.38;aL=-0.20;zL=0.18;eL=0.52;
    c.hips.rotation.x+=0.02;c.legL.rotation.x=0.10;c.legR.rotation.x=-0.10;kL=0.10;kR=0.16;}
  else if(m==="carry"){aL=-0.58;aR=-0.58;zL=0.26;zR=-0.26;eL=1.12;eR=1.12;
    c.hips.rotation.x+=0.10;}
  else if(m==="talk"){
    aR=-0.32+Math.sin(mt*2.6)*0.16;zR=-0.30-Math.sin(mt*1.7)*0.10;
    eR=0.85+Math.sin(mt*2.6+0.6)*0.34;
    aL=-0.14+Math.sin(mt*2.1+1.4)*0.10;zL=0.22;eL=0.55+Math.sin(mt*2.1)*0.2;
    c.head.rotation.x=Math.sin(mt*2.6)*0.07;
  }
  else if(m==="wave"){aR=-2.75;zR=-0.30+Math.sin(mt*7)*0.10;eR=0.35+Math.sin(mt*7)*0.38;aL=0.05;eL=0.25;}
  else if(m==="smith"){
    var sw=Math.pow(Math.abs(Math.sin(mt*2.4)),0.6)*Math.sign(Math.sin(mt*2.4));
    aR=-1.15+sw*0.85;zR=-0.25;eR=0.9-sw*0.55;aL=-0.55;zL=0.28;eL=0.65;
    c.hips.rotation.x+=0.22+sw*0.14;c.head.rotation.x=0.3;
    c.legL.rotation.x=0.16;c.legR.rotation.x=-0.20;kL=0.14;kR=0.26;
  }
  else if(m==="spar"){
    var cyc=(mt*0.62)%1;
    c.legL.rotation.x=0.34;c.legR.rotation.x=-0.42;c.hips.position.y-=0.09;kL=0.30;kR=0.52;
    if(cyc<0.42){var kk=kernel.smooth(cyc/0.42);aR=kernel.lerp(-0.7,-2.5,kk);zR=kernel.lerp(-0.3,-0.7,kk);
      eR=kernel.lerp(0.7,0.9,kk);c.hips.rotation.y+=kernel.lerp(0,-0.4,kk);}
    else if(cyc<0.58){var k2=(cyc-0.42)/0.16;aR=kernel.lerp(-2.5,0.5,k2*k2);zR=-0.2;
      eR=kernel.lerp(0.9,0.12,k2);c.hips.rotation.y+=kernel.lerp(-0.4,0.45,k2);c.hips.rotation.x+=k2*0.24;}
    else{var k3=kernel.smooth((cyc-0.58)/0.42);aR=kernel.lerp(0.5,-0.7,k3);zR=-0.3;
      eR=kernel.lerp(0.12,0.7,k3);c.hips.rotation.y+=kernel.lerp(0.45,0,k3);}
    aL=-0.55;zL=0.55;eL=0.9;
  }
  else if(m==="block"){
    c.legL.rotation.x=0.4;c.legR.rotation.x=-0.46;c.hips.position.y-=0.11;kL=0.34;kR=0.58;
    aL=-0.72+Math.sin(mt*3.9)*0.07;zL=0.16;eL=0.85;aR=-0.35;zR=-0.55;eR=0.8;
    c.hips.rotation.y+=0.35+Math.sin(mt*1.24)*0.1;
  }
  else if(m==="sit"){ /* 坐椅：大腿前伸水平、小腿垂下、臀部降至座面 */
    c.hips.position.y-=0.46;c.legL.rotation.x=-1.42;c.legR.rotation.x=-1.42;
    kL=1.42;kR=1.42;aL=-0.28;aR=-0.28;zL=0.16;zR=-0.16;eL=0.55;eR=0.55;
    c.hips.rotation.x+=0.06;}
  else if(m==="lie"){ /* 躺床：全身後仰（loop 另轉 group），手臂放鬆、腿伸直 */
    c.legL.rotation.x=0.04;c.legR.rotation.x=-0.04;kL=0.05;kR=0.05;
    aL=0.12;aR=0.12;zL=0.20;zR=-0.20;eL=0.22;eR=0.22;}
  else if(m==="read"){aL=-0.36;aR=-0.36;zL=0.30;zR=-0.30;eL=1.22;eR=1.22;c.head.rotation.x=0.34;}
  else if(m==="salute"){aR=-1.15;zR=-1.05;eR=2.35;aL=0.04;zL=0.08;eL=0.12;c.hips.rotation.x-=0.03;}
  else if(m==="point"){aR=-1.5;zR=-0.06;eR=0.06;aL=0.1;eL=0.3;c.hips.rotation.y+=0.2;}
  else if(m==="shiver"){aL=-0.42;zL=0.42;aR=-0.42;zR=-0.42;eL=1.95;eR=1.95;
    c.hips.position.x=Math.sin(mt*26)*0.008;c.hips.rotation.x+=0.14;kL=0.12;kR=0.12;}
  if(c.mode!=="shiver")c.hips.position.x=s1*0.018*walk;   /* weight shift */
  if(c.armOverride){aL=c.armOverride[0];aR=c.armOverride[1];zL=c.armOverride[2];zR=c.armOverride[3];
    eL=c.armOverride[4]!==undefined?c.armOverride[4]:0.45;
    eR=c.armOverride[5]!==undefined?c.armOverride[5]:0.35;}
  var k=1-Math.pow(0.0001,dt);          /* snappy but smooth */
  if(sp>0.2||m==="spar"||m==="smith"||c.armOverride)k=1;
  c.armL.rotation.x=kernel.lerp(c.armL.rotation.x,aL,k);
  c.armR.rotation.x=kernel.lerp(c.armR.rotation.x,aR,k);
  c.armL.rotation.z=kernel.lerp(c.armL.rotation.z,zL,k);
  c.armR.rotation.z=kernel.lerp(c.armR.rotation.z,zR,k);
  if(c.foreL){
    c.foreL.rotation.x=kernel.lerp(c.foreL.rotation.x,-eL,k);
    c.foreR.rotation.x=kernel.lerp(c.foreR.rotation.x,-eR,k);
    c.shinL.rotation.x=kernel.lerp(c.shinL.rotation.x,kL,sp>0.2?1:k);
    c.shinR.rotation.x=kernel.lerp(c.shinR.rotation.x,kR,sp>0.2?1:k);
  }
  if(m!=="talk"&&m!=="smith"&&m!=="read")c.head.rotation.x=kernel.lerp(c.head.rotation.x,-0.04*run+(c.headPitch||0),0.12);
  c.head.rotation.y=kernel.lerp(c.head.rotation.y,kernel.clamp(c.look||0,-0.85,0.85),1-Math.pow(0.002,dt));
  c.head.rotation.z=-c.hips.rotation.z*0.85;   /* head stays level */
  if(c.hairDyn){
    c.hairDyn.rotation.x=kernel.clamp(sp*0.05,0,0.52)+Math.sin(t*2.2+c.phase*0.7)*0.035
      +Math.abs(Math.cos(ph))*0.10*run-(c.lean||0)*0.4;
    c.hairDyn.rotation.z=Math.sin(ph)*0.07*walk+Math.sin(t*1.6+c.phase)*0.03;
    c.hairDyn.rotation.y=Math.sin(t*1.1+c.phase)*0.05-(c.look||0)*0.25;
  }
  if(c.cape){
    c.cape.rotation.x=0.08+run*0.60+walk*0.15+Math.sin(t*2.3+c.phase)*0.05+Math.sin(t*5.1)*0.03;
    c.cape.rotation.z=Math.sin(ph)*0.07*walk+Math.sin(t*1.7+c.phase)*0.045;
    c.cape.rotation.y=Math.sin(t*1.3+c.phase)*0.08;
  }
  c.g.rotation.y=c.yaw;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.makeSword = makeSword;
  kernel.makeSpear = makeSpear;
  kernel.makeShield = makeShield;
  kernel.makeCharacter = makeCharacter;
  kernel.animateChar = animateChar;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;
}
