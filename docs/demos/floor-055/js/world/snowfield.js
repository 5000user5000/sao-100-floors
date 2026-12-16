/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 西側雪原
 * 職責：雪丘、水晶柱、白龍巢穴、西山
 * 來源：原單檔 index.html 第 1532–1533 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：angDiff, box, cone, crystalCluster, lampPost, lampPts, pine, prismGeo, put, rnd, rock, rr, scene, solid, sph, std, texSnow, torus
 * 匯出（kernel 共享）：NEST
 */

let kernel;


/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ============ west: snowfield, crystal pillars, West Mountain ============ */
kernel.NEST = {x:-92,z:-16};

(function(){
  /* rolling drifts */
  for(var i=0;i<46;i++){
    var x=kernel.rr(-128,-52),z=kernel.rr(-70,70);
    if(Math.abs(z-4)<7&&x>-86)continue;
    if(Math.hypot(x-kernel.NEST.x,z-kernel.NEST.z)<17)continue;
    kernel.sph("cream",x,-kernel.rr(0.6,1.6),z,kernel.rr(3,8),{sy:0.24,seg:14});
  }
  for(var j=0;j<38;j++){
    var px=kernel.rr(-126,-54),pz=kernel.rr(-72,72);
    if(Math.abs(pz-4)<8&&px>-88)continue;
    if(Math.hypot(px-kernel.NEST.x,pz-kernel.NEST.z)<19)continue;
    kernel.pine(px,pz,kernel.rr(0.9,1.7),true);
  }
  [[-62,-14,1.2],[-70,18,1.5],[-78,-30,1.1],[-66,34,1.3],[-84,26,1.6],[-58,-32,1.0],
   [-104,8,1.4],[-76,2,0.8],[-98,-38,1.5],[-112,-8,1.2]].forEach(function(p){
    kernel.crystalCluster(p[0],p[1],p[2],7);});
  for(var k=0;k<26;k++)kernel.rock(kernel.rr(-124,-54),kernel.rr(-68,68),kernel.rr(0.5,1.8),"snowRock");
  /* giant crystal pillars (canon) */
  [[-118,-44,34],[-126,-18,44],[-112,22,28],[-132,8,52],[-104,-58,26],[-120,48,36]].forEach(function(p){
    var g=new kernel.THREE.CylinderGeometry(0.2,2.6,p[2],6);
    kernel.put("crystal",g,p[0],p[2]/2-1,p[1],{rx:kernel.rr(-.07,.07),rz:kernel.rr(-.1,.1),ry:kernel.rnd()*3});
    var g2=new kernel.THREE.CylinderGeometry(0.1,1.4,p[2]*0.55,6);
    kernel.put("crystal",g2,p[0]+4.5,p[2]*0.27,p[1]+3,{rz:0.22,ry:kernel.rnd()*3});
  });
  /* West Mountain massif behind the nest */
  [[-138,-30,58,64],[-150,6,72,78],[-134,42,50,56],[-160,-64,66,70],[-158,72,60,62]].forEach(function(p){
    var g=new kernel.THREE.ConeGeometry(p[3]*0.62,p[2],9,4);
    var pos=g.attributes.position,seen={};
    for(var i=0;i<pos.count;i++){
      var key=[pos.getX(i).toFixed(1),pos.getY(i).toFixed(1),pos.getZ(i).toFixed(1)].join(",");
      if(!(key in seen))seen[key]=kernel.rr(0.82,1.16);
      var f=seen[key];pos.setX(i,pos.getX(i)*f);pos.setZ(i,pos.getZ(i)*f);}
    g.computeVertexNormals();
    kernel.put("snowRock",g,p[0],p[2]/2-2,p[1],{ry:kernel.rnd()*3,uv:[14,9]});
    kernel.cone("cream",p[0],p[2]*0.82,p[1],p[3]*0.2,p[2]*0.4,9,{ry:kernel.rnd()*3});
  });
  /* dragon nest: crater rim of shattered crystal + deep pit */
  var pit=new kernel.THREE.Mesh(new kernel.THREE.CircleGeometry(9.5,36),kernel.std({color:0x1c2836,roughness:.6}));
  pit.rotation.x=-Math.PI/2;pit.position.set(kernel.NEST.x,0.06,kernel.NEST.z);pit.receiveShadow=true;kernel.scene.add(pit);
  var rimM=new kernel.THREE.Mesh(new kernel.THREE.RingGeometry(9.5,13.5,36),kernel.std({map:kernel.texSnow,color:0x9ec2e6,roughness:.9}) /* snow shadow #9EC2E6 */);
  rimM.rotation.x=-Math.PI/2;rimM.position.set(kernel.NEST.x,0.1,kernel.NEST.z);rimM.receiveShadow=true;kernel.scene.add(rimM);
  for(var i2=0;i2<26;i2++){
    var a=i2/26*6.283+kernel.rr(-.08,.08);
    if(Math.abs(kernel.angDiff(a,0.35))<0.34)continue;          /* entrance gap, east side */
    var rx2=kernel.NEST.x+Math.cos(a)*kernel.rr(11.5,14),rz2=kernel.NEST.z+Math.sin(a)*kernel.rr(11.5,14);
    kernel.rock(rx2,rz2,kernel.rr(1.2,2.6),"snowRock");
    if(i2%3===0)kernel.crystalCluster(rx2+kernel.rr(-1,1),rz2+kernel.rr(-1,1),kernel.rr(0.7,1.2),5);
  }
  for(var b=0;b<14;b++){ /* old bones of prey */
    var ba=kernel.rnd()*6.28,bd=kernel.rr(5,10.5);
    var bx=kernel.NEST.x+Math.cos(ba)*bd,bz=kernel.NEST.z+Math.sin(ba)*bd;
    kernel.torus("cream",bx,0.35,bz,kernel.rr(0.7,1.4),0.07,{ry:kernel.rnd()*3,arc:2.4});
  }
  /* northern nameless village silhouette (quest hamlet) */
  [[-72,-58],[-80,-63],[-64,-64],[-76,-52]].forEach(function(p,i){
    kernel.box("plaster",p[0],2.0,p[1],6.5,4,5,{ry:i*0.4});
    kernel.put("roof",kernel.prismGeo(7.4,2.4,6),p[0],4,p[1],{ry:i*0.4});
    kernel.box("winLit",p[0]+1.2,1.9,p[1]+2.55,0.7,0.9,0.14,{nouv:1});
    kernel.solid(p[0],p[1],7,5.6,0,6);
  });
  kernel.lampPts.push(kernel.lampPost(-56,0.5,4.8),kernel.lampPost(-56,7.5,4.8),kernel.lampPost(-68,4,4.8));
})();
}
