/**
 * 第 56 層 帕尼村與巨樹古道 — NPC 群像
 * 職責：露露、守門人、哨兵、石匠等 13 位 NPC 的建立
 * 來源：原單檔 index.html 第 4173–4191 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：BRASS, CAP, CONE, CRIMSON, CYL, Col, LULU, RB, SILVER, SPH, STEELD, TOR, V3, bannerC, collide, groundH, limbSeg, makeNPC, rr, scene, tex, tube
 * 匯出（kernel 共享）：buildNPCs, dog, gatekeeper, lulu, npcs
 */

let kernel;


function placeNPC(n,x,z,ry,name){
  n.root.position.set(x,kernel.groundH(x,z),z);n.root.rotation.y=ry;
  n.home={x:x,z:z,ry:ry};n.name=name;n.title="帕尼村居民";
  n.pos=n.root.position;n.yaw=ry;n.vel=new kernel.V3();n.route=[];n.routeI=0;
  n.wait=kernel.rr(.5,2.5);n.state="idle";n.action="idle";n.gait=kernel.rr(0,6);n.speed=1.12;
  n.moveSpeed=0;n.greetCd=kernel.rr(0,5);n.waveT=0;n.nodT=0;n.talkT=0;n.stuckT=0;
  kernel.scene.add(n.root);kernel.npcs.push(n);
  n.collider=kernel.collide(x,z,.38,{dynamic:true,y0:n.pos.y-.3,y1:n.pos.y+1.82,
    kind:"npc",owner:n,los:false});
  return n;
}

function npcProfile(n,title,speed,route,lines,greet){
  n.title=title;n.speed=speed;n.route=route;n.lines=lines;n.greet=greet;
  n.routeI=0;n.wait=kernel.rr(1,3);
  if(route.length)n.action=route[0][2]||"idle";
  return n;
}

function buildNPCs(){
  // Lulu by the well, lantern in hand
  kernel.lulu=placeNPC(kernel.makeNPC({scale:.68,dress:true,coat:0x7a4a3a,apron:0xe8dcc2,trim:0xc8a468,
    scarf:0xb8543f,hair:0x4a2c18,hairStyle:"braids",seed:21,eyeCol:0x6b3d16,skin:0xf4cfae}),
    kernel.LULU.x,kernel.LULU.z,2.5,"露露");
  const lg=new kernel.THREE.Group();
  lg.add(kernel.limbSeg(c=>{
    c.put(kernel.TOR(.09,.012),kernel.STEELD,0,.16,0,{});
    c.put(kernel.CONE(.13,.11,8),kernel.STEELD,0,.1,0,{});
    c.put(kernel.CYL(.085,.07,.17,8),0xffb95a,0,-.02,0,{});
    c.put(kernel.CYL(.09,.06,.05,8),kernel.STEELD,0,-.13,0,{});}));
  lg.position.set(0,-.52,.06);kernel.lulu.armR.el.add(lg);
  kernel.lulu.armR.sh.rotation.x=-.5;kernel.lulu.armR.el.rotation.x=-.35;
  kernel.lulu.lantern=lg;
  // the gatekeeper and his sheepdog, inside the west gate
  kernel.gatekeeper=placeNPC(kernel.makeNPC({coat:0x3d4a42,longCoat:true,beard:0xb8b2a4,hair:0x9a9488,
    scarf:0x6d4a2c,seed:31,legs:0x2e2c28,old:true,hairStyle:"old",skin:0xead0bc,eyeCol:0x4a4438}),-31.5,6.8,-1.9,"守門人");
  const staff=new kernel.THREE.Group();
  staff.add(kernel.limbSeg(c=>{
    /* Gemini 二包：守門人法杖——握把纏繩環、燈籠籠骨、杖頭寶珠 */
    c.put(kernel.CYL(.025,.035,2.3,8),0x4c3822,0,.55,0,{});
    for(let i=0;i<5;i++)c.put(kernel.TOR(.032,.008),0x8a764f,0,-.05+i*.07,0,{rx:Math.PI/2});
    c.put(kernel.TOR(.045,.012),kernel.BRASS,0,1.42,0,{rx:Math.PI/2});
    c.put(kernel.TOR(.11,.018),kernel.BRASS,0,1.82,0,{});
    c.put(kernel.CYL(.07,.055,.15,8),0xffb95a,0,1.68,0,{});
    for(let i=0;i<4;i++){const a=i/4*Math.PI*2+.4;
      c.put(kernel.CYL(.008,.008,.2,5),kernel.STEELD,Math.cos(a)*.085,1.68,Math.sin(a)*.085,{})}
    c.put(kernel.SPH(.035,10,8),0x7fd4e8,0,1.94,0,{});
    c.put(kernel.CONE(.1,.1,8),kernel.STEELD,0,1.8,0,{});}));
  staff.position.set(.05,-.3,.1);kernel.gatekeeper.armR.el.add(staff);
  kernel.gatekeeper.armR.sh.rotation.x=-.22;
  kernel.dog=new kernel.THREE.Group();
  const db=new kernel.Col();
  db.put(kernel.SPH(.3,16,12),0xd8d2c4,0,.52,0,{sx:.78,sy:.85,sz:1.5});
  db.put(kernel.SPH(.26,14,11),0x3a3630,0,.62,-.12,{sx:.8,sy:.7,sz:1.2});       // saddle patch
  db.put(kernel.TOR(.17,.028),kernel.CRIMSON,0,.68,.42,{rx:Math.PI/2-.4});
  kernel.dog.add(db.mesh());
  kernel.dog.userData.legs=[[-.15,.3],[.15,.3],[-.15,-.32],[.15,-.32]].map(p=>{
    const g=new kernel.THREE.Group();g.position.set(p[0],.44,p[1]);
    g.add(kernel.limbSeg(c=>{
      c.put(kernel.CAP(.055,.22),0xd8d2c4,0,-.18,0,{});
      c.put(kernel.RB(.1,.07,.17,.025),0xcac2b0,0,-.4,.04,{});
    }));
    kernel.dog.add(g);return g;
  });
  const dhead=new kernel.THREE.Group();dhead.position.set(0,.74,.46);
  dhead.add(kernel.limbSeg(c=>{
    c.put(kernel.SPH(.17,16,12),0xd8d2c4,0,0,0,{sy:.92,sz:1.05});
    c.put(kernel.SPH(.15,13,10),0x3a3630,-.07,.06,-.02,{sx:.8});
    c.put(kernel.RB(.13,.11,.22,.04),0xe2dccc,0,-.05,.17,{});
    c.put(kernel.SPH(.045,9,7),0x1c1814,0,-.02,.29,{});
    [-1,1].forEach(s=>{
      c.put(kernel.SPH(.026,8,6),0x241a10,s*.075,.055,.14,{});
      c.put(kernel.CONE(.075,.22,8),0x3a3630,s*.13,.17,-.03,{rz:s*-.35,sx:1,sz:.5})});
  }));
  kernel.dog.add(dhead);kernel.dog.userData.head=dhead;
  const tail=new kernel.THREE.Group();tail.position.set(0,.66,-.44);
  tail.add(kernel.limbSeg(c=>{
    c.put(kernel.tube([[0,0,0],[0,.14,-.2],[0,.3,-.3]],.055,9,7),0xd8d2c4,0,0,0,{});
    c.put(kernel.SPH(.08,9,7),0xf0eadc,0,.32,-.3,{});}));
  kernel.dog.add(tail);kernel.dog.userData.tail=tail;
  kernel.dog.position.set(-30.2,kernel.groundH(-30.2,8.6),8.6);kernel.dog.rotation.y=-2.3;
  kernel.dog.traverse(m=>{if(m.isMesh)m.castShadow=true});
  kernel.scene.add(kernel.dog);
  // silver-blue sentinels: east gate + fortress approach
  const sentinels=[];
  [[33.5,-1.5,-1.7],[33.5,5.5,-1.4],[72,-9.5,-1.8]].forEach((p,i)=>{
    const s=placeNPC(kernel.makeNPC({armor:true,helmet:true,coat:0x24466b,plume:0x2b4d78,seed:41+i}),
      p[0],p[1],p[2],"聖龍聯合哨兵");
    const spear=new kernel.THREE.Group();
    spear.add(kernel.limbSeg(c=>{
      c.put(kernel.CYL(.022,.028,3.4,8),0x4c3822,0,.9,0,{});
      c.put(kernel.CONE(.06,.52,8),kernel.SILVER,0,2.85,0,{sx:1,sz:.4});
      c.put(kernel.TOR(.05,.014),kernel.BRASS,0,2.56,0,{rx:Math.PI/2});
      c.put(kernel.RB(.05,.5,.3,.01),0x24466b,0,2.25,.17,{rx:.1});}));
    spear.position.set(.04,-.32,.05);s.armR.el.add(spear);
    s.armR.sh.rotation.x=-.12;s.armR.el.rotation.x=-.2;
    const sh=new kernel.THREE.Shape();
    sh.moveTo(-.3,.55);sh.lineTo(.3,.55);sh.lineTo(.3,-.05);
    sh.quadraticCurveTo(.3,-.5,0,-.68);sh.quadraticCurveTo(-.3,-.5,-.3,-.05);sh.closePath();
    const shield=new kernel.THREE.Group();
    const sm=new kernel.THREE.Mesh(new kernel.THREE.ExtrudeGeometry(sh,{depth:.05,bevelEnabled:true,
      bevelThickness:.02,bevelSize:.02,bevelSegments:1,curveSegments:8}),
      new kernel.THREE.MeshStandardMaterial({map:kernel.tex(kernel.bannerC,false),roughness:.5,metalness:.35}));
    sm.castShadow=true;shield.add(sm);
    shield.add(kernel.limbSeg(c=>{c.put(kernel.SPH(.09,11,8),kernel.BRASS,0,.05,.07,{sz:.6})}));
    shield.position.set(-.2,-.2,.05);shield.rotation.y=-.5;s.armL.el.add(shield);
    s.armL.el.rotation.x=-.55;
    sentinels.push(s);
  });
  // stonemason at the forge, merchant at the stalls, a villager
  const mason=placeNPC(kernel.makeNPC({coat:0x5a4a38,apron:0x4a3826,hair:0x241a10,beard:0x2e2114,seed:51,hairStyle:"crop",stocky:true,skin:0xdfa87e,stubble:0x2e2114}),
    18.2,13.2,2.6,"石匠");
  mason.armR.sh.rotation.x=-.7;
  const ham=new kernel.THREE.Group();
  ham.add(kernel.limbSeg(c=>{c.put(kernel.CYL(.02,.025,.62,7),0x4c3822,0,.2,0,{});
    c.put(kernel.RB(.2,.11,.11,.02),kernel.STEELD,0,.52,0,{})}));
  ham.rotation.x=1.2;ham.position.set(0,-.34,.04);mason.armR.el.add(ham);
  mason.hammer=true;
  const merchant=placeNPC(kernel.makeNPC({dress:true,coat:0x2e4a52,apron:0xd8c9a4,trim:0xc8a468,hair:0x1e1610,
    hairStyle:"bun",seed:61,scarf:0xc8a468,skin:0xf2c9a6,eyeCol:0x274b4a}),-4,-13.6,.15,"雲帆商隊領隊");
  const vendor=placeNPC(kernel.makeNPC({coat:0x5c4632,longCoat:true,hair:0x3a2817,seed:71,scarf:0x7a3a30,hairStyle:"neat",skin:0xeab98f}),
    6.5,-8.5,-2.6,"市集攤主");
  const wellVillager=placeNPC(kernel.makeNPC({dress:true,coat:0x6d3f46,apron:0xe0d2b2,hair:0x3a2114,hairStyle:"long",seed:81,skin:0xf2c8a4,eyeCol:0x5a3a20}),
    -16.5,17.5,1.1,"井邊村民");
  const laundryVillager=placeNPC(kernel.makeNPC({dress:true,coat:0x40584a,apron:0xd8c9a4,hair:0x241a10,
    hairStyle:"bun",seed:91,scarf:0x9a7c50,skin:0xeab98f}),11,19.2,-.4,"洗衣村民");
  const hunter=placeNPC(kernel.makeNPC({coat:0x3d4a38,longCoat:true,hair:0x1e1610,seed:101,scarf:0x8a6a3a,legs:0x2c2c26,strap:true,skin:0xe2ac80,eyeCol:0x3d5a34}),
    -12,-18,3.0,"年輕獵人");
  const councilSwordsman=placeNPC(kernel.makeNPC({armor:true,coat:0x354a52,hair:0x2c1c10,seed:111,scarf:0xb8543f,hairStyle:"neat",skin:0xefc29c,eyeCol:0x33506e}),
    5.2,8.7,0,"攻略組劍士");
  const groom=placeNPC(kernel.makeNPC({coat:0x5a4632,apron:0x453322,hair:0x3a2817,beard:0x34261a,beardLen:.14,seed:121,skin:0xe4ae82,stubble:0x34261a}),
    50,12.3,3.1,"驛站馬伕");
  // a bow across the hunter's back, a sheathed sword for the council swordsman
  const bow=new kernel.THREE.Group();
  bow.add(kernel.limbSeg(c=>{
    c.put(kernel.tube([[0,-.62,0],[.18,-.3,0],[.22,0,0],[.18,.3,0],[0,.62,0]],.018,16,6),0x4c3822,0,0,0,{});
    c.put(kernel.CYL(.006,.006,1.24,5),0xd8c9a4,0,0,0,{});
  }));
  bow.position.set(.05,.10,-.165);bow.rotation.z=.55;hunter.chest.add(bow);
  const sheath=new kernel.THREE.Group();
  sheath.add(kernel.limbSeg(c=>{
    c.put(kernel.RB(.07,.92,.045,.015),0x24333c,0,-.38,0,{});
    c.put(kernel.RB(.2,.045,.06,.01),kernel.BRASS,0,.12,0,{});
    c.put(kernel.CYL(.025,.03,.24,7),0x2c1e12,0,.25,0,{});
  }));
  sheath.position.set(-.24,.02,-.04);sheath.rotation.z=.5;councilSwordsman.hips.add(sheath);

  npcProfile(kernel.lulu,"帕尼村的小女孩",.88,[
    [kernel.LULU.x,kernel.LULU.z,"idle",5,2.5],[-14.8,10.6,"pick",5,2.8],[-12.5,12.5,"pick",4,1.2],
    [-10.5,4.2,"look",4,-.6],[-5.5,6.8,"look",4,-1.2],[-9,3.2,"idle",3,2.6],
    [kernel.LULU.x,kernel.LULU.z,"idle",6,2.5]],{
    day:["哥哥是攻略組的人嗎？你的披風上有峽谷的灰。",
      "大人們最近一直在吵那扇木門。可是門又沒有做錯事。",
      "晚上不要急著去西邊喔。牠聽得見腳步聲，也聽得見歌。"],
    night:["噓——你也睡不著嗎？那我唱小聲一點。",
      "睡吧，睡吧，山風也累了……鐵甲大蛇也會睡。",
      "你聽，峽谷那邊的呼吸慢下來了。不要吵醒牠的夢喔。"]},
    "哥哥，今天的風有松脂的味道。");
  npcProfile(kernel.gatekeeper,"西門夜巡 · 牧羊犬的主人",1.18,[
    [-31.5,6.8,"guard",6,-1.9],[-33.4,2.6,"inspect",5,-1.57],[-32.6,-5.2,"guard",5,-2.4],
    [-30.5,-11.5,"inspect",4,-2.8],[-31.5,-5.5,"walk",0],[-33.4,.5,"inspect",5,-1.57],
    [-31.5,6.8,"guard",5,-1.9],[-29.6,12.5,"inspect",4,-2.2],[-30.8,8.5,"walk",0]],{
    day:["這扇門拆不掉的，劍士。系統說它不可破壞，村子也靠它活到今天。",
      "攻略組吵了一週。有人想把 Geocrawler 引進村裡，借街道和屋頂圍殺牠。",
      "我只問一句：如果門裡的人只是數據，為什麼他們會怕？",
      "你若想走慢一點的路，入夜後去井邊。露露知道大人忘記的事。"],
    night:["夜裡的門只為信得過的人開。我的狗沒有叫，算你過關。",
      "聽見了嗎？那孩子又在唱了。蟲鳴一停，就代表峽谷裡的東西醒著。",
      "巡牆不是為了打贏誰，是讓屋裡的人能睡到天亮。"]},
    "站住——啊，是你。門還好好的。");
  npcProfile(mason,"修牆人 · 石匠工坊",1.05,[
    [18.2,13.2,"hammer",7,2.6],[19.5,16.2,"walk",0],[21.3,18.6,"chisel",8,.7],
    [24.8,20.6,"inspect",5,1.2],[28,18.2,"inspect",6,1.8],[24.5,19.5,"walk",0],
    [21.3,18.6,"chisel",6,.7],[19.2,15.8,"walk",0]],[
    "牆不會自己站好。木樁會鬆，岩屋會裂，冬天一來全都找上門。",
    "攻略組只看見 Boss 的血條；我看見的是哪根樁子先倒、哪戶人家先漏風。",
    "真要打，就在峽谷打。別把我修了半輩子的村子當陷阱。"],
    "小心腳下，剛鑿好的石頭最利。");
  npcProfile(merchant,"雲帆商隊 · 跨層護衛委託",1.38,[
    [-4,-13.6,"sort",6,.15],[-1,-8.6,"chat",4,1.2],[8,-4.5,"walk",0],[20,-1,"walk",0],
    [32,1.2,"walk",0],[36,2,"walk",0],[41,4.5,"walk",0],[46,7.4,"sort",7,2.6],
    [48,5.4,"inspect",5,0],[52,5.6,"walk",0],[54.2,8.6,"sort",7,-2.4],[50,5.2,"walk",0],
    [42,4.2,"walk",0],[36,2,"walk",0],[24,0,"walk",0],[8,-4.5,"walk",0],[-1,-8.6,"chat",4,-1.4]],[
    "雲帆商隊從五十五層上來，貨要送去五十七層。偏偏這一層的西邊盤著鐵甲大蛇。",
    "聖龍聯合把總部搬高一層，血盟騎士團在下面看著；我們商人只希望路能通。",
    "護衛委託還掛著：木門之外，不求快，只求貨和人一起回來。",
    "你若聽見露露的歌，別笑。那孩子比很多情報商都準。"],
    "要看貨嗎？先說好，驛站的箱子不能亂翻。");
  const sentinelLines=[
    "聖龍聯合在此駐防。五十五層的人若問起，就說我們比他們高一層。",
    "別誤會，較勁歸較勁。真讓 Geocrawler 進村，公會的名聲也一起埋了。",
    "要塞的吊閘不會為閒人開。等攻略會議有結論，再談出擊。"];
  npcProfile(sentinels[0],"聖龍聯合 · 東門哨位",1.08,[
    [33.5,-1.5,"guard",7,-1.7],[30.5,-4.5,"guard",5,-2.6],[32.5,.5,"walk",0],
    [33.5,4.2,"guard",6,1.4],[31,1,"walk",0]],sentinelLines,"東門哨位，報上來意。");
  npcProfile(sentinels[1],"聖龍聯合 · 換班巡邏",1.16,[
    [33.5,5.5,"guard",6,-1.4],[36,2,"walk",0],[39.5,5.5,"guard",5,.8],
    [42,2.5,"inspect",4,1.57],[38.5,-.5,"guard",5,2.6],[36,2,"walk",0]],sentinelLines,"換班巡邏中，道路保持暢通。");
  npcProfile(sentinels[2],"聖龍聯合 · 要塞前哨",1.14,[
    [72,-9.5,"guard",6,-1.8],[77,-12.5,"walk",0],[80.3,-16,"guard",8,1.57],
    [76,-7.5,"inspect",5,2.4],[70,-6.5,"guard",5,-2.8]],[
    "前面是要塞西門。吊閘落著，誰都不能穿過去。",
    "我們和血盟騎士團較勁不假，但五十七層若出事，這裡就是他們退回來的路。",
    "峽谷的鐵甲幼蛇最近靠近道路。衝刺聲太大，牠們老遠就抬頭。"],
    "要塞前哨，停步。");
  npcProfile(vendor,"帕尼市集 · 乾糧與磨石",1.02,[
    [6.5,-8.5,"chat",6,-2.6],[10,-8,"sort",6,3.0],[3,-9,"chat",5,-2.8],
    [-1.2,-8.6,"sort",6,3.1],[2,-7.2,"chat",4,1.2]],[
    "松脂、乾糧、修劍的磨石都有。攻略組一吵架，價格就跟著緊張。",
    "有人說引怪進村最快。快是快，我的攤子大概也最先變成柴。",
    "露露常來拿小麵包。她唱歌那晚，連狗都睡得比較沉。"],
    "來看看，今天的磨石不錯。");
  npcProfile(wellVillager,"帕尼村居民 · 井邊",1.0,[
    [-16.5,17.5,"laundry",6,1.1],[-13.5,16,"walk",0],[-13.2,11.2,"carry",6,2.4],
    [-15,5.2,"chat",5,.6],[-12.8,10.5,"walk",0],[-14,16.5,"walk",0]],[
    "井水白天有石粉味，夜裡卻很甜。露露說那是山在睡覺。",
    "我們不是不知道外面的怪物。只是日子還是要過，水還是要打。",
    "如果你們決定守村，我會把熱湯留到你們回來。"],
    "水剛打好，要喝一口嗎？");
  npcProfile(laundryVillager,"帕尼村居民 · 曬衣繩",1.0,[
    [11,19.2,"laundry",7,-.4],[14,16.2,"garden",6,.4],[10.5,14.5,"chat",4,-1.2],
    [7.5,18.5,"laundry",6,1.4]],[
    "高空的風乾得快，就是衣角常沾松脂。",
    "巨樹那邊的棧道我爬過一次。欄杆是真的，腿軟也是真的。",
    "山羊群在北邊坡上，別追太緊，牠們會整群跑給你看。"],
    "小心，衣服還沒乾。");
  npcProfile(hunter,"年輕獵人 · 野外生態",1.28,[
    [-12,-18,"look",5,3.0],[-11,-28,"guard",6,3.14],[-13,-19,"walk",0],
    [-8.5,-10.5,"chat",5,1.2],[-10,-14,"walk",0]],[
    "峽谷不只有 Geocrawler。岩蜥趴著像石頭，鐵甲幼蛇守著水晶，野犬會呼叫同伴。",
    "怪物先聽見你，才看見你。衝刺、揮劍、落地聲，都會讓牠們抬頭。",
    "頭上冒問號時還能退；變成驚嘆號，就準備看前搖。"],
    "腳步放輕，北邊有山羊。");
  npcProfile(councilSwordsman,"攻略組 · 會議代表",1.08,[
    [5.2,8.7,"inspect",7,0],[1.5,7.2,"look",5,-.6],[-5,3.2,"chat",5,-1.4],
    [0,6.5,"walk",0],[8.2,9.2,"inspect",6,-.8]],[
    "會議桌上只有兩條路：引怪入村速攻，或先取得村民信任。",
    "速攻派說 NPC 會重生；守村派問，重生回來的還是同一個人嗎？",
    "我們卡了一週。真正缺的不是傷害，是一個不用犧牲誰的答案。"],
    "會議還沒結束，但你可以看地圖。");
  npcProfile(groom,"雲帆驛站 · 馬伕",1.05,[
    [50,12.3,"sort",6,3.1],[46.8,11.2,"carry",5,-1.2],[49,7.2,"inspect",4,0],
    [53.5,10.2,"sort",6,2.6],[51.5,12.6,"walk",0]],[
    "貨車、草料、水桶都在。只差一條安全的路。",
    "野犬群常在東邊坡上繞，聽見衝刺就整群抬頭。",
    "領隊嘴上催得急，真出發時比誰都小心。"],
    "驛站裡慢點走，箱子多。");
  kernel.dog.userData.pos=kernel.dog.position;kernel.dog.userData.yaw=-2.3;kernel.dog.userData.gait=0;
  kernel.dog.userData.speed=0;kernel.dog.userData.sniffT=0;kernel.dog.userData.barkCd=0;
  kernel.dog.userData.collider=kernel.collide(kernel.dog.position.x,kernel.dog.position.z,.34,
    {dynamic:true,y0:kernel.dog.position.y-.2,y1:kernel.dog.position.y+.95,kind:"dog",owner:kernel.dog,los:false});
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.buildNPCs = buildNPCs;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;

kernel.npcs = [];
}
