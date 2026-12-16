/**
 * 第 56 層 帕尼村與巨樹古道 — 探索點與可控制物件（世界大擴充）
 * 職責：隱藏寶箱、石碑拓印點、觀景點、風車/水車/篝火/路燈/機關門/升降台/吊橋、
 *       前景岩拱框景、彩旗串、螢光塵粒子、未收集光柱、池塘反射水面。
 * 依賴（kernel 共享）：EXP56, MAT, P, RB, CYL, SPH, CONE, TOR, PLANE, TAU, beam,
 *   bigGlowPts, buildings, clamp, collide, collideBox, collideRock, collideSeg, damp,
 *   fireSrc, flushBuckets, glowPts, glowTexture, groundH, haloMaterialParams,
 *   haloTexture, lanternHead, lathe, lerp, pop, push, put,
 *   rockGeo, rr, rng, scene, supportBox, supportRamp, tube, worldPt, Col, THREE, flags
 * 匯出（kernel 共享）：buildExploration, updateExploration, explore
 *
 * 收集/開關的玩法判定在 systems/minigames.js；本檔只建長相、碰撞與動畫狀態。
 * 靜態物走 put 合併壓 Draw Calls；動態物（箱蓋/轉子/平台/門）各自群組。
 */

let kernel;
let sparkles, bunting, pondRings = [];

function lightPillar(x, y, z, col, h){
  const m = new kernel.THREE.Mesh(
    new kernel.THREE.CylinderGeometry(.34,.55,h||7,12,1,true),
    new kernel.THREE.MeshBasicMaterial({color:col, transparent:true, opacity:.14,
      depthWrite:false, blending:kernel.THREE.AdditiveBlending, side:kernel.THREE.DoubleSide}));
  m.position.set(x, y+(h||7)/2, z);
  kernel.scene.add(m);
  return m;
}

function buildChest(cfg){
  const y = cfg.under ? -3.3 : kernel.groundH(cfg.x, cfg.z);
  const g = new kernel.THREE.Group();
  g.position.set(cfg.x, y, cfg.z);
  g.rotation.y = (cfg.x*7+cfg.z*3)%1.2-.6;
  const c = new kernel.Col();
  c.put(kernel.RB(1.05,.55,.72,.04), 0x5a3d24, 0,.3,0,{});
  c.put(kernel.RB(1.12,.12,.78,.02), 0x3a4148, 0,.58,0,{});
  [-.42,.42].forEach(px=>c.put(kernel.RB(.12,.6,.76,.01), 0x8a6a34, px,.32,0,{}));
  const base = c.mesh(); base.castShadow = true; base.receiveShadow = true;
  g.add(base);
  const lidPivot = new kernel.THREE.Group(); lidPivot.position.set(0,.6,-.36);
  const lc = new kernel.Col();
  lc.put(kernel.RB(1.05,.3,.72,.09), 0x6d4a2c, 0,.13,.36,{});
  lc.put(kernel.RB(.2,.34,.1,.02), 0xb08a4a, 0,.05,.74,{});
  lc.put(kernel.SPH(.07,10,8), 0xffe9a8, 0,.02,.8,{});
  const lid = lc.mesh(); lid.castShadow = true;
  lidPivot.add(lid); g.add(lidPivot);
  // 箱內金光（開啟時亮）
  const glow = new kernel.THREE.Sprite(new kernel.THREE.SpriteMaterial(Object.assign(
    kernel.haloMaterialParams(kernel.glowTexture(), 0, kernel.THREE),
    {color:0xffd75e})));
  glow.position.set(0,.85,0); glow.scale.set(1.7,1.2,1); g.add(glow);
  kernel.scene.add(g);
  kernel.collideBox(cfg.x, cfg.z, .58, .44, g.rotation.y,
    {y0:y-.3, y1:y+.92, kind:"chest", los:false});
  return Object.assign({}, cfg, {y:y, group:g, lid:lidPivot, glow:glow, open:0, opened:false,
    pillar: cfg.under ? null : lightPillar(cfg.x, y, cfg.z, 0xffd75e, 6.5)});
}

function buildStele(cfg){
  const y = kernel.groundH(cfg.x, cfg.z);
  const ry = Math.atan2(-cfg.x, -cfg.z);
  kernel.push(cfg.x, y, cfg.z, {ry:ry});
  kernel.put("stone", kernel.RB(1.5,.4,1.1,.07), 0,.2,0,{uv:1.5});
  kernel.put("chisel", kernel.RB(1.05,2.15,.34,.07), 0,1.42,0,{uvx:1.2,uvy:1.8,uv:1});
  kernel.put("stone", kernel.CONE(.78,.5,4), 0,2.72,0,{ry:Math.PI/4,uv:1.2});
  for(let i=0;i<4;i++)
    kernel.put("crystal", kernel.RB(.62-i*.09,.07,.05,.01), 0,2.05-i*.42,.2);
  kernel.lanternHead(.95,1.5,.45,.82);
  kernel.put("log", kernel.CYL(.05,.07,1.7,8), .95,.75,.45);
  kernel.pop();
  kernel.collideBox(cfg.x, cfg.z, .62, .34, ry, {y0:y-.3, y1:y+2.9, kind:"stele"});
  kernel.glowPts.push(new kernel.THREE.Vector3(cfg.x, y+1.7, cfg.z));
  return Object.assign({}, cfg, {y:y, done:false,
    pillar: lightPillar(cfg.x, y, cfg.z, 0x7fd4e8, 8)});
}

function buildViewpoint(cfg){
  const y = cfg.y || kernel.groundH(cfg.x, cfg.z);
  if(cfg.id!=="view-tree" && cfg.id!=="view-watch"){
    kernel.push(cfg.x, y, cfg.z, {ry:Math.atan2(-cfg.x,-cfg.z)});
    kernel.put("stone", kernel.CYL(.85,1.05,.34,14), 0,.17,0,{uvx:3,uv:1});
    // 望遠鏡三腳架
    for(let i=0;i<3;i++){
      const a = i/3*kernel.TAU;
      kernel.beam("log",[Math.cos(a)*.5,.05,Math.sin(a)*.5],[0,1.25,0],.04);
    }
    kernel.put("brass", kernel.CYL(.09,.13,1.05,11), 0,1.42,.12,{rx:Math.PI/2-.32});
    kernel.put("iron", kernel.TOR(.12,.03), 0,1.58,.58,{rx:.32});
    kernel.lanternHead(-.95,1.35,.3,.82);
    kernel.put("log", kernel.CYL(.05,.07,1.55,8), -.95,.68,.3);
    kernel.pop();
    kernel.collide(cfg.x, cfg.z, .55, {y0:y-.3, y1:y+1.7, kind:"telescope", los:false});
  }
  return Object.assign({}, cfg, {y:y, done:false,
    pillar: lightPillar(cfg.x, y, cfg.z, 0xbdf0fa, 9)});
}

function buildWindmill(cfg){
  const y = kernel.groundH(cfg.x, cfg.z);
  kernel.push(cfg.x, y, cfg.z, {ry:.7});
  kernel.put("stone", kernel.CYL(1.55,2.05,6.4,16), 0,3.2,0,{uvx:4.5,uvy:2.6,uv:1});
  kernel.put("stone", kernel.CYL(1.85,1.6,.55,16), 0,6.55,0,{uvx:4,uv:1});
  kernel.put("shingle", kernel.CONE(2.15,2.1,16), 0,7.85,0,{uvx:4.5,uvy:1.6,uv:1});
  kernel.put("dark", kernel.archPlane(.95,2.0), 0,0,1.92);
  kernel.put("window", kernel.archPlane(.55,1.0), 0,3.6,1.72);
  kernel.put("window", kernel.archPlane(.55,1.0), 0,5.1,1.6);
  kernel.glowPts.push(kernel.worldPt(0,4.1,2.1));
  kernel.lanternHead(1.15,2.3,1.95,.9);
  // 拉桿基座
  kernel.put("stone", kernel.RB(.55,.85,.55,.06), 1.75,.42,1.35,{uv:1.3});
  kernel.pop();
  kernel.collide(cfg.x, cfg.z, 2.05, {y0:y-.5, y1:y+8.6, kind:"windmill"});
  const rotor = new kernel.THREE.Group();
  const fx = Math.sin(.7), fz = Math.cos(.7);
  rotor.position.set(cfg.x+fx*2.35, y+6.35, cfg.z+fz*2.35); // Gemini 二包：抬高+外移避塔底門洞
  rotor.rotation.y = .7;
  const spin = new kernel.THREE.Group(); rotor.add(spin);
  const c = new kernel.Col();
  c.put(kernel.SPH(.34,14,11), 0xb08a4a, 0,0,.12,{});
  for(let i=0;i<4;i++){
    const a = i*Math.PI/2+.4;
    const dx = Math.cos(a), dy = Math.sin(a);
    /* 布帆縮短：帆尖半徑 4.70→4.02，最低點 y+6.35-4.02=y+2.33，高於門洞頂 y+2.0（淨空 .33m） */
    c.put(kernel.CYL(.055,.07,4.1,8), 0x5a4632, dx*2.0, dy*2.0, 0,{rz:a-Math.PI/2});
    c.put(kernel.RB(1.05,2.35,.06,.02), 0xe8dcc2, dx*2.85-dy*.62, dy*2.85+dx*.62, -.06,{rz:a-Math.PI/2});
    c.put(kernel.RB(1.05,.42,.07,.02), 0xb8543f, dx*3.82-dy*.62, dy*3.82+dx*.62, -.06,{rz:a-Math.PI/2});
  }
  const blades = c.mesh(); blades.castShadow = true;
  spin.add(blades); kernel.scene.add(rotor);
  return {x:cfg.x, z:cfg.z, y:y, on:true, speed:.55, spin:spin, sailTipR:4.02, rotorY:y+6.35, doorTopY:y+2.0, sailClearance:.33,
    lever:{x:cfg.x+1.75*Math.cos(.7)+1.35*Math.sin(.7), z:cfg.z-1.75*Math.sin(.7)+1.35*Math.cos(.7)}};
}

function buildPondAndWheel(cfg, bridgeCfg){
  const pond = cfg, y = kernel.groundH(pond.x, pond.z);
  // 池岸石圈 + 反射水面（PMREM 環境反射 + 金屬感）
  for(let i=0;i<22;i++){
    const a = i/22*kernel.TAU;
    if(Math.abs(((a+Math.PI/2+Math.PI*3)%kernel.TAU)-Math.PI)<.3) continue; // 北側吊橋缺口
    const px = pond.x+Math.cos(a)*(pond.r+.25), pz = pond.z+Math.sin(a)*(pond.r+.25);
    const g = kernel.rockGeo(i*3.7,10,.4,.35), o = {sx:kernel.rr(.55,.95),sy:.42,sz:.6,ry:a,uv:1.3};
    kernel.put("rock", g, px, kernel.groundH(px,pz)+.14, pz, o);
  }
  const water = new kernel.THREE.Mesh(new kernel.THREE.CircleGeometry(pond.r,30),
    new kernel.THREE.MeshStandardMaterial({color:0x2e5a6b, roughness:.14, metalness:.72,
      emissive:0x0d2a33, emissiveIntensity:.5, transparent:true, opacity:.94}));
  water.rotation.x = -Math.PI/2; water.position.set(pond.x, y+.16, pond.z);
  water.receiveShadow = true; kernel.scene.add(water);
  pondRings = [0,1,2].map(i=>{
    const ring = new kernel.THREE.Mesh(new kernel.THREE.TorusGeometry(1,.02,6,44),
      new kernel.THREE.MeshBasicMaterial({color:0xbdf0fa, transparent:true, opacity:.3,
        depthWrite:false, blending:kernel.THREE.AdditiveBlending}));
    ring.rotation.x = Math.PI/2;
    ring.position.set(pond.x+(i-1)*1.7, y+.2, pond.z+(i%2?1.2:-1.4));
    kernel.scene.add(ring); return ring;
  });
  kernel.collide(pond.x, pond.z, pond.r-.35, {y0:y-.6, y1:y+.5, kind:"pond", los:false});
  // 水車（東岸）
  const wc = kernel.EXP56.controllables.waterwheel, wy = kernel.groundH(wc.x, wc.z);
  kernel.push(wc.x, wy, wc.z, {ry:-.5});
  [-.75,.75].forEach(px=>{
    kernel.put("stone", kernel.RB(.5,2.6,.7,.07), px,1.3,0,{uv:1.4});
    kernel.beam("log",[px,.2,1.15],[px,2.45,0],.08);
    kernel.beam("log",[px,.2,-1.15],[px,2.45,0],.08);
  });
  kernel.put("stone", kernel.RB(.55,.85,.55,.06), 1.85,.42,1.2,{uv:1.3}); // 拉桿
  kernel.pop();
  kernel.collideBox(wc.x, wc.z, 1.05, 1.25, -.5, {y0:wy-.4, y1:wy+2.7, kind:"waterwheel"});
  const spin = new kernel.THREE.Group();
  spin.position.set(wc.x, wy+2.5, wc.z); spin.rotation.y = -.5;
  const wheel = new kernel.THREE.Group(); spin.add(wheel);
  const c = new kernel.Col();
  [-.55,.55].forEach(px=>c.put(kernel.TOR(1.85,.09), 0x6d4a2c, px,0,0,{ry:Math.PI/2}));
  for(let i=0;i<10;i++){
    const a = i/10*kernel.TAU;
    c.put(kernel.RB(1.15,.5,.08,.02), 0x7a5a38, 0, Math.sin(a)*1.85, Math.cos(a)*1.85,{rx:-a});
    c.put(kernel.CYL(.045,.045,1.15,7), 0x5a4632, 0, Math.sin(a)*.95, Math.cos(a)*.95,{rz:Math.PI/2});
  }
  c.put(kernel.CYL(.17,.17,1.9,11), 0x4c3822, 0,0,0,{rz:Math.PI/2});
  const wheelMesh = c.mesh(); wheelMesh.castShadow = true;
  wheel.add(wheelMesh); kernel.scene.add(spin);
  // 吊橋（北岸，整體升降）
  const bx = bridgeCfg.x, bz = bridgeCfg.z, by = kernel.groundH(bx,bz);
  kernel.push(bx, by, bz, {});
  [-1.35,1.35].forEach(px=>{
    kernel.put("log", kernel.CYL(.13,.17,3.9,10), px,1.95,-2.55);
    kernel.put("log", kernel.CYL(.13,.17,3.9,10), px,1.95,2.55);
    kernel.put("brass", kernel.SPH(.11,10,8), px,3.98,-2.55);
    kernel.put("brass", kernel.SPH(.11,10,8), px,3.98,2.55);
    kernel.collide(bx+px, bz-2.55, .24, {y0:by-.4, y1:by+4, kind:"bridgepost", los:false});
    kernel.collide(bx+px, bz+2.55, .24, {y0:by-.4, y1:by+4, kind:"bridgepost", los:false});
  });
  kernel.put("stone", kernel.RB(.55,.85,.55,.06), 2.05,.42,-2.9,{uv:1.3}); // 拉桿
  kernel.lanternHead(-1.35,3.55,-2.55,.9); kernel.lanternHead(1.35,3.55,2.55,.9);
  kernel.pop();
  const deck = new kernel.THREE.Group(); deck.position.set(bx, by+.24, bz);
  const dc = new kernel.Col();
  for(let i=0;i<11;i++) dc.put(kernel.RB(2.35,.11,.44,.015), i%2?0x7a5a38:0x6d4a2c, 0,0,-2.45+i*.49,{});
  [-1.18,1.18].forEach(px=>{
    dc.put(kernel.CYL(.05,.05,5.3,8), 0x5a4632, px,.78,0,{rx:Math.PI/2});
    for(let i=0;i<6;i++) dc.put(kernel.CYL(.035,.04,.78,7), 0x5a4632, px,.4,-2.4+i*.96,{});
    dc.put(kernel.CYL(.025,.025,3.4,6), 0x3a4148, px,1.55,-1.55,{rx:.72});
    dc.put(kernel.CYL(.025,.025,3.4,6), 0x3a4148, px,1.55,1.55,{rx:-.72});
  });
  const deckMesh = dc.mesh(); deckMesh.castShadow = true; deckMesh.receiveShadow = true;
  deck.add(deckMesh); kernel.scene.add(deck);
  const support = kernel.supportBox(bx, bz, 1.18, 2.65, 0, by+.3, {kind:"drawbridge", thick:.16});
  return {
    pond:{x:pond.x,z:pond.z,y:y,water:water},
    waterwheel:{x:wc.x,z:wc.z,y:wy,on:true,speed:.7,wheel:wheel,
      lever:{x:wc.x+1.85*Math.cos(-.5)+1.2*Math.sin(-.5), z:wc.z-1.85*Math.sin(-.5)+1.2*Math.cos(-.5)}},
    drawbridge:{x:bx,z:bz,y:by,raised:false,lift:0,deck:deck,support:support,
      lever:{x:bx+2.05,z:bz-2.9}},
  };
}

function buildCampfire(cfg){
  const y = kernel.groundH(cfg.x, cfg.z);
  kernel.push(cfg.x, y, cfg.z, {});
  for(let i=0;i<10;i++){
    const a = i/10*kernel.TAU;
    kernel.put("rock", kernel.rockGeo(i*5.1,9,.42,.3), Math.cos(a)*.95,.2,Math.sin(a)*.95,
      {sx:.4,sy:.32,sz:.36,ry:a,uv:1.2});
  }
  for(let i=0;i<6;i++)
    kernel.put("log", kernel.CYL(.06,.075,.95,7), (i%3-1)*.18,.24,((i/3)|0-.5)*.3,{rz:1.2,ry:i*1.05});
  [-1.55,1.55].forEach(px=>{
    kernel.put("log", kernel.RB(1.9,.12,.42,.02), px*.72,.46,1.35,{ry:px>0?-.5:.5,uv:1.1});
    kernel.put("log", kernel.RB(.14,.44,.4,.02), px*.72-.6,.22,1.35,{ry:px>0?-.5:.5});
    kernel.put("log", kernel.RB(.14,.44,.4,.02), px*.72+.6,.22,1.35,{ry:px>0?-.5:.5});
  });
  kernel.pop();
  kernel.collide(cfg.x, cfg.z, 1.12, {y0:y-.3, y1:y+1.05, kind:"campfire", los:false});
  const src = {p:new kernel.THREE.Vector3(cfg.x, y+.42, cfg.z), s:.95};
  kernel.fireSrc.push(src); kernel.bigGlowPts.push(src.p.clone());
  const light = new kernel.THREE.PointLight(0xff9a4a, 13, 17, 1.9);
  light.position.set(cfg.x, y+1.35, cfg.z); kernel.scene.add(light);
  return {x:cfg.x, z:cfg.z, y:y, on:true, src:src, srcY:y+.42, light:light};
}

function buildSecretDoor(cfg){
  const y = kernel.groundH(cfg.x, cfg.z);
  // 岩面 + 拱門框 + 機關石鈕
  kernel.push(cfg.x, y, cfg.z, {});
  [-2.5,2.5].forEach(px=>{
    const g = kernel.rockGeo(px*3.3+8,16,.4,.38), o = {sx:2.0,sy:3.4,sz:1.7,uv:2};
    kernel.put("rock", g, px,2.3,-.7,o);
  });
  for(let i=0;i<7;i++){
    const a = Math.PI-(i+.5)/7*Math.PI;
    kernel.put("stone", kernel.RB(.52,.66,.5,.06), Math.cos(a)*1.55, 2.55+Math.sin(a)*1.55, -.15,{rz:a-Math.PI/2,uv:1.3});
  }
  kernel.put("dark", kernel.archPlane(2.5,4.0), 0,0,-.62);
  // 密室內壁/地板
  kernel.put("stone", kernel.RB(4.4,.18,3.4,.04), 0,.02,-2.2,{uvx:2.4,uv:1});
  [-2.1,2.1].forEach(px=>kernel.put("chisel", kernel.RB(.3,4.1,3.4,.05), px,2.05,-2.2,kernel.wallUV(3.4,4.1)));
  kernel.put("chisel", kernel.RB(4.5,4.1,.3,.05), 0,2.05,-3.85,kernel.wallUV(4.5,4.1));
  kernel.put("woodDark", kernel.RB(4.5,.16,3.6,.03), 0,4.05,-2.2,{uvx:2.4,uv:1});
  kernel.lanternHead(0,3.15,-2.6,.95);
  kernel.put("crystal", kernel.CONE(.24,1.15,6), -1.55,.55,-3.3,{rz:.18});
  kernel.put("crystal", kernel.CONE(.17,.8,6), 1.6,.4,-3.35,{rz:-.2});
  kernel.glowPts.push(kernel.worldPt(0,2.2,-2.4));
  // 機關石鈕柱
  kernel.put("stone", kernel.CYL(.3,.42,1.15,11), 2.35,.57,.75,{uv:1.4});
  kernel.put("crystal", kernel.SPH(.17,12,9), 2.35,1.32,.75);
  kernel.pop();
  kernel.supportBox(cfg.x, cfg.z-2.2, 2.05, 1.65, 0, y+.12, {kind:"secretfloor", thick:.16});
  kernel.collideSeg(cfg.x-2.1, cfg.z-.4, cfg.x-2.1, cfg.z-3.85, .2, {y0:y-1,y1:y+5,kind:"house"});
  kernel.collideSeg(cfg.x+2.1, cfg.z-.4, cfg.x+2.1, cfg.z-3.85, .2, {y0:y-1,y1:y+5,kind:"house"});
  kernel.collideSeg(cfg.x-2.1, cfg.z-3.85, cfg.x+2.1, cfg.z-3.85, .2, {y0:y-1,y1:y+5,kind:"house"});
  kernel.collide(cfg.x+2.35, cfg.z+.75, .42, {y0:y-.3, y1:y+1.55, kind:"lever", los:false});
  // 石門（橫滑）
  const door = new kernel.THREE.Group(); door.position.set(cfg.x, y, cfg.z-.3);
  const c = new kernel.Col();
  c.put(kernel.RB(2.45,3.9,.34,.07), 0x7d868f, 0,1.95,0,{});
  c.put(kernel.TOR(.62,.09), 0x5d6873, 0,2.45,.22,{});
  c.put(kernel.SPH(.2,12,9), 0x37d6c8, 0,2.45,.26,{sz:.55});
  for(let i=0;i<5;i++) c.put(kernel.RB(.5,.08,.06,.01), 0x4a545e, -.85+i*.42,.75,.2,{});
  const dm = c.mesh(); dm.castShadow = true; dm.receiveShadow = true;
  door.add(dm); kernel.scene.add(door);
  const collider = kernel.collideSeg(cfg.x-1.22, cfg.z-.3, cfg.x+1.22, cfg.z-.3, .22,
    {dynamic:true, y0:y-1, y1:y+4.2, kind:"secretdoor"});
  return {x:cfg.x, z:cfg.z, y:y, open:false, slide:0, door:door, collider:collider,
    lever:{x:cfg.x+2.35, z:cfg.z+.75}};
}

function buildLift(cfg){
  const y = kernel.groundH(cfg.x, cfg.z);
  kernel.push(cfg.x, y, cfg.z, {});
  [[-1.05,-1.05],[1.05,-1.05],[-1.05,1.05],[1.05,1.05]].forEach(p=>{
    kernel.put("log", kernel.CYL(.1,.13,6.3,9), p[0],3.15,p[1]);
    kernel.put("stone", kernel.CYL(.3,.4,.42,9), p[0],.21,p[1],{uv:1.3});
    kernel.collide(cfg.x+p[0], cfg.z+p[1], .2, {y0:y-.4, y1:y+6.4, kind:"liftpost", los:false});
  });
  kernel.put("log", kernel.CYL(.08,.09,2.5,9), 0,6.05,-1.05,{rz:Math.PI/2});
  kernel.put("log", kernel.CYL(.08,.09,2.5,9), 0,6.05,1.05,{rz:Math.PI/2});
  kernel.put("iron", kernel.TOR(.3,.05), 0,6.05,0,{ry:Math.PI/2});
  kernel.put("stone", kernel.RB(.55,.85,.55,.06), -1.85,.42,1.35,{uv:1.3}); // 拉桿
  kernel.lanternHead(1.05,5.35,1.05,.9);
  kernel.pop();
  const platform = new kernel.THREE.Group(); platform.position.set(cfg.x, y+.22, cfg.z);
  const c = new kernel.Col();
  for(let i=0;i<5;i++) c.put(kernel.RB(2.05,.12,.4,.015), i%2?0x7a5a38:0x6d4a2c, 0,0,-.85+i*.43,{});
  [-1.0,1.0].forEach(px=>{
    c.put(kernel.CYL(.04,.04,2.05,7), 0x5a4632, px,.82,0,{rx:Math.PI/2});
    c.put(kernel.CYL(.02,.02,5.4,6), 0x8a764f, px,2.9,-.95,{});
    c.put(kernel.CYL(.02,.02,5.4,6), 0x8a764f, px,2.9,.95,{});
  });
  const pm = c.mesh(); pm.castShadow = true; pm.receiveShadow = true;
  platform.add(pm); kernel.scene.add(platform);
  const support = kernel.supportBox(cfg.x, cfg.z, 1.02, 1.02, 0, y+.3, {kind:"lift", thick:.16});
  return {x:cfg.x, z:cfg.z, y:y, up:false, lift:0, platform:platform, support:support,
    lowY:y+.3, highY:cfg.highY, lever:{x:cfg.x-1.85, z:cfg.z+1.35}};
}

function buildRockArch(cfg){
  const y = kernel.groundH(cfg.x, cfg.z);
  kernel.rockArchPillars = [];
  [[cfg.x,cfg.z-4.6],[cfg.x,cfg.z+4.6]].forEach((p,i)=>{
    const gy = kernel.groundH(p[0],p[1]);
    /* Gemini 二包：柱腳對齊 groundH-0.5 落地（原中心 gy+3.4、扁底只到 gy+1.06 懸空）；
       拉長 sy 保柱頂 gy+8.0 與拱石相接。扁底係數 flat=.4 → 底偏移 -(0.18+0.82*.4)=-.508sy */
    const footY = gy-.5, topY = gy+8.0, bf = .508;
    const sy = (topY-footY)/(1+bf), cy = footY+bf*sy;
    const g = kernel.rockGeo(51+i*7,20,.38,.4);
    const o = Object.assign({sx:1.9,sy:sy,sz:1.9}, kernel.wallUV(Math.PI*3.8, topY-footY, 5.2));
    kernel.put("rock", g, p[0], cy, p[1], o);
    kernel.collideRock(g, p[0], cy, p[1], o, {y0:gy-1, y1:gy+7.6, kind:"archrock"});
    kernel.rockArchPillars.push({x:p[0],z:p[1],groundY:gy,footY:footY,topY:topY,centerY:cy,sy:sy});
    kernel.lanternHead(p[0]+.9, gy+3.1, p[1]+(i?-.9:.9), .95);
  });
  for(let i=0;i<=9;i++){
    const t = i/9, a = Math.PI*t;
    const pz = cfg.z+Math.cos(a)*4.6, py = y+6.9+Math.sin(a)*2.1;
    kernel.put("rock", kernel.rockGeo(70+i*2.9,14,.36,.3), cfg.x+(i%2?.35:-.35), py, pz,
      {sx:1.75,sy:1.25,sz:1.55,ry:i*.4,uv:1.9});
  }
  // 拱下垂掛旗幟
  kernel.put("fabric", kernel.PLANE(1.15,2.1), cfg.x, y+6.15, cfg.z-1.7,{ry:Math.PI/2,col:0x2e4a52});
  kernel.put("fabric", kernel.PLANE(1.15,2.1), cfg.x, y+6.15, cfg.z+1.7,{ry:Math.PI/2,col:0xb8543f});
}

function buildBuntingAndSparkles(){
  const lines = [
    [[-17,-4.5],[-7,-6.5]], [[-7,-6.5],[3,-5.5]], [[3,-5.5],[13,-4]],
    [[-16,12.5],[-6,14]], [[6,14.5],[16,12]],
  ];
  const pts = [];
  lines.forEach(([a,b])=>{
    const ay = kernel.groundH(a[0],a[1])+4.35, by = kernel.groundH(b[0],b[1])+4.35;
    const curve = [];
    for(let i=0;i<=12;i++){
      const t = i/12;
      curve.push([kernel.lerp(a[0],b[0],t), kernel.lerp(ay,by,t)-Math.sin(t*Math.PI)*.65,
        kernel.lerp(a[1],b[1],t)]);
    }
    kernel.put("rope", kernel.tube(curve,.022,26,5), 0,0,0);
    [a,b].forEach(p=>{
      const gy = kernel.groundH(p[0],p[1]);
      kernel.put("log", kernel.CYL(.06,.09,4.5,8), p[0], gy+2.25, p[1]);
      kernel.collide(p[0], p[1], .18, {y1:gy+4.6, kind:"pole", los:false});
    });
    for(let i=1;i<10;i++){
      const t = i/10;
      pts.push({x:kernel.lerp(a[0],b[0],t), y:kernel.lerp(ay,by,t)-Math.sin(t*Math.PI)*.65,
        z:kernel.lerp(a[1],b[1],t), ry:Math.atan2(b[0]-a[0], b[1]-a[1])+Math.PI/2, ph:i*1.3+a[0]});
    }
  });
  const tri = new kernel.THREE.BufferGeometry();
  tri.setAttribute("position", new kernel.THREE.BufferAttribute(
    new Float32Array([-.26,0,0, .26,0,0, 0,-.62,0]),3));
  tri.setAttribute("uv", new kernel.THREE.BufferAttribute(new Float32Array([0,1,1,1,.5,0]),2));
  tri.computeVertexNormals();
  bunting = {mesh:new kernel.THREE.InstancedMesh(tri,
    new kernel.THREE.MeshStandardMaterial({side:kernel.THREE.DoubleSide, roughness:.9}), pts.length),
    pts:pts};
  const cols = [0xb8543f,0x2e6d78,0xc8a468,0x7d8455,0xe8dcc2,0x6d3f46];
  const C = new kernel.THREE.Color();
  pts.forEach((p,i)=>bunting.mesh.setColorAt(i, C.set(cols[i%cols.length])));
  bunting.mesh.castShadow = false;
  kernel.scene.add(bunting.mesh);
  // 螢光塵（井邊/池畔/屋簷/巨樹下，夜間最亮）
  const centers = [[kernel.WELL.x,kernel.WELL.z],[30,27.5],[-14,-14],[13,15],[-18,18],[24,-16],[47,10]];
  const N = 240, pos = new Float32Array(N*3), col = new Float32Array(N*3), data = [];
  for(let i=0;i<N;i++){
    const c = centers[i%centers.length];
    data.push({x:c[0]+kernel.rr(-8,8), z:c[1]+kernel.rr(-8,8), h:kernel.rr(.5,3.6), ph:kernel.rr(0,20)});
  }
  const g = new kernel.THREE.BufferGeometry();
  g.setAttribute("position", new kernel.THREE.BufferAttribute(pos,3));
  g.setAttribute("color", new kernel.THREE.BufferAttribute(col,3));
  const m = new kernel.THREE.PointsMaterial({size:.15, map:kernel.glowTexture(),
    transparent:true, opacity:.9, vertexColors:true, depthWrite:false,
    blending:kernel.THREE.AdditiveBlending, sizeAttenuation:true});
  const points = new kernel.THREE.Points(g,m); points.frustumCulled = false;
  kernel.scene.add(points);
  sparkles = {points:points, g:g, pos:pos, col:col, data:data};
}

function buildLamps(){
  const spots = [[-20,-5.5],[-4,-6.5],[12,3],[22,-3],[-29,4.5],[2,7]];
  const lamps = spots.map(p=>{
    const y = kernel.groundH(p[0],p[1]);
    // 夜燈光暈：haloC 徑向漸層貼圖（無貼圖 Sprite 是米黃實心方塊）
    const sprite = new kernel.THREE.Sprite(new kernel.THREE.SpriteMaterial(
      kernel.haloMaterialParams(kernel.haloTexture(), .55, kernel.THREE)));
    sprite.position.set(p[0]+.9, y+3.35, p[1]); sprite.scale.set(2.1,2.1,1);
    kernel.scene.add(sprite);
    return {x:p[0], z:p[1], y:y, on:true, sprite:sprite};
  });
  const light = new kernel.THREE.PointLight(0xffb968, 0, 15, 1.9);
  kernel.scene.add(light);
  return {lamps:lamps, light:light};
}

function buildExploration(){
  const E = kernel.EXP56;
  kernel.explore = {
    chests: E.chests.map(buildChest),
    stelae: E.stelae.map(buildStele),
    viewpoints: E.viewpoints.map(buildViewpoint),
    devices: {},
  };
  kernel.explore.devices.windmill = buildWindmill(E.controllables.windmill);
  const pw = buildPondAndWheel(E.controllables.pond, E.controllables.drawbridge);
  kernel.explore.devices.pond = pw.pond;
  kernel.explore.devices.waterwheel = pw.waterwheel;
  kernel.explore.devices.drawbridge = pw.drawbridge;
  kernel.explore.devices.campfire = buildCampfire(E.controllables.campfire);
  kernel.explore.devices.secretDoor = buildSecretDoor(E.controllables.secretDoor);
  kernel.explore.devices.lift = buildLift(E.controllables.lift);
  buildRockArch(E.controllables.rockArch);
  buildBuntingAndSparkles();
  const lampSys = buildLamps();
  kernel.explore.devices.lamps = lampSys.lamps;
  kernel.explore.devices.lampLight = lampSys.light;
  // 驛站大廳旗（沿用全域旗幟波浪更新）
  const hall = (kernel.buildings||[]).find(b=>b.id==="station-hall");
  if(hall && hall.flagAt){
    const g = new kernel.THREE.PlaneGeometry(2.6,1.45,14,7);
    g.translate(1.3,0,0);
    const m = new kernel.THREE.Mesh(g, kernel.MAT.banner);
    m.position.set(hall.flagAt.x, hall.flagY, hall.flagAt.z);
    m.rotation.y = .8; m.userData.base = g.attributes.position.array.slice();
    m.userData.s = .87; kernel.scene.add(m);
    kernel.flags.push({x:hall.flagAt.x, y:hall.flagY, z:hall.flagAt.z, s:.87, ry:.8, mesh:m});
  }
  kernel.flushBuckets(kernel.scene, true);
}

function updateExploration(dt, time){
  const ex = kernel.explore; if(!ex) return;
  const night = kernel.night||0;
  for(const ch of ex.chests){
    ch.open = kernel.damp(ch.open, ch.opened?1:0, 4.2, dt);
    ch.lid.rotation.x = -ch.open*1.85;
    ch.glow.material.opacity = ch.open*.75*(0.8+Math.sin(time*5)*.2);
    if(ch.pillar){
      ch.pillar.visible = !ch.opened;
      ch.pillar.material.opacity = .05+night*.16+Math.sin(time*2.2)*.025;
    }
  }
  for(const s of ex.stelae) if(s.pillar){
    s.pillar.visible = !s.done;
    s.pillar.material.opacity = .05+night*.15+Math.sin(time*2+1)*.025;
  }
  for(const v of ex.viewpoints) if(v.pillar){
    v.pillar.visible = !v.done;
    v.pillar.material.opacity = .04+night*.12+Math.sin(time*1.8+2)*.02;
  }
  const d = ex.devices;
  if(d.windmill){
    d.windmill.speed = kernel.damp(d.windmill.speed, d.windmill.on?.62:0, 1.1, dt);
    d.windmill.spin.rotation.z += d.windmill.speed*dt;
  }
  if(d.waterwheel){
    d.waterwheel.speed = kernel.damp(d.waterwheel.speed, d.waterwheel.on?.78:0, 1.3, dt);
    d.waterwheel.wheel.rotation.x += d.waterwheel.speed*dt;
  }
  pondRings.forEach((ring,i)=>{
    const t = (time*.22+i*.33)%1, s = .6+t*2.6;
    ring.scale.set(s,s,1); ring.material.opacity = (1-t)*(.16+night*.22);
  });
  if(d.campfire){
    const cf = d.campfire;
    cf.src.p.y = cf.on ? cf.srcY : -999;
    cf.light.intensity = cf.on ? (9+night*15)*(1+Math.sin(time*11)*.16+Math.sin(time*23)*.08) : 0;
  }
  if(d.secretDoor){
    const sd = d.secretDoor;
    sd.slide = kernel.damp(sd.slide, sd.open?1:0, 2.6, dt);
    sd.door.position.x = sd.x + sd.slide*2.35;
    sd.collider.x1 = sd.x-1.22+sd.slide*2.35;
    sd.collider.x2 = sd.x+1.22+sd.slide*2.35;
  }
  if(d.lift){
    const lf = d.lift;
    lf.lift = kernel.damp(lf.lift, lf.up?1:0, 1.5, dt);
    if(Math.abs(lf.lift-(lf.up?1:0))<.004) lf.lift = lf.up?1:0;
    const y = kernel.lerp(lf.lowY, lf.highY, lf.lift);
    lf.platform.position.y = y-.08;
    lf.support.y = y;
  }
  if(d.drawbridge){
    const db = d.drawbridge;
    db.lift = kernel.damp(db.lift, db.raised?1:0, 1.7, dt);
    if(Math.abs(db.lift-(db.raised?1:0))<.004) db.lift = db.raised?1:0;
    const y = db.y+.3+db.lift*2.35;
    db.deck.position.y = y-.06;
    db.support.y = y;
  }
  if(d.lamps){
    let nearest = null, bd = 17;
    for(const lamp of d.lamps){
      lamp.sprite.material.opacity = lamp.on ? .3+night*.55 : 0;
      if(lamp.on && kernel.P && kernel.P.started){
        const dist = Math.hypot(kernel.P.pos.x-lamp.x, kernel.P.pos.z-lamp.z);
        if(dist<bd){ bd = dist; nearest = lamp; }
      }
    }
    if(nearest && d.lampLight){
      d.lampLight.position.set(nearest.x+.9, nearest.y+3.3, nearest.z);
      d.lampLight.intensity = 6+night*17;
    }else if(d.lampLight) d.lampLight.intensity = 0;
  }
  if(bunting){
    const M = new kernel.THREE.Matrix4(), Q = new kernel.THREE.Quaternion(),
      E = new kernel.THREE.Euler(), V = new kernel.THREE.Vector3(), S = new kernel.THREE.Vector3(1,1,1);
    bunting.pts.forEach((p,i)=>{
      E.set(Math.sin(time*2.6+p.ph)*.22, p.ry, Math.cos(time*2.1+p.ph)*.16);
      Q.setFromEuler(E); V.set(p.x,p.y,p.z);
      M.compose(V,Q,S); bunting.mesh.setMatrixAt(i,M);
    });
    bunting.mesh.instanceMatrix.needsUpdate = true;
  }
  if(sparkles){
    const base = .18+night*1.25;
    sparkles.data.forEach((p,i)=>{
      sparkles.pos[i*3]   = p.x+Math.sin(time*.45+p.ph)*1.7;
      sparkles.pos[i*3+1] = kernel.groundH(p.x,p.z)+p.h+Math.sin(time*1.05+p.ph*2)*.5;
      sparkles.pos[i*3+2] = p.z+Math.cos(time*.38+p.ph)*1.7;
      const a = base*Math.pow(Math.max(0,Math.sin(time*1.6+p.ph*3)),2.4);
      sparkles.col[i*3] = a; sparkles.col[i*3+1] = a*.82; sparkles.col[i*3+2] = a*.42;
    });
    sparkles.g.attributes.position.needsUpdate = true;
    sparkles.g.attributes.color.needsUpdate = true;
  }
}

export function register(context) {
  kernel = context;
  kernel.buildExploration = buildExploration;
  kernel.updateExploration = updateExploration;
}

export async function init(context) {
  kernel = context;
  kernel.buildExploration();
}
