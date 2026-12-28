/**
 * 第 56 層 帕尼村與巨樹古道 — 程序化紋理
 * 職責：Canvas 繪製的 PBR 紋理（石、木、草、皮革…）
 * 來源：原單檔 index.html 第 352–612 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：TAU, __yield, mulberry
 * 匯出（kernel 共享）：awningC, bannerC, barkC, chiselC, cnv, doorC, flowerC, glowC, glowTexture, grassC, haloC, haloTexture, leafC, logC, noteC, pineC, rockC, shingleC, signC, slateC, smokeC, speckle, steelC, stoneC, tex, windowC, woodC
 */

let kernel;



/* ══════════ procedural textures ══════════ */
function cnv(w,h,fn){const c=document.createElement("canvas");c.width=w;c.height=h;fn(c.getContext("2d"),w,h);return c}

function tex(c,rep){const t=new kernel.THREE.CanvasTexture(c);t.colorSpace=kernel.THREE.SRGBColorSpace;t.anisotropy=4;
  if(rep!==false){t.wrapS=t.wrapT=kernel.THREE.RepeatWrapping}return t}

/* 夜燈光暈徑向漸層（規格色票）：Sprite/Plane 無貼圖時是米黃實心方塊，
   光暈一律掛這張 haloC（或白版 glowC 再以 color 染色），邊緣 alpha=0。 */
export const HALO_STOPS = [
  [0,    "rgba(255,195,110,0.55)"],
  [0.55, "rgba(255,165,70,0.12)"],
  [1,    "rgba(255,150,50,0)"],
];
export function haloMaterialParams(map, opacity, THREE){
  return {map:map, transparent:true, opacity:opacity==null?1:opacity,
    depthWrite:false, blending:THREE.AdditiveBlending};
}
function haloTexture(){
  if(!kernel._haloTex) kernel._haloTex = tex(kernel.haloC, false);
  return kernel._haloTex;
}
function glowTexture(){
  if(!kernel._glowTex) kernel._glowTex = tex(kernel.glowC, false);
  return kernel._glowTex;
}

function speckle(g,w,h,n,cols,s0,s1,a,R){for(let i=0;i<n;i++){g.globalAlpha=a*(0.4+R()*0.6);g.fillStyle=cols[(R()*cols.length)|0];
  const s=s0+R()*(s1-s0);g.beginPath();g.ellipse(R()*w,R()*h,s,s*(0.5+R()*0.8),R()*3.2,0,7);g.fill()}g.globalAlpha=1}

function cracks(g,w,h,n,col,R,lw){g.strokeStyle=col;for(let i=0;i<n;i++){g.globalAlpha=.25+R()*.5;g.lineWidth=(lw||1.2)*(0.6+R());
  let x=R()*w,y=R()*h,a=R()*kernel.TAU;g.beginPath();g.moveTo(x,y);const s=4+R()*9;
  for(let j=0;j<s;j++){a+=(R()-.5)*1.1;x+=Math.cos(a)*(8+R()*22);y+=Math.sin(a)*(8+R()*22);g.lineTo(x,y)}g.stroke()}g.globalAlpha=1}


function woodCanvas(seed,base,dark,light,planks){return kernel.cnv(512,512,(g,w,h)=>{const R=kernel.mulberry(seed);
  g.fillStyle=base;g.fillRect(0,0,w,h);const pw=w/planks;
  for(let p=0;p<planks;p++){const x=p*pw,t=R();
    g.fillStyle=t>.5?light:base;g.globalAlpha=.35+R()*.4;g.fillRect(x,0,pw,h);g.globalAlpha=1;
    for(let i=0;i<46;i++){const gx=x+3+R()*(pw-6);g.globalAlpha=.14+R()*.4;
      g.strokeStyle=R()>.42?dark:light;g.lineWidth=.7+R()*1.7;g.beginPath();g.moveTo(gx,-6);
      for(let y=0;y<=h;y+=32)g.lineTo(gx+Math.sin(y*.014+i*2.7)*3.4+(R()-.5)*2,y);g.stroke()}
    g.globalAlpha=1;
    if(R()>.35){const kx=x+pw*(.25+R()*.5),ky=R()*h;                 // knot
      for(let r=11;r>1;r-=2){g.globalAlpha=.5;g.strokeStyle=dark;g.lineWidth=1.6;
        g.beginPath();g.ellipse(kx,ky,r*.72,r*1.25,.1,0,7);g.stroke()}
      g.globalAlpha=.9;g.fillStyle="#2c1c10";g.beginPath();g.ellipse(kx,ky,3,5,.1,0,7);g.fill();g.globalAlpha=1}
    g.fillStyle="rgba(16,10,5,.9)";g.fillRect(x-1.6,0,3.2,h);
    g.fillStyle="rgba(255,226,190,.20)";g.fillRect(x+1.6,0,2,h);
    for(let i=0;i<7;i++){g.globalAlpha=.16+R()*.2;g.fillStyle="#9aa0a0";   // silvered weathering
      g.fillRect(x+R()*pw,R()*h,2+R()*7,30+R()*130)}g.globalAlpha=1;}
  kernel.speckle(g,w,h,500,["#241608","#8a6a44"],1,3,.3,R);})}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.cnv = cnv;
  kernel.tex = tex;
  kernel.speckle = speckle;
  kernel.haloTexture = haloTexture;
  kernel.glowTexture = glowTexture;
  kernel.haloMaterialParams = haloMaterialParams;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


kernel.rockC = kernel.cnv(512,512,(g,w,h)=>{const R=kernel.mulberry(11);
  g.fillStyle="#96684c";g.fillRect(0,0,w,h); // Gemini 岩壁：受光 #D98A54 / 暗部 #7A4E48，albedo 略壓暗留給日光
  for(let y=0;y<h;){const bh=18+R()*46;const t=R();
    g.fillStyle=["#a97652","#85543f","#b3805a","#7a4e48","#9c6c4e","#8a5a44"][(R()*6)|0];
    g.beginPath();g.moveTo(0,y);
    for(let x=0;x<=w;x+=16)g.lineTo(x,y+Math.sin(x*.02+t*9)*5+(R()-.5)*4);
    for(let x=w;x>=0;x-=16)g.lineTo(x,y+bh+Math.sin(x*.02+t*9)*5+(R()-.5)*4);
    g.closePath();g.fill();
    g.globalAlpha=.5;g.fillStyle="#54382e";g.fillRect(0,y+bh-2,w,2.4);
    g.globalAlpha=.34;g.fillStyle="#e0aa76";g.fillRect(0,y,w,2);g.globalAlpha=1;y+=bh}
  kernel.speckle(g,w,h,2600,["#7a4e48","#c08a5e","#6b4438","#d98a54","#8a5a44"],1,7,.5,R);
  kernel.speckle(g,w,h,220,["#3c5a37","#4d5a45","#8a5a34"],3,16,.28,R);          // 藤綠苔痕 / 鏽洗
  kernel.speckle(g,w,h,90,["#cbb49a","#e0c8a8"],2,9,.22,R);                     // 暖塵
  cracks(g,w,h,46,"#4c3428",R,1.4);cracks(g,w,h,20,"#3c2820",R,2.2);
  for(let i=0;i<700;i++){g.globalAlpha=.12+R()*.2;g.strokeStyle=R()>.5?"#8d8271":"#45403a";g.lineWidth=1;
    const x=R()*w,y=R()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+6+R()*16,y+(R()-.5)*5);g.stroke()}g.globalAlpha=1;});


kernel.chiselC = kernel.cnv(512,512,(g,w,h)=>{const R=kernel.mulberry(23);   // hand-cut rock dwelling facade
  g.fillStyle="#9a7254";g.fillRect(0,0,w,h); // 暖砂岩屋面
  kernel.speckle(g,w,h,1500,["#85543f","#b3805a","#7a4e48","#c08a5e"],2,12,.5,R);
  for(let y=6;y<h;y+=13)for(let x=0;x<w;x+=9){                        // chisel scallops
    const jx=x+(R()-.5)*6,jy=y+(R()-.5)*5;
    g.globalAlpha=.3+R()*.35;g.strokeStyle="#4e463c";g.lineWidth=1.6;
    g.beginPath();g.arc(jx,jy,4.5+R()*3,.15*Math.PI,.9*Math.PI);g.stroke();
    g.globalAlpha=.22;g.strokeStyle="#a99a83";
    g.beginPath();g.arc(jx,jy+1.6,4.5+R()*3,.15*Math.PI,.9*Math.PI);g.stroke()}
  g.globalAlpha=1;
  for(let i=0;i<26;i++){const x=R()*w;const gr=g.createLinearGradient(x,0,x+14,0);   // rain streaks
    gr.addColorStop(0,"rgba(48,44,38,0)");gr.addColorStop(.5,"rgba(48,44,38,.34)");gr.addColorStop(1,"rgba(48,44,38,0)");
    g.fillStyle=gr;g.fillRect(x,R()*h*.4,14,h*.6)}
  kernel.speckle(g,w,h,160,["#59634c","#6d5a3c"],2,10,.25,R);cracks(g,w,h,16,"#403a32",R,1.2);});


kernel.stoneC = kernel.cnv(512,512,(g,w,h)=>{const R=kernel.mulberry(37);    // ashlar blocks
  g.fillStyle="#5c4636";g.fillRect(0,0,w,h);
  const bh=64;let row=0;
  for(let y=0;y<h;y+=bh,row++){let x=row%2?-60:0;
    while(x<w){const bw=96+R()*70;const t=R();
      g.fillStyle=["#a07a5c","#937052","#ac8664","#87644a","#9c7658"][(R()*5)|0];
      g.fillRect(x+3,y+3,bw-6,bh-6);
      const gr=g.createLinearGradient(x,y,x,y+bh);
      gr.addColorStop(0,"rgba(255,246,230,.20)");gr.addColorStop(.25,"rgba(255,255,255,0)");
      gr.addColorStop(1,"rgba(10,8,6,.34)");g.fillStyle=gr;g.fillRect(x+3,y+3,bw-6,bh-6);
      g.globalAlpha=.55;g.fillStyle="#a99d8a";g.fillRect(x+3,y+3,bw-6,2.5);g.fillRect(x+3,y+3,2.5,bh-6);
      g.globalAlpha=.6;g.fillStyle="#38342e";g.fillRect(x+3,y+bh-6,bw-6,3);g.globalAlpha=1;
      for(let i=0;i<130;i++){g.globalAlpha=.1+R()*.25;g.fillStyle=R()>.5?"#575149":"#968b78";
        g.fillRect(x+5+R()*(bw-10),y+5+R()*(bh-10),1+R()*4,1+R()*3)}
      g.globalAlpha=1;
      if(R()>.62){g.globalAlpha=.28;g.fillStyle="#4f5c46";g.beginPath();
        g.ellipse(x+bw*R(),y+bh-6,10+R()*22,5+R()*7,0,0,7);g.fill();g.globalAlpha=1}
      x+=bw}}
  cracks(g,w,h,12,"#33302a",R,1.3);});

kernel.woodC = woodCanvas(41,"#5e4032","#38261a","#b57d4f",5); // Gemini 木：基色 #5E4032 / 受光邊 #B57D4F

kernel.logC = woodCanvas(43,"#5e4032","#33241a","#a8764c",1);


kernel.barkC = kernel.cnv(512,512,(g,w,h)=>{const R=kernel.mulberry(53);
  g.fillStyle="#4e3826";g.fillRect(0,0,w,h);
  for(let i=0;i<190;i++){let x=R()*w;const wd=5+R()*17;const t=R();
    g.fillStyle=["#54432c","#3d2f1e","#605034","#332716","#6b5a3e"][(R()*5)|0];
    g.beginPath();g.moveTo(x,-10);
    for(let y=0;y<=h+10;y+=28)g.lineTo(x+Math.sin(y*.012+i)*9+(R()-.5)*5,y);
    for(let y=h+10;y>=-10;y-=28)g.lineTo(x+wd+Math.sin(y*.012+i)*9+(R()-.5)*5,y);
    g.closePath();g.globalAlpha=.75;g.fill();g.globalAlpha=1;
    g.strokeStyle="rgba(18,12,6,.85)";g.lineWidth=2+R()*2.4;g.beginPath();
    for(let y=0;y<=h;y+=28){const px=x+Math.sin(y*.012+i)*9;y===0?g.moveTo(px,y):g.lineTo(px,y)}g.stroke();
    g.strokeStyle="rgba(214,190,150,.20)";g.lineWidth=1.6;g.beginPath();
    for(let y=0;y<=h;y+=28){const px=x+3+Math.sin(y*.012+i)*9;y===0?g.moveTo(px,y):g.lineTo(px,y)}g.stroke();}
  kernel.speckle(g,w,h,240,["#4c5a3c","#5d6c46","#39462e"],3,15,.4,R);
  kernel.speckle(g,w,h,700,["#241a0e","#7d6a48"],1,4,.4,R);});


kernel.steelC = kernel.cnv(512,512,(g,w,h)=>{const R=kernel.mulberry(67);
  g.fillStyle="#59636c";g.fillRect(0,0,w,h);
  const P=128;
  for(let y=0;y<h;y+=P)for(let x=0;x<w;x+=P){const t=R();
    g.fillStyle=["#626d76","#555f68","#69737c","#4f5962"][(R()*4)|0];g.fillRect(x+2,y+2,P-4,P-4);
    const gr=g.createLinearGradient(x,y,x+P,y+P);
    gr.addColorStop(0,"rgba(220,235,248,.22)");gr.addColorStop(.5,"rgba(255,255,255,0)");gr.addColorStop(1,"rgba(6,10,14,.36)");
    g.fillStyle=gr;g.fillRect(x+2,y+2,P-4,P-4);
    g.strokeStyle="rgba(12,16,20,.9)";g.lineWidth=3;g.strokeRect(x+2,y+2,P-4,P-4);
    g.strokeStyle="rgba(200,220,235,.28)";g.lineWidth=1.4;g.strokeRect(x+5,y+5,P-10,P-10);
    for(let i=0;i<=4;i++){const d=14+i*(P-28)/4;
      [[x+d,y+13],[x+d,y+P-13],[x+13,y+d],[x+P-13,y+d]].forEach(p=>{
        const rg=g.createRadialGradient(p[0]-2,p[1]-2,1,p[0],p[1],6);
        rg.addColorStop(0,"#c9d6df");rg.addColorStop(.55,"#6d7881");rg.addColorStop(1,"#232a30");
        g.fillStyle=rg;g.beginPath();g.arc(p[0],p[1],5.4,0,7);g.fill()})}
    if(t>.45){const sx=x+14+R()*(P-28);const gr2=g.createLinearGradient(0,y,0,y+P);
      gr2.addColorStop(0,"rgba(140,82,40,.55)");gr2.addColorStop(1,"rgba(140,82,40,0)");
      g.fillStyle=gr2;g.fillRect(sx,y+6,3+R()*9,P-10)}}
  kernel.speckle(g,w,h,900,["#3c454d","#7d8892","#8a5a34"],1,5,.35,R);
  for(let i=0;i<160;i++){g.globalAlpha=.1+R()*.2;g.strokeStyle="#c4d2dc";g.lineWidth=1;
    const x=R()*w,y=R()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+20+R()*70,y+(R()-.5)*8);g.stroke()}g.globalAlpha=1;});


kernel.shingleC = kernel.cnv(512,512,(g,w,h)=>{const R=kernel.mulberry(71);
  g.fillStyle="#2e2114";g.fillRect(0,0,w,h);const rh=52,sw=46;let row=0;
  for(let y=-rh;y<h+rh;y+=rh*.72,row++)for(let x=-sw;x<w+sw;x+=sw){
    const jx=x+(row%2?sw/2:0)+(R()-.5)*4;
    g.fillStyle=["#5d4630","#52402c","#685136","#483722","#5a4a38"][(R()*5)|0];
    g.beginPath();g.moveTo(jx+2,y);g.lineTo(jx+sw-2,y);g.lineTo(jx+sw-4,y+rh);
    g.quadraticCurveTo(jx+sw/2,y+rh+7,jx+4,y+rh);g.closePath();g.fill();
    const gr=g.createLinearGradient(0,y,0,y+rh);
    gr.addColorStop(0,"rgba(0,0,0,.5)");gr.addColorStop(.35,"rgba(255,230,200,.07)");gr.addColorStop(1,"rgba(0,0,0,.42)");
    g.fillStyle=gr;g.fill();
    for(let i=0;i<7;i++){g.globalAlpha=.25;g.strokeStyle="#332412";g.lineWidth=1.1;
      const gx=jx+5+R()*(sw-10);g.beginPath();g.moveTo(gx,y+4);g.lineTo(gx+(R()-.5)*5,y+rh-3);g.stroke()}
    g.globalAlpha=1;}
  kernel.speckle(g,w,h,200,["#4c5a3c","#3c4a34"],2,10,.35,R);
  kernel.speckle(g,w,h,140,["#b9c2c2"],2,8,.18,R);});


kernel.slateC = kernel.cnv(512,512,(g,w,h)=>{const R=kernel.mulberry(73);
  g.fillStyle="#232b36";g.fillRect(0,0,w,h);const rh=44,sw=52;let row=0;
  for(let y=-rh;y<h+rh;y+=rh*.7,row++)for(let x=-sw;x<w+sw;x+=sw){
    const jx=x+(row%2?sw/2:0);
    g.fillStyle=["#3a4656","#33404f","#42505f","#2e3947","#3d4a5c"][(R()*5)|0];
    g.fillRect(jx+2,y,sw-4,rh);
    const gr=g.createLinearGradient(0,y,0,y+rh);
    gr.addColorStop(0,"rgba(0,0,0,.55)");gr.addColorStop(.4,"rgba(200,225,250,.10)");gr.addColorStop(1,"rgba(0,0,0,.4)");
    g.fillStyle=gr;g.fillRect(jx+2,y,sw-4,rh);
    g.fillStyle="rgba(190,215,240,.35)";g.fillRect(jx+2,y+rh-2.4,sw-4,2.4);}
  kernel.speckle(g,w,h,300,["#5a6a7c","#242d38"],1,5,.4,R);});


kernel.windowC = kernel.cnv(128,192,(g,w,h)=>{const R=kernel.mulberry(79);
  const gr=g.createRadialGradient(w/2,h*.58,6,w/2,h*.55,w*.95);
  gr.addColorStop(0,"#fff0c4");gr.addColorStop(.45,"#ffc857");gr.addColorStop(1,"#9c5416"); // 燈籠 #FFC857
  g.fillStyle=gr;g.fillRect(0,0,w,h);
  g.globalAlpha=.5;g.fillStyle="#7a3f0e";                       // interior silhouettes
  g.fillRect(8,h*.66,30,h*.34);g.beginPath();g.arc(w*.72,h*.6,11,0,7);g.fill();
  g.fillRect(w*.66,h*.66,17,h*.34);g.globalAlpha=1;
  g.fillStyle="#2a1a0c";
  g.fillRect(w/2-3.4,0,6.8,h);g.fillRect(0,h*.36,w,6);g.fillRect(0,h*.7,w,6);
  g.lineWidth=11;g.strokeStyle="#241608";g.strokeRect(0,0,w,h);
  kernel.speckle(g,w,h,60,["#fff3d0"],1,3,.5,R);});


kernel.doorC = kernel.cnv(256,384,(g,w,h)=>{const R=kernel.mulberry(83);
  g.drawImage(kernel.woodC,0,0,w,h);
  g.fillStyle="rgba(30,18,8,.35)";g.fillRect(0,h*.8,w,h*.2);
  [0.1,0.52,0.9].forEach(f=>{const y=h*f;
    const gr=g.createLinearGradient(0,y-11,0,y+11);
    gr.addColorStop(0,"#78828c");gr.addColorStop(.35,"#39414a");gr.addColorStop(1,"#161c22");
    g.fillStyle=gr;g.fillRect(0,y-11,w,22);
    for(let i=0;i<7;i++){const x=18+i*(w-36)/6;
      const rg=g.createRadialGradient(x-2,y-2,1,x,y,7);
      rg.addColorStop(0,"#d5e0e8");rg.addColorStop(.6,"#5d6873");rg.addColorStop(1,"#141a20");
      g.fillStyle=rg;g.beginPath();g.arc(x,y,6,0,7);g.fill()}});
  g.strokeStyle="rgba(12,7,3,.9)";g.lineWidth=14;g.strokeRect(0,0,w,h);});


kernel.bannerC = kernel.cnv(256,384,(g,w,h)=>{const R=kernel.mulberry(89);   // silver-blue guild banner, original emblem
  const gr=g.createLinearGradient(0,0,w,0);
  gr.addColorStop(0,"#16283f");gr.addColorStop(.5,"#24466b");gr.addColorStop(1,"#132238");
  g.fillStyle=gr;g.fillRect(0,0,w,h);
  g.strokeStyle="#c8d6e2";g.lineWidth=5;g.strokeRect(13,13,w-26,h-26);
  g.strokeStyle="rgba(200,214,226,.45)";g.lineWidth=1.6;g.strokeRect(23,23,w-46,h-46);
  g.save();g.translate(w/2,h*.42);g.fillStyle="#dbe7f0";g.strokeStyle="#dbe7f0";
  g.beginPath();g.moveTo(0,-88);g.lineTo(13,-30);g.lineTo(7,58);g.lineTo(0,86);g.lineTo(-7,58);g.lineTo(-13,-30);g.closePath();g.fill(); // spine
  [-1,1].forEach(s=>{for(let i=0;i<4;i++){g.save();g.scale(s,1);g.rotate(-.12-i*.2);
    g.beginPath();g.moveTo(6,-58+i*16);
    g.quadraticCurveTo(58,-86+i*10,96,-58+i*16);
    g.quadraticCurveTo(60,-48+i*14,10,-34+i*16);g.closePath();
    g.globalAlpha=.95-i*.13;g.fill();g.restore()}});
  g.globalAlpha=1;g.beginPath();g.moveTo(0,-118);g.lineTo(17,-84);g.lineTo(5,-76);g.lineTo(0,-88);g.lineTo(-5,-76);g.lineTo(-17,-84);g.closePath();g.fill();
  g.fillStyle="#7fd4e8";g.beginPath();g.moveTo(0,-16);g.lineTo(13,4);g.lineTo(0,30);g.lineTo(-13,4);g.closePath();g.fill();
  g.restore();
  g.fillStyle="#c8d6e2";for(let i=0;i<5;i++){g.save();g.translate(w/2+(i-2)*34,h*.86);g.rotate(Math.PI/4);g.fillRect(-6,-6,12,12);g.restore()}
  for(let i=0;i<900;i++){g.globalAlpha=.05+R()*.08;g.fillStyle=R()>.5?"#fff":"#000";g.fillRect(R()*w,R()*h,2,1.4)}
  g.globalAlpha=1;});


kernel.signC = kernel.cnv(512,160,(g,w,h)=>{
  g.drawImage(kernel.woodC,0,40,w,h+80);
  g.fillStyle="rgba(24,14,6,.45)";g.fillRect(0,0,w,h);
  g.strokeStyle="rgba(216,180,120,.8)";g.lineWidth=4;g.strokeRect(12,12,w-24,h-24);
  g.textAlign="center";g.textBaseline="middle";
  g.font="900 92px 'Noto Serif TC',serif";
  g.fillStyle="rgba(10,6,2,.9)";g.fillText("帕 尼 村",w/2+3,h/2+5);
  g.fillStyle="#e9d3a4";g.fillText("帕 尼 村",w/2,h/2);});


kernel.awningC = kernel.cnv(256,256,(g,w,h)=>{const R=kernel.mulberry(97);
  for(let i=0;i<8;i++){g.fillStyle=i%2?"#8a4a34":"#d9c9a8";g.fillRect(i*w/8,0,w/8,h)}
  for(let i=0;i<1600;i++){g.globalAlpha=.06+R()*.1;g.fillStyle=R()>.5?"#3a2a18":"#fff6e0";g.fillRect(R()*w,R()*h,3,1.6)}
  g.globalAlpha=1;
  const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,"rgba(0,0,0,.28)");gr.addColorStop(.5,"rgba(0,0,0,0)");gr.addColorStop(1,"rgba(60,40,20,.35)");
  g.fillStyle=gr;g.fillRect(0,0,w,h);});


kernel.leafC = kernel.cnv(256,256,(g,w,h)=>{const R=kernel.mulberry(101);
  g.clearRect(0,0,w,h);
  for(let i=0;i<340;i++){const a=R()*kernel.TAU,d=Math.pow(R(),.6)*112;
    const x=w/2+Math.cos(a)*d,y=h/2+Math.sin(a)*d*.86;
    const s=7+R()*15,rot=R()*kernel.TAU;
    g.save();g.translate(x,y);g.rotate(rot);
    g.fillStyle=["#2c4230","#354f36","#22361f","#415c38","#4d663c","#5d7040"][(R()*6)|0];
    g.beginPath();g.moveTo(0,-s);g.quadraticCurveTo(s*.55,-s*.2,0,s);g.quadraticCurveTo(-s*.55,-s*.2,0,-s);g.fill();
    g.strokeStyle="rgba(16,26,14,.7)";g.lineWidth=1.2;g.beginPath();g.moveTo(0,-s);g.lineTo(0,s);g.stroke();
    g.restore()}});


kernel.pineC = kernel.cnv(256,256,(g,w,h)=>{const R=kernel.mulberry(103);
  g.clearRect(0,0,w,h);
  for(let i=0;i<120;i++){const y=14+R()*(h-24),spread=(y/h)*118+8;
    [-1,1].forEach(s=>{const len=spread*(.55+R()*.5);
      g.strokeStyle=["#24382a","#2c4430","#1c2e20","#354f36"][(R()*4)|0];
      for(let j=0;j<9;j++){g.lineWidth=2.4-j*.18;g.globalAlpha=.95;
        g.beginPath();g.moveTo(w/2,y);
        g.quadraticCurveTo(w/2+s*len*.6,y+4+j*2,w/2+s*len,y+14+j*3.4+R()*6);g.stroke()}})}
  g.globalAlpha=1;g.fillStyle="#3a2a18";g.fillRect(w/2-3,h*.72,6,h*.28);});


kernel.grassC = kernel.cnv(256,256,(g,w,h)=>{const R=kernel.mulberry(107);
  g.clearRect(0,0,w,h);
  /* 2026-12-27 草皮美化：256px、260 葉片、根部深色漸層銜接地面、
     葉尖亮綠+少量枯黃穗，避免十字草片的塑膠感 */
  for(let i=0;i<260;i++){const x=6+R()*(w-12),hh=70+R()*175,lean=(R()-.5)*64;
    const tone=R();
    const base=tone>.88?"#7d8455":tone>.6?"#54683e":tone>.3?"#435636":"#36482c";
    const tip=tone>.88?"#c9bd8a":tone>.6?"#8aa468":"#6d8a52";
    const gr=g.createLinearGradient(0,h,0,h-hh);
    gr.addColorStop(0,"#2c3c24");gr.addColorStop(.45,base);gr.addColorStop(1,tip);
    g.strokeStyle=gr;g.lineWidth=2.2+R()*2.6;g.lineCap="round";
    g.beginPath();g.moveTo(x,h);
    g.quadraticCurveTo(x+lean*.25,h-hh*.62,x+lean,h-hh);g.stroke();
    if(R()>.9){g.fillStyle=R()>.5?"#e8d9a0":"#d8c9e0";
      g.beginPath();g.ellipse(x+lean,h-hh,3.4,5.2,lean*.02,0,7);g.fill()}}
  /* 根部暗影帶：與地面銜接不浮空 */
  const sh=g.createLinearGradient(0,h-42,0,h);
  sh.addColorStop(0,"rgba(24,34,18,0)");sh.addColorStop(1,"rgba(24,34,18,.55)");
  g.fillStyle=sh;g.fillRect(0,h-42,w,42);});


kernel.flowerC = kernel.cnv(128,128,(g,w,h)=>{const R=kernel.mulberry(113);
  g.clearRect(0,0,w,h);
  for(let i=0;i<34;i++){const x=10+R()*(w-20),hh=42+R()*72,lean=(R()-.5)*28;
    g.strokeStyle=["#405436","#52663e","#35492e"][(R()*3)|0];g.lineWidth=1.7;
    g.beginPath();g.moveTo(x,h);g.quadraticCurveTo(x+lean*.25,h-hh*.6,x+lean,h-hh);g.stroke();
    const fx=x+lean,fy=h-hh,col=["#e8d9a0","#c9d8e8","#d8a7b8","#f0eadc","#9fc8d8"][(R()*5)|0];
    g.fillStyle=col;
    for(let j=0;j<6;j++){const a=j/6*kernel.TAU;
      g.beginPath();g.ellipse(fx+Math.cos(a)*5,fy+Math.sin(a)*5,5.5,3.2,a,0,7);g.fill()}
    g.fillStyle="#d8a45c";g.beginPath();g.arc(fx,fy,3.2,0,7);g.fill()}});


kernel.glowC = kernel.cnv(128,128,(g,w,h)=>{
  const gr=g.createRadialGradient(64,64,0,64,64,64);
  gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(.25,"rgba(255,255,255,.55)");
  gr.addColorStop(.6,"rgba(255,255,255,.14)");gr.addColorStop(1,"rgba(255,255,255,0)");
  g.fillStyle=gr;g.fillRect(0,0,w,h)});

/* 夜燈暖色光暈：徑向漸層至邊緣全透明，Sprite 不再是米黃方塊 */
kernel.haloC = kernel.cnv(128,128,(g,w,h)=>{
  const gr=g.createRadialGradient(64,64,0,64,64,64);
  for(const [at,col] of HALO_STOPS) gr.addColorStop(at,col);
  g.fillStyle=gr;g.fillRect(0,0,w,h)});

kernel.smokeC = kernel.cnv(128,128,(g,w,h)=>{const R=kernel.mulberry(109);
  for(let i=0;i<46;i++){const a=R()*kernel.TAU,d=R()*34,x=64+Math.cos(a)*d,y=64+Math.sin(a)*d,r=12+R()*24;
    const gr=g.createRadialGradient(x,y,0,x,y,r);
    gr.addColorStop(0,"rgba(255,255,255,.20)");gr.addColorStop(1,"rgba(255,255,255,0)");
    g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill()}});

kernel.noteC = kernel.cnv(64,64,(g)=>{g.fillStyle="#fff";g.font="700 46px serif";g.textAlign="center";g.textBaseline="middle";
  g.shadowColor="#9fe8ff";g.shadowBlur=9;g.fillText("♪",32,34)});


await kernel.__yield();
}
