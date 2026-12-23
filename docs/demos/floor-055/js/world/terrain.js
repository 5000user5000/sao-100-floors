/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 三氣候地形
 * 職責：草原主城、道路、排水溝與合併工具
 * 來源：原單檔 index.html 第 676–714 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：box, makeTex, scene, speckle, stains, std, texCobble, texGrass, texSand, texSnow
 * 匯出（kernel 共享）：groundPlane, mergeStatic
 */

let kernel;



/* ============ ground: three climates ============ */
function groundPlane(tex,x,z,w,d,y,rep,rot){
  var t=tex.clone();t.needsUpdate=true;t.repeat.set(rep[0],rep[1]);
  var m=new kernel.THREE.Mesh(new kernel.THREE.PlaneGeometry(w,d),kernel.std({map:t,roughness:.96}));
  m.rotation.x=-Math.PI/2;if(rot)m.rotation.z=rot;
  m.position.set(x,y||0,z);m.receiveShadow=true;kernel.scene.add(m);return m;
}


/* merge a group's static meshes by material (carts, dummies, doors, runes) */
function mergeStatic(root){
  root.updateMatrixWorld(true);
  var inv=new kernel.THREE.Matrix4().copy(root.matrixWorld).invert();
  var meshes=[];
  root.traverse(function(o){if(o.isMesh&&o!==root)meshes.push(o)});
  var byMat={};
  meshes.forEach(function(m){
    var geo=m.geometry.clone();
    if(geo.index)geo=geo.toNonIndexed();
    Object.keys(geo.attributes).forEach(function(a){
      if(a!=="position"&&a!=="normal"&&a!=="uv")geo.deleteAttribute(a);});
    if(!geo.attributes.uv)geo.setAttribute("uv",
      new kernel.THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*2),2));
    geo.applyMatrix4(new kernel.THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld));
    (byMat[m.material.uuid]=byMat[m.material.uuid]||{mat:m.material,geos:[]}).geos.push(geo);});
  meshes.forEach(function(m){if(m.parent)m.parent.remove(m)});
  Object.keys(byMat).forEach(function(k){
    var m=new kernel.THREE.Mesh(kernel.THREE.BufferGeometryUtils.mergeGeometries(byMat[k].geos,false),byMat[k].mat);
    m.castShadow=true;m.receiveShadow=true;root.add(m);});
  return root;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.groundPlane = groundPlane;
  kernel.mergeStatic = mergeStatic;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

kernel.groundPlane(kernel.texGrass,0,0,760,520,-0.06,[90,62]);

kernel.groundPlane(kernel.texSnow,-150,0,210,340,-0.02,[34,54]);
          /* west snowfield */
kernel.groundPlane(kernel.texSand,155,6,220,300,-0.02,[36,48]);
           /* east canyon */
kernel.groundPlane(kernel.texCobble,0,0,99,75,0.0,[17,13]);
               /* city paving */
(function(){ /* plaza medallion */
  var t=kernel.makeTex(512,512,function(g,w,h){
    g.fillStyle="#59616a";g.fillRect(0,0,w,h);
    for(var r=250;r>18;r-=26){
      g.strokeStyle=r%52<26?"rgba(30,37,44,.9)":"rgba(150,160,168,.55)";g.lineWidth=4;
      g.beginPath();g.arc(256,256,r,0,7);g.stroke();
      var n=Math.max(8,Math.floor(r/9));
      g.strokeStyle="rgba(34,41,48,.7)";g.lineWidth=3;
      for(var i=0;i<n;i++){var a=i/n*6.283+(r%52?.1:0);
        g.beginPath();g.moveTo(256+Math.cos(a)*(r-24),256+Math.sin(a)*(r-24));
        g.lineTo(256+Math.cos(a)*r,256+Math.sin(a)*r);g.stroke();}}
    g.strokeStyle="#b8252a";g.lineWidth=9;g.beginPath();g.arc(256,256,86,0,7);g.stroke();
    g.strokeStyle="#b08a3e";g.lineWidth=3;g.beginPath();g.arc(256,256,72,0,7);g.stroke();
    g.fillStyle="#b8252a";g.fillRect(246,196,20,120);g.fillRect(206,226,100,20);
    kernel.speckle(g,w,h,3000,["#454d55","#7d868e","#a8b0b6"],1,3,.4);
    kernel.stains(g,w,h,10,"rgba(28,34,40,1)",0.2);
  },false);
  var m=new kernel.THREE.Mesh(new kernel.THREE.CircleGeometry(13.5,48),kernel.std({map:t,roughness:.8,metalness:.08}));
  m.rotation.x=-Math.PI/2;m.position.set(0,0.03,4);m.receiveShadow=true;kernel.scene.add(m);
  /* steel drainage grates along the avenue */
  for(var x=-44;x<=44;x+=8){kernel.box("darkSteel",x,0.05,-1.4,2.4,0.08,0.7);kernel.box("darkSteel",x,0.05,9.4,2.4,0.08,0.7);
    for(var k=-4;k<=4;k++){kernel.box("silver",x+k*0.26,0.1,-1.4,0.09,0.04,0.6);kernel.box("silver",x+k*0.26,0.1,9.4,0.09,0.04,0.6);}}
  /* roads out of the gates */
  kernel.groundPlane(kernel.texCobble,-62,4,30,7.4,0.01,[6,1.6]);
  kernel.groundPlane(kernel.texSand,66,4,38,7,0.01,[7,1.4]);
})();
}
