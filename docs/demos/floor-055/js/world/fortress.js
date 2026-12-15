/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 血盟騎士團總部
 * 職責：鋼鐵高塔、玫瑰窗、銀槍、雕像騎士
 * 來源：原單檔 index.html 第 1006–1006 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：bannerPole, box, cone, cyl, deck, flag, lathe, makeTex, prismGeo, put, scene, signTex, solid, sph, std, surfaces, texBannerKoB, texBannerRed, texDoor, torus, windowUnit
 * 匯出（kernel 共享）：（無）
 */

let kernel;


/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ============ Knights of the Blood HQ: the steel tower ============ */
(function(){
  var cz=-27;
  /* stepped ceremonial terrace */
  for(var i=0;i<4;i++)kernel.box("stone",0,0.22+i*0.42,cz+8.6-i*1.15,20-i*2.4,0.44,2.6);
  kernel.surfaces.push({x1:-8.5,z1:cz+3.4,x2:8.5,z2:cz+10.2,axis:"z",h0:1.72,h1:0});
  kernel.deck(0,cz+2.2,17,3.4,1.72);
  /* main keep: stone base, riveted steel shaft, buttresses */
  kernel.box("stone",0,3.4,cz,17,6.8,11);
  kernel.box("darkSteel",0,0.7,cz,17.7,1.4,11.7);
  kernel.box("steel",0,13.5,cz,13.6,13.6,9.6);
  kernel.box("stone",0,20.7,cz,14.6,0.9,10.6);
  kernel.box("steel",0,26.4,cz,10.6,10.6,8.0);
  kernel.box("stone",0,32.1,cz,11.6,0.85,9.0);
  /* corner turrets */
  [[-6.6,-4.2],[6.6,-4.2],[-6.6,4.2],[6.6,4.2]].forEach(function(p){
    kernel.cyl("steel",p[0],15,cz+p[1],1.7,2.0,30,14);
    kernel.cyl("stone",p[0],30.3,cz+p[1],2.15,1.8,0.6,14);
    kernel.cone("roof",p[0],33.6,cz+p[1],2.0,6.2,14);
    kernel.cyl("darkSteel",p[0],37.6,cz+p[1],0.05,0.05,2.4,8);
    kernel.sph("brass",p[0],38.2,cz+p[1],0.22);
  });
  /* central spire + great banner */
  kernel.cyl("steel",0,36.5,cz,3.4,4.4,8.4,8,{ry:Math.PI/8});
  kernel.cone("roof",0,45.5,cz,4.1,10.5,8,{ry:Math.PI/8});
  kernel.cyl("silver",0,53,cz,0.09,0.09,5.5,8);
  kernel.cone("silver",0,56.4,cz,0.42,1.8,8);
  kernel.sph("brass",0,52.2,cz,0.42);
  kernel.flag(0,54.6,cz,0.4,kernel.texBannerRed,2.6,3.6,1.2);
  /* flying buttresses */
  [-1,1].forEach(function(s){[-3.4,0.2,3.8].forEach(function(zo){
    kernel.box("stone",s*9.4,5.5,cz+zo,1.5,11,1.4);
    kernel.put("steel",kernel.prismGeo(1.7,1.2,1.6),s*9.4,11,cz+zo,{});
    kernel.box("steel",s*8.0,13.4,cz+zo,3.6,0.62,0.8,{rz:-s*0.72});
  });});
  /* tall lancet windows, warm at dusk */
  for(var f=0;f<3;f++){var y=10.5+f*6.4;
    [-4.6,-2.3,2.3,4.6].forEach(function(x,i){
      if(f===2&&Math.abs(x)>3)return;
      kernel.windowUnit(x*(f===2?0.85:1),y,cz+(f===2?4.05:4.85),0,1.05,3.4,(i+f)%2===0);});
    [-1,1].forEach(function(s){[-2.4,1.4].forEach(function(zo,i){
      kernel.windowUnit(s*(f===2?5.35:6.85),y,cz+zo,s*Math.PI/2,1.0,3.2,(i+f)%2===1);});});
  }
  /* rose window */
  var rose=new kernel.THREE.Mesh(new kernel.THREE.CircleGeometry(2.35,36),
    kernel.std({map:kernel.makeTex(384,384,function(g){
      g.fillStyle="#16222e";g.beginPath();g.arc(192,192,190,0,7);g.fill();
      for(var i=0;i<12;i++){var a=i/12*6.283;
        g.fillStyle=i%2?"rgba(176,42,36,.92)":"rgba(226,196,130,.92)";
        g.beginPath();g.moveTo(192,192);
        g.arc(192,192,178,a+0.03,a+6.283/12-0.03);g.closePath();g.fill();
        g.fillStyle="rgba(120,170,210,.85)";
        g.beginPath();g.arc(192+Math.cos(a+0.26)*118,192+Math.sin(a+0.26)*118,30,0,7);g.fill();}
      g.strokeStyle="#2a333d";g.lineWidth=10;
      [178,140,84].forEach(function(r){g.beginPath();g.arc(192,192,r,0,7);g.stroke()});
      for(var k=0;k<12;k++){var b=k/12*6.283;g.beginPath();g.moveTo(192,192);
        g.lineTo(192+Math.cos(b)*186,192+Math.sin(b)*186);g.stroke();}
      g.fillStyle="#e9e4da";g.beginPath();g.arc(192,192,52,0,7);g.fill();
      g.fillStyle="#a51f1c";g.fillRect(180,152,24,80);g.fillRect(158,172,68,24);
    },false),emissive:0xffffff,emissiveIntensity:0.32,emissiveMap:null,roughness:.3}));
  rose.material.emissiveMap=rose.material.map;
  rose.position.set(0,17.6,cz+4.92);kernel.scene.add(rose);
  kernel.torus("brass",0,17.6,cz+4.9,2.5,0.14,{});
  kernel.torus("darkSteel",0,17.6,cz+4.88,2.78,0.12,{});
  /* grand portal: recessed arch, silver spear above (canon), red-cross banners */
  kernel.box("stone",0,4.6,cz+5.7,7.6,9.2,1.6);
  kernel.box("steel",0,9.5,cz+5.8,8.2,0.8,1.9);
  kernel.put("roof",kernel.prismGeo(8.6,2.2,2.4),0,9.9,cz+5.8,{});
  kernel.box("black",0,3.6,cz+6.45,4.4,7.2,0.3,{nouv:1});
  var hqDoor=new kernel.THREE.Mesh(new kernel.THREE.BoxGeometry(4.0,6.8,0.24),
    kernel.std({map:kernel.texDoor,roughness:.55,metalness:.4}));
  hqDoor.position.set(0,3.4+1.72-1.72+0.0,cz+6.55);hqDoor.position.y=3.4;
  hqDoor.castShadow=true;kernel.scene.add(hqDoor);
  for(var i2=0;i2<=14;i2++){var a=Math.PI*i2/14;
    kernel.box(i2%2?"steel":"stone",Math.cos(a)*2.85,6.2+Math.sin(a)*2.7,cz+6.6,0.78,1.0,0.42,{rz:a-Math.PI/2});}
  [-3.1,3.1].forEach(function(x){
    kernel.cyl("stone",x,4.4,cz+6.7,0.42,0.52,8.8,12);
    kernel.lathe("brass",x,8.6,cz+6.7,[[0.42,0],[0.6,0.25],[0.34,0.55],[0.5,0.8]],12);
    kernel.lathe("stone",x,0,cz+6.7,[[0.72,0],[0.6,0.3],[0.46,0.6]],12);
    kernel.solid(x,cz+6.7,1.0,1.0,0,9);
  });
  /* the silver spear of the Knights */
  kernel.cyl("silver",0,12.6,cz+6.2,0.07,0.07,6.4,10);
  kernel.cone("silver",0,16.6,cz+6.2,0.34,1.9,10,{sz:0.35});
  kernel.torus("brass",0,14.9,cz+6.2,0.52,0.07,{});
  kernel.box("red",0,14.9,cz+6.24,0.16,0.8,0.08,{nouv:1});
  kernel.box("red",0,15.05,cz+6.24,0.58,0.16,0.08,{nouv:1});
  kernel.bannerPole(-5.4,9.2,cz+6.6,0,kernel.texBannerKoB,1.35);
  kernel.bannerPole(5.4,9.2,cz+6.6,0,kernel.texBannerKoB,1.35);
  kernel.bannerPole(-8.2,13.5,cz+5.2,0,kernel.texBannerRed,1.5);
  kernel.bannerPole(8.2,13.5,cz+5.2,0,kernel.texBannerRed,1.5);
  var sign=new kernel.THREE.Mesh(new kernel.THREE.PlaneGeometry(6.4,2.0),
    kernel.std({map:kernel.signTex("血盟騎士團","KNIGHTS OF THE BLOOD · 總部"),roughness:.5,metalness:.3}));
  sign.position.set(0,8.55,cz+6.78);kernel.scene.add(sign);
  /* statue knights flanking the steps */
  [-6.8,6.8].forEach(function(x){
    kernel.box("stone",x,0.9,cz+9.4,1.7,1.8,1.7);
    kernel.box("steel",x,1.95,cz+9.4,1.9,0.3,1.9);
    kernel.cyl("steel",x,3.6,cz+9.4,0.42,0.58,3.0,12);                 /* armored torso */
    kernel.sph("steel",x,5.5,cz+9.4,0.42,{sy:1.15});                    /* helm */
    kernel.cone("steel",x,6.15,cz+9.4,0.3,0.7,10);
    kernel.box("red",x,6.3,cz+9.1,0.12,0.55,0.85,{rx:0.35,nouv:1});     /* plume */
    [-1,1].forEach(function(s){
      kernel.sph("steel",x+s*0.62,4.9,cz+9.4,0.34,{sy:0.8});
      kernel.cyl("steel",x+s*0.72,4.0,cz+9.55,0.14,0.17,1.5,8,{rz:s*0.18,rx:-0.3});
      kernel.cyl("steel",x+s*0.3,2.5,cz+9.4,0.17,0.2,1.1,8);});
    kernel.box("silver",x,3.2,cz+10.05,0.09,2.9,0.22,{nouv:1});         /* greatsword point-down */
    kernel.box("brass",x,4.75,cz+10.05,0.85,0.12,0.14);
    kernel.box("red",x,4.15,cz+9.92,0.2,1.1,0.06,{nouv:1});
    kernel.box("red",x,4.42,cz+9.92,0.72,0.2,0.06,{nouv:1});
    kernel.solid(x,cz+9.4,1.9,1.9,0,7);
  });
  kernel.solid(0,cz,17.6,11.6,0,40);
  kernel.solid(0,cz+5.9,7.8,1.8,0,10);
  /* side wings: barracks + council hall with picture windows */
  [-1,1].forEach(function(s){
    var x=s*16.5;
    kernel.box("stone",x,2.6,cz+1,13,5.2,9);
    kernel.box("steel",x,7.6,cz+1,12.4,4.8,8.4);
    kernel.box("darkSteel",x,10.25,cz+1,13.2,0.5,9.2);
    kernel.put("roof",kernel.prismGeo(13.6,3.4,9.8),x,10.5,cz+1,{});
    kernel.cyl("darkSteel",x,14.1,cz+1,0.14,0.14,13.6,8,{rz:Math.PI/2});
    [-4.4,-1.5,1.5,4.4].forEach(function(o,i){
      kernel.windowUnit(x+o,7.8,cz+5.25,0,1.5,3.0,i%2===0);
      kernel.windowUnit(x+o,3.0,cz+5.55,0,0.95,1.7,i%2===1);});
    kernel.box("black",x-s*3.4,1.9,cz+5.55,1.9,3.8,0.2,{nouv:1});
    kernel.put("darkSteel",kernel.prismGeo(2.6,0.8,0.7),x-s*3.4,3.9,cz+5.7,{});
    kernel.bannerPole(x+s*3.2,9.6,cz+5.6,0,s<0?kernel.texBannerKoB:kernel.texBannerRed,1.1);
    kernel.solid(x,cz+1,13.2,9.2,0,14);
  });
})();
}
