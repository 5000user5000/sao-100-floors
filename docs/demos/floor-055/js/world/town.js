/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 城鎮生活區
 * 職責：民房、鍛冶巷、訓練場、倉庫、商隊驛站、廣場
 * 來源：原單檔 index.html 第 1183–1462 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：MAT, V3, bannerPole, barrel, box, cone, crate, cyl, flag, groundPlane, lampPost, lampPts, lathe, lerp, makeTex, mergeStatic, pine, prismGeo, put, rbox, rr, scene, signTex, solid, speckle, sph, stains, std, texBannerDDA, texBannerKoB, texBannerRed, texBoard, texDoor, texRoute, texSand, texWood, windowUnit
 * 匯出（kernel 共享）：dummies, forgeFire
 */

let kernel;



/* ============ town buildings ============ */
function house(x,z,w,d,h,ry,opt){
  opt=opt||{};
  var c=Math.cos(ry),s=Math.sin(ry);
  function L(lx,lz){return [x+lx*c+lz*s, z-lx*s+lz*c]}
  var p;
  kernel.box("stone",x,h*0.22,z,w,h*0.44,d,{ry:ry});
  kernel.box(opt.steel?"steel":"plaster",x,h*0.44+h*0.28,z,w-0.24,h*0.56,d-0.24,{ry:ry});
  kernel.box("darkSteel",x,0.4,z,w+0.3,0.8,d+0.3,{ry:ry});
  kernel.box("darkWood",x,h*0.45,z,w+0.14,0.24,d+0.14,{ry:ry});
  kernel.box("darkWood",x,h+0.02,z,w+0.2,0.26,d+0.2,{ry:ry});
  /* timber frame on the front */
  var fz=d/2+0.02;
  for(var i=0;i<=4;i++){var lx=-w/2+0.3+i*(w-0.6)/4;p=L(lx,fz);
    kernel.box("darkWood",p[0],h*0.72,p[1],0.18,h*0.56,0.1,{ry:ry});}
  [-1,1].forEach(function(q){p=L(q*(w/2-1.0),fz);
    kernel.box("darkWood",p[0],h*0.72,p[1],0.15,h*0.62,0.09,{ry:ry,rz:q*0.6});});
  kernel.put("roof",kernel.prismGeo(w+1.1,opt.roofH||2.6,d+1.2),x,h+0.14,z,{ry:ry});
  p=L(0,0);
  kernel.cyl("darkSteel",x,h+0.14+(opt.roofH||2.6)+0.06,z,0.12,0.12,w+1.1,8,{rz:Math.PI/2,ry:ry});
  /* gable + chimney */
  p=L(w*0.28,0);
  kernel.box("stone",p[0],h+1.6,p[1],0.85,3.2,0.85,{ry:ry});
  kernel.box("darkSteel",p[0],h+3.3,p[1],1.1,0.3,1.1,{ry:ry});
  /* door + step + lantern */
  var dx=opt.doorX!==undefined?opt.doorX:-w*0.26;
  p=L(dx,d/2+0.08);
  kernel.box("stone",p[0],1.75,p[1],1.7,3.5,0.24,{ry:ry});
  var dm=new kernel.THREE.Mesh(new kernel.THREE.BoxGeometry(1.25,2.9,0.14),kernel.std({map:kernel.texDoor,roughness:.7}));
  var dp=L(dx,d/2+0.2);dm.position.set(dp[0],1.45,dp[1]);dm.rotation.y=ry;dm.castShadow=true;kernel.scene.add(dm);
  kernel.put("darkSteel",kernel.prismGeo(2.1,0.65,0.85),dp[0],3.55,dp[1],{ry:ry});
  var lp=L(dx+1.25,d/2+0.45);
  kernel.box("lampGlow",lp[0],2.9,lp[1],0.26,0.4,0.26,{nouv:1});
  kernel.cone("darkSteel",lp[0],3.28,lp[1],0.32,0.3,4,{ry:Math.PI/4});
  /* windows */
  var n=Math.max(2,Math.round(w/3));
  for(var k=0;k<n;k++){var wx=-w/2+(k+0.5)*w/n;
    var wp=L(wx,d/2+0.06);
    kernel.windowUnit(wp[0],h*0.74,wp[1],ry,0.92,1.45,(k+ (opt.lit||0))%2===0);
    if(Math.abs(wx-dx)>1.6){var wp2=L(wx,d/2+0.08);
      kernel.windowUnit(wp2[0],1.9,wp2[1],ry,opt.shop?1.5:0.9,opt.shop?1.5:1.3,k%2===1);}}
  if(opt.shop){ /* striped awning + counter */
    var ap=L(w*0.16,d/2+1.0);
    var awnTex=kernel.makeTex(256,128,function(g,ww,hh){
      for(var i=0;i<8;i++){g.fillStyle=i%2?(opt.awn||"#8c1d18"):"#e6ddc9";g.fillRect(i*ww/8,0,ww/8,hh);}
      kernel.stains(g,ww,hh,8,"rgba(60,50,40,1)",0.2);
      g.fillStyle="rgba(0,0,0,.18)";g.fillRect(0,hh-16,ww,16);
    },false);
    var awn=new kernel.THREE.Mesh(new kernel.THREE.BoxGeometry(w*0.58,0.09,2.2),kernel.std({map:awnTex,roughness:.92}));
    awn.position.set(ap[0],3.35,ap[1]);awn.rotation.y=ry;awn.rotateX(0.38);
    awn.castShadow=true;kernel.scene.add(awn);
    [-1,1].forEach(function(q){var pp=L(w*0.16+q*w*0.27,d/2+1.95);
      kernel.cyl("darkWood",pp[0],1.45,pp[1],0.06,0.06,2.9,8);kernel.solid(pp[0],pp[1],0.3,0.3,0,3);});
    var cp=L(w*0.16,d/2+1.15);
    kernel.box("wood",cp[0],0.55,cp[1],w*0.52,1.1,0.9,{ry:ry});
    kernel.box("darkWood",cp[0],1.16,cp[1],w*0.56,0.12,1.05,{ry:ry});
    kernel.solid(cp[0],cp[1],Math.abs(Math.cos(ry))>0.7?w*0.56:1.1,Math.abs(Math.cos(ry))>0.7?1.1:w*0.56,0,1.3);
  }
  if(opt.sign){
    var sp=L(opt.signX||0,d/2+0.34);
    var sm=new kernel.THREE.Mesh(new kernel.THREE.PlaneGeometry(opt.signW||4.6,(opt.signW||4.6)*0.31),
      kernel.std({map:kernel.signTex(opt.sign,opt.sub),roughness:.55,metalness:.2}));
    sm.position.set(sp[0],opt.signY||(h*0.45+0.75),sp[1]);sm.rotation.y=ry;kernel.scene.add(sm);
    var sb=L(opt.signX||0,d/2+0.24);
    kernel.box("darkSteel",sb[0],(opt.signY||(h*0.45+0.75)),sb[1],(opt.signW||4.6)+0.2,(opt.signW||4.6)*0.31+0.2,0.08,{ry:ry});
  }
  if(opt.banner){var bp=L(w/2-0.9,d/2+0.5);kernel.bannerPole(bp[0],h-0.3,bp[1],ry,opt.banner,0.85);}
  kernel.solid(x,z,w+0.3,d+0.3,0,h+3,ry);
  return L;
}


function cart(x,z,ry,loaded){
  var g=new kernel.THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;kernel.scene.add(g);
  function M(geo,mat,px,py,pz,o){var m=new kernel.THREE.Mesh(geo,mat);m.position.set(px,py,pz);
    if(o)m.rotation.set(o[0]||0,o[1]||0,o[2]||0);m.castShadow=true;m.receiveShadow=true;g.add(m);return m}
  M(new kernel.THREE.BoxGeometry(3.4,0.18,1.9),kernel.MAT.wood,0,1.05,0);
  [-1,1].forEach(function(s){
    M(new kernel.THREE.BoxGeometry(3.4,0.85,0.12),kernel.MAT.wood,0,1.55,s*0.95);
    for(var i=0;i<6;i++)M(new kernel.THREE.BoxGeometry(0.12,0.95,0.16),kernel.MAT.darkWood,-1.5+i*0.6,1.58,s*0.97);
    var wheel=new kernel.THREE.Group();wheel.position.set(-0.3,0.85,s*1.08);g.add(wheel);
    var rimM=new kernel.THREE.Mesh(new kernel.THREE.TorusGeometry(0.82,0.09,8,26),kernel.MAT.darkWood);
    rimM.castShadow=true;wheel.add(rimM);
    var tyre=new kernel.THREE.Mesh(new kernel.THREE.TorusGeometry(0.88,0.045,8,26),kernel.MAT.darkSteel);wheel.add(tyre);
    for(var k=0;k<7;k++){var a=k/7*6.283;
      var sp=new kernel.THREE.Mesh(new kernel.THREE.CylinderGeometry(0.045,0.045,1.56,6),kernel.MAT.wood);
      sp.rotation.z=a;wheel.add(sp);}
    var hub=new kernel.THREE.Mesh(new kernel.THREE.CylinderGeometry(0.2,0.2,0.24,12),kernel.MAT.darkSteel);
    hub.rotation.x=Math.PI/2;wheel.add(hub);
    M(new kernel.THREE.CylinderGeometry(0.06,0.06,2.6,8),kernel.MAT.darkWood,2.6,0.92,s*0.62,[0,0,Math.PI/2-0.1]);
  });
  M(new kernel.THREE.BoxGeometry(0.12,0.85,1.9),kernel.MAT.wood,-1.7,1.55,0);
  M(new kernel.THREE.BoxGeometry(0.12,0.6,1.9),kernel.MAT.wood,1.7,1.42,0);
  M(new kernel.THREE.CylinderGeometry(0.07,0.07,2.3,8),kernel.MAT.darkSteel,-0.3,0.85,0,[Math.PI/2,0,0]);
  if(loaded){
    [[-1.05,1.65,-0.42,1.05],[-1.05,1.65,0.48,0.95],[0.05,1.6,-0.4,0.95],[0.1,1.62,0.5,1.0],[-0.5,2.55,0.05,0.9]].forEach(function(p){
      var c=M(new kernel.THREE.RoundedBoxGeometry(p[3],p[3]*0.9,p[3]*0.9,2,0.05),kernel.MAT.wood,p[0],p[1],p[2],[0,kernel.rr(-.14,.14),0]);
      M(new kernel.THREE.BoxGeometry(p[3]+0.04,0.1,p[3]*0.9+0.04),kernel.MAT.darkWood,p[0],p[1]+p[3]*0.28,p[2]);});
    var tarp=M(new kernel.THREE.SphereGeometry(1.15,16,10,0,6.3,0,1.25),kernel.MAT.canvas,1.05,1.35,0);
    tarp.scale.set(0.85,0.72,0.85);
    var pole=M(new kernel.THREE.CylinderGeometry(0.04,0.04,2.6,8),kernel.MAT.darkWood,-1.75,2.6,-0.85);
  }
  kernel.solid(x,z,Math.abs(Math.cos(ry))>0.7?4.4:2.6,Math.abs(Math.cos(ry))>0.7?2.6:4.4,0,2.2);
  kernel.mergeStatic(g);
  return g;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* south avenue: outfitters for three climates */
house(-34,28.5,12,8.5,7.6,Math.PI,{shop:true,sign:"雪原裝備",sub:"西山 · 防寒 · 水晶",awn:"#2c4a6a",banner:kernel.texBannerKoB});

house(-19.5,29,11,8,8.6,Math.PI,{shop:true,sign:"結晶與藥水",sub:"回復 · 解毒 · 轉移",awn:"#2e5a44"});

house(-6,28.5,12,8.5,7.2,Math.PI,{shop:true,sign:"鐵砧食堂",sub:"攻略組的早餐",awn:"#8c1d18",lit:1});

house(8,29,11,8,9.2,Math.PI,{sign:"鋼鐵旅店",sub:"長租 · 浴場 · 情報",banner:kernel.texBannerRed});

house(20.5,28.5,10,8.5,7.8,Math.PI,{shop:true,sign:"峽谷補給",sub:"水袋 · 乾糧 · 繩索",awn:"#8a6a2e"});

/* north-west life quarter + forge lane */
house(-36,-24,11,8,8.4,Math.PI/2,{sign:"圈內公寓",sub:"生活玩家長租"});

house(-36,-10,10,7.5,7.4,Math.PI/2,{shop:true,sign:"浴場",sub:"雪原回來先泡湯",awn:"#3a5a6e"});

house(37,-27,12,8,8.8,-Math.PI/2,{sign:"兵營",sub:"血盟騎士團 · 前鋒隊",steel:true,banner:kernel.texBannerKoB});


/* forge: open smithy with furnace */


(function(){
  var x=-31,z=17;
  kernel.box("stone",x,2.4,z+3.4,13,4.8,1.2);
  kernel.box("stone",x-6.2,2.4,z,1.2,4.8,8);
  kernel.box("stone",x+6.2,2.4,z+1.5,1.2,4.8,5);
  [-6.2,-2.2,2.2,6.2].forEach(function(o){
    kernel.cyl("darkWood",x+o,2.6,z-3.6,0.17,0.2,5.2,10);kernel.solid(x+o,z-3.6,0.5,0.5,0,5);});
  kernel.put("roof",kernel.prismGeo(14.6,3.0,9.6),x,5.3,z,{});
  kernel.box("darkWood",x,5.15,z-3.6,13.4,0.3,0.3);
  var sm=new kernel.THREE.Mesh(new kernel.THREE.PlaneGeometry(5.6,1.75),
    kernel.std({map:kernel.signTex("鍛爐巷 · 重鍛鋼工坊","格朗札姆重鍛鋼 / 暗銀合金"),roughness:.55}));
  sm.position.set(x,6.1,z-4.35);sm.rotation.y=Math.PI;kernel.scene.add(sm);
  /* furnace */
  kernel.lathe("stone",x-3.6,0,z+1.6,[[1.7,0],[1.55,0.5],[1.25,1.8],[0.95,3.0],[0.55,4.4],[0.62,5.6],[0.5,5.9]],16);
  kernel.box("black",x-3.6,1.05,z+0.35,1.35,1.5,0.7,{nouv:1});
  kernel.forgeFire=new kernel.THREE.Mesh(new kernel.THREE.SphereGeometry(0.58,14,10),
    kernel.std({color:0xffc46a,emissive:0xff7a1e,emissiveIntensity:2.6,roughness:.6}));
  kernel.forgeFire.position.set(x-3.6,0.95,z+0.25);kernel.forgeFire.scale.set(1,0.78,0.6);kernel.scene.add(kernel.forgeFire);
  var fl=new kernel.THREE.PointLight(0xff8a30,46,19,1.9);fl.position.set(x-3.6,1.6,z-0.6);kernel.scene.add(fl);
  kernel.forgeFire.userData.light=fl;
  kernel.solid(x-3.6,z+1.6,3.2,3.2,0,6);
  /* anvil, quench trough, weapon racks, ingots */
  kernel.lathe("darkWood",x+0.4,0,z+0.4,[[0.5,0],[0.44,0.55],[0.5,0.7]],12);
  kernel.box("darkSteel",x+0.4,0.98,z+0.4,1.35,0.34,0.46);
  kernel.cone("darkSteel",x+1.35,0.98,z+0.4,0.2,0.7,10,{rz:-Math.PI/2});
  kernel.box("darkSteel",x+0.4,0.76,z+0.4,0.55,0.22,0.4);
  kernel.solid(x+0.4,z+0.4,1.3,0.9,0,1.3);
  kernel.box("wood",x+2.6,0.42,z+0.6,1.9,0.84,0.8);
  kernel.box("crystal",x+2.6,0.86,z+0.6,1.7,0.07,0.62,{nouv:1});
  kernel.solid(x+2.6,z+0.6,2.0,0.9,0,1.0);
  [x+4.6,x-0.6].forEach(function(rx,ri){
    var rz=ri?z+2.9:z+1.2;
    kernel.box("darkWood",rx,1.15,rz,2.6,2.3,0.18);
    kernel.box("darkWood",rx,2.2,rz-0.25,2.6,0.14,0.5);
    for(var i=0;i<6;i++){var sx=rx-1.05+i*0.42;
      kernel.box("silver",sx,1.25,rz-0.32,0.07,1.7,0.16,{nouv:1});
      kernel.box("brass",sx,2.14,rz-0.32,0.4,0.08,0.1);
      kernel.cyl("darkWood",sx,2.36,rz-0.32,0.045,0.045,0.34,6);}
    kernel.solid(rx,rz,2.7,0.8,0,2.4);
  });
  for(var i=0;i<9;i++)kernel.rbox("steel",x-6.6+ (i%3)*0.62,0.18+Math.floor(i/3)*0.3,z-1.6,0.56,0.26,0.3,{ry:kernel.rr(-.1,.1)});
  kernel.barrel(x+6.8,z-2.4);kernel.barrel(x+7.6,z-1.5);kernel.crate(x-7.6,z-2.8,1.1,0.3);
  kernel.solid(x,z+3.4,13.2,1.4,0,5);kernel.solid(x-6.2,z,1.4,8.2,0,5);kernel.solid(x+6.2,z+1.5,1.4,5.2,0,5);
  kernel.lampPts.push(new kernel.V3(x-3.6,2,z-1));
})();


/* training ground (NE): sparring ring, dummies, targets */
kernel.dummies = [];

(function(){
  var x=31,z=-13;
  kernel.groundPlane(kernel.texSand,x,z,24,17,0.025,[5,3.6]);
  var ring=new kernel.THREE.Mesh(new kernel.THREE.RingGeometry(4.4,4.85,44),
    kernel.std({color:0xe8e2d2,roughness:.9}));
  ring.rotation.x=-Math.PI/2;ring.position.set(x-2,0.06,z);ring.receiveShadow=true;kernel.scene.add(ring);
  var ring2=new kernel.THREE.Mesh(new kernel.THREE.RingGeometry(1.1,1.32,32),kernel.std({color:0x8c1d18,roughness:.9}));
  ring2.rotation.x=-Math.PI/2;ring2.position.set(x-2,0.06,z);kernel.scene.add(ring2);
  /* fence with two openings */
  function fence(x1,z1,x2,z2){
    var len=Math.hypot(x2-x1,z2-z1),n=Math.floor(len/1.9),ry=Math.atan2(x2-x1,z2-z1)+Math.PI/2;
    for(var i=0;i<=n;i++){var t=i/n,px=kernel.lerp(x1,x2,t),pz=kernel.lerp(z1,z2,t);
      kernel.box("darkWood",px,0.72,pz,0.16,1.45,0.16,{ry:ry});
      kernel.cone("darkWood",px,1.58,pz,0.15,0.3,4,{ry:Math.PI/4});}
    [0.55,1.18].forEach(function(y){
      kernel.box("wood",(x1+x2)/2,y,(z1+z2)/2,len,0.13,0.08,{ry:ry});});
    kernel.solid((x1+x2)/2,(z1+z2)/2,Math.abs(x2-x1)>Math.abs(z2-z1)?len:0.4,
      Math.abs(x2-x1)>Math.abs(z2-z1)?0.4:len,0,1.5);
  }
  fence(x-12,z-8.5,x+12,z-8.5);
  fence(x+12,z-8.5,x+12,z+8.5);
  fence(x-12,z+8.5,x-3,z+8.5);fence(x+2.5,z+8.5,x+12,z+8.5);
  fence(x-12,z-8.5,x-12,z-2.5);fence(x-12,z+2.5,x-12,z+8.5);
  /* training dummies: straw torso, steel helm, target rings */
  [[x+6.5,z-5.5,-0.6],[x+9.2,z-2.2,-1.1],[x+9.2,z+2.6,-1.7],[x+6.5,z+5.8,-2.3]].forEach(function(p,i){
    var g=new kernel.THREE.Group();g.position.set(p[0],0,p[1]);g.rotation.y=p[2];kernel.scene.add(g);
    var body=new kernel.THREE.Group();g.add(body);
    function M(geo,mat,px,py,pz,o){var m=new kernel.THREE.Mesh(geo,mat);m.position.set(px,py,pz);
      if(o){m.rotation.set(o[0]||0,o[1]||0,o[2]||0)}m.castShadow=true;body.add(m);return m}
    M(new kernel.THREE.CylinderGeometry(0.09,0.13,1.15,10),kernel.MAT.darkWood,0,0.57,0);
    M(new kernel.THREE.CylinderGeometry(0.55,0.7,0.22,14),kernel.MAT.stone,0,0.11,0);
    var straw=kernel.std({map:kernel.texWood,color:0xd8bc82,roughness:.95});
    var torso=M(new kernel.THREE.CapsuleGeometry(0.34,0.62,6,14),straw,0,1.62,0);torso.scale.set(1.12,1,0.78);
    [1.28,1.62,1.96].forEach(function(y){
      var t=M(new kernel.THREE.TorusGeometry(0.37,0.035,6,20),kernel.MAT.darkWood,0,y,0,[Math.PI/2,0,0]);t.scale.set(1.1,0.8,1);});
    var plate=M(new kernel.THREE.CylinderGeometry(0.4,0.44,0.72,14,1,true,-0.9,1.8),kernel.MAT.steel,0,1.72,0.02);
    plate.material=kernel.MAT.steel;
    var tgt=new kernel.THREE.Mesh(new kernel.THREE.CircleGeometry(0.27,24),kernel.std({map:kernel.makeTex(128,128,function(gg){
      [[62,"#e8e2d2"],[48,"#2c333c"],[34,"#e8e2d2"],[21,"#a51f1c"],[9,"#e8c46a"]].forEach(function(r){
        gg.fillStyle=r[1];gg.beginPath();gg.arc(64,64,r[0],0,7);gg.fill();});
    },false),roughness:.8}));
    tgt.position.set(0,1.72,0.42);body.add(tgt);
    M(new kernel.THREE.SphereGeometry(0.24,16,12),straw,0,2.42,0);
    var helm=M(new kernel.THREE.SphereGeometry(0.28,16,10,0,6.3,0,1.7),kernel.MAT.steel,0,2.46,0);
    M(new kernel.THREE.BoxGeometry(0.08,0.34,0.5),kernel.MAT.red,0,2.82,-0.05,[0.3,0,0]);
    [-1,1].forEach(function(s){
      M(new kernel.THREE.CylinderGeometry(0.07,0.09,0.95,8),kernel.MAT.darkWood,s*0.62,1.98,0,[0,0,s*1.25]);
      M(new kernel.THREE.SphereGeometry(0.17,10,8),straw,s*1.02,1.8,0);});
    kernel.solid(p[0],p[1],0.9,0.9,0,2.6);
    kernel.mergeStatic(body);
    kernel.dummies.push({g:g,body:body,x:p[0],z:p[1],wob:0,hp:9999,name:"訓練假人"});
  });
  /* archery targets + racks + banner arch */
  [x-8.5,x-5.5].forEach(function(tx){
    kernel.cyl("darkWood",tx,0.9,z-7.2,0.08,0.1,1.8,8);
    kernel.cyl("canvas",tx,2.0,z-7.2,0.85,0.85,0.18,22,{rx:Math.PI/2});
    var t=new kernel.THREE.Mesh(new kernel.THREE.CircleGeometry(0.82,26),kernel.std({map:kernel.makeTex(192,192,function(gg){
      [[94,"#e8e2d2"],[74,"#2c333c"],[54,"#3a6a9c"],[36,"#a51f1c"],[17,"#e8c46a"]].forEach(function(r){
        gg.fillStyle=r[1];gg.beginPath();gg.arc(96,96,r[0],0,7);gg.fill();});
      kernel.speckle(gg,192,192,300,["#6a5a40"],1,3,.5);
    },false),roughness:.9}));
    t.position.set(tx,2.0,z-7.08);kernel.scene.add(t);
    kernel.solid(tx,z-7.2,1.2,0.6,0,2.6);
  });
  var sm=new kernel.THREE.Mesh(new kernel.THREE.PlaneGeometry(5.2,1.6),
    kernel.std({map:kernel.signTex("訓練場","血盟騎士團 · 每日對練"),roughness:.55}));
  sm.position.set(x-0.2,4.6,z+8.7);kernel.scene.add(sm);
  [x-3.2,x+2.8].forEach(function(px){
    kernel.cyl("darkSteel",px,2.5,z+8.7,0.09,0.13,5.0,10);
    kernel.sph("brass",px,5.2,z+8.7,0.17);kernel.solid(px,z+8.7,0.4,0.4,0,5);});
  kernel.bannerPole(x-3.2,4.9,z+8.9,0,kernel.texBannerKoB,0.8);
  kernel.bannerPole(x+2.8,4.9,z+8.9,0,kernel.texBannerRed,0.8);
  kernel.crate(x-10.5,z+6.8,1.0,0.2);kernel.barrel(x-9.2,z+7.2);kernel.barrel(x+10.8,z+7.4);
})();


/* quartermaster warehouse (SE) */
(function(){
  var x=35,z=22;
  kernel.box("stone",x,3.2,z,17,6.4,11);
  kernel.box("steel",x,7.4,z,16.4,2.2,10.4);
  kernel.put("roof",kernel.prismGeo(18.2,4.2,12.4),x,8.5,z,{});
  kernel.cyl("darkSteel",x,12.85,z,0.15,0.15,18.2,8,{rz:Math.PI/2});
  [-7,-3.5,3.5,7].forEach(function(o){
    kernel.box("stone",x+o,3.4,z-5.7,0.9,6.8,0.7);
    kernel.windowUnit(x+o*0.72,7.4,z-5.25,Math.PI,0.85,1.3,false);});
  /* great sliding doors, one open */
  kernel.box("black",x-1.5,2.7,z-5.55,6.4,5.4,0.3,{nouv:1});
  var d1=new kernel.THREE.Mesh(new kernel.THREE.BoxGeometry(3.2,5.4,0.2),kernel.std({map:kernel.texDoor,roughness:.6,metalness:.3}));
  d1.position.set(x+3.4,2.7,z-5.85);d1.castShadow=true;kernel.scene.add(d1);
  var d2=d1.clone();d2.position.set(x-6.6,2.7,z-5.95);kernel.scene.add(d2);
  kernel.box("darkSteel",x-1.5,5.75,z-5.8,13.5,0.3,0.3);
  /* visible stores inside the opening */
  for(var i=0;i<7;i++)kernel.crate(x-3.6+(i%4)*1.25,z-4.2-Math.floor(i/4)*0.2,1.12,kernel.rr(-.12,.12),Math.floor(i/4)*1.14);
  var sm=new kernel.THREE.Mesh(new kernel.THREE.PlaneGeometry(6.8,2.1),
    kernel.std({map:kernel.signTex("軍需倉庫","結晶 · 乾糧 · 修理素材"),roughness:.55}));
  sm.position.set(x,9.6,z-6.35);sm.rotation.y=Math.PI;kernel.scene.add(sm);
  kernel.bannerPole(x-8.8,8.2,z-5.6,Math.PI,kernel.texBannerKoB,1.15);
  kernel.bannerPole(x+8.8,8.2,z-5.6,Math.PI,kernel.texBannerKoB,1.15);
  kernel.solid(x,z,17.4,11.4,0,12);
  /* yard: crates, barrels, crystal cases, cart */
  kernel.crate(x-9.5,z-8.6,1.2,0.15);kernel.crate(x-8.1,z-8.9,1.05,-0.1);kernel.crate(x-8.8,z-8.7,0.95,0.4,1.18);
  kernel.crate(x+7.5,z-8.8,1.15,0.05);kernel.crate(x+8.9,z-8.4,1.0,0.5);
  kernel.barrel(x-11,z-7.6);kernel.barrel(x-10.2,z-6.8);kernel.barrel(x+10.4,z-7.4);kernel.barrel(x+9.7,z-6.5);
  for(var k=0;k<5;k++){
    kernel.rbox("darkSteel",x-2.5+k*1.15,0.32,z-9.6,0.95,0.64,0.7,{ry:kernel.rr(-.06,.06)});
    kernel.sph("crystal",x-2.5+k*1.15,0.78,z-9.6,0.17,{sy:1.5});}
  kernel.solid(x-0.2,z-9.6,6.2,1.0,0,1.0);
})();

/* caravan staging by the plaza + route board + checkpoint */
cart(-13.5,13.5,0.35,true);

cart(-18.5,17.5,0.5,true);

cart(26,12.5,-1.2,false);

kernel.flag(-15.2,4.15,12.6,0.4,kernel.texBannerDDA,0.85,1.3,2.2);

(function(){
  /* route board: Granzam ⇄ Pani */
  var x=-9.5,z=10.5,ry=0.55;
  [-1.5,1.5].forEach(function(o){
    kernel.cyl("darkWood",x+o*Math.cos(ry),1.5,z-o*Math.sin(ry),0.09,0.12,3.0,10);});
  kernel.box("darkWood",x,2.15,z,3.7,2.5,0.16,{ry:ry});
  kernel.put("roof",kernel.prismGeo(4.2,0.7,0.9),x,3.45,z,{ry:ry});
  var m=new kernel.THREE.Mesh(new kernel.THREE.PlaneGeometry(3.4,2.26),kernel.std({map:kernel.texRoute,roughness:.85}));
  m.position.set(x+Math.sin(ry)*0.12,2.15,z+Math.cos(ry)*0.12);m.rotation.y=ry;kernel.scene.add(m);
  kernel.solid(x,z,3.4,0.7,0,3.6,ry);
  /* bulletin board */
  var bx=9,bz=11.5,bry=-0.5;
  [-1.7,1.7].forEach(function(o){
    kernel.cyl("darkSteel",bx+o*Math.cos(bry),1.6,bz-o*Math.sin(bry),0.09,0.13,3.2,10);});
  kernel.box("darkSteel",bx,2.25,bz,4.2,2.8,0.18,{ry:bry});
  kernel.put("roof",kernel.prismGeo(4.8,0.8,1.0),bx,3.7,bz,{ry:bry});
  var bm=new kernel.THREE.Mesh(new kernel.THREE.PlaneGeometry(3.9,2.58),kernel.std({map:kernel.texBoard,roughness:.85}));
  bm.position.set(bx+Math.sin(bry)*0.13,2.25,bz+Math.cos(bry)*0.13);bm.rotation.y=bry;kernel.scene.add(bm);
  kernel.solid(bx,bz,3.8,0.7,0,3.8,bry);
  kernel.lampPts.push(kernel.lampPost(6.4,13.6),kernel.lampPost(-6.6,13.2));
  /* DDA checkpoint pavilion north of plaza */
  var cx=-14,cz2=-7;
  [[-2.6,-2],[2.6,-2],[-2.6,2],[2.6,2]].forEach(function(p){
    kernel.cyl("darkSteel",cx+p[0],1.9,cz2+p[1],0.09,0.12,3.8,10);kernel.solid(cx+p[0],cz2+p[1],0.4,0.4,0,4);});
  var canopy=new kernel.THREE.Mesh(new kernel.THREE.ConeGeometry(4.6,1.9,4),
    kernel.std({map:kernel.makeTex(256,128,function(g,w,h){
      for(var i=0;i<8;i++){g.fillStyle=i%2?"#22365c":"#d8dee8";g.fillRect(i*w/8,0,w/8,h);}
      kernel.stains(g,w,h,6,"rgba(40,44,54,1)",0.2);
    },false),roughness:.92,side:kernel.THREE.DoubleSide}));
  canopy.position.set(cx,4.75,cz2);canopy.rotation.y=Math.PI/4;canopy.scale.set(1.15,1,0.92);
  canopy.castShadow=true;kernel.scene.add(canopy);
  kernel.cyl("darkSteel",cx,6.1,cz2,0.05,0.05,1.4,8);
  kernel.flag(cx,6.75,cz2,0.3,kernel.texBannerDDA,1.0,1.5,0.7);
  kernel.box("wood",cx,0.55,cz2+0.6,3.6,1.1,1.0);
  kernel.box("darkWood",cx,1.16,cz2+0.6,3.85,0.12,1.2);
  kernel.solid(cx,cz2+0.6,3.9,1.3,0,1.3);
  var sm=new kernel.THREE.Mesh(new kernel.THREE.PlaneGeometry(4.4,1.36),
    kernel.std({map:kernel.signTex("神聖龍聯合 · 盤查哨","56F 帕尼駐在所","#1c2a44","#d8e2f0"),roughness:.55}));
  sm.position.set(cx,3.35,cz2+2.15);kernel.scene.add(sm);
  kernel.crate(cx+3.6,cz2+1.6,1.0,0.2);kernel.barrel(cx-3.7,cz2+1.4);
  /* plaza dressing */
  [[-11,-4],[11,-4],[-11,15],[13,16],[0,-11],[-20,4],[20,4],[-30,-2],[30,-1],[0,19],[-16,20],[16,20]].forEach(function(p){
    kernel.lampPts.push(kernel.lampPost(p[0],p[1]));});
  [[-8.5,-8.5],[8.5,-8.5],[-17,9.5],[17,9.5]].forEach(function(p,i){
    kernel.cyl("stone",p[0],0.42,p[1],1.25,1.45,0.84,16);
    kernel.cyl("trunk",p[0],0.9,p[1],1.12,1.12,0.16,16);
    kernel.pine(p[0],p[1],0.92,false);
    kernel.solid(p[0],p[1],2.7,2.7,0,1.0);
  });
  /* benches + banner masts down the avenue */
  [[-7,16.5,0],[7,16.5,0],[-7,-9.5,Math.PI],[7,-9.5,Math.PI],[-24,10.5,0],[24,10.5,0]].forEach(function(p){
    kernel.box("wood",p[0],0.52,p[1],2.4,0.12,0.62,{ry:p[2]});
    kernel.box("wood",p[0],0.98,p[1]-Math.cos(p[2])*0.34,2.4,0.5,0.1,{ry:p[2],rx:-0.16*Math.cos(p[2])});
    [-1,1].forEach(function(s){kernel.box("darkSteel",p[0]+s*1.0,0.26,p[1],0.14,0.52,0.66);});
    kernel.solid(p[0],p[1],2.5,0.9,0,1.0);
  });
  [-38,-26,26,38].forEach(function(x,i){
    [-3.5,11.5].forEach(function(z,j){
      kernel.cyl("darkSteel",x,4.4,z,0.07,0.13,8.8,10);
      kernel.sph("brass",x,9.05,z,0.19);
      kernel.lathe("stone",x,0,z,[[0.55,0],[0.42,0.35],[0.26,0.7]],12);
      kernel.bannerPole(x,8.5,z,0,(i+j)%2?kernel.texBannerKoB:kernel.texBannerRed,1.0);
      kernel.solid(x,z,0.8,0.8,0,9);
    });});
  kernel.crate(-24.5,-5.5,1.1,0.2);kernel.crate(-23.2,-5.9,0.95,-0.15);kernel.barrel(-25.6,-4.4);
  kernel.crate(18.5,-7,1.05,0.4);kernel.barrel(19.7,-6.2);kernel.barrel(19.2,-7.6);
  kernel.crate(12.5,22.5,1.1,0.1);kernel.crate(-13,23,1.0,-0.3);kernel.barrel(-14.2,22.2);
})();
}
