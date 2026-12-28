/**
 * 第 47 層 回憶之丘與繁花之城 — 髮型
 * 職責：髮蓋、冠部髮束、瀏海、動態長髮/雙馬尾
 * 來源：原單檔 index.html 第 2521–2580 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：CC, CYL, M, MM, TAU, TOR, V3, bodyMat, cMix, cShade, clamp, clothStrip, cnv, hairMat, headDims, lathe, lerp, lockGeo, meshOf, mulberry, onHead, paintVC, sball, tex
 * 匯出（kernel 共享）：bowItems, buildHair, smallFlower
 */

let kernel;


/* ---------- 頭髮：髮蓋 + 冠部髮束 + 瀏海 + 動態長髮/雙馬尾/馬尾 ---------- */
function hairCols(o){
  const b=kernel.CC(o.hair);
  return [kernel.cShade(b,-.12,.02), kernel.cShade(b,.05,.01), // 內層降明度 12%
          kernel.cMix(kernel.cShade(b,.17,.02),0xffffff,.32)]; // 天使環 mix 白 0.32
}

function hairlineY(a,o){
  const c=Math.cos(a);
  let y=.07+.46*c-.15*Math.exp(-Math.pow((Math.abs(a)-Math.PI/2)/.52,2));
  if(!o.female)y=.10+.40*c-.05*Math.exp(-Math.pow((Math.abs(a)-Math.PI/2)/.5,2));
  if(o.style==="short")y=Math.max(y,-.10);
  return y;
}

function scalpGeo(o,C,cols){
  const NA=40,NT=13,P=[],U=[],I=[],COL=[];
  for(let j=0;j<=NT;j++){
    const t=j/NT;
    for(let i=0;i<=NA;i++){
      const a=kernel.lerp(-Math.PI,Math.PI,i/NA);
      const yu=kernel.lerp(.997,hairlineY(a,o),Math.pow(t,.92));
      const back=kernel.clamp(-Math.cos(a),0,1);
      const off=.012+.008*Math.sin(kernel.clamp(t*1.15,0,1)*Math.PI*.72)+back*.016*t+(o.female?.002:0); // 髮蓋 +0.012、後腦 +0.016
      const p=kernel.onHead(a,yu,o,off,C);
      P.push(p.x,p.y,p.z);U.push(i/NA*8,t);
      const hi=Math.exp(-Math.pow((t-.42)/.16,2));
      let c=cols[0].clone().lerp(cols[1],t*.75).lerp(cols[2],hi*.42);
      c.multiplyScalar(.92+.13*(.5+.5*Math.sin(a*44+t*3)));           // 髮流細紋
      COL.push(c.r,c.g,c.b);
      if(j&&i<NA){const b=(j-1)*(NA+1)+i;I.push(b,b+NA+1,b+1,b+1,b+NA+1,b+NA+2)}
    }
  }
  const g=new kernel.THREE.BufferGeometry();
  g.setAttribute("position",new kernel.THREE.BufferAttribute(new Float32Array(P),3));
  g.setAttribute("uv",new kernel.THREE.BufferAttribute(new Float32Array(U),2));
  g.setAttribute("color",new kernel.THREE.BufferAttribute(new Float32Array(COL),3));
  g.setIndex(I);g.computeVertexNormals();return g;
}

function bowItems(s,col,accent){ // 緞帶蝴蝶結（原點為結心，朝 +Z）
  const items=[], cA=kernel.CC(col), cB=kernel.cShade(col,.07);
  for(const sd of [-1,1]){
    items.push([kernel.clothStrip([[0,0,0],[sd*s*.55,s*.42,s*.10],[sd*s*1.12,s*.34,-s*.06],
      [sd*s*1.18,-s*.10,-s*.02],[sd*s*.55,-s*.30,s*.06],[0,-s*.06,0]],s*.30,cA,cB,{nrm:new kernel.V3(0,0,1),ridge:.3}),kernel.M()]);
    items.push([kernel.clothStrip([[sd*s*.12,-s*.08,-s*.02],[sd*s*.42,-s*.75,s*.06],[sd*s*.30,-s*1.35,s*.16]],
      s*.20,kernel.cShade(col,-.03),cB,{nrm:new kernel.V3(0,0,1),ridge:.18}),kernel.M()]);
  }
  items.push([kernel.sball(s*.24,12,9),kernel.M(0,0,s*.06,0,0,0,.82,1.05,.72),kernel.cShade(col,-.05).getHex()]);
  if(accent)items.push([kernel.sball(s*.13,10,8),kernel.M(0,0,s*.20),accent]);
  return items;
}

function smallFlower(s,petal,center){
  const items=[];
  for(let i=0;i<5;i++){const a=i/5*kernel.TAU;
    const g=kernel.sball(s*.52,9,7),p=g.attributes.position;
    for(let k=0;k<p.count;k++){const x=p.getX(k);
      p.setXYZ(k,x,p.getY(k)*.34+Math.abs(x)*.22,p.getZ(k)*.72)}
    g.computeVertexNormals();
    items.push([g,kernel.MM(kernel.M(0,0,0,-a),kernel.M(s*.5,s*.05,0,0,0,-.35)),i%2?kernel.cShade(petal,.05).getHex():petal]);}
  items.push([kernel.sball(s*.3,9,7),kernel.M(0,s*.12,0,0,0,0,1,.72,1),center]);
  return items;
}

function buildHair(o,C,R,head){
  const cols=hairCols(o), F=o.female, dyn=[];
  const stat=[[scalpGeo(o,C,cols),kernel.M()]];
  const detail=[];   // bodyMat：帽/花冠/緞帶/髮簪
  const out=(a,yu)=>new kernel.V3(Math.sin(a),yu*.4,Math.cos(a)).normalize();
  const fringe=o.fringe||(F?(o.style==="long"&&o.hat!=="crown"?"sweep":"straight"):"spiky");
  /* 冠部髮束（蓋住髮蓋、給出髮流與體積） */
  const crown=new kernel.V3(0,C.y+kernel.headDims(o).ry+.020,-.018);
  for(let i=0;i<18;i++){
    const a=-Math.PI+i/18*kernel.TAU+.17;
    if(Math.abs(a)<.95&&fringe!=="spiky")continue;                    // 正面交給瀏海
    const hl=hairlineY(a,o);
    const tipY=hl-(o.style==="short"?.10:.22)-R()*.08;
    stat.push([kernel.lockGeo([
      crown.clone().add(new kernel.V3(Math.sin(a)*.022,.004,Math.cos(a)*.022)),
      kernel.onHead(a,.80,o,.020,C), kernel.onHead(a,.42,o,.026,C),
      kernel.onHead(a,Math.max(hl,-.2),o,.030,C),
      kernel.onHead(a,kernel.clamp(tipY,-.92,.4),o,.034,C).add(new kernel.V3(0,-.018,0)),
    ],.034,cols,{nrm:out(a,.4),hiAt:.4}),kernel.M()]);
  }
  /* 瀏海 */
  if(fringe==="straight"){
    for(let i=-4;i<=4;i++){ // 瀏海 9 片
      const a=i*.19, edge=Math.abs(i)/4;
      const tipYu=(o.kid?.13:.175)-edge*.13+((i*37)%3)*.035+(Math.abs(i)===1||Math.abs(i)===3?.055:0)+(i===0?.05:0); // V 縫 2–3
      stat.push([kernel.lockGeo([
        kernel.onHead(a*.42,.95,o,.018,C), kernel.onHead(a*.78,.74,o,.034,C),
        kernel.onHead(a,.48,o,.040,C), kernel.onHead(a*1.03,tipYu+.10,o,.040,C),
        kernel.onHead(a*1.05,tipYu,o,.034,C).add(new kernel.V3(0,-.014,.006)),
      ],.042,cols,{nrm:out(a,.25),hiAt:.36}),kernel.M()]); // 寬 0.042（0.036–0.048 內）
    }
    stat.push([kernel.lockGeo([kernel.onHead(0,.96,o,.018,C),kernel.onHead(.02,.7,o,.03,C),kernel.onHead(.03,.44,o,.036,C),
      kernel.onHead(.04,.30,o,.034,C)],.016,cols,{nrm:out(0,.2),hiAt:.3}),kernel.M()]); // 呆毛下束
  }else if(fringe==="sweep"){
    for(let i=0;i<9;i++){
      const t=i/8, a=kernel.lerp(-.92,.78,t);
      const tipYu=kernel.lerp(.02,.34,Math.pow(t,1.3))+((i*29)%3)*.02;
      stat.push([kernel.lockGeo([
        kernel.onHead(a*.35+.18,.95,o,.016,C), kernel.onHead(a*.7+.10,.74,o,.027,C),
        kernel.onHead(a,.50,o,.032,C), kernel.onHead(a-.10,tipYu+.12,o,.034,C),
        kernel.onHead(a-.16,tipYu,o,.030,C).add(new kernel.V3(-.006,-.012,.004)),
      ],.033,cols,{nrm:out(a,.25),hiAt:.34}),kernel.M()]);
    }
  }else if(fringe==="part"){
    for(const s of [-1,1])for(let i=0;i<4;i++){
      const t=i/3, a=s*kernel.lerp(.16,1.02,t);
      const tipYu=kernel.lerp(.30,-.28,Math.pow(t,1.2));
      stat.push([kernel.lockGeo([
        kernel.onHead(s*.06,.97,o,.017,C), kernel.onHead(a*.55,.80,o,.028,C),
        kernel.onHead(a*.9,.52,o,.033,C), kernel.onHead(a,tipYu+.14,o,.034,C),
        kernel.onHead(a*1.02,tipYu,o,.031,C).add(new kernel.V3(0,-.014,.002)),
      ],.0335,cols,{nrm:out(a,.25),hiAt:.36}),kernel.M()]);
    }
  }else{ /* spiky 男生：層次碎瀏海 + 頂部後梳束 */
    for(let i=-4;i<=4;i++){ // 外翹碎瀏海 9 片
      const a=i*.20+((i*13)%3-1)*.02, edge=Math.abs(i)/4;
      const tipYu=.30-edge*.06+((i*41)%4)*.045-(Math.abs(i)<=1?.07:0);
      stat.push([kernel.lockGeo([
        kernel.onHead(a*.4,.94,o,.020,C), kernel.onHead(a*.8,.78,o,.040,C),
        kernel.onHead(a,.56,o,.046,C), kernel.onHead(a*1.04,tipYu+.12,o,.042,C),
        kernel.onHead(a*1.08,tipYu,o,.028,C).add(new kernel.V3(Math.sin(a)*.022,-.006,.010+Math.cos(a)*.012)), // 外翹 bend≈0.022
      ],.037,cols,{nrm:out(a,.3),hiAt:.3}),kernel.M()]);
    }
    for(let i=0;i<7;i++){const a=-1.2+i*.4; // 頂部外翹 7 束
      stat.push([kernel.lockGeo([
        kernel.onHead(a*.7,.88,o,.02,C), kernel.onHead(a,.96,o,.034,C),
        kernel.onHead(a*1.25,.78,o,.036,C), kernel.onHead(a*1.4,.55,o,.032,C),
      ],.030,cols,{nrm:new kernel.V3(Math.sin(a)*.4,1,Math.cos(a)*.2).normalize(),hiAt:.45}),kernel.M()]);}
  }
  /* 鬢角側髮（框住臉） */
  if(F)for(const s of [-1,1]){
    const long=o.style==="long"||o.style==="twin";
    // faceClear（Boss）：側髮角度外移 .24 rad，前束不遮臉（2026-12-27 修復 7）
    const fc=o.faceClear?.24:0;
    [[1.02+fc,long?-.30:-.24,.028],[1.30+fc,long?-.38:-.30,.032]].forEach(([aa,tip,w],k)=>{ // 鬢角各 2、寬≈0.024–0.032、至下巴下
      const a=s*aa;
      const pts=[kernel.onHead(a*.82,.72,o,.02,C),kernel.onHead(a,.34,o,.028,C),kernel.onHead(a,-.05,o,.030,C)];
      if(tip<-.4){pts.push(new kernel.V3(s*(.102+k*.012),C.y-.17,.050-k*.03));
        pts.push(new kernel.V3(s*(.108+k*.010),C.y+tip*.66,.056-k*.03));
        pts.push(new kernel.V3(s*(.100+k*.008),C.y+tip*.92,.050-k*.028));}
      else pts.push(kernel.onHead(a,tip,o,.028,C).add(new kernel.V3(0,-.02,0)));
      stat.push([kernel.lockGeo(pts,w,cols,{nrm:out(a,0),hiAt:.3}),kernel.M()]);
    });
  }
  const dynGroup=(x,y,z,ph,amp)=>{
    const g=new kernel.THREE.Group();g.position.set(x,y,z);head.add(g);
    dyn.push({g,ph:ph||0,amp:amp||1,bx:0,bz:0});return g;
  };
  /* 造型本體 */
  if(o.style==="long"||o.style==="bob"){
    const bob=o.style==="bob", g=dynGroup(0,C.y+.06,-.02,0,bob?.45:1);
    const items=[], len=bob?.30:(o.hairLen||.60);
    const layers=bob?[[11,1,.046,0]]:[[9,1,.054,0],[7,.82,.046,.020]]; // 動態長髮外 9／內 7 片（密度取捨）
    for(const [n,lf,w,inset] of layers)for(let i=0;i<n;i++){
      const t=n>1?i/(n-1):.5, a=Math.PI+kernel.lerp(-1.32,1.32,t)+(lf<1?.09:0);
      const L=len*lf*(0.86+.22*Math.sin(t*Math.PI))+((i*31)%3)*.018;
      const sx=Math.sin(a), cz=Math.cos(a);
      const rad=.126-inset+Math.abs(sx)*.016;
      const p0=kernel.onHead(a,.74,o,.018,C).sub(g.position);
      const p1=kernel.onHead(a,.22,o,.032,C).sub(g.position);
      const wave=(i%2?1:-1)*.022; // 6 節 sin 波浪
      items.push([kernel.lockGeo([p0,p1,
        new kernel.V3(sx*rad,C.y-.16-g.position.y,cz*rad-.018-g.position.z),
        new kernel.V3(sx*(rad+.012)+wave,C.y-L*.58-g.position.y,cz*(rad+.006)-.030-g.position.z),
        new kernel.V3(sx*(rad-.006)-wave*.7,C.y-L*.86-g.position.y,cz*rad-(bob?-.01:.036)-g.position.z),
        new kernel.V3(sx*(rad-.02),C.y-L-g.position.y,cz*(rad-.014)-(bob?-.03:.030)-g.position.z),
      ],w,cols,{nrm:new kernel.V3(sx,.12,cz).normalize(),hiAt:.30,seg:12}),kernel.M()]);
    }
    g.add(kernel.meshOf(items,kernel.hairMat));
  }else if(o.style==="twin"){
    /* 後腦短髮層 */
    const back=[];
    for(let i=0;i<11;i++){const a=Math.PI+kernel.lerp(-1.1,1.1,i/10);
      back.push([kernel.lockGeo([kernel.onHead(a,.7,o,.018,C),kernel.onHead(a,.2,o,.03,C),
        kernel.onHead(a,-.28,o,.032,C),kernel.onHead(a,-.52,o,.026,C).add(new kernel.V3(0,-.03,-.01))],
        .034,cols,{nrm:out(a,0),hiAt:.32}),kernel.M()]);}
    stat.push(...back);
    for(const s of [-1,1]){
      const tie=new kernel.V3(s*.094,C.y+.062,-.018);
      const g=dynGroup(tie.x,tie.y,tie.z,s*1.7,1.15);
      const items=[];
      for(let i=0;i<9;i++){
        const t=i/8, ang=kernel.lerp(-1.15,1.15,t);
        const oz=Math.sin(ang)*.058, ox=Math.cos(ang)*.024;
        const L=.50+Math.sin(t*Math.PI)*.11+((i*37)%3)*.022;
        const wv=(i%2?1:-1)*.016;
        items.push([kernel.lockGeo([
          new kernel.V3(-s*.012,.020,oz*.25),
          new kernel.V3(s*(.038+ox),.018,oz*.85),
          new kernel.V3(s*(.072+ox),-.075,oz),
          new kernel.V3(s*(.078+ox)+wv,-L*.46,oz*1.04+.010),
          new kernel.V3(s*(.062+ox*.7)-wv*.9,-L*.78,oz+.022),
          new kernel.V3(s*(.076+ox*.4)+wv*.5,-L*.93,oz*.85+.030),
          new kernel.V3(s*(.066+ox*.3),-L,oz*.75+.034),
        ],.030,cols,{nrm:new kernel.V3(s*.85,.12,Math.sin(ang)*.9).normalize(),hiAt:.24,seg:14}),kernel.M()]);
      }
      g.add(kernel.meshOf(items,kernel.hairMat));
      const rib=kernel.meshOf(kernel.bowItems(.056,o.ribbon||0xe86a7a,0xf2c94c),kernel.bodyMat);
      rib.position.set(s*.010,.030,.040);rib.rotation.set(-.35,s*.55,s*.30);g.add(rib);
    }
  }else if(o.style==="pony"){
    const back=[];
    for(let i=0;i<9;i++){const a=Math.PI+kernel.lerp(-1.0,1.0,i/8);
      back.push([kernel.lockGeo([kernel.onHead(a,.66,o,.018,C),kernel.onHead(a,.16,o,.028,C),
        kernel.onHead(a,-.30,o,.026,C).add(new kernel.V3(0,-.02,0))],.032,cols,{nrm:out(a,0),hiAt:.3}),kernel.M()]);}
    stat.push(...back);
    const g=dynGroup(0,C.y+.105,-.082,.6,1.2);
    const items=[];
    for(let i=0;i<9;i++){
      const t=i/8, ang=kernel.lerp(-1.15,1.15,t);
      const ox=Math.sin(ang)*.058, oz=-Math.cos(ang)*.026;
      const L=.52+Math.sin(t*Math.PI)*.09+((i*29)%3)*.018, wv=(i%2?1:-1)*.018;
      items.push([kernel.lockGeo([
        new kernel.V3(ox*.25,.01,oz*.3), new kernel.V3(ox*.85,.045,-.055+oz),
        new kernel.V3(ox,-.10,-.095+oz), new kernel.V3(ox+wv,-L*.52,-.105+oz),
        new kernel.V3(ox*.85-wv*.7,-L*.83,-.092+oz), new kernel.V3(ox*.6,-L,-.075+oz),
      ],.035,cols,{nrm:new kernel.V3(Math.sin(ang),.1,-1).normalize(),hiAt:.26,seg:13}),kernel.M()]);
    }
    g.add(kernel.meshOf(items,kernel.hairMat));
    detail.push([kernel.TOR(.040,.016),kernel.M(0,C.y+.105,-.086,0,1.15),o.ribbon||0x3f7fc4]);
  }else if(o.style==="bun"){
    const back=[];
    for(let i=0;i<12;i++){const a=Math.PI+kernel.lerp(-1.25,1.25,i/11);
      back.push([kernel.lockGeo([kernel.onHead(a,.68,o,.018,C),kernel.onHead(a,.14,o,.030,C),
        kernel.onHead(a,-.34,o,.030,C),kernel.onHead(a,-.56,o,.024,C).add(new kernel.V3(0,-.024,0))],
        .034,cols,{nrm:out(a,0),hiAt:.3}),kernel.M()]);}
    stat.push(...back);
    const bc=new kernel.V3(0,C.y+.140,-.040), br=o.kid?.052:.066;
    stat.push([kernel.paintVC(kernel.sball(br,20,15),(x,y,z)=>{
      const c=cols[0].clone().lerp(cols[1],kernel.clamp(y/br*.5+.5,0,1));
      return c.multiplyScalar(.9+.16*(.5+.5*Math.sin(Math.atan2(z,x)*7+y*40)))}),
      kernel.M(bc.x,bc.y,bc.z,0,.2,0,1.08,.92,1)]);
    for(let i=0;i<8;i++){const a=i/8*kernel.TAU;
      stat.push([kernel.lockGeo([
        bc.clone().add(new kernel.V3(Math.sin(a)*br*.4,-br*.85,Math.cos(a)*br*.4)),
        bc.clone().add(new kernel.V3(Math.sin(a+.5)*br*1.12,-br*.25,Math.cos(a+.5)*br*1.12)),
        bc.clone().add(new kernel.V3(Math.sin(a+1.1)*br*1.05,br*.45,Math.cos(a+1.1)*br*1.05)),
        bc.clone().add(new kernel.V3(Math.sin(a+1.8)*br*.45,br*.92,Math.cos(a+1.8)*br*.45)),
      ],.026,cols,{nrm:new kernel.V3(Math.sin(a+.6),.3,Math.cos(a+.6)).normalize(),hiAt:.45,seg:9}),kernel.M()]);}
    if(o.hat!=="veil"){
      detail.push([kernel.CYL(.004,.004,.17,7),kernel.M(.02,bc.y+.015,bc.z,0,0,1.32),0xc9a04d]);
      detail.push([kernel.sball(.013,10,8),kernel.M(.098,bc.y+.040,bc.z),0xe8c96a]);
      kernel.smallFlower(.030,o.ribbon||0xff8fb8,0xffd23e).forEach(([gg,mm,cc])=>
        detail.push([gg,kernel.MM(kernel.M(-.055,bc.y+.035,bc.z+.045,.5,.7,.3),mm),cc]));
      detail.push([kernel.clothStrip([[-.055,bc.y+.02,bc.z+.04],[-.075,bc.y-.09,bc.z+.055],[-.065,bc.y-.19,bc.z+.04]],
        .011,o.ribbon||0xff8fb8,kernel.cShade(o.ribbon||0xff8fb8,.08),{nrm:new kernel.V3(-.5,0,1).normalize()}),kernel.M()]);
    }
  }
  /* 呆毛 */
  if(o.ahoge){ // 呆毛 2 根
    stat.push([kernel.lockGeo([
      new kernel.V3(0,C.y+kernel.headDims(o).ry+.016,-.005), new kernel.V3(.012,C.y+kernel.headDims(o).ry+.085,.008),
      new kernel.V3(.055,C.y+kernel.headDims(o).ry+.115,.030), new kernel.V3(.098,C.y+kernel.headDims(o).ry+.082,.042),
    ],.0095,cols,{nrm:new kernel.V3(0,.3,1).normalize(),hiAt:.5,seg:9}),kernel.M()]);
    stat.push([kernel.lockGeo([
      new kernel.V3(-.012,C.y+kernel.headDims(o).ry+.014,-.008), new kernel.V3(-.030,C.y+kernel.headDims(o).ry+.062,-.002),
      new kernel.V3(-.062,C.y+kernel.headDims(o).ry+.070,.012),
    ],.0075,cols,{nrm:new kernel.V3(0,.3,1).normalize(),hiAt:.5,seg:8}),kernel.M()]);
  }
  /* 帽子 / 花冠 / 頭紗 */
  if(o.hat==="straw"){
    const hy=C.y+.108, tilt=kernel.M(0,hy,-.008,0,.10,.07);
    const brim=kernel.lathe([[.001,.085],[.07,.082],[.102,.062],[.112,.018],[.16,.002],[.225,-.016],[.262,-.034]],30);
    const p=brim.attributes.position;
    for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z),a=Math.atan2(z,x);
      p.setY(i,p.getY(i)+Math.sin(a*5+1.2)*.012*kernel.clamp((r-.1)/.16,0,1)-kernel.clamp((r-.18)/.09,0,1)*.014)}
    brim.computeVertexNormals();
    detail.push([kernel.paintVC(brim,(x,y,z)=>{
      const r=Math.hypot(x,z);
      return kernel.cMix(0xe6cd94,0xc8a86a,.5+.5*Math.sin(r*230)).multiplyScalar(y<-.02?.88:1)}),tilt]);
    detail.push([kernel.CYL(.114,.117,.045,26),kernel.MM(tilt,kernel.M(0,.026,0)),o.ribbon||0xe86a7a]);
    detail.push([kernel.clothStrip([[.10,hy+.01,-.05],[.135,hy-.10,-.075],[.12,hy-.21,-.06]],.020,
      o.ribbon||0xe86a7a,kernel.cShade(o.ribbon||0xe86a7a,.07),{nrm:new kernel.V3(1,0,-.4).normalize()}),kernel.M()]);
    [[.105,.045,.055,0xff8fb8],[.125,.03,.02,0xffffff],[.095,.055,.085,0xffd23e]].forEach(([x,y,z,c])=>
      kernel.smallFlower(.026,c,0xe8a83c).forEach(([gg,mm,cc])=>detail.push([gg,kernel.MM(kernel.M(x,hy+y,z,.4,.5),mm),cc])));
  }else if(o.hat==="crown"){
    const cols2=[0xffffff,0xffb7cf,0xffd23e,0xf2a0c0,0xc9b8f0];
    for(let i=0;i<13;i++){const a=i/13*kernel.TAU+.2;
      const p=kernel.onHead(a,.66+Math.sin(a*3)*.05,o,.030,C);
      kernel.smallFlower(.027+((i*17)%3)*.004,cols2[i%5],0xe8a83c).forEach(([gg,mm,cc])=>
        detail.push([gg,kernel.MM(kernel.M(p.x,p.y,p.z,a,.55,0),mm),cc]));
      const lp=kernel.onHead(a+.24,.62,o,.026,C);
      detail.push([kernel.sball(.024,9,7),kernel.M(lp.x,lp.y,lp.z,a,.4,.5,1.7,.32,.7),i%2?0x5d7d46:0x6e8f52]);}
  }else if(o.hat==="veil"){
    const g=new kernel.THREE.PlaneGeometry(.46,.92,14,16),p=g.attributes.position;
    for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),t=(.46-y)/.92;
      p.setX(i,x*(0.55+t*.95));
      p.setZ(i,-Math.pow(Math.abs(x)*2.2,2)*.16+Math.sin(x*30)*.010*t-t*t*.13)}
    g.computeVertexNormals();
    const vtex=kernel.tex(kernel.cnv(256,384,(gg,w,h)=>{
      const gr=gg.createLinearGradient(0,0,0,h);
      gr.addColorStop(0,"rgba(255,252,248,.66)");gr.addColorStop(.75,"rgba(255,250,246,.40)");
      gr.addColorStop(1,"rgba(255,250,246,.16)");gg.fillStyle=gr;gg.fillRect(0,0,w,h);
      gg.strokeStyle="rgba(255,255,255,.95)";gg.lineWidth=3;
      for(let x=8;x<w;x+=18){gg.beginPath();gg.arc(x,h-8,9,Math.PI,0);gg.stroke();
        gg.beginPath();gg.arc(x,h-26,4,0,7);gg.stroke()}
      gg.fillStyle="rgba(255,255,255,.8)";
      const R2=kernel.mulberry(99);for(let i=0;i<130;i++){gg.beginPath();gg.arc(R2()*w,R2()*h,1.6,0,7);gg.fill()}
    }),false);
    const vm=new kernel.THREE.Mesh(g,new kernel.THREE.MeshStandardMaterial({map:vtex,transparent:true,
      side:kernel.THREE.DoubleSide,roughness:.55,depthWrite:false}));
    vm.position.set(0,C.y-.20,-.105);vm.rotation.x=.10;vm.renderOrder=3;head.add(vm);
    for(let i=0;i<9;i++){const a=(i/8-.5)*2.0;
      const p=kernel.onHead(a,.78,o,.032,C);
      kernel.smallFlower(.020,0xffffff,0xf2d3a0).forEach(([gg,mm,cc])=>
        detail.push([gg,kernel.MM(kernel.M(p.x,p.y,p.z,a,.5),mm),cc]));}
  }
  head.add(kernel.meshOf(stat,kernel.hairMat));
  if(detail.length)head.add(kernel.meshOf(detail,kernel.bodyMat));
  return dyn;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.bowItems = bowItems;
  kernel.smallFlower = smallFlower;
  kernel.buildHair = buildHair;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;
}
