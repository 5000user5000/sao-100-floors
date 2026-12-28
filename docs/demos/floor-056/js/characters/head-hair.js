/**
 * 第 56 層 帕尼村與巨樹古道 — 頭模與髮型
 * 職責：雕塑頭模、髮蓋、分層髮束、鬍鬚、哨兵盔
 * 來源：原單檔 index.html 第 3164–3463 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：BRASS, CCol, CRIMSON, CYL, HAIR, K, RB, SILVER, SKIN, SPH, STEELD, TAU, TOR, V3, clamp, faceMat, lerp, lockGeo, mixC, mulberry, ringsGeo, shadeC, sstep
 * 匯出（kernel 共享）：headBuild
 */

let kernel;



/* shaped head: cranium, cheekbones, tapered jaw, brow, nose, lips, chin */
function headGeo(o,inflate,backInflate){
  const fem=o.female,child=o.child;
  // Gemini 頭模：男 RX.088/RY.120/RZ.096、女 .085/.117/.092（RY/RX 1.36–1.38）；兒童保留大頭比
  const RX=(child?.091:fem?.085:.088)+(inflate||0), RY=(child?.122:fem?.117:.120)+(inflate||0)*1.15,
        RZ=(child?.094:fem?.092:.096)+(inflate||0);
  const g=new kernel.THREE.SphereGeometry(1,38,28),p=g.attributes.position,u=g.attributes.uv;
  const gauss=(a,b,sa,sb)=>Math.exp(-(a*a)/(sa*sa)-(b*b)/(sb*sb));
  for(let i=0;i<p.count;i++){
    let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const y0=y, lon=Math.atan2(x,z);
    const jaw=kernel.sstep(-.02,-.95,y);
    let w=1-(child?.30:fem?.44:.255)*Math.pow(jaw,1.25); // 女下顎收尖 0.44
    w+=.035*gauss(y+.08,0,.22,1);                         // cheekbones
    w-=.05*kernel.sstep(.45,1,y)*Math.abs(Math.sin(lon));         // temples
    x*=w;
    if(z>0){
      z=Math.pow(z,.86);                                   // flatter face plane
      z-=Math.pow(jaw,2)*.13*z;                            // chin sits back
      z+=.030*gauss(lon,y-.16,.62,.15);                   // brow
      z-=.022*gauss(Math.abs(lon)-.40,y-.02,.20,.15);      // eye sockets
      z+=.026*gauss(Math.abs(lon)-.68,y+.24,.30,.22);      // cheeks
      z+=.075*gauss(lon,y+.31,.135,.15);                   // 鼻尖突起 z+=0.075（Gemini）
      z+=.028*gauss(lon,y+.10,.10,.30);                    // 鼻樑 0.028 減弱（Gemini）
      z+=.034*gauss(lon,y+.58,.24,.10);                    // lips
      z+=.030*gauss(lon,y+.88,.30,.14);                    // chin
    }else z*=1.05;                                         // back of the skull
    if(y<-.93)y=-.93+(y+.93)*.72;
    if(backInflate!=null&&z<0)z*=(RZ-inflate+backInflate)/RZ; // 髮蓋後腦 inflate+0.016
    p.setXYZ(i,x*RX,y*RY,z*RZ);
    u.setY(i,(y0+1)/2);
  }
  g.computeVertexNormals();
  g.userData={RX:RX,RY:RY,RZ:RZ};
  return g;
}

/* scalp shell: the head inflated, cut along a real hairline */
function scalpGeo(o,back){
  const g=headGeo(o,.012,.016),p=g.attributes.position,idx=g.index.array,keep=[]; // 髮蓋 inflate+0.012、後腦+0.016
  for(let i=0;i<idx.length;i+=3){
    let x=0,y=0,z=0;
    for(let j=0;j<3;j++){x+=p.getX(idx[i+j])/3;y+=p.getY(idx[i+j])/3;z+=p.getZ(idx[i+j])/3}
    const lon=Math.atan2(x,z),c=Math.cos(lon);
    let thr=c>0?.004+.058*Math.pow(c,1.4):.004+(back==null?-.085:back)*(-c);
    if(o.old)thr+=.035*Math.max(0,c);                      // a receding hairline
    if(Math.abs(Math.abs(lon)-1.25)<.22)thr-=.028;         // sideburns
    if(y>thr)keep.push(idx[i],idx[i+1],idx[i+2]);
  }
  g.setIndex(keep);return g;
}


/* layered sculpted hair: scalp shell plus broad locks laid between points
   on the head itself (crown sweep, fringe, sides, back points), and a
   separate flow group (long back hair, braids, beard) that sways on its own */
function hairBuild(o){
  const fem=o.female,child=o.child,style=o.hairStyle||"short";
  const base=o.hair||kernel.HAIR, col=kernel.shadeC(base,1.55,8), colD=kernel.shadeC(base,1.04,4); // 內層降明度 12%
  const RX=(child?.091:fem?.085:.088)+.012, RY=(child?.122:fem?.117:.120)+.014,
        RZ=(child?.094:fem?.092:.096)+.012;
  const R=kernel.mulberry((o.seed||7)*977+5);
  function surf(lon,y,out){
    const t=kernel.clamp(y/RY,-.97,.97),r=Math.sqrt(1-t*t);
    const jaw=kernel.sstep(-.02,-.95,t),w=1-(child?.30:fem?.44:.255)*Math.pow(jaw,1.25);
    const zz=RZ*r*(Math.cos(lon)>0?1-.10*jaw*jaw:1.04);
    return new kernel.V3(Math.sin(lon)*(RX*r*w+(out||0)),y,Math.cos(lon)*(zz+(out||0)));
  }
  /* a lock from A to B, its flat side facing out along `lon` */
  function lockAB(c,A,B,lon,wid,opt){
    opt=opt||{};
    const dir=B.clone().sub(A),len=dir.length();dir.normalize();
    const yA=dir.clone().negate();
    let zA=new kernel.V3(Math.sin(lon),opt.zUp||0,Math.cos(lon));
    zA.addScaledVector(yA,-zA.dot(yA));
    if(zA.lengthSq()<.001)zA.set(0,0,1);zA.normalize();
    const xA=new kernel.V3().crossVectors(yA,zA);
    const m=new kernel.THREE.Matrix4().makeBasis(xA,yA,zA);m.setPosition(A);
    c.putM(kernel.lockGeo(len*(opt.stretch||1.04),wid,opt.th||.026,
      opt.bend==null?.010:opt.bend,opt.side||0,opt.taper==null?.12:opt.taper,opt.wave||0),
      opt.col||col,m,{k:kernel.K.hair}); // 末梢收斂 0.12
  }
  function SL(c,lon0,y0,lon1,y1,wid,opt){
    opt=opt||{};
    lockAB(c,surf(lon0,y0,opt.out0==null?.002:opt.out0),
      surf(lon1,y1,opt.out1==null?.010:opt.out1),(lon0+lon1)/2,wid,opt);
  }
  const hair=new kernel.THREE.Group(),flow=new kernel.THREE.Group();
  const c=new kernel.CCol(),fc=new kernel.CCol();
  [-1,1].forEach(s=>{                                  // ears, skin cell of the atlas
    c.put(kernel.SPH(.024,14,10),o.skin||kernel.SKIN,s*(RX-.009),-.012,-.004,
      {k:kernel.K.skin,sx:.38,sy:1.18,sz:.72,rz:s*.10});
    c.put(kernel.SPH(.016,10,8),kernel.mixC(o.skin||kernel.SKIN,0xb47a5c,.45),s*(RX+.001),-.010,-.002,
      {k:kernel.K.skin,sx:.22,sy:1.05,sz:.6,rz:s*.10});
  });
  c.put(scalpGeo(o,style==="long"||style==="braids"?-.10:-.082),col,0,.004,-.004,{k:kernel.K.hair});
  c.put(kernel.ringsGeo([{y:-.085,x:fem?.036:.044,z:fem?.038:.046,zo:-.004},
    {y:-.15,x:fem?.040:.048,z:fem?.042:.050,zo:-.002},
    {y:-.215,x:fem?.058:.070,z:fem?.056:.066,zo:0}],16),kernel.mixC(o.skin||kernel.SKIN,0xc08a6a,.18),0,0,0,{k:kernel.K.skin});
  /* crown sweep: broad clumps from the crown down over the scalp */
  function crown(n,yEnd,swirl,skip,wid){
    for(let i=0;i<n;i++){
      const a=(i/n)*kernel.TAU+((o.seed||7)%5)*.17;
      const lon=Math.atan2(Math.sin(a),Math.cos(a));
      if(skip&&Math.abs(lon)<skip)continue;
      SL(c,lon+swirl,.121,lon,yEnd+(R()-.5)*.014,wid||.074,
        {th:.024,bend:.010,out0:-.004,out1:.005,col:i%3?col:colD,zUp:.35});
    }
  }
  function fringe(opt){
    const n=opt.n||10,part=opt.part||0;
    for(let i=0;i<n;i++){
      const t=i/(n-1),lon=kernel.lerp(-(opt.spread||.98),opt.spread||.98,t);
      const d=lon-part;
      let tip=(opt.tip==null?.030:opt.tip)+Math.abs(lon)*.018
        +((i%2)?-.007:.005)+(R()-.5)*.006
        +(opt.partGap?Math.exp(-d*d/.014)*opt.partGap:0)
        +Math.exp(-Math.pow(lon-.45,2)/.006)*.012+Math.exp(-Math.pow(lon+.45,2)/.006)*.012; // V 字縫 2 處
      SL(c,lon*.82+part*.18,.112,lon+kernel.clamp(d,-1,1)*(opt.sweep||.06),tip,opt.wid||.042,
        {th:.018,bend:.012,out0:-.002,out1:.016,col:i%4===2?colD:col,zUp:.25}); // 瀏海厚 0.018
    }
    for(let i=0;i<5;i++){                               // fine strands over the top
      const lon=kernel.lerp(-.72,.72,i/4)+(R()-.5)*.12;
      SL(c,lon*.8,.118,lon,(opt.tip==null?.030:opt.tip)+.018+Math.abs(lon)*.02,.018,
        {th:.013,bend:.016,out0:.006,out1:.024,zUp:.3});
    }
  }
  function sides(tipY,wid,lon0){
    [-1,1].forEach(s=>{
      SL(c,s*((lon0||1.08)-.18),.105,s*(lon0||1.08),tipY,wid||.038,
        {th:.022,bend:.010,out1:.012});
      SL(c,s*((lon0||1.08)+.16),.100,s*((lon0||1.08)+.30),tipY+.025,(wid||.038)*1.15,
        {th:.024,bend:.012,out1:.010,col:colD});
    });
  }
  function back(tipY,n,wid){
    /* Gemini 二包：後腦髮片寬 1.35x、髮尾外翹 .15rad（兩側各外展）貼合後腦曲面 */
    for(let i=0;i<(n||8);i++){
      const t=i/((n||8)-1),lon=Math.PI+kernel.lerp(-1.15,1.15,t);
      SL(c,lon,.095,lon+(t-.5)*.14+(t-.5)*2*.15,tipY+((i%2)?-.012:.008)+(R()-.5)*.008,(wid||.054)*1.35,
        {th:.028,bend:.016,out1:.030,col:i%3?col:colD});
    }
  }
  if(style==="hero"){                                // the swordsman: swept layers, windswept points
    crown(10,.028,.30,.42,.076);
    fringe({n:8,part:-.24,partGap:.020,tip:.010,sweep:.10,wid:.046});
    sides(-.055,.038,1.06);
    back(-.055,8,.056);
    [-1,1].forEach(s=>{                                 // two loose points at the nape
      const A=surf(Math.PI+s*.4,.02,.006);
      lockAB(fc,A,new kernel.V3(s*.055,-.115,-.125),Math.PI+s*.4,.036,{th:.020,bend:.03});
    });
    SL(c,-.5,.12,-.95,.075,.030,{th:.016,bend:.03,out1:.03,zUp:.5});  // cowlick
  }else if(style==="neat"){
    crown(10,.032,.42,.5,.074);
    fringe({n:8,part:-.58,partGap:.028,tip:.022,sweep:.16,wid:.046});
    sides(-.04,.036,1.10);
    back(-.045,8,.054);
  }else if(style==="crop"){
    crown(11,.040,.18,.38,.070);
    fringe({n:8,part:0,tip:.032,sweep:.04,wid:.044});
    sides(-.025,.034,1.12);
    back(-.035,8,.052);
  }else if(style==="old"){
    crown(10,.026,.55,1.02,.070);
    [-1,1].forEach(s=>{
      SL(c,s*.95,.095,s*1.18,-.075,.042,{th:.024,bend:.02,out1:.016});
      SL(c,s*1.3,.09,s*1.48,-.09,.046,{th:.026,bend:.02,out1:.014,col:colD});
    });
    back(-.085,8,.056);
  }else if(style==="long"){
    crown(10,.026,.22,.4,.074);
    fringe({n:8,part:0,partGap:.034,tip:.008,sweep:.14,wid:.044});
    [-1,1].forEach(s=>{                                 // face-framing locks to the chest
      lockAB(fc,surf(s*.92,.10,.002),new kernel.V3(s*.118,-.30,.055),s*1.05,.040,
        {th:.022,bend:.02,wave:.008});
      lockAB(fc,surf(s*1.2,.095,.002),new kernel.V3(s*.132,-.36,-.01),s*1.3,.046,
        {th:.026,bend:.025,col:colD,wave:.008});
    });
    for(let i=0;i<7;i++){                               // 動態長髮 7 片、6 節 sin 波浪（flow 組擺動）
      const t=i/6,lon=Math.PI+kernel.lerp(-1.12,1.12,t);
      const end=new kernel.V3(Math.sin(lon)*.128,-.46+Math.abs(t-.5)*.13-((i%2)?.035:0),
        Math.cos(lon)*.132);
      lockAB(fc,surf(lon,.085,.004),end,lon,.088,{th:.030,bend:.035,col:i%3?col:colD,wave:.012});
    }
    for(let i=0;i<6;i++){
      const t=i/5,lon=Math.PI+kernel.lerp(-.95,.95,t);
      const end=new kernel.V3(Math.sin(lon)*.138,-.34+Math.abs(t-.5)*.09-((i%2)?.025:0),
        Math.cos(lon)*.142);
      lockAB(fc,surf(lon,.11,.010),end,lon,.072,{th:.026,bend:.04,wave:.010});
    }
  }else if(style==="bun"){
    crown(10,.030,.30,.4,.072);
    fringe({n:8,part:0,partGap:.040,tip:.012,sweep:.17,wid:.043});
    sides(-.09,.030,1.06);
    back(-.04,8,.052);
    c.put(kernel.SPH(.056,20,14),col,0,.132,-.078,{k:kernel.K.hair,sx:1.14,sy:.94,sz:1.02});
    c.put(kernel.TOR(.052,.013),colD,0,.132,-.078,{k:kernel.K.hair,rx:1.25,rz:.4,sx:1.1});
    c.put(kernel.TOR(.048,.011),col,0,.138,-.080,{k:kernel.K.hair,rx:.7,rz:-.6});
    c.put(kernel.TOR(.040,.008),o.trim||kernel.BRASS,0,.112,-.066,{k:kernel.K.metal,rx:1.15});
    c.put(kernel.CYL(.0035,.0035,.19,6),kernel.BRASS,.012,.146,-.084,{k:kernel.K.metal,rz:1.38,ry:.25});
    c.put(new kernel.THREE.OctahedronGeometry(.013,0),kernel.CRIMSON,.102,.158,-.068,{k:kernel.K.metal,sy:1.5});
    c.put(kernel.CYL(.002,.002,.05,5),kernel.BRASS,.102,.128,-.068,{k:kernel.K.metal});
    c.put(kernel.SPH(.009,8,6),0x2fb8c9,.102,.100,-.068,{k:kernel.K.metal});
    [-1,1].forEach(s=>lockAB(fc,surf(Math.PI+s*.3,.09,.014),
      new kernel.V3(s*.05,-.10,-.135),Math.PI+s*.3,.026,{th:.016,bend:.04}));
  }else if(style==="braids"){                        // Lulu
    crown(10,.030,.2,.4,.072);
    fringe({n:8,part:0,tip:.014,sweep:.05,wid:.046});
    sides(-.03,.032,1.04);
    back(-.045,8,.054);
    [-1,1].forEach(s=>{
      for(let i=0;i<8;i++){
        const t=i/7;
        fc.put(kernel.SPH(.0195-t*.006,12,9),i%2?colD:col,
          s*(.100+Math.sin(t*2.4)*.010+(i%2?.006:-.006)),.005-i*.046,-.010-t*.018,
          {k:kernel.K.hair,sx:1.2,sy:1.3,sz:.92,rz:s*(i%2?.6:-.6)});
      }
      fc.put(kernel.TOR(.019,.008),kernel.CRIMSON,s*.103,-.330,-.030,{k:kernel.K.cloth,rx:Math.PI/2-.2});
      fc.put(kernel.lockGeo(.075,.030,.018,.018,0),col,s*.103,-.336,-.030,{k:kernel.K.hair,rz:s*.1});
      [-1,1].forEach(q=>c.put(kernel.SPH(.024,10,8),kernel.CRIMSON,s*.096+q*.022,.056,-.004,
        {k:kernel.K.cloth,sx:1.55,sy:.6,sz:.38,rz:q*.5,ry:s*.5}));
      c.put(kernel.SPH(.011,8,6),kernel.shadeC(kernel.CRIMSON,.7),s*.096,.056,.004,{k:kernel.K.cloth});
    });
  }else{
    crown(10,.032,.26,.45,.074);
    fringe({n:8,part:((o.seed||7)%3-1)*.32,partGap:.02,tip:.016,sweep:.08,wid:.045});
    sides(-.048,.037,1.08);
    back(-.05,8,.055);
  }
  if(style!=="old"){
    [-1,1].forEach(s=>{                                 // 鬢角各 2 束：寬 0.024、長至下巴下 0.04
      lockAB(fc,surf(s*1.02,.02,.008),new kernel.V3(s*.080,-.158,.030),s*1.05,.024,
        {th:.016,bend:.014,wave:.004});
      lockAB(fc,surf(s*1.22,.03,.006),new kernel.V3(s*.088,-.148,.002),s*1.25,.024,
        {th:.016,bend:.016,col:colD,wave:.004});
    });
    for(let i=0;i<7;i++){                               // 外翹束 7 束 bend 0.018–0.026
      const lon=kernel.lerp(-2.4,2.4,i/6)+((o.seed||7)%3-1)*.12;
      if(Math.abs(lon)<.55)continue;
      SL(c,lon*.86,.108,lon,.045+(i%2)*.02,.028,
        {th:.015,bend:.018+(i%3)*.004,out0:.004,out1:.038,col:i%3?col:colD,zUp:.4});
    }
    lockAB(c,surf(.18,.124,.002),new kernel.V3(.035,.190,-.015),.2,.016,
      {th:.010,bend:.022,zUp:.6});                      // 呆毛
    if((o.seed||7)%2)lockAB(c,surf(-.12,.126,.002),new kernel.V3(-.028,.178,-.028),-.15,.013,
      {th:.009,bend:.018,col:colD,zUp:.6});
  }
  /* beard: locks along the jaw, a moustache, lips left clear */
  if(o.beard){
    const bc=kernel.shadeC(o.beard,1.5,8),bcD=kernel.shadeC(o.beard,1.12,4);
    const bl=o.beardLen||(o.old?.23:.105);
    for(let i=0;i<11;i++){
      const t=i/10,lon=kernel.lerp(-1.02,1.02,t);
      const len=bl*(1-Math.pow(Math.abs(lon)/1.02,1.7)*.5)+((i%2)?.014:0);
      const A=surf(lon,-.066+Math.abs(lon)*.030,.008);
      lockAB(fc,A,new kernel.V3(A.x*1.04,A.y-len,A.z+.028*(1-Math.abs(lon))+.006),lon,.042,
        {th:.028,bend:.022,col:i%3?bc:bcD});
    }
    for(let i=0;i<8;i++){
      const t=i/7,lon=kernel.lerp(-.78,.78,t);
      const A=surf(lon,-.078,.016);
      lockAB(fc,A,new kernel.V3(A.x,A.y-bl*.8*(1-Math.abs(lon)*.32),A.z+.030),lon,.036,
        {th:.024,bend:.028,col:i%2?bc:bcD});
    }
    [-1,1].forEach(s=>{
      const A=surf(s*.10,-.060,.018);
      lockAB(c,A,new kernel.V3(s*.052,-.108,.098),s*.3,.030,{th:.018,bend:.014,col:bc});
      SL(c,s*1.14,.02,s*1.10,-.075,.032,{th:.020,bend:.010,out1:.010,col:bc});
      /* Gemini 二包：鬍鬚接縫——鬢角→下顎→鬍體三束橋接，消守門人/馬伕頰邊斷層 */
      const B1=surf(s*1.22,.015,.006), B2=surf(s*1.08,-.085,.012), B3=surf(s*.92,-.105,.014);
      lockAB(fc,B1,new kernel.V3(B2.x*1.02,B2.y-bl*.55,B2.z+.012),s*1.15,.040,
        {th:.026,bend:.020,col:bc});
      lockAB(fc,B2,new kernel.V3(B3.x,B3.y-bl*.72,B3.z+.022),s*1.0,.042,
        {th:.028,bend:.022,col:bcD});
      lockAB(fc,B3,new kernel.V3(B3.x*.92,B3.y-bl*.88,B3.z+.030),s*.85,.040,
        {th:.026,bend:.024,col:bc});
    });
    /* 頷下收束：鬍底中央一束往內收，長鬍（守門人）不散開露頸 */
    {const A=surf(0,-.10,.020);
     lockAB(fc,A,new kernel.V3(0,A.y-bl*1.02,A.z+.018),0,.046,{th:.030,bend:.026,col:bcD});}
  }
  hair.add(c.mesh());
  if(fc.list.length)flow.add(fc.mesh());
  hair.add(flow);
  return {hair:hair,flow:flow};
}

/* Holy Dragon sentinel helm: dome, visor slit, cheek guards, wing fins, plume */
function helmetBuild(o){
  const c=new kernel.CCol(),fc=new kernel.CCol();
  const steel=kernel.SILVER,dark=kernel.STEELD,plume=o.plume||0x2b4d78;
  const dome=headGeo(o,.020),p=dome.attributes.position,idx=dome.index.array,keep=[];
  for(let i=0;i<idx.length;i+=3){
    let x=0,y=0,z=0;
    for(let j=0;j<3;j++){x+=p.getX(idx[i+j])/3;y+=p.getY(idx[i+j])/3;z+=p.getZ(idx[i+j])/3}
    const lon=Math.atan2(x,z);
    const thr=Math.cos(lon)>.55?.030:-.075;          // face opening
    if(y>thr)keep.push(idx[i],idx[i+1],idx[i+2]);
  }
  dome.setIndex(keep);
  c.put(dome,steel,0,.008,-.006,{k:kernel.K.metal});
  c.put(kernel.TOR(.108,.010),kernel.BRASS,0,.032,-.004,{k:kernel.K.metal,rx:Math.PI/2+.06,sx:1,sz:1.08});
  c.put(kernel.RB(.030,.016,.20,.006),kernel.BRASS,0,.150,-.012,{k:kernel.K.metal,rx:-.08});   // crest rail
  // nasal and brow guard
  c.put(kernel.ringsGeo([{y:.045,x:.016,z:.010,zo:.108},{y:-.01,x:.013,z:.009,zo:.114},
    {y:-.055,x:.017,z:.008,zo:.104}],10,{capTop:true,capBot:true}),steel,0,0,0,{k:kernel.K.metal});
  c.put(kernel.TOR(.104,.009),dark,0,.042,-.002,{k:kernel.K.metal,rx:Math.PI/2+.10,sz:1.1});
  [-1,1].forEach(s=>{
    // cheek guards sweeping to the jaw
    c.put(kernel.ringsGeo([{y:.03,x:.030,z:.052},{y:-.04,x:.026,z:.048,zo:.008},
      {y:-.105,x:.016,z:.034,zo:.020}],12,{capTop:.01,capBot:.01}),
      steel,s*.088,0,.028,{k:kernel.K.metal,ry:s*.35,rz:s*.06});
    c.put(kernel.TOR(.020,.006),kernel.BRASS,s*.100,.018,.030,{k:kernel.K.metal,ry:Math.PI/2});
    // dragon wing fins
    for(let i=0;i<4;i++)
      c.put(kernel.lockGeo(.155-i*.020,.046-i*.005,.009,-.04,0),i%2?dark:steel,
        s*(.092+i*.008),.060+i*.016,-.040-i*.010,
        {k:kernel.K.metal,ry:s*1.9,rx:2.35-i*.20,rz:s*(.35-i*.10)});
  });
  // aventail of mail under the rim
  c.put(kernel.ringsGeo([{y:-.06,x:.100,z:.104,zo:-.010},{y:-.105,x:.108,z:.112,zo:-.012},
    {y:-.145,x:.116,z:.120,zo:-.014,fold:.025,foldN:12}],22),0x9aa4ae,0,0,0,{k:kernel.K.mail});
  // plume: layered dyed locks along the crest, in the sway group
  const pc=kernel.shadeC(plume,1.6,10),pcD=kernel.shadeC(plume,1.15,4);
  for(let i=0;i<11;i++){
    const t=i/10,z=kernel.lerp(.085,-.115,t),y=.158-Math.pow(Math.abs(t-.42),2)*.10;
    fc.put(kernel.lockGeo(.115-Math.abs(t-.45)*.05,.060,.026,.04,0),i%3?pc:pcD,0,y,z,
      {k:kernel.K.hair,rx:3.05-t*.75,rz:(i%2?.08:-.08)});
    fc.put(kernel.lockGeo(.09,.046,.020,.035,0),pcD,(i%2?.016:-.016),y-.012,z-.008,
      {k:kernel.K.hair,rx:2.95-t*.7,rz:(i%2?.26:-.26)});
  }
  c.put(kernel.CYL(.046,.058,.15,12),kernel.mixC(o.skin||kernel.SKIN,0xc08a6a,.18),0,-.16,0,{k:kernel.K.skin});
  const hair=new kernel.THREE.Group(),flow=new kernel.THREE.Group();
  hair.add(c.mesh());flow.add(fc.mesh());hair.add(flow);
  return {hair:hair,flow:flow};
}

function headBuild(o){
  o=Object.assign({},o||{});
  o.female=o.female||o.dress; o.child=o.child||(o.scale&&o.scale<.8);
  const g=new kernel.THREE.Group();
  const face=new kernel.THREE.Mesh(headGeo(o),kernel.faceMat(o));
  face.castShadow=true;face.receiveShadow=true;g.add(face);
  face.onBeforeRender=()=>{if(kernel.animeTime)kernel.animeTime.value=performance.now()/1000};
  const hb=o.helmet?helmetBuild(o):hairBuild(o);
  g.add(hb.hair);
  g.userData.hair=hb.hair;g.userData.flow=hb.flow;
  return g;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.headBuild = headBuild;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;
}
