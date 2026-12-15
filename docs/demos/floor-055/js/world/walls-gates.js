/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 城牆與城門
 * 職責：環城牆、東西門、塔樓、牆上走道
 * 來源：原單檔 index.html 第 838–977 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：MAT, V3, bannerPole, box, cone, cyl, deck, flag, lampPts, lathe, lerp, makeTex, mergeStatic, prismGeo, put, scene, solid, sph, std, surfaces, texBannerKoB, texDoor
 * 匯出（kernel 共享）：gates
 */

let kernel;
let WALL_H, GATE_Z, GATE_W;


function wallRun(x1,z1,x2,z2){
  var len=Math.hypot(x2-x1,z2-z1),cx=(x1+x2)/2,cz=(z1+z2)/2;
  var ry=Math.atan2(x2-x1,z2-z1)+Math.PI/2;
  var horiz=Math.abs(x2-x1)>Math.abs(z2-z1);
  kernel.box("stone",cx,WALL_H/2-0.3,cz,len,WALL_H-0.6,3.2,{ry:ry});
  kernel.box("steel",cx,WALL_H-1.5,cz,len,1.5,3.42,{ry:ry});            /* steel band: 50% steel */
  kernel.box("stone",cx,WALL_H-0.18,cz,len,0.36,3.6,{ry:ry});           /* walkway slab */
  kernel.box("darkSteel",cx,0.55,cz,len,1.1,3.5,{ry:ry});               /* steel skirt */
  var n=Math.floor(len/2.2);
  for(var i=0;i<=n;i++){var t=n?i/n:0.5,x=kernel.lerp(x1,x2,t),z=kernel.lerp(z1,z2,t);
    var ox=horiz?0:(cx<0?-1.62:1.62),oz=horiz?(cz<0?-1.62:1.62):0;
    kernel.box("stone",x+ox,WALL_H+0.55,z+oz,horiz?1.25:0.42,1.1,horiz?0.42:1.25);   /* merlons */
    if(i%3===0){ /* buttress ribs */
      var bx=horiz?x:cx+(cx<0?-1.95:1.95),bz=horiz?cz+(cz<0?-1.95:1.95):z;
      kernel.box("stone",bx,2.4,bz,horiz?0.9:0.8,4.8,horiz?0.8:0.9);
      kernel.put("steel",kernel.prismGeo(horiz?1.0:0.9,0.8,horiz?0.9:1.0),bx,4.8,bz,{});
    }
    if(i%4===2){var lx=horiz?x:cx+(cx<0?1.78:-1.78),lz=horiz?cz+(cz<0?1.78:-1.78):z;
      kernel.box("lampGlow",lx,4.5,lz,0.3,0.44,0.3,{nouv:1});
      kernel.cone("darkSteel",lx,4.9,lz,0.34,0.34,4,{ry:Math.PI/4});}
  }
  if(horiz){kernel.solid(cx,cz,len,3.4,0,WALL_H);kernel.deck(cx,cz,len,3.5,WALL_H);
    kernel.solid(cx,cz+(cz<0?-1.62:1.62),len,0.5,WALL_H,WALL_H+1.15);}   /* merlon parapet */
  else{kernel.solid(cx,cz,3.4,len,0,WALL_H);kernel.deck(cx,cz,3.5,len,WALL_H);
    kernel.solid(cx+(cx<0?-1.62:1.62),cz,0.5,len,WALL_H,WALL_H+1.15);}
}

function wallTower(x,z,r,h,spire){
  kernel.cyl("stone",x,h/2-0.4,z,r*0.92,r*1.06,h-0.8,18);
  kernel.cyl("steel",x,h-1.7,z,r*1.0,r*0.96,1.7,18);
  kernel.cyl("stone",x,h-0.2,z,r*1.18,r*1.02,0.5,18);
  for(var i=0;i<12;i++){var a=i/12*6.283;
    kernel.box("stone",x+Math.cos(a)*r*1.1,h+0.42,z+Math.sin(a)*r*1.1,0.72,0.95,0.36,{ry:-a+Math.PI/2});
    if(i%3===0)kernel.box("black",x+Math.cos(a)*r*0.99,h-3.2,z+Math.sin(a)*r*0.99,0.24,1.15,0.16,{ry:-a+Math.PI/2,nouv:1});
    if(i%2===0){var bx=x+Math.cos(a)*r*1.12,bz=z+Math.sin(a)*r*1.12;
      kernel.box("darkSteel",bx,h-0.85,bz,0.3,0.9,0.3,{ry:-a});}}
  if(spire){
    kernel.cone("roof",x,h+2.6,z,r*0.94,5.4,18);
    kernel.cyl("darkSteel",x,h+5.9,z,0.05,0.05,2.2,8);
    kernel.sph("brass",x,h+6.6,z,0.2);
    kernel.flag(x,h+6.9,z,0.5,kernel.texBannerKoB,1.15,1.7);
  }
  kernel.solid(x,z,r*1.95,r*1.95,0,h);
}

function buildGate(side){ /* side -1 west, +1 east */
  var x=side*48;
  [GATE_Z-GATE_W/2-3.3,GATE_Z+GATE_W/2+3.3].forEach(function(z){
    wallTower(x,z,2.5,11.5,true);
  });
  /* gate jambs: stone cheeks the doors close against, clear of the towers */
  [-1,1].forEach(function(s){
    kernel.box("stone",x,3.6,GATE_Z+s*(GATE_W/2+0.55),3.6,7.2,1.1);
    kernel.box("steel",x,6.4,GATE_Z+s*(GATE_W/2+0.55),3.8,0.9,1.25);
    kernel.box("darkSteel",x,0.6,GATE_Z+s*(GATE_W/2+0.55),3.9,1.2,1.3);
    kernel.solid(x,GATE_Z+s*(GATE_W/2+0.55),3.8,1.3,0,7.2);
  });
  /* arch bridge over the passage */
  kernel.box("stone",x,8.6,GATE_Z,4.0,3.4,GATE_W+5.4);
  kernel.box("steel",x,10.7,GATE_Z,4.3,1.0,GATE_W+5.8);
  kernel.box("stone",x,11.4,GATE_Z,4.5,0.45,GATE_W+6.0);
  for(var i=0;i<7;i++){var z=GATE_Z-GATE_W/2-2.2+i*(GATE_W+4.4)/6;
    kernel.box("stone",x+side*2.0,12.15,z,0.42,1.05,1.2);}
  /* arch voussoirs both faces */
  [-1,1].forEach(function(f){
    for(var i=0;i<=12;i++){var a=Math.PI*(i/12);
      var z=GATE_Z+Math.cos(a)*(GATE_W/2+0.35),y=4.6+Math.sin(a)*2.9;
      kernel.box(i%2?"steel":"stone",x+f*2.02,y,z,0.4,1.05,0.92,{rx:a-Math.PI/2});}
    kernel.box("darkSteel",x+f*2.05,7.9,GATE_Z,0.34,0.7,GATE_W+1.6);
  });
  /* portcullis teeth, raised */
  for(var k=0;k<11;k++){var zz=GATE_Z-GATE_W/2+0.4+k*(GATE_W-0.8)/10;
    kernel.cyl("darkSteel",x+side*1.5,7.6,zz,0.07,0.02,1.7,6);}
  /* crest shield + banners + braziers */
  var crest=new kernel.THREE.Mesh(new kernel.THREE.CircleGeometry(1.25,28),
    kernel.std({map:kernel.makeTex(256,256,function(g){
      g.fillStyle="#e9e4da";g.beginPath();g.arc(128,128,126,0,7);g.fill();
      g.strokeStyle="#b08a3e";g.lineWidth=12;g.beginPath();g.arc(128,128,116,0,7);g.stroke();
      g.fillStyle="#a51f1c";g.fillRect(108,34,40,188);g.fillRect(48,84,160,40);
      g.strokeStyle="#7e1713";g.lineWidth=4;g.strokeRect(108,34,40,188);
    },false),roughness:.5,metalness:.3}));
  crest.position.set(x+side*2.24,9.2,GATE_Z);crest.rotation.y=side<0?-Math.PI/2:Math.PI/2;
  kernel.scene.add(crest);
  [GATE_Z-3.4,GATE_Z+3.4].forEach(function(z){
    kernel.bannerPole(x-side*2.35,10.4,z,Math.PI/2,kernel.texBannerKoB,1.05);});
  [GATE_Z-GATE_W/2-0.4,GATE_Z+GATE_W/2+0.4].forEach(function(z){
    kernel.lathe("darkSteel",x-side*3.4,0,z,[[0.4,0],[0.16,0.2],[0.12,1.0],[0.52,1.25],[0.58,1.45],[0.4,1.5]],12);
    kernel.sph("lampGlow",x-side*3.4,1.62,z,0.36,{sy:0.62});
    kernel.solid(x-side*3.4,z,0.9,0.9,0,1.8);
    kernel.lampPts.push(new kernel.V3(x-side*3.4,1.9,z));
  });
  /* double steel doors (animated) */
  var doors=[];
  [-1,1].forEach(function(s){
    var pivot=new kernel.THREE.Group();
    pivot.position.set(x,0,GATE_Z+s*GATE_W/2);
    var dg=new kernel.THREE.Group();
    var leaf=new kernel.THREE.Mesh(new kernel.THREE.BoxGeometry(0.32,6.4,GATE_W/2),
      kernel.std({map:kernel.texDoor,roughness:.62,metalness:.35}));
    leaf.position.set(0,3.2,-s*GATE_W/4);leaf.castShadow=true;leaf.receiveShadow=true;
    dg.add(leaf);
    for(var i=0;i<4;i++){
      var band=new kernel.THREE.Mesh(new kernel.THREE.BoxGeometry(0.44,0.3,GATE_W/2-0.2),kernel.MAT.darkSteel);
      band.position.set(0,0.7+i*1.75,-s*GATE_W/4);band.castShadow=true;dg.add(band);}
    for(var k=0;k<7;k++){
      var spike=new kernel.THREE.Mesh(new kernel.THREE.ConeGeometry(0.13,0.8,8),kernel.MAT.silver);
      spike.position.set(0,6.75,-s*(0.4+k*(GATE_W/2-0.8)/6));dg.add(spike);}
    var ring=new kernel.THREE.Mesh(new kernel.THREE.TorusGeometry(0.42,0.06,8,22),kernel.MAT.brass);
    ring.position.set(-side*0.32,3.0,-s*(GATE_W/2-0.7));ring.rotation.y=Math.PI/2;dg.add(ring);
    var cross1=new kernel.THREE.Mesh(new kernel.THREE.BoxGeometry(0.1,2.6,0.5),kernel.MAT.red);
    cross1.position.set(-side*0.22,4.3,-s*GATE_W/4);dg.add(cross1);
    var cross2=new kernel.THREE.Mesh(new kernel.THREE.BoxGeometry(0.1,0.5,1.8),kernel.MAT.red);
    cross2.position.set(-side*0.22,4.75,-s*GATE_W/4);dg.add(cross2);
    kernel.mergeStatic(dg);pivot.add(dg);kernel.scene.add(pivot);
    doors.push({pivot:pivot,s:s});
  });
  /* winch lever inside */
  var lx=x-side*4.6,lz=GATE_Z+GATE_W/2+1.6;
  kernel.box("stone",lx,0.5,lz,1.3,1.0,1.0);
  kernel.cyl("darkSteel",lx,1.25,lz,0.42,0.42,0.8,14,{rx:Math.PI/2});
  for(var i=0;i<8;i++){var a=i/8*6.283;
    kernel.cyl("darkWood",lx+Math.cos(a)*0.62,1.25+Math.sin(a)*0.62,lz,0.045,0.045,0.9,6,{rz:a+Math.PI/2});}
  kernel.solid(lx,lz,1.4,1.2,0,1.6);
  var col=kernel.solid(x,GATE_Z,1.2,GATE_W,0,7);col.off=true;
  kernel.gates[side<0?"west":"east"]={side:side,doors:doors,open:1,target:1,col:col,lever:new kernel.V3(lx,0,lz),
    name:side<0?"西門（雪原）":"東門（峽谷）"};
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ============ city walls, gates, towers ============ */
WALL_H = 6.6;
GATE_Z = 4;
GATE_W = 9;

/* perimeter with west + east gates */
wallRun(-48,-36,48,-36);

wallRun(-48,36,48,36);

wallRun(-48,-36,-48,GATE_Z-GATE_W/2-2.6);

wallRun(-48,GATE_Z+GATE_W/2+2.6,-48,36);

wallRun(48,-36,48,GATE_Z-GATE_W/2-2.6);

wallRun(48,GATE_Z+GATE_W/2+2.6,48,36);

[[-48,-36],[48,-36],[-48,36],[48,36]].forEach(function(p){wallTower(p[0],p[1],3.6,10.5,true)});

wallTower(0,-36,3.0,9.5,false);
wallTower(-24,36,3.0,9.5,true);
wallTower(24,36,3.0,9.5,false);


kernel.gates = {};

buildGate(-1);
buildGate(1);

/* stairs to the west wall walk */
(function(){
  var x0=-44.9,z0=-7,z1=-25,steps=22;
  for(var i=0;i<steps;i++){var t=i/(steps-1),z=kernel.lerp(z0,z1,t),h=kernel.lerp(0.3,WALL_H,t);
    kernel.box("stone",x0,h/2,z,2.9,h,1.0);
    kernel.box("steel",x0,h+0.05,z+0.42,2.9,0.1,0.16);}
  kernel.surfaces.push({x1:x0-1.45,z1:z1-0.6,x2:x0+1.45,z2:z0+0.8,axis:"z",h0:WALL_H,h1:0});
  /* railing */
  for(var k=0;k<=8;k++){var t2=k/8,z2=kernel.lerp(z0,z1,t2),h2=kernel.lerp(0,WALL_H,t2);
    kernel.cyl("darkSteel",x0+1.38,h2+0.55,z2,0.05,0.05,1.1,8);}
  var railLen=Math.hypot(z1-z0,WALL_H);
  kernel.cyl("darkSteel",x0+1.38,WALL_H/2+1.1,(z0+z1)/2,0.055,0.055,railLen,8,
    {rx:Math.PI/2-Math.atan2(WALL_H,Math.abs(z1-z0))});
  /* east stairs too */
  var ex=44.9,ez0=15,ez1=33;
  for(var j=0;j<steps;j++){var t3=j/(steps-1),z3=kernel.lerp(ez0,ez1,t3),h3=kernel.lerp(0.3,WALL_H,t3);
    kernel.box("stone",ex,h3/2,z3,2.9,h3,1.0);kernel.box("steel",ex,h3+0.05,z3-0.42,2.9,0.1,0.16);}
  kernel.surfaces.push({x1:ex-1.45,z1:ez0-0.8,x2:ex+1.45,z2:ez1+0.6,axis:"z",h0:0,h1:WALL_H});
  /* landings that meet the wall walk, with end parapets */
  kernel.box("stone",x0,WALL_H/2,-27.2,2.9,WALL_H,3.6);
  kernel.box("steel",x0,WALL_H-0.7,-27.2,3.1,0.7,3.8);
  kernel.deck(x0,-27.2,3.0,3.8,WALL_H);
  kernel.solid(x0,-29.0,3.0,0.45,WALL_H,WALL_H+1.15);
  kernel.box("stone",x0,WALL_H+0.55,-29.0,2.9,1.1,0.4);
  kernel.box("stone",ex,WALL_H/2,35.0,2.9,WALL_H,2.6);
  kernel.deck(ex,34.6,3.0,3.2,WALL_H);
  kernel.solid(ex,36.0,3.0,0.45,WALL_H,WALL_H+1.15);
})();
}
