/**
 * 第 56 層 帕尼村與巨樹古道 — 人物材質圖集
 * 職責：7.5 頭身人物的一張圖集八種材質
 * 來源：原單檔 index.html 第 2727–2926 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：TAU, clamp, cnv, composeM, lerp, mulberry, prep, sstep, tex
 * 匯出（kernel 共享）：BRASS, CCol, COAT, CREAM, CRIMSON, HAIR, K, LEATHER, SILVER, SKIN, STEELD, capeC, cseg, css, lockGeo, mixC, ringsGeo, shadeC, softBlob
 */

let kernel;
let COAT2, charAtlasC, charMat;


function _rgb(c){return [(c>>16)&255,(c>>8)&255,c&255]}

function _hex(r,g,b){return (kernel.clamp(Math.round(r),0,255)<<16)|(kernel.clamp(Math.round(g),0,255)<<8)|kernel.clamp(Math.round(b),0,255)}

function css(c,a){const p=_rgb(c);return a==null?"#"+c.toString(16).padStart(6,"0")
  :"rgba("+p[0]+","+p[1]+","+p[2]+","+a+")"}

function mixC(a,b,t){const p=_rgb(a),q=_rgb(b);return _hex(kernel.lerp(p[0],q[0],t),kernel.lerp(p[1],q[1],t),kernel.lerp(p[2],q[2],t))}

function shadeC(c,f,add){const p=_rgb(c);return _hex(p[0]*f+(add||0),p[1]*f+(add||0),p[2]*f+(add||0))}

/* collector like Col, but every part declares its material kind */
function CCol(){this.list=[]}

function cseg(build){const c=new kernel.CCol();build(c);return c.mesh()}

/* anime-pilot 方法移植（2026-12-27 精緻化）：toon 兩階著色＋有色陰影。
   不複製參考圖造型，只用「兩階光＋冷色陰影」方法：outgoingLight 依亮度
   分兩階，暗部乘冷藍紫、亮部微暖，取代平滑 PBR 漸層的塑膠感。
   鏈接既有 onBeforeCompile（charMat 圖集粗糙度分流不可丟）。 */
function toonify(mat,tag){
  if(!mat||mat.userData._toon)return mat;
  mat.userData._toon=true;
  const prev=mat.onBeforeCompile;
  mat.onBeforeCompile=sh=>{
    if(prev)prev(sh);
    sh.fragmentShader=sh.fragmentShader.replace("#include <opaque_fragment>",
      "{ float _lum=dot(outgoingLight,vec3(0.299,0.587,0.114));"+
      " float _band=smoothstep(0.14,0.30,_lum)*0.55+smoothstep(0.44,0.66,_lum)*0.45;"+
      " vec3 _tint=mix(vec3(0.80,0.87,1.12),vec3(1.05,1.00,0.94),_band);"+
      " outgoingLight*=_tint*mix(0.90,1.05,_band); }\n#include <opaque_fragment>");
  };
  mat.customProgramCacheKey=()=>"toon56:"+(tag||"x");
  return mat;
}


/* ring loft: torsos, limbs, hair locks, skirts, boots. Rings run top to
   bottom; u .5 faces +z so painted fronts land where you expect. */
function ringsGeo(rings,seg,opt){
  seg=seg||20;opt=opt||{};
  const pos=[],uv=[],idx=[],n=rings.length;
  rings.forEach((r,j)=>{
    const p=r.p||opt.p||1;
    for(let i=0;i<=seg;i++){
      const u=i/seg,uu=opt.u0==null?u:kernel.lerp(opt.u0,opt.u1,u),
        a=(uu-.5)*kernel.TAU,sn=Math.sin(a),cs=Math.cos(a);
      const sx=Math.sign(sn)*Math.pow(Math.abs(sn),p),sz=Math.sign(cs)*Math.pow(Math.abs(cs),p);
      let x=(r.xo||0)+sx*r.x,z=(r.zo||0)+sz*r.z,y=r.y;
      if(r.bust&&cs>0)z+=r.bust*Math.pow(cs,2.2)*(1-Math.pow(Math.abs(sn),3)*.35);
      if(r.hem)y+=r.hem*(0.5+0.5*Math.cos(a*(r.hemN||7)+(r.hemP||0)));
      if(r.fold){const f=1+r.fold*Math.sin(a*(r.foldN||9)+(r.foldP||0));
        x=(r.xo||0)+(x-(r.xo||0))*f;z=(r.zo||0)+(z-(r.zo||0))*f}
      pos.push(x,y,z);uv.push(u,r.v==null?1-j/(n-1):r.v);
    }});
  for(let j=0;j<n-1;j++)for(let i=0;i<seg;i++){
    const a=j*(seg+1)+i,b=a+seg+1;idx.push(a,b,a+1,a+1,b,b+1)}
  function cap(j,flip,dy){
    const r=rings[j],ci=pos.length/3;
    pos.push(r.xo||0,r.y+(dy||0),r.zo||0);uv.push(.5,r.v==null?(flip?0:1):r.v);
    for(let i=0;i<seg;i++){const a=j*(seg+1)+i;
      flip?idx.push(ci,a+1,a):idx.push(ci,a,a+1)}}
  if(opt.capTop)cap(0,false,opt.capTop===true?0:opt.capTop);
  if(opt.capBot)cap(n-1,true,opt.capBot===true?0:opt.capBot);
  const g=new kernel.THREE.BufferGeometry();
  g.setAttribute("position",new kernel.THREE.BufferAttribute(new Float32Array(pos),3));
  g.setAttribute("uv",new kernel.THREE.BufferAttribute(new Float32Array(uv),2));
  g.setIndex(idx);g.computeVertexNormals();return g;
}

/* a sculpted hair lock: wide root, tapered point, curved along its length */
function lockGeo(len,wid,thick,bend,side,taper,wave){
  // taper：末梢收斂比（Gemini 髮束 0.12）；wave：6 節 sin 波浪振幅（動態長髮）
  const rings=[],N=wave?13:9;
  for(let i=0;i<N;i++){const t=i/(N-1);
    const prof=Math.max(taper==null?.004:taper,Math.pow(1-t,.36)*(.88+.12*kernel.sstep(0,.2,t)));
    rings.push({y:-t*len,x:wid*.5*prof,z:thick*.5*Math.max(.01,Math.pow(1-t,.6)),
      zo:(bend||0)*t*t+(wave?Math.sin(t*Math.PI*3)*wave*t:0),xo:(side||0)*t*t,v:1-t,p:.8})}
  return kernel.ringsGeo(rings,9,{capTop:.012});
}

function softBlob(g,x,y,rx,ry,col,a){
  g.save();g.translate(x,y);g.scale(1,ry/rx);
  const gr=g.createRadialGradient(0,0,0,0,0,rx);
  gr.addColorStop(0,kernel.css(col,a));gr.addColorStop(1,kernel.css(col,0));
  g.fillStyle=gr;g.beginPath();g.arc(0,0,rx,0,7);g.fill();g.restore();
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.css = css;
  kernel.mixC = mixC;
  kernel.shadeC = shadeC;
  kernel.CCol = CCol;
  kernel.cseg = cseg;
  kernel.ringsGeo = ringsGeo;
  kernel.lockGeo = lockGeo;
  kernel.softBlob = softBlob;
  kernel.toonify = toonify;
  kernel.animeTime = { value: 0 };
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ══════════ characters ══════════ */
kernel.capeC = kernel.cnv(256,384,(g,w,h)=>{const R=kernel.mulberry(401);
  const gr=g.createLinearGradient(0,0,0,h);
  gr.addColorStop(0,"#27474f");gr.addColorStop(.7,"#1b343c");gr.addColorStop(1,"#12242a");
  g.fillStyle=gr;g.fillRect(0,0,w,h);
  g.strokeStyle="rgba(200,170,110,.85)";g.lineWidth=5;g.strokeRect(10,10,w-20,h-20);
  g.save();g.translate(w/2,h*.34);g.strokeStyle="rgba(190,220,228,.9)";g.lineWidth=4;
  g.beginPath();g.arc(0,0,52,0,7);g.stroke();
  g.beginPath();g.arc(0,0,42,0,7);g.stroke();
  g.fillStyle="rgba(200,228,236,.92)";
  g.beginPath();g.moveTo(0,-38);g.lineTo(8,6);g.lineTo(0,38);g.lineTo(-8,6);g.closePath();g.fill();
  g.fillRect(-30,2,60,5);
  g.fillStyle="#3fd2dd";g.beginPath();g.moveTo(0,-8);g.lineTo(9,4);g.lineTo(0,18);g.lineTo(-9,4);g.closePath();g.fill();
  g.restore();
  for(let i=0;i<2200;i++){g.globalAlpha=.05+R()*.09;g.fillStyle=R()>.5?"#cfe4e8":"#060d10";
    g.fillRect(R()*w,R()*h,2.4,1.6)}
  g.globalAlpha=1;
  g.globalCompositeOperation="destination-out";                    // worn hem
  for(let i=0;i<26;i++){const x=R()*w;g.beginPath();
    g.moveTo(x,h);g.lineTo(x+6+R()*14,h);g.lineTo(x+4,h-8-R()*30);g.closePath();g.fill()}
  g.globalCompositeOperation="source-over";});

/* ══════════ characters: 7.5-head JRPG figures ══════════
   Shaped head geometry (jaw, cheekbones, brow, nose) carrying a hand-painted
   procedural face, layered sculpted hair locks with their own sway group,
   ring-lofted torsos and limbs, and one shared material atlas so cloth,
   leather, steel, mail, fur and hair each shade like themselves without
   multiplying draw calls. The rig, colliders and procedural animation are
   unchanged in spirit: same joints, truer proportions. */
kernel.SKIN = 0xffe4d2; // Gemini 膚色基色
kernel.HAIR = 0x3a2a1c;
kernel.COAT = 0x243b42;
COAT2 = 0x1a2c32;
kernel.SILVER = 0xc3ccd6;
kernel.STEELD = 0x67737f;
kernel.LEATHER = 0x543a22;
kernel.BRASS = 0xc9a25e;
kernel.CRIMSON = 0x94363e;
kernel.CREAM = 0xe8dcc0;


/* one atlas, eight materials. Kind rides in the U cell, so the shader can
   give steel metalness and cloth a matte finish inside a single merged mesh
   (and the far-LOD merge, which strips custom attributes, keeps it too). */
kernel.K = {cloth:0,leather:1,metal:2,hair:3,skin:4,mail:5,fur:6,brocade:7};

charAtlasC = kernel.cnv(2048,256,(g,W,H)=>{const R=kernel.mulberry(7701),S=256;
  function cell(i,fn){g.save();g.translate(i*S,0);g.beginPath();g.rect(0,0,S,S);g.clip();fn();g.restore()}
  cell(0,()=>{                                        // woven cloth
    g.fillStyle="#e9e9e9";g.fillRect(0,0,S,S);
    for(let y=0;y<S;y+=3){g.fillStyle=(y/3)%2?"rgba(40,36,32,.13)":"rgba(255,255,255,.20)";g.fillRect(0,y,S,1.4)}
    for(let x=0;x<S;x+=3){g.fillStyle=(x/3)%2?"rgba(40,36,32,.08)":"rgba(255,255,255,.12)";g.fillRect(x,0,1.2,S)}
    for(let i=0;i<900;i++){g.globalAlpha=.05+R()*.1;g.fillStyle=R()>.5?"#5a5348":"#ffffff";
      g.fillRect(R()*S,R()*S,2+R()*7,1.2)}
    g.globalAlpha=1;
    for(let i=0;i<26;i++){const x=R()*S;const gr=g.createLinearGradient(x,0,x+14+R()*22,0);
      gr.addColorStop(0,"rgba(30,26,22,0)");gr.addColorStop(.5,"rgba(30,26,22,.07)");gr.addColorStop(1,"rgba(30,26,22,0)");
      g.fillStyle=gr;g.fillRect(x,0,36,S)}});
  cell(1,()=>{                                        // leather
    g.fillStyle="#e3ddd8";g.fillRect(0,0,S,S);
    for(let i=0;i<240;i++){const x=R()*S,y=R()*S,r=5+R()*15;
      g.strokeStyle="rgba(74,52,36,"+(.10+R()*.16)+")";g.lineWidth=1;
      g.beginPath();for(let j=0;j<=6;j++){const a=j/6*kernel.TAU,rr2=r*(.7+R()*.5);
        j?g.lineTo(x+Math.cos(a)*rr2,y+Math.sin(a)*rr2):g.moveTo(x+rr2,y)}g.closePath();g.stroke()}
    for(let i=0;i<2600;i++){g.globalAlpha=.06+R()*.14;g.fillStyle=R()>.45?"#4c3826":"#fff6ea";
      g.beginPath();g.arc(R()*S,R()*S,.7+R()*1.4,0,7);g.fill()}
    g.globalAlpha=1;
    for(let i=0;i<34;i++){g.strokeStyle="rgba(60,42,28,"+(.12+R()*.2)+")";g.lineWidth=.8+R();
      let x=R()*S,y=R()*S;g.beginPath();g.moveTo(x,y);
      for(let j=0;j<5;j++){x+=(R()-.5)*46;y+=(R()-.5)*18;g.lineTo(x,y)}g.stroke()}});
  cell(2,()=>{                                        // brushed steel
    const gr=g.createLinearGradient(0,0,S,S);
    gr.addColorStop(0,"#e8edf1");gr.addColorStop(.5,"#cfd6dd");gr.addColorStop(1,"#e2e8ec");
    g.fillStyle=gr;g.fillRect(0,0,S,S);
    for(let i=0;i<1500;i++){g.globalAlpha=.05+R()*.13;g.fillStyle=R()>.5?"#ffffff":"#7d8894";
      g.fillRect(R()*S,R()*S,1,6+R()*46)}
    g.globalAlpha=1;
    for(let i=0;i<46;i++){g.strokeStyle=R()>.4?"rgba(255,255,255,.55)":"rgba(90,102,114,.4)";
      g.lineWidth=.7+R()*.8;const x=R()*S,y=R()*S,a=R()*kernel.TAU,l=8+R()*52;
      g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke()}
    for(let i=0;i<40;i++){const x=R()*S,y=R()*S,r=8+R()*30;
      const b=g.createRadialGradient(x,y,0,x,y,r);
      b.addColorStop(0,"rgba(96,108,120,.13)");b.addColorStop(1,"rgba(96,108,120,0)");
      g.fillStyle=b;g.beginPath();g.arc(x,y,r,0,7);g.fill()}});
  cell(3,()=>{                                        // hair strands, root at top
    const gr=g.createLinearGradient(0,0,0,S);
    // 天使環：65% 高度 mix 白 0.32 的亮帶（v 由髮根往髮梢，canvas y 向下）
    gr.addColorStop(0,"#8f8f8f");gr.addColorStop(.35,"#a8a8a8");gr.addColorStop(.58,"#c9c9c9");
    gr.addColorStop(.65,"#e2e2e2");gr.addColorStop(.74,"#b4b4b4");gr.addColorStop(1,"#969696");
    g.fillStyle=gr;g.fillRect(0,0,S,S);
    for(let i=0;i<340;i++){const x=R()*S,dark=R()>.38;
      g.strokeStyle=dark?"rgba(18,12,8,"+(.10+R()*.20)+")":"rgba(255,250,240,"+(.10+R()*.24)+")";
      g.lineWidth=dark?.8+R()*1.5:.7+R();
      g.beginPath();g.moveTo(x,-6);
      g.bezierCurveTo(x+(R()-.5)*14,S*.35,x+(R()-.5)*18,S*.7,x+(R()-.5)*10,S+6);g.stroke()}
    for(let i=0;i<60;i++){const x=R()*S;                // clump separations
      g.strokeStyle="rgba(10,7,5,"+(.16+R()*.18)+")";g.lineWidth=1.4+R()*1.8;
      g.beginPath();g.moveTo(x,-4);
      g.bezierCurveTo(x+(R()-.5)*10,S*.4,x+(R()-.5)*14,S*.75,x+(R()-.5)*8,S+4);g.stroke()}});
  cell(4,()=>{                                        // skin
    g.fillStyle="#f2ece8";g.fillRect(0,0,S,S);}); // Gemini：皮膚 cell 亦移除噪點
  cell(5,()=>{                                        // chain mail
    g.fillStyle="#585f66";g.fillRect(0,0,S,S);
    const r=7.5;
    for(let row=0;row<S/(r*1.15)+1;row++)for(let col=-1;col<S/(r*1.6)+1;col++){
      const x=col*r*1.6+(row%2?r*.8:0),y=row*r*1.15;
      g.lineWidth=3.4;g.strokeStyle="#2e343a";
      g.beginPath();g.arc(x,y+1.4,r,0,7);g.stroke();
      const gr=g.createLinearGradient(x-r,y-r,x+r,y+r);
      gr.addColorStop(0,"#f4f8fb");gr.addColorStop(.55,"#aeb8c2");gr.addColorStop(1,"#6d7781");
      g.strokeStyle=gr;g.lineWidth=3;
      g.beginPath();g.arc(x,y,r,0,7);g.stroke()}});
  cell(6,()=>{                                        // fur
    g.fillStyle="#a8a29c";g.fillRect(0,0,S,S);
    for(let i=0;i<2400;i++){const x=R()*S,y=R()*S,l=10+R()*26,d=R();
      g.strokeStyle=d>.72?"rgba(255,248,238,.75)":d>.3?"rgba(70,60,50,.5)":"rgba(28,22,18,.62)";
      g.lineWidth=.8+R()*1.3;g.beginPath();g.moveTo(x,y);
      g.quadraticCurveTo(x+(R()-.5)*8,y+l*.6,x+(R()-.5)*13,y+l);g.stroke()}});
  cell(7,()=>{                                        // brocade trim
    g.fillStyle="#e6e1d8";g.fillRect(0,0,S,S);
    for(let y=0;y<S;y+=3){g.fillStyle="rgba(60,50,40,.07)";g.fillRect(0,y,S,1)}
    g.strokeStyle="rgba(90,70,44,.5)";g.lineWidth=1.6;
    for(let i=-4;i<10;i++){g.beginPath();g.moveTo(i*36,0);g.lineTo(i*36+S,S);g.stroke();
      g.beginPath();g.moveTo(i*36+S,0);g.lineTo(i*36,S);g.stroke()}
    for(let y=18;y<S;y+=36)for(let x=18;x<S;x+=36){
      g.fillStyle="rgba(120,92,52,.65)";g.beginPath();
      g.moveTo(x,y-8);g.lineTo(x+6,y);g.lineTo(x,y+8);g.lineTo(x-6,y);g.closePath();g.fill();
      g.fillStyle="rgba(255,244,214,.8)";g.beginPath();g.arc(x,y,2.4,0,7);g.fill()}});
});

charMat = new kernel.THREE.MeshStandardMaterial({map:kernel.tex(charAtlasC,false),vertexColors:true,
  roughness:.85,metalness:0,bumpMap:null});

charMat.bumpMap=charMat.map;
charMat.bumpScale=.025;

charMat.onBeforeCompile=sh=>{
  sh.fragmentShader=sh.fragmentShader
    .replace("#include <roughnessmap_fragment>",
      "#include <roughnessmap_fragment>\n"+
      "float ck=floor(vMapUv.x*8.0+0.001);\n"+
      // Gemini 材質：布.85 皮革.46 鋼甲.24 髮.52 皮膚.72 鎖子甲.38 呢/毛.80 錦緞.80
      "roughnessFactor = ck<0.5?0.85 : ck<1.5?0.46 : ck<2.5?0.24 : ck<3.5?0.52 :"+
      " ck<4.5?0.72 : ck<5.5?0.38 : ck<6.5?0.80 : 0.80;\n")
    .replace("#include <metalnessmap_fragment>",
      "#include <metalnessmap_fragment>\n"+
      "metalnessFactor = (ck>1.5&&ck<2.5)?0.86 : (ck>4.5&&ck<5.5)?0.85 : (ck>0.5&&ck<1.5)?0.06 : (ck>2.5&&ck<3.5)?0.08 : 0.0;\n"); // 鋼.86 皮革.06 髮.08
};

kernel.toonify(charMat,"char");

kernel.CCol.prototype.put=function(geo,col,x,y,z,o){
  o=Object.assign({},o||{});const k=o.k==null?0:o.k,s=o.uvs||1,sy=o.uvy||s;
  delete o.k;delete o.uvs;delete o.uvy;o.col=col;
  const g=kernel.prep(geo,o),u=g.attributes.uv;
  for(let i=0;i<u.count;i++){
    const uu=kernel.clamp(.5+(u.getX(i)-.5)*s,.012,.988),vv=kernel.clamp(.5+(u.getY(i)-.5)*sy,.012,.988);
    u.setXY(i,(k+uu)/8,vv)}
  g.applyMatrix4(kernel.composeM(x||0,y||0,z||0,o));this.list.push(g);return this};

kernel.CCol.prototype.putM=function(geo,col,matrix,o){
  o=Object.assign({},o||{});const k=o.k==null?0:o.k;delete o.k;o.col=col;
  const g=kernel.prep(geo,o),u=g.attributes.uv;
  for(let i=0;i<u.count;i++)u.setXY(i,(k+kernel.clamp(u.getX(i),.012,.988))/8,kernel.clamp(u.getY(i),.012,.988));
  g.applyMatrix4(matrix);this.list.push(g);return this};

kernel.CCol.prototype.mesh=function(){const m=new kernel.THREE.Mesh(
  kernel.THREE.BufferGeometryUtils.mergeGeometries(this.list,false),charMat);
  m.castShadow=true;m.receiveShadow=true;return m};
}
