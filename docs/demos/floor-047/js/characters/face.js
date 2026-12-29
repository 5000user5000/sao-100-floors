/**
 * 第 47 層 回憶之丘與繁花之城 — 頭模與臉部
 * 職責：雕塑頭模與貼合曲面的臉部繪製（含眨眼幀）
 * 來源：原單檔 index.html 第 2243–2504 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：CC, TAU, V3, cMix, cShade, clamp, cnv, css, lerp, mulberry, sstep
 * 匯出（kernel 共享）：faceCanvas, facePatchGeo, headDims, headPoint, onHead
 */

let kernel;
let FACE_A, FACE_Y0, FACE_Y1;


/* ---------- 頭模雕塑 ---------- */
function headDims(o){
  if(o.kid)return {rx:.088,ry:.122,rz:.092};
  return o.female?{rx:.085,ry:.117,rz:.092}:{rx:.088,ry:.120,rz:.096}; // Gemini 頭模 RX/RY/RZ
}

function headPoint(u,o){ // u: 單位向量 -> 頭中心為原點的雕塑座標
  const d=kernel.headDims(o),F=o.female;
  let x=u.x*d.rx, y=u.y*d.ry, z=u.z*d.rz;
  const t=kernel.clamp(-u.y,0,1);
  // 臉頰→下顎→尖下巴（女窄男方；後腦少收）
  const jaw=o.kid?.28:F?.44:.27; // 女下顎收尖 0.44
  if(u.y<0)y*=.94;   // 下臉微壓縮（頭長 H≈0.24、chin≈1.56）
  const front=kernel.clamp(u.z*1.4+.55,0,1);
  x*=1-jaw*Math.pow(kernel.sstep(.02,1,t),1.55)*(.45+.55*front);
  x*=1+.075*Math.exp(-Math.pow((u.y+.14)/.26,2))*Math.abs(u.x);         // 顴骨/臉頰
  if(u.y<-.55)z-= ( -u.y-.55)*.02*(u.z>0?.4:1);                          // 下巴下收/後頸
  z+=.006*Math.exp(-Math.pow((u.y-.62)/.3,2))*kernel.clamp(u.z,0,1);            // 額頭
  if(u.z>.05){
    const g=(cx,cy,sx,sy)=>Math.exp(-(Math.pow((u.x-cx)/sx,2)+Math.pow((u.y-cy)/sy,2)));
    z+= (F?.0135:.0165)*g(0,-.30,.15,.19);                               // 鼻尖（依頭深等比，非字面 +0.075）
    z+= .0075*g(0,-.02,.09,.30);                                         // 鼻樑（等比加強）
    z+= .0048*g(0,-.585,.20,.10);                                        // 嘴唇
    z+= .005*g(0,-.86,.22,.14);                                          // 下巴尖
    z+= (F?.0018:.0042)*g(0,.20,.62,.13);                                // 眉骨
    z-= .0032*(g(.42,.03,.24,.20)+g(-.42,.03,.24,.20));                  // 眼窩
    z-= .0026*g(0,-.44,.16,.07);                                         // 人中
  }
  return new kernel.V3(x,y,z);
}

function onHead(a,yu,o,off,C){
  const r=Math.sqrt(Math.max(0,1-yu*yu));
  const u=new kernel.V3(Math.sin(a)*r,yu,Math.cos(a)*r);
  return kernel.headPoint(u,o).add(C).addScaledVector(u,off||0);
}

function faceCanvas(o,closed){
  const F=o.female, old=o.age==="old";
  const W=o.hero?1024:400, H=Math.round(W*1.26); // hero 量測表試點（anime-pilot 方法：量測→生成→截圖比對，只用方法不用模型/參考圖）
  const X=a=>(a/FACE_A*.5+.5)*W, Y=yu=>(FACE_Y0-yu)/(FACE_Y0-FACE_Y1)*H;
  const PX=W/(FACE_A*2), PY=H/(FACE_Y0-FACE_Y1); // px per rad / per unit-y
  const iris=kernel.CC(o.eyes), hairC=kernel.CC(o.hair);
  const browC=old?kernel.cMix(hairC,0x8a8078,.4):kernel.cShade(hairC,-.06,.02);
  const lashC=kernel.cMix(kernel.cShade(hairC,-.16),0x1c1016,.55);
  return kernel.cnv(W,H,(g)=>{
    g.clearRect(0,0,W,H);g.lineCap="round";g.lineJoin="round";
    const soft=(x,y,rx,ry,col)=>{g.save();g.translate(x,y);g.scale(rx,ry);
      const gr=g.createRadialGradient(0,0,0,0,0,1);
      gr.addColorStop(0,col);gr.addColorStop(1,"rgba(0,0,0,0)");
      g.fillStyle=gr;g.beginPath();g.arc(0,0,1,0,7);g.fill();g.restore()};
    const cubic=(p0,p1,p2,p3,t)=>{const u=1-t;return [
      u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0],
      u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]]};
    /* 膚色層次：太陽穴/眼窩/鼻側/下唇陰影 + 額頭鼻樑高光（半透明疊在皮膚上） */
    for(const s of [-1,1]){
      soft(X(s*.86),Y(.34),PX*.30,PY*.34,"rgba(232,178,154,.20)");       // 太陽穴
      soft(X(s*.44),Y(.16),PX*.26,PY*.13,"rgba(232,178,154,.16)");       // 眼窩
      soft(X(s*.62),Y(-.34),PX*.20,PY*.26,"rgba(232,178,154,.13)");      // 臉頰側
      soft(X(s*.30),Y(-.78),PX*.20,PY*.12,"rgba(232,178,154,.15)");       // 下顎
    }
    soft(X(0),Y(.52),PX*.34,PY*.22,"rgba(255,240,226,.34)");             // 額頭光
    if(o.hero){ /* 兩階 toon 有色陰影：臉側硬邊色帶（不用描邊、不加 draw call） */
      for(const s of [-1,1]){g.fillStyle="rgba(196,110,140,.16)";g.beginPath();
        g.ellipse(X(s*.78),Y(-.05),PX*.20,PY*.62,s*.18,0,7);g.fill();
        g.fillStyle="rgba(170,84,124,.13)";g.beginPath();
        g.ellipse(X(s*.88),Y(-.18),PX*.13,PY*.48,s*.18,0,7);g.fill();}}
    soft(X(0),Y(-.72),PX*.13,PY*.07,"rgba(186,116,94,.20)");             // 下唇影
    soft(X(0),Y(-.88),PX*.12,PY*.08,"rgba(255,238,224,.26)");            // 下巴光
    /* 腮紅 */
    if(!old||F)for(const s of [-1,1]){
      const a=o.kid?.42:F?.32:.10; // 女腮紅 0.32
      soft(X(s*.54),Y(-.31),PX*.32,PY*.11,"rgba(244,128,138,"+a+")");
      soft(X(s*.46),Y(-.26),PX*.16,PY*.08,"rgba(250,150,152,"+(a*.8)+")");
      if(F){g.strokeStyle="rgba(232,110,124,.30)";g.lineWidth=W*.006;
        for(let i=0;i<4;i++){const bx=X(s*(.40+i*.075)),by=Y(-.335+i*.012);
          g.beginPath();g.moveTo(bx-PX*.035,by+PY*.02);g.lineTo(bx+PX*.035,by-PY*.025);g.stroke()}}
    }
    /* 眼睛 */
    const eyeA=o.hero?.42:o.kid?.47:F?.44:.42, eyeY=o.kid?-.03:-.10; // 量測表：hero 眼距收窄、競技場距離可讀 // ex≈0.036、ey≈-0.012m（單位換算）
    const eW=(o.hero?.305:o.kid?.29:F?.272:.232)*PX, eH=(o.hero?.195:o.kid?.20:F?.165:old?.112:.135)*PY; // 量測表：hero 眼寬/高放大 // eh 女≈0.037／男≈0.030 全高換算
    for(const s of [-1,1]){
      const cx=X(s*eyeA), cy=Y(eyeY);
      const inner=[cx-s*eW,cy+eH*.14], outer=[cx+s*eW*1.02,cy-eH*.16];
      const u1=[cx-s*eW*.42,cy-eH*1.32], u2=[cx+s*eW*.48,cy-eH*1.30];
      const l1=[cx+s*eW*.4,cy+eH*.92], l2=[cx-s*eW*.45,cy+eH*.86];
      const eyePath=()=>{g.beginPath();g.moveTo(...inner);
        g.bezierCurveTo(...u1,...u2,...outer);
        g.bezierCurveTo(...l1,...l2,...inner);g.closePath()};
      if(closed){
        g.strokeStyle=kernel.css(lashC);g.lineWidth=eH*.17;g.beginPath();
        g.moveTo(inner[0],cy-eH*.05);
        g.bezierCurveTo(cx-s*eW*.4,cy+eH*.55,cx+s*eW*.45,cy+eH*.5,outer[0],cy-eH*.12);g.stroke();
        g.lineWidth=eH*.07;
        for(let i=0;i<4;i++){const t=.2+i*.2,bx=kernel.lerp(inner[0],outer[0],t),by=cy+eH*(.34-Math.abs(t-.5)*.5);
          g.beginPath();g.moveTo(bx,by);g.lineTo(bx+s*eW*.05,by+eH*.2);g.stroke()}
      }else{
        /* 眼白 */
        eyePath();
        const sg=g.createLinearGradient(0,cy-eH,0,cy+eH);
        sg.addColorStop(0,"#c9a8a4");sg.addColorStop(.32,"#f3e6e2");sg.addColorStop(.72,"#fffaf6");sg.addColorStop(1,"#e8c9c2");
        g.fillStyle=sg;g.fill();
        g.save();eyePath();g.clip();
        /* 虹膜 */
        const ix=cx+s*eW*.03, iy=cy+eH*.02, irx=eW*.60, iry=eH*1.06;
        const ig=g.createLinearGradient(0,iy-iry,0,iy+iry);
        ig.addColorStop(0,kernel.css(kernel.cMix(iris,0x0d0a18,.78)));
        ig.addColorStop(.34,kernel.css(kernel.cShade(iris,-.05,.06)));
        ig.addColorStop(.68,kernel.css(kernel.cShade(iris,.10,.10)));
        ig.addColorStop(1,kernel.css(kernel.cMix(kernel.cShade(iris,.24,.08),0xfff2d8,.28)));
        g.fillStyle=ig;g.beginPath();g.ellipse(ix,iy,irx,iry,0,0,7);g.fill();
        /* 虹膜纖維 */
        const R=kernel.mulberry(7000+(s>0?13:7)+(o.seed||0));
        for(let i=0;i<(o.hero?130:72);i++){
          const a=R()*kernel.TAU, r0=.30+R()*.14, r1=.78+R()*.20;
          const light=R()>.42;
          g.strokeStyle=light?kernel.css(kernel.cMix(kernel.cShade(iris,.30,.05),0xffffff,.35),.5+R()*.4)
                             :kernel.css(kernel.cMix(iris,0x100a1c,.7),.45+R()*.4);
          g.lineWidth=W*(.0022+R()*.0035);
          g.beginPath();
          g.moveTo(ix+Math.cos(a)*irx*r0,iy+Math.sin(a)*iry*r0);
          g.quadraticCurveTo(ix+Math.cos(a+.14)*irx*(r0+r1)/2,iy+Math.sin(a+.14)*iry*(r0+r1)/2,
                             ix+Math.cos(a+.05)*irx*r1,iy+Math.sin(a+.05)*iry*r1);
          g.stroke();
        }
        /* 瞳孔周圍亮環 + 下方反光月牙 */
        g.strokeStyle=kernel.css(kernel.cMix(kernel.cShade(iris,.26,.1),0xffe9c4,.45),.85);g.lineWidth=W*.008;
        g.beginPath();g.ellipse(ix,iy,irx*.46,iry*.46,0,0,7);g.stroke();
        soft(ix,iy+iry*.72,irx*.72,iry*.34,"rgba(190,240,255,.74)"); // 下月牙 +35%
        soft(ix,iy+iry*.55,irx*.5,iry*.3,kernel.css(kernel.cShade(iris,.3,.05),.5));
        /* 瞳孔 */
        const pg=g.createRadialGradient(ix,iy,1,ix,iy,irx*.42);
        pg.addColorStop(0,"#070510");pg.addColorStop(.72,"#120c20");pg.addColorStop(1,"rgba(18,12,32,0)");
        g.fillStyle=pg;g.beginPath();g.ellipse(ix,iy,irx*.42,iry*.44,0,0,7);g.fill();
        /* 輪部暗環 */
        g.strokeStyle=kernel.css(kernel.cMix(iris,0x0c0816,.82),.95);g.lineWidth=W*.013;
        g.beginPath();g.ellipse(ix,iy,irx*.97,iry*.97,0,0,7);g.stroke();
        g.strokeStyle=kernel.css(kernel.cMix(iris,0x0c0816,.55),.5);g.lineWidth=W*.02;
        g.beginPath();g.ellipse(ix,iy,irx*.90,iry*.90,0,0,7);g.stroke();
        /* 睫毛投影（上眼瞼壓暗） */
        const sh=g.createLinearGradient(0,cy-eH*1.1,0,cy+eH*.25);
        sh.addColorStop(0,"rgba(24,10,22,.55)"); // 虹膜上暗壓 55%sh.addColorStop(1,"rgba(24,10,22,0)");
        g.fillStyle=sh;g.fillRect(cx-eW*1.2,cy-eH*1.2,eW*2.4,eH*1.5);
        /* 高光：主光點 + 次光點 + 星芒 */
        g.fillStyle="rgba(255,255,255,.98)";
        g.beginPath();g.ellipse(ix-irx*.32,iy-iry*.38,irx*.16,iry*.14,-.4,0,7);g.fill(); // 主高光 0.16ir 左上
        g.fillStyle="rgba(255,255,255,.9)";
        g.beginPath();g.arc(ix+irx*.36,iy+iry*.42,irx*.07,0,7);g.fill(); // 副高光 0.07ir 右下
        g.beginPath();g.arc(ix+irx*.52,iy-iry*.12,irx*.07,0,7);g.fill();
        soft(ix-irx*.34,iy-iry*.40,irx*.5,iry*.36,"rgba(255,255,255,.35)");
        if(o.hero){ /* 星芒高光（shader 眼睛層次） */
          g.strokeStyle="rgba(255,255,255,.95)";g.lineWidth=W*.004;g.lineCap="round";
          const sx=ix-irx*.32,sy=iy-iry*.38,sr=irx*.30;
          g.beginPath();g.moveTo(sx-sr,sy);g.lineTo(sx+sr,sy);g.moveTo(sx,sy-sr);g.lineTo(sx,sy+sr*.8);g.stroke();
          g.fillStyle="rgba(255,214,244,.9)";g.beginPath();g.arc(ix+irx*.18,iy+iry*.62,irx*.055,0,7);g.fill();}
        g.restore();
        /* 淚阜 */
        soft(inner[0]+s*eW*.05,inner[1],eW*.13,eH*.16,"rgba(232,140,150,.65)");
      }
      if(!closed){
        /* 上睫毛（粗細變化的填色形 + 眼尾翼 + 睫毛束） */
        const N=22,top=[],bot=[];
        for(let i=0;i<=N;i++){const t=i/N,p=cubic(inner,u1,u2,outer,t);
          const th=eH*(F?.20:.15)*Math.pow(Math.sin(Math.PI*kernel.clamp(t*.92+.06,0,1)),.75)+eH*.035;
          top.push([p[0],p[1]-th]);bot.push([p[0],p[1]+th*.32]);}
        g.fillStyle=kernel.css(lashC);g.beginPath();
        g.moveTo(inner[0]-s*eW*.04,inner[1]+eH*.05);
        top.forEach(p=>g.lineTo(p[0],p[1]));
        g.lineTo(outer[0]+s*eW*(F?.30:.16),outer[1]-eH*(F?.34:.18));   // 眼尾翼尖
        g.lineTo(outer[0]+s*eW*.06,outer[1]+eH*.10);
        bot.reverse().forEach(p=>g.lineTo(p[0],p[1]));
        g.closePath();g.fill();
        if(F){g.strokeStyle=kernel.css(lashC);
          [[.78,.30],[.88,.38],[.62,.20]].forEach(([t,l])=>{
            const p=cubic(inner,u1,u2,outer,t);
            g.lineWidth=eH*.075;g.beginPath();g.moveTo(p[0],p[1]-eH*.06);
            g.quadraticCurveTo(p[0]+s*eW*.10,p[1]-eH*l*.8,p[0]+s*eW*.20,p[1]-eH*l);g.stroke();});
        }
        /* 下睫毛線 + 小束 */
        g.strokeStyle=kernel.css(kernel.cMix(lashC,0x7a4a44,.35),.82);g.lineWidth=eH*.065;
        g.beginPath();
        for(let i=0;i<=18;i++){const t=.08+i/18*.86,p=cubic(outer,l1,l2,inner,t);
          i?g.lineTo(p[0],p[1]+eH*.03):g.moveTo(p[0],p[1]+eH*.03)}
        g.stroke();
        if(F){g.lineWidth=eH*.05;
          [.3,.5,.7].forEach(t=>{const p=cubic(outer,l1,l2,inner,t);
            g.beginPath();g.moveTo(p[0],p[1]+eH*.04);
            g.lineTo(p[0]+s*eW*.03,p[1]+eH*.20);g.stroke()});}
      }
      /* 雙眼皮褶線 */
      g.strokeStyle="rgba(172,106,92,"+(F?.62:.45)+")";g.lineWidth=W*.0055;
      g.beginPath();
      for(let i=0;i<=18;i++){const t=.06+i/18*.88,p=cubic(inner,u1,u2,outer,t);
        const y=p[1]-eH*(.30+Math.sin(t*Math.PI)*.14);
        i?g.lineTo(p[0],y):g.moveTo(p[0],y)}
      g.stroke();
      if(old){g.strokeStyle="rgba(170,112,94,.5)";g.lineWidth=W*.004;
        for(let k=0;k<2;k++){g.beginPath();
          g.moveTo(cx-s*eW*.7,cy+eH*(1.15+k*.34));
          g.quadraticCurveTo(cx,cy+eH*(1.42+k*.34),cx+s*eW*.75,cy+eH*(1.05+k*.34));g.stroke()}}
      /* 眉毛（填色眉形 + 毛流） */
      const by=Y(F?.295:.265), bw=eW*1.14;
      const bIn=[cx-s*bw*.92,by+PY*.028], bOut=[cx+s*bw*1.06,by+PY*.045];
      const bC1=[cx-s*bw*.3,by-PY*(F?.052:.038)], bC2=[cx+s*bw*.5,by-PY*(F?.058:.042)];
      const N2=20,bt=[],bb=[];
      for(let i=0;i<=N2;i++){const t=i/N2,p=cubic(bIn,bC1,bC2,bOut,t);
        const th=PY*(F?.020:old?.026:.030)*Math.sin(Math.PI*kernel.clamp(t*.9+.08,0,1))+.8;
        bt.push([p[0],p[1]-th]);bb.push([p[0],p[1]+th*.8]);}
      g.fillStyle=kernel.css(browC,F?.88:.95);g.beginPath();
      bt.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));
      bb.reverse().forEach(p=>g.lineTo(p[0],p[1]));g.closePath();g.fill();
      g.strokeStyle=kernel.css(kernel.cShade(browC,-.07),.55);g.lineWidth=W*.0032;
      for(let i=0;i<15;i++){const t=.06+i/15*.88,p=cubic(bIn,bC1,bC2,bOut,t);
        g.beginPath();g.moveTo(p[0],p[1]+PY*.012);
        g.lineTo(p[0]+s*PX*.035,p[1]-PY*.016);g.stroke()}
    }
    /* 鼻：樑高光 + 側影 + 鼻頭 + 鼻翼 */
    g.strokeStyle="rgba(255,242,230,.40)";g.lineWidth=PX*.038;
    g.beginPath();g.moveTo(X(-.012),Y(.05));g.lineTo(X(-.008),Y(-.22));g.stroke();
    soft(X(.075),Y(-.16),PX*.055,PY*.20,"rgba(198,128,102,.34)");
    soft(X(-.085),Y(-.20),PX*.04,PY*.15,"rgba(198,128,102,.18)");
    soft(X(0),Y(-.335),PX*.075,PY*.045,"rgba(206,130,104,.42)");
    soft(X(-.02),Y(-.285),PX*.05,PY*.035,"rgba(255,244,232,.7)");
    g.strokeStyle="rgba(168,98,80,"+(F?.55:.78)+")";g.lineWidth=W*.005;
    for(const s of [-1,1]){g.beginPath();
      g.moveTo(X(s*.045),Y(-.355));
      g.quadraticCurveTo(X(s*.105),Y(-.365),X(s*.115),Y(-.315));g.stroke()}
    if(old){g.strokeStyle="rgba(172,110,92,.55)";g.lineWidth=W*.0045;
      for(const s of [-1,1]){g.beginPath();
        g.moveTo(X(s*.13),Y(-.36));
        g.quadraticCurveTo(X(s*.24),Y(-.48),X(s*.20),Y(-.62));g.stroke()}}
    /* 嘴唇 */
    const mx=X(0), my=Y(-.545), mw=PX*(o.hero?.168:o.kid?.12:F?.152:.138), mh=PY*(F?.046:.034);
    const smile=o.face==="smile"?1:o.face==="kind"?.55:.25;
    const lipC=F?kernel.CC(0xcf7079):kernel.CC(0xb07a70);
    if(o.kid&&smile>0.8){ /* 小孩開口笑 */
      g.fillStyle="#7a3542";g.beginPath();
      g.moveTo(mx-mw,my);g.quadraticCurveTo(mx,my+mh*2.6,mx+mw,my);
      g.quadraticCurveTo(mx,my+mh*.7,mx-mw,my);g.fill();
      g.fillStyle="#e88a92";g.beginPath();g.ellipse(mx,my+mh*1.35,mw*.55,mh*.55,0,0,7);g.fill();
      g.fillStyle="#fff6f0";g.fillRect(mx-mw*.62,my+mh*.12,mw*1.24,mh*.5);
    }else{
      const cY=my-mh*.35*smile;
      /* 下唇 */
      const lg=g.createLinearGradient(0,my-mh,0,my+mh*1.5);
      lg.addColorStop(0,kernel.css(kernel.cShade(lipC,-.04)));lg.addColorStop(.55,kernel.css(kernel.cShade(lipC,.07)));
      lg.addColorStop(1,kernel.css(kernel.cMix(lipC,0xf6cdb2,.45)));
      g.fillStyle=lg;g.beginPath();
      g.moveTo(mx-mw,cY);
      g.quadraticCurveTo(mx-mw*.4,my+mh*1.5,mx,my+mh*1.55);
      g.quadraticCurveTo(mx+mw*.4,my+mh*1.5,mx+mw,cY);
      g.quadraticCurveTo(mx,my+mh*.32,mx-mw,cY);g.fill();
      /* 上唇（唇峰） */
      g.fillStyle=kernel.css(kernel.cShade(lipC,-.055,.03));g.beginPath();
      g.moveTo(mx-mw,cY);
      g.quadraticCurveTo(mx-mw*.55,my-mh*1.05,mx-mw*.20,my-mh*.92);
      g.quadraticCurveTo(mx-mw*.06,my-mh*.62,mx,my-mh*.66);
      g.quadraticCurveTo(mx+mw*.06,my-mh*.62,mx+mw*.20,my-mh*.92);
      g.quadraticCurveTo(mx+mw*.55,my-mh*1.05,mx+mw,cY);
      g.quadraticCurveTo(mx,my+mh*.30,mx-mw,cY);g.fill();
      /* 唇縫 + 嘴角 */
      g.strokeStyle=kernel.css(kernel.cMix(lipC,0x4a1c26,.62),.92);g.lineWidth=W*.006;
      g.beginPath();g.moveTo(mx-mw*1.02,cY-mh*.08*smile);
      g.quadraticCurveTo(mx,my+mh*.34,mx+mw*1.02,cY-mh*.08*smile);g.stroke();
      soft(mx,my+mh*.95,mw*.42,mh*.4,"rgba(255,226,220,.75)");          // 唇光
      g.fillStyle="rgba(255,255,255,.85)";
      g.beginPath();g.ellipse(mx-mw*.16,my+mh*.88,mw*.15,mh*.17,-.25,0,7);g.fill();
    }
    if(old){g.strokeStyle="rgba(172,110,92,.4)";g.lineWidth=W*.0038;
      for(let k=0;k<2;k++){g.beginPath();
        g.moveTo(X(-.3),Y(.46+k*.09));g.quadraticCurveTo(X(0),Y(.50+k*.09),X(.3),Y(.46+k*.09));g.stroke()}}
  });
}

function facePatchGeo(o,C){
  const NA=30,NY=24,P=[],U=[],I=[];
  for(let j=0;j<=NY;j++){
    const yu=kernel.lerp(FACE_Y0,FACE_Y1,j/NY);
    for(let i=0;i<=NA;i++){
      const a=kernel.lerp(-FACE_A,FACE_A,i/NA);
      const p=kernel.onHead(a,yu,o,.0018,C);
      P.push(p.x,p.y,p.z);U.push(i/NA,1-j/NY);
      if(j&&i<NA){const b=(j-1)*(NA+1)+i;I.push(b,b+NA+1,b+1,b+1,b+NA+1,b+NA+2)}
    }
  }
  const g=new kernel.THREE.BufferGeometry();
  g.setAttribute("position",new kernel.THREE.BufferAttribute(new Float32Array(P),3));
  g.setAttribute("uv",new kernel.THREE.BufferAttribute(new Float32Array(U),2));
  g.setIndex(I);g.computeVertexNormals();return g;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.headDims = headDims;
  kernel.headPoint = headPoint;
  kernel.onHead = onHead;
  kernel.faceCanvas = faceCanvas;
  kernel.facePatchGeo = facePatchGeo;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

/* ---------- 臉部繪製（貼合頭模曲面的高解析貼圖，含眨眼幀） ---------- */
FACE_A = 1.04;
FACE_Y0 = .74;
FACE_Y1 = -.96;
}
