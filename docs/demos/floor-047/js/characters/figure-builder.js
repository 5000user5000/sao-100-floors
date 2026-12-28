/**
 * 第 47 層 回憶之丘與繁花之城 — 人物組裝與姿勢
 * 職責：身體零件、組裝、程序化姿勢與次級擺動
 * 來源：原單檔 index.html 第 3201–3664 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：CC, CYL, M, MM, RBOX, TAU, TOR, TOR_Y0, TOR_Y1, V3, bodyMat, bowItems, buildHair, cMix, cShade, clamp, clothStrip, faceCanvas, facePatchGeo, headDims, headPoint, lathe, lerp, meshOf, mulberry, paintVC, prepC, ringsGeo, rng, sball, skirtCanvas, smallFlower, sstep, tex, torsoCanvas
 * 匯出（kernel 共享）：makeChar, poseChar
 */

let kernel;


/* ---------- 身體零件 ---------- */
function tubeGeo(pts,r0,r1,seg,rad){
  const curve=new kernel.THREE.CatmullRomCurve3(pts.map(p=>Array.isArray(p)?new kernel.V3(...p):p));
  seg=seg||10;rad=rad||7;
  const frames=curve.computeFrenetFrames(seg,false);
  const P=[],U=[],I=[];
  for(let i=0;i<=seg;i++){
    const t=i/seg,p=curve.getPoint(t),r=kernel.lerp(r0,r1,t);
    const N=frames.normals[i],B=frames.binormals[i];
    for(let k=0;k<=rad;k++){const a=k/rad*kernel.TAU;
      const d=N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B,Math.sin(a));
      P.push(p.x+d.x*r,p.y+d.y*r,p.z+d.z*r);U.push(k/rad,t);
      if(i&&k<rad){const b=(i-1)*(rad+1)+k;I.push(b,b+rad+1,b+1,b+1,b+rad+1,b+rad+2)}}
  }
  const g=new kernel.THREE.BufferGeometry();
  g.setAttribute("position",new kernel.THREE.BufferAttribute(new Float32Array(P),3));
  g.setAttribute("uv",new kernel.THREE.BufferAttribute(new Float32Array(U),2));
  g.setIndex(I);g.computeVertexNormals();return g;
}

function limbCol(col,opts){ // 肢體烘焙光影：正面亮/側背暗/關節影
  opts=opts||{};
  return (x,y,z,a,t)=>{
    let c=kernel.CC(typeof col==="function"?col(y,t,a):col);
    const f=.5+.5*Math.cos(a);
    c.multiplyScalar(.86+.17*f);
    if(opts.aoTop)c.multiplyScalar(1-opts.aoTop*Math.exp(-t*5));
    if(opts.aoBot)c.multiplyScalar(1-opts.aoBot*Math.exp(-(1-t)*5));
    return c;
  };
}

function handItems(side,col,opts){
  opts=opts||{};
  const s=opts.s||1, grip=opts.grip||0, items=[];
  const palm=kernel.sball(.036*s,16,12),p=palm.attributes.position;
  for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const t=kernel.clamp(-y/(.036*s),0,1);
    x*=(0.80+t*.20); z*=.40; y*=1.22;
    z-=Math.pow(Math.abs(x)/(.04*s),2)*.006*s;                            // 掌心微凹
    p.setXYZ(i,x,y,z)}
  palm.computeVertexNormals();
  items.push([kernel.paintVC(palm,(x,y,z)=>kernel.CC(col).multiplyScalar(.92+.12*kernel.clamp(z/(.02*s)+.5,0,1))),
    kernel.M(0,-.038*s,.002,0,.06,0)]);
  const fl=[.056,.064,.061,.050], fx=[-.0245,-.0082,.0085,.024];
  for(let i=0;i<4;i++){
    const x=fx[i]*s*(side>0?1:1), L=fl[i]*s;
    const curl=(opts.curl!==undefined?opts.curl:.38)+grip*1.5+i*.05;
    const a1=curl*.55,a2=curl*1.15,a3=curl*1.7;
    const p0=new kernel.V3(x,-.078*s,.004);
    const p1=p0.clone().add(new kernel.V3(x*.12,-Math.cos(a1)*L*.42,-Math.sin(a1)*L*.42));
    const p2=p1.clone().add(new kernel.V3(0,-Math.cos(a2)*L*.32,-Math.sin(a2)*L*.32));
    const p3=p2.clone().add(new kernel.V3(0,-Math.cos(a3)*L*.28,-Math.sin(a3)*L*.28));
    items.push([tubeGeo([p0,p1,p2,p3],.0088*s,.0056*s,10,7),kernel.M(),col]);
    items.push([kernel.sball(.0054*s,8,7),kernel.M(p3.x,p3.y,p3.z),col]);
    if(!opts.glove)items.push([kernel.sball(.0058*s,8,6),
      kernel.M(p3.x,p3.y+.004*s,p3.z+.0045*s,0,-.5,0,.85,1.25,.4),0xf2c4bc]);   // 指甲
  }
  const tx=-side*.034*s;                                                  // 拇指
  const t0=new kernel.V3(tx,-.038*s,.006);
  const t1=t0.clone().add(new kernel.V3(-side*.016*s,-.034*s,.010*s-grip*.012));
  const t2=t1.clone().add(new kernel.V3(side*(.004+grip*.02)*s,-.030*s,-.002-grip*.014));
  items.push([tubeGeo([t0,t1,t2],.0095*s,.006*s,8,7),kernel.M(),col]);
  items.push([kernel.sball(.0062*s,8,7),kernel.M(t2.x,t2.y,t2.z),col]);
  return items;
}

function footGeo(o,opts){ // 靴/鞋面放樣（踝關節為原點，鞋底 y=-.09）
  opts=opts||{};
  const F=o.female, L=opts.len||(F?.225:.255), W=opts.w||(F?.043:.049);
  const secs=[ // [z, 半寬, 鞋面高(相對鞋底), 鞋底抬升]
    [-.082,.72,.105,opts.heel||.03],[-.06,.88,.118,opts.heel||.03],
    [-.02,.94,.112,(opts.heel||.03)*.72],[.03,.96,.088,(opts.heel||.03)*.34],
    [.080,1.0,.066,.006],[.122,.97,.054,.004],[.152,.84,.045,.007],
    [L-.048,.58,.037,.013],[L-.026,.20,.028,.020]];
  const N=10,P=[],U=[],I=[];
  secs.forEach((sc,j)=>{
    for(let i=0;i<=N;i++){
      const t=i/N, a=Math.PI*(1-t);
      const x=Math.cos(a)*W*sc[1];
      const y=-.09+sc[3]+Math.pow(Math.sin(a),.78)*sc[2];
      P.push(x,y,sc[0]);U.push(t,j/(secs.length-1));
      if(j&&i<N){const b=(j-1)*(N+1)+i;I.push(b,b+1,b+N+1,b+1,b+N+2,b+N+1)}
    }
  });
  const g=new kernel.THREE.BufferGeometry();
  g.setAttribute("position",new kernel.THREE.BufferAttribute(new Float32Array(P),3));
  g.setAttribute("uv",new kernel.THREE.BufferAttribute(new Float32Array(U),2));
  g.setIndex(I);g.computeVertexNormals();return g;
}

function makeChar(o){
  o=Object.assign({skin:0xffe4d2, // 皮膚基色 #FFE4D2（無噪點）hair:0x4a3226,style:"long",top:0x7a9ab0,top2:0xf4ecd8,
    bottom:0x5a4a3c,boots:0x4a3626,eyes:"#4a6e8a",face:"kind",female:true,scale:1},o);
  o.seed=o.seed||(((o.hair^ (o.top<<3) ^ (o.bottom<<1))>>>0)%90000);
  if(!o.female&&!o.vest&&!o.coat)o.robe=true;
  const F=o.female, R=kernel.mulberry(52000+o.seed);
  const rig=o.kid?
    {hipsY:.84,torsoY:.075,headY:.35,headC:.146,shY:.325,shX:.142,ua:.235,fa:.205,hipX:.082,thigh:.37,shin:.35,sy:.82}:
    {hipsY:.96,torsoY:.09,headY:.465,headC:.172,shY:.39,shX:F?.162:.198,ua:.285,fa:.255,hipX:F?.091:.097,thigh:.46,shin:.38,sy:1}; // 7.5頭身 crown≈1.80 chin≈1.57 肩y1.44 骨盆y0.96 膝y0.48
  const root=new kernel.THREE.Group();
  const hips=new kernel.THREE.Group();hips.position.y=rig.hipsY;root.add(hips);
  const torso=new kernel.THREE.Group();torso.position.y=rig.torsoY;hips.add(torso);
  const dyn=[];
  /* 骨盆（裙內襯褲 / 長褲上段） */
  {
    const col=o.dress?(o.top2||0xf4ecd8):o.bottom;
    const rings=[[.13,.128,.092],[.075,.150,.103],[.01,.162,.110],[-.055,.156,.106],
      [-.11,.136,.094],[-.15,.104,.078],[-.17,.062,.058]].map(([y,rx,rz])=>
      ({y:y*rig.sy,rx:rx*(F?.94:.98),rz,cz:-.004})); // 骨盆半寬 女≈0.152／男≈0.159
    hips.add(kernel.meshOf([[kernel.ringsGeo(rings,28,{
      deform:(x,y,z,a)=>{ if(z<0)z-=.012*Math.exp(-Math.pow((y+.02)/.09,2))*Math.pow(Math.abs(Math.cos(a)),2);
        return [x,y,z]},
      col:limbCol(o.dress?kernel.cShade(col,-.03):col,{aoBot:.18})}),kernel.M()]],kernel.bodyMat));
  }
  /* 軀幹：雕塑放樣 + 服裝紋理 */
  {
    const prof=F?
      [[-.16,.146,.103],[-.08,.160,.110],[-.02,.146,.100],[.04,.114,.082],[.10,.113,.081],
       [.16,.129,.091],[.22,.141,.099],[.28,.138,.094],[.34,.131,.087],[.39,.119,.080],
       [.43,.086,.066],[.46,.047,.042],[.48,.036,.032]]:
      [[-.16,.147,.104],[-.08,.154,.109],[-.02,.145,.101],[.04,.137,.097],[.10,.139,.097],
       [.17,.151,.103],[.24,.165,.109],[.30,.167,.107],[.36,.159,.099],[.405,.137,.087],
       [.44,.089,.067],[.465,.050,.044],[.48,.038,.034]];
    const rings=prof.map(([y,rx,rz])=>({y:y*rig.sy,rx:rx*(o.kid?.88:F?1.06:1.10),rz:rz*(o.kid?.88:1), // 胸半寬 女≈0.150／男≈0.184、腰 女≈0.120／男≈0.151
      v:(y-kernel.TOR_Y0)/(kernel.TOR_Y1-kernel.TOR_Y0)}));
    const geo=kernel.ringsGeo(rings,36,{deform:(x,y,z,a)=>{
      const yy=y/rig.sy;
      if(F&&!o.kid&&z>0) // 胸型
        z+=.032*Math.exp(-(Math.pow((Math.abs(x)-.066)/.058,2)+Math.pow((yy-.225)/.078,2)));
      if(!F&&z>0)z+=.012*Math.exp(-(Math.pow((Math.abs(x)-.075)/.07,2)+Math.pow((yy-.27)/.07,2)));
      if(z<0)z-=.008*Math.exp(-(Math.pow((Math.abs(x)-.07)/.06,2)+Math.pow((yy-.32)/.09,2))); // 肩胛
      y-=kernel.sstep(.34,.48,yy)*Math.pow(Math.abs(Math.sin(a)),1.6)*.062*rig.sy;  // 肩斜
      return [x,y,z];
    }});
    const ttex=kernel.tex(kernel.torsoCanvas(o),false);ttex.anisotropy=8;
    const tm=new kernel.THREE.Mesh(geo,new kernel.THREE.MeshStandardMaterial({map:ttex,roughness:.85,metalness:0,envMapIntensity:.5})); // 布 0.85/0
    tm.castShadow=true;torso.add(tm);
  }
  /* 脖子與軀幹配件 */
  {
    const items=[];
    items.push([kernel.ringsGeo([[.36,.060,.054],[.41,.049,.045],[.46,.045,.042],[.52,.049,.045],[.55,.044,.041]]
      .map(([y,rx,rz])=>({y:y*rig.sy,rx,rz,cz:.004})),20,
      {col:limbCol(kernel.cShade(o.skin,-.035),{aoTop:.1})}),kernel.M()]);
    if(o.coat){
      /* 立領 + 銀邊 + 肩章 */
      items.push([kernel.ringsGeo([[.405,.094,.084],[.45,.086,.078],[.50,.082,.074],[.525,.086,.078]] // 領口 +0.012
        .map(([y,rx,rz])=>({y,rx,rz,cz:-.002})),26,{a0:.55,a1:kernel.TAU-.55,
        col:limbCol(kernel.cShade(o.top,.02))}),kernel.M()]);
      items.push([tubeGeo(Array.from({length:13},(_,i)=>{
        const a=kernel.lerp(.55,kernel.TAU-.55,i/12);
        return [Math.sin(a)*.074,.525,Math.cos(a)*.066-.002]}),.0045,.0045,24,6),kernel.M(),0xc8d8e4]);
      for(const s of [-1,1]){
        items.push([kernel.RBOX(.105,.013,.072,.006),kernel.M(s*.168,.424,-.002,0,0,s*-.22),0x2a4258]);
        items.push([kernel.RBOX(.108,.006,.075,.003),kernel.M(s*.168,.417,-.002,0,0,s*-.22),0xc9a04d]);
        items.push([kernel.sball(.012,10,8),kernel.M(s*.128,.438,-.002),0xe8c96a]);
      }
      /* 圍巾：貼頸雙圈 + 結 + 動態短尾 */
      for(const [wy,wr,wt] of [[.462,.058,.026],[.436,.064,.028]]){
        const wrap=new kernel.THREE.TorusGeometry(wr,wt,12,26);
        const wp=wrap.attributes.position;
        for(let i=0;i<wp.count;i++){const x=wp.getX(i),y=wp.getY(i),z=wp.getZ(i);
          wp.setXYZ(i,x,y*.80+Math.sin(Math.atan2(y,x)*7)*.005,z)}
        wrap.computeVertexNormals();
        items.push([kernel.paintVC(wrap,(x,y,z)=>kernel.CC(o.scarf).multiplyScalar(.86+.18*kernel.clamp(y*9+.5,0,1))),
          kernel.M(0,wy,.004,0,Math.PI/2-.10,0,1,1,.9)]);
      }
      items.push([kernel.sball(.030,12,10),kernel.M(.055,.425,.062,0,.3,.4,1.1,.85,.8),kernel.cShade(o.scarf,-.05).getHex()]);
      const sg=new kernel.THREE.Group();sg.position.set(.058,.425,.058);torso.add(sg);
      dyn.push({g:sg,ph:2.2,amp:1.1,bx:0,bz:0,cloth:true});
      sg.add(kernel.meshOf([
        [kernel.clothStrip([[0,0,0],[.030,-.09,.030],[.018,-.18,.046],[.036,-.255,.040]],.034,
          o.scarf,kernel.cShade(o.scarf,.06),{nrm:new kernel.V3(.25,0,1).normalize(),ridge:.2,seg:12}),kernel.M()],
        [kernel.clothStrip([[-.008,-.008,-.006],[-.038,-.09,.020],[-.030,-.18,.036],[-.048,-.24,.030]],.029,
          kernel.cShade(o.scarf,-.06),o.scarf,{nrm:new kernel.V3(-.2,0,1).normalize(),ridge:.18,seg:12}),kernel.M()],
      ],new kernel.THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:0,side:kernel.THREE.DoubleSide}))); // 圍巾布 0.85/0
      /* 腰間藥水瓶 + 錢袋 */
      items.push([kernel.lathe([[.001,0],[.026,.004],[.030,.035],[.014,.068],[.014,.085],[.018,.09]],14),
        kernel.M(-.150,-.108,.062,0,0,.12),0x3fae8a]);
      items.push([kernel.CYL(.013,.013,.022,9),kernel.M(-.156,-.012,.062,0,0,.12),0x8a6a42]);
      items.push([kernel.sball(.038,12,10),kernel.M(.156,-.082,.028,0,0,0,.9,1.1,.8),0x543c24]);
      items.push([kernel.TOR(.026,.007),kernel.M(.156,-.042,.028,0,Math.PI/2),0xc9a04d]);
    }
    if(o.robe){ /* 金鍊花墜 */
      items.push([tubeGeo([[-.055,.47,.045],[-.07,.40,.082],[0,.365,.098],[.07,.40,.082],[.055,.47,.045]],
        .0035,.0035,20,6),kernel.M(),0xc9a04d]);
      kernel.smallFlower(.030,0xf2e3c8,0xc9a04d).forEach(([gg,mm,cc])=>
        items.push([gg,kernel.MM(kernel.M(0,.345,.102,0,1.35),mm),cc]));
    }
    if(F&&!o.kid&&!o.apron&&!o.bow){ /* 項鍊 */
      items.push([tubeGeo([[-.042,.462,.030],[-.055,.425,.058],[0,.408,.068],[.055,.425,.058],[.042,.462,.030]],
        .0022,.0022,20,5),kernel.M(),0xe8c96a]);
      items.push([kernel.sball(.009,10,8),kernel.M(0,.400,.070,0,0,0,.8,1.3,.6),
        kernel.CC(o.eyes).getHex()]);
    }
    if(o.bow&&F){ /* 胸前蝴蝶結 */
      const by=o.apron?.375:.335;
      kernel.bowItems(.062,o.bow,0xf2c94c).forEach(([gg,mm,cc])=>
        items.push([gg,kernel.MM(kernel.M(0,by,.100,0,-.12),mm),cc]));
    }
    if(o.bow&&!F)kernel.bowItems(.040,o.bow).forEach(([gg,mm,cc])=>   // 新郎領結
      items.push([gg,kernel.MM(kernel.M(0,.438,.082,0,-.1),mm),cc]));
    if(o.dress&&(o.style==="twin"||o.hat==="crown"||o.hat==="veil")){ /* 背後大蝴蝶結 */
      kernel.bowItems(o.hat==="veil"?.085:.072,o.bow||o.top2,0xf2c94c).forEach(([gg,mm,cc])=>
        items.push([gg,kernel.MM(kernel.M(0,.055,-.115,Math.PI,.15),mm),cc]));
    }
    if(o.scarf&&F){ /* 披肩 */
      const sh=new kernel.THREE.TorusGeometry(.118,.019,12,28);
      items.push([kernel.paintVC(sh,(x,y,z)=>kernel.CC(o.scarf).multiplyScalar(.9+.14*kernel.clamp(y*7+.5,0,1))),
        kernel.M(0,.408,-.005,0,Math.PI/2-.22,0,1.22,1,.90)]);
      items.push([kernel.sball(.020,10,8),kernel.M(0,.385,.098),0xc9a04d]);
    }
    torso.add(kernel.meshOf(items,kernel.bodyMat));
  }
  /* 裙 / 外套下襬 / 長袍（可擺動，雙層） */
  let skirt=null;
  if(o.dress||o.coat||o.robe){
    skirt=new kernel.THREE.Group();skirt.position.y=rig.sy*.12;hips.add(skirt);
    const len=o.coat?.70:o.robe?.74:(o.skirtLen||.54);
    const flare=o.flare||.3;
    const hemRx=o.coat?.252:o.robe?.235:(.188+flare*.30+len*.055);
    const stex=kernel.tex(kernel.skirtCanvas(o),false);stex.anisotropy=8;
    const smat=new kernel.THREE.MeshStandardMaterial({map:stex,roughness:o.hat==="veil"?.58:.80,metalness:0, // 呢 0.80/0
      side:kernel.THREE.DoubleSide,envMapIntensity:.55});
    const prof=t=>{ // t 0 腰 → 1 襬
      const hip=Math.exp(-Math.pow((t-.13)/.13,2));
      const rx=kernel.lerp(.121,hemRx,Math.pow(t,o.coat?1.25:.78))+hip*.032*(o.coat?.4:1);
      return {rx,rz:rx*.88};
    };
    const mkRings=(t0,t1,n,v0,v1,scale)=>Array.from({length:n},(_,i)=>{
      const t=kernel.lerp(t0,t1,i/(n-1)),p=prof(kernel.clamp(t,0,1));
      return {y:kernel.lerp(.025,-len,kernel.clamp(t,0,1.06)),rx:p.rx*(scale||1),rz:p.rz*(scale||1),
        cz:-.012*t,v:kernel.lerp(v0,v1,i/(n-1))};});
    const pleat=(amp,n)=>(x,y,z,a,t)=>{
      let k=amp*(0.25+t);
      if(o.apron)k*= .30+.70*kernel.sstep(.7,1.25,Math.abs(a));
      const s=1+k*Math.sin(a*n);
      return [x*s, y+Math.sin(a*n+1.1)*.007*Math.pow(t,3)+Math.cos(a)*.011*t, z*s];
    };
    if(o.coat){
      const items=[
        [kernel.ringsGeo(mkRings(0,1,10,1,.145),40,{a0:.52,a1:kernel.TAU-.52,deform:pleat(.026,14)}),kernel.M()],
      ];
      const cm=new kernel.THREE.Mesh(kernel.THREE.BufferGeometryUtils.mergeGeometries(
        items.map(([gg,mm])=>kernel.prepC(gg,mm,0xffffff)),false),smat);
      cm.castShadow=true;skirt.add(cm);
      const trim=[];
      for(const s of [-1,1])trim.push([tubeGeo(Array.from({length:9},(_,i)=>{
        const t=i/8,p=prof(t),a=s*.52;
        return [Math.sin(a)*p.rx*1.01,kernel.lerp(.04,-len,t),Math.cos(a)*p.rz*1.01-.012*t]}),
        .005,.005,16,6),kernel.M(),0xc8d8e4]);
      skirt.add(kernel.meshOf(trim,kernel.bodyMat));
    }else{
      const items=[
        [kernel.ringsGeo(mkRings(0,1,11,1,.145),56,{deform:pleat(o.robe?.034:.052,14)}),kernel.M()],
      ];
      if(!o.robe)items.push(
        [kernel.ringsGeo(mkRings(.30,1.045,8,.145,0,.945),48,{deform:pleat(.046,18)}),kernel.M()]);
      const cm=new kernel.THREE.Mesh(kernel.THREE.BufferGeometryUtils.mergeGeometries(
        items.map(([gg,mm])=>kernel.prepC(gg,mm,0xffffff)),false),smat);
      cm.castShadow=true;skirt.add(cm);
    }
  }
  /* 頭：雕塑頭模 + 耳朵 + 臉 + 頭髮 */
  const head=new kernel.THREE.Group();head.position.y=rig.headY;torso.add(head);
  const C=new kernel.V3(0,rig.headC,.004);
  let faceMesh,faceOpen,faceClosed;
  {
    const hg=kernel.sball(1,44,32);hg.rotateY(-Math.PI/2);
    const p=hg.attributes.position,u=new kernel.V3();
    for(let i=0;i<p.count;i++){u.fromBufferAttribute(p,i).normalize();
      const q=kernel.headPoint(u,o);p.setXYZ(i,q.x+C.x,q.y+C.y,q.z+C.z)}
    hg.computeVertexNormals();
    const items=[[kernel.paintVC(hg,(x,y,z)=>{
      let c=kernel.CC(o.skin); // 基色→陰影 #E8B29A（平滑漸層、無噪點）
      c.lerp(kernel.CC(0xe8b29a),.45*(1-kernel.clamp((y-C.y)*4+.5,0,1))+(z<-.04?.12:0));
      return c;
    }),kernel.M()]];
    for(const s of [-1,1]){ /* 耳朵 */
      const eg=kernel.sball(.026,14,11),ep=eg.attributes.position;
      for(let i=0;i<ep.count;i++){let x=ep.getX(i),y=ep.getY(i),z=ep.getZ(i);
        ep.setXYZ(i,x*.38,y*1.25,z*.72-Math.abs(y)*.18)}
      eg.computeVertexNormals();
      items.push([kernel.paintVC(eg,(x,y,z)=>kernel.cMix(o.skin,0xe8b29a,kernel.clamp(.5-z*9,0,.55))),
        kernel.M(s*(kernel.headDims(o).rx-.004),C.y-.012,-.004,0,0,s*.10)]);
      if(F&&!o.kid&&o.style!=="bob"){
        items.push([kernel.sball(.006,8,7),kernel.M(s*(kernel.headDims(o).rx+.002),C.y-.048,-.002),0xe8c96a]);
        items.push([kernel.sball(.0085,9,8),kernel.M(s*(kernel.headDims(o).rx+.002),C.y-.072,-.002,0,0,0,.75,1.35,.75),
          kernel.CC(o.eyes).getHex()]);
      }
    }
    head.add(kernel.meshOf(items,kernel.bodyMat));
    faceOpen=kernel.tex(kernel.faceCanvas(o,false),false);faceClosed=kernel.tex(kernel.faceCanvas(o,true),false);
    faceOpen.anisotropy=8;faceClosed.anisotropy=8;
    faceMesh=new kernel.THREE.Mesh(kernel.facePatchGeo(o,C),new kernel.THREE.MeshStandardMaterial({
      map:faceOpen,transparent:true,roughness:o.hero?.52:.72,metalness:0,depthWrite:false,envMapIntensity:.45, // 皮膚 0.72/0
      emissive:0xffffff,emissiveMap:o.hero?faceOpen:null,emissiveIntensity:o.hero?.20:0, // hero 臉遠距可讀（toon 試點）
      polygonOffset:true,polygonOffsetFactor:-2}));
    faceMesh.renderOrder=2;head.add(faceMesh);
    dyn.push(...kernel.buildHair(o,C,R,head));
  }
  /* 手臂 */
  function arm(side){
    const sh=new kernel.THREE.Group();sh.position.set(side*rig.shX,rig.shY,0);torso.add(sh);
    const items=[], sleeve=o.top;
    const capR=F?.050:.060;
    { const cg=kernel.sball(capR,18,14),cp=cg.attributes.position;
      for(let i=0;i<cp.count;i++){let x=cp.getX(i),y=cp.getY(i),z=cp.getZ(i);
        const t=kernel.clamp(-y/capR,0,1);
        cp.setXYZ(i,x*(1-t*.22),y*1.45,z*(1-t*.18))}
      cg.computeVertexNormals();
      items.push([kernel.paintVC(cg,(x,y,z)=>kernel.CC(sleeve).multiplyScalar(.9+.14*kernel.clamp(y*7+.5,0,1))),
        kernel.M(side*.002,-.012,0,0,0,side*-.12)]); }
    if(o.coat){ // 肩甲 +0.025 外擴（合併進手臂 mesh，不加 draw call）
      items.push([kernel.sball(.068,16,12),kernel.M(side*.025,.038,0,0,0,side*-.18,1.05,.52,1.18),0x8a9aa8]);
      items.push([kernel.TOR(.062,.006),kernel.M(side*.025,.012,0,0,Math.PI/2,0,1,1.15,1),0xc9a04d]);
    }
    if(o.puff){
      const pg=kernel.sball(.061,22,17),p=pg.attributes.position;
      for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const a=Math.atan2(z,x),t=kernel.clamp(-y/.061,0,1);
        const g2=1+Math.sin(a*9)*.075*(0.3+t*.7);
        p.setXYZ(i,x*g2*(1-t*.16),y*1.08,z*g2*(1-t*.16))}
      pg.computeVertexNormals();
      items.push([kernel.paintVC(pg,(x,y,z)=>{
        const a=Math.atan2(z,x);
        return kernel.CC(sleeve).multiplyScalar(.84+.20*(.5+.5*Math.sin(a*9))+.06*kernel.clamp(y*6,0,1))}),
        kernel.M(side*.016,-.072,0,0,0,side*-.10)]);
      items.push([kernel.ringsGeo([[ -.132,.048],[ -.156,.043],[ -.176,.047]].map(([y,r])=>
        ({y,rx:r,rz:r*.94,cx:side*.026})),20,{col:limbCol(o.top2)}),kernel.M()]);
      items.push([kernel.ringsGeo([[ -.15,.042],[ -.22,.040],[ -rig.ua+.02,.036],[ -rig.ua-.015,.034]]
        .map(([y,r])=>({y,rx:r,rz:r*.92,cx:side*.024})),18,{col:limbCol(o.skin,{aoTop:.14})}),kernel.M()]);
    }else if(o.longSleeves||o.coat||o.robe){
      items.push([kernel.ringsGeo([[.03,.060],[-.06,.055],[-.15,.048],[-.23,.044],[-rig.ua,.041],[-rig.ua-.02,.039]]
        .map(([y,r])=>({y,rx:r*(F?.9:1),rz:r*.94*(F?.9:1),cx:side*.014})),20,
        {deform:(x,y,z,a,t)=>{const s=1+Math.sin(a*7+y*22)*.028*t;return [x*s,y,z*s]},
         col:limbCol(sleeve,{aoBot:.12})}),kernel.M()]);
    }else{ /* 短袖/披肩袖 */
      items.push([kernel.ringsGeo([[.02,.062],[-.07,.058],[-.135,.064],[-.165,.072]]
        .map(([y,r])=>({y,rx:r,rz:r*.94,cx:side*.016})),20,
        {deform:(x,y,z,a,t)=>{const s=1+Math.sin(a*9)*.05*t;return [x*s,y+Math.sin(a*9+1)*.006*t,z*s]},
         col:limbCol(sleeve)}),kernel.M()]);
      items.push([kernel.ringsGeo([[ -.13,.043],[ -.20,.041],[ -rig.ua+.01,.035],[ -rig.ua-.015,.033]]
        .map(([y,r])=>({y,rx:r,rz:r*.92,cx:side*.018})),18,{col:limbCol(o.skin,{aoTop:.16})}),kernel.M()]);
    }
    sh.add(kernel.meshOf(items,kernel.bodyMat));
    const el=new kernel.THREE.Group();el.position.set(side*.020,-rig.ua,0);sh.add(el);
    const fi=[];
    if(o.longSleeves||o.coat||o.robe){
      fi.push([kernel.ringsGeo([[.025,.044],[-.07,.041],[-.15,.037],[-.205,.034]]
        .map(([y,r])=>({y,rx:r*(F?.9:1),rz:r*.93*(F?.9:1)})),18,
        {deform:(x,y,z,a,t)=>{const s=1+Math.sin(a*7-y*26)*.03;return [x*s,y,z*s]},
         col:limbCol(sleeve,{aoTop:.15})}),kernel.M()]);
      if(o.coat){ /* 銀邊翻袖口 */
        fi.push([kernel.ringsGeo([[ -.195,.037],[ -.225,.046],[ -.252,.048]].map(([y,r])=>({y,rx:r,rz:r*.93})),
          18,{col:limbCol(kernel.cShade(o.top,.06))}),kernel.M()]);
        fi.push([kernel.TOR(.047,.0045),kernel.M(0,-.250,0,0,Math.PI/2),0xc8d8e4]);
        fi.push([kernel.TOR(.045,.0035),kernel.M(0,-.228,0,0,Math.PI/2),0xc9a04d]);
      }else if(o.robe){
        fi.push([kernel.ringsGeo([[ -.19,.038],[ -.235,.056],[ -.26,.064]].map(([y,r])=>({y,rx:r,rz:r*.93})),
          18,{deform:(x,y,z,a,t)=>{const s=1+Math.sin(a*9)*.05*t;return [x*s,y,z*s]},
              col:limbCol(o.top2)}),kernel.M()]);
      }else{
        fi.push([kernel.ringsGeo([[ -.20,.036],[ -.235,.038],[ -.255,.036]].map(([y,r])=>({y,rx:r,rz:r*.93})),
          18,{col:limbCol(o.top2)}),kernel.M()]);
        fi.push([kernel.sball(.007,8,7),kernel.M(side*.036,-.238,.012),0xc9a04d]);
      }
    }else{
      fi.push([kernel.ringsGeo([[.025,.037],[-.06,.038],[-.14,.032],[-.21,.027],[-rig.fa,.025]]
        .map(([y,r])=>({y,rx:r,rz:r*.9,cz:-.003})),18,{col:limbCol(o.skin,{aoTop:.13})}),kernel.M()]);
      if(F&&!o.kid&&side>0&&o.style==="long") /* 手鍊 */
        fi.push([kernel.TOR(.029,.0035),kernel.M(0,-.225,0,0,Math.PI/2+.15),0xe8c96a]);
    }
    if(o.gloves&&!(o.longSleeves||o.coat))
      fi.push([kernel.ringsGeo([[ -.10,.040],[ -.16,.036],[ -rig.fa,.030]].map(([y,r])=>({y,rx:r,rz:r*.92})),
        16,{col:limbCol(o.gloves)}),kernel.M()]);
    const handCol=o.gloves||o.skin;
    handItems(side,handCol,{s:o.kid?.72:F?.82:.90,glove:!!o.gloves,
      grip:(o.gripR&&side>0)?1:0,curl:F?.55:.42}).forEach(([gg,mm,cc])=>
      fi.push([gg,kernel.MM(kernel.M(0,-rig.fa+.005,.002,0,0,side*.05),mm),cc]));
    el.add(kernel.meshOf(fi,kernel.bodyMat));
    return {sh,el,side};
  }
  /* 腿 */
  function leg(side){
    const hp=new kernel.THREE.Group();hp.position.set(side*rig.hipX,-.02,0);hips.add(hp);
    const stock=o.stockings;
    const thighCol=o.dress?
      (y=>{ if(!stock)return o.skin;
        if(y>-.185)return o.skin;
        if(y>-.215)return o.top2||0xffffff;      // 襪口蕾絲
        return stock; }) : o.bottom;
    hp.add(kernel.meshOf([[kernel.ringsGeo(
      [[.06,.082,.088],[-.04,.086,.092],[-.14,.079,.084],[-.185,.075,.079],[-.215,.073,.077],
       [-.29,.066,.069],[-.37,.057,.060],[-rig.thigh,.052,.056],[-rig.thigh-.025,.049,.052]]
      .map(([y,rx,rz])=>({y,rx:rx*(F?1:1.06)*(o.kid?.92:1),rz:rz*(F?1:1.05),cz:.002})),22,
      {deform:(x,y,z,a)=>{ if(z>0)z+=.006*Math.exp(-Math.pow((y+.40)/.07,2))*Math.pow(Math.cos(a),4); // 膝蓋
          if(!o.dress&&Math.abs(Math.sin(a))<.12&&z>0)z+=.0035;          // 褲線
          return [x,y,z]},
       col:limbCol(thighCol,{aoTop:o.dress?.20:.10,aoBot:.08})}),kernel.M()]],kernel.bodyMat));
    const kn=new kernel.THREE.Group();kn.position.y=-rig.thigh;hp.add(kn);
    const items=[];
    const shinCol=o.dress?(stock||o.skin):o.bottom;
    items.push([kernel.ringsGeo(
      [[.03,.050,.054],[-.05,.056,.062],[-.13,.058,.064],[-.22,.048,.052],[-.31,.038,.041],
       [-rig.shin,.031,.035],[-rig.shin-.03,.030,.034]]
      .map(([y,rx,rz])=>({y,rx:rx*(o.dress?1:1.14),rz:rz*(o.dress?1:1.12),cz:-.006})),20,
      {deform:(x,y,z,a)=>{ if(z<0)z-=.010*Math.exp(-Math.pow((y+.13)/.09,2))*Math.pow(Math.abs(Math.cos(a)),2); // 小腿肚
          return [x,y,z]},
       col:limbCol(shinCol,{aoTop:.14})}),kernel.M()]);
    if(o.tallBoots||o.coat){
      const topY=o.coat?-.045:-.075;
      items.push([kernel.ringsGeo(
        [[topY+.035,.064],[topY,.061],[topY-.07,.057],[-.24,.050],[-.33,.044],[-rig.shin-.015,.041]]
        .map(([y,r])=>({y,rx:r,rz:r*1.13,cz:-.007})),22,
        {deform:(x,y,z,a,t)=>{ if(z>0)z+=.004*Math.pow(Math.cos(a),6);return [x,y,z]},
         col:limbCol(o.boots,{aoBot:.12})}),kernel.M()]);
      items.push([kernel.ringsGeo([[topY+.045,.076],[topY+.018,.072],[topY-.012,.066]] // 靴筒外翻 +0.008（目標 +0.015 取捨）
        .map(([y,r])=>({y,rx:r,rz:r*1.06,cz:-.004})),22,
        {col:limbCol(kernel.cShade(o.boots,.07))}),kernel.M()]);                        // 靴口翻邊
      items.push([kernel.TOR(.074,.005),kernel.M(0,topY+.042,-.004,0,Math.PI/2,0,1,1.06,1),o.boots2||0xe8c98a]);
      /* 前綁帶 + 側釦帶 */
      for(let i=0;i<6;i++){const y=kernel.lerp(topY-.03,-.33,i/5),z=.058-i*.0032;
        items.push([tubeGeo([[-.020,y,z],[0,y-.016,z+.008],[.020,y-.032,z]],.0034,.0034,6,5),kernel.M(),
          o.coat?0x8a9aa8:0xe8c98a]);
        items.push([tubeGeo([[.020,y,z],[0,y-.016,z+.009],[-.020,y-.032,z]],.0034,.0034,6,5),kernel.M(),
          o.coat?0x8a9aa8:0xe8c98a]);}
      items.push([kernel.RBOX(.018,.05,.012,.004),kernel.M(side*.062,-.16,0,0,0,side*.1),kernel.cShade(o.boots,-.06).getHex()]);
      items.push([kernel.RBOX(.026,.030,.008,.003),kernel.M(side*.070,-.16,0),0xc9a04d]);
    }else if(!o.dress){
      items.push([kernel.ringsGeo([[ -.335,.050],[ -.375,.052],[ -rig.shin,.050]]
        .map(([y,r])=>({y,rx:r,rz:r*1.05,cz:-.005})),18,
        {col:limbCol(kernel.cShade(o.bottom,-.05))}),kernel.M()]);                      // 褲腳
    }
    kn.add(kernel.meshOf(items,kernel.bodyMat));
    /* 腳踝 + 靴/鞋 */
    const ft=new kernel.THREE.Group();ft.position.y=-rig.shin;kn.add(ft);
    const fi=[], heel=F&&!o.kid?.052:.030;
    if(!(o.tallBoots||o.coat))
      fi.push([kernel.ringsGeo([[.075,.046],[.045,.043],[.005,.040],[-.035,.042]]
        .map(([y,r])=>({y,rx:r,rz:r*1.08,cz:-.004})),18,
        {col:limbCol(o.boots)}),kernel.M()]);
    fi.push([kernel.paintVC(footGeo(o,{heel}),(x,y,z)=>{
      let c=kernel.CC(o.boots);
      c.multiplyScalar(.88+.20*kernel.clamp((y+.09)*7,0,1));
      if(z>.13)c.lerp(kernel.CC(0xffffff),.10);                                  // 鞋頭光
      return c;
    }),kernel.M()]);
    { const sole=footGeo(o,{heel:0,len:(F?.225:.255)+.010,w:(F?.047:.053)});
      const sp=sole.attributes.position;
      for(let i=0;i<sp.count;i++)sp.setY(i,-.094+(sp.getY(i)+.09)*.16);
      sole.computeVertexNormals();
      fi.push([kernel.paintVC(sole,()=>kernel.CC(0x2c2018)),kernel.M()]); }                    // 鞋底
    fi.push([kernel.RBOX(F?.052:.068,heel+.02,.055,.008),kernel.M(0,-.09+(heel+.02)/2-.004,-.058,0,.10),0x33261a]);
    fi.push([kernel.TOR(.044,.006),kernel.M(0,-.018,-.002,0,Math.PI/2,0,1,1.08,1),kernel.cShade(o.boots,-.07).getHex()]);
    fi.push([kernel.RBOX(.030,.022,.008,.003),kernel.M(side*.046,-.018,.01),0xc9a04d]); // 踝帶釦
    if(F&&o.dress&&!o.tallBoots)
      kernel.bowItems(.026,o.bow||o.ribbon||0xe86a7a).forEach(([gg,mm,cc])=>
        fi.push([gg,kernel.MM(kernel.M(0,-.028,.085,0,-.7),mm),cc]));
    ft.add(kernel.meshOf(fi,kernel.bodyMat));
    return {hp,kn,ft,side};
  }
  const ch={root,hips,torso,head,skirt,dyn,rig,faceMesh,faceOpen,faceClosed,
    hairExtra:dyn.length?dyn[0].g:new kernel.THREE.Group(),
    armL:arm(-1),armR:arm(1),legL:leg(-1),legR:leg(1),
    phase:kernel.rng()*9,opt:o,breath:kernel.rng()*9,blinkT:1+kernel.rng()*3,blink:0};
  root.scale.setScalar(o.scale*(F&&!o.kid&&o.scale===1?.94:1)); // 女 scale 0.94（明示 scale 者不重複縮）
  root.traverse(m=>{if(m.isMesh&&m!==faceMesh)m.castShadow=true});
  return ch;
}

/* 程序化姿勢：步態由距離驅動、呼吸、重心、動作覆寫 */
function poseChar(ch,t,dt,p){
  p=p||{};
  const speed=p.speed||0, run=kernel.clamp(speed/6.5,0,1), walk=kernel.clamp(speed/2.2,0,1);
  ch.phase+=speed*dt*(2.5-run*.55);
  const ph=ch.phase, s=Math.sin(ph), c=Math.cos(ph);
  const amp=(.32+run*.62)*walk;
  const idle=1-walk;
  const br=Math.sin(t*1.7+ch.breath), shift=Math.sin(t*.42+ch.breath*2);
  // 腿
  for(const [leg,sgn] of [[ch.legL,1],[ch.legR,-1]]){
    const sw=s*sgn;
    leg.hp.rotation.x=sw*amp+(p.sit?-1.42:0)+idle*shift*.03*sgn;
    leg.hp.rotation.z=leg.side*(.03+run*.02)+idle*shift*.02;
    leg.kn.rotation.x=p.sit?1.38:kernel.clamp((-c*sgn)*.5+.28,0,1)*(0.5+run*.95)*walk+.05;
    if(p.air){leg.hp.rotation.x=sgn>0?-.55:.35;leg.kn.rotation.x=sgn>0?.9:.5}
    if(leg.ft){ /* 腳踝：著地平放、蹬地蹠屈、空中自然下垂 */
      const push=kernel.clamp((-c*sgn)*1.2+.2,0,1)*kernel.clamp(sw*1.6,0,1);
      leg.ft.rotation.x=p.sit?-.06:p.air?.42:
        (-leg.hp.rotation.x-leg.kn.rotation.x)*(.72*walk)+push*(.35+run*.5)*walk
        +Math.sin(ph*2)*.03*walk;
    }
  }
  // 髖與軀幹
  ch.hips.position.y=(p.sit?.60:ch.rig.hipsY)+Math.abs(c)*.045*walk+run*.03+idle*br*.006-(p.crouch||0)*.3;
  ch.hips.rotation.z=s*.042*walk+idle*shift*.028;
  ch.hips.position.x=s*.028*walk+idle*shift*.014;
  ch.hips.rotation.y=-s*.1*walk;
  ch.torso.rotation.y=s*.14*walk+(p.torsoYaw||0);
  ch.torso.rotation.x=(.05+run*.22)*walk+idle*.03+br*.012*idle+(p.lean||0)+(p.crouch||0)*.5+(ch.opt.age==="old"?.09:0);
  ch.torso.rotation.z=-s*.03*walk-idle*shift*.022;
  ch.torso.position.y=ch.rig.torsoY+br*.008*idle;
  // 頭：穩定 + 看向目標
  ch.head.rotation.y=kernel.clamp((p.lookYaw||0)-ch.torso.rotation.y*.6,-1.05,1.05)+idle*Math.sin(t*.31+ch.breath)*.14*(p.lookYaw?0:1);
  ch.head.rotation.x=kernel.clamp(p.lookPitch||0,-.5,.55)-(0.04+run*.14)*walk+idle*Math.sin(t*.53+ch.breath)*.045;
  ch.head.rotation.z=-s*.014*walk+idle*Math.sin(t*.37+ch.breath*3)*.04; // 頭部反向穩定
  /* 頭髮/圍巾次級擺動：彈簧延遲（速度拖曳 + 步態相位差 + 風） */
  for(const d of ch.dyn||[]){
    const tx=(Math.sin(ph*2-d.ph)*.075*walk+run*.30+Math.sin(t*2.1+ch.breath+d.ph)*.022
      +(p.air?.35:0))*d.amp+d.bx;
    const tz=(Math.sin(ph-d.ph*.7)*.085*walk+Math.sin(t*1.6+ch.breath+d.ph*1.3)*.030)*d.amp+d.bz;
    d.vx=((d.vx||0)+(tx-d.g.rotation.x)*38*dt)*Math.exp(-6.5*dt);
    d.vz=((d.vz||0)+(tz-d.g.rotation.z)*34*dt)*Math.exp(-6.5*dt);
    d.g.rotation.x+=d.vx*dt*8; d.g.rotation.z+=d.vz*dt*8;
    if(dt===0){d.g.rotation.x=tx;d.g.rotation.z=tz}
  }
  /* 眨眼（2~6 秒隨機，雙眼同步） */
  if(ch.faceMesh){
    ch.blinkT-=dt;
    if(ch.blinkT<=0){ch.blink=.13;ch.blinkT=2+Math.random()*4}
    if(ch.blink>0){ch.blink-=dt;
      if(ch.faceMesh.material.map!==ch.faceClosed){ch.faceMesh.material.map=ch.faceClosed;if(ch.faceMesh.material.emissiveMap)ch.faceMesh.material.emissiveMap=ch.faceClosed;ch.faceMesh.material.needsUpdate=true}}
    else if(ch.faceMesh.material.map!==ch.faceOpen){ch.faceMesh.material.map=ch.faceOpen;if(ch.faceMesh.material.emissiveMap)ch.faceMesh.material.emissiveMap=ch.faceOpen;ch.faceMesh.material.needsUpdate=true}
  }
  if(ch.skirt){
    ch.skirt.rotation.x=p.sit?-.94:run*.15+Math.abs(c)*.05*walk+Math.sin(t*2.3+ch.breath)*.02;
    ch.skirt.rotation.z=s*.09*walk+Math.sin(t*1.8+ch.breath)*.03;
    ch.skirt.rotation.y=-s*.12*walk;
    /* 跑動時裙襬張開上揚、坐下時覆住大腿，避免穿模 */
    ch.skirt.scale.set(1+walk*.07+run*.10, p.sit?.94:1-run*.07, 1+walk*.16+run*.26+(p.sit?.12:0));
  }
  // 手臂（預設擺動；Gemini：待機自然下垂 armZ .08–.12、肘彎 .15，消除 A-pose；
  //       走路/跑步擺幅維持原值，動作覆寫 talk/wave/sit 等在下方不變）
  for(const [a,sgn] of [[ch.armL,-1],[ch.armR,1]]){
    a.sh.rotation.x=s*sgn*amp*.82+idle*br*.05;
    a.sh.rotation.z=a.side*(.10+run*.09*walk+(ch.opt.dress?.01:0))+idle*shift*.008*a.side;
    a.sh.rotation.y=0;
    a.el.rotation.x=-(.15+walk*.48+run*.75)+c*sgn*.22*walk;
    a.el.rotation.z=0;
  }
  const A=p.action, at=p.actionT!==undefined?p.actionT:t;
  if(A==="wave"){
    const w=Math.sin(at*7)*.5;
    ch.armR.sh.rotation.set(-.25,0,2.55+w*.35);
    ch.armR.el.rotation.set(-.35+w*.6,0,-.3);
    ch.head.rotation.z+=.1;
  }else if(A==="trim"){ // 園丁修剪
    const sn=Math.sin(at*5.2);
    ch.armR.sh.rotation.set(-1.05+Math.sin(at*.9)*.3,0,.35);
    ch.armR.el.rotation.x=-.5+sn*.22;
    ch.armL.sh.rotation.set(-.85+Math.cos(at*.9)*.22,0,-.3);
    ch.armL.el.rotation.x=-.7;
    ch.torso.rotation.x+=.16;ch.head.rotation.x+=.22;
  }else if(A==="arrange"){ // 整理花束
    ch.armR.sh.rotation.set(-.72+Math.sin(at*1.7)*.16,0,.22);
    ch.armR.el.rotation.x=-.95+Math.sin(at*3.4)*.18;
    ch.armL.sh.rotation.set(-.66,0,-.2);
    ch.armL.el.rotation.x=-1.05+Math.cos(at*2.6)*.12;
    ch.head.rotation.x+=.3;ch.torso.rotation.x+=.1;
  }else if(A==="carry"){ // 抱花籃
    ch.armR.sh.rotation.set(-.55,0,.3);ch.armR.el.rotation.x=-1.5;
    ch.armL.sh.rotation.set(-.55,0,-.3);ch.armL.el.rotation.x=-1.5;
    ch.torso.rotation.x-=.04;
  }else if(A==="pray"){
    ch.armR.sh.rotation.set(-.62,-.5,.16);ch.armR.el.rotation.x=-2.05;
    ch.armL.sh.rotation.set(-.62,.5,-.16);ch.armL.el.rotation.x=-2.05;
    ch.head.rotation.x+=.34;ch.torso.rotation.x+=.08;
  }else if(A==="talk"){
    const g=Math.sin(at*2.6),g2=Math.sin(at*1.7+1.3);
    ch.armR.sh.rotation.set(-.5+g*.22,0,.34+g2*.14);
    ch.armR.el.rotation.x=-1.0+g2*.4;
    ch.armL.sh.rotation.set(-.34+g2*.16,0,-.26);
    ch.armL.el.rotation.x=-.8+g*.28;
    ch.head.rotation.x+=Math.sin(at*3.1)*.07;
    ch.head.rotation.z+=Math.sin(at*1.3)*.08;
    ch.torso.rotation.y+=g2*.07;
  }else if(A==="hold"){ // 情侶牽手（內側手）
    const a=p.holdSide>0?ch.armR:ch.armL;
    a.sh.rotation.set(-.18+s*.06*walk,0,a.side*.52);
    a.el.rotation.x=-.32;
  }else if(A==="point"){
    ch.armR.sh.rotation.set(-1.42,0,.14);ch.armR.el.rotation.x=-.08;
    ch.head.rotation.y*=.4;
  }else if(A==="read"){
    ch.armR.sh.rotation.set(-.6,0,.2);ch.armR.el.rotation.x=-1.35;
    ch.armL.sh.rotation.set(-.6,0,-.2);ch.armL.el.rotation.x=-1.35;
    ch.head.rotation.x+=.38;
  }else if(A==="sweep"){
    const sw=Math.sin(at*2.2);
    ch.torso.rotation.y+=sw*.34;ch.torso.rotation.x+=.3;
    ch.armR.sh.rotation.set(-.7+sw*.2,0,.2);ch.armR.el.rotation.x=-.5;
    ch.armL.sh.rotation.set(-.95-sw*.15,0,-.15);ch.armL.el.rotation.x=-.9;
    ch.head.rotation.x+=.26;
  }else if(A==="swordIdle"){
    ch.armR.sh.rotation.set(-.12+s*.1*walk,0,.3+run*.12);
    ch.armR.el.rotation.x=-.42-run*.3;
  }
  if(p.sit&&A!=="talk"){
    ch.armR.sh.rotation.set(-.42,0,.2);ch.armR.el.rotation.x=-.55;
    ch.armL.sh.rotation.set(-.42,0,-.2);ch.armL.el.rotation.x=-.55;
    ch.torso.rotation.x=-.05;
  }
  if(p.lie){ // 躺臥（2026-12-27 家具互動）：雙臂放身側、腿伸直、呼吸放慢
    ch.armR.sh.rotation.set(.06+br*.02,0,.16);ch.armR.el.rotation.x=-.18;
    ch.armL.sh.rotation.set(.06-br*.02,0,-.16);ch.armL.el.rotation.x=-.18;
    ch.legL.hp.rotation.x=-.03;ch.legR.hp.rotation.x=.03;
    ch.legL.kn.rotation.x=.06;ch.legR.kn.rotation.x=.08;
    ch.torso.rotation.x=br*.015;ch.head.rotation.x=.1;
  }
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.makeChar = makeChar;
  kernel.poseChar = poseChar;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;
}
