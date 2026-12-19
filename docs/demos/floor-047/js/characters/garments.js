/**
 * 第 47 層 回憶之丘與繁花之城 — 服裝紋理
 * 職責：布料、領口、馬甲、外套、裙褶、蕾絲
 * 來源：原單檔 index.html 第 2824–3121 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：TAU, cMix, cShade, cnv, css, lerp, mulberry
 * 匯出（kernel 共享）：TOR_Y0, TOR_Y1, skirtCanvas, torsoCanvas
 */

let kernel;


/* ---------- 服裝紋理（布料/領口/馬甲/外套/裙褶/蕾絲） ---------- */
function fabric(g,W,H,col,R,opts){
  opts=opts||{};
  const gr=g.createLinearGradient(0,0,0,H);
  gr.addColorStop(0,kernel.css(kernel.cShade(col,.035)));gr.addColorStop(.55,kernel.css(col));
  gr.addColorStop(1,kernel.css(kernel.cShade(col,-.045)));
  g.fillStyle=gr;g.fillRect(0,0,W,H);
  g.globalAlpha=.05;
  for(let i=0;i<2600;i++){g.fillStyle=R()>.5?"#ffffff":"#000000";
    g.fillRect(R()*W,R()*H,2.2,1.1)}
  g.globalAlpha=.018;g.strokeStyle="#000";
  for(let x=0;x<W;x+=3){g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke()}
  g.globalAlpha=1;
  if(opts.pattern==="floral"){ // 小碎花織紋
    for(let i=0;i<90;i++){const x=R()*W,y=R()*H,s=3+R()*4;
      g.fillStyle=kernel.css(kernel.cShade(col,.13,.02),.55);
      for(let k=0;k<5;k++){const a=k/5*kernel.TAU;
        g.beginPath();g.ellipse(x+Math.cos(a)*s,y+Math.sin(a)*s,s*.62,s*.4,a,0,7);g.fill()}
      g.fillStyle="rgba(255,220,150,.7)";g.beginPath();g.arc(x,y,s*.34,0,7);g.fill()}
  }else if(opts.pattern==="stripe"){
    g.globalAlpha=.055;g.fillStyle="#fff";
    for(let x=4;x<W;x+=16)g.fillRect(x,0,3,H);
    g.globalAlpha=1;
  }
}

function softShadow(g,x,y,rx,ry,col){
  g.save();g.translate(x,y);g.scale(rx,ry);
  const gr=g.createRadialGradient(0,0,0,0,0,1);
  gr.addColorStop(0,col);gr.addColorStop(1,"rgba(0,0,0,0)");
  g.fillStyle=gr;g.beginPath();g.arc(0,0,1,0,7);g.fill();g.restore();
}

function laceRow(g,pts,s,col){
  g.fillStyle=kernel.css(col,.96);g.strokeStyle=kernel.css(kernel.cShade(col,-.10),.8);g.lineWidth=1.2;
  pts.forEach(([x,y])=>{
    g.beginPath();g.arc(x,y,s,0,7);g.fill();g.stroke();
    g.beginPath();g.arc(x,y,s*.45,0,7);g.stroke();});
}

function brassBtn(g,x,y,r,col){
  const gr=g.createRadialGradient(x-r*.35,y-r*.35,1,x,y,r);
  gr.addColorStop(0,"#fff0c0");gr.addColorStop(.5,kernel.css(col||0xe8b84d));gr.addColorStop(1,"#7a5a1c");
  g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();
  g.strokeStyle="rgba(60,40,10,.7)";g.lineWidth=1;g.stroke();
}

function torsoCanvas(o){
  const W=512,H=512,R=kernel.mulberry(31000+(o.seed||0));
  const A=a=>(.5+a/kernel.TAU)*W, Y=y=>(1-(y-kernel.TOR_Y0)/(kernel.TOR_Y1-kernel.TOR_Y0))*H;
  const F=o.female;
  return kernel.cnv(W,H,(g)=>{
    g.lineCap="round";g.lineJoin="round";
    fabric(g,W,H,o.top,R,{pattern:F&&!o.apron?"floral":o.coat?null:"stripe"});
    const seam=(pts,col,w,dash)=>{g.strokeStyle=col;g.lineWidth=w||2;
      g.setLineDash(dash||[]);g.beginPath();
      pts.forEach((p,i)=>i?g.lineTo(A(p[0]),Y(p[1])):g.moveTo(A(p[0]),Y(p[1])));g.stroke();g.setLineDash([])};
    const dark=kernel.css(kernel.cShade(o.top,-.13,.02),.75), lite=kernel.css(kernel.cShade(o.top,.12),.6);
    /* 共通烘焙 AO：腋下/腰側/下襬 */
    for(const s of [-1,1]){
      softShadow(g,A(s*1.62),Y(.34),34,58,"rgba(20,12,18,.34)");
      softShadow(g,A(s*1.57),Y(.02),26,70,"rgba(20,12,18,.22)");
    }
    if(F){
      for(const s of [-1,1])softShadow(g,A(s*.48),Y(.165),40,20,"rgba(30,14,22,.30)"); // 胸下影
      softShadow(g,A(0),Y(.045),70,16,"rgba(30,14,22,.18)");
      /* 領口皮膚 + 蕾絲邊 */
      const high=o.kid||o.age==="old"||o.apron;
      const neckY=o.hat==="veil"?.32:high?.415:.368;
      const neckPts=[];
      for(let i=0;i<=24;i++){const a=kernel.lerp(-1.15,1.15,i/24);
        neckPts.push([a,neckY+Math.pow(Math.abs(a)/1.15,2.1)*(.465-neckY)
          +(o.hat==="veil"?Math.cos(a*2.6)*.012:0)]);}
      g.beginPath();
      neckPts.forEach((p,i)=>i?g.lineTo(A(p[0]),Y(p[1])):g.moveTo(A(p[0]),Y(p[1])));
      g.lineTo(A(1.15),0);g.lineTo(A(-1.15),0);g.closePath();
      const sg=g.createLinearGradient(0,0,0,Y(neckY));
      sg.addColorStop(0,kernel.css(kernel.cShade(o.skin,-.07)));sg.addColorStop(.55,kernel.css(o.skin));
      sg.addColorStop(1,kernel.css(kernel.cShade(o.skin,.03)));
      g.fillStyle=sg;g.fill();
      softShadow(g,A(0),Y(.44),30,26,"rgba(190,122,98,.4)");            // 下巴影
      for(const s of [-1,1]){
        softShadow(g,A(s*.52),Y(.40),36,12,"rgba(198,132,108,.30)");     // 鎖骨
        g.strokeStyle="rgba(196,130,106,.55)";g.lineWidth=2.4;g.beginPath();
        g.moveTo(A(s*.12),Y(.415));g.quadraticCurveTo(A(s*.5),Y(.395),A(s*.86),Y(.42));g.stroke();
      }
      if(!high)softShadow(g,A(0),Y(.30),9,30,"rgba(196,126,102,.38)");   // 胸口
      /* 領口飾邊 */
      g.strokeStyle=kernel.css(kernel.cShade(o.top,-.10));g.lineWidth=7;g.beginPath();
      neckPts.forEach((p,i)=>i?g.lineTo(A(p[0]),Y(p[1]-.004)):g.moveTo(A(p[0]),Y(p[1]-.004)));g.stroke();
      laceRow(g,neckPts.filter((_,i)=>i%1===0).map(p=>[A(p[0]),Y(p[1]-.012)]),high?5:6.5,o.top2);
      if(high){ /* 小圓領 */
        g.strokeStyle=kernel.css(o.top2);g.lineWidth=9;g.beginPath();
        neckPts.forEach((p,i)=>i?g.lineTo(A(p[0]),Y(p[1]+.006)):g.moveTo(A(p[0]),Y(p[1]+.006)));g.stroke();
      }
      /* 公主線與前中線 */
      for(const s of [-1,1]){
        seam([[s*.86,.40],[s*.72,.28],[s*.66,.16],[s*.72,.02],[s*.80,-.12]],dark,2.2);
        seam([[s*.86,.40],[s*.72,.28],[s*.66,.16],[s*.72,.02],[s*.80,-.12]],"rgba(255,255,255,.35)",1.2,[4,4]);
        seam([[s*2.5,.42],[s*2.62,.2],[s*2.58,-.1]],dark,2);
      }
      if(o.corset){
        /* 皮革馬甲：分片/綁帶/銅眼 */
        const cy0=.185,cy1=-.085;
        g.beginPath();
        for(let i=0;i<=32;i++){const a=kernel.lerp(-Math.PI,Math.PI,i/32);
          const y=cy0-Math.pow(Math.abs(Math.cos(a)),2)*.0+(Math.cos(a)>0?Math.pow(Math.abs(a)/Math.PI,2)*.03-.018*Math.exp(-a*a*3):.02);
          i?g.lineTo(A(a),Y(y)):g.moveTo(A(a),Y(y));}
        g.lineTo(W,Y(cy1));g.lineTo(0,Y(cy1));g.closePath();
        const cg=g.createLinearGradient(0,Y(cy0),0,Y(cy1));
        cg.addColorStop(0,kernel.css(kernel.cShade(o.corset,.06)));cg.addColorStop(.5,kernel.css(o.corset));
        cg.addColorStop(1,kernel.css(kernel.cShade(o.corset,-.07)));
        g.fillStyle=cg;g.fill();
        g.globalAlpha=.08;
        for(let i=0;i<700;i++){g.fillStyle=R()>.5?"#fff":"#000";
          g.fillRect(R()*W,Y(cy0)+R()*(Y(cy1)-Y(cy0)),3,1.4)}
        g.globalAlpha=1;
        for(let i=-6;i<=6;i++){const a=i*.5;
          seam([[a,cy0+.01],[a*1.04,.05],[a*1.08,cy1]],kernel.css(kernel.cShade(o.corset,-.14),.85),2.4);
          seam([[a+.035,cy0],[a*1.04+.035,.05],[a*1.08+.035,cy1]],"rgba(255,224,180,.5)",1.3,[5,4]);}
        g.fillStyle=kernel.css(kernel.cShade(o.corset,-.10));
        g.fillRect(0,Y(cy0+.012),W,5);g.fillRect(0,Y(cy1)-4,W,6);
        /* 前綁帶 */
        g.fillStyle=kernel.css(kernel.cShade(o.corset,-.07));
        g.fillRect(A(-.145),Y(cy0-.01),A(.145)-A(-.145),Y(cy1+.015)-Y(cy0-.01));
        for(let i=0;i<6;i++){const y=kernel.lerp(cy0-.035,cy1+.04,i/5);
          brassBtn(g,A(-.15),Y(y),4.6);brassBtn(g,A(.15),Y(y),4.6);
          if(i<5){const y2=kernel.lerp(cy0-.035,cy1+.04,(i+1)/5);
            g.strokeStyle="#e8c98a";g.lineWidth=3.4;
            g.beginPath();g.moveTo(A(-.15),Y(y));g.lineTo(A(.15),Y(y2));g.stroke();
            g.beginPath();g.moveTo(A(.15),Y(y));g.lineTo(A(-.15),Y(y2));g.stroke();
            g.strokeStyle="rgba(90,60,30,.6)";g.lineWidth=1.2;
            g.beginPath();g.moveTo(A(-.15),Y(y)+2);g.lineTo(A(.15),Y(y2)+2);g.stroke();}}
        brassBtn(g,A(0),Y(cy0+.005),7);
      }else{
        /* 腰封 + 前排釦/蕾絲前襟 */
        const sash=o.sash||o.top2;
        g.fillStyle=kernel.css(sash);g.fillRect(0,Y(.085),W,Y(-.015)-Y(.085));
        g.fillStyle=kernel.css(kernel.cShade(sash,-.10),.9);
        g.fillRect(0,Y(.085),W,4);g.fillRect(0,Y(-.015)-4,W,4);
        for(let x=0;x<W;x+=9){g.fillStyle="rgba(0,0,0,.07)";g.fillRect(x,Y(.085),3,Y(-.015)-Y(.085))}
        if(!o.apron){
          g.fillStyle=kernel.css(o.top2,.92);
          g.beginPath();g.moveTo(A(-.20),Y(neckY-.01));g.lineTo(A(.20),Y(neckY-.01));
          g.lineTo(A(.13),Y(.085));g.lineTo(A(-.13),Y(.085));g.closePath();g.fill();
          laceRow(g,Array.from({length:9},(_,i)=>[A(-.19+i*.008),Y(kernel.lerp(neckY-.02,.10,i/8))]),5,o.top2);
          laceRow(g,Array.from({length:9},(_,i)=>[A(.19-i*.008),Y(kernel.lerp(neckY-.02,.10,i/8))]),5,o.top2);
          for(let i=0;i<4;i++)brassBtn(g,A(0),Y(kernel.lerp(neckY-.05,.13,i/3)),5,0xf0d8a8);
        }
      }
      if(o.apron){
        /* 圍裙胸擋 + 肩帶 + 蕾絲 */
        g.fillStyle="#f8f2e4";
        for(const s of [-1,1]){g.beginPath();
          g.moveTo(A(s*.34),Y(.30));g.lineTo(A(s*.52),Y(.30));
          g.lineTo(A(s*.78),Y(.47));g.lineTo(A(s*.55),Y(.47));g.closePath();g.fill();}
        const ag=g.createLinearGradient(0,Y(.34),0,Y(-.1));
        ag.addColorStop(0,"#fffaf0");ag.addColorStop(1,"#e6dbc6");
        g.fillStyle=ag;g.beginPath();
        g.moveTo(A(-.52),Y(.335));g.quadraticCurveTo(A(0),Y(.365),A(.52),Y(.335));
        g.lineTo(A(.78),Y(-.12));g.lineTo(A(-.78),Y(-.12));g.closePath();g.fill();
        g.strokeStyle="rgba(160,140,110,.65)";g.lineWidth=2;g.stroke();
        laceRow(g,Array.from({length:13},(_,i)=>{
          const a=kernel.lerp(-.52,.52,i/12);return [A(a),Y(.345+Math.cos(a*2)*.012)]}),6,0xffffff);
        for(const s of [-1,1])softShadow(g,A(s*.48),Y(.16),34,18,"rgba(150,120,95,.25)");
        g.strokeStyle="rgba(170,148,118,.7)";g.lineWidth=2;
        g.strokeRect(A(-.20),Y(.20),A(.20)-A(-.20),Y(.10)-Y(.20));
        g.fillStyle=kernel.css(o.ribbon||0xe86a7a);
        g.beginPath();g.ellipse(A(0),Y(.155),9,6,0,0,7);g.fill();
      }
    }else if(o.coat){
      /* 主角長外套：內襯 V / 銀飾條 / 雙排釦 / 胸帶 / 徽章 */
      g.fillStyle=kernel.css(o.top2);g.beginPath();
      g.moveTo(A(-.42),Y(.47));g.lineTo(A(.42),Y(.47));g.lineTo(A(.07),Y(.16));
      g.lineTo(A(-.07),Y(.16));g.closePath();g.fill();
      g.globalAlpha=.12;g.fillStyle="#5a6e7a";
      for(let x=A(-.4);x<A(.4);x+=5)g.fillRect(x,0,1.6,Y(.16));
      g.globalAlpha=1;
      softShadow(g,A(0),Y(.42),26,30,"rgba(30,40,55,.4)");
      for(const s of [-1,1]){
        /* 翻領 */
        g.fillStyle=kernel.css(kernel.cShade(o.top,.07,.02));g.beginPath();
        g.moveTo(A(s*.10),Y(.475));g.lineTo(A(s*.62),Y(.44));g.lineTo(A(s*.52),Y(.30));
        g.lineTo(A(s*.16),Y(.20));g.lineTo(A(s*.07),Y(.16));g.closePath();g.fill();
        g.strokeStyle="#c8d8e4";g.lineWidth=3.4;g.beginPath();
        g.moveTo(A(s*.62),Y(.44));g.lineTo(A(s*.52),Y(.30));g.lineTo(A(s*.10),Y(.17));
        g.lineTo(A(s*.13),Y(-.14));g.stroke();
        g.strokeStyle="rgba(140,175,200,.65)";g.lineWidth=1.6;g.beginPath();
        g.moveTo(A(s*.70),Y(.435));g.lineTo(A(s*.60),Y(.30));g.lineTo(A(s*.20),Y(.16));
        g.lineTo(A(s*.22),Y(-.14));g.stroke();
        seam([[s*1.05,.42],[s*.98,.2],[s*1.02,-.12]],dark,2.4);
        /* 胸前口袋 + 肩章影 */
        g.fillStyle=kernel.css(kernel.cShade(o.top,-.05));g.fillRect(A(s*.58),Y(.265),A(s*.92)-A(s*.58),16);
        g.strokeStyle="rgba(200,216,228,.7)";g.lineWidth=1.6;
        g.strokeRect(A(s*.58),Y(.265),A(s*.92)-A(s*.58),16);
        for(let i=0;i<4;i++)brassBtn(g,A(s*.30),Y(.13-i*.075),6,0xd8e2ea);
      }
      /* 斜胸帶 + 花信徽章 */
      g.save();g.translate(A(0),Y(.24));g.rotate(-.62);
      g.fillStyle="#3a2a1c";g.fillRect(-150,-13,300,26);
      g.fillStyle="#54402a";g.fillRect(-150,-13,300,6);
      g.strokeStyle="rgba(255,220,170,.55)";g.lineWidth=1.4;g.setLineDash([5,4]);
      g.beginPath();g.moveTo(-150,-8);g.lineTo(150,-8);g.stroke();
      g.beginPath();g.moveTo(-150,8);g.lineTo(150,8);g.stroke();g.setLineDash([]);
      g.fillStyle="#c9a04d";g.fillRect(28,-16,30,32);
      g.fillStyle="#2c2118";g.fillRect(34,-10,18,20);
      g.restore();
      const gx=A(-.72),gy=Y(.335);
      g.fillStyle="#c9a04d";g.beginPath();
      for(let i=0;i<6;i++){const a=i/6*kernel.TAU;
        i?g.lineTo(gx+Math.cos(a)*13,gy+Math.sin(a)*13):g.moveTo(gx+13,gy)}
      g.closePath();g.fill();
      const gg2=g.createRadialGradient(gx-3,gy-3,1,gx,gy,10);
      gg2.addColorStop(0,"#c8fff2");gg2.addColorStop(.5,"#2e8a7a");gg2.addColorStop(1,"#144a42");
      g.fillStyle=gg2;g.beginPath();g.arc(gx,gy,9,0,7);g.fill();
      /* 腰帶 */
      g.fillStyle="#33261a";g.fillRect(0,Y(.035),W,Y(-.045)-Y(.035));
      g.fillStyle="#4a3826";g.fillRect(0,Y(.035),W,6);
      g.strokeStyle="rgba(255,220,170,.5)";g.setLineDash([5,4]);g.lineWidth=1.4;
      g.beginPath();g.moveTo(0,Y(.022));g.lineTo(W,Y(.022));g.stroke();
      g.beginPath();g.moveTo(0,Y(-.032));g.lineTo(W,Y(-.032));g.stroke();g.setLineDash([]);
      g.fillStyle="#c9a04d";g.fillRect(A(0)-20,Y(.028),40,Y(-.038)-Y(.028));
      g.fillStyle="#241a12";g.fillRect(A(0)-13,Y(.016),26,Y(-.026)-Y(.016));
      for(const s of [-1,1]){g.fillStyle="#3d2d1e";
        g.fillRect(A(s*1.05)-16,Y(.02),32,Y(-.10)-Y(.02));
        g.fillStyle="#54402a";g.fillRect(A(s*1.05)-16,Y(.02),32,14);
        brassBtn(g,A(s*1.05),Y(-.005),5);}
    }else if(o.vest){
      /* 襯衫 + 背心/西裝 */
      const suit=!!o.bow;
      g.fillStyle=kernel.css(o.top2);g.beginPath();               // 內襯
      g.moveTo(A(-.46),Y(.48));g.lineTo(A(.46),Y(.48));
      g.lineTo(A(suit?.16:.10),Y(suit?-.1:.10));g.lineTo(A(suit?-.16:-.10),Y(suit?-.1:.10));
      g.closePath();g.fill();
      if(suit)for(let i=0;i<3;i++)brassBtn(g,A(0),Y(.24-i*.09),4,0xd8d2c4);
      for(const s of [-1,1]){
        g.fillStyle=kernel.css(o.vest);g.beginPath();
        g.moveTo(A(s*.10),Y(.48));
        g.lineTo(A(s*Math.PI),Y(.48));g.lineTo(A(s*Math.PI),Y(-.14));
        g.lineTo(A(s*.14),Y(-.14));
        g.lineTo(A(s*(suit?.20:.14)),Y(.08));
        g.quadraticCurveTo(A(s*.55),Y(.30),A(s*.10),Y(.48));
        g.closePath();g.fill();
        g.globalAlpha=.07;g.fillStyle="#fff";
        for(let i=0;i<160;i++)g.fillRect(A(s*R()*3),R()*H,2.4,1.2);
        g.globalAlpha=1;
        /* 翻領 */
        g.fillStyle=kernel.css(kernel.cShade(o.vest,.08));g.beginPath();
        g.moveTo(A(s*.12),Y(.475));g.lineTo(A(s*.66),Y(.43));g.lineTo(A(s*.50),Y(.28));
        g.lineTo(A(s*.18),Y(.12));g.closePath();g.fill();
        g.strokeStyle=kernel.css(kernel.cShade(o.vest,-.14),.9);g.lineWidth=2.4;g.beginPath();
        g.moveTo(A(s*.66),Y(.43));g.lineTo(A(s*.50),Y(.28));g.lineTo(A(s*.16),Y(.06));
        g.lineTo(A(s*.14),Y(-.14));g.stroke();
        g.fillStyle=kernel.css(kernel.cShade(o.vest,-.06));
        g.fillRect(Math.min(A(s*.55),A(s*.95)),Y(.02),Math.abs(A(s*.95)-A(s*.55)),13);
        if(suit){g.fillStyle="#e86a7a";
          g.beginPath();g.moveTo(A(s*.62),Y(.30));g.lineTo(A(s*.78),Y(.335));
          g.lineTo(A(s*.84),Y(.30));g.closePath();if(s<0)g.fill();}
        seam([[s*1.15,.42],[s*1.08,.15],[s*1.12,-.12]],kernel.css(kernel.cShade(o.vest,-.13),.8),2.2);
      }
      for(let i=0;i<4;i++)brassBtn(g,A(.17),Y(.05-i*.055),5.2,suit?0x8a8a96:0xe8b84d);
      /* 襯衫領 */
      for(const s of [-1,1]){g.fillStyle=kernel.css(kernel.cShade(o.top2,.04));g.beginPath();
        g.moveTo(A(0),Y(.425));g.lineTo(A(s*.34),Y(.48));g.lineTo(A(s*.46),Y(.44));
        g.lineTo(A(s*.14),Y(.385));g.closePath();g.fill();
        g.strokeStyle="rgba(120,110,95,.6)";g.lineWidth=1.6;g.stroke();}
      if(!suit){g.fillStyle="#4a3626";g.fillRect(0,Y(-.045),W,Y(-.115)-Y(-.045));
        g.fillStyle="#c9a04d";g.fillRect(A(0)-15,Y(-.052),30,Y(-.108)-Y(-.052));
        g.fillStyle="#2c2118";g.fillRect(A(0)-9,Y(-.062),18,Y(-.098)-Y(-.062));}
    }else{
      /* 長袍（司儀）：金邊前襟 + 聖帶 */
      for(const s of [-1,1]){
        g.fillStyle=kernel.css(o.scarf||0x7a2e44);
        g.fillRect(Math.min(A(s*.22),A(s*.58)),0,Math.abs(A(s*.58)-A(s*.22)),H);
        g.fillStyle=kernel.css(o.top2);
        g.fillRect(A(s*.22)-2,0,4,H);g.fillRect(A(s*.58)-2,0,4,H);
        g.fillStyle=kernel.css(o.top2,.9);
        for(let y=.38;y>-.12;y-=.085){const x=A(s*.40),yy=Y(y);
          g.beginPath();
          for(let k=0;k<5;k++){const a=k/5*kernel.TAU;
            g.ellipse(x+Math.cos(a)*7,yy+Math.sin(a)*7,5,3.4,a,0,7)}
          g.fill();g.beginPath();g.arc(x,yy,3.4,0,7);g.fill();}
        seam([[s*1.1,.42],[s*1.04,.1],[s*1.08,-.14]],dark,2.2);
      }
      g.strokeStyle=kernel.css(o.top2);g.lineWidth=4;
      g.beginPath();g.moveTo(A(0),Y(.44));g.lineTo(A(0),H);g.stroke();
      for(let i=0;i<5;i++)brassBtn(g,A(0),Y(.36-i*.1),5);
      g.fillStyle=kernel.css(o.top2);g.fillRect(0,Y(.02),W,10);
    }
    /* 布褶軟影 */
    g.globalAlpha=.10;g.strokeStyle="#1c1016";
    for(let i=0;i<26;i++){const a=(R()-.5)*6.0,y0=.3-R()*.2;
      g.lineWidth=2+R()*4;g.beginPath();g.moveTo(A(a),Y(y0));
      g.quadraticCurveTo(A(a+.06),Y(y0-.18),A(a+.02),Y(y0-.38));g.stroke()}
    g.globalAlpha=.08;g.strokeStyle="#fff";
    for(let i=0;i<20;i++){const a=(R()-.5)*6.0,y0=.32-R()*.2;
      g.lineWidth=2+R()*3;g.beginPath();g.moveTo(A(a),Y(y0));
      g.quadraticCurveTo(A(a-.05),Y(y0-.16),A(a),Y(y0-.34));g.stroke()}
    g.globalAlpha=1;
  });
}

function skirtCanvas(o){
  const W=512,H=400,R=kernel.mulberry(41000+(o.seed||0));
  const col=(o.coat||o.robe)?o.top:(o.skirt||o.bottom);
  const A=a=>(.5+a/kernel.TAU)*W;
  const TOP=0, HEM=H*.855;   // 下方 14.5% 留給襯裙蕾絲
  return kernel.cnv(W,H,(g)=>{
    g.lineCap="round";
    fabric(g,W,H,col,R,{pattern:(o.coat||o.robe)?null:"floral"});
    /* 裙褶陰影（與幾何 14 褶對齊） */
    for(let x=0;x<W;x++){
      const a=(x/W-.5)*kernel.TAU;
      const ph=.5+.5*Math.sin(a*14);
      const gr=g.createLinearGradient(0,TOP,0,HEM);
      gr.addColorStop(0,"rgba(18,10,20,"+(.42-.2*ph)+")");
      gr.addColorStop(.35,"rgba(18,10,20,"+(.34*(1-ph))+")");
      gr.addColorStop(1,"rgba(18,10,20,"+(.26*(1-ph))+")");
      g.fillStyle=gr;g.fillRect(x,TOP,1,HEM-TOP);
      if(ph>.86){g.fillStyle="rgba(255,255,255,"+(o.hat==="veil"?.30:.13)+")";
        g.fillRect(x,TOP+30,1,HEM-TOP-30)}
    }
    const shade=g.createLinearGradient(0,TOP,0,HEM);
    shade.addColorStop(0,"rgba(15,8,18,.38)");shade.addColorStop(.22,"rgba(15,8,18,0)");
    shade.addColorStop(.82,"rgba(255,255,255,.05)");shade.addColorStop(1,"rgba(15,8,18,.14)");
    g.fillStyle=shade;g.fillRect(0,TOP,W,HEM-TOP);
    if(o.coat||o.robe){
      g.strokeStyle=o.robe?kernel.css(o.top2):"#c8d8e4";g.lineWidth=4;
      g.beginPath();g.moveTo(0,HEM-14);g.lineTo(W,HEM-14);g.stroke();
      g.strokeStyle="rgba(140,175,200,.6)";g.lineWidth=2;
      g.beginPath();g.moveTo(0,HEM-26);g.lineTo(W,HEM-26);g.stroke();
      for(let i=0;i<8;i++){const x=(i+.5)/8*W;
        g.strokeStyle="rgba(10,16,26,.65)";g.lineWidth=3;
        g.beginPath();g.moveTo(x,10);g.lineTo(x+8,HEM-8);g.stroke()}
    }else{
      /* 裙襬飾帶 + 蕾絲 + 刺繡花 */
      g.fillStyle=kernel.css(o.top2,.95);g.fillRect(0,HEM-34,W,14); // 下擺滾邊 ≈0.014m 換算
      g.fillStyle=kernel.css(kernel.cShade(col,-.08));g.fillRect(0,HEM-38,W,4);
      laceRow(g,Array.from({length:42},(_,i)=>[(i+.5)/42*W,HEM-12]),7.5,o.top2);
      laceRow(g,Array.from({length:42},(_,i)=>[i/42*W,HEM-2]),6,o.top2);
      for(let i=0;i<21;i++){const x=(i+.5)/21*W,y=HEM-58+((i*13)%3)*7;
        g.fillStyle=kernel.css(kernel.cMix(col,0xffffff,.55),.9);
        for(let k=0;k<5;k++){const a=k/5*kernel.TAU;
          g.beginPath();g.ellipse(x+Math.cos(a)*7,y+Math.sin(a)*7,5.4,3.6,a,0,7);g.fill()}
        g.fillStyle="#f2c94c";g.beginPath();g.arc(x,y,3.6,0,7);g.fill();
        g.strokeStyle="rgba(90,125,80,.75)";g.lineWidth=2;
        g.beginPath();g.moveTo(x-12,y+10);g.quadraticCurveTo(x,y+16,x+12,y+10);g.stroke();}
      if(o.apron){
        /* 圍裙前片 */
        const ag=g.createLinearGradient(0,0,0,HEM);
        ag.addColorStop(0,"#fffaf0");ag.addColorStop(1,"#e2d5bd");
        g.fillStyle=ag;g.beginPath();
        g.moveTo(A(-.80),6);g.lineTo(A(.80),6);
        g.lineTo(A(1.02),HEM-46);g.quadraticCurveTo(A(0),HEM-18,A(-1.02),HEM-46);
        g.closePath();g.fill();
        for(let x=A(-1.02);x<A(1.02);x++){                     // 圍裙自己的柔褶
          const a=(x/W-.5)*kernel.TAU, ph=.5+.5*Math.sin(a*14);
          g.fillStyle="rgba(150,125,95,"+(.20*(1-ph))+")";g.fillRect(x,6,1,HEM-40);}
        g.strokeStyle="rgba(160,140,110,.7)";g.lineWidth=2.4;g.beginPath();
        g.moveTo(A(-.80),6);g.lineTo(A(-1.02),HEM-46);
        g.quadraticCurveTo(A(0),HEM-18,A(1.02),HEM-46);g.lineTo(A(.80),6);g.stroke();
        laceRow(g,Array.from({length:17},(_,i)=>{
          const a=kernel.lerp(-1.0,1.0,i/16);return [A(a),HEM-34+Math.pow(Math.abs(a),2)*14]}),7,0xffffff);
        g.strokeStyle="rgba(170,148,118,.8)";g.lineWidth=2.2;
        g.strokeRect(A(-.34),HEM*.42,A(.34)-A(-.34),HEM*.20);
        g.beginPath();g.moveTo(A(0),HEM*.42);g.lineTo(A(0),HEM*.62);g.stroke();
        g.fillStyle=kernel.css(o.ribbon||0xe86a7a);
        g.beginPath();g.ellipse(A(-.17),HEM*.47,10,7,-.4,0,7);g.fill();
      }
    }
    /* 襯裙蕾絲帶（v 0~.145） */
    g.fillStyle=(o.coat||o.robe)?kernel.css(kernel.cShade(col,-.06)):"#f6eedd";
    g.fillRect(0,HEM,W,H-HEM);
    if(!o.coat&&!o.robe){
      for(let x=0;x<W;x++){const a=(x/W-.5)*kernel.TAU,ph=.5+.5*Math.sin(a*18);
        g.fillStyle="rgba(170,145,120,"+(.26*(1-ph))+")";g.fillRect(x,HEM,1,H-HEM)}
      laceRow(g,Array.from({length:46},(_,i)=>[(i+.5)/46*W,H-10]),8,0xffffff);
      laceRow(g,Array.from({length:46},(_,i)=>[i/46*W,H-30]),6,0xffffff);
    }
  });
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.torsoCanvas = torsoCanvas;
  kernel.skirtCanvas = skirtCanvas;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

kernel.TOR_Y0 = -.16;
kernel.TOR_Y1 = .48;
}
