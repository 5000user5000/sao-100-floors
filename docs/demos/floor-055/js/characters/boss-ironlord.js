/**
 * 第 55 層 鋼鐵要塞格朗札姆 — 守層 Boss 建模（裂谷鑄鐵君主・巴爾幹）
 * 職責：鑄鐵巨人（約 7 m）與召喚鑄鐵蠍的程序化建模：熔爐核心、鐵錘、
 * 鉚釘裝甲、煙囪肩、裂紋熔光。只建模不決策，戰鬥狀態機在 systems/boss.js。
 * 原創標示：原著未描寫本層守層 Boss；概念出自先驅初稿 @roblox01011
 * （Issue #42「裂谷鑄鐵君主・巴爾幹」7 條血），本模型為原創實作。
 * 依賴（kernel 共享）：Part, THREE, tubeGeo, std, rr
 * 匯出（kernel 共享）：makeIronLord, makeIronScorpion
 */

let kernel;
let ironMat, darkMat, glowMat, eyeMat;

function mats() {
  if (ironMat) return;
  ironMat = kernel.std({ vertexColors: true, roughness: 0.46, metalness: 0.82 });
  darkMat = kernel.std({ vertexColors: true, roughness: 0.62, metalness: 0.7 });
  glowMat = kernel.std({ color: 0x2a1408, emissive: 0xff6a1e, emissiveIntensity: 1.6, roughness: 0.5 });
  eyeMat = kernel.std({ color: 0x1a0d04, emissive: 0xffb03a, emissiveIntensity: 3.2, roughness: 0.3 });
}

/* 鉚釘列：沿直線排小半球（合併進 Part，不增加 draw call） */
function rivets(p, color, x0, y0, z0, x1, y1, z1, n, r) {
  for (let i = 0; i < n; i++) {
    const k = n === 1 ? 0 : i / (n - 1);
    p.sph(color, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, z0 + (z1 - z0) * k, r || 0.055);
  }
}

/* 裂紋熔光：鋸齒細條（emissive 合併件） */
function cracks(p, x, y, z, len, ry, seed) {
  let cx = x, cy = y;
  const n = 5;
  for (let i = 0; i < n; i++) {
    const seg = len / n, dx = Math.sin(seed + i * 2.1) * 0.09;
    p.box(0xff7a26, cx + dx / 2, cy - seg / 2, z, 0.045, seg * 1.15, 0.03,
      { rz: Math.atan2(dx, seg), ry: ry || 0 });
    cx += dx; cy -= seg;
  }
}

function makeIronLord() {
  mats();
  const T = kernel.THREE;
  const IRON = 0x4c5258, IRON2 = 0x626a72, DARK = 0x2e3339, RUST = 0x6e4a30,
    BRASS = 0xa8823e, STEEL = 0x8b98a4;
  const g = new T.Group();
  const hips = new T.Group(); hips.position.y = 2.62; g.add(hips);

  /* ---- 骨盆與裙甲 ---- */
  const pelvis = new kernel.Part();
  pelvis.add(kernel.tubeGeo([[0.42, 0.92, 0.66], [0.05, 1.05, 0.74], [-0.34, 0.9, 0.64]], { seg: 20 }), IRON, 0, 0, 0);
  for (let i = 0; i < 9; i++) {           // 裙甲片（tassets）
    const a = (i / 8 - 0.5) * 2.5;
    pelvis.box(i % 2 ? IRON2 : IRON, Math.sin(a) * 1.02, -0.52, Math.cos(a) * 0.72,
      0.34, 0.62, 0.09, { ry: a, rx: 0.16 });
    rivets(pelvis, BRASS, Math.sin(a) * 1.06 - 0.1, -0.3, Math.cos(a) * 0.76,
      Math.sin(a) * 1.06 + 0.1, -0.3, Math.cos(a) * 0.76, 2, 0.04);
  }
  pelvis.box(BRASS, 0, 0.34, 0.68, 0.5, 0.3, 0.12);              // 腰帶扣
  pelvis.sph(0xff8a30, 0, 0.34, 0.76, 0.11);                     // 扣心熔光（由 glow 件覆蓋感）
  hips.add(pelvis.mesh(ironMat));

  /* ---- 腿：大腿裝甲 / 膝甲 / 脛甲 / 鑄鐵足 ---- */
  function leg(side) {
    const hip = new T.Group(); hip.position.set(side * 0.82, -0.18, 0); hips.add(hip);
    const th = new kernel.Part();
    th.cap(DARK, 0, -0.55, 0, 0.4, 0.72);
    th.add(new T.RoundedBoxGeometry(0.78, 1.05, 0.34, 2, 0.1), IRON, 0, -0.52, 0.34, { rx: 0.06 });
    rivets(th, BRASS, -0.3, -0.12, 0.53, -0.3, -0.92, 0.53, 4);
    rivets(th, BRASS, 0.3, -0.12, 0.53, 0.3, -0.92, 0.53, 4);
    th.box(RUST, side * 0.42, -0.6, 0, 0.1, 0.8, 0.6);
    hip.add(th.mesh(ironMat));
    const shin = new T.Group(); shin.position.y = -1.18; hip.add(shin);
    const sh = new kernel.Part();
    sh.sph(IRON2, 0, 0, 0.18, 0.34, { sx: 1.05, sy: 0.9, sz: 0.8 });   // 膝甲
    sh.cone(BRASS, 0, 0.02, 0.48, 0.11, 0.34, { rx: Math.PI / 2 });    // 膝刺
    sh.cap(DARK, 0, -0.52, -0.02, 0.32, 0.6);
    sh.add(new T.RoundedBoxGeometry(0.62, 0.95, 0.3, 2, 0.09), IRON, 0, -0.55, 0.3);
    rivets(sh, STEEL, -0.22, -0.2, 0.47, -0.22, -0.9, 0.47, 3, 0.045);
    rivets(sh, STEEL, 0.22, -0.2, 0.47, 0.22, -0.9, 0.47, 3, 0.045);
    /* 鑄鐵足：寬掌 + 三趾 */
    sh.add(new T.RoundedBoxGeometry(0.72, 0.3, 1.05, 2, 0.09), DARK, 0, -1.12, 0.22);
    [-0.24, 0, 0.24].forEach(dx => sh.cone(STEEL, dx, -1.16, 0.86, 0.11, 0.42, { rx: Math.PI / 2.15 }));
    shin.add(sh.mesh(ironMat));
    const cr = new kernel.Part(); cracks(cr, side * 0.18, -0.25, 0.47, 0.62, 0, side * 3);
    shin.add(cr.mesh(glowMat));
    return { hip, shin };
  }
  const legL = leg(-1), legR = leg(1);

  /* ---- 軀幹：熔爐桶身 ---- */
  const torso = new T.Group(); torso.position.y = 0.3; hips.add(torso);
  const tb = new kernel.Part();
  tb.add(kernel.tubeGeo([
    [2.62, 0.86, 0.62], [2.3, 1.42, 0.92], [1.72, 1.62, 1.04],
    [1.05, 1.48, 0.98], [0.42, 1.12, 0.8], [-0.05, 0.94, 0.68],
  ], { seg: 24 }), IRON, 0, 0, 0);
  /* 桶箍（鍛造環）與鉚釘 */
  [[2.28, 1.46], [1.05, 1.52], [0.4, 1.16]].forEach(([y, r]) => {
    tb.add(new T.TorusGeometry(r, 0.09, 8, 28), DARK, 0, y, 0, { rx: Math.PI / 2, sz: 0.68 });
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2;
      tb.sph(BRASS, Math.sin(a) * r, y + 0.1, Math.cos(a) * r * 0.68, 0.05);
    }
  });
  /* 背部鍋爐與管線 */
  tb.cyl(RUST, 0, 1.55, -1.02, 0.52, 0.58, 1.7);
  tb.sph(IRON2, 0, 2.42, -1.02, 0.52, { sy: 0.55 });
  [-0.62, 0.62].forEach(x => {
    tb.cyl(STEEL, x, 1.9, -0.86, 0.11, 0.11, 1.5, { rz: x > 0 ? 0.35 : -0.35 });
    tb.sph(BRASS, x * 1.28, 2.6, -0.86, 0.15);
  });
  /* 胸甲上緣與領甲 */
  tb.add(new T.RoundedBoxGeometry(2.5, 0.5, 0.4, 2, 0.12), IRON2, 0, 2.42, 0.62, { rx: -0.18 });
  rivets(tb, BRASS, -1.05, 2.5, 0.84, 1.05, 2.5, 0.84, 7);
  torso.add(tb.mesh(ironMat));
  const tc = new kernel.Part();
  cracks(tc, -1.18, 2.15, 0.72, 1.1, 0.5, 1.7);
  cracks(tc, 1.25, 1.9, 0.66, 0.9, -0.5, 4.2);
  cracks(tc, -0.55, 0.95, 0.94, 0.7, 0, 2.9);
  torso.add(tc.mesh(glowMat));

  /* ---- 熔爐核心：發光爐心 + 環 + 雙開爐門（弱點暴露時開啟） ---- */
  const coreGroup = new T.Group(); coreGroup.position.set(0, 1.62, 0.92); torso.add(coreGroup);
  const coreMat = kernel.std({ color: 0x38160a, emissive: 0xff7a22, emissiveIntensity: 2.4, roughness: 0.35 });
  const core = new T.Mesh(new T.SphereGeometry(0.52, 24, 18), coreMat);
  core.scale.set(1, 1, 0.62); coreGroup.add(core);
  const coreInner = new T.Mesh(new T.SphereGeometry(0.3, 18, 14),
    kernel.std({ color: 0xfff2d8, emissive: 0xffc46a, emissiveIntensity: 3.4, roughness: 0.3 }));
  coreInner.position.z = 0.16; coreInner.scale.set(1, 1, 0.6); coreGroup.add(coreInner);
  const ringP = new kernel.Part();
  ringP.add(new T.TorusGeometry(0.66, 0.11, 10, 30), BRASS, 0, 0, 0.1);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    ringP.sph(DARK, Math.cos(a) * 0.66, Math.sin(a) * 0.66, 0.22, 0.06);
    ringP.box(STEEL, Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0.02, 0.13, 0.3, 0.12, { rz: a + Math.PI / 2 });
  }
  coreGroup.add(ringP.mesh(ironMat));
  function coreDoor(side) {
    const pivot = new T.Group(); pivot.position.set(side * 0.68, 0, 0.3); coreGroup.add(pivot);
    const p = new kernel.Part();
    p.add(new T.RoundedBoxGeometry(0.72, 1.28, 0.16, 2, 0.06), IRON2, -side * 0.34, 0, 0, { ry: side * 0.1 });
    p.box(DARK, -side * 0.34, 0, 0.1, 0.5, 0.9, 0.05);
    rivets(p, BRASS, -side * 0.62, 0.5, 0.12, -side * 0.62, -0.5, 0.12, 4, 0.045);
    p.cyl(STEEL, 0, 0.45, 0, 0.06, 0.06, 0.3);
    p.cyl(STEEL, 0, -0.45, 0, 0.06, 0.06, 0.3);
    pivot.add(p.mesh(ironMat));
    return pivot;
  }
  const doorL = coreDoor(-1), doorR = coreDoor(1);
  const coreLight = new T.PointLight(0xff7a2e, 60, 17, 1.8);
  coreLight.position.set(0, 0.2, 1.6); coreGroup.add(coreLight);

  /* ---- 煙囪肩 ---- */
  const chimneys = [];
  [-1, 1].forEach(side => {
    const cp = new kernel.Part();
    cp.cyl(DARK, side * 1.52, 3.05, -0.42, 0.3, 0.4, 1.15);
    cp.cyl(RUST, side * 1.52, 3.66, -0.42, 0.42, 0.32, 0.22);
    cp.add(new T.TorusGeometry(0.34, 0.06, 8, 18), BRASS, side * 1.52, 3.42, -0.42, { rx: Math.PI / 2 });
    rivets(cp, STEEL, side * 1.52 - 0.3, 2.62, -0.1, side * 1.52 + 0.3, 2.62, -0.1, 3, 0.04);
    torso.add(cp.mesh(ironMat));
    const mark = new T.Object3D(); mark.position.set(side * 1.52, 3.85, -0.42);
    torso.add(mark); chimneys.push(mark);
  });

  /* ---- 頭：鑄鐵盔 + T 型面甲熔光眼 + 鐵砧冠 ---- */
  const head = new T.Group(); head.position.y = 2.78; torso.add(head);
  const hp = new kernel.Part();
  hp.cyl(DARK, 0, -0.18, 0, 0.34, 0.44, 0.4);                              // 脖頸
  hp.sph(IRON, 0, 0.32, 0, 0.52, { sx: 0.92, sy: 1.02, sz: 0.98 });        // 盔體
  hp.add(new T.RoundedBoxGeometry(0.78, 0.62, 0.3, 2, 0.09), IRON2, 0, 0.18, 0.36, { rx: 0.1 }); // 面甲
  hp.box(DARK, 0, -0.22, 0.4, 0.56, 0.3, 0.22);                            // 下顎柵
  for (let i = 0; i < 5; i++) hp.box(STEEL, -0.2 + i * 0.1, -0.22, 0.52, 0.045, 0.26, 0.04);
  hp.box(BRASS, 0, 0.52, 0.42, 0.86, 0.13, 0.14);                          // 眉稜
  [-1, 1].forEach(s => {                                                   // 角狀耳甲
    hp.cone(IRON2, s * 0.58, 0.52, -0.05, 0.16, 0.72, { rz: -s * 0.85, rx: -0.25 });
    hp.sph(BRASS, s * 0.5, 0.3, 0.12, 0.09);
  });
  /* 鐵砧冠：君主的冠冕是一座小鐵砧 */
  hp.box(DARK, 0, 0.88, 0, 0.34, 0.2, 0.34);
  hp.add(new T.RoundedBoxGeometry(0.95, 0.22, 0.4, 2, 0.07), STEEL, 0, 1.06, 0);
  hp.cone(STEEL, 0.62, 1.06, 0, 0.13, 0.5, { rz: -Math.PI / 2 });
  hp.box(STEEL, -0.55, 1.06, 0, 0.24, 0.26, 0.42);
  head.add(hp.mesh(ironMat));
  const he = new kernel.Part();
  he.box(0xffb03a, -0.19, 0.34, 0.52, 0.24, 0.07, 0.04, { rz: 0.16 });    // 熔光眼（怒眉）
  he.box(0xffb03a, 0.19, 0.34, 0.52, 0.24, 0.07, 0.04, { rz: -0.16 });
  he.box(0xff7a26, 0, 0.05, 0.53, 0.07, 0.4, 0.04);                        // 面甲中縫熔光
  head.add(he.mesh(eyeMat));

  /* ---- 手臂：巨型肩甲 / 上臂 / 前臂爐 / 拳 ---- */
  function arm(side, withHammer) {
    const sh = new T.Group(); sh.position.set(side * 1.78, 2.32, 0); torso.add(sh);
    const sp = new kernel.Part();
    sp.sph(IRON2, side * 0.18, 0.12, 0, 0.78, { sx: 1.05, sy: 0.92, sz: 1.05 });  // 肩甲主體
    sp.sph(IRON, side * 0.2, 0.42, 0, 0.62, { sy: 0.6 });                          // 肩甲上層
    sp.add(new T.TorusGeometry(0.72, 0.09, 8, 22), BRASS, side * 0.18, -0.28, 0, { rx: Math.PI / 2 });
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      sp.sph(BRASS, side * 0.18 + Math.cos(a) * 0.72, -0.18, Math.sin(a) * 0.72, 0.055);
    }
    sp.cone(STEEL, side * 0.55, 0.78, 0, 0.14, 0.62, { rz: -side * 0.4 });         // 肩刺
    sp.cap(DARK, side * 0.14, -0.78, 0, 0.42, 0.66);                               // 上臂
    sp.add(new T.RoundedBoxGeometry(0.6, 0.95, 0.3, 2, 0.09), IRON, side * 0.14, -0.8, 0.36);
    sh.add(sp.mesh(ironMat));
    const fore = new T.Group(); fore.position.set(side * 0.14, -1.42, 0); sh.add(fore);
    const fp = new kernel.Part();
    fp.sph(IRON2, 0, 0, 0, 0.4);                                                   // 肘甲
    fp.cone(BRASS, 0, -0.05, -0.48, 0.12, 0.5, { rx: -Math.PI / 2.2 });            // 肘刺
    fp.add(kernel.tubeGeo([[0.1, 0.44, 0.44], [-0.55, 0.56, 0.56], [-1.05, 0.46, 0.46]], { seg: 16 }),
      IRON, 0, 0, 0);                                                              // 前臂爐
    fp.add(new T.TorusGeometry(0.52, 0.07, 8, 20), DARK, 0, -0.55, 0, { rx: Math.PI / 2 });
    rivets(fp, BRASS, -0.4, -0.2, 0.42, -0.4, -0.9, 0.42, 3, 0.045);
    rivets(fp, BRASS, 0.4, -0.2, 0.42, 0.4, -0.9, 0.42, 3, 0.045);
    /* 巨拳：指節裝甲 */
    fp.add(new T.RoundedBoxGeometry(0.78, 0.62, 0.82, 2, 0.14), DARK, 0, -1.42, 0.08);
    [-0.27, -0.09, 0.09, 0.27].forEach(dx => {
      fp.sph(STEEL, dx, -1.62, 0.42, 0.13);
      fp.cone(STEEL, dx, -1.86, 0.34, 0.07, 0.3, { rx: 0.5 });
    });
    fp.sph(IRON2, side * 0.44, -1.35, 0.3, 0.2);                                   // 拇指
    fore.add(fp.mesh(ironMat));
    const fc = new kernel.Part(); cracks(fc, side * 0.3, -0.25, 0.5, 0.7, side * 0.4, side * 5);
    fore.add(fc.mesh(glowMat));
    let hammer = null;
    if (withHammer) {
      hammer = new T.Group(); hammer.position.set(0, -1.42, 0.12); fore.add(hammer);
      const hm = new kernel.Part();
      hm.cyl(RUST, 0, 0.9, 0, 0.11, 0.13, 3.1);                                    // 錘柄
      [-0.2, 0.5, 1.9].forEach(y => hm.add(new T.TorusGeometry(0.15, 0.045, 8, 16), BRASS, 0, y, 0, { rx: Math.PI / 2 }));
      hm.add(new T.RoundedBoxGeometry(1.7, 1.05, 1.05, 3, 0.16), IRON2, 0, 2.55, 0); // 錘頭
      hm.add(new T.RoundedBoxGeometry(0.34, 1.14, 1.14, 2, 0.08), DARK, -0.72, 2.55, 0);
      hm.add(new T.RoundedBoxGeometry(0.34, 1.14, 1.14, 2, 0.08), DARK, 0.72, 2.55, 0);
      rivets(hm, BRASS, -0.55, 2.95, 0.55, 0.55, 2.95, 0.55, 4, 0.06);
      rivets(hm, BRASS, -0.55, 2.15, 0.55, 0.55, 2.15, 0.55, 4, 0.06);
      hm.cone(STEEL, 0, 3.32, 0, 0.2, 0.55);                                       // 錘頂刺
      hammer.add(hm.mesh(ironMat));
      const hc = new kernel.Part();
      cracks(hc, -0.35, 2.95, 0.56, 0.8, 0, 7.1);
      cracks(hc, 0.42, 2.9, 0.56, 0.65, 0, 3.3);
      hammer.add(hc.mesh(glowMat));
      hammer.rotation.x = 0.5;
    }
    return { sh, fore, hammer };
  }
  const armL = arm(-1, false), armR = arm(1, true);

  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return {
    g, hips, torso, head, legL, legR, armL, armR,
    core, coreInner, coreMat, coreGroup, coreLight, doorL, doorR,
    chimneys, glowMat, eyeMat,
  };
}

/* 召喚鑄鐵蠍：鐵甲蠍身 + 熔核尾刺（Boss 召喚用，與野外蠍同族） */
function makeIronScorpion() {
  mats();
  const T = kernel.THREE;
  const IRON = 0x565e66, DARK = 0x30363e, RUST = 0x7a5232, BRASS = 0xa8823e;
  const g = new T.Group(), body = new T.Group(); body.position.y = 0.78; g.add(body);
  const p = new kernel.Part();
  for (let i = 0; i < 6; i++) {
    const z = 0.62 - i * 0.32, r = 0.46 - Math.abs(i - 1.6) * 0.055;
    p.sph(i % 2 ? IRON : DARK, 0, 0.03 - Math.abs(i - 1.5) * 0.02, z, r, { sx: 1.14, sy: 0.64, sz: 0.74 });
    p.add(new T.RoundedBoxGeometry(0.36, 0.1, 0.22, 1, 0.04), RUST, 0, 0.27, z, { rx: 0.1 });
    p.cone(BRASS, 0, 0.4, z - 0.05, 0.06, 0.28, { rx: -0.4 });
    rivets(p, BRASS, -0.3, 0.16, z, 0.3, 0.16, z, 3, 0.035);
  }
  p.sph(DARK, 0, 0, 0.92, 0.32, { sx: 1.1, sy: 0.72, sz: 0.82 });
  body.add(p.mesh(ironMat));
  const head = new T.Group(); head.position.set(0, 0.1, 1.05); body.add(head);
  const he = new kernel.Part();
  he.sph(0xffb03a, -0.13, 0.1, 0.16, 0.055); he.sph(0xffb03a, 0.13, 0.1, 0.16, 0.055);
  he.sph(0xff7a26, -0.24, 0.17, 0.06, 0.035); he.sph(0xff7a26, 0.24, 0.17, 0.06, 0.035);
  head.add(he.mesh(eyeMat));
  const claws = [];
  [-1, 1].forEach(s => {
    const grp = new T.Group(); grp.position.set(s * 0.4, 0, 0.78); body.add(grp);
    const cp = new kernel.Part();
    cp.cap(IRON, s * 0.24, 0.05, 0.24, 0.12, 0.32, { rz: s * 1.0, rx: -0.5 });
    cp.sph(DARK, s * 0.48, 0.16, 0.52, 0.27, { sx: 0.78, sy: 0.72, sz: 1.3 });
    cp.cone(BRASS, s * 0.44, 0.16, 1.0, 0.11, 0.55, { rx: Math.PI / 2 });
    cp.cone(BRASS, s * 0.62, 0.22, 0.96, 0.09, 0.48, { rx: Math.PI / 2, ry: -s * 0.35 });
    for (let i = 0; i < 4; i++) cp.cone(IRON, s * 0.48, 0.38, 0.32 + i * 0.15, 0.05, 0.18);
    grp.add(cp.mesh(ironMat)); claws.push(grp);
  });
  const legs = [];
  for (let i = 0; i < 4; i++) [-1, 1].forEach(s => {
    const grp = new T.Group(); grp.position.set(s * 0.4, -0.08, 0.55 - i * 0.36); body.add(grp);
    const lp = new kernel.Part();
    lp.cyl(DARK, s * 0.32, 0.15, 0, 0.05, 0.065, 0.72, { rz: s * 1.15 });
    lp.cyl(DARK, s * 0.66, -0.24, 0, 0.022, 0.05, 0.85, { rz: s * 0.32 });
    lp.sph(IRON, s * 0.62, 0.24, 0, 0.1);
    grp.add(lp.mesh(ironMat)); legs.push(grp);
  });
  const tail = new T.Group(); tail.position.set(0, 0.12, -1.15); body.add(tail);
  const tp = new kernel.Part();
  for (let k = 0; k < 7; k++) {
    const a = k / 6 * Math.PI * 0.92;
    const py = Math.sin(a) * 1.35, pz = -Math.cos(a) * 0.9 + 0.1;
    tp.sph(k % 2 ? IRON : RUST, 0, py, pz, 0.185 - k * 0.013, { sy: 0.85 });
    tp.cone(BRASS, 0, py + 0.17, pz, 0.055, 0.22, { rx: -0.3 });
  }
  tail.add(tp.mesh(ironMat));
  const tg = new kernel.Part();
  tg.sph(0xff8a30, 0, 1.28, 0.92, 0.17, { sz: 1.3 });
  tg.cone(0xffb03a, 0, 1.4, 1.08, 0.12, 0.6, { rx: 2.5 });
  tail.add(tg.mesh(glowMat));
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, hips: body, head, legs, claws, tail, kind: "ironScorp" };
}

export function register(context) {
  kernel = context;
  kernel.makeIronLord = makeIronLord;
  kernel.makeIronScorpion = makeIronScorpion;
}

export async function init(context) {
  kernel = context;
}
