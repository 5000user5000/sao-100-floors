/**
 * 第 56 層 帕尼村與巨樹古道 — 夜井（世界大擴充）
 * 職責：動態轆轤/搖柄/繩/水桶、反射感井水面、井邊活板門與梯子、
 *       井底探索小空間（石室/水池/水晶/寶箱位）、許願光與回聲圈演出。
 * 依賴（kernel 共享）：WELL, MAT, RB, CYL, SPH, TOR, beam, bigGlowPts, clamp,
 *   collide, collideSeg, damp, flushBuckets, glowPts, glowTexture, groundH,
 *   haloMaterialParams, lanternHead, lathe,
 *   lerp, pop, push, put, scene, supportCircle, supportRamp, tube, worldPt, Col, THREE
 * 匯出（kernel 共享）：buildWellExpansion, updateWell, wellState
 *
 * 玩法邏輯（打水節奏/聽歌/許願）在 systems/minigames.js，本檔只管長相與動畫狀態。
 */

let kernel;
let waterMat, poolMat, bucketG, crankPivot, ropeMesh, hatchPivot, wishSprite, echoRings = [];

function waterMaterial(deep, glint){
  return new kernel.THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{uTime:{value:0}, uNight:{value:0},
      uDeep:{value:new kernel.THREE.Color(deep)}, uGlint:{value:new kernel.THREE.Color(glint)}},
    vertexShader:`varying vec2 vUv; varying vec3 vW;
      void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader:`varying vec2 vUv; varying vec3 vW;
      uniform float uTime,uNight; uniform vec3 uDeep,uGlint;
      void main(){
        vec2 c=vUv-.5; float r=length(c)*2.;
        float rings=sin(r*26.-uTime*2.2)*.5+.5;
        float ripple=sin((vW.x+vW.z)*7.+uTime*1.7)*sin((vW.x-vW.z)*6.-uTime*1.3);
        float fres=pow(1.-r,1.6);
        vec3 col=uDeep*(.55+.45*fres)+uGlint*(rings*.16+max(ripple,0.)*.13)*(0.55+uNight);
        float moon=pow(max(0.,1.-abs(c.x+.18)*3.2),3.)*pow(max(0.,1.-abs(c.y-.1)*2.4),2.);
        col+=uGlint*moon*(.35+uNight*.9);
        gl_FragColor=vec4(col,.92);
      }`});
}

function buildWellExpansion(){
  const {x, z} = kernel.WELL;
  const gy = kernel.groundH(x, z);
  kernel.wellState = {bucketY:.18, bucketTarget:.18, crankAngle:0, crankVel:0,
    hatchOpen:0, hatchTarget:0, wishT:0, echoT:0, x:x, z:z, gy:gy,
    hatch:{x:-7.3, z:10.9}, chamber:{x:x, z:z, floorY:-3.3}};
  // 井水面（反射感 shader：漣漪圈 + 月光帶，夜間更亮）
  waterMat = waterMaterial(0x1e4a63, 0x9fd8e8); // Gemini 二包井水 #1E4A63
  const water = new kernel.THREE.Mesh(new kernel.THREE.CircleGeometry(1.13, 26), waterMat);
  water.rotation.x = -Math.PI/2; water.position.set(x, gy+.72, z);
  kernel.scene.add(water);
  // 動態轆轤搖柄（繞井口橫軸轉）+ 繩 + 水桶
  const frame = new kernel.THREE.Group();
  frame.position.set(x, gy, z); frame.rotation.y = .5;
  kernel.scene.add(frame);
  crankPivot = new kernel.THREE.Group();
  crankPivot.position.set(0, 2.75, 0);
  frame.add(crankPivot);
  const cc = new kernel.Col();
  cc.put(kernel.CYL(.13,.13,3.1,11), 0x5a4632, 0,0,0,{rz:Math.PI/2});
  for(let i=0;i<7;i++) cc.put(kernel.TOR(.15,.032), 0x8a764f, -.3+i*.1,0,0,{ry:Math.PI/2});
  cc.put(kernel.tube([[1.55,0,0],[1.92,0,0],[1.92,-.46,0],[1.78,-.58,0]],.035,12,6), 0x3a4148, 0,0,0,{});
  cc.put(kernel.CYL(.045,.05,.34,8), 0x6d4a2c, 1.78,-.58,0,{rz:Math.PI/2});
  const crankMesh = cc.mesh(); crankMesh.castShadow = true;
  crankPivot.add(crankMesh);
  bucketG = new kernel.THREE.Group(); frame.add(bucketG);
  const bc = new kernel.Col();
  bc.put(kernel.lathe([[.2,0],[.27,.1],[.3,.4],[.32,.46]],13), 0x7a5a38, 0,0,0,{});
  bc.put(kernel.TOR(.3,.025), 0x3a4148, 0,.18,0,{rx:Math.PI/2});
  bc.put(kernel.TOR(.3,.02,Math.PI), 0x3a4148, 0,.46,0,{});
  bc.put(new kernel.THREE.CircleGeometry(.27,14), 0x2e6d84, 0,.4,0,{rx:-Math.PI/2});
  const bucketMesh = bc.mesh(); bucketMesh.castShadow = true;
  bucketG.add(bucketMesh);
  ropeMesh = new kernel.THREE.Mesh(new kernel.THREE.CylinderGeometry(.02,.02,1,6),
    new kernel.THREE.MeshStandardMaterial({color:0x8a764f, roughness:1}));
  frame.add(ropeMesh);
  // 許願光（投幣時井口升起的光點）
  wishSprite = new kernel.THREE.Sprite(new kernel.THREE.SpriteMaterial(Object.assign(
    kernel.haloMaterialParams(kernel.glowTexture(), 0, kernel.THREE),
    {color:0xffe9a8})));
  wishSprite.position.set(x, gy+1.3, z); wishSprite.scale.set(1.6,1.6,1);
  kernel.scene.add(wishSprite);
  // 回聲圈（聽歌/回聲時擴散）
  echoRings = [0,1,2].map(i=>{
    const ring = new kernel.THREE.Mesh(new kernel.THREE.TorusGeometry(1,.022,6,42),
      new kernel.THREE.MeshBasicMaterial({color:0x9fe4f4, transparent:true, opacity:0,
        depthWrite:false, blending:kernel.THREE.AdditiveBlending}));
    ring.rotation.x = Math.PI/2; ring.position.set(x, gy+1.05+i*.24, z);
    kernel.scene.add(ring); return ring;
  });

  /* ── 井底探索：活板門 + 梯子坡道 + 石室 ── */
  const hx = kernel.wellState.hatch.x, hz = kernel.wellState.hatch.z;
  const hy = kernel.groundH(hx, hz);
  kernel.push(hx, hy, hz, {ry:.65});
  kernel.put("stone", kernel.CYL(1.02,1.14,.34,16), 0,.1,0,{uvx:3,uv:1});
  kernel.put("dark", kernel.CYL(.86,.86,.1,16), 0,.26,0);
  for(let i=0;i<8;i++){
    const a = i/8*kernel.TAU;
    kernel.put("stone", kernel.RB(.34,.24,.3,.04), Math.cos(a)*1.0,.3,Math.sin(a)*1.0,{ry:-a,uv:1.2});
  }
  kernel.lanternHead(1.25,1.05,.55,.85);
  kernel.put("log", kernel.CYL(.06,.08,1.5,8), 1.25,.55,.55);
  kernel.pop();
  kernel.collide(hx+1.05, hz+.35, .18, {y1:hy+1.6, kind:"pole", los:false});
  // 活板門（動態掀開）
  hatchPivot = new kernel.THREE.Group();
  hatchPivot.position.set(hx-.62, hy+.3, hz-.42); hatchPivot.rotation.y = .65;
  const hc = new kernel.Col();
  for(let i=0;i<4;i++) hc.put(kernel.RB(1.42,.09,.36,.015), [0x6d4a2c,0x75502e,0x654628,0x7a5230][i], .72,.02,-.56+i*.38,{});
  [.18,1.26].forEach(px=>hc.put(kernel.RB(.12,.05,1.5,.01), 0x3a4148, px,.09,0,{}));
  hc.put(kernel.TOR(.14,.026), 0xb08a4a, 1.28,.12,0,{rx:Math.PI/2});
  const hatchMesh = hc.mesh(); hatchMesh.castShadow = true;
  hatchPivot.add(hatchMesh); kernel.scene.add(hatchPivot);
  // 梯子坡道（支撐面即爬梯路徑）+ 梯 rails/rungs 視覺
  const floorY = kernel.wellState.chamber.floorY;
  kernel.supportRamp(hx, hz, hy+.18, x+1.35, z+1.05, floorY+.05, 1.15, {kind:"ladder", thick:.14});
  const top = new kernel.THREE.Vector3(hx, hy+.1, hz), bot = new kernel.THREE.Vector3(x+1.35, floorY+.15, z+1.05);
  const dir = bot.clone().sub(top), side = new kernel.THREE.Vector3(-dir.z,0,dir.x).normalize().multiplyScalar(.42);
  [-1,1].forEach(s=>{
    const a = top.clone().addScaledVector(side,s), b = bot.clone().addScaledVector(side,s);
    kernel.beam("log",[a.x,a.y,a.z],[b.x,b.y,b.z],.055);
  });
  for(let i=1;i<11;i++){
    const p = top.clone().addScaledVector(dir, i/11);
    const a = p.clone().add(side), b = p.clone().sub(side);
    kernel.beam("log",[a.x,a.y,a.z],[b.x,b.y,b.z],.04);
  }
  // 石室：地板/牆/天花環/水池/水晶/燈
  const ch = kernel.wellState.chamber;
  kernel.put("stone", kernel.CYL(3.25,3.45,.3,22), ch.x, floorY-.14, ch.z,{uvx:5,uv:1});
  kernel.supportCircle(ch.x, ch.z, 3.05, floorY+.02, {kind:"wellfloor", thick:.2});
  const wallMat = kernel.MAT.stone.clone(); wallMat.side = kernel.THREE.BackSide;
  const wall = new kernel.THREE.Mesh(new kernel.THREE.CylinderGeometry(3.18,3.3,3.9,22,1,true), wallMat);
  wall.position.set(ch.x, floorY+1.95, ch.z); wall.receiveShadow = true;
  kernel.scene.add(wall);
  const ceil = new kernel.THREE.Mesh(new kernel.THREE.RingGeometry(.95,3.35,22),
    new kernel.THREE.MeshStandardMaterial({color:0x2c2620, roughness:1, side:kernel.THREE.DoubleSide}));
  ceil.rotation.x = Math.PI/2; ceil.position.set(ch.x, floorY+3.82, ch.z);
  kernel.scene.add(ceil);
  // 牆碰撞段（留梯子入口缺口，kind house 兼相機遮擋）
  for(let i=0;i<14;i++){
    const a0 = i/14*kernel.TAU, a1 = (i+1)/14*kernel.TAU, am = (a0+a1)/2;
    let dGap = Math.abs(((am-.67+Math.PI*3)%kernel.TAU)-Math.PI);
    if(dGap < .34) continue;
    kernel.collideSeg(ch.x+Math.cos(a0)*3.02, ch.z+Math.sin(a0)*3.02,
      ch.x+Math.cos(a1)*3.02, ch.z+Math.sin(a1)*3.02, .2,
      {y0:floorY-1, y1:floorY+4.1, kind:"house"});
  }
  poolMat = waterMaterial(0x1e4a63, 0x7fe0d8);
  const pool = new kernel.THREE.Mesh(new kernel.THREE.CircleGeometry(1.35,22), poolMat);
  pool.rotation.x = -Math.PI/2; pool.position.set(ch.x-1.15, floorY+.06, ch.z-.7);
  kernel.scene.add(pool);
  kernel.push(ch.x, floorY, ch.z, {});
  [[-2.2,1.5,.9],[2.35,-1.3,1.15],[-.4,-2.55,.75],[2.5,1.15,.65]].forEach((p,i)=>{
    for(let j=0;j<5;j++)
      kernel.put("crystal", kernel.CONE(.13+j*.03,.65+j*.22,6),
        p[0]+(j-2)*.17, .3+j*.1, p[1]+((j*37+i*13)%5-2)*.09,
        {rx:(j-2)*.16, rz:(2-j)*.13, s:p[2]});
    kernel.glowPts.push(kernel.worldPt(p[0],1.0,p[1]));
  });
  kernel.lanternHead(1.9,2.15,1.9,.95);
  kernel.put("log", kernel.CYL(.05,.07,2.15,8), 1.9,1.07,1.9);
  // 許願幣堆（金色小圓盤）
  for(let i=0;i<16;i++){
    const a = i*2.4, r = .18+(i%5)*.09;
    kernel.put("brass", kernel.CYL(.09,.09,.025,10), -1.15+Math.cos(a)*r, .1+(i%3)*.03, -.7+Math.sin(a)*r);
  }
  kernel.pop();
  /* Gemini 二包：井底水晶苔＋古石刻——苔斑貼水晶簇與池邊，石刻串露露搖籃曲/Geocrawler 來歷，
     互動閱讀在 minigames（well-inscription）。 */
  {const moss = new kernel.Col();
   const mossCols = [0x3f7a4a,0x57a05e,0x2e5c3a,0x7fd4a8];
   [[-2.2,1.5],[2.35,-1.3],[-.4,-2.55],[2.5,1.15],[-1.15,-.7]].forEach((p,ci)=>{
     for(let i=0;i<9;i++){
       const a=i*2.4+ci, r=.28+(i%4)*.14;
       moss.put(kernel.SPH(.09+(i%3)*.035,8,6), mossCols[(i+ci)%4],
         ch.x+p[0]+Math.cos(a)*r, floorY+.10+(i%3)*.07, ch.z+p[1]+Math.sin(a)*r,
         {sy:.45,sx:1.3,sz:1.1,ry:a});
     }
     kernel.glowPts.push(new kernel.V3(ch.x+p[0], floorY+.55, ch.z+p[1]));
   });
   const mossMesh = moss.mesh(new kernel.THREE.MeshStandardMaterial({
     vertexColors:true, roughness:.85, emissive:0x1d4a2e, emissiveIntensity:.55}));
   mossMesh.castShadow = false; kernel.scene.add(mossMesh);
   // 古石刻：嵌牆石板＋刻線（五線譜狀）＋蛇形紋＋月紋，微光描線
   const ang = 2.35, ix = ch.x+Math.cos(ang)*2.82, iz = ch.z+Math.sin(ang)*2.82;
   const slab = new kernel.THREE.Group();
   slab.position.set(ix, floorY+1.42, iz);
   slab.rotation.y = Math.atan2(ch.x-ix, ch.z-iz);
   const sc = new kernel.Col();
   sc.put(kernel.RB(1.35,1.75,.16,.05), 0x6d7680, 0,0,0,{});
   sc.put(kernel.RB(1.18,1.58,.05,.03), 0x59636e, 0,0,.07,{});
   for(let i=0;i<5;i++) // 刻線：搖籃曲五線
     sc.put(kernel.RB(1.0,.028,.03,.008), 0x9fe4f4, 0,.52-i*.17,.11,{});
   for(let i=0;i<9;i++){ // 蛇形紋（Geocrawler）沿刻線下伏
     const t=i/8;
     sc.put(kernel.SPH(.055,8,6), 0xffb95a, -.44+t*.88, -.42+Math.sin(t*6.2)*.13, .11,{sz:.5});
   }
   sc.put(kernel.TOR(.14,.028), 0xffe9a8, .38,.62,.11,{}); // 月紋
   sc.put(kernel.SPH(.05,8,6), 0xffe9a8, -.42,.62,.11,{sz:.5}); // 星/井口
   const slabMesh = sc.mesh(new kernel.THREE.MeshStandardMaterial({
     vertexColors:true, roughness:.8, emissive:0x223a44, emissiveIntensity:.5}));
   slabMesh.castShadow = true; slab.add(slabMesh); kernel.scene.add(slab);
   kernel.wellState.inscription = {x:ix, y:floorY+1.42, z:iz};
   kernel.glowPts.push(new kernel.V3(ix, floorY+1.5, iz));}
  kernel.bigGlowPts.push(new kernel.THREE.Vector3(ch.x, floorY+1.6, ch.z));
  kernel.flushBuckets(kernel.scene, true);
}

function updateWell(dt, time){
  const st = kernel.wellState; if(!st) return;
  st.bucketY = kernel.damp(st.bucketY, st.bucketTarget, 3.2, dt);
  st.crankVel *= Math.exp(-2.6*dt);
  st.crankAngle += st.crankVel*dt;
  if(crankPivot) crankPivot.rotation.x = st.crankAngle;
  const bucketBaseY = kernel.lerp(.32, 1.72, st.bucketY);
  if(bucketG){
    bucketG.position.set(0, bucketBaseY, 0);
    bucketG.rotation.z = Math.sin(time*1.6)*.045*(1-st.bucketY*.6);
    bucketG.rotation.x = Math.cos(time*1.3)*.035;
  }
  if(ropeMesh){
    const topY = 2.75, botY = bucketBaseY+.52, len = Math.max(.08, topY-botY);
    ropeMesh.scale.y = len; ropeMesh.position.set(0, (topY+botY)/2, 0);
  }
  st.hatchOpen = kernel.damp(st.hatchOpen, st.hatchTarget, 4.5, dt);
  if(hatchPivot) hatchPivot.rotation.z = st.hatchOpen*1.85;
  [waterMat, poolMat].forEach(m=>{
    if(m){ m.uniforms.uTime.value = time; m.uniforms.uNight.value = kernel.night||0; }
  });
  st.wishT = Math.max(0, st.wishT-dt);
  if(wishSprite){
    const k = st.wishT>0 ? Math.sin(Math.min(1,st.wishT/2.6)*Math.PI) : 0;
    wishSprite.material.opacity = k*.85;
    wishSprite.position.y = st.gy+1.25+(2.6-st.wishT)*.55;
    const s = 1.3+k*1.5; wishSprite.scale.set(s,s,1);
  }
  st.echoT = Math.max(0, st.echoT-dt);
  echoRings.forEach((ring,i)=>{
    if(st.echoT>0){
      const t = ((3.6-st.echoT)+i*.55)%1.65/1.65;
      const s = .7+t*3.4;
      ring.scale.set(s,s,1);
      ring.material.opacity = (1-t)*.5*Math.min(1,st.echoT);
    }else ring.material.opacity = 0;
  });
}

export function register(context) {
  kernel = context;
  kernel.buildWellExpansion = buildWellExpansion;
  kernel.updateWell = updateWell;
}

export async function init(context) {
  kernel = context;
  kernel.buildWellExpansion();
}
