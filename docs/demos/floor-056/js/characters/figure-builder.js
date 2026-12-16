/**
 * 第 56 層 帕尼村與巨樹古道 — 人物組裝器
 * 職責：主角與所有 NPC 共用的人物建構函數
 * 來源：原單檔 index.html 第 3858–4168 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：BRASS, COAT, CONE, CREAM, CRIMSON, CYL, Col, K, LEATHER, RB, SILVER, SKIN, SPH, STEELD, TAU, TOR, bootInto, capeC, clamp, cseg, garbMat, handInto, headBuild, lathe, lerp, lockGeo, loft, mixC, ringsGeo, rr, shadeC, tex, tube
 * 匯出（kernel 共享）：limbSeg, makeNPC, makeSwordsman
 */

let kernel;



/* ── one figure builder for the swordsman and every NPC ──
   Gemini 7.5 頭身（H=0.24）：crown 1.80、chin 1.56、肩 y1.44、骨盆 y0.96、膝 y0.48；
   肩半寬男.205/女.162、胸半寬男.188/女.152、腰男.145/女.114、骨盆半寬男.158/女.152、女 scale 0.94。
   局部座標即公尺（root scale 1），無需再換算；兒童 scale .68 與頭放大 1.24 保留。 */
function makeFigure(o){
  o=Object.assign({},o||{});
  o.female=o.female||o.dress; o.child=o.child||(o.scale&&o.scale<.8);
  const fem=o.female,child=o.child,hero=o.hero;
  const style=hero?"cuirass":o.dress?"dress":o.armor?"tabard":o.apron?"apron":"coat";
  const coat=o.coat||0x4a4238,trim=o.trim||0xc8a468,skin=o.skin||kernel.SKIN;
  const root=new kernel.THREE.Group();
  root.scale.setScalar(o.scale||(fem?.94:1)); // 女 scale 0.94
  const hips=new kernel.THREE.Group();hips.position.y=.96;root.add(hips); // 骨盆 y0.96
  const spine=new kernel.THREE.Group();spine.position.y=.11;hips.add(spine);
  const chest=new kernel.THREE.Group();chest.position.y=.13;spine.add(chest); // chest 世界 y1.20，肩關節 +0.24=1.44
  /* torso: ring loft with the painted garment */
  const torsoRings=fem?[
    {y:.345,x:.064,z:.060},{y:.32,x:.104,z:.080},{y:.275,x:.134,z:.092},
    {y:.21,x:.148,z:.100,bust:child?0:.016},{y:.14,x:.152,z:.104,bust:child?0:.034},
    {y:.06,x:.132,z:.096,bust:child?0:.014},{y:-.02,x:child?.128:.114,z:.092},
    {y:-.10,x:.132,z:.098},{y:-.18,x:.152,z:.104}]:[
    {y:.34,x:.080,z:.072},{y:.315,x:.140,z:.096},{y:.27,x:.176,z:.110},
    {y:.20,x:(hero||o.armor)?.194:.188,z:.119},{y:.12,x:(hero||o.armor)?.190:.182,z:.119},
    {y:.03,x:.160,z:.111},{y:-.06,x:o.stocky?.158:.145,z:.106},
    {y:-.15,x:.152,z:.109},{y:-.21,x:.158,z:.111}];
  // 胸半寬男.188（甲冑外層.194）/女.152、腰男.145/女.114、骨盆半寬男.158/女.152
  const torso=new kernel.THREE.Mesh(kernel.loft(torsoRings,26,{p:.84}),kernel.garbMat(o,style,"torso"));
  torso.castShadow=true;torso.receiveShadow=true;chest.add(torso);
  /* chest detail: collar, scarf, straps, clasps */
  chest.add(kernel.cseg(c=>{
    if(hero||o.armor){
      c.put(kernel.TOR(.088,.020),0x9aa4ae,0,.325,-.002,{k:kernel.K.mail,rx:Math.PI/2+.12,sz:1.05});
      c.put(kernel.loft([{y:.365,x:.094,z:.090},{y:.325,x:.108,z:.104},{y:.295,x:.124,z:.116}],18), // 領口外擴 +0.012
        kernel.SILVER,0,0,-.004,{k:kernel.K.metal});                   // gorget
      c.put(kernel.TOR(.084,.007),kernel.BRASS,0,.360,-.004,{k:kernel.K.metal,rx:Math.PI/2,sz:1.05});
    }
    if(hero){
      // 胸口寶石獨立材質：Gemini 寶石 roughness.12/metalness.10/emissive.35（圖集共用材質做不到 emissive）
      const gem=new kernel.THREE.Mesh(new kernel.THREE.OctahedronGeometry(.030,0),
        new kernel.THREE.MeshStandardMaterial({color:0x2fb8c9,roughness:.12,metalness:.10,
          emissive:0x2fb8c9,emissiveIntensity:.35}));
      gem.position.set(0,.145,.128);gem.scale.set(1,1.45,.55);chest.add(gem);
      c.put(kernel.TOR(.036,.007),kernel.BRASS,0,.145,.124,{k:kernel.K.metal});
      [-1,1].forEach(s=>{                                // cape clasps and chain
        c.put(kernel.SPH(.026,12,9),kernel.BRASS,s*.128,.285,.082,{k:kernel.K.metal,sz:.55});
        c.put(new kernel.THREE.OctahedronGeometry(.014,0),0x2fb8c9,s*.128,.285,.100,{k:kernel.K.metal,sy:1.3});
      });
      for(let i=0;i<9;i++){const t=i/8;
        c.put(kernel.TOR(.009,.0032),kernel.BRASS,kernel.lerp(-.12,.12,t),.278-Math.sin(t*Math.PI)*.038,
          .104+Math.sin(t*Math.PI)*.018,{k:kernel.K.metal,ry:i%2?1.2:0})}
    }
    if(o.scarf||hero){
      const sc=hero?kernel.CRIMSON:o.scarf;
      c.put(kernel.TOR(fem?.076:.090,fem?.024:.034),sc,0,.322,.002,{k:kernel.K.cloth,rx:Math.PI/2+.14,sz:1.06});
      c.put(kernel.TOR(fem?.078:.088,.026),kernel.shadeC(sc,.82),0,.298,.006,{k:kernel.K.cloth,rx:Math.PI/2+.2,sz:1.06,rz:.12});
      c.put(kernel.SPH(.034,12,9),sc,.055,.300,.082,{k:kernel.K.cloth,sx:1.1,sy:.85,sz:.8});   // knot
      c.put(kernel.lockGeo(hero?.30:.22,.082,.020,.035,.02),sc,.062,.295,.096,
        {k:kernel.K.cloth,rx:-.10,rz:-.14});
      c.put(kernel.lockGeo(hero?.22:.16,.066,.018,.03,-.015),kernel.shadeC(sc,.85),.028,.29,.104,
        {k:kernel.K.cloth,rx:-.06,rz:.10});
    }else if(!fem&&!o.armor){
      c.put(kernel.loft([{y:.372,x:.094,z:.090,zo:-.008},{y:.330,x:.108,z:.104,zo:-.006},
        {y:.300,x:.128,z:.118,zo:-.002}],18),o.old?0x6a5c4c:kernel.shadeC(coat,.78),0,0,0, // 領口外擴 +0.012
        {k:o.old?kernel.K.fur:kernel.K.cloth});                        // coat collar, fur for the gatekeeper
    }
    if(o.strap){                                         // diagonal baldric
      c.put(kernel.TOR(.185,.020),kernel.LEATHER,0,.085,0,{k:kernel.K.leather,rx:Math.PI/2,rz:.62,sx:1,sz:.72});
      c.put(kernel.RB(.052,.062,.018,.006),kernel.BRASS,-.085,.150,.108,{k:kernel.K.metal,rz:.62,ry:-.35});
    }
    if(fem&&!child){                                     // pendant
      for(let i=0;i<7;i++){const t=i/6;
        c.put(kernel.SPH(.004,6,5),kernel.BRASS,kernel.lerp(-.05,.05,t),.322-Math.sin(t*Math.PI)*.045,
          .072+Math.sin(t*Math.PI)*.026,{k:kernel.K.metal})}
      c.put(new kernel.THREE.OctahedronGeometry(.013,0),o.scarf||0x2fb8c9,0,.262,.104,{k:kernel.K.metal,sy:1.5,sz:.6});
    }
  }));
  const neck=new kernel.THREE.Group();neck.position.y=.32;chest.add(neck);
  const head=kernel.headBuild(o);head.position.y=.16;
  if(child)head.scale.setScalar(1.24);
  neck.add(head);
  /* hips, skirt or coat tails, belt and kit */
  if(o.dress){
    const hemY=child?-.60:-.845;
    const skirt=new kernel.THREE.Mesh(kernel.loft([
      {y:.16,x:.140,z:.104},{y:.06,x:.152,z:.120,fold:.012,foldN:11}, // 骨盆半寬女.152
      {y:-.12,x:.196,z:.150,fold:.026,foldN:11},
      {y:hemY*.55,x:child?.252:.236,z:child?.198:.184,fold:.040,foldN:11},
      {y:hemY*.85,x:child?.300:.298,z:child?.235:.232,fold:.050,foldN:11},
      {y:hemY,x:child?.315:.322,z:child?.248:.252,fold:.056,foldN:11,hem:.018,hemN:11}],
      34,{p:.92}),kernel.garbMat(o,style,"skirt"));
    skirt.castShadow=true;skirt.receiveShadow=true;hips.add(skirt);
    hips.add(kernel.cseg(c=>{
      c.put(kernel.TOR(.146,.024),o.scarf||trim,0,.135,0,{k:kernel.K.cloth,rx:Math.PI/2,sz:.78});
      c.put(kernel.SPH(.032,11,8),o.scarf||trim,0,.130,-.112,{k:kernel.K.cloth,sx:1.2,sy:.8});  // back bow
      [-1,1].forEach(s=>{
        c.put(kernel.SPH(.042,11,8),o.scarf||trim,s*.055,.138,-.116,{k:kernel.K.cloth,sx:1.5,sy:.62,sz:.4,rz:s*.45});
        c.put(kernel.lockGeo(.20,.052,.016,.03,s*.02),kernel.shadeC(o.scarf||trim,.9),s*.030,.115,-.122,
          {k:kernel.K.cloth,rx:.14,rz:s*.18});
      });
      c.put(kernel.RB(.085,.105,.045,.018),kernel.LEATHER,.150,.045,.055,{k:kernel.K.leather,ry:-.55,rz:-.08});
      c.put(kernel.SPH(.046,11,8),kernel.shadeC(kernel.LEATHER,.78),.152,.098,.057,{k:kernel.K.leather,sx:1.05,sy:.55,sz:.62,ry:-.55});
    }));
  }else{
    hips.add(kernel.cseg(c=>{
      c.put(kernel.loft([{y:.14,x:.152,z:.110},{y:.05,x:.158,z:.117},{y:-.04,x:.156,z:.115},
        {y:-.12,x:.144,z:.106},{y:-.17,x:.124,z:.096}],22,{p:.86}), // 骨盆半寬男.158
        o.legs||0x33363c,0,0,0,{k:kernel.K.cloth});
      if(hero||o.armor)for(let i=0;i<3;i++)              // fauld lames
        c.put(kernel.loft([{y:.085-i*.058,x:.176+i*.010,z:.122+i*.008},
          {y:.040-i*.058,x:.186+i*.012,z:.130+i*.009}],22,{p:.86}),
          i%2?0x9fabb6:kernel.SILVER,0,0,.002,{k:kernel.K.metal});
      if(hero||o.longCoat){                              // coat tails, open at the front
        const len=hero?-.56:-.62;
        c.put(kernel.loft([{y:.10,x:.178,z:.126,zo:-.006},{y:-.08,x:.200,z:.146,zo:-.012,fold:.02,foldN:9},
          {y:len*.6,x:.232,z:.174,zo:-.026,fold:.038,foldN:9},
          {y:len,x:.258,z:.196,zo:-.042,fold:.048,foldN:9,hem:.02,hemN:9}],
          30,{p:.9,u0:.572,u1:1.428}),hero?kernel.COAT:coat,0,0,0,{k:kernel.K.cloth}); // 下擺外擴 1.45x
        c.put(kernel.loft([{y:len+.045,x:.260,z:.198,zo:-.040,fold:.046,foldN:9},
          {y:len,x:.272,z:.210,zo:-.043,fold:.048,foldN:9,hem:.02,hemN:9}], // +0.014 滾邊
          30,{p:.9,u0:.572,u1:1.428}),hero?kernel.BRASS:kernel.shadeC(coat,.7),0,0,0,{k:hero?kernel.K.brocade:kernel.K.cloth});
      }
      if(o.armor&&!hero){                                // tabard skirts front and back
        [0,Math.PI].forEach(a=>{
          c.put(kernel.lockGeo(.46,.190,.016,.05,0),coat,Math.sin(a)*.005,.075,Math.cos(a)*.128,
            {k:kernel.K.cloth,ry:a,rx:Math.cos(a)>0?-.06:.06});
          c.put(kernel.lockGeo(.10,.170,.018,.012,0),trim,0,-.30,Math.cos(a)*.152,
            {k:kernel.K.brocade,ry:a,rx:Math.cos(a)>0?-.10:.10});
        });
      }
      // belt, buckle, pouches
      c.put(kernel.loft([{y:.145,x:.158,z:.117},{y:.095,x:.160,z:.120}],22,{p:.86}),kernel.LEATHER,0,0,0,{k:kernel.K.leather});
      c.put(kernel.TOR(.160,.006),kernel.BRASS,0,.143,0,{k:kernel.K.metal,rx:Math.PI/2,sz:.70});
      c.put(kernel.RB(.082,.062,.020,.007),kernel.BRASS,0,.120,.120,{k:kernel.K.metal});
      c.put(kernel.RB(.056,.038,.024,.006),kernel.shadeC(kernel.LEATHER,.7),0,.120,.122,{k:kernel.K.leather});
      c.put(kernel.RB(.010,.040,.028,.003),kernel.BRASS,0,.120,.126,{k:kernel.K.metal});
      [[.168,.045,-.6],[-.165,-.03,.75]].forEach((p,i)=>{
        if(i&&!hero&&!o.longCoat)return;
        c.put(kernel.ringsGeo([{y:.075,x:.052,z:.034},{y:.0,x:.058,z:.040},{y:-.075,x:.048,z:.034}],
          14,{p:.75,capBot:.014}),i?0x3e2c1c:kernel.LEATHER,p[0],.045,p[1],{k:kernel.K.leather,ry:p[2]});
        c.put(kernel.SPH(.054,12,8),kernel.shadeC(kernel.LEATHER,.76),p[0],.118,p[1],
          {k:kernel.K.leather,sx:1.08,sy:.52,sz:.74,ry:p[2]});
        c.put(kernel.SPH(.012,8,6),kernel.BRASS,p[0]+Math.sin(p[2])*.04,.085,p[1]+Math.cos(p[2])*.04,{k:kernel.K.metal});
      });
      if(hero)[[.115,.105,0x2fb8c9],[.152,.082,0xc94a4a]].forEach(p=>{
        c.put(kernel.ringsGeo([{y:.045,x:.016,z:.016},{y:.02,x:.030,z:.030},{y:-.045,x:.033,z:.033}],
          12,{capBot:.012}),p[2],p[0],.045,p[1],{k:kernel.K.metal});
        c.put(kernel.CYL(.013,.013,.032,8),kernel.BRASS,p[0],.105,p[1],{k:kernel.K.metal});
      });
      if(o.old||o.longCoat)c.put(kernel.TOR(.055,.008),kernel.BRASS,-.155,.075,.075,{k:kernel.K.metal,ry:.7,rx:.2}); // keys ring
    }));
  }
  /* arms */
  function arm(s){
    const sh=new kernel.THREE.Group();
    sh.position.set(s*(fem?.162:.205),.24,0);chest.add(sh); // 肩 y1.44、半寬男.205/女.162
    const sleeve=hero?kernel.COAT:coat;
    sh.add(kernel.cseg(c=>{
      if(hero||o.armor){
        c.put(kernel.loft([{y:.03,x:.060,z:.062},{y:-.12,x:.058,z:.060},{y:-.28,x:.048,z:.050}],16),
          0x9aa4ae,0,0,0,{k:kernel.K.mail});
        for(let i=0;i<4;i++)                             // pauldron lames（肩甲外擴 +0.025）
          c.put(kernel.SPH(.097-i*.007,20,13),i%2?0x9fabb6:kernel.SILVER,
            s*(.037+i*.014),.062-i*.058,-.002,
            {k:kernel.K.metal,sx:1.02,sy:.72,sz:1.06,rz:s*(.10+i*.10)});
        c.put(kernel.TOR(.096,.009),kernel.BRASS,s*.041,.070,0,{k:kernel.K.metal,ry:Math.PI/2,rz:s*.14,sz:1.06});
        c.put(new kernel.THREE.OctahedronGeometry(.020,0),hero?0x2fb8c9:0xdbe7f0,
          s*.133,.062,0,{k:kernel.K.metal,sy:1.4,sx:.55});
        for(let i=0;i<5;i++){const a=kernel.lerp(-1.1,1.1,i/4);
          /* Gemini 二包：肩甲鉚釘內收 .018m（x .125→.107）並縮 yz 偏移貼曲面 */
          c.put(kernel.SPH(.008,7,6),kernel.BRASS,s*.107,.058+Math.cos(a)*.057,Math.sin(a)*.081,{k:kernel.K.metal})}
      }else{
        c.put(kernel.SPH(fem?.059:.072,18,13),sleeve,s*.002,.014,0,
          {k:kernel.K.cloth,sx:.96,sy:1.18,sz:1.0});          // deltoid / sleeve head
        c.put(kernel.loft([{y:.045,x:fem?.056:.068,z:fem?.058:.070},
          {y:-.10,x:fem?.052:.064,z:fem?.054:.066,fold:.03,foldN:7},
          {y:-.22,x:fem?.045:.056,z:fem?.047:.058,fold:.04,foldN:7},
          {y:-.295,x:fem?.041:.050,z:fem?.043:.052}],16),sleeve,0,0,0,{k:kernel.K.cloth});
        if(fem)c.put(kernel.TOR(.058,.014),trim,0,-.055,0,{k:kernel.K.brocade,rx:Math.PI/2,sz:1.04});
      }
    }));
    const el=new kernel.THREE.Group();el.position.y=-.30;sh.add(el);
    el.add(kernel.cseg(c=>{
      if(hero||o.armor){
        c.put(kernel.SPH(.056,15,11),kernel.SILVER,0,0,-.014,{k:kernel.K.metal,sy:1.05,sz:1.1});   // couter
        c.put(kernel.CONE(.026,.075,9),kernel.BRASS,0,.004,-.072,{k:kernel.K.metal,rx:-1.35});
        c.put(kernel.loft([{y:.015,x:.056,z:.058},{y:-.10,x:.062,z:.064,zo:-.004},
          {y:-.20,x:.050,z:.052},{y:-.255,x:.044,z:.046}],16),kernel.SILVER,0,0,0,{k:kernel.K.metal});
        c.put(kernel.RB(.013,.22,.011,.004),kernel.BRASS,0,-.12,.060,{k:kernel.K.metal,rx:.04});
        c.put(kernel.TOR(.048,.008),kernel.BRASS,0,-.248,0,{k:kernel.K.metal,rx:Math.PI/2,sz:1.05});
        c.put(kernel.loft([{y:-.24,x:.052,z:.054},{y:-.285,x:.060,z:.062}],14),kernel.LEATHER,0,0,0,{k:kernel.K.leather});
        kernel.handInto(c,s,-.285,{col:0x3a2a1c,k:kernel.K.leather,grip:hero&&s>0,knuckle:kernel.SILVER});
      }else{
        c.put(kernel.loft([{y:.02,x:fem?.042:.051,z:fem?.044:.053},
          {y:-.10,x:fem?.044:.054,z:fem?.046:.056,zo:-.004,fold:.035,foldN:7},
          {y:-.20,x:fem?.037:.045,z:fem?.039:.047,fold:.03,foldN:7},
          {y:-.245,x:fem?.035:.042,z:fem?.037:.044}],16),sleeve,0,0,0,{k:kernel.K.cloth});
        c.put(kernel.loft([{y:-.225,x:fem?.044:.052,z:fem?.046:.054},
          {y:-.275,x:fem?.048:.057,z:fem?.050:.059,fold:.05,foldN:9}],16),
          fem?kernel.CREAM:kernel.shadeC(sleeve,.78),0,0,0,{k:kernel.K.cloth});   // cuff
        c.put(kernel.TOR(fem?.046:.055,.006),trim,0,-.272,0,{k:kernel.K.brocade,rx:Math.PI/2,sz:1.05});
        kernel.handInto(c,s,-.282,{col:kernel.mixC(skin,0xc08a6a,.14),fem:fem});
      }
    }));
    const hand=new kernel.THREE.Group();hand.position.set(0,-.32,.01);el.add(hand);
    sh.rotation.z=s*.13;el.rotation.x=-.28;
    return {sh:sh,el:el,hand:hand,s:s};
  }
  /* legs */
  function leg(s){
    const hip=new kernel.THREE.Group();hip.position.set(s*(fem?.090:.098),-.02,0);hips.add(hip);
    const legCol=o.dress?0x5a4a44:(o.legs||0x33363c);
    hip.add(kernel.cseg(c=>{
      c.put(kernel.loft([{y:.06,x:fem?.080:.092,z:fem?.086:.098,zo:-.004},
        {y:-.12,x:fem?.076:.088,z:fem?.082:.094,zo:-.002,fold:.018,foldN:8},
        {y:-.28,x:fem?.064:.075,z:fem?.070:.082,fold:.024,foldN:8},
        {y:-.43,x:fem?.054:.063,z:fem?.060:.070,zo:.004}],17,{p:.9}),legCol,0,0,0,{k:kernel.K.cloth});
      if(hero||o.armor){
        c.put(kernel.loft([{y:.02,x:.082,z:.070,zo:.034},{y:-.16,x:.080,z:.068,zo:.036},
          {y:-.32,x:.068,z:.060,zo:.032},{y:-.42,x:.058,z:.052,zo:.026}],16),
          kernel.SILVER,0,0,0,{k:kernel.K.metal});                     // cuisse
        c.put(kernel.RB(.013,.34,.011,.004),kernel.BRASS,0,-.20,.100,{k:kernel.K.metal,rx:.03});
        c.put(kernel.TOR(.076,.009),kernel.LEATHER,0,-.30,-.002,{k:kernel.K.leather,rx:Math.PI/2,sz:1.1});
      }else if(!o.dress){
        c.put(kernel.RB(.070,.090,.016,.007),kernel.shadeC(legCol,.8),s*.062,-.20,.052,{k:kernel.K.cloth,ry:s*.65});
      }
    }));
    const knee=new kernel.THREE.Group();knee.position.y=-.46;hip.add(knee); // 膝世界 y0.48
    knee.add(kernel.cseg(c=>{
      if(hero||o.armor){
        c.put(kernel.SPH(.068,16,12),kernel.SILVER,0,.004,.030,{k:kernel.K.metal,sy:1.08,sz:.92});  // poleyn
        c.put(kernel.CONE(.028,.085,9),kernel.BRASS,0,.010,.096,{k:kernel.K.metal,rx:1.35});
        c.put(kernel.TOR(.062,.007),kernel.BRASS,0,.004,.036,{k:kernel.K.metal,sz:1.1});
      }else c.put(kernel.SPH(fem?.052:.060,13,10),legCol,0,0,.012,{k:kernel.K.cloth,sy:1.05,sz:.95});
      c.put(kernel.loft([{y:.03,x:fem?.052:.060,z:fem?.056:.066,zo:-.006},
        {y:-.14,x:fem?.056:.066,z:fem?.062:.074,zo:-.012},
        {y:-.30,x:fem?.042:.050,z:fem?.047:.056,zo:-.004},
        {y:-.40,x:fem?.038:.044,z:fem?.042:.050}],15),legCol,0,0,0,{k:kernel.K.cloth});
      kernel.bootInto(c,o,{steel:hero||o.armor,col:(hero||o.armor)?0x33291f:o.dress?0x54382a:0x4a3421});
    }));
    return {hip:hip,knee:knee,s:s};
  }
  const armL=arm(-1),armR=arm(1),legL=leg(-1),legR=leg(1);
  root.traverse(m=>{if(m.isMesh)m.castShadow=true});
  return {root:root,hips:hips,spine:spine,chest:chest,neck:neck,head:head,
    hair:head.userData.hair,flow:head.userData.flow,
    armL:armL,armR:armR,legL:legL,legR:legR,opts:o};
}


function makeSword(){
  const g=new kernel.THREE.Group();
  const sh=new kernel.THREE.Shape();
  sh.moveTo(-.042,0);sh.lineTo(-.036,.88);sh.quadraticCurveTo(-.028,1.02,0,1.13);
  sh.quadraticCurveTo(.028,1.02,.036,.88);sh.lineTo(.042,0);sh.closePath();
  const bg=new kernel.THREE.ExtrudeGeometry(sh,{depth:.012,bevelEnabled:true,bevelThickness:.007,bevelSize:.009,bevelSegments:1,curveSegments:6});
  bg.translate(0,0,-.006);
  const blade=new kernel.THREE.Mesh(bg,new kernel.THREE.MeshStandardMaterial({color:0xdce8f0,roughness:.13,metalness:.96,
    emissive:0x1a4a58,emissiveIntensity:.22}));
  blade.castShadow=true;g.add(blade);g.userData.blade=blade;
  g.add(kernel.cseg(c=>{
    c.put(kernel.RB(.013,.82,.026,.004),0x7e8b96,0,.45,0,{k:kernel.K.metal});          // fuller
    [-1,1].forEach(s=>{
      c.put(kernel.tube([[0,.012,0],[s*.09,.028,0],[s*.155,.085,0],[s*.185,.16,0]],.016,10,7),kernel.BRASS,0,0,0,{k:kernel.K.metal});
      c.put(new kernel.THREE.OctahedronGeometry(.020,0),0x2fb8c9,s*.188,.172,0,{k:kernel.K.metal,sy:1.5});
    });
    c.put(kernel.SPH(.042,14,10),kernel.BRASS,0,.012,0,{k:kernel.K.metal,sx:1.35,sy:.8});
    c.put(new kernel.THREE.OctahedronGeometry(.024,0),0x2fb8c9,0,.016,.030,{k:kernel.K.metal,sy:1.3,sz:.6});
    c.put(kernel.CYL(.024,.027,.23,12),0x2c1e12,0,-.125,0,{k:kernel.K.leather});
    for(let i=0;i<6;i++)c.put(kernel.TOR(.029,.007),kernel.CRIMSON,0,-.035-i*.037,0,{k:kernel.K.cloth,rx:Math.PI/2});
    c.put(kernel.CYL(.034,.026,.035,12),kernel.BRASS,0,-.255,0,{k:kernel.K.metal});
    c.put(new kernel.THREE.OctahedronGeometry(.046,0),0x2fb8c9,0,-.315,0,{k:kernel.K.metal,sy:1.45});
    c.put(kernel.lockGeo(.17,.038,.012,.04,.02),kernel.CRIMSON,0,-.27,-.01,{k:kernel.K.cloth,rx:.3,rz:.2});  // tassel
  }));
  return g;
}

function limbSeg(build){const c=new kernel.Col();build(c);return c.mesh()}

function makeSwordsman(){
  const r=makeFigure({hero:true,seed:7,hairStyle:"hero",hair:0x33241a,eyeCol:0x2e6f7a,
    coat:kernel.COAT,trim:kernel.BRASS,legs:0x2a3138,strap:false});
  /* scabbard at the left hip, hung from the belt */
  const scab=new kernel.THREE.Group();scab.position.set(-.185,.10,-.01);scab.rotation.set(.42,0,.55);
  scab.add(kernel.cseg(c=>{
    c.put(kernel.loft([{y:.06,x:.042,z:.024},{y:-.3,x:.040,z:.022},{y:-.7,x:.036,z:.020},
      {y:-.92,x:.028,z:.016}],14,{p:.7,capBot:.02}),0x1d2f36,0,0,0,{k:kernel.K.leather});
    c.put(kernel.RB(.096,.075,.058,.014),kernel.BRASS,0,.075,0,{k:kernel.K.metal});
    c.put(kernel.CONE(.042,.15,9),kernel.BRASS,0,-.99,0,{k:kernel.K.metal,rx:Math.PI,sx:1,sz:.55});
    [-.02,-.36,-.70].forEach(y=>c.put(kernel.TOR(.046,.009),kernel.BRASS,0,y,0,{k:kernel.K.metal,rx:Math.PI/2,sx:1.05,sz:.62}));
    c.put(new kernel.THREE.OctahedronGeometry(.020,0),0x2fb8c9,0,-.36,.030,{k:kernel.K.metal,sy:1.5,sz:.6});
    c.put(kernel.RB(.018,.16,.010,.004),kernel.LEATHER,.02,.16,0,{k:kernel.K.leather,rz:-.3});
  }));
  r.hips.add(scab);r.scab=scab;
  const sword=makeSword();
  sword.rotation.set(1.35,0,-.15);r.armR.hand.add(sword);r.sword=sword;
  /* buckler on the left forearm */
  const buck=kernel.cseg(c=>{
    c.put(kernel.lathe([[.275,-.012],[.255,.018],[.19,.052],[.10,.078],[.015,.088]],24),kernel.SILVER,0,0,0,{k:kernel.K.metal});
    c.put(kernel.TOR(.272,.017),kernel.BRASS,0,.004,0,{k:kernel.K.metal,rx:Math.PI/2});
    c.put(kernel.TOR(.190,.009),kernel.BRASS,0,.052,0,{k:kernel.K.metal,rx:Math.PI/2});
    c.put(new kernel.THREE.OctahedronGeometry(.058,0),0x2fb8c9,0,.095,0,{k:kernel.K.metal,sy:.72});
    for(let i=0;i<10;i++){const a=i/10*kernel.TAU;
      c.put(kernel.SPH(.016,8,6),kernel.BRASS,Math.cos(a)*.228,.036,Math.sin(a)*.228,{k:kernel.K.metal});
      c.put(kernel.RB(.012,.010,.13,.004),kernel.STEELD,Math.cos(a)*.145,.058,Math.sin(a)*.145,
        {k:kernel.K.metal,ry:-a+Math.PI/2})}
  });
  buck.position.set(-.115,-.15,0);buck.rotation.z=Math.PI/2;r.armL.el.add(buck);
  /* cape: segmented cloth, spring-driven in the animator */
  const capeGeo=new kernel.THREE.PlaneGeometry(.82,1.30,12,16);
  capeGeo.translate(0,-.65,0);
  (function(){const p=capeGeo.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),t=kernel.clamp(-y/1.30,0,1);
      p.setX(i,x*(.66+.38*Math.pow(t,.7)));
      p.setY(i,y-Math.pow(Math.abs(x)/.41,2)*(.10*(1-t)+.035*t)+Math.sin(t*9)*0);
    }
    capeGeo.computeVertexNormals();})();
  const cape=new kernel.THREE.Mesh(capeGeo,new kernel.THREE.MeshStandardMaterial({map:kernel.tex(kernel.capeC,false),
    transparent:true,alphaTest:.5,side:kernel.THREE.DoubleSide,roughness:.94}));
  cape.position.set(0,.335,-.135);cape.castShadow=true;r.chest.add(cape);r.cape=cape;
  r.root.traverse(m=>{if(m.isMesh)m.castShadow=true});
  return r;
}

function makeNPC(o){
  const r=makeFigure(o);
  r.phase=kernel.rr(0,9);
  return r;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.limbSeg = limbSeg;
  kernel.makeSwordsman = makeSwordsman;
  kernel.makeNPC = makeNPC;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;
}
