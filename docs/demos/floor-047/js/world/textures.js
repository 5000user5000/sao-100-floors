/**
 * 第 47 層 回憶之丘與繁花之城 — 程序化紋理
 * 職責：Canvas 繪製的 PBR 紋理
 * 來源：原單檔 index.html 第 279–555 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：TAU, _mark, hash2, lerp, mulberry
 * 匯出（kernel 共享）：awningCanvas, barkC, beamC, brickC, canopyC, cnv, cobbleC, doorC, flowerSprite, grassC, petalC, plasterC, roofC, signCanvas, softC, stainC, stoneC, tex, tuftC, waterC, windowC, woodC
 */

let kernel;
let _signWood;


/* ---------- 程序化紋理 ---------- */
function cnv(w,h,fn){const c=document.createElement("canvas");c.width=w;c.height=h;fn(c.getContext("2d"),w,h);return c}

function tex(c,rep){const t=new kernel.THREE.CanvasTexture(c);t.colorSpace=kernel.THREE.SRGBColorSpace;t.anisotropy=8;
  if(rep!==false){t.wrapS=t.wrapT=kernel.THREE.RepeatWrapping}return t}

function speckle(g,w,h,n,cols,s0,s1,a,R){for(let i=0;i<n;i++){g.globalAlpha=a*(.35+R()*.65);g.fillStyle=cols[(R()*cols.length)|0];
  const s=s0+R()*(s1-s0);g.beginPath();g.ellipse(R()*w,R()*h,s,s*(.5+R()*.8),R()*3.2,0,7);g.fill()}g.globalAlpha=1}

function woodCanvas(seed,base,dark,light,planks){return kernel.cnv(512,512,(g,w,h)=>{const R=kernel.mulberry(seed);
  g.fillStyle=base;g.fillRect(0,0,w,h);const pw=w/planks;
  for(let p=0;p<planks;p++){const x=p*pw,t=R();
    g.globalAlpha=.16+t*.2;g.fillStyle=t>.5?light:dark;g.fillRect(x,0,pw,h);g.globalAlpha=1;
    for(let i=0;i<52;i++){const gx=x+3+R()*(pw-6);g.globalAlpha=.12+R()*.38;
      g.strokeStyle=R()>.42?dark:light;g.lineWidth=.7+R()*1.7;g.beginPath();
      for(let y=0;y<=h;y+=32){const px=gx+Math.sin(y*.014+i*2.7)*3.4;y===0?g.moveTo(px,y):g.lineTo(px,y)}g.stroke()}
    g.globalAlpha=1;
    if(R()>.3){const kx=x+pw*(.25+R()*.5),ky=R()*h;
      for(let r=9;r>1;r-=2){g.globalAlpha=.5;g.strokeStyle=dark;g.lineWidth=1.4;
        g.beginPath();g.ellipse(kx,ky,r*.72,r*1.25,.2,0,7);g.stroke()}g.globalAlpha=1;
      g.fillStyle=dark;g.beginPath();g.ellipse(kx,ky,2.6,4.4,.2,0,7);g.fill()}
    g.fillStyle="rgba(30,18,8,.85)";g.fillRect(x-1.5,0,3,h);
    g.fillStyle="rgba(255,225,180,.28)";g.fillRect(x+1.5,0,1.6,h);}
  speckle(g,w,h,900,[dark,light],.6,2,.3,R);})}

function pick2(R,a){return a[(R()*a.length)|0]}

function awningCanvas(col){return kernel.cnv(256,256,(g,w,h)=>{const R=kernel.mulberry(131);
  for(let i=0;i<8;i++){g.fillStyle=i%2?"#f6eedd":col;g.fillRect(i*w/8,0,w/8,h);
    const gr=g.createLinearGradient(i*w/8,0,(i+1)*w/8,0);
    gr.addColorStop(0,"rgba(60,40,30,.28)");gr.addColorStop(.5,"rgba(255,255,255,.10)");gr.addColorStop(1,"rgba(60,40,30,.28)");
    g.fillStyle=gr;g.fillRect(i*w/8,0,w/8,h)}
  for(let i=0;i<2600;i++){g.globalAlpha=.05+R()*.1;g.fillStyle=R()>.5?"#fff":"#4a3828";
    g.fillRect(R()*w,R()*h,2,1)}g.globalAlpha=1;})}

function signCanvas(text,sub,bg,fg){return kernel.cnv(512,192,(g,w,h)=>{
  g.drawImage(_signWood||(_signWood=woodCanvas(149,"#4c3620","#2a1a0a","#6a4e2e",2)),0,0,w,h);
  g.strokeStyle="#e8c98a";g.lineWidth=4;g.strokeRect(14,14,w-28,h-28);
  g.lineWidth=1.4;g.strokeRect(24,24,w-48,h-48);
  for(const [x,y] of [[44,44],[w-44,44],[44,h-44],[w-44,h-44]]){
    for(let i=0;i<6;i++){const a=i/6*kernel.TAU;g.fillStyle="#ff9ec0";g.beginPath();
      g.ellipse(x+Math.cos(a)*10,y+Math.sin(a)*10,8,4.6,a,0,7);g.fill()}
    g.fillStyle="#ffd23e";g.beginPath();g.arc(x,y,4.6,0,7);g.fill()}
  g.textAlign="center";g.fillStyle="rgba(0,0,0,.55)";
  g.font="900 62px 'Noto Serif TC','PingFang TC',serif";g.fillText(text,w/2+2,h/2+10);
  g.fillStyle=fg||"#ffe9c4";g.fillText(text,w/2,h/2+7);
  if(sub){g.font="700 21px 'Noto Sans TC',sans-serif";g.fillStyle="#d8b98a";
    g.fillText(sub.split("").join(" "),w/2,h-34)}})}

function flowerSprite(petal,petal2,center,seed,kind,size){const S=size||256;return kernel.cnv(S,S,(g)=>{const R=kernel.mulberry(seed);
  g.clearRect(0,0,S,S);g.scale(S/256,S/256);const w=256,h=256; /* 2026-12-27 精緻化：向量形狀以目標解析度重繪（圖集 488px/格） */
  // 莖與葉
  const stems=[];
  const n=kind==="tulip"?7:9;
  for(let i=0;i<n;i++){const bx=w*(.14+.72*(i/(n-1)))+(R()-.5)*18, top=h*(.1+R()*.3), tx=bx+(R()-.5)*36;
    stems.push([tx,top]);
    g.strokeStyle=R()>.5?"#3d6330":"#4c7838";g.lineWidth=3.4;g.beginPath();
    g.moveTo(bx,h);g.quadraticCurveTo(bx+(tx-bx)*.2,(h+top)/2,tx,top+14);g.stroke();
    for(let l=0;l<3;l++){const t=.35+R()*.5, lx=kernel.lerp(bx,tx,t*t), ly=kernel.lerp(h,top,t), s=R()>.5?1:-1;
      g.fillStyle=R()>.5?"#4a7538":"#3a5f2c";g.beginPath();
      g.ellipse(lx+s*17,ly,19,6,s*-.6,0,7);g.fill();
      g.fillStyle="rgba(190,220,150,.5)";g.beginPath();g.ellipse(lx+s*17,ly-2,15,2.4,s*-.6,0,7);g.fill()}}
  for(const [cx,cy] of stems){const s=kind==="tulip"?15+R()*6:17+R()*8;
    if(kind==="tulip"){
      for(let i=-1;i<=1;i++){const gr=g.createLinearGradient(cx,cy+s*1.4,cx,cy-s*1.3);
        gr.addColorStop(0,petal2);gr.addColorStop(1,petal);g.fillStyle=gr;g.beginPath();
        g.moveTo(cx+i*s*.28,cy+s*1.25);
        g.quadraticCurveTo(cx+i*s*.95,cy+s*.2,cx+i*s*.62,cy-s*1.15-Math.abs(i)*-4);
        g.quadraticCurveTo(cx+i*s*.2,cy-s*.72,cx+i*s*.1,cy+s*1.25);g.fill()}
      g.globalAlpha=.35;g.fillStyle="#fff";g.beginPath();
      g.ellipse(cx-s*.22,cy-s*.2,s*.14,s*.8,.15,0,7);g.fill();g.globalAlpha=1;
    }else if(kind==="bell"){ // 風鈴草串
      for(let i=0;i<6;i++){const bx2=cx+Math.sin(i*2.4)*10, by=cy+i*13, bs=s*(1-i*.07);
        const gr=g.createLinearGradient(bx2,by-bs,bx2,by+bs);
        gr.addColorStop(0,petal);gr.addColorStop(1,petal2);g.fillStyle=gr;g.beginPath();
        g.moveTo(bx2-bs*.72,by+bs*.7);
        g.quadraticCurveTo(bx2-bs*.5,by-bs*.8,bx2,by-bs*.95);
        g.quadraticCurveTo(bx2+bs*.5,by-bs*.8,bx2+bs*.72,by+bs*.7);
        for(let k=0;k<4;k++)g.quadraticCurveTo(bx2+bs*(.55-k*.36),by+bs*1.02,bx2+bs*(.36-k*.36),by+bs*.7);
        g.closePath();g.fill()}
    }else{ // 雛菊/波斯菊
      const petals=kind==="cosmos"?8:13;
      for(let i=0;i<petals;i++){const a=i/petals*kernel.TAU+R()*.2;
        g.save();g.translate(cx,cy);g.rotate(a);
        const gr=g.createLinearGradient(0,0,0,-s*1.25);
        gr.addColorStop(0,petal2);gr.addColorStop(.6,petal);gr.addColorStop(1,"#ffffff");
        g.globalAlpha=.96;g.fillStyle=gr;g.beginPath();g.moveTo(0,0);
        g.quadraticCurveTo(s*.34,-s*.55,s*.13,-s*1.22);
        g.quadraticCurveTo(0,-s*1.34,-s*.13,-s*1.22);
        g.quadraticCurveTo(-s*.34,-s*.55,0,0);g.fill();g.restore()}
      g.globalAlpha=1;
      const gr=g.createRadialGradient(cx-3,cy-3,1,cx,cy,s*.44);
      gr.addColorStop(0,"#ffe9a0");gr.addColorStop(1,center);
      g.fillStyle=gr;g.beginPath();g.arc(cx,cy,s*.4,0,7);g.fill();
      for(let i=0;i<26;i++){const a=R()*kernel.TAU,d=R()*s*.34;g.fillStyle=R()>.5?"#a86e08":"#ffd23e";
        g.beginPath();g.arc(cx+Math.cos(a)*d,cy+Math.sin(a)*d,1.7,0,7);g.fill()}
    }}
})}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.cnv = cnv;
  kernel.tex = tex;
  kernel.awningCanvas = awningCanvas;
  kernel.signCanvas = signCanvas;
  kernel.flowerSprite = flowerSprite;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

kernel.plasterC = kernel.cnv(512,512,(g,w,h)=>{const R=kernel.mulberry(11);
  g.fillStyle="#f4efe6";g.fillRect(0,0,w,h); // 白石牆基色
  for(let i=0;i<70;i++){const x=R()*w,y=R()*h,r=30+R()*110;const gr=g.createRadialGradient(x,y,2,x,y,r);
    const c=R()>.5?"232,219,194":"250,244,230";gr.addColorStop(0,`rgba(${c},.5)`);gr.addColorStop(1,`rgba(${c},0)`);
    g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
  speckle(g,w,h,5200,["#d9cbae","#fffaf0","#cbbc9c","#e7dcc4"],.6,2.4,.5,R);
  g.strokeStyle="rgba(150,132,102,.35)";
  for(let i=0;i<9;i++){let x=R()*w,y=R()*h;g.lineWidth=.8;g.beginPath();g.moveTo(x,y);
    for(let s=0;s<7;s++){x+=(R()-.5)*46;y+=R()*34;g.lineTo(x,y)}g.stroke()}
  for(let i=0;i<14;i++){const x=R()*w;const gr=g.createLinearGradient(0,0,0,h); // 雨痕
    gr.addColorStop(0,"rgba(160,145,115,.16)");gr.addColorStop(1,"rgba(160,145,115,0)");
    g.fillStyle=gr;g.fillRect(x,0,3+R()*9,h*(.3+R()*.6))}
});

kernel.woodC = woodCanvas(41,"#7a5a38","#463014","#9c7a50",5);

kernel.beamC = woodCanvas(43,"#5a4026","#2f1e0c","#7a5c38",1);

kernel.roofC = kernel.cnv(512,512,(g,w,h)=>{const R=kernel.mulberry(71); // 陶瓦（中性亮色，靠頂點色染色）
  g.fillStyle="#6e625a";g.fillRect(0,0,w,h);const rh=58,tw=46;let row=0;
  for(let y=-rh;y<h+rh;y+=rh*.78,row++){
    for(let x=-tw;x<w+tw;x+=tw){const jx=x+(row%2?tw/2:0)+(R()-.5)*3,t=R();
      const gr=g.createLinearGradient(jx,0,jx+tw,0);
      const L=196+t*44;
      gr.addColorStop(0,`rgb(${L*.52|0},${L*.5|0},${L*.5|0})`);
      gr.addColorStop(.32,`rgb(${L|0},${L*.97|0},${L*.95|0})`);
      gr.addColorStop(.62,`rgb(${L*.88|0},${L*.85|0},${L*.84|0})`);
      gr.addColorStop(1,`rgb(${L*.42|0},${L*.4|0},${L*.4|0})`);
      g.fillStyle=gr;g.beginPath();
      g.moveTo(jx+2,y);g.lineTo(jx+tw-2,y);g.lineTo(jx+tw-2,y+rh-9);
      g.quadraticCurveTo(jx+tw/2,y+rh+4,jx+2,y+rh-9);g.closePath();g.fill();
      g.globalAlpha=.5;g.fillStyle="rgba(40,32,28,.9)";g.fillRect(jx+2,y+rh-6,tw-4,4);g.globalAlpha=1;
      if(R()>.72){g.globalAlpha=.22;g.fillStyle="#5c6e4a";g.beginPath();
        g.ellipse(jx+tw*R(),y+rh*(.4+R()*.5),4+R()*8,3+R()*5,R()*3,0,7);g.fill();g.globalAlpha=1}
    }}
  speckle(g,w,h,1400,["#4c423c","#ffffff","#8a7c72"],.6,2.2,.35,R);});

kernel.stoneC = kernel.cnv(512,512,(g,w,h)=>{const R=kernel.mulberry(37);
  g.fillStyle="#8d8578";g.fillRect(0,0,w,h);const bh=64;let row=0;
  for(let y=0;y<h;y+=bh,row++){let x=row%2?-60:0;
    while(x<w){const bw=104+R()*76,t=R(),L=196+t*40;
      const gr=g.createLinearGradient(x,y,x,y+bh);
      gr.addColorStop(0,`rgb(${L|0},${L*.96|0},${L*.9|0})`);gr.addColorStop(1,`rgb(${L*.78|0},${L*.74|0},${L*.68|0})`);
      g.fillStyle=gr;g.fillRect(x+3,y+3,bw-6,bh-6);
      g.fillStyle="rgba(255,250,238,.55)";g.fillRect(x+3,y+3,bw-6,3);
      g.fillStyle="rgba(60,52,42,.5)";g.fillRect(x+3,y+bh-6,bw-6,3);
      for(let i=0;i<60;i++){g.globalAlpha=.12+R()*.3;g.fillStyle=R()>.5?"#6e6455":"#fff6e4";
        g.beginPath();g.ellipse(x+6+R()*(bw-12),y+6+R()*(bh-12),.7+R()*2.6,.6+R()*1.8,R()*3,0,7);g.fill()}
      g.globalAlpha=1;x+=bw}}
});

kernel.cobbleC = kernel.cnv(512,512,(g,w,h)=>{const R=kernel.mulberry(97);
  g.fillStyle="#6e6455";g.fillRect(0,0,w,h);
  const n=9,s=w/n;
  for(let j=-1;j<=n;j++)for(let i=-1;i<=n;i++){
    const cx=(i+.5+(j%2?.28:-.1))*s+(R()-.5)*7, cy=(j+.5)*s+(R()-.5)*7, r=s*(.4+R()*.09), t=R();
    /* Gemini：每塊地磚色相/明度微擾約 ±10%（jit 明度、hue 冷暖連續偏移） */
    const jit=.90+R()*.20, hue=(R()-.5)*.20, L=(168+t*58)*jit;
    const warm=R()>.42;
    const gr=g.createRadialGradient(cx-r*.3,cy-r*.35,r*.1,cx,cy,r*1.15);
    gr.addColorStop(0,warm?`rgb(${L*(1.10+hue)|0},${L*(1.01+hue*.3)|0},${L*(.88-hue)|0})`:`rgb(${L*(1+hue*.5)|0},${L*1.02|0},${L*(1.05-hue*.5)|0})`);
    gr.addColorStop(.78,warm?`rgb(${L*(.82+hue*.6)|0},${L*.74|0},${L*(.62-hue*.6)|0})`:`rgb(${L*.8|0},${L*.82|0},${L*(.86-hue*.4)|0})`);
    gr.addColorStop(1,"rgba(96,88,72,.95)");
    g.fillStyle=gr;g.beginPath();
    for(let a=0;a<=10;a++){const th=a/10*kernel.TAU,rad=r*(1+ (kernel.hash2(i*7+a,j*13)-.5)*.16);
      const px=cx+Math.cos(th)*rad,py=cy+Math.sin(th)*rad*.88;a?g.lineTo(px,py):g.moveTo(px,py)}
    g.closePath();g.fill();
    g.globalAlpha=.35;g.strokeStyle="rgba(255,246,226,.8)";g.lineWidth=2;
    g.beginPath();g.arc(cx,cy,r*.9,Math.PI*1.05,Math.PI*1.62);g.stroke();g.globalAlpha=1;
    /* 磚縫邊緣苔蘚 #6EA852：沿石塊周緣散布 */
    g.fillStyle="#6EA852";
    for(let m=0;m<14;m++){const th=R()*kernel.TAU,rad=r*(.90+R()*.12);
      g.globalAlpha=.18+R()*.42;g.beginPath();
      g.ellipse(cx+Math.cos(th)*rad,cy+Math.sin(th)*rad*.88,.8+R()*2.6,.6+R()*1.6,th,0,7);g.fill()}
    g.globalAlpha=1;}
  speckle(g,w,h,2000,["#3f3a2e","#e8dcc2","#6d7a4e"],.6,2.4,.4,R);});

kernel.brickC = kernel.cnv(512,512,(g,w,h)=>{const R=kernel.mulberry(103); // 回憶之丘紅磚
  g.fillStyle="#7c6a5c";g.fillRect(0,0,w,h);const bh=42,bw=104;let row=0;
  for(let y=0;y<h;y+=bh,row++){for(let x=-bw;x<w+bw;x+=bw){const jx=x+(row%2?bw/2:0),t=R();
    /* Gemini：每塊紅磚色相/明度微擾約 ±10% */
    const jit=.90+R()*.20,hue=(R()-.5)*.20;
    const r0=(158+t*52)*jit*(1+hue*.5),g0=(74+t*30)*jit,b0=(56+t*20)*jit*(1-hue*.5);
    const gr=g.createLinearGradient(jx,y,jx,y+bh);
    gr.addColorStop(0,`rgb(${r0+26|0},${g0+16|0},${b0+10|0})`);gr.addColorStop(1,`rgb(${r0*.78|0},${g0*.76|0},${b0*.76|0})`);
    g.fillStyle=gr;g.fillRect(jx+3,y+3,bw-6,bh-6);
    g.fillStyle="rgba(255,214,190,.4)";g.fillRect(jx+3,y+3,bw-6,2.5);
    for(let i=0;i<36;i++){g.globalAlpha=.1+R()*.32;g.fillStyle=R()>.5?"#5e2f22":"#f0b294";
      g.beginPath();g.ellipse(jx+6+R()*(bw-12),y+5+R()*(bh-10),.7+R()*2.4,.6+R()*1.6,R()*3,0,7);g.fill()}
    /* 磚縫邊緣苔蘚 #6EA852：沿磚塊四邊（灰縫）散布 */
    g.fillStyle="#6EA852";
    for(let m=0;m<16;m++){const side=(R()*4)|0,u=R();
      const mx=side<2?jx+3+u*(bw-6):jx+(side===2?2.5:bw-2.5);
      const my=side<2?y+(side===0?2.5:bh-2.5):y+3+u*(bh-6);
      g.globalAlpha=.16+R()*.4;g.beginPath();
      g.ellipse(mx,my,.8+R()*2.8,.6+R()*1.5,R()*3,0,7);g.fill()}
    g.globalAlpha=1;}}
  speckle(g,w,h,700,["#4c3a2e","#e6d3ba"],.6,2,.35,R);});

kernel.grassC = kernel.cnv(512,512,(g,w,h)=>{const R=kernel.mulberry(113);
  g.fillStyle="#d8e2c2";g.fillRect(0,0,w,h); // 草地紋理提亮，頂點色定受光/暗部
  for(let i=0;i<90;i++){const x=R()*w,y=R()*h,r=26+R()*90;const gr=g.createRadialGradient(x,y,2,x,y,r);
    const c=R()>.5?"178,190,148":"216,222,190";gr.addColorStop(0,`rgba(${c},.55)`);gr.addColorStop(1,`rgba(${c},0)`);
    g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
  for(let i=0;i<15000;i++){const x=R()*w,y=R()*h,l=4+R()*9,a=-Math.PI/2+(R()-.5)*.9;
    g.globalAlpha=.35+R()*.6;g.strokeStyle=pick2(R,["#8fa06c","#aebd8a","#77875a","#d3dcb2","#97a874"]);
    g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke()}
  g.globalAlpha=1;});

kernel.barkC = kernel.cnv(256,512,(g,w,h)=>{const R=kernel.mulberry(53);
  g.fillStyle="#5d4630";g.fillRect(0,0,w,h);
  for(let i=0;i<130;i++){let x=R()*w;const wd=4+R()*13,t=R();
    g.globalAlpha=.5+R()*.5;g.strokeStyle=t>.5?"#4c3824":"#755c40";g.lineWidth=wd*.5;g.beginPath();
    for(let y=0;y<=h;y+=26){const px=x+Math.sin(y*.013+i)*7;y===0?g.moveTo(px,y):g.lineTo(px,y)}g.stroke();
    g.globalAlpha=.45;g.strokeStyle="rgba(40,28,16,.8)";g.lineWidth=1.2;g.beginPath();
    for(let y=0;y<=h;y+=26){const px=x+wd*.3+Math.sin(y*.013+i)*7;y===0?g.moveTo(px,y):g.lineTo(px,y)}g.stroke()}
  g.globalAlpha=1;speckle(g,w,h,500,["#2e2010","#8f7350","#5c6e42"],.6,2.4,.4,R);});

kernel.windowC = kernel.cnv(160,224,(g,w,h)=>{const R=kernel.mulberry(79);
  g.fillStyle="#3d2a16";g.fillRect(0,0,w,h);
  const gr=g.createLinearGradient(0,0,w,h);
  gr.addColorStop(0,"#9fc6d8");gr.addColorStop(.38,"#5d8296");gr.addColorStop(.55,"#c8a06a");gr.addColorStop(1,"#4a3a28");
  g.fillStyle=gr;g.fillRect(12,12,w-24,h-24);
  const glow=g.createRadialGradient(w/2,h*.68,4,w/2,h*.68,w*.75);
  glow.addColorStop(0,"rgba(255,196,110,.95)");glow.addColorStop(1,"rgba(255,160,60,0)");
  g.fillStyle=glow;g.fillRect(12,12,w-24,h-24);
  g.fillStyle="rgba(255,240,214,.92)"; // 蕾絲窗簾
  for(const sx of [12,w-44]){g.beginPath();g.moveTo(sx,12);g.lineTo(sx+32,12);
    for(let y=12;y<=h-12;y+=14)g.lineTo(sx+16+Math.sin(y*.09)*7+(sx<w/2?9:-9),y);
    g.lineTo(sx,h-12);g.closePath();g.fill()}
  g.fillStyle="rgba(255,240,214,.95)";g.fillRect(12,12,w-24,20);
  for(let x=16;x<w-12;x+=11){g.beginPath();g.arc(x,32,6,0,Math.PI);g.fill()}
  g.fillStyle="#3d2a16";
  g.fillRect(w/2-4,10,8,h-20);g.fillRect(10,h/3-4,w-20,7);g.fillRect(10,h*2/3-4,w-20,7);
  g.strokeStyle="rgba(255,226,180,.5)";g.lineWidth=2;g.strokeRect(6,6,w-12,h-12);
  g.globalAlpha=.35;g.fillStyle="#fff";g.beginPath(); // 玻璃反光
  g.moveTo(w*.18,h-14);g.lineTo(w*.52,14);g.lineTo(w*.68,14);g.lineTo(w*.34,h-14);g.closePath();g.fill();g.globalAlpha=1;});

kernel.stainC = kernel.cnv(192,384,(g,w,h)=>{const R=kernel.mulberry(127); // 教堂彩繪玻璃：靈魂之花
  g.fillStyle="#1c2438";g.fillRect(0,0,w,h);
  const cols=["#2e5fa3","#3f7fc4","#7a4fa3","#c44f7a","#2e8a8a","#e8a83c","#f2d06b"];
  for(let j=0;j<12;j++)for(let i=0;i<6;i++){g.globalAlpha=.82;g.fillStyle=cols[(R()*5)|0];
    g.fillRect(i*w/6+2,j*h/12+2,w/6-4,h/12-4)}
  g.globalAlpha=1;
  const cx=w/2,cy=h*.42;
  const halo=g.createRadialGradient(cx,cy,4,cx,cy,86);
  halo.addColorStop(0,"rgba(255,232,170,.95)");halo.addColorStop(.55,"rgba(242,190,90,.55)");halo.addColorStop(1,"rgba(242,190,90,0)");
  g.fillStyle=halo;g.beginPath();g.arc(cx,cy,86,0,7);g.fill();
  g.strokeStyle="#2e6e46";g.lineWidth=6;g.beginPath();g.moveTo(cx,h-16);
  g.quadraticCurveTo(cx-12,h*.72,cx,cy+26);g.stroke();
  for(const s of [-1,1]){g.fillStyle="#3f8a58";g.beginPath();
    g.ellipse(cx+s*30,h*.74,30,11,s*-.55,0,7);g.fill()}
  for(let i=0;i<8;i++){const a=i/8*kernel.TAU; // 白色花瓣
    g.save();g.translate(cx,cy);g.rotate(a);
    const pg=g.createLinearGradient(0,0,0,-62);
    pg.addColorStop(0,"#f2c4d4");pg.addColorStop(1,"#ffffff");
    g.fillStyle=pg;g.beginPath();g.moveTo(0,0);
    g.quadraticCurveTo(17,-26,0,-64);g.quadraticCurveTo(-17,-26,0,0);g.fill();
    g.strokeStyle="rgba(30,34,52,.8)";g.lineWidth=2.4;g.stroke();g.restore()}
  g.fillStyle="#ffd23e";g.beginPath();g.arc(cx,cy,13,0,7);g.fill();
  g.strokeStyle="rgba(30,34,52,.9)";g.lineWidth=3;g.stroke();
  g.strokeStyle="rgba(16,20,32,.95)";g.lineWidth=5;g.strokeRect(2,2,w-4,h-4);
  g.lineWidth=3;g.beginPath();g.moveTo(w/2,0);g.lineTo(w/2,h);g.stroke();});

kernel.doorC = kernel.cnv(192,320,(g,w,h)=>{const R=kernel.mulberry(83);
  g.drawImage(woodCanvas(85,"#6a4a2a","#3a2410","#8a6844",4),0,0,w,h);
  g.strokeStyle="rgba(34,20,8,.9)";g.lineWidth=7;g.strokeRect(16,16,w-32,h*.42);g.strokeRect(16,h*.52,w-32,h*.42);
  g.strokeStyle="rgba(255,220,175,.35)";g.lineWidth=2;g.strokeRect(22,22,w-44,h*.42-12);g.strokeRect(22,h*.52+6,w-44,h*.42-12);
  const cx=w/2,cy=h*.26; // 門上小花窗
  g.fillStyle="#2c1c0c";g.beginPath();g.arc(cx,cy,30,0,7);g.fill();
  g.fillStyle="#f2b64d";g.beginPath();g.arc(cx,cy,25,0,7);g.fill();
  for(let i=0;i<6;i++){const a=i/6*kernel.TAU;g.fillStyle="#fff3da";g.beginPath();
    g.ellipse(cx+Math.cos(a)*13,cy+Math.sin(a)*13,9,5.5,a,0,7);g.fill()}
  g.fillStyle="#c44f7a";g.beginPath();g.arc(cx,cy,6,0,7);g.fill();
  for(const y of [h*.08,h*.92]){g.fillStyle="#33261a";g.fillRect(0,y-7,w*.62,14);
    for(let i=0;i<5;i++){const x=14+i*w*.13;const gr=g.createRadialGradient(x-2,y-2,1,x,y,6);
      gr.addColorStop(0,"#d8c49a");gr.addColorStop(1,"#4a3a24");g.fillStyle=gr;
      g.beginPath();g.arc(x,y,5.4,0,7);g.fill()}}
  const hx=w*.84,hy=h*.52;
  g.strokeStyle="#2c2114";g.lineWidth=6;g.beginPath();g.arc(hx,hy+16,15,0,7);g.stroke();
  g.fillStyle="#57432a";g.beginPath();g.arc(hx,hy,9,0,7);g.fill();});

kernel.canopyC = kernel.cnv(256,256,(g,w,h)=>{const R=kernel.mulberry(137); // 樹冠（中性，頂點色/實例色染色）
  g.fillStyle="#b9beb2";g.fillRect(0,0,w,h);
  for(let i=0;i<3400;i++){const x=R()*w,y=R()*h,s=2.2+R()*5.5,t=R();
    g.globalAlpha=.55+R()*.45;
    g.fillStyle=t>.78?"#eef0e6":t>.5?"#ccd2c2":t>.24?"#a9b29c":"#8b9680";
    g.beginPath();g.ellipse(x,y,s,s*.62,R()*3.2,0,7);g.fill()}
  g.globalAlpha=1;});

kernel.waterC = kernel.cnv(256,256,(g,w,h)=>{const R=kernel.mulberry(139);
  g.fillStyle="#2e6e8e";g.fillRect(0,0,w,h);
  for(let i=0;i<380;i++){const x=R()*w,y=R()*h,l=8+R()*38;
    g.globalAlpha=.1+R()*.5;g.strokeStyle=R()>.4?"#bfe6f2":"#1c4c66";g.lineWidth=.8+R()*2;
    g.beginPath();g.moveTo(x,y);
    g.quadraticCurveTo(x+l/2,y+(R()-.5)*7,x+l,y);g.stroke()}
  g.globalAlpha=1;});

_signWood = null;

kernel.tuftC = kernel.cnv(256,256,(g,w,h)=>{const R=kernel.mulberry(151);
  g.clearRect(0,0,w,h);
  for(let i=0;i<120;i++){const bx=w/2+(R()-.5)*w*.72, hh=h*(.42+R()*.56), lean=(R()-.5)*70+(bx-w/2)*.5;
    const t=R();g.strokeStyle=t>.8?"#9db473":t>.5?"#6d8f4c":t>.22?"#55753c":"#425e30";
    g.lineWidth=2.2+R()*2.2;g.beginPath();g.moveTo(bx,h);
    g.quadraticCurveTo(bx+lean*.25,h-hh*.62,bx+lean,h-hh);g.stroke();
    if(R()>.86){g.fillStyle="#e8dcb0";g.beginPath();g.ellipse(bx+lean,h-hh,3.4,8,lean*.01,0,7);g.fill()}}
});

kernel.petalC = kernel.cnv(64,64,(g,w,h)=>{g.clearRect(0,0,w,h);
  const gr=g.createLinearGradient(0,h,0,0);
  gr.addColorStop(0,"rgba(240,140,175,.95)");gr.addColorStop(1,"rgba(255,225,236,.98)");
  g.fillStyle=gr;g.beginPath();g.moveTo(32,60);
  g.quadraticCurveTo(58,38,44,8);g.quadraticCurveTo(36,16,32,10);
  g.quadraticCurveTo(28,16,20,8);g.quadraticCurveTo(6,38,32,60);g.fill();});

kernel.softC = kernel.cnv(64,64,(g,w,h)=>{const gr=g.createRadialGradient(32,32,1,32,32,31);
  gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(.4,"rgba(255,255,255,.55)");gr.addColorStop(1,"rgba(255,255,255,0)");
  g.fillStyle=gr;g.fillRect(0,0,w,h)});


kernel._mark("textures");
}
