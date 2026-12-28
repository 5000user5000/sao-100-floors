/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 東側峽谷
 * 職責：乾燥峽谷、迷宮塔、枯樹、遠景
 * 來源：原單檔 index.html 第 1598–1683 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：bannerPole, box, cone, cyl, flushBuckets, lampPost, lampPts, pine, put, rnd, rock, rr, scene, signTex, solid, sph, std, texBannerRed
 * 匯出（kernel 共享）：nightLights
 */

let kernel;


/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ============ east: dry canyon + labyrinth tower ============ */
(function(){
  for(var i=0;i<40;i++){
    var x=kernel.rr(56,132),z=kernel.rr(-72,80);
    if(Math.abs(z-4)<8&&x<104)continue;
    kernel.rock(x,z,kernel.rr(0.6,2.4),"sandRock");
  }
  /* mesas and canyon walls：封閉剖面岩體（2026-12-27 重做接合）
     舊版 9 邊柱體＋中段圓盤層理會互相穿插、露破面縫隙；改為同心剖面環
     （角度噪聲各環一致、頂部收圓、底部封口），層理改剖面微凸，不再有
     切過鄰岩的平面。半徑收斂至 p[2]*0.5，減少岩體重疊穿插。 */
  function mesaGeo(baseR,h,seed){
    var prof=[[1.0,-0.06],[0.97,0.02],[0.90,0.22],[0.93,0.34],[0.82,0.52],
      [0.85,0.63],[0.72,0.80],[0.60,0.94],[0.52,1.0]];
    var seg=18,pos=[],uv=[],idx=[];
    var noise=[];for(var a=0;a<seg;a++)
      noise.push(1+0.10*Math.sin(seed+a*2.39)+0.06*Math.sin(seed*1.7+a*5.13));
    prof.forEach(function(pr,ri){
      for(var a2=0;a2<=seg;a2++){var ang=a2/seg*Math.PI*2;
        var r=baseR*pr[0]*noise[a2%seg];
        pos.push(Math.cos(ang)*r,pr[1]*h,Math.sin(ang)*r);
        uv.push(a2/seg*10,pr[1]*4);}});
    for(var ri2=0;ri2<prof.length-1;ri2++)for(var a3=0;a3<seg;a3++){
      var v0=ri2*(seg+1)+a3,v1=v0+1,v2=v0+seg+1,v3=v2+1;
      idx.push(v0,v2,v1,v1,v2,v3);}
    var topC=pos.length/3;pos.push(0,h*1.03,0);uv.push(5,4.1);
    var topRing=(prof.length-1)*(seg+1);
    for(var a4=0;a4<seg;a4++)idx.push(topRing+a4,topC,topRing+a4+1);
    var botC=pos.length/3;pos.push(0,-h*0.08,0);uv.push(5,0);
    for(var a5=0;a5<seg;a5++)idx.push(a5+1,botC,a5);
    var g=new kernel.THREE.BufferGeometry();
    g.setAttribute("position",new kernel.THREE.Float32BufferAttribute(pos,3));
    g.setAttribute("uv",new kernel.THREE.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();return g;
  }
  [[86,-34,26,15],[104,-52,34,20],[78,40,24,13],[108,46,36,19],[132,-16,30,24],
   [136,30,28,22],[66,-52,20,11],[62,62,22,12],[150,-58,44,28],[152,74,42,26]].forEach(function(p,mi){
    kernel.put("sandRock",mesaGeo(p[2]*0.5,p[3],mi*1.37+0.6),p[0],0,p[1],{ry:kernel.rnd()*3});
    /* 碰撞保留（收斂至岩體實寬，避免方形罩過大堵路） */
    if(p[0]<120)kernel.solid(p[0],p[1],p[2]*0.82,p[2]*0.82,0,p[3]);
  });
  /* dead trees + scrub */
  for(var j=0;j<16;j++){
    var x=kernel.rr(58,118),z=kernel.rr(-60,68);
    if(Math.abs(z-4)<7)continue;
    kernel.cyl("trunk",x,1.4,z,0.09,0.2,2.8,7,{rz:kernel.rr(-.14,.14)});
    for(var b=0;b<4;b++){var a=kernel.rnd()*6.28;
      kernel.cyl("trunk",x+Math.cos(a)*0.7,3.1+b*0.3,z+Math.sin(a)*0.7,0.02,0.07,1.7,6,
        {rz:Math.cos(a)*0.9,rx:-Math.sin(a)*0.9});}
    kernel.solid(x,z,0.5,0.5,0,3.4);
  }
  /* labyrinth tower: Aincrad's pillar to the next floor */
  var tx=118,tz=2;
  kernel.cyl("stone",tx,26,tz,13,17,52,20,{uv:[22,13]});
  kernel.cyl("steel",tx,14,tz,16.2,17.4,3.2,20);
  kernel.cyl("steel",tx,34,tz,14.4,15.2,2.6,20);
  kernel.cyl("stone",tx,54,tz,15.5,13.4,4.5,20);
  kernel.cyl("steel",tx,78,tz,10.5,13.5,46,16,{uv:[18,12]});
  for(var i2=0;i2<16;i2++){var a=i2/16*6.283;
    kernel.box("stone",tx+Math.cos(a)*16.4,7,tz+Math.sin(a)*16.4,1.6,14,1.2,{ry:-a+Math.PI/2});
    if(i2%2===0)kernel.box("winLit",tx+Math.cos(a)*14.9,22+(i2%4)*5,tz+Math.sin(a)*14.9,0.5,1.6,0.2,{ry:-a+Math.PI/2,nouv:1});
    kernel.box("darkSteel",tx+Math.cos(a)*15.2,57.5,tz+Math.sin(a)*15.2,0.8,3.2,0.5,{ry:-a+Math.PI/2});
  }
  /* entrance portal facing the city */
  kernel.box("stone",tx-16.5,6,tz,3.4,12,11);
  kernel.box("black",tx-18.2,4.4,tz,0.6,8.8,6.4,{nouv:1});
  for(var k=0;k<=12;k++){var aa=Math.PI*k/12;
    kernel.box(k%2?"steel":"stone",tx-18.3,7.6+Math.sin(aa)*3.4,tz+Math.cos(aa)*3.9,0.7,1.2,1.0,{rx:aa-Math.PI/2});}
  [-1,1].forEach(function(s){
    kernel.cyl("steel",tx-19,5.5,tz+s*5.4,0.85,1.15,11,12);
    kernel.cone("darkSteel",tx-19,12.4,tz+s*5.4,1.15,2.6,12);
    kernel.sph("lampGlow",tx-19,9.6,tz+s*5.4,0.42);
    kernel.solid(tx-19,tz+s*5.4,2.0,2.0,0,12);
    kernel.bannerPole(tx-18.6,11.5,tz+s*3.6,-Math.PI/2,kernel.texBannerRed,1.3);
  });
  var sm=new kernel.THREE.Mesh(new kernel.THREE.PlaneGeometry(7.4,2.3),
    kernel.std({map:kernel.signTex("迷宮區","第 55 層 · 裂谷鑄鐵君主（原創）"),roughness:.55}));
  sm.position.set(tx-18.45,12.9,tz);sm.rotation.y=-Math.PI/2;kernel.scene.add(sm);
  kernel.solid(tx,tz,33,33,0,90);
  /* warning totems + broken swords of the fallen */
  [[92,-3],[92,11],[76,-1]].forEach(function(p){
    kernel.cyl("darkWood",p[0],1.6,p[1],0.09,0.13,3.2,8);
    kernel.box("wood",p[0],2.9,p[1],1.7,0.62,0.1,{ry:kernel.rr(-.3,.3),rz:0.06});
    kernel.box("red",p[0],2.9,p[1]+0.07,0.14,0.44,0.05,{nouv:1});
    kernel.solid(p[0],p[1],0.5,0.5,0,3.2);
  });
  for(var s2=0;s2<9;s2++){
    var sx=kernel.rr(84,100),sz=kernel.rr(-8,18);
    kernel.box("silver",sx,0.55,sz,0.06,1.1,0.15,{rz:kernel.rr(-.3,.3),ry:kernel.rnd()*3,nouv:1});
    kernel.box("brass",sx,1.14,sz,0.42,0.07,0.09,{ry:kernel.rnd()*3});
  }
  kernel.lampPts.push(kernel.lampPost(56,0.5,4.8),kernel.lampPost(56,7.5,4.8));
  /* grassland hills north/south + far Aincrad rim */
  for(var h=0;h<22;h++){
    var hx=kernel.rr(-190,190),hz=(h%2?1:-1)*kernel.rr(86,170);
    kernel.sph("pine",hx,-kernel.rr(4,9),hz,kernel.rr(22,46),{sy:0.3,seg:14});
  }
  for(var t=0;t<30;t++){
    var px=kernel.rr(-70,70),pz=(t%2?1:-1)*kernel.rr(46,78);
    kernel.pine(px,pz,kernel.rr(0.9,1.5),px<-40);
  }
})();

kernel.flushBuckets();


/* night lamps: a few real point lights, rest is emissive */
kernel.nightLights = [];

[[0,-6],[-26,8],[26,8],[0,20]].forEach(function(p){
  var l=new kernel.THREE.PointLight(0xffb45e,0,24,1.9);
  l.position.set(p[0],4.6,p[1]);kernel.scene.add(l);kernel.nightLights.push(l);
});
}
