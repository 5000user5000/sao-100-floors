/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 頭模與臉部
 * 職責：雕塑頭顱、手繪臉部紋理
 * 來源：原單檔 index.html 第 1983–2241 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：SKIN, V3, _e, _m4, _q, clamp, css, lerp, makeTex, mixHex, mulberry, shadeHex, tubeGeo
 * 匯出（kernel 共享）：faceMaterial, headGeo, headRings, ringAt
 */

let kernel;
let HEAD_RINGS, faceCache;


function headRings(fem){
  /* Gemini 頭模: 男 RX0.088/RZ0.096、女 RX0.085/RZ0.092 (RY0.120/0.117 由
     buildHair 的 head.scale.y=0.9375 達成, 見 hair.js); 女下顎收尖至 0.44*RX */
  return HEAD_RINGS.map(function(r){
    var rx=r[1]*0.967,rz=r[2]*0.941;
    if(fem){rx*=r[0]<0.06?0.79:r[0]<0.10?0.85:r[0]<0.15?0.93:0.966;
      rz*=r[0]<0.09?0.93:0.958;}
    return [r[0],rx,rz,r[3]];});
}

function ringAt(rings,y){
  if(y>=rings[0][0])return rings[0].slice();
  for(var i=0;i<rings.length-1;i++){var a=rings[i],b=rings[i+1];
    if(y<=a[0]&&y>=b[0]){var t=(a[0]-y)/((a[0]-b[0])||1);
      return [y,kernel.lerp(a[1],b[1],t),kernel.lerp(a[2],b[2],t),kernel.lerp(a[3],b[3],t)];}}
  return rings[rings.length-1].slice();
}

function faceU(th){return 0.5+(th<0?-1:1)*Math.pow(Math.abs(th)/Math.PI,0.74)*0.5}

function faceV(y){return kernel.clamp((y-0.008)/0.288,0,1)}

function headGeo(fem,o){
  var bumps=[
    [0,0.145,-0.0045,0.85,0.075],                 /* flatter face plane */
    [0,0.150,0.007,0.13,0.030],[0,0.118,0.013,0.15,0.020],
    [0,0.106,0.009,0.20,0.012],                   /* nose bridge, tip, base (加深) */
    [0,0.079,0.0042,0.30,0.013],[0,0.044,0.005,0.34,0.016],
    [0,fem?0.182:0.180,fem?0.0012:0.0032,0.55,0.014],
    [0.42,0.157,-0.0026,0.24,0.020],[-0.42,0.157,-0.0026,0.24,0.020],
    [0.78,0.124,0.0036,0.30,0.026],[-0.78,0.124,0.0036,0.30,0.026],
    [1.12,0.172,-0.003,0.28,0.030],[-1.12,0.172,-0.003,0.28,0.030],
    [0.95,0.068,fem?-0.001:0.0028,0.26,0.022],[-0.95,0.068,fem?-0.001:0.0028,0.26,0.022]];
  var g=kernel.tubeGeo(kernel.headRings(fem),{seg:44,bumps:bumps});
  var pos=g.attributes.position,uv=g.attributes.uv;
  for(var i=0;i<pos.count;i++){
    var th=(uv.getX(i)-0.5)*Math.PI*2;
    uv.setXY(i,faceU(th),faceV(pos.getY(i)));}
  var nw=fem?0.034:0.041;
  var neck=kernel.tubeGeo([[0.080,nw,nw+0.003,-0.004],[0.030,nw+0.002,nw+0.005,-0.005],
    [-0.025,nw+0.007,nw+0.009,-0.006],[-0.085,nw+0.020,nw+0.018,-0.006]],{seg:20});
  var np=neck.attributes.position,nuv=neck.attributes.uv;
  for(var j=0;j<np.count;j++){
    nuv.setXY(j,faceU(Math.atan2(np.getX(j),np.getZ(j)+0.005)),
      kernel.clamp(0.055+(np.getY(j)+0.085)*0.35,0.012,0.13));}
  var geos=[g,neck];
  [-1,1].forEach(function(s){
    var ear=new kernel.THREE.SphereGeometry(0.018,12,9);
    kernel._e.set(0.08,s*0.25,s*0.10);kernel._q.setFromEuler(kernel._e);
    kernel._m4.compose(new kernel.V3(s*(fem?0.078:0.082),0.130,-0.012),kernel._q,new kernel.V3(0.42,1.18,0.78));
    ear.applyMatrix4(kernel._m4);
    var eu=ear.attributes.uv;
    for(var i2=0;i2<eu.count;i2++)eu.setXY(i2,0.065,0.52);
    geos.push(ear);});
  geos=geos.map(function(x){return x.index?x.toNonIndexed():x});
  return kernel.THREE.BufferGeometryUtils.mergeGeometries(geos,false);
}

function faceTexture(o,fem){
  var skin=o.skin||kernel.SKIN[0],hair=o.hair||0x3a2a1c,eyes=o.eyes||0x4a3220;
  var key=[skin,hair,eyes,fem?1:0,o.beard||0,o.old?1:0,o.freckles?1:0,o.scar?1:0,o.seed||0].join("_");
  if(faceCache[key])return faceCache[key];
  var W=1024,H=512,R=kernel.mulberry((o.seed||7)*7919+13);
  var tex=kernel.makeTex(W,H,function(g){
    function X(th){return faceU(th)*W}
    function Y(y){return (1-faceV(y))*H}
    var sh=kernel.mixHex(skin,0xe8b29a,0.58),deep=kernel.mixHex(skin,0xc98a72,0.55), /* 皮膚陰影 #E8B29A */
        lite=kernel.mixHex(skin,0xfff2e2,0.5),blush=kernel.mixHex(skin,0xe88a7a,fem?0.62:0.4);
    g.fillStyle=kernel.css(skin);g.fillRect(0,0,W,H);
    var vg=g.createLinearGradient(0,0,0,H);
    vg.addColorStop(0,kernel.css(lite,0.55));vg.addColorStop(0.38,kernel.css(skin,0));
    vg.addColorStop(0.86,kernel.css(sh,0.18));vg.addColorStop(1,kernel.css(deep,0.72));
    g.fillStyle=vg;g.fillRect(0,0,W,H);
    /* sides and back fall into shadow; the face stays lit */
    [-1,1].forEach(function(s){
      var x0=X(s*0.85),x1=X(s*2.6);
      var gr=g.createLinearGradient(x0,0,x1,0);
      gr.addColorStop(0,kernel.css(sh,0));gr.addColorStop(1,kernel.css(deep,0.55));
      g.fillStyle=gr;g.fillRect(Math.min(x0,x1),0,Math.abs(x1-x0),H);});
    function soft(th,y,rx,ry,col,a){
      var x=X(th),yy=Y(y);
      g.save();g.translate(x,yy);g.scale(1,ry/rx);
      var gr=g.createRadialGradient(0,0,0,0,0,rx);
      gr.addColorStop(0,kernel.css(col,a));gr.addColorStop(1,kernel.css(col,0));
      g.fillStyle=gr;g.beginPath();g.arc(0,0,rx,0,7);g.fill();g.restore();}
    /* bone structure: temples, sockets, cheeks, jaw */
    [-1,1].forEach(function(s){
      soft(s*1.05,0.175,52,66,sh,0.34);
      soft(s*0.42,0.172,46,26,sh,0.30);
      soft(s*0.80,0.098,44,58,sh,0.30);
      soft(s*0.66,0.128,38,24,lite,0.5);
      soft(s*0.55,0.100,44,22,blush,fem?0.32:0.16); /* 女腮紅 0.32 */
      soft(s*0.72,0.052,36,44,sh,fem?0.16:0.30);
      soft(s*0.30,0.088,20,34,sh,0.14);});
    soft(0,0.215,86,52,lite,0.55);
    soft(0,0.040,34,16,sh,0.22);
    soft(0,0.024,70,22,deep,0.65);
    /* nose: bridge light, side planes, tip, nostrils */
    g.lineCap="round";
    [-1,1].forEach(function(s){
      g.strokeStyle=kernel.css(sh,0.28);g.lineWidth=6;
      g.beginPath();g.moveTo(X(s*0.085),Y(0.138));
      g.quadraticCurveTo(X(s*0.105),Y(0.122),X(s*0.135),Y(0.108));g.stroke();
      g.strokeStyle=kernel.css(deep,0.55);g.lineWidth=3.4;
      g.beginPath();g.moveTo(X(s*0.13),Y(0.110));
      g.quadraticCurveTo(X(s*0.16),Y(0.098),X(s*0.085),Y(0.094));g.stroke();
      g.fillStyle=kernel.css(deep,0.85);
      g.beginPath();g.ellipse(X(s*0.062),Y(0.0975),4.6,3,s*0.4,0,7);g.fill();});
    g.strokeStyle=kernel.css(lite,0.5);g.lineWidth=5;
    g.beginPath();g.moveTo(X(0),Y(0.144));g.lineTo(X(0),Y(0.118));g.stroke();
    soft(0,0.110,15,11,lite,0.8);
    soft(0,0.093,20,7,sh,0.4);
    g.strokeStyle=kernel.css(sh,0.4);g.lineWidth=2.4;
    g.beginPath();g.moveTo(X(0),Y(0.092));g.lineTo(X(0),Y(0.084));g.stroke();
    /* eyes */
    var eyeY=0.142,eyeTh=0.435,hw=fem?0.245:0.220,hh=fem?0.0185:0.0150; /* ey=-0.012 ex=0.036 eh 女0.037/男0.030 (半高) */
    function drawEye(s){
      var cx=X(s*eyeTh),cy=Y(eyeY);
      var w=Math.abs(X(s*eyeTh+hw)-X(s*eyeTh-hw))/2,h=(Y(eyeY-hh)-Y(eyeY+hh))/2;
      var ix=cx-s*w*0.92,ox=cx+s*w;            /* inner / outer corners */
      soft(s*eyeTh,eyeY+0.020,48,20,sh,0.35);
      function almond(scale){
        g.beginPath();
        g.moveTo(ix,cy+h*0.18);
        g.bezierCurveTo(cx-s*w*0.45,cy-h*1.18*scale,cx+s*w*0.30,cy-h*1.22*scale,ox,cy-h*0.10);
        g.bezierCurveTo(cx+s*w*0.42,cy+h*0.92*scale,cx-s*w*0.40,cy+h*0.98*scale,ix,cy+h*0.18);
        g.closePath();}
      almond(1.04);g.fillStyle="rgba(58,38,36,.85)";g.fill();
      almond(1);
      var wg=g.createLinearGradient(0,cy-h,0,cy+h);
      wg.addColorStop(0,"#a89488");wg.addColorStop(0.34,"#ece4dc");
      wg.addColorStop(0.72,"#fdfbf7");wg.addColorStop(1,"#e3d5cc");
      g.fillStyle=wg;g.fill();
      g.save();almond(1);g.clip();
      var ir=h*1.06,irx=ir*1.30,icx=cx+s*w*0.03,icy=cy-h*0.02;
      var rimC=kernel.shadeHex(eyes,0.32),midC=eyes,litC=kernel.mixHex(eyes,0x9fd0ff,0.34),
          warmC=kernel.mixHex(eyes,0xffd98a,0.45);
      var ig=g.createLinearGradient(0,icy-ir,0,icy+ir);
      ig.addColorStop(0,kernel.css(rimC));ig.addColorStop(0.55,kernel.css(kernel.shadeHex(midC,0.45)));
      ig.addColorStop(0.78,kernel.css(midC));ig.addColorStop(1,kernel.css(litC)); /* 虹膜上暗壓 55%, 下月牙提亮 +35% */
      g.fillStyle=ig;g.beginPath();g.ellipse(icx,icy,irx,ir,0,0,7);g.fill();
      for(var i=0;i<64;i++){var a=R()*6.283,r0=ir*(0.30+R()*0.2),r1=ir*(0.72+R()*0.26);
        g.strokeStyle=R()<0.5?kernel.css(litC,0.5):kernel.css(rimC,0.55);g.lineWidth=1+R()*1.4;
        g.beginPath();g.moveTo(icx+Math.cos(a)*r0*1.3,icy+Math.sin(a)*r0);
        g.lineTo(icx+Math.cos(a)*r1*1.3,icy+Math.sin(a)*r1);g.stroke();}
      g.strokeStyle=kernel.css(warmC,0.75);g.lineWidth=ir*0.13;
      g.beginPath();g.ellipse(icx,icy,irx*0.44,ir*0.44,0,0,7);g.stroke();
      g.fillStyle="#0c0a10";
      g.beginPath();g.ellipse(icx,icy,irx*0.34,ir*0.40,0,0,7);g.fill();
      g.strokeStyle=kernel.css(kernel.shadeHex(eyes,0.16),0.98);g.lineWidth=ir*0.16;
      g.beginPath();g.ellipse(icx,icy,irx*0.97,ir*0.97,0,0,7);g.stroke();
      var sg=g.createLinearGradient(0,cy-h*1.2,0,cy+h*0.2);
      sg.addColorStop(0,"rgba(24,16,20,.62)");sg.addColorStop(1,"rgba(24,16,20,0)");
      g.fillStyle=sg;g.fillRect(cx-w-4,cy-h*1.3,w*2+8,h*1.6);
      g.fillStyle="rgba(255,255,255,.97)"; /* 主高光 0.16ir 左上 */
      g.beginPath();g.ellipse(icx-ir*0.30,icy-ir*0.34,ir*0.16,ir*0.16,-0.3,0,7);g.fill();
      g.fillStyle="rgba(220,240,255,.9)"; /* 副高光 0.07ir 右下 */
      g.beginPath();g.ellipse(icx+ir*0.34,icy+ir*0.38,ir*0.07,ir*0.07,0,0,7);g.fill();
      g.strokeStyle=kernel.css(litC,0.95);g.lineWidth=ir*0.18; /* 下月牙 */
      g.beginPath();g.ellipse(icx,icy,irx*0.84,ir*0.84,0,0.5,2.4);g.stroke();
      g.restore();
      /* tear duct, waterline */
      g.fillStyle="rgba(196,110,104,.8)";
      g.beginPath();g.ellipse(ix+s*3,cy+h*0.16,5,3.4,0,0,7);g.fill();
      g.strokeStyle="rgba(170,110,100,.55)";g.lineWidth=2.4;
      g.beginPath();g.moveTo(ix+s*4,cy+h*0.30);
      g.quadraticCurveTo(cx,cy+h*1.02,ox-s*4,cy+h*0.06);g.stroke();
      /* lower lash line */
      g.strokeStyle="rgba(52,36,34,"+(fem?0.75:0.5)+")";g.lineWidth=fem?3:2.2;
      g.beginPath();g.moveTo(cx-s*w*0.55,cy+h*0.82);
      g.quadraticCurveTo(cx+s*w*0.25,cy+h*1.06,ox-s*2,cy+h*0.02);g.stroke();
      if(fem)for(var l=0;l<4;l++){var t=0.25+l*0.2;
        var lx=kernel.lerp(cx-s*w*0.2,ox,t),ly=cy+h*(1.0-t*0.55);
        g.lineWidth=2;g.beginPath();g.moveTo(lx,ly);g.lineTo(lx+s*3,ly+7);g.stroke();}
      /* upper lash: thick tapered band with an outer wing */
      var lash=fem?0x241a20:0x2e2226;
      g.fillStyle=kernel.css(lash,0.96);
      g.beginPath();
      g.moveTo(ix,cy+h*0.14);
      g.bezierCurveTo(cx-s*w*0.45,cy-h*1.20,cx+s*w*0.30,cy-h*1.26,ox+s*(fem?10:5),cy-h*(fem?0.34:0.16));
      g.bezierCurveTo(cx+s*w*0.55,cy-h*(fem?0.66:0.76),cx+s*w*0.05,cy-h*0.60,cx-s*w*0.42,cy-h*0.54);
      g.bezierCurveTo(cx-s*w*0.72,cy-h*0.40,ix+s*4,cy-h*0.02,ix,cy+h*0.14);
      g.closePath();g.fill();
      /* eyelid crease */
      g.strokeStyle=kernel.css(deep,fem?0.55:0.4);g.lineWidth=2.6;
      g.beginPath();g.moveTo(cx-s*w*0.72,cy-h*1.28);
      g.quadraticCurveTo(cx+s*w*0.05,cy-h*1.72,cx+s*w*0.78,cy-h*1.18);g.stroke();
      soft(s*eyeTh,eyeY-0.024,40,10,sh,0.16);
    }
    drawEye(-1);drawEye(1);
    /* brows */
    [-1,1].forEach(function(s){
      var cy=Y(fem?0.184:0.181),cx=X(s*0.43);
      var w=Math.abs(X(s*0.43+0.20)-X(s*0.43-0.20))/2;
      var bc=kernel.shadeHex(hair,0.55),th2=fem?7.5:10.5;
      for(var i=0;i<46;i++){var t=i/45;
        var x=kernel.lerp(cx-s*w*0.92,cx+s*w,t);
        var y=cy-Math.sin(Math.pow(t,0.8)*Math.PI)*(fem?13:7)+(fem?0:t*4)-t*t*(fem?8:2);
        var len=th2*(1-Math.abs(t-0.35)*0.9)+2;
        g.strokeStyle=kernel.css(bc,0.65+R()*0.35);g.lineWidth=2.2+R()*1.8;
        g.beginPath();g.moveTo(x,y+len*0.5);
        g.lineTo(x+s*(3+t*7),y-len*0.5);g.stroke();}
    });
    /* lips */
    (function(){
      var cx=X(0),cy=Y(0.0785),w=Math.abs(X(0.225)-X(-0.225))/2*(fem?0.94:1);
      var lipC=fem?kernel.mixHex(skin,0xb84a52,0.82):kernel.mixHex(skin,0x96504a,0.68);
      soft(0,0.070,30,9,sh,0.25);
      g.fillStyle=kernel.css(kernel.shadeHex(lipC,0.82),0.95);
      g.beginPath();g.moveTo(cx-w,cy);
      g.bezierCurveTo(cx-w*0.55,cy-(fem?11:7),cx-w*0.16,cy-(fem?12:8),cx,cy-4);
      g.bezierCurveTo(cx+w*0.16,cy-(fem?12:8),cx+w*0.55,cy-(fem?11:7),cx+w,cy);
      g.bezierCurveTo(cx+w*0.4,cy+2,cx-w*0.4,cy+2,cx-w,cy);g.fill();
      g.fillStyle=kernel.css(lipC,0.97);
      g.beginPath();g.moveTo(cx-w*0.94,cy+1);
      g.bezierCurveTo(cx-w*0.4,cy+(fem?15:10),cx+w*0.4,cy+(fem?15:10),cx+w*0.94,cy+1);
      g.bezierCurveTo(cx+w*0.35,cy+4,cx-w*0.35,cy+4,cx-w*0.94,cy+1);g.fill();
      g.strokeStyle=kernel.css(kernel.mixHex(lipC,0x4a2018,0.65),0.9);g.lineWidth=3;
      g.beginPath();g.moveTo(cx-w,cy);
      g.quadraticCurveTo(cx,cy+4.5,cx+w,cy);g.stroke();
      g.fillStyle="rgba(255,226,214,.65)";
      g.beginPath();g.ellipse(cx,cy+(fem?9:6),w*0.34,3.2,0,0,7);g.fill();
    })();
    if(o.freckles)for(var i=0;i<130;i++){
      var th=(R()-0.5)*1.5,y=0.098+R()*0.035-Math.abs(th)*0.012;
      g.fillStyle=kernel.css(kernel.mixHex(skin,0x8a4a2c,0.7),0.35+R()*0.4);
      g.beginPath();g.arc(X(th),Y(y),1+R()*1.6,0,7);g.fill();}
    if(o.old){
      g.strokeStyle=kernel.css(deep,0.4);g.lineWidth=2.2;
      [0.212,0.224].forEach(function(y){
        g.beginPath();g.moveTo(X(-0.5),Y(y));
        g.quadraticCurveTo(X(0),Y(y+0.006),X(0.5),Y(y));g.stroke();});
      [-1,1].forEach(function(s){
        g.beginPath();g.moveTo(X(s*0.17),Y(0.100));
        g.quadraticCurveTo(X(s*0.30),Y(0.082),X(s*0.27),Y(0.066));g.stroke();
        g.beginPath();g.moveTo(X(s*0.66),Y(0.158));g.lineTo(X(s*0.78),Y(0.162));g.stroke();});}
    if(o.scar){
      g.strokeStyle=kernel.css(kernel.mixHex(skin,0xb87a6e,0.8),0.9);g.lineWidth=4.5;
      g.beginPath();g.moveTo(X(0.58),Y(0.196));g.lineTo(X(0.70),Y(0.128));g.stroke();
      g.strokeStyle="rgba(255,230,218,.7)";g.lineWidth=1.8;
      g.beginPath();g.moveTo(X(0.58)+3,Y(0.196));g.lineTo(X(0.70)+3,Y(0.128));g.stroke();}
    if(o.beard){/* stubble under the beard mass */
      for(var j=0;j<2600;j++){var th2=(R()-0.5)*2.5;
        var top=0.088-Math.abs(th2)*0.01+(Math.abs(th2)<0.24?0.006:0.02);
        var y2=0.026+R()*(top-0.026);
        if(Math.abs(th2)<0.23&&y2>0.068&&y2<0.088)continue;
        g.strokeStyle=kernel.css(kernel.shadeHex(o.beard,0.7+R()*0.5),0.5+R()*0.5);g.lineWidth=1.4;
        var x=X(th2),yy=Y(y2);
        g.beginPath();g.moveTo(x,yy);g.lineTo(x+(R()-0.5)*4,yy+5+R()*6);g.stroke();}}
    /* 皮膚噪點已移除 (Gemini): 臉部保持乾淨基色+結構陰影 */
  },false);
  tex.anisotropy=8;
  faceCache[key]=tex;return tex;
}

function faceMaterial(o,fem){
  var t=faceTexture(o,fem);
  /* subsurface feel: warm emissive lift in shadow + peach sheen rim, T-zone gloss */
  return new kernel.THREE.MeshPhysicalMaterial({map:t,roughness:0.72,metalness:0,
    emissive:0x38180e,emissiveMap:t,emissiveIntensity:0.12,
    sheen:0.35,sheenRoughness:0.6,sheenColor:new kernel.THREE.Color(0xffb490),
    clearcoat:0.03,clearcoatRoughness:0.7,envMapIntensity:0.75}); /* 皮膚 rough0.72 metal0 */
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.headRings = headRings;
  kernel.ringAt = ringAt;
  kernel.headGeo = headGeo;
  kernel.faceMaterial = faceMaterial;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ============ head: sculpted cranium/jaw + hand-painted face texture ============ */
HEAD_RINGS = [
 [0.282,0.003,0.003,-0.006],[0.276,0.040,0.048,-0.006],[0.262,0.067,0.079,-0.007],
 [0.242,0.082,0.094,-0.008],[0.218,0.089,0.101,-0.008],[0.192,0.091,0.102,-0.007],
 [0.168,0.088,0.098,-0.005],[0.148,0.085,0.094,-0.003],[0.128,0.083,0.090,-0.001],
 [0.108,0.078,0.085,0.001],[0.088,0.070,0.079,0.003],[0.068,0.060,0.071,0.005],
 [0.052,0.049,0.062,0.006],[0.040,0.037,0.051,0.006],[0.032,0.021,0.037,0.004],
 [0.026,0.007,0.015,0.002]];

faceCache = {};
}
