/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 服裝與身體
 * 職責：胸甲、制服、腰帶裝備、關節四肢、靴子
 * 來源：原單檔 index.html 第 2453–2803 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：CPart, SKIN, bladeGeo, clamp, gauss, lerp, ringAt, shadeHex, tinted, tubeGeo
 * 匯出（kernel 共享）：GOLD, buildArm, buildCape, buildLeg, buildTorso
 */

let kernel;
let LEATHER;


function torsoRings(fem){
  /* Gemini 半寬: 胸 男0.188/女0.152、腰 男0.145/女0.114、骨盆(y0.96) 男0.158/女0.152 */
  return fem?[
   [0.575,0.062,0.056,-0.004],[0.545,0.106,0.078,-0.006],[0.505,0.144,0.092,-0.006],
   [0.455,0.152,0.100,-0.004],[0.390,0.150,0.102,-0.002],[0.320,0.132,0.092,0],
   [0.250,0.118,0.084,0.001],[0.180,0.114,0.082,0.002],[0.110,0.126,0.090,0.002],
   [0.040,0.146,0.100,0.001],[-0.025,0.152,0.104,0],[-0.090,0.142,0.097,-0.002],
   [-0.135,0.112,0.080,-0.002]]:
  [[0.575,0.070,0.062,-0.004],[0.545,0.132,0.090,-0.006],[0.505,0.178,0.106,-0.006],
   [0.455,0.188,0.114,-0.004],[0.390,0.182,0.116,-0.002],[0.320,0.168,0.108,0],
   [0.250,0.152,0.100,0.001],[0.180,0.145,0.096,0.002],[0.120,0.148,0.098,0.002],
   [0.050,0.156,0.104,0.001],[-0.020,0.158,0.105,0],[-0.085,0.148,0.100,-0.002],
   [-0.135,0.118,0.083,-0.002]];
}

function shellRings(base,ys,off,exs){
  return ys.map(function(y,i){var r=kernel.ringAt(base,y);
    return [y,r[1]+off,r[2]+off*0.92,r[3],exs&&exs[i]];});
}

function foldShade(n,amt,base){
  return function(x,y,z){var th=Math.atan2(x,z);
    return (base||0.9)+amt*Math.sin(th*n+1.3)+0.08*kernel.clamp((y+0.4)/0.8,0,1)};}

function buildTorso(o,fem,R,style){
  var coat=o.coat!==undefined?o.coat:0xe6e0d2,trim=o.trim||0xa51f1c,
      armor=o.armor||0xb9c4ce,dark=o.dark||0x333a44;
  var p=new kernel.CPart(),TR=torsoRings(fem);
  var plate=(style==="knight"||style==="hero"||style==="scout");
  var bumps=fem?[[0.48,0.398,0.021,0.36,0.052],[-0.48,0.398,0.021,0.36,0.052],
      [Math.PI,-0.03,0.014,0.7,0.07],[2.6,0.44,0.005,0.4,0.06],[-2.6,0.44,0.005,0.4,0.06]]:
    [[0.55,0.415,0.009,0.42,0.06],[-0.55,0.415,0.009,0.42,0.06],
      [0,0.26,0.004,0.5,0.09],[Math.PI,-0.03,0.011,0.7,0.07],
      [2.6,0.45,0.007,0.4,0.07],[-2.6,0.45,0.007,0.4,0.07],[Math.PI,0.50,0.008,0.6,0.05]];
  p.add(kernel.tubeGeo(TR,{seg:36,bumps:bumps,capBot:true}),coat,0,0,0,
    {k:style==="smith"?"heavy":"cloth",
     shade:function(x,y,z){return 0.86+0.16*kernel.clamp((y+0.1)/0.65,0,1)}});
  if(plate){
    var light=style==="scout";
    var topDy=function(th){return -0.058*kernel.gauss(th,0,0.66)-0.022*kernel.gauss(th,Math.PI,0.7)
      -0.075*(kernel.gauss(th,1.57,0.44)+kernel.gauss(th,-1.57,0.44))};
    var botDy=function(th){return -0.042*kernel.gauss(th,0,0.52)-0.018*kernel.gauss(th,Math.PI,0.6)
      +0.016*(kernel.gauss(th,1.57,0.5)+kernel.gauss(th,-1.57,0.5))};
    var ys=light?[0.50,0.455,0.40,0.34,0.28,0.225]:[0.52,0.475,0.415,0.345,0.275,0.215,0.175];
    var exs=ys.map(function(y,i){return i===0?{dy:topDy}:i===ys.length-1?{dy:botDy}:undefined});
    p.add(kernel.tubeGeo(shellRings(TR,ys,0.0145,exs),{seg:40,bumps:bumps.concat([
      [0,0.36,0.0055,0.11,0.17],[0.9,0.30,-0.003,0.3,0.12],[-0.9,0.30,-0.003,0.3,0.12]])}),
      armor,0,0,0,{k:"metal"});
    /* rolled gold edges, neck and hem */
    p.add(kernel.tubeGeo(shellRings(TR,[ys[0]+0.004,ys[0]-0.012],0.0175,
      [{dy:topDy},{dy:topDy}]),{seg:40}),kernel.GOLD,0,0,0,{k:"polished"});
    p.add(kernel.tubeGeo(shellRings(TR,[ys[ys.length-1]+0.014,ys[ys.length-1]-0.002],0.0175,
      [{dy:botDy},{dy:botDy}]),{seg:40}),kernel.GOLD,0,0,0,{k:"polished"});
    /* rivets along the hem */
    for(var i=0;i<16;i++){var th=i/16*Math.PI*2;
      var r=kernel.ringAt(TR,0.20);
      p.sph(kernel.GOLD,(r[1]+0.018)*Math.sin(th),0.196+botDy(th),r[3]+(r[2]+0.017)*Math.cos(th),
        0.0062,{k:"polished"});}
    if(o.emblem==="cross"){
      p.add(kernel.tubeGeo(shellRings(TR,[0.462,0.40,0.33,0.262],0.0195),
        {seg:4,th0:-0.088,th1:0.088,bumps:bumps}),trim,0,0,0,{k:"polished"});
      p.add(kernel.tubeGeo(shellRings(TR,[0.402,0.362],0.0195),
        {seg:16,th0:-0.54,th1:0.54,bumps:bumps}),trim,0,0,0,{k:"polished"});
      p.sph(kernel.GOLD,0,0.382,0.140,0.017,{k:"polished",sz:0.55});
    }else if(o.emblem==="dragon"){
      p.sph(kernel.GOLD,0,0.385,0.136,0.040,{k:"polished",sz:0.34,sy:1.12});
      p.sph(0x1c2a44,0,0.385,0.146,0.031,{k:"polished",sz:0.30,sy:1.12});
      [-1,1].forEach(function(s){
        p.add(kernel.bladeGeo(0.085,0.030,0.008,0.01,s*0.02),0xc8d6ea,s*0.012,0.405,0.152,
          {k:"polished",rz:s*1.15,rx:-0.15});});
      p.sph(0xc8d6ea,0,0.382,0.154,0.011,{k:"polished",sz:0.6,sy:1.5});
    }else{
      p.sph(kernel.GOLD,0,0.455,0.132,0.019,{k:"polished",sz:0.5,sy:1.25});
      p.sph(0x8c1d18,0,0.455,0.140,0.011,{k:"polished",sz:0.55,sy:1.3});
    }
    if(!light){/* faulds: three flaring lames below the belt line */
      for(var f=0;f<3;f++){var y0=0.118-f*0.042;
        p.add(kernel.tubeGeo(shellRings(TR,[y0,y0-0.040],0.016+f*0.007,
          [undefined,{dy:function(th){return -0.020*kernel.gauss(th,0,0.6)}}]),
          {seg:36,th0:0.30,th1:Math.PI*2-0.30}),armor,0,0,0,{k:"metal",
          shade:function(x,y,z){return 0.9+ (y>0.05?0.08:0)}});}}
    /* gorget */
    p.add(kernel.tubeGeo([[0.590,0.072,0.067,-0.004],[0.556,0.088,0.080,-0.005],
      [0.522,0.114,0.096,-0.006]],{seg:28}),armor,0,0,0,{k:"metal"}); /* 領口 +0.012 */
    p.add(kernel.tubeGeo([[0.594,0.073,0.068,-0.004],[0.584,0.076,0.071,-0.004]],{seg:28}),
      kernel.GOLD,0,0,0,{k:"polished"});
  }else{
    /* civilian tailoring: shirt V, lapels, buttons */
    var shirt=style==="dress"?0xe8dcc2:0xd9cfba;
    p.add(kernel.tubeGeo(shellRings(TR,[0.545,0.47,0.40,0.345],0.005),
      {seg:10,th0:-0.34,th1:0.34,bumps:bumps}),shirt,0,0,0,{k:"cloth"});
    [-1,1].forEach(function(s){
      p.add(kernel.tubeGeo(shellRings(TR,[0.555,0.48,0.40,0.335],0.009),
        {seg:6,th0:s>0?0.30:-0.62,th1:s>0?0.62:-0.30,bumps:bumps}),
        kernel.shadeHex(coat,0.78),0,0,0,{k:"cloth"});
      p.add(kernel.tubeGeo(shellRings(TR,[0.555,0.48,0.40,0.335],0.0115),
        {seg:2,th0:s>0?0.30:-0.375,th1:s>0?0.375:-0.30,bumps:bumps}),
        trim,0,0,0,{k:"heavy"});});
    for(var b=0;b<4;b++){var by=0.33-b*0.062,r2=kernel.ringAt(TR,by);
      [-1,1].forEach(function(s){
        p.sph(kernel.GOLD,s*0.030,by,r2[3]+r2[2]+0.008,0.0085,{k:"polished",sz:0.6});});}
    p.add(kernel.tubeGeo([[0.610,0.076,0.070,-0.004],[0.568,0.092,0.082,-0.005],
      [0.535,0.110,0.094,-0.006]],{seg:26,th0:0.55,th1:Math.PI*2-0.55}), /* 領口 +0.012 */
      kernel.shadeHex(coat,0.8),0,0,0,{k:"heavy"});
  }
  if(style==="smith"){
    p.add(kernel.tubeGeo(shellRings(TR,[0.44,0.34,0.22,0.10,-0.02,-0.16,-0.30],0.013,
      [undefined,undefined,undefined,undefined,undefined,undefined,
       {dy:function(th){return 0.03*Math.abs(th)}}]),
      {seg:22,th0:-0.82,th1:0.82,bumps:bumps}),0x5a4030,0,0,0,{k:"leather",
      shade:foldShade(7,0.10,0.88)});
    p.box(0x4a3424,0.07,0.02,0.128,0.11,0.12,0.025,{k:"leather",rx:0.06,ry:0.25});
    [-1,1].forEach(function(s){
      p.box(LEATHER,s*0.085,0.50,0.085,0.035,0.15,0.012,{k:"leather",rx:-0.35,rz:s*0.15});});
    p.cyl(0x39434d,-0.15,0.06,0.10,0.016,0.020,0.13,{k:"metal",rz:0.2}); /* tongs handle */
  }
  if(style==="dress"){
    p.add(kernel.tubeGeo(shellRings(TR,[0.30,0.20,0.08,-0.06,-0.22,-0.36],0.020),
      {seg:20,th0:-0.72,th1:0.72,bumps:bumps}),0xe2d4ba,0,0,0,{k:"cloth",
      shade:foldShade(8,0.09,0.92)});
  }
  /* diagonal strap / sash */
  if(style==="hero"||style==="scout"||(o.sash&&style!=="dress")){
    var sashC=o.sash||LEATHER,dir=style==="hero"?1:-1;
    var dyS=function(th){return dir*0.135*Math.sin(th)};
    p.add(kernel.tubeGeo(shellRings(TR,[0.385,0.318],plate?0.020:0.009,[{dy:dyS},{dy:dyS}]),
      {seg:40,bumps:bumps}),sashC,0,0,0,{k:o.sash?"heavy":"leather"});
    if(plate)p.box(kernel.GOLD,dir*0.075,0.352,0.128,0.045,0.055,0.016,
      {k:"polished",ry:dir*0.5,rz:dir*0.6});
  }
  /* coat skirt / dress skirt */
  if(o.coatSkirt!==false){
    var dress=style==="dress",hemY=dress?-0.80:(fem?-0.40:-0.365);
    var ys2=dress?[0.10,0.0,-0.16,-0.36,-0.58,-0.80]:[0.085,0.0,-0.13,-0.25,hemY];
    var rings=ys2.map(function(y,i){
      var t=i/(ys2.length-1),r=kernel.ringAt(TR,kernel.clamp(y,-0.13,0.2));
      var flare=(dress?0.105:0.065)*Math.pow(t,1.35); /* 下擺外擴 ~1.45x 骨盆 */
      return [y,r[1]+0.012+flare,r[2]+0.011+flare*0.88,r[3]-0.006*t,
        {rs:function(th){return 1+(0.012+0.045*t)*Math.sin(th*9+1.3)},
         dy:i===ys2.length-1?function(th){return 0.018*Math.sin(th*9+1.3)
           +(dress?0:0.05*kernel.gauss(th,0.55,0.3)+0.05*kernel.gauss(th,-0.55,0.3))}:undefined}];});
    var th0=dress?-Math.PI:0.40,th1=dress?Math.PI:Math.PI*2-0.40;
    p.add(kernel.tubeGeo(rings,{seg:44,th0:th0,th1:th1}),coat,0,0,0,
      {k:"heavy",shade:foldShade(9,0.13,0.88)});
    var hemR=rings[rings.length-1];
    var hem=[[hemY+0.014,hemR[1]+0.002,hemR[2]+0.002,hemR[3],hemR[4]],
             [hemY,hemR[1]+0.0035,hemR[2]+0.0035,hemR[3],hemR[4]]]; /* 滾邊 0.014 */
    p.add(kernel.tubeGeo(hem,{seg:44,th0:th0,th1:th1}),trim,0,0,0,{k:"heavy",shade:foldShade(9,0.1,0.92)});
    if(!dress)[-1,1].forEach(function(s){   /* front panel trim */
      p.add(kernel.bladeGeo(0.42,0.026,0.010,0.05,s*0.03),trim,s*0.082,0.055,0.098,
        {k:"heavy",eo:"YXZ",ry:s*0.62,rx:-0.10,rz:s*0.10});});
  }
  /* belt, buckle, pouches, vial, scabbard */
  var beltY=style==="dress"?0.20:0.145;
  p.add(kernel.tubeGeo(shellRings(TR,[beltY+0.028,beltY-0.028],plate?0.019:0.010),{seg:36,bumps:bumps}),
    style==="dress"?(o.sash||trim):LEATHER,0,0,0,{k:style==="dress"?"heavy":"leather"});
  var br=kernel.ringAt(TR,beltY);
  p.box(kernel.GOLD,0,beltY,br[3]+br[2]+(plate?0.024:0.015),0.062,0.048,0.014,{k:"polished"});
  p.box(LEATHER,0,beltY,br[3]+br[2]+(plate?0.030:0.021),0.040,0.028,0.008,{k:"leather"});
  p.box(0x5a4030,0.148,beltY-0.045,0.055,0.085,0.115,0.055,{k:"leather",ry:0.7,rz:0.05});
  p.box(0x6a4c34,0.152,beltY+0.005,0.058,0.090,0.045,0.060,{k:"leather",ry:0.7});
  p.sph(kernel.GOLD,0.168,beltY-0.012,0.082,0.010,{k:"polished"});
  p.box(0x44301f,0.105,beltY-0.04,-0.095,0.075,0.10,0.05,{k:"leather",ry:-0.5});
  if(plate||style==="merchant"){
    p.cyl(0x7fc8e8,0.128,beltY-0.055,0.098,0.014,0.017,0.062,{k:"polished",rz:0.12});
    p.cyl(kernel.GOLD,0.124,beltY-0.018,0.098,0.009,0.011,0.018,{k:"polished",rz:0.12});
  }
  if(o.scabbard!==false&&style!=="dress"&&style!=="smith"){
    var sc=style==="hero"?0x232a33:0x3d2b1c;
    p.add(kernel.tubeGeo([[0.02,0.040,0.020,0],[-0.10,0.038,0.019,0],[-0.42,0.033,0.017,0],
      [-0.68,0.027,0.015,0],[-0.78,0.016,0.011,0]],{seg:14,capBot:true}),
      sc,-0.168,beltY+0.01,0.030,{k:"leather",eo:"YXZ",ry:0.25,rx:0.30,rz:-0.10});
    p.add(kernel.tubeGeo([[0.035,0.044,0.023,0],[-0.015,0.043,0.022,0]],{seg:14}),
      kernel.GOLD,-0.168,beltY+0.01,0.030,{k:"polished",eo:"YXZ",ry:0.25,rx:0.30,rz:-0.10});
    p.add(kernel.tubeGeo([[-0.66,0.030,0.017,0],[-0.79,0.014,0.011,0]],{seg:14}),
      kernel.GOLD,-0.168,beltY+0.01,0.030,{k:"polished",eo:"YXZ",ry:0.25,rx:0.30,rz:-0.10});
    p.box(LEATHER,-0.150,beltY+0.02,0.045,0.03,0.09,0.014,{k:"leather",rz:0.3,ry:0.4});
  }
  if(o.scarf){
    p.add(new kernel.THREE.TorusGeometry(0.082,0.027,10,26),o.scarf,0,0.566,-0.002,
      {k:"heavy",rx:Math.PI/2-0.14,sx:1.05,sz:1.15,shade:foldShade(11,0.12,0.92)});
    p.sph(o.scarf,0.055,0.545,0.088,0.036,{k:"heavy",sx:1.1,sy:0.85,sz:0.8});
    p.add(kernel.bladeGeo(0.26,0.070,0.016,0.035,0.02,[0.7,1,1,0.98,0.94,0.88,0.8,0.55]),
      o.scarf,0.075,0.545,0.105,{k:"heavy",eo:"YXZ",ry:0.35,rx:-0.14,rz:0.10,
      shade:foldShade(5,0.1,0.94)});
    p.add(kernel.bladeGeo(0.19,0.062,0.014,0.025,-0.015,[0.7,1,1,0.98,0.94,0.88,0.8,0.55]),
      kernel.shadeHex(o.scarf,0.85),0.028,0.540,0.112,{k:"heavy",eo:"YXZ",ry:0.12,rx:-0.10,rz:-0.06});
  }
  if(o.cape){/* clasps and chain */
    [-1,1].forEach(function(s){
      p.sph(kernel.GOLD,s*0.128,0.528,0.082,0.024,{k:"polished",sz:0.5,ry:s*0.6});
      p.sph(trim,s*0.128,0.528,0.092,0.013,{k:"polished",sz:0.5,ry:s*0.6});});
    for(var ci=0;ci<=8;ci++){var t=ci/8*2-1;
      p.sph(kernel.GOLD,t*0.118,0.520-Math.cos(t*1.2)*0.0-(1-t*t)*0.028,0.098+(1-t*t)*0.028,
        0.0068,{k:"polished"});}
  }
  return p;
}

function buildHand(p,color,side,gloved){
  var k=gloved?"leather":"skin";
  p.add(kernel.tubeGeo([[-0.252,0.034,0.020,0],[-0.295,0.043,0.021,0.002],
    [-0.335,0.044,0.019,0.003],[-0.360,0.040,0.016,0.002]],{seg:16}),
    color,0,0,0,{k:k});
  var lens=[0.062,0.072,0.068,0.052];
  for(var i=0;i<4;i++){var x=(i-1.5)*0.0195*(side>0?1:1),L=lens[side>0?i:3-i];
    var curl=0.55+i*0.07;
    p.cap(color,x,-0.372,0.004,0.0082,L*0.42,{k:k,rx:curl*0.55});
    p.cap(color,x,-0.372-Math.cos(curl*0.55)*L*0.52,0.004-Math.sin(curl*0.55)*L*0.52,
      0.0072,L*0.34,{k:k,rx:curl*1.25});
    if(gloved)p.sph(0x8d9cae,x,-0.362,0.016,0.0085,{k:"metal",sz:0.6});}
  p.cap(color,-side*0.040,-0.318,0.014,0.0095,0.038,{k:k,rz:side*0.65,rx:0.35});
  p.cap(color,-side*0.052,-0.352,0.006,0.0082,0.028,{k:k,rz:side*0.25,rx:0.7});
}


function buildArm(o,fem,side,style){
  var coat=o.coat!==undefined?o.coat:0xe6e0d2,trim=o.trim||0xa51f1c,
      armor=o.armor||0xb9c4ce,skin=o.skin||kernel.SKIN[0];
  var plate=(style==="knight"||style==="hero"||style==="scout");
  var bulk=(fem?0.94:1.07)*(style==="smith"?1.18:o.helm?1.08:1);
  var grp=new kernel.THREE.Group();
  grp.position.set(side*(fem?0.162:0.205),0.480,0); /* 肩 y1.44 半寬 男0.205/女0.162 */
  var p=new kernel.CPart();
  var sleeveC=style==="smith"?skin:coat, sleeveK=style==="smith"?"skin":"cloth";
  p.add(kernel.tubeGeo([[0.035,0.064*bulk,0.064*bulk,0],[-0.04,0.070*bulk,0.070*bulk,0],
    [-0.12,0.062*bulk,0.065*bulk,0.002],[-0.20,0.053*bulk,0.056*bulk,0.002],
    [-0.27,0.047*bulk,0.049*bulk,0],[-0.308,0.043*bulk,0.045*bulk,0]],
    {seg:20,bumps:[[0,-0.10,0.007*bulk,0.8,0.07],[Math.PI,-0.14,0.005*bulk,0.8,0.08]]}),
    sleeveC,0,0,0,{k:sleeveK});
  if(style==="smith"){/* rolled sleeve */
    p.add(kernel.tubeGeo([[0.03,0.078,0.078,0],[-0.045,0.084,0.084,0],[-0.085,0.080,0.080,0]],
      {seg:20}),coat,0,0,0,{k:"heavy",shade:foldShade(9,0.1,0.9)});}
  if(plate&&style!=="scout"){
    p.sph(armor,side*0.045,0.024,0,0.092,{k:"metal",sx:1.0,sy:0.86,sz:1.12}); /* 肩甲 +0.025 */
    p.sph(armor,side*0.051,-0.038,0,0.090,{k:"metal",sx:0.96,sy:0.60,sz:1.08});
    p.sph(armor,side*0.055,-0.088,0,0.082,{k:"metal",sx:0.92,sy:0.52,sz:1.04});
    p.add(new kernel.THREE.TorusGeometry(0.070,0.0065,8,24),kernel.GOLD,side*0.030,-0.110,0,
      {k:"polished",rx:Math.PI/2,sx:0.95,sy:1.05});
    p.add(kernel.bladeGeo(0.09,0.045,0.012,0.02,0),trim,side*0.088,0.01,0,
      {k:"heavy",eo:"YXZ",ry:side*1.57,rx:-0.2});
    for(var i=0;i<5;i++){var a=-0.9+i*0.45;
      p.sph(kernel.GOLD,side*0.030+Math.sin(a)*0.068,-0.098,Math.cos(a)*0.076,0.0055,{k:"polished"});}
  }else if(style==="scout"){
    p.sph(armor,side*0.049,0.016,0,0.100,{k:"metal",sx:1.0,sy:0.78,sz:1.06});
    p.add(new kernel.THREE.TorusGeometry(0.076,0.006,8,24),LEATHER,side*0.03,-0.07,0,
      {k:"leather",rx:Math.PI/2});
  }else{
    p.sph(coat,side*0.010,0.020,0,0.070*bulk,{k:"cloth",sx:0.95,sy:0.88,sz:1.05});
    if(style==="merchant"||style==="dress")
      p.add(kernel.tubeGeo([[-0.02,0.082,0.082,0],[-0.10,0.076,0.078,0]],{seg:18}),
        trim,0,0,0,{k:"heavy",shade:foldShade(10,0.1,0.92)});
  }
  grp.add(p.mesh());
  var fore=new kernel.THREE.Group();fore.position.set(0,-0.300,0);grp.add(fore);
  var q=new kernel.CPart();
  if(plate){
    q.sph(armor,0,0.004,-0.012,0.054,{k:"metal",sz:1.05});      /* elbow cop */
    q.sph(kernel.GOLD,side*0.048,0.004,-0.01,0.012,{k:"polished"});
    q.add(kernel.tubeGeo([[0.012,0.052*bulk,0.054*bulk,0],[-0.06,0.059*bulk,0.061*bulk,0.002],
      [-0.14,0.050*bulk,0.053*bulk,0.002],[-0.21,0.042,0.045,0],[-0.252,0.039,0.041,0]],
      {seg:20,bumps:[[0,-0.12,0.004,0.14,0.12]]}),armor,0,0,0,{k:"metal"});
    q.add(kernel.tubeGeo([[-0.028,0.060*bulk,0.062*bulk,0.001],[-0.048,0.061*bulk,0.063*bulk,0.001]],
      {seg:20}),trim,0,0,0,{k:"heavy"});
    q.add(kernel.tubeGeo([[-0.228,0.044,0.047,0],[-0.258,0.046,0.049,0]],{seg:20}),
      kernel.GOLD,0,0,0,{k:"polished"});
  }else if(style==="smith"){
    q.add(kernel.tubeGeo([[0.012,0.056,0.058,0],[-0.07,0.064,0.066,0.002],[-0.15,0.054,0.057,0],
      [-0.22,0.044,0.046,0],[-0.255,0.040,0.042,0]],{seg:20}),skin,0,0,0,{k:"skin"});
    q.add(kernel.tubeGeo([[-0.05,0.070,0.072,0.001],[-0.13,0.064,0.067,0.001],[-0.20,0.054,0.057,0]],
      {seg:20}),0x5a4030,0,0,0,{k:"leather"});
    [-0.075,-0.165].forEach(function(y){
      q.add(new kernel.THREE.TorusGeometry(y>-0.1?0.070:0.060,0.007,8,22),0x33241a,0,y,0,
        {k:"leather",rx:Math.PI/2});});
  }else{
    q.add(kernel.tubeGeo([[0.012,0.048*bulk,0.050*bulk,0],[-0.07,0.054*bulk,0.056*bulk,0.002],
      [-0.15,0.047*bulk,0.049*bulk,0],[-0.22,0.040,0.042,0],[-0.255,0.037,0.039,0]],
      {seg:20}),coat,0,0,0,{k:"cloth",shade:foldShade(8,0.06,0.94)});
    q.add(kernel.tubeGeo([[-0.205,0.046,0.048,0],[-0.255,0.052,0.054,0]],{seg:20}),
      style==="dress"?0xe2d4ba:trim,0,0,0,{k:"heavy"});
  }
  var gloved=plate||!!o.gloves||style==="smith";
  buildHand(q,gloved?(o.gloves||0x3d2c1e):skin,side,gloved);
  fore.add(q.mesh());
  var hand=new kernel.THREE.Group();hand.position.set(0,-0.338,0.004);fore.add(hand);
  grp.userData.hand=hand;grp.userData.fore=fore;
  return grp;
}

function buildLeg(o,fem,side,style){
  var trim=o.trim||0xa51f1c,armor=o.armor||0xb9c4ce,pants=o.pants||0x2e333c;
  var plate=(style==="knight"||style==="hero"||style==="scout");
  var bulk=fem?0.99:(style==="smith"?1.14:1.08);
  var grp=new kernel.THREE.Group();grp.position.set(side*(fem?0.098:0.094),-0.020,0);
  var p=new kernel.CPart();
  var TR2=[[0.045,0.089*bulk,0.093*bulk,0],[-0.06,0.091*bulk,0.095*bulk,0.002],
    [-0.18,0.080*bulk,0.085*bulk,0.003],[-0.30,0.068*bulk,0.072*bulk,0.002],
    [-0.40,0.058*bulk,0.062*bulk,0],[-0.452,0.054*bulk,0.057*bulk,0]];
  p.add(kernel.tubeGeo(TR2,{seg:22,bumps:[[0,-0.16,0.008,0.7,0.11],[Math.PI,-0.10,0.009,0.7,0.10],
    [side*1.4,-0.14,0.005,0.5,0.12]]}),pants,0,0,0,
    {k:"cloth",shade:foldShade(7,0.05,0.94)});
  if(plate&&style!=="scout"){
    p.add(kernel.tubeGeo(shellRings(TR2,[-0.045,-0.14,-0.24,-0.345],0.009),
      {seg:18,th0:-1.18,th1:1.18}),armor,0,0,0,{k:"metal"});
    p.add(kernel.tubeGeo(shellRings(TR2,[-0.325,-0.352],0.012),
      {seg:18,th0:-1.18,th1:1.18}),kernel.GOLD,0,0,0,{k:"polished"});
    p.box(LEATHER,side*0.082,-0.18,-0.02,0.016,0.05,0.07,{k:"leather",ry:side*0.3});
  }
  if(style==="hero"||style==="scout"){
    p.add(kernel.tubeGeo(shellRings(TR2,[-0.20,-0.24],0.007),{seg:20}),LEATHER,0,0,0,{k:"leather"});
    p.box(0x5a4030,side*0.078,-0.27,0.035,0.035,0.10,0.085,{k:"leather",ry:side*0.5});
  }
  grp.add(p.mesh());
  var shin=new kernel.THREE.Group();shin.position.set(0,-0.460,0);grp.add(shin); /* 膝 y0.48 */
  shin.scale.y=0.906; /* 小腿等比例縮短, 鞋底維持貼地 */
  var q=new kernel.CPart();
  var SR=[[0.025,0.058*bulk,0.062*bulk,0],[-0.07,0.063*bulk,0.070*bulk,-0.007],
    [-0.17,0.053*bulk,0.059*bulk,-0.005],[-0.29,0.043,0.047,-0.002],
    [-0.39,0.038,0.041,0],[-0.445,0.037,0.039,0.002]];
  if(plate){
    q.sph(armor,0,0.006,0.028,0.058,{k:"metal",sx:0.95,sy:1.05,sz:0.92});  /* poleyn */
    q.sph(kernel.GOLD,0,0.006,0.078,0.013,{k:"polished",sz:0.6});
    [-1,1].forEach(function(s){
      q.add(kernel.bladeGeo(0.07,0.045,0.010,0.015,0),armor,s*0.056,0.02,0.01,
        {k:"metal",eo:"YXZ",ry:s*1.35,rx:-0.15});});
    q.add(kernel.tubeGeo(SR,{seg:22,bumps:[[0,-0.18,0.005,0.13,0.16],[Math.PI,-0.10,0.008,0.7,0.08]]}),
      armor,0,0,0,{k:"metal"});
    q.add(kernel.tubeGeo(shellRings(SR,[-0.038,-0.062],0.004),{seg:22}),trim,0,0,0,{k:"heavy"});
    q.add(kernel.tubeGeo(shellRings(SR,[-0.375,-0.398],0.004),{seg:22}),kernel.GOLD,0,0,0,{k:"polished"});
  }else{
    q.add(kernel.tubeGeo(SR,{seg:22,bumps:[[Math.PI,-0.10,0.009,0.7,0.08]]}),
      style==="dress"?pants:0x44301f,0,0,0,{k:style==="dress"?"cloth":"leather",
      shade:foldShade(8,0.06,0.94)});
    if(style!=="dress"){
      q.add(kernel.tubeGeo(shellRings(SR,[0.005,-0.075],0.025),{seg:22}),0x5a4030,0,0,0,
        {k:"leather",shade:foldShade(9,0.08,0.92)});   /* folded boot cuff */
      [-0.14,-0.30].forEach(function(y){
        q.add(kernel.tubeGeo(shellRings(SR,[y,y-0.030],0.005),{seg:20}),0x2e2014,0,0,0,{k:"leather"});
        q.box(kernel.GOLD,side*0.052,y-0.015,0.012,0.012,0.026,0.034,{k:"polished",ry:side*0.4});});
    }
  }
  /* sabaton / boot with sole and heel */
  var shoeC=plate?armor:0x3a2a1c,shoeK=plate?"metal":"leather";
  var shoe=kernel.tubeGeo([[0.085,0.037,0.040,0],[0.045,0.042,0.047,0],[-0.015,0.044,0.043,0],
    [-0.085,0.042,0.035,0],[-0.155,0.036,0.025,0],[-0.205,0.021,0.015,0],
    [plate?-0.245:-0.228,0.004,0.006,0]],{seg:18,capTop:true});
  q.add(shoe,shoeC,0,-0.476,0.012,{k:shoeK,rx:-Math.PI/2});
  var sole=kernel.tubeGeo([[0.088,0.040,0.009,0],[0.0,0.046,0.009,0],[-0.10,0.044,0.008,0],
    [-0.19,0.028,0.007,0],[plate?-0.240:-0.222,0.006,0.005,0]],{seg:16,capTop:true});
  q.add(sole,0x241a12,0,-0.514,0.012,{k:"leather",rx:-Math.PI/2});
  q.box(0x241a12,0,-0.505,-0.052,0.062,0.032,0.055,{k:"leather"});
  if(plate)for(var i=0;i<3;i++){
    q.add(new kernel.THREE.TorusGeometry(0.046-i*0.004,0.005,6,18,Math.PI),kernel.GOLD,
      0,-0.478+i*0.004,0.045+i*0.055,{k:"polished",ry:0,rz:0,sy:0.9});}
  shin.add(q.mesh());
  grp.userData.shin=shin;
  return grp;
}

function buildCape(o,fem){
  var cg=new kernel.THREE.PlaneGeometry(0.68,1.24,14,16);
  cg.translate(0,-0.62,0);
  var pos=cg.attributes.position;
  for(var i=0;i<pos.count;i++){
    var y=pos.getY(i),x=pos.getX(i),t=kernel.clamp(-y/1.24,0,1);
    var w=0.60+0.62*Math.pow(t,0.85);
    pos.setX(i,x*w);
    pos.setZ(i,Math.pow(Math.abs(x)/0.34,2)*(0.11*(1-t)-0.035*t)-t*t*0.09
      +Math.sin(x*22+1.2)*0.034*t+Math.sin(x*9)*0.018*t);
    pos.setY(i,y+Math.abs(x)*0.10*(1-t)+ (t>0.97?Math.sin(x*22+1.2)*0.012:0));
  }
  cg.computeVertexNormals();
  var main=o.cape,trim=o.trim||0xa51f1c,p=new kernel.CPart();
  p.add(cg,main,0,0,0,{k:"heavy",shade:function(x,y,z){
    var t=kernel.clamp(-y/1.24,0,1);
    if(t>0.945||Math.abs(x)>0.34*(0.60+0.62*Math.pow(t,0.85))-0.016)return kernel.tinted(kernel.shadeHex(trim,0.8),0.92);
    if(t>0.925)return kernel.tinted(kernel.GOLD,0.75);
    return 0.78+0.22*Math.sin(x*20+1.2)*t+0.14*(1-t);}});
  var cape=p.mesh();
  cape.position.set(0,0.545,-0.145);
  return cape;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.buildTorso = buildTorso;
  kernel.buildArm = buildArm;
  kernel.buildLeg = buildLeg;
  kernel.buildCape = buildCape;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ============ tailored body: sculpted torso, cuirass, gear, jointed limbs ============ */
kernel.GOLD = 0xb08a3e;
LEATHER = 0x4a3421;
}
