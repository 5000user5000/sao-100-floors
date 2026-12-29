/**
 * 第 56 層 帕尼村與巨樹古道 — 服裝
 * 職責：胸甲、罩袍、圍裙、長大衣等彩繪服裝與手腳靴
 * 來源：原單檔 index.html 第 3476–3825 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：BRASS, CAP, CREAM, K, LEATHER, RB, SILVER, SKIN, SPH, STEELD, TAU, TOR, clamp, cnv, css, lerp, mixC, mulberry, ringsGeo, shadeC, softBlob, tex
 * 匯出（kernel 共享）：bootInto, garbMat, handInto, loft
 */

let kernel;
let _garbCache;



/* loft with v mapped from height, so painted garments line up */
function loft(rings,seg,opt){
  const ys=rings.map(r=>r.y),mn=Math.min.apply(null,ys),mx=Math.max.apply(null,ys);
  rings.forEach(r=>{if(r.v==null)r.v=(r.y-mn)/Math.max(.001,mx-mn)});
  return kernel.ringsGeo(rings,seg,opt);
}

function weaveOver(g,W,H,R,a){
  for(let y=0;y<H;y+=3){g.fillStyle="rgba(20,16,12,"+(a||.05)+")";g.fillRect(0,y,W,1)}
  for(let x=0;x<W;x+=3){g.fillStyle="rgba(255,250,240,"+((a||.05)*.7)+")";g.fillRect(x,0,1,H)}
  for(let i=0;i<1400;i++){g.globalAlpha=.03+R()*.07;g.fillStyle=R()>.5?"#14100c":"#fff6e8";
    g.fillRect(R()*W,R()*H,2+R()*6,1.2)}
  g.globalAlpha=1;
}

function foldShade(g,W,H,y0,y1,n,amp,R){
  for(let i=0;i<n;i++){
    const x=(i+.5)/n*W+(R()-.5)*10,w=W/n*.62;
    let gr=g.createLinearGradient(x-w/2,0,x+w/2,0);
    gr.addColorStop(0,"rgba(12,9,7,0)");gr.addColorStop(.5,"rgba(12,9,7,"+amp+")");
    gr.addColorStop(1,"rgba(12,9,7,0)");
    g.fillStyle=gr;g.fillRect(x-w/2,y0,w,y1-y0);
    gr=g.createLinearGradient(x,0,x+w*.7,0);
    gr.addColorStop(0,"rgba(255,246,230,"+(amp*.55)+")");gr.addColorStop(1,"rgba(255,246,230,0)");
    g.fillStyle=gr;g.fillRect(x,y0,w*.7,y1-y0);
  }
}

function emblem(g,x,y,s,col,accent){
  g.save();g.translate(x,y);g.scale(s,s);
  g.strokeStyle=kernel.css(col,.95);g.lineWidth=3.4;
  g.beginPath();g.arc(0,0,44,0,7);g.stroke();
  g.lineWidth=1.6;g.beginPath();g.arc(0,0,37,0,7);g.stroke();
  g.fillStyle=kernel.css(col,.96);
  g.beginPath();g.moveTo(0,-34);g.lineTo(6,4);g.lineTo(0,32);g.lineTo(-6,4);g.closePath();g.fill();
  g.fillRect(-26,0,52,4.4);
  [-1,1].forEach(q=>{g.beginPath();                       // wing sweeps
    g.moveTo(q*6,-4);g.quadraticCurveTo(q*26,-22,q*36,-26);
    g.quadraticCurveTo(q*24,-10,q*30,-4);g.quadraticCurveTo(q*16,-6,q*6,4);
    g.closePath();g.fill()});
  g.fillStyle=kernel.css(accent||0x3fd2dd);
  g.beginPath();g.moveTo(0,-8);g.lineTo(8,2);g.lineTo(0,14);g.lineTo(-8,2);g.closePath();g.fill();
  g.restore();
}

/* ── painted torso garment ── u .5 is the chest, 0/1 the back seam.
   Seams, plackets, buttons, lacing, plate engraving and emblems are drawn
   where a tailor or armourer would put them, then geometry adds the rest. */
function torsoCanvas(o,style){
  const W=640,H=400,R=kernel.mulberry((o.seed||7)*613+3);
  const coat=o.coat||0x4a4238,trim=o.trim||0xc8a468;
  return kernel.cnv(W,H,g=>{
    const CX=W/2;
    if(style==="cuirass"){
      const gr=g.createLinearGradient(0,0,0,H);
      gr.addColorStop(0,"#d5dde5");gr.addColorStop(.4,"#aeb9c4");
      gr.addColorStop(.78,"#8d99a5");gr.addColorStop(1,"#6e7a86");
      g.fillStyle=gr;g.fillRect(0,0,W,H);
      for(let i=0;i<2400;i++){g.globalAlpha=.04+R()*.1;g.fillStyle=R()>.5?"#ffffff":"#5d6873";
        g.fillRect(R()*W,R()*H,1.2,5+R()*30)}
      g.globalAlpha=1;
      // teal coat showing at the sides and under the arms
      [W*.25,W*.75].forEach(x=>{const b=g.createLinearGradient(x-58,0,x+58,0);
        b.addColorStop(0,"rgba(26,44,50,0)");b.addColorStop(.5,"rgba(26,44,50,.96)");
        b.addColorStop(1,"rgba(26,44,50,0)");g.fillStyle=b;g.fillRect(x-58,26,116,H-26)});
      // breastplate: shaped plate, pectoral curves, central ridge, brass edge
      function plate(cx,front){
        g.save();g.translate(cx,0);
        const pg=g.createLinearGradient(-120,0,120,0);
        pg.addColorStop(0,"#7c8894");pg.addColorStop(.28,"#c2ccd6");pg.addColorStop(.5,"#e2e9f0");
        pg.addColorStop(.74,"#b4bfca");pg.addColorStop(1,"#76828e");
        g.fillStyle=pg;g.beginPath();
        g.moveTo(-58,16);g.quadraticCurveTo(0,44,58,16);
        g.bezierCurveTo(112,34,124,90,116,160);
        g.bezierCurveTo(110,250,84,330,40,H-8);
        g.lineTo(-40,H-8);
        g.bezierCurveTo(-84,330,-110,250,-116,160);
        g.bezierCurveTo(-124,90,-112,34,-58,16);
        g.closePath();g.fill();
        g.strokeStyle="#c9a25e";g.lineWidth=5;g.stroke();
        g.strokeStyle="rgba(70,80,92,.65)";g.lineWidth=2;
        g.beginPath();
        g.moveTo(-50,30);g.quadraticCurveTo(0,56,50,30);
        g.bezierCurveTo(100,48,110,98,103,162);g.bezierCurveTo(97,244,74,318,36,H-22);
        g.lineTo(-36,H-22);g.bezierCurveTo(-74,318,-97,244,-103,162);
        g.bezierCurveTo(-110,98,-100,48,-50,30);g.closePath();g.stroke();
        if(front){
          [-1,1].forEach(s=>{                              // pectoral shading
            kernel.softBlob(g,s*52,128,58,66,0xffffff,.34);
            g.strokeStyle="rgba(84,96,108,.55)";g.lineWidth=3.4;g.lineCap="round";
            g.beginPath();g.moveTo(s*8,178);
            g.quadraticCurveTo(s*58,202,s*98,158);g.stroke();
            g.strokeStyle="rgba(201,162,94,.8)";g.lineWidth=2.2;
            g.beginPath();g.moveTo(s*12,66);
            g.quadraticCurveTo(s*62,52,s*96,88);g.stroke();
            for(let i=0;i<4;i++){g.strokeStyle="rgba(90,102,114,.4)";g.lineWidth=2;
              g.beginPath();g.moveTo(s*(18+i*6),236+i*30);
              g.quadraticCurveTo(s*62,248+i*30,s*92,226+i*28);g.stroke()}
          });
          const rg=g.createLinearGradient(-9,0,9,0);      // central ridge
          rg.addColorStop(0,"rgba(90,102,114,0)");rg.addColorStop(.42,"rgba(255,255,255,.85)");
          rg.addColorStop(.55,"rgba(120,132,144,.6)");rg.addColorStop(1,"rgba(90,102,114,0)");
          g.fillStyle=rg;g.fillRect(-9,44,18,H-60);
          emblem(g,0,128,.92,0xc9a25e,0x2fb8c9);
        }else{
          g.strokeStyle="rgba(84,96,108,.6)";g.lineWidth=3.4;g.lineCap="round";
          g.beginPath();g.moveTo(0,40);g.lineTo(0,H-24);g.stroke();
          [-1,1].forEach(s=>{g.beginPath();g.moveTo(s*10,90);
            g.quadraticCurveTo(s*66,110,s*92,180);g.stroke()});
        }
        // rivets along the brass edge
        for(let i=0;i<15;i++){const t=i/14,a=kernel.lerp(-1.15,1.15,t);
          const x=Math.sin(a)*112,y=196-Math.cos(a)*158+ (Math.abs(a)>.9?60:0);
          g.fillStyle="#e8cf96";g.beginPath();g.arc(x,kernel.clamp(y,34,H-30),3.6,0,7);g.fill();
          g.fillStyle="rgba(90,70,40,.7)";g.beginPath();g.arc(x+1,kernel.clamp(y,34,H-30)+1.4,1.6,0,7);g.fill()}
        g.restore();
      }
      plate(CX,true);plate(0,false);plate(W,false);
      for(let i=0;i<70;i++){g.strokeStyle=R()>.4?"rgba(255,255,255,.5)":"rgba(80,92,104,.42)";
        g.lineWidth=.8+R();const x=R()*W,y=R()*H,a=R()*kernel.TAU,l=6+R()*40;
        g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke()}
      return;
    }
    /* cloth garments */
    const base=style==="tabard"?0x8d99a5:coat;
    const gr=g.createLinearGradient(0,0,0,H);
    gr.addColorStop(0,kernel.css(kernel.mixC(base,0xffffff,.13)));
    gr.addColorStop(.5,kernel.css(base));
    gr.addColorStop(1,kernel.css(kernel.shadeC(base,.74)));
    g.fillStyle=gr;g.fillRect(0,0,W,H);
    if(style==="tabard"){                                  // mail at the sides
      g.fillStyle="#4c545c";g.fillRect(0,0,W,H);
      const r=6.4;
      for(let row=0;row<H/(r*1.15)+1;row++)for(let col=-1;col<W/(r*1.6)+1;col++){
        const x=col*r*1.6+(row%2?r*.8:0),y=row*r*1.15;
        g.lineWidth=2.8;g.strokeStyle="#272d33";g.beginPath();g.arc(x,y+1.2,r,0,7);g.stroke();
        g.strokeStyle="#c3ccd6";g.lineWidth=2.4;g.beginPath();g.arc(x,y,r,0,7);g.stroke()}
      const tab=o.coat||0x24466b;
      [CX,0,W].forEach((cx,i)=>{
        g.save();g.translate(cx,0);
        const tg=g.createLinearGradient(-92,0,92,0);
        tg.addColorStop(0,kernel.css(kernel.shadeC(tab,.62)));tg.addColorStop(.5,kernel.css(kernel.mixC(tab,0xffffff,.10)));
        tg.addColorStop(1,kernel.css(kernel.shadeC(tab,.62)));
        g.fillStyle=tg;g.beginPath();
        g.moveTo(-66,6);g.quadraticCurveTo(0,30,66,6);
        g.lineTo(88,H);g.lineTo(-88,H);g.closePath();g.fill();
        g.strokeStyle=kernel.css(trim,.95);g.lineWidth=5;
        g.beginPath();g.moveTo(-66,8);g.lineTo(-86,H);g.moveTo(66,8);g.lineTo(86,H);g.stroke();
        g.lineWidth=2;g.strokeStyle="rgba(255,240,205,.55)";
        g.beginPath();g.moveTo(-56,10);g.lineTo(-74,H);g.moveTo(56,10);g.lineTo(74,H);g.stroke();
        if(i===0)emblem(g,0,150,1.25,0xdbe7f0,0xc9a25e);
        foldShade(g,176,H,60,H,5,.16,R);
        g.restore();
      });
      weaveOver(g,W,H,R,.035);
      return;
    }
    weaveOver(g,W,H,R,.055);
    [W*.25,W*.75].forEach(x=>kernel.softBlob(g,x,H*.55,66,240,0x100c09,.30));   // sides turn away
    kernel.softBlob(g,CX,H*.30,150,120,0xffffff,.10);
    foldShade(g,W,H,H*.55,H,14,.13,R);
    // seams
    g.strokeStyle="rgba(14,10,8,.5)";g.lineWidth=2.2;g.lineCap="round";
    [CX-88,CX+88,W*.25,W*.75,64,W-64].forEach(x=>{
      g.beginPath();g.moveTo(x,26);g.quadraticCurveTo(x+(x<CX?-8:8),H*.5,x,H);g.stroke()});
    g.strokeStyle="rgba(255,244,220,.35)";g.lineWidth=1.2;g.setLineDash([5,5]);
    [CX-82,CX+82].forEach(x=>{g.beginPath();g.moveTo(x,30);g.lineTo(x,H);g.stroke()});
    g.setLineDash([]);
    if(style==="dress"){
      // neckline: skin, lace trim, laced bodice over a cream chemise
      g.fillStyle=kernel.css(o.skin||kernel.SKIN);g.beginPath();
      g.moveTo(CX-52,0);g.quadraticCurveTo(CX,58,CX+52,0);g.closePath();g.fill();
      kernel.softBlob(g,CX,16,44,26,0xb47a5c,.3);
      g.fillStyle=kernel.css(kernel.CREAM);g.beginPath();
      g.moveTo(CX-46,4);g.quadraticCurveTo(CX,64,CX+46,4);
      g.lineTo(CX+30,150);g.quadraticCurveTo(CX,168,CX-30,150);g.closePath();g.fill();
      weaveOver(g,W,180,R,.04);
      g.strokeStyle=kernel.css(trim);g.lineWidth=6;g.beginPath();
      g.moveTo(CX-54,2);g.quadraticCurveTo(CX,70,CX+54,2);g.stroke();
      for(let i=0;i<=14;i++){const t=i/14,x=kernel.lerp(CX-54,CX+54,t),
        y=6+Math.sin(t*Math.PI)*52;
        g.fillStyle="#fff6e2";g.beginPath();g.arc(x,y+6,5,0,7);g.fill()}
      [-1,1].forEach(s=>{                                  // bodice edges + eyelets
        g.strokeStyle=kernel.css(kernel.shadeC(coat,.6));g.lineWidth=7;g.beginPath();
        g.moveTo(CX+s*48,8);g.quadraticCurveTo(CX+s*36,110,CX+s*30,H*.72);g.stroke();
        g.strokeStyle=kernel.css(trim,.9);g.lineWidth=2.6;g.beginPath();
        g.moveTo(CX+s*42,10);g.quadraticCurveTo(CX+s*31,110,CX+s*25,H*.72);g.stroke();
      });
      g.strokeStyle=kernel.css(o.scarf||0x8e3038);g.lineWidth=4.4;g.lineCap="round";
      for(let i=0;i<7;i++){const y=76+i*30,w=36-i*1.1;
        g.beginPath();g.moveTo(CX-w,y);g.lineTo(CX+w,y+26);g.stroke();
        g.beginPath();g.moveTo(CX+w,y);g.lineTo(CX-w,y+26);g.stroke();
        [-1,1].forEach(s=>{g.fillStyle="#c9a25e";
          g.beginPath();g.arc(CX+s*w,y,4.4,0,7);g.fill()})}
      // apron bib
      if(o.apron){
        const ag=g.createLinearGradient(CX-80,0,CX+80,0);
        ag.addColorStop(0,kernel.css(kernel.shadeC(o.apron,.78)));ag.addColorStop(.5,kernel.css(o.apron));
        ag.addColorStop(1,kernel.css(kernel.shadeC(o.apron,.78)));
        g.fillStyle=ag;g.beginPath();
        g.moveTo(CX-62,H*.60);g.quadraticCurveTo(CX,H*.55,CX+62,H*.60);
        g.lineTo(CX+84,H);g.lineTo(CX-84,H);g.closePath();g.fill();
        g.strokeStyle="rgba(150,128,96,.8)";g.lineWidth=3;g.stroke();
      }
      // waist sash
      g.fillStyle=kernel.css(o.scarf||trim);g.fillRect(0,H*.80,W,26);
      g.fillStyle="rgba(0,0,0,.22)";g.fillRect(0,H*.80+20,W,6);
      g.fillStyle="rgba(255,246,226,.3)";g.fillRect(0,H*.80,W,4);
    }else{
      // shirt V, collar fall, placket and brass buttons
      g.fillStyle=kernel.css(kernel.CREAM);g.beginPath();
      g.moveTo(CX-44,0);g.lineTo(CX+44,0);g.lineTo(CX,132);g.closePath();g.fill();
      kernel.softBlob(g,CX,40,34,60,0x9a8a72,.35);
      g.strokeStyle="rgba(150,132,104,.8)";g.lineWidth=2.4;
      for(let i=0;i<5;i++){g.beginPath();g.moveTo(CX-26+i*4,16+i*20);
        g.lineTo(CX+26-i*4,10+i*20);g.stroke()}
      [-1,1].forEach(s=>{                                  // lapels
        g.fillStyle=kernel.css(kernel.shadeC(coat,.8));g.beginPath();
        g.moveTo(CX+s*16,0);g.lineTo(CX+s*78,10);
        g.quadraticCurveTo(CX+s*66,86,CX+s*30,138);
        g.lineTo(CX,140);g.closePath();g.fill();
        g.strokeStyle=kernel.css(trim,.92);g.lineWidth=3.4;g.beginPath();
        g.moveTo(CX+s*78,10);g.quadraticCurveTo(CX+s*66,86,CX+s*30,138);g.stroke();
      });
      g.fillStyle="rgba(12,9,7,.55)";g.fillRect(CX-3,132,6,H-132);
      g.fillStyle=kernel.css(trim,.75);g.fillRect(CX-13,132,3,H-132);g.fillRect(CX+10,132,3,H-132);
      for(let i=0;i<6;i++){const y=152+i*42;
        [-1,1].forEach(s=>{
          const bg=g.createRadialGradient(CX+s*24-2,y-2,0,CX+s*24,y,8);
          bg.addColorStop(0,"#ffe9b4");bg.addColorStop(.6,"#c9a25e");bg.addColorStop(1,"#7a5c2c");
          g.fillStyle=bg;g.beginPath();g.arc(CX+s*24,y,7.4,0,7);g.fill()});
        g.strokeStyle="rgba(20,14,10,.6)";g.lineWidth=2.6;
        g.beginPath();g.moveTo(CX-18,y);g.lineTo(CX+18,y);g.stroke()}
      [-1,1].forEach(s=>{                                  // pocket flaps
        g.fillStyle=kernel.css(kernel.shadeC(coat,.84));
        g.fillRect(CX+s*96-34,H*.72,68,26);
        g.strokeStyle="rgba(14,10,8,.55)";g.lineWidth=2.4;
        g.strokeRect(CX+s*96-34,H*.72,68,26);
        g.fillStyle="#c9a25e";g.beginPath();g.arc(CX+s*96,H*.72+13,5,0,7);g.fill();
      });
      if(style==="apron"){                                 // work apron over the coat
        const ap=o.apron||0x4a3a2a;
        const ag=g.createLinearGradient(CX-104,0,CX+104,0);
        ag.addColorStop(0,kernel.css(kernel.shadeC(ap,.66)));ag.addColorStop(.5,kernel.css(kernel.mixC(ap,0xffffff,.08)));
        ag.addColorStop(1,kernel.css(kernel.shadeC(ap,.66)));
        g.fillStyle=ag;g.beginPath();
        g.moveTo(CX-58,54);g.quadraticCurveTo(CX,38,CX+58,54);
        g.bezierCurveTo(CX+92,150,CX+104,260,CX+108,H);
        g.lineTo(CX-108,H);
        g.bezierCurveTo(CX-104,260,CX-92,150,CX-58,54);
        g.closePath();g.fill();
        g.strokeStyle="rgba(24,17,11,.8)";g.lineWidth=4;g.stroke();
        g.strokeStyle="rgba(232,210,170,.55)";g.lineWidth=1.6;g.setLineDash([6,5]);
        g.beginPath();g.moveTo(CX-50,62);g.quadraticCurveTo(CX,48,CX+50,62);
        g.bezierCurveTo(CX+84,154,CX+96,262,CX+99,H);g.stroke();g.setLineDash([]);
        [-1,1].forEach(s=>{g.strokeStyle=kernel.css(kernel.LEATHER);g.lineWidth=13;
          g.beginPath();g.moveTo(CX+s*52,58);g.lineTo(CX+s*30,0);g.stroke()});
        g.fillStyle=kernel.css(kernel.shadeC(ap,.82));g.fillRect(CX-56,H*.66,112,74);
        g.strokeStyle="rgba(24,17,11,.7)";g.lineWidth=3;g.strokeRect(CX-56,H*.66,112,74);
        g.beginPath();g.moveTo(CX,H*.66);g.lineTo(CX,H*.66+74);g.stroke();
        for(let i=0;i<40;i++)kernel.softBlob(g,CX+(R()-.5)*190,70+R()*(H-80),8+R()*30,6+R()*18,
          R()>.5?0x2a1e12:0xd8c9a4,.10+R()*.16);
        for(let i=0;i<26;i++){g.strokeStyle="rgba(230,214,186,"+(.2+R()*.3)+")";g.lineWidth=1.4;
          const x=CX+(R()-.5)*180,y=80+R()*(H-90);
          g.beginPath();g.moveTo(x,y);g.lineTo(x+(R()-.5)*50,y+(R()-.5)*16);g.stroke()}
      }
    }
  });
}

function garbMat(o,style,kind){
  const key=kind+"|"+style+"|"+[o.seed,o.coat,o.trim,o.apron,o.scarf,o.skin].join("|");
  if(_garbCache.has(key))return _garbCache.get(key);
  const c=kind==="skirt"?skirtCanvas(o):torsoCanvas(o,style);
  const m=new kernel.THREE.MeshStandardMaterial({map:kernel.tex(c,false),
    // Gemini：鋼甲 .24/.86、呢大衣 .80/0、布 .85/0
    roughness:style==="cuirass"?.24:style==="coat"?.80:.85,metalness:style==="cuirass"?.86:0});
  m.map.anisotropy=8;m.bumpMap=m.map;m.bumpScale=.02;
  if(kernel.toonify)kernel.toonify(m,"garb");
  _garbCache.set(key,m);return m;
}

function skirtCanvas(o){
  const W=640,H=440,R=kernel.mulberry((o.seed||7)*389+9),coat=o.coat||0x5a463e,trim=o.trim||0xc8a468;
  return kernel.cnv(W,H,g=>{
    const CX=W/2;
    const gr=g.createLinearGradient(0,0,0,H);
    gr.addColorStop(0,kernel.css(kernel.shadeC(coat,.86)));gr.addColorStop(.35,kernel.css(coat));
    gr.addColorStop(1,kernel.css(kernel.shadeC(coat,.70)));
    g.fillStyle=gr;g.fillRect(0,0,W,H);
    weaveOver(g,W,H,R,.055);
    foldShade(g,W,H,0,H,16,.30,R);
    foldShade(g,W,H,H*.4,H,16,.14,R);
    // embroidered hem band
    g.fillStyle=kernel.css(kernel.shadeC(coat,.58));g.fillRect(0,H-58,W,58);
    g.fillStyle=kernel.css(trim);g.fillRect(0,H-62,W,5);g.fillRect(0,H-10,W,4);
    for(let x=16;x<W;x+=32){
      g.strokeStyle=kernel.css(trim,.95);g.lineWidth=2.6;
      g.beginPath();g.moveTo(x,H-46);g.lineTo(x+10,H-30);g.lineTo(x,H-15);
      g.lineTo(x-10,H-30);g.closePath();g.stroke();
      g.fillStyle=kernel.css(o.scarf||0xb8543f);
      g.beginPath();g.arc(x,H-30,4,0,7);g.fill();
    }
    if(o.apron){                                           // apron front, lace edge, pocket
      const ag=g.createLinearGradient(CX-112,0,CX+112,0);
      ag.addColorStop(0,kernel.css(kernel.shadeC(o.apron,.74)));ag.addColorStop(.5,kernel.css(kernel.mixC(o.apron,0xffffff,.06)));
      ag.addColorStop(1,kernel.css(kernel.shadeC(o.apron,.74)));
      g.fillStyle=ag;g.beginPath();
      g.moveTo(CX-74,0);g.lineTo(CX+74,0);
      g.bezierCurveTo(CX+100,H*.4,CX+112,H*.7,CX+108,H-44);
      g.quadraticCurveTo(CX,H-18,CX-108,H-44);
      g.bezierCurveTo(CX-112,H*.7,CX-100,H*.4,CX-74,0);
      g.closePath();g.fill();
      g.save();g.clip();foldShade(g,W,H,0,H,16,.15,R);weaveOver(g,W,H,R,.04);g.restore();
      g.strokeStyle="rgba(158,134,100,.9)";g.lineWidth=3.4;g.beginPath();
      g.moveTo(CX-74,2);g.bezierCurveTo(CX-100,H*.4,CX-112,H*.7,CX-108,H-44);
      g.quadraticCurveTo(CX,H-18,CX+108,H-44);
      g.bezierCurveTo(CX+112,H*.7,CX+100,H*.4,CX+74,2);g.stroke();
      for(let i=0;i<=16;i++){const t=i/16,x=kernel.lerp(CX-104,CX+104,t),
        y=H-46+Math.sin(t*Math.PI)*20;
        g.fillStyle="#fff6e2";g.beginPath();g.arc(x,y+8,6.4,0,7);g.fill()}
      g.fillStyle=kernel.css(kernel.shadeC(o.apron,.9));g.fillRect(CX+18,H*.44,62,58);
      g.strokeStyle="rgba(158,134,100,.85)";g.lineWidth=2.6;g.strokeRect(CX+18,H*.44,62,58);
      g.beginPath();g.moveTo(CX+18,H*.44+14);g.lineTo(CX+80,H*.44+14);g.stroke();
    }
    g.fillStyle="rgba(20,15,11,.35)";g.fillRect(0,0,W,16);
  });
}


/* ── hands: palm, four jointed fingers and a thumb, relaxed or gripping ── */
function handInto(c,s,y,opt){
  opt=opt||{};const col=opt.col||kernel.SKIN,k=opt.k==null?kernel.K.skin:opt.k;
  const fem=opt.fem,sc=fem?.88:1;
  if(opt.grip){
    c.put(kernel.SPH(.046,14,10),col,0,y-.035,.004,{k:k,sx:.92*sc,sy:1.15,sz:1.0});
    for(let i=0;i<4;i++){                                // fingers wrapped round the grip
      const fy=y-.008-i*.021;
      c.put(kernel.CAP(.0105,.038),col,-.004,fy,.036,{k:k,rz:Math.PI/2-.12,rx:.15});
      c.put(kernel.CAP(.010,.030),col,s*.034,fy,.012,{k:k,rx:Math.PI/2-.2});
      c.put(kernel.SPH(.0125,9,7),opt.knuckle||col,-.026+i*.004,fy+.004,.042,{k:opt.knuckle?kernel.K.metal:k,sy:.8});
    }
    c.put(kernel.CAP(.011,.040),col,-s*.036,y-.030,.026,{k:k,rz:s*.7,rx:-.5});   // thumb
    return;
  }
  c.put(kernel.ringsGeo([{y:y+.01,x:.034*sc,z:.016},{y:y-.035,x:.040*sc,z:.017},
    {y:y-.075,x:.038*sc,z:.015}],12,{p:.72,capBot:.008}),col,0,0,.002,{k:k});
  const fl=[.062,.072,.068,.054];
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.0195*sc,L=fl[i]*sc;
    c.put(kernel.CAP(.0088*sc,L*.52),col,x,y-.075-L*.24,.004,{k:k,rx:.16,rz:(i-1.5)*.05});
    c.put(kernel.CAP(.008*sc,L*.40),col,x+(i-1.5)*.002,y-.075-L*.72,-.004,{k:k,rx:.52,rz:(i-1.5)*.05});
    c.put(kernel.SPH(.0095*sc,8,6),col,x,y-.078,.008,{k:k,sy:.75});
  }
  c.put(kernel.CAP(.010*sc,.042*sc),col,-s*.040*sc,y-.052,.012,{k:k,rz:s*.62,rx:-.28});
  c.put(kernel.CAP(.0088*sc,.032*sc),col,-s*.052*sc,y-.088,.018,{k:k,rz:s*.30,rx:-.4});
}

/* boot: shaft, cuff, straps, shaped foot with sole and heel */
function bootInto(c,o,opt){
  opt=opt||{};const col=opt.col||0x4a3421;
  c.put(kernel.loft([{y:-.005,x:.072,z:.077,zo:-.005},{y:-.07,x:.068,z:.075,zo:-.006},
    {y:-.18,x:.059,z:.067,zo:-.004},{y:-.30,x:.052,z:.058,zo:0},
    {y:-.40,x:.050,z:.056,zo:.004}],16),col,0,0,0,{k:kernel.K.leather});
  c.put(kernel.loft([{y:.028,x:.095,z:.100,zo:-.005},{y:-.008,x:.092,z:.097,zo:-.005},
    {y:-.038,x:.086,z:.092,zo:-.005}],16),kernel.shadeC(col,.78),0,0,0,{k:kernel.K.leather}); // 靴筒外翻 +0.015
  [-.10,-.30].forEach((y,i)=>{
    c.put(kernel.TOR(i?.056:.066,.011),kernel.shadeC(col,.62),0,y,-.003,{k:kernel.K.leather,rx:Math.PI/2,sz:1.12});
    c.put(kernel.RB(.030,.024,.010,.004),kernel.BRASS,.052-(i?.008:0),y,.030,{k:kernel.K.metal,ry:.7});
  });
  const foot=kernel.loft([{y:.265,x:.026,z:.017,zo:-.020},{y:.21,x:.044,z:.028,zo:-.031},
    {y:.12,x:.048,z:.038,zo:-.042},{y:.02,x:.046,z:.046,zo:-.050},
    {y:-.055,x:.041,z:.044,zo:-.048}],14,{capTop:.012,capBot:.008,p:.8});
  c.put(foot,col,0,-.478,-.01,{k:kernel.K.leather,rx:Math.PI/2}); // 膝 y0.48，靴底仍貼地
  const sole=kernel.loft([{y:.27,x:.030,z:.008,zo:-.008},{y:.12,x:.051,z:.008,zo:-.008},
    {y:-.06,x:.044,z:.008,zo:-.008}],12,{capTop:.01,capBot:.008,p:.7});
  c.put(sole,0x2a1d12,0,-.482,-.01,{k:kernel.K.leather,rx:Math.PI/2});
  c.put(kernel.RB(.072,.034,.055,.008),0x2a1d12,0,-.464,-.052,{k:kernel.K.leather});
  if(opt.steel){                                         // sabaton plates
    for(let i=0;i<4;i++)
      c.put(kernel.SPH(.052-i*.005,14,9),i%2?kernel.STEELD:kernel.SILVER,0,-.432+i*.006,.035+i*.052,
        {k:kernel.K.metal,sx:.96,sy:.52,sz:.72,rx:.22});
    c.put(kernel.loft([{y:.005,x:.066,z:.058,zo:.020},{y:-.14,x:.058,z:.054,zo:.022},
      {y:-.30,x:.048,z:.046,zo:.018},{y:-.39,x:.044,z:.042,zo:.014}],14),
      kernel.SILVER,0,0,0,{k:kernel.K.metal});                         // greave
    c.put(kernel.TOR(.062,.008),kernel.BRASS,0,.002,.012,{k:kernel.K.metal,rx:Math.PI/2,sz:1.05});
    c.put(kernel.RB(.014,.36,.012,.004),kernel.BRASS,0,-.17,.072,{k:kernel.K.metal,rx:.05});
  }
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.loft = loft;
  kernel.garbMat = garbMat;
  kernel.handInto = handInto;
  kernel.bootInto = bootInto;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

_garbCache = new Map();
}
