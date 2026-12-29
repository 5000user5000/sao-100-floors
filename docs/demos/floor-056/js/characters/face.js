/**
 * 第 56 層 帕尼村與巨樹古道 — 臉部繪製
 * 職責：虹膜、睫毛、眉毛、鼻影、嘴唇、腮紅的程序化臉
 * 來源：原單檔 index.html 第 2937–3154 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：HAIR, SKIN, TAU, cnv, css, lerp, mixC, mulberry, shadeC, softBlob, tex
 * 匯出（kernel 共享）：faceMat
 */

let kernel;
let EYE_COLS, _faceCache;


function faceCanvas(o){
  const W=1024,H=480,CX=256,S=1880;
  const X=m=>CX+m*S, Y=m=>H/2-m*1900;
  const skin=o.skin||kernel.SKIN, fem=o.female, child=o.child, old=o.old;
  const iris=o.eyeCol||EYE_COLS[Math.abs(o.seed||7)%EYE_COLS.length];
  const R=kernel.mulberry((o.seed||7)*131+17);
  const browC=o.old?0x8d867c:kernel.shadeC(o.hair||kernel.HAIR,.82);
  return kernel.cnv(W,H,g=>{
    const gr=g.createLinearGradient(0,0,0,H);
    // Gemini 膚色：基色 #FFE4D2（kernel.SKIN）、陰影 #E8B29A
    gr.addColorStop(0,kernel.css(kernel.mixC(skin,0xffffff,.06)));
    gr.addColorStop(.45,kernel.css(skin));
    gr.addColorStop(.82,kernel.css(kernel.mixC(skin,0xe8b29a,.45)));
    gr.addColorStop(1,kernel.css(kernel.mixC(skin,0xe8b29a,.75)));
    g.fillStyle=gr;g.fillRect(0,0,W,H);
    // turn of the head: ears and back fall away, the face plane stays lit
    [0,512,1024].forEach(x=>kernel.softBlob(g,x,H*.52,150,300,0xe0a888,.20));
    kernel.softBlob(g,768,H*.5,190,320,0xd99a7c,.26);
    kernel.softBlob(g,CX,Y(.075),120,64,0xffffff,.20);            // forehead light
    kernel.softBlob(g,CX,Y(-.012),46,110,0xffffff,.13);           // nose bridge plane
    [-1,1].forEach(s=>{
      kernel.softBlob(g,X(s*.052),Y(-.018),58,40,0xffffff,.12);   // cheekbone
      kernel.softBlob(g,X(s*.066),Y(-.062),52,64,0xe8b29a,.16);   // jaw turn
      kernel.softBlob(g,X(s*.040),Y(.014),56,30,0xe8b29a,.15);    // eye socket
    });
    kernel.softBlob(g,CX,Y(-.118),70,30,0xa06a50,.22);            // under the chin
    // Gemini：移除皮膚噪點（原 2600 點），只留柔和色塊（雀斑/鬍渣為角色特徵，保留）
    if(child)for(let i=0;i<46;i++){                        // freckles
      g.globalAlpha=.25+R()*.4;g.fillStyle="#a96b48";
      const s=R()>.5?1:-1;
      g.beginPath();g.arc(X(s*(.012+R()*.045)),Y(-.028-R()*.02),1+R()*1.6,0,7);g.fill()}
    g.globalAlpha=1;
    // blush
    [-1,1].forEach(s=>{
      kernel.softBlob(g,X(s*.050),Y(child?-.040:-.036),child?52:46,26,0xe88a72,child?.5:fem?.32:.16); // 女腮紅 0.32
      kernel.softBlob(g,X(s*.042),Y(-.030),26,15,0xf0a184,child?.4:fem?.26:.1);
    });
    kernel.softBlob(g,CX,Y(-.040),20,13,0xe88a72,child?.35:.14); // nose tip warmth
    if(old){                                               // age lines
      g.strokeStyle="rgba(140,96,72,.5)";g.lineCap="round";
      [.082,.068,.055].forEach((y,i)=>{g.lineWidth=2.2-i*.4;g.beginPath();
        g.moveTo(X(-.045+i*.006),Y(y));g.quadraticCurveTo(CX,Y(y+.006),X(.045-i*.006),Y(y));g.stroke()});
      [-1,1].forEach(s=>{
        g.lineWidth=2.4;g.beginPath();
        g.moveTo(X(s*.018),Y(-.042));
        g.quadraticCurveTo(X(s*.034),Y(-.062),X(s*.028),Y(-.082));g.stroke();
        g.lineWidth=1.6;g.beginPath();
        g.moveTo(X(s*.020),Y(-.020));g.quadraticCurveTo(X(s*.038),Y(-.028),X(s*.054),Y(-.018));g.stroke();
        for(let i=0;i<3;i++){g.beginPath();g.moveTo(X(s*.056),Y(.006-i*.007));
          g.lineTo(X(s*.070),Y(.012-i*.010));g.stroke()}
      });
    }
    /* eyes */
    const ex=.036, ey=child?-.006:-.012; // Gemini 眼位 ex0.036 / ey-0.012
    const ew=(child?.040:fem?.038:.036)*S, eh=(child?.038:fem?.037:.030)*1900; // 女 eh0.037 男 eh0.030
    function eyePath(w,h){
      g.beginPath();
      g.moveTo(-w/2,h*.10);
      g.bezierCurveTo(-w*.30,-h*.52,w*.08,-h*.60,w*.34,-h*.40);
      g.quadraticCurveTo(w*.47,-h*.26,w/2,-h*.06);
      g.bezierCurveTo(w*.30,h*.34,-w*.06,h*.46,-w*.30,h*.34);
      g.quadraticCurveTo(-w*.46,h*.24,-w/2,h*.10);
      g.closePath();
    }
    [-1,1].forEach(s=>{
      g.save();g.translate(X(s*ex),Y(ey));g.scale(s,1);
      // lid shadow and crease
      kernel.softBlob(g,2,-eh*.46,ew*.58,eh*.34,0xb47a5e,fem?.34:.24);
      g.strokeStyle="rgba(146,96,72,"+(fem?.62:.45)+")";g.lineWidth=2.4;g.lineCap="round";
      g.beginPath();
      g.moveTo(-ew*.40,-eh*.34);
      g.bezierCurveTo(-ew*.16,-eh*.78,ew*.20,-eh*.82,ew*.44,-eh*.52);g.stroke();
      // white
      eyePath(ew,eh);
      const wg=g.createLinearGradient(0,-eh/2,0,eh/2);
      wg.addColorStop(0,"#cbb4a6");wg.addColorStop(.38,"#f4ece6");wg.addColorStop(1,"#e8d5c8");
      g.fillStyle=wg;g.fill();
      g.save();eyePath(ew,eh);g.clip();
      kernel.softBlob(g,-ew*.46,eh*.08,16,13,0xd88a78,.55);      // inner corner
      // iris
      const ir=eh*.52, ix=ew*.02, iy=-eh*.02;
      const ig=g.createLinearGradient(0,iy-ir,0,iy+ir);
      ig.addColorStop(0,kernel.css(kernel.shadeC(iris,.45)));   // 虹膜上緣暗壓 55%
      ig.addColorStop(.38,kernel.css(kernel.shadeC(iris,.72)));
      ig.addColorStop(.68,kernel.css(kernel.mixC(iris,0xffffff,.16)));
      ig.addColorStop(1,kernel.css(kernel.mixC(iris,0xffe2b0,.57))); // 下緣月牙 +35%
      g.fillStyle=ig;g.beginPath();g.arc(ix,iy,ir,0,7);g.fill();
      const RR=kernel.mulberry(99+(o.seed||7));
      for(let i=0;i<130;i++){                              // iris fibres
        const a=RR()*kernel.TAU,r0=ir*(.30+RR()*.14),r1=ir*(.72+RR()*.27);
        g.strokeStyle=RR()>.45?kernel.css(kernel.mixC(iris,0xffffff,.55),.5):kernel.css(kernel.shadeC(iris,.34),.55);
        g.lineWidth=1+RR()*1.6;g.beginPath();
        g.moveTo(ix+Math.cos(a)*r0,iy+Math.sin(a)*r0);
        g.lineTo(ix+Math.cos(a+(RR()-.5)*.14)*r1,iy+Math.sin(a+(RR()-.5)*.14)*r1);g.stroke()}
      g.strokeStyle=kernel.css(kernel.shadeC(iris,.22),.95);g.lineWidth=4.5;   // limbal ring
      g.beginPath();g.arc(ix,iy,ir-2,0,7);g.stroke();
      kernel.softBlob(g,ix,iy+ir*.62,ir*.72,ir*.4,kernel.mixC(iris,0xffe8bc,.6),.68); // 下緣月牙反光 +35%
      g.fillStyle="#120c09";                               // pupil
      g.beginPath();g.ellipse(ix,iy,ir*.34,ir*.40,0,0,7);g.fill();
      kernel.softBlob(g,ix,iy,ir*.5,ir*.55,0x000000,.35);
      // shadow the upper lid throws across the iris
      const sh2=g.createLinearGradient(0,-eh*.62,0,eh*.12);
      sh2.addColorStop(0,"rgba(24,14,10,.55)");sh2.addColorStop(.65,"rgba(24,14,10,.22)"); // 上眼瞼壓暗 55%
      sh2.addColorStop(1,"rgba(24,14,10,0)");
      g.fillStyle=sh2;g.fillRect(-ew/2,-eh*.66,ew,eh*.82);
      // highlights: one window, one bounce, a rim of light below
      g.fillStyle="rgba(255,255,255,.97)";
      g.beginPath();g.ellipse(ix-ir*.32,iy-ir*.38,ir*.16,ir*.19,-.4,0,7);g.fill(); // 主高光 r=0.16ir 左上
      g.fillStyle="rgba(220,240,255,.9)";
      g.beginPath();g.arc(ix+ir*.38,iy+ir*.42,ir*.07,0,7);g.fill(); // 副高光 0.07ir 右下
      g.strokeStyle="rgba(255,236,200,.8)";g.lineWidth=3;
      g.beginPath();g.arc(ix,iy,ir-4,Math.PI*.22,Math.PI*.78);g.stroke();
      g.restore();
      // upper lash line, thick through the middle, flicked at the corner
      const lash=old?"#4a3c32":"#241612";
      g.fillStyle=lash;g.beginPath();
      g.moveTo(-ew*.52,eh*.12);
      g.bezierCurveTo(-ew*.30,-eh*.58,ew*.08,-eh*.68,ew*.36,-eh*.46);
      g.quadraticCurveTo(ew*.52,-eh*.34,ew*.60,-eh*.20);   // wing
      g.quadraticCurveTo(ew*.50,-eh*.16,ew*.44,-eh*.10);
      g.bezierCurveTo(ew*.20,-eh*.40,-ew*.10,-eh*.42,-ew*.30,-eh*.22);
      g.quadraticCurveTo(-ew*.44,-eh*.02,-ew*.52,eh*.12);
      g.closePath();g.fill();
      g.strokeStyle=lash;g.lineCap="round";
      for(let i=0;i<(fem||child?4:2);i++){                 // corner lashes
        g.lineWidth=3.2-i*.5;g.beginPath();
        g.moveTo(ew*(.40+i*.045),-eh*(.30-i*.05));
        g.quadraticCurveTo(ew*(.52+i*.04),-eh*(.34-i*.04),ew*(.60+i*.03),-eh*(.26-i*.07));g.stroke()}
      // lower lid
      g.strokeStyle="rgba(120,74,56,"+(fem?.75:.55)+")";g.lineWidth=2.6;
      g.beginPath();
      g.moveTo(-ew*.38,eh*.30);
      g.bezierCurveTo(-ew*.08,eh*.50,ew*.22,eh*.46,ew*.44,eh*.14);g.stroke();
      if(fem||child){g.strokeStyle="rgba(70,42,32,.7)";
        for(let i=0;i<4;i++){const t=i/3;g.lineWidth=2;
          g.beginPath();g.moveTo(kernel.lerp(ew*.06,ew*.42,t),eh*(.47-t*.22));
          g.lineTo(kernel.lerp(ew*.08,ew*.48,t),eh*(.56-t*.20));g.stroke()}}
      kernel.softBlob(g,0,eh*.60,ew*.4,8,0xc08a6a,.20);          // under-eye turn
      g.restore();
    });
    /* brows */
    [-1,1].forEach(s=>{
      g.save();g.translate(X(s*(ex+.002)),Y(child?.034:fem?.038:.036));g.scale(s,1);
      const bw=ew*1.08, th=old?9:fem||child?5.5:8, lift=(o.browLift||0);
      g.fillStyle=kernel.css(browC,old?.9:.92);g.beginPath();
      g.moveTo(-bw/2,4+lift);
      g.bezierCurveTo(-bw*.22,-(fem?13:8)+lift,bw*.14,-(fem?15:9),bw*.40,-(fem?6:3));
      g.quadraticCurveTo(bw*.52,-2,bw*.54,2);
      g.bezierCurveTo(bw*.20,th-4,-bw*.18,th-2,-bw/2,4+lift);
      g.closePath();g.fill();
      const RR=kernel.mulberry(31+(o.seed||7)*3+s);
      g.lineCap="round";
      for(let i=0;i<70;i++){const t=RR(),x=kernel.lerp(-bw/2,bw*.52,t);
        const y=kernel.lerp(2,-(fem?10:6),Math.sin(Math.min(1,t*1.25)*Math.PI*.72))+(RR()-.5)*th*.8;
        g.strokeStyle=kernel.css(kernel.shadeC(browC,RR()>.6?1.5:.7),.55);g.lineWidth=1.3;
        g.beginPath();g.moveTo(x,y+4);g.lineTo(x+5+t*7,y-3+t*5);g.stroke()}
      g.restore();
    });
    /* nose: bridge light, one shadow side, tip and nostrils */
    kernel.softBlob(g,CX+3,Y(.004),9,66,0xffffff,.18); // 鼻樑減弱（配合幾何 0.028）
    kernel.softBlob(g,CX+17,Y(-.008),11,58,0xe0a888,.30);
    kernel.softBlob(g,CX-16,Y(-.016),8,44,0xc08a6a,.16);
    kernel.softBlob(g,CX+4,Y(-.040),17,11,0xffffff,.26);
    kernel.softBlob(g,CX,Y(-.050),26,10,0x9a6450,.46);
    [-1,1].forEach(s=>{
      kernel.softBlob(g,X(s*.0135),Y(-.046),10,7,0x8a5a44,.5);
      g.fillStyle="rgba(96,58,42,.78)";
      g.beginPath();g.ellipse(X(s*.0095),Y(-.049),4.6,3,s*.4,0,7);g.fill();
      g.strokeStyle="rgba(150,100,76,.45)";g.lineWidth=2;
      g.beginPath();g.arc(X(s*.014),Y(-.043),9,s>0?-.4:2.2,s>0?1.2:3.6);g.stroke();
    });
    /* lips */
    const my=child?-.068:-.074, mw2=(child?.024:fem?.033:.034)*S;
    const lipC=old?0xb07a68:fem?0xc45f5c:child?0xcc7268:0xa86a5e;
    g.save();g.translate(CX,Y(my));
    kernel.softBlob(g,0,14,mw2*.5,10,0xa06a50,.20);
    const lh=fem?17:child?13:13;
    g.fillStyle=kernel.css(kernel.shadeC(lipC,.86));g.beginPath();      // upper lip
    g.moveTo(-mw2/2,1);
    g.bezierCurveTo(-mw2*.30,-lh*.72,-mw2*.10,-lh*.52,0,-lh*.30);
    g.bezierCurveTo(mw2*.10,-lh*.52,mw2*.30,-lh*.72,mw2/2,1);
    g.bezierCurveTo(mw2*.24,lh*.16,-mw2*.24,lh*.16,-mw2/2,1);
    g.closePath();g.fill();
    const lg=g.createLinearGradient(0,0,0,lh);            // lower lip
    lg.addColorStop(0,kernel.css(kernel.shadeC(lipC,.78)));
    lg.addColorStop(.45,kernel.css(kernel.mixC(lipC,0xffc8b0,.34)));
    lg.addColorStop(1,kernel.css(kernel.shadeC(lipC,.92)));
    g.fillStyle=lg;g.beginPath();
    g.moveTo(-mw2/2,1);
    g.bezierCurveTo(-mw2*.26,lh*1.05,mw2*.26,lh*1.05,mw2/2,1);
    g.bezierCurveTo(mw2*.24,lh*.20,-mw2*.24,lh*.20,-mw2/2,1);
    g.closePath();g.fill();
    g.strokeStyle="rgba(92,44,38,.88)";g.lineWidth=2.6;g.lineCap="round";
    g.beginPath();g.moveTo(-mw2/2,1);
    g.bezierCurveTo(-mw2*.18,lh*.22,mw2*.18,lh*.22,mw2/2,1);g.stroke();
    kernel.softBlob(g,-mw2*.06,lh*.58,mw2*.20,5,0xffffff,fem?.55:.3);
    g.restore();
    if(o.stubble){                                         // beard shadow under the geometry
      const RR=kernel.mulberry(7+(o.seed||7));
      for(let i=0;i<5200;i++){
        const a=(RR()-.5)*2.5,y=-.052-RR()*.072;
        if(Math.abs(a)<.30&&y>-.088&&y<-.058)continue;    // keep the lips clear
        g.globalAlpha=.14+RR()*.4;g.fillStyle=kernel.css(o.stubble);
        g.fillRect(CX+a*150+(RR()-.5)*6,Y(y),1.6,2.6+RR()*3)}
      g.globalAlpha=1;
    }
    if((o.seed||0)%3===1&&!child&&!old){                   // a mole, some of them
      g.fillStyle="rgba(90,56,40,.85)";
      g.beginPath();g.arc(X(.044),Y(-.052),2.6,0,7);g.fill()}
  });
}

function faceMat(o){
  const key=[o.seed,o.female?1:0,o.child?1:0,o.old?1:0,o.skin,o.hair,o.eyeCol,o.stubble].join("|");
  if(_faceCache.has(key))return _faceCache.get(key);
  const m=new kernel.THREE.MeshStandardMaterial({map:kernel.tex(faceCanvas(o),false),roughness:.72,metalness:0, // Gemini 皮膚
    emissive:0x2a1208,emissiveIntensity:.16});
  m.map.anisotropy=8;
  /* anime-pilot 眼睛方法：shader 眨眼＋視角高光（臉貼圖仍是底，
     shader 只在眼區覆蓋眼瞼與移動高光，不複製參考圖造型）。
     眼中心 UV 由 faceCanvas 量測：u=.25±.066、v≈.452（成人）。 */
  const seed=(o.seed||7)*0.618;
  m.onBeforeCompile=sh=>{
    sh.uniforms.uAnimeTime=kernel.animeTime;
    sh.uniforms.uEyeSeed={value:seed};
    sh.fragmentShader=("uniform float uAnimeTime;uniform float uEyeSeed;\n"+sh.fragmentShader)
      .replace("#include <map_fragment>",`#include <map_fragment>
      {
        vec2 _uv=vMapUv;
        for(int _i=0;_i<2;_i++){
          float _cx=_i==0?0.184:0.316;
          vec2 _e=vec2((_uv.x-_cx)/0.035,(_uv.y-0.452)/0.066);
          float _d=dot(_e,_e);
          if(_d<1.44){
            float _ph=fract(uAnimeTime/(3.0+fract(uEyeSeed)*2.2)+uEyeSeed);
            float _blink=_ph<0.028?sin(_ph/0.028*3.14159):0.0;
            float _lid=smoothstep(1.0-2.0*_blink-0.18,1.0-2.0*_blink+0.10,_e.y);
            float _inEye=smoothstep(1.05,0.82,_d);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.96,0.82,0.70),_lid*_inEye*0.96);
            float _lash=smoothstep(0.10,0.02,abs(_e.y-(1.0-2.0*_blink)))*_inEye*step(0.02,_blink);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.10,0.06,0.05),_lash*0.85);
            vec2 _vd=normalize(vViewPosition.xy+vec2(0.001));
            vec2 _hp=vec2(-0.34+_vd.x*0.16,0.38+_vd.y*0.10);
            float _hl=smoothstep(0.16,0.03,length(_e-_hp))*(1.0-_blink)*_inEye;
            diffuseColor.rgb+=vec3(0.55,0.60,0.65)*_hl;
          }
        }
      }`);
  };
  m.customProgramCacheKey=()=>"face56eye";
  if(kernel.toonify)kernel.toonify(m,"face");
  _faceCache.set(key,m);return m;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.faceMat = faceMat;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ── the painted face ──
   Equirect head texture, front at u .25, drawn in metres so features sit
   exactly on the shaped geometry: detailed irises with lashes and
   highlights, brows, nose shading, lips, blush, age and seed variation. */
EYE_COLS = [0x5a3a20,0x2e5a66,0x3d5a34,0x4a2e18,0x33506e,0x6b4a22,0x274b4a,0x54382a];

_faceCache = new Map();
}
