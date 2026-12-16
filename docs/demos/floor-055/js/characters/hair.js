/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 髮型
 * 職責：髮蓋、分層髮束、動態長髮/馬尾
 * 來源：原單檔 index.html 第 2251–2287 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：CPart, bladeGeo, clamp, gauss, headRings, lerp, ringAt, shadeHex, smooth, tinted, tubeGeo
 * 匯出（kernel 共享）：buildHair
 */

let kernel;



/* ============ hair: cap shell + layered clumps, dynamic back hair / ponytail ============ */
function hairlineAt(th,front,side,back){
  var a=Math.abs(th);
  if(a<1.25)return kernel.lerp(front,side,kernel.smooth(kernel.clamp(a/1.25,0,1)));
  return kernel.lerp(side,back,kernel.smooth(kernel.clamp((a-1.25)/1.4,0,1)));
}

function capGeo(fem,front,side,back,vol,topY){
  var rings=kernel.headRings(fem),seg=42,rows=11,pos=[],uv=[],idx=[];
  for(var j=0;j<=seg;j++){var th=-Math.PI+Math.PI*2*j/seg;
    var hl=hairlineAt(th,front,side,back);
    for(var i=0;i<rows;i++){var s=i/(rows-1);
      var y=kernel.lerp(topY,hl,Math.pow(s,0.92));
      var r=kernel.ringAt(rings,kernel.clamp(y,0.03,0.282));
      /* 髮蓋 +0.012、後腦 +0.016 (Gemini) */
      var off=vol*(0.35+0.65*Math.sin(Math.min(1,s*1.15)*Math.PI*0.72))
        +0.004*kernel.gauss(th,Math.PI,1.1);
      if(i===0)off=0.001;
      pos.push((r[1]+off)*Math.sin(th),y,r[3]+(r[2]+off)*Math.cos(th));
      uv.push(j/seg*0.999,1-s);}}
  for(var j2=0;j2<seg;j2++)for(var i2=0;i2<rows-1;i2++){
    var a=j2*rows+i2,b=a+rows,c=a+1,d=b+1;idx.push(a,c,b,b,c,d);}
  var g=new kernel.THREE.BufferGeometry();
  g.setAttribute("position",new kernel.THREE.Float32BufferAttribute(pos,3));
  g.setAttribute("uv",new kernel.THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();return g;
}

function clumpShade(len,tint){
  return function(x,y,z){var s=kernel.clamp(-y/len,0,1);
    return tint*(0.60+0.42*s)};}
/* 天使環: 65% 處 mix 白 0.32 (Gemini) */
function angelShade(color,len,tint){
  var base=clumpShade(len,tint);
  return function(x,y,z){
    var c=kernel.tinted(color,base(x,y,z));
    var s=kernel.clamp(-y/len,0,1);
    var ring=0.32*Math.exp(-Math.pow((s-0.65)/0.10,2));
    return [c[0]+(1-c[0])*ring,c[1]+(1-c[1])*ring,c[2]+(1-c[2])*ring];};}

function addClump(p,color,fem,th,y,len,w,o){
  o=o||{};var r=kernel.ringAt(kernel.headRings(fem),kernel.clamp(y,0.03,0.282));
  var off=o.off!==undefined?o.off:0.013;
  var x=(r[1]+off)*Math.sin(th)+(o.dx||0),z=r[3]+(r[2]+off)*Math.cos(th)+(o.dz||0);
  p.add(kernel.bladeGeo(len,w,o.t||0.020,o.bend!==undefined?o.bend:0.018,o.sway||0,o.prof),
    color,o.x!==undefined?o.x:x,y,o.z!==undefined?o.z:z,
    {k:"hair",eo:"YXZ",ry:o.ry!==undefined?o.ry:th,rx:o.rx||0,rz:o.rz||0,
     shade:angelShade(color,len,o.tint||1)});
}

function buildHair(head,o,fem,R){
  var hair=o.hair||0x3a2a1c,p=new kernel.CPart(),dyn=null;
  var style=o.hairStyle||(o.longHair?"long":o.ponytail?"ponytail":fem?"long":"short");
  function dynGroup(x,y,z){dyn=new kernel.THREE.Group();dyn.position.set(x,y,z);head.add(dyn);return dyn}
  if(o.helm){
    var armor=o.armor||0xc2ccd6,trim=o.trim||0xa51f1c;
    p.add(capGeo(fem,0.205,0.135,0.075,0.013,0.302),armor,0,0,0,{k:"metal"});
    p.add(kernel.tubeGeo([[0.212,0.098,0.106,-0.006],[0.196,0.101,0.109,-0.006]],{seg:36,
      th0:-1.5,th1:1.5}),0xb08a3e,0,0,0,{k:"polished"});           /* circlet */
    p.add(kernel.tubeGeo([[0.150,0.104,0.112,-0.006],[0.082,0.112,0.118,-0.008],
      [0.058,0.116,0.120,-0.008]],{seg:30,th0:1.15,th1:Math.PI*2-1.15}),armor,0,0,0,{k:"metal"});
    p.box(armor,0,0.150,0.108,0.026,0.105,0.012,{k:"metal",rx:0.10});  /* nasal */
    p.sph(0xb08a3e,0,0.212,0.104,0.016,{k:"polished",sz:0.6});
    [-1,1].forEach(function(s){
      p.add(kernel.tubeGeo([[0.150,0.100,0.106,-0.004],[0.070,0.096,0.100,-0.002],
        [0.038,0.086,0.090,0.002]],{seg:10,th0:s>0?0.72:-1.42,th1:s>0?1.42:-0.72}),
        armor,0,0,0,{k:"metal"});
      p.sph(0xb08a3e,s*0.098,0.150,0.018,0.013,{k:"polished"});});
    for(var i=0;i<11;i++){var t=i/10;                                /* plume */
      p.add(kernel.bladeGeo(0.13+Math.sin(t*Math.PI)*0.07,0.030,0.014,0.05,0),
        trim,0,0.300-Math.abs(t-0.42)*0.05,kernel.lerp(0.075,-0.115,t),
        {k:"heavy",rx:2.55-t*0.9,shade:clumpShade(0.18,0.95+R()*0.15)});}
    p.box(0xb08a3e,0,0.298,-0.018,0.018,0.022,0.20,{k:"polished",rx:0.06});
    head.add(p.mesh());head.scale.set(1,0.9375,1);return null;
  }
  var hoodC=o.hood,front=0.216,side=0.122,back=0.058,vol=0.012; /* 髮蓋 +0.012 */
  if(style==="slick"){front=0.234;side=0.136;vol=0.010;}
  if(fem){front=0.220;side=0.112;back=0.052;vol=0.012;}
  if(hoodC){vol=0.008;}
  /* 四層髮型之一/二: 外髮蓋 + 內層 (降明度 12%, 髮際略低露出內層邊) */
  p.add(capGeo(fem,front-0.007,side-0.007,back-0.007,vol-0.0045,0.293),hair,0,0,0,
    {k:"hair",shade:function(){return 0.88}});
  p.add(capGeo(fem,front,side,back,vol,0.297),hair,0,0,0,{k:"hair",
    shade:function(x,y,z){return 0.68+0.36*kernel.clamp((y-0.05)/0.24,0,1)+
      0.20*Math.exp(-Math.pow((y-0.235)/0.035,2))}}); /* 天使環帶 */
  /* fringe */
  var sweep=(o.seed||0)%2?1:-1;
  if(style!=="slick"&&style!=="bun"){
    var n=8; /* 瀏海 7-9 片 */
    for(var f=0;f<n;f++){var ft=f/(n-1)*2-1,th=ft*(fem?0.92:0.98);
      var len,rz=0,bend=0.020;
      if(fem){len=0.092-Math.abs(ft)*0.010+((f%2)?0.012:0);
        if(Math.abs(ft)<0.16)len*=0.86;
        if(f===2||f===5)len*=0.70;} /* V 縫 x2 */
      else{len=0.088+ (ft*sweep)*0.016-Math.abs(ft)*0.006+((f%2)?0.010:0);
        rz=sweep*0.26*(1-Math.abs(ft)*0.4);bend=0.016;}
      addClump(p,hair,fem,th,0.260-Math.abs(ft)*0.018,len,0.042,
        {rx:-0.10-Math.abs(ft)*0.06,rz:rz,bend:bend,t:0.018,off:0.015,
         tint:0.92+R()*0.2,sway:fem?ft*0.012:sweep*0.02});}
    /* second, higher layer for volume */
    for(var f2=0;f2<6;f2++){var ft2=f2/5*2-1;
      addClump(p,hair,fem,ft2*0.8,0.280-Math.abs(ft2)*0.012,0.082,0.062,
        {rx:-0.22,rz:fem?ft2*0.12:sweep*0.22,bend:0.018,t:0.032,off:0.014,tint:1.0+R()*0.14});}
  }
  if(style==="slick"){
    for(var s2=0;s2<9;s2++){var st=s2/8*2-1;
      addClump(p,hair,fem,st*1.15,0.262-Math.abs(st)*0.02,0.13,0.042,
        {rx:0.38,ry:st*1.15,bend:-0.035,t:0.024,off:0.014,tint:0.95+R()*0.14});}
  }
  /* crown and back layers */
  for(var c=0;c<14;c++){var ct=c/13,th2=kernel.lerp(-2.7,2.7,ct);
    if(Math.abs(th2)<0.7)continue;
    var long2=style==="long";
    addClump(p,hair,fem,th2,0.262-Math.abs(Math.sin(th2))*0.03,
      long2?0.20:0.115+R()*0.03,0.048,
      {rx:-0.06,bend:0.014,t:0.022,off:0.015,tint:0.88+R()*0.2});}
  /* side locks / sideburns */
  [-1,1].forEach(function(s){
    if(fem&&style!=="bun"){
      addClump(p,hair,fem,s*1.02,0.205,style==="long"?0.34:0.24,0.030,
        {rx:-0.06,bend:0.030,t:0.018,off:0.014,tint:1.02});
      addClump(p,hair,fem,s*1.22,0.195,style==="long"?0.40:0.26,0.034,
        {rx:-0.04,bend:0.026,t:0.02,off:0.015,tint:0.94});
      addClump(p,hair,fem,s*0.86,0.215,0.17,0.024,
        {rx:-0.10,bend:0.024,t:0.014,off:0.013,tint:1.08});
    }else if(!fem){
      addClump(p,hair,fem,s*1.18,0.175,o.beard?0.15:0.11,0.024,
        {rx:-0.05,bend:0.012,t:0.014,off:0.011,tint:0.95});
      addClump(p,hair,fem,s*1.45,0.185,0.13,0.028,
        {rx:-0.08,bend:0.014,t:0.016,off:0.012,tint:0.9});
    }});
  if(style==="long"){
    var dg=dynGroup(0,0.215,-0.055),dp=new kernel.CPart();
    dp.add(kernel.tubeGeo([[0.045,0.088,0.070,-0.018],[-0.10,0.104,0.072,-0.040],
      [-0.28,0.112,0.066,-0.058],[-0.46,0.104,0.056,-0.070],[-0.60,0.082,0.044,-0.078],
      [-0.70,0.048,0.030,-0.082]],{seg:22,th0:Math.PI-1.18,th1:Math.PI+1.18}),
      hair,0,0,0,{k:"hair",shade:function(x,y,z){return 0.55+0.4*kernel.clamp(-y/0.7,0,1)}});
    for(var L=0;L<7;L++){var lt=L/6*2-1,th3=Math.PI+lt*1.12;
      var len2=0.66-Math.abs(lt)*0.13+((L%3)-1)*0.035;
      dp.add(kernel.bladeGeo(len2,0.078,0.022,0.055,Math.sin(lt*2.4)*0.035),hair,
        Math.sin(th3)*0.096,0.035-Math.abs(lt)*0.03,-0.020+Math.cos(th3)*0.062,
        {k:"hair",eo:"YXZ",ry:th3,rx:-0.05,shade:angelShade(hair,len2,0.9+R()*0.24)});}
    for(var L2=0;L2<5;L2++){var lt2=L2/4*2-1,th4=Math.PI+lt2*0.85;
      var len3=0.52-Math.abs(lt2)*0.08;
      dp.add(kernel.bladeGeo(len3,0.066,0.02,0.07,Math.sin(lt2*2.1)*0.028),hair,
        Math.sin(th4)*0.102,0.055,-0.016+Math.cos(th4)*0.070,
        {k:"hair",eo:"YXZ",ry:th4,rx:-0.09,shade:angelShade(hair,len3,1.02+R()*0.18)});}
    dg.add(dp.mesh());
  }
  if(style==="ponytail"){
    p.sph(hair,0,0.272,-0.098,0.045,{k:"hair",sx:0.9,sy:1.05,sz:0.9});
    p.add(new kernel.THREE.TorusGeometry(0.034,0.011,8,18),o.trim||0xa51f1c,0,0.268,-0.112,
      {k:"heavy",rx:0.7});
    var dg2=dynGroup(0,0.272,-0.105),dp2=new kernel.CPart();
    for(var T=0;T<13;T++){var tt=T/12*2-1;
      var len4=0.50-Math.abs(tt)*0.09+((T%3)-1)*0.03;
      dp2.add(kernel.bladeGeo(len4,0.046,0.024,0.10,tt*0.05),hair,
        tt*0.038,0.012-Math.abs(tt)*0.014,-0.012-Math.abs(tt)*0.01,
        {k:"hair",eo:"YXZ",ry:Math.PI+tt*0.35,rx:-0.34-Math.abs(tt)*0.08,
         shade:clumpShade(len4,0.92+R()*0.22)});}
    dg2.add(dp2.mesh());
  }
  if(style==="bun"){
    p.sph(hair,0,0.292,-0.062,0.056,{k:"hair",sx:1.05,sy:0.88,sz:1.0,
      shade:function(x,y,z){return 0.8+y*2.4}});
    for(var B=0;B<7;B++){var bt=B/6*2-1;
      addClump(p,hair,fem,bt*1.0,0.268-Math.abs(bt)*0.016,0.09,0.04,
        {rx:0.35,bend:-0.03,t:0.016,off:0.013,tint:0.98});}
    p.add(new kernel.THREE.TorusGeometry(0.05,0.009,8,20),o.trim||0xe8dcc2,0,0.288,-0.058,
      {k:"heavy",rx:1.15});
    p.cyl(0xb08a3e,0.02,0.305,-0.06,0.004,0.004,0.17,{k:"polished",rz:1.35,ry:0.3});
    [-1,1].forEach(function(s){
      addClump(p,hair,fem,s*1.05,0.20,0.15,0.034,{rx:-0.06,bend:0.02,t:0.014,off:0.013});});
  }
  if(!hoodC&&style!=="bun"){ /* 外翹 7 片 bend0.018-0.026 + 呆毛 2 */
    for(var fk=0;fk<7;fk++){var ft3=fk/6*2-1;
      addClump(p,hair,fem,ft3*2.3,0.252-Math.abs(ft3)*0.03,0.10,0.038,
        {rx:-0.42,rz:ft3*0.35,bend:0.018+Math.abs(ft3)*0.008,t:0.016,off:0.016,
         tint:1.02+R()*0.12});}
    [-1,1].forEach(function(s){
      p.add(kernel.bladeGeo(0.075,0.013,0.007,0.030,s*0.012),hair,
        s*0.012,0.292,-0.01,{k:"hair",eo:"YXZ",rx:2.65,rz:s*0.45,
        shade:angelShade(hair,0.075,1.05)});});
  }
  if(o.beard){
    var bc=o.beard,full=o.old?1:0.82;
    p.add(kernel.tubeGeo([[0.098,0.082,0.088,0.002],[0.068,0.076,0.086,0.006],
      [0.036,0.066,0.080,0.010],[0.000,0.052,0.070,0.014],
      [-0.045*full,0.034,0.056,0.018],[-0.085*full,0.012,0.034,0.022]],
      {seg:24,th0:-1.22,th1:1.22}),bc,0,0,0,{k:"hair",
      shade:function(x,y,z){return 0.62+0.45*kernel.clamp((0.08-y)/0.16,0,1)}});
    for(var b2=0;b2<11;b2++){var bt2=b2/10*2-1;
      addClump(p,bc,fem,bt2*0.95,0.062,0.13*full-Math.abs(bt2)*0.035,0.040,
        {rx:-0.12,bend:0.02,t:0.02,off:0.020,tint:0.92+R()*0.2});}
    [-1,1].forEach(function(s){   /* moustache */
      p.add(kernel.bladeGeo(0.055,0.034,0.016,0.012,s*0.02),bc,s*0.020,0.092,0.092,
        {k:"hair",eo:"YXZ",ry:s*0.35,rx:-0.35,rz:s*0.85,shade:clumpShade(0.055,1.0)});});
  }
  if(o.cap){
    p.add(capGeo(fem,0.225,0.185,0.165,0.016,0.306),o.cap,0,0,0,{k:"heavy"});
    p.add(kernel.tubeGeo([[0.212,0.100,0.108,-0.004],[0.192,0.103,0.111,-0.004]],{seg:32}),
      kernel.shadeHex(o.cap,0.72),0,0,0,{k:"leather"});
    p.sph(o.cap,0,0.208,0.128,0.075,{k:"leather",sx:1.05,sy:0.16,sz:0.95});
    p.sph(0xb08a3e,0,0.310,-0.006,0.014,{k:"polished",sy:0.6});
  }
  if(hoodC){
    p.add(capGeo(fem,0.252,0.105,0.010,0.034,0.322),hoodC,0,0,0,{k:"heavy",
      shade:function(x,y,z){return 0.72+0.36*kernel.clamp((y-0.02)/0.28,0,1)}});
    p.add(kernel.bladeGeo(0.20,0.085,0.05,0.06,0),hoodC,0,0.295,-0.125,
      {k:"heavy",eo:"YXZ",ry:Math.PI,rx:-0.55});
    p.add(kernel.tubeGeo([[0.075,0.128,0.122,-0.010],[0.005,0.152,0.140,-0.012],
      [-0.065,0.178,0.156,-0.014]],{seg:28,th0:0.62,th1:Math.PI*2-0.62}),
      hoodC,0,0,0,{k:"heavy"});
    [-1,1].forEach(function(s){   /* hood edge rolls framing the face */
      p.add(kernel.bladeGeo(0.19,0.034,0.030,0.015,s*0.01),kernel.shadeHex(hoodC,0.8),
        s*0.088,0.245,0.062,{k:"heavy",eo:"YXZ",ry:s*0.9,rx:-0.08});});
  }
  if(o.glasses){
    [-1,1].forEach(function(s){
      p.add(new kernel.THREE.TorusGeometry(0.031,0.0028,6,24),0x8a6a34,s*0.036,0.158,0.096,
        {k:"polished",ry:s*0.14,sx:1.12,sy:0.92});
      p.cyl(0x8a6a34,s*0.082,0.168,0.038,0.0024,0.0024,0.115,
        {k:"polished",rx:Math.PI/2-0.06,ry:s*0.10});});
    p.cyl(0x8a6a34,0,0.166,0.100,0.0026,0.0026,0.026,{k:"polished",rz:Math.PI/2});
  }
  head.add(p.mesh());
  /* 7.5 頭身: 頭高 0.256 -> 0.24 (crown1.80/chin1.56, hips0.96+head0.576) */
  head.scale.set(1,0.9375,1);
  return dyn;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.buildHair = buildHair;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;
}
