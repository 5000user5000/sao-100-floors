/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 人物核心
 * 職責：7.5 頭身雕塑人物與材質圖集
 * 來源：原單檔 index.html 第 1748–1979 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：V3, _e, _m4, _q, clamp, lerp, makeTex, std
 * 匯出（kernel 共享）：CPart, Part, SKIN, bladeGeo, css, gauss, mixHex, mulberry, shadeHex, tinted, tubeGeo, vcMatFlat
 */

let kernel;
let vcMat, CKIND, charAtlas, charMat;


function Part(){this.geos=[]}

/* ============ AAA-style characters: 7.5-head sculpted bodies, painted faces,
   layered hair clumps, tailored outfits. One shared PBR atlas (cloth / leather /
   metal / hair / skin / quilt / heavy cloth / polished) tinted by vertex colour,
   so a whole outfit merges into a handful of draw calls. ============ */
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);
  t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

function hexRGB(h){return [(h>>16)&255,(h>>8)&255,h&255]}

function css(h,a){var c=hexRGB(h);return "rgba("+c[0]+","+c[1]+","+c[2]+","+(a===undefined?1:a)+")"}

function mixHex(a,b,t){var A=hexRGB(a),B=hexRGB(b);
  return (Math.round(kernel.lerp(A[0],B[0],t))<<16)|(Math.round(kernel.lerp(A[1],B[1],t))<<8)|Math.round(kernel.lerp(A[2],B[2],t))}

function shadeHex(h,f){var c=hexRGB(h);
  return (kernel.clamp(Math.round(c[0]*f),0,255)<<16)|(kernel.clamp(Math.round(c[1]*f),0,255)<<8)|kernel.clamp(Math.round(c[2]*f),0,255)}


/* merged outfit parts: vertex colour + atlas cell + optional per-vertex shading */
function CPart(){this.geos=[]}

function tinted(color,f){var c=new kernel.THREE.Color(color);return [c.r*f,c.g*f,c.b*f]}


/* sculpted tube: rings top→bottom [y,rx,rz,z?,{dy,rs}], theta 0 = front (+z),
   optional theta range (open shells), edge waves and radial bumps */
function tubeGeo(rings,o){
  o=o||{};var seg=o.seg||24,th0=o.th0!==undefined?o.th0:-Math.PI,th1=o.th1!==undefined?o.th1:Math.PI;
  var pos=[],uv=[],idx=[],nr=rings.length;
  for(var i=0;i<nr;i++){var r=rings[i],ex=r[4]||{};
    for(var j=0;j<=seg;j++){
      var th=th0+(th1-th0)*j/seg,sn=Math.sin(th),cs=Math.cos(th);
      var rs=ex.rs?ex.rs(th):1,y=r[0]+(ex.dy?ex.dy(th):0);
      var x=(r[5]||0)+r[1]*rs*sn,z=(r[3]||0)+r[2]*rs*cs;
      if(o.bumps)for(var b=0;b<o.bumps.length;b++){var B=o.bumps[b];
        var dth=th-B[0];while(dth>Math.PI)dth-=Math.PI*2;while(dth<-Math.PI)dth+=Math.PI*2;
        var g2=Math.exp(-(dth*dth)/(B[3]*B[3])-((y-B[1])*(y-B[1]))/(B[4]*B[4]))*B[2];
        x+=sn*g2;z+=cs*g2;}
      pos.push(x,y,z);uv.push(j/seg,1-i/(nr-1));}}
  for(var i2=0;i2<nr-1;i2++)for(var j2=0;j2<seg;j2++){
    var a=i2*(seg+1)+j2,b2=a+1,c2=a+seg+1,d2=c2+1;idx.push(a,c2,b2,b2,c2,d2);}
  function cap(ri,flip){
    var r=rings[ri],ci=pos.length/3;
    pos.push(r[5]||0,r[0]+(flip?-(o.capDrop||0.012):(o.capDrop||0.012)),r[3]||0);
    uv.push(0.5,flip?0:1);
    for(var j=0;j<seg;j++){var a=ri*(seg+1)+j;
      if(flip)idx.push(ci,a+1,a);else idx.push(ci,a,a+1);}}
  if(o.capTop)cap(0,false);
  if(o.capBot)cap(nr-1,true);
  var g=new kernel.THREE.BufferGeometry();
  g.setAttribute("position",new kernel.THREE.Float32BufferAttribute(pos,3));
  g.setAttribute("uv",new kernel.THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();return g;
}

/* tapered, bent blade — hair clumps, scarf tails, skirt points. Hangs down -y,
   curving toward +z by `bend`, sideways by `sway`. */
function bladeGeo(len,w,t,bend,sway,prof){
  var rings=7,seg=8,pos=[],uv=[],idx=[]; /* 6 節 (Gemini 動態髮束) */
  var P=prof||[0.5,0.92,1,0.94,0.8,0.6,0.36,0.12]; /* 末梢 0.12 */
  for(var i=0;i<rings;i++){var s=i/(rings-1);
    var y=-len*s,z=(bend||0)*s*s,x=(sway||0)*s*s;
    var pf=s*(P.length-1),pi=Math.min(P.length-2,Math.floor(pf)),
        pv=P[pi]+(P[pi+1]-P[pi])*(pf-pi);
    var ww=w/2*pv,tt=t/2*(0.35+0.65*pv);
    for(var j=0;j<=seg;j++){var th=j/seg*Math.PI*2;
      pos.push(x+Math.sin(th)*ww,y,z+Math.cos(th)*tt);uv.push(j/seg,1-s);}}
  for(var i2=0;i2<rings-1;i2++)for(var j2=0;j2<seg;j2++){
    var a=i2*(seg+1)+j2,b=a+1,c=a+seg+1,d=c+1;idx.push(a,c,b,b,c,d);}
  var g=new kernel.THREE.BufferGeometry();
  g.setAttribute("position",new kernel.THREE.Float32BufferAttribute(pos,3));
  g.setAttribute("uv",new kernel.THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();return g;
}

function gauss(th,c,w){var d=th-c;while(d>Math.PI)d-=Math.PI*2;while(d<-Math.PI)d+=Math.PI*2;
  return Math.exp(-(d*d)/(w*w))}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.Part = Part;
  kernel.mulberry = mulberry;
  kernel.css = css;
  kernel.mixHex = mixHex;
  kernel.shadeHex = shadeHex;
  kernel.CPart = CPart;
  kernel.tinted = tinted;
  kernel.tubeGeo = tubeGeo;
  kernel.bladeGeo = bladeGeo;
  kernel.gauss = gauss;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ============ characters: vertex-coloured merged limbs, procedural rig ============ */
vcMat = kernel.std({vertexColors:true,roughness:.58,metalness:.28});

kernel.vcMatFlat = kernel.std({vertexColors:true,roughness:.85,metalness:.05});

kernel.Part.prototype.add=function(geo,color,x,y,z,o){
  o=o||{};
  if(geo.index)geo=geo.toNonIndexed();
  Object.keys(geo.attributes).forEach(function(a){
    if(a!=="position"&&a!=="normal")geo.deleteAttribute(a);});
  var col=new kernel.THREE.Color(color),n=geo.attributes.position.count,arr=new Float32Array(n*3);
  for(var i=0;i<n;i++){arr[i*3]=col.r;arr[i*3+1]=col.g;arr[i*3+2]=col.b;}
  geo.setAttribute("color",new kernel.THREE.Float32BufferAttribute(arr,3));
  kernel._e.set(o.rx||0,o.ry||0,o.rz||0);kernel._q.setFromEuler(kernel._e);
  kernel._m4.compose(new kernel.V3(x,y,z),kernel._q,new kernel.V3(o.sx||1,o.sy||1,o.sz||1));
  geo.applyMatrix4(kernel._m4);this.geos.push(geo);return this;
};

kernel.Part.prototype.box=function(c,x,y,z,w,h,d,o){return this.add(new kernel.THREE.BoxGeometry(w,h,d),c,x,y,z,o)};

kernel.Part.prototype.sph=function(c,x,y,z,r,o){return this.add(new kernel.THREE.SphereGeometry(r,14,10),c,x,y,z,o)};

kernel.Part.prototype.cyl=function(c,x,y,z,rt,rb,h,o){return this.add(new kernel.THREE.CylinderGeometry(rt,rb,h,12),c,x,y,z,o)};

kernel.Part.prototype.cone=function(c,x,y,z,r,h,o){return this.add(new kernel.THREE.ConeGeometry(r,h,14),c,x,y,z,o)};

kernel.Part.prototype.cap=function(c,x,y,z,r,len,o){return this.add(new kernel.THREE.CapsuleGeometry(r,len,4,10),c,x,y,z,o)};

kernel.Part.prototype.mesh=function(mat){
  var m=new kernel.THREE.Mesh(kernel.THREE.BufferGeometryUtils.mergeGeometries(this.geos,false),mat||vcMat);
  m.castShadow=true;return m;
};

kernel.SKIN = [0xffe4d2,0xecc39e,0xc99068,0xf7d7ba]; /* Gemini 基色 #FFE4D2 */

CKIND = {cloth:0,leather:1,metal:2,hair:3,skin:4,quilt:5,heavy:6,polished:7};

charAtlas = (function(){
  var R=kernel.mulberry(550055),S=512;
  function cell(g,i,fn){g.save();g.translate((i%4)*S,Math.floor(i/4)*S);
    g.beginPath();g.rect(0,0,S,S);g.clip();fn(g);g.restore();}
  function blotch(g,n,cols,a,r0,r1){for(var i=0;i<n;i++){var x=R()*S,y=R()*S,r=r0+R()*(r1-r0);
    var gr=g.createRadialGradient(x,y,0,x,y,r),c=cols[Math.floor(R()*cols.length)];
    gr.addColorStop(0,c);gr.addColorStop(1,"rgba(128,128,128,0)");
    g.globalAlpha=a*(0.4+R()*0.6);g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2);}g.globalAlpha=1;}
  function weave(g,step,aD,aL){
    for(var y=0;y<S;y+=step){g.globalAlpha=aD;g.fillStyle="#5a5a5a";g.fillRect(0,y,S,1);
      g.globalAlpha=aL;g.fillStyle="#ffffff";g.fillRect(0,y+1,S,1);}
    for(var x=0;x<S;x+=step){g.globalAlpha=aD*0.8;g.fillStyle="#666";g.fillRect(x,0,1,S);
      g.globalAlpha=aL*0.7;g.fillStyle="#fff";g.fillRect(x+1,0,1,S);}
    g.globalAlpha=1;
    for(var i=0;i<260;i++){g.globalAlpha=0.05+R()*0.1;g.fillStyle=R()<0.5?"#555":"#fff";
      g.fillRect(R()*S,R()*S,4+R()*26,1.2);}
    g.globalAlpha=1;}
  var col=kernel.makeTex(2048,1024,function(g){
    g.fillStyle="#e6e6e6";g.fillRect(0,0,2048,1024);
    cell(g,0,function(g){/* fine coat cloth */
      g.fillStyle="#ededed";g.fillRect(0,0,S,S);
      blotch(g,26,["#c9c9c9","#ffffff","#d8d2c8"],0.35,30,150);weave(g,3,0.13,0.10);});
    cell(g,1,function(g){/* leather: grain cells, cracks, creases, pores */
      g.fillStyle="#e0d9d2";g.fillRect(0,0,S,S);
      blotch(g,40,["#b8a894","#ffffff","#cbbca6","#9a8874"],0.4,24,130);
      for(var i=0;i<900;i++){var x=R()*S,y=R()*S,r=3+R()*9;
        g.strokeStyle="rgba(70,56,42,"+(0.10+R()*0.16)+")";g.lineWidth=1;
        g.beginPath();g.ellipse(x,y,r,r*(0.55+R()*0.5),R()*3,0,7);g.stroke();}
      for(var j=0;j<70;j++){g.strokeStyle="rgba(60,46,32,"+(0.14+R()*0.2)+")";g.lineWidth=0.8+R();
        g.beginPath();var x2=R()*S,y2=R()*S;g.moveTo(x2,y2);
        for(var k=0;k<5;k++){x2+=(R()-0.5)*70;y2+=(R()-0.5)*70;g.lineTo(x2,y2);}g.stroke();}
      for(var p=0;p<2400;p++){g.globalAlpha=0.1+R()*0.2;g.fillStyle=R()<0.6?"#6a5844":"#fff";
        g.fillRect(R()*S,R()*S,1.4,1.4);}g.globalAlpha=1;});
    cell(g,2,function(g){/* brushed plate: grain, dents, scratches, tarnish */
      var gr=g.createLinearGradient(0,0,S,S);
      gr.addColorStop(0,"#f6f8f9");gr.addColorStop(0.5,"#e2e7eb");gr.addColorStop(1,"#eef1f3");
      g.fillStyle=gr;g.fillRect(0,0,S,S);
      blotch(g,22,["#c2ccd4","#ffffff","#d4ccbc"],0.22,30,140);
      for(var i=0;i<1500;i++){var x=R()*S;g.globalAlpha=0.03+R()*0.08;
        g.strokeStyle=R()<0.5?"#7c8894":"#ffffff";g.lineWidth=1;
        g.beginPath();g.moveTo(x,R()*S*0.3);g.lineTo(x+(R()-0.5)*6,S*0.6+R()*S*0.4);g.stroke();}
      g.globalAlpha=1;
      for(var d=0;d<46;d++){var x2=R()*S,y2=R()*S,r=6+R()*22;
        var dg=g.createRadialGradient(x2-r*0.3,y2-r*0.3,0,x2,y2,r);
        dg.addColorStop(0,"rgba(255,255,255,.28)");dg.addColorStop(0.7,"rgba(120,130,140,.12)");
        dg.addColorStop(1,"rgba(90,100,112,.16)");g.fillStyle=dg;
        g.beginPath();g.ellipse(x2,y2,r,r*0.72,R()*3,0,7);g.fill();}
      for(var s=0;s<90;s++){g.globalAlpha=0.12+R()*0.3;g.strokeStyle=R()<0.55?"#ffffff":"#5c6874";
        g.lineWidth=0.7+R()*0.9;var x3=R()*S,y3=R()*S,a=R()*6.28,l=12+R()*90;
        g.beginPath();g.moveTo(x3,y3);g.lineTo(x3+Math.cos(a)*l,y3+Math.sin(a)*l);g.stroke();}
      g.globalAlpha=1;});
    cell(g,3,function(g){/* hair strands, running down the clump */
      g.fillStyle="#e9e9e9";g.fillRect(0,0,S,S);
      for(var i=0;i<430;i++){var x=R()*S,w=0.7+R()*2.2,dark=R()<0.62;
        g.strokeStyle=dark?"rgba(38,34,40,"+(0.10+R()*0.18)+")":"rgba(255,255,255,"+(0.10+R()*0.18)+")";
        g.lineWidth=w;g.beginPath();g.moveTo(x,-10);
        g.bezierCurveTo(x+(R()-0.5)*22,S*0.33,x+(R()-0.5)*22,S*0.66,x+(R()-0.5)*14,S+10);g.stroke();}
      for(var j=0;j<60;j++){var x2=R()*S;g.strokeStyle="rgba(20,18,24,"+(0.12+R()*0.16)+")";
        g.lineWidth=2.5+R()*3;g.beginPath();g.moveTo(x2,-10);
        g.bezierCurveTo(x2+8,S*0.3,x2-8,S*0.7,x2+4,S+10);g.stroke();}});
    cell(g,4,function(g){/* skin: flat, no pore noise (Gemini: 移除皮膚噪點) */
      g.fillStyle="#f8f3ee";g.fillRect(0,0,S,S);
      blotch(g,14,["#f0ddcc","#ffffff"],0.16,40,160);});
    cell(g,5,function(g){/* quilted gambeson diamonds */
      g.fillStyle="#e4e4e4";g.fillRect(0,0,S,S);var d=86;
      for(var i=-1;i<8;i++)for(var j=-1;j<8;j++){var x=i*d+((j%2)?d/2:0),y=j*d*0.72;
        var gr=g.createRadialGradient(x,y-8,2,x,y,d*0.62);
        gr.addColorStop(0,"rgba(255,255,255,.85)");gr.addColorStop(0.65,"rgba(210,210,210,.25)");
        gr.addColorStop(1,"rgba(96,96,96,.55)");g.fillStyle=gr;
        g.beginPath();g.moveTo(x,y-d*0.36);g.lineTo(x+d/2,y);g.lineTo(x,y+d*0.36);g.lineTo(x-d/2,y);
        g.closePath();g.fill();
        g.strokeStyle="rgba(70,70,70,.55)";g.lineWidth=2;g.setLineDash([5,4]);g.stroke();g.setLineDash([]);}
      weave(g,3,0.08,0.06);});
    cell(g,6,function(g){/* heavy cape cloth with fold streaks */
      g.fillStyle="#e2e2e2";g.fillRect(0,0,S,S);
      blotch(g,24,["#bcbcbc","#ffffff"],0.35,40,170);
      for(var i=0;i<46;i++){var x=R()*S,w=6+R()*30;
        var gr=g.createLinearGradient(x,0,x+w,0);
        gr.addColorStop(0,"rgba(80,80,80,0)");gr.addColorStop(0.5,"rgba(80,80,80,"+(0.08+R()*0.14)+")");
        gr.addColorStop(1,"rgba(255,255,255,.10)");g.fillStyle=gr;g.fillRect(x,0,w,S);}
      weave(g,4,0.16,0.11);});
    cell(g,7,function(g){/* polished trim / gold */
      var gr=g.createLinearGradient(0,0,0,S);
      gr.addColorStop(0,"#ffffff");gr.addColorStop(0.45,"#dcdcdc");
      gr.addColorStop(0.55,"#f2f2f2");gr.addColorStop(1,"#c8c8c8");
      g.fillStyle=gr;g.fillRect(0,0,S,S);
      for(var i=0;i<50;i++){g.globalAlpha=0.08+R()*0.16;g.strokeStyle=R()<0.5?"#fff":"#888";
        g.lineWidth=0.8;var y=R()*S;g.beginPath();g.moveTo(R()*S*0.4,y);g.lineTo(S*0.6+R()*S*0.4,y+(R()-0.5)*8);g.stroke();}
      g.globalAlpha=1;});
  },false);
  function dataTex(vals,noise){
    var c=document.createElement("canvas");c.width=2048;c.height=1024;var g=c.getContext("2d");
    for(var i=0;i<8;i++)cell(g,i,function(g){
      var v=vals[i];g.fillStyle="rgb("+v+","+v+","+v+")";g.fillRect(0,0,S,S);
      if(noise&&noise[i])for(var j=0;j<2600;j++){var d=Math.round((R()-0.5)*2*noise[i]);
        var q=kernel.clamp(v+d,0,255);g.fillStyle="rgb("+q+","+q+","+q+")";
        g.globalAlpha=0.25+R()*0.4;g.fillRect(R()*S,R()*S,2+R()*9,2+R()*5);}
      g.globalAlpha=1;});
    var t=new kernel.THREE.CanvasTexture(c);t.anisotropy=8;return t;}
  /* Gemini 服裝材質 rough/metal: 布.85/0 皮.46/.06 鋼甲.24/.86 髮.51/.08
     皮膚.72/0 絎縫布.85/0 呢.80/0 黃銅.22/.90 (x255) */
  return {map:col,
    rough:dataTex([217,117,61,131,184,217,204,56],[8,26,22,14,3,10,8,14]),
    metal:dataTex([0,15,219,20,0,0,0,230],[0,0,12,0,0,0,0,0])};
})();

charMat = new kernel.THREE.MeshStandardMaterial({vertexColors:true,map:charAtlas.map,
  roughnessMap:charAtlas.rough,metalnessMap:charAtlas.metal,bumpMap:charAtlas.map,bumpScale:0.05,
  roughness:1,metalness:1,side:kernel.THREE.DoubleSide,envMapIntensity:1.05});

kernel.CPart.prototype.add=function(geo,color,x,y,z,o){
  o=o||{};
  if(geo.index)geo=geo.toNonIndexed();
  Object.keys(geo.attributes).forEach(function(a){
    if(a!=="position"&&a!=="normal"&&a!=="uv")geo.deleteAttribute(a);});
  var pos=geo.attributes.position,n=pos.count;
  if(!geo.attributes.uv)geo.setAttribute("uv",new kernel.THREE.Float32BufferAttribute(new Float32Array(n*2),2));
  var uv=geo.attributes.uv,ci=CKIND[o.k||"cloth"],cu=(ci%4)/4,cv=1-(Math.floor(ci/4)+1)/2;
  var ins=0.012;
  for(var i=0;i<n;i++){
    var u=kernel.clamp(uv.getX(i),0,1),v=kernel.clamp(uv.getY(i),0,1);
    uv.setXY(i,cu+(ins+u*(1-2*ins))/4,cv+(ins+v*(1-2*ins))/2);}
  var col=new kernel.THREE.Color(color),arr=new Float32Array(n*3);
  for(var j=0;j<n;j++){
    var f=1;
    if(o.shade)f=o.shade(pos.getX(j),pos.getY(j),pos.getZ(j));
    if(typeof f==="number"){arr[j*3]=col.r*f;arr[j*3+1]=col.g*f;arr[j*3+2]=col.b*f;}
    else{arr[j*3]=f[0];arr[j*3+1]=f[1];arr[j*3+2]=f[2];}}
  geo.setAttribute("color",new kernel.THREE.Float32BufferAttribute(arr,3));
  kernel._e.set(o.rx||0,o.ry||0,o.rz||0,o.eo||"XYZ");kernel._q.setFromEuler(kernel._e);
  kernel._m4.compose(new kernel.V3(x,y,z),kernel._q,new kernel.V3(o.sx||1,o.sy||1,o.sz||1));
  geo.applyMatrix4(kernel._m4);this.geos.push(geo);return this;
};

kernel.CPart.prototype.box=function(c,x,y,z,w,h,d,o){
  return this.add(new kernel.THREE.RoundedBoxGeometry(w,h,d,1,Math.min(w,h,d)*0.32),c,x,y,z,o)};

kernel.CPart.prototype.sph=function(c,x,y,z,r,o){return this.add(new kernel.THREE.SphereGeometry(r,r<0.02?9:18,r<0.02?7:12),c,x,y,z,o)};

kernel.CPart.prototype.cyl=function(c,x,y,z,rt,rb,h,o){return this.add(new kernel.THREE.CylinderGeometry(rt,rb,h,18),c,x,y,z,o)};

kernel.CPart.prototype.cone=function(c,x,y,z,r,h,o){return this.add(new kernel.THREE.ConeGeometry(r,h,18),c,x,y,z,o)};

kernel.CPart.prototype.cap=function(c,x,y,z,r,len,o){return this.add(new kernel.THREE.CapsuleGeometry(r,len,5,12),c,x,y,z,o)};

kernel.CPart.prototype.mesh=function(mat){
  var m=new kernel.THREE.Mesh(kernel.THREE.BufferGeometryUtils.mergeGeometries(this.geos,false),mat||charMat);
  m.castShadow=true;return m;
};
}
