// 鐵爪聯隊本部【本計畫原創】：黑岩關的門面，正對轉移門廣場（原本狼燈亭的位置）。兩層、可進入。
// 外觀：石砌兩層大廳（26 × 14 m）、正面石柱門廊與二樓陽台、山牆上的爪紋徽章、屋脊中央的鐘樓與風旗、門口兩座火盆。
// 一樓（挑高 5 m）：雙開大門、紅毯直通接待櫃台（米拉）、櫃台後的信件格與大垂旗、左右對稱的雙跑樓梯、
//   進門左手邊討伐公告板與玩家圓桌、長桌，右手邊壁爐（布蘭德）、圓桌、武器架；四根石柱、三盞吊燈。
// 二樓：中央是公會長（葛雷）的辦公桌（背對陽台門）、右手邊作戰室（陣形地圖桌、壁爐煙囪上的狼王頭顱、書架）、
//   左手邊檔案室（整面書架、閱讀桌、備用甲冑）。樓層邏輯見 storey.js，互動見 hq.js。
// 下面的「東／西」是本地座標（+x＝東）；本部正面朝北（RY＝π），所以本地的西牆在世界座標的東邊（進門左手邊）。
// AI-assisted（Claude），human_curator: @clktease。

import { flameMaterial } from './paint.js';
import { levelKit, makeStorey } from './storey.js';

export function buildGuildHall(K, { X, hangBanner }) {
  const { THREE, scene, Y, M, put, T, at, V, boxG, beam, toWorld, spot, roof, chimney, windowAt, wallLantern, signMat, colliders, uTime, out } = K;
  const PI = Math.PI, E = PI / 2;
  const OX = 0, OZ = 195, RY = PI;                          // 正面（本地 +z）朝北，對著廣場
  const F = T(OX, Y, OZ, RY);
  const w = 26, d = 14, TW = 0.5, ix = w / 2 - TW, iz = d / 2 - TW, zf = d / 2;
  const FY1 = 0.05, h1 = 5.2, yT1 = 0.35 + h1, FY2 = yT1 + 0.2, yT2 = FY2 + 4.0;
  const GAP = 2.6, DH = 3.6, BG = 1.8, BH = 2.8;            // 一樓雙開門、二樓陽台門
  const LAND = 2.4, S0 = 11.7, SZ = -4.2, NSTEP = 16, RAIL = 10.3;   // 雙跑樓梯：從兩側牆邊（|x|=S0）往中央平台（|x|<LAND）爬
  const fz = 0.8, bz = 1.6;                                 // 壁爐（東牆）、公告板（西牆）
  const { seg, wBox, wall, lvBox, lvCirc, L1, L2 } = levelKit(K, F);
  const fur = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 1 });
  const book = [0x6a2a22, 0x2f4a5e, 0x4a5a32, 0x6e5a3a, 0x3a2e48].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  const lights = [];
  /** 甲冑架：底座、立柱、胸甲、肩甲、頭盔、紅腰帶。 */
  const armour = (G) => {
    put(M.beam, boxG(0.55, 0.1, 0.55), at(G, 0, 0.05, 0)); put(M.beam, boxG(0.08, 1.35, 0.08), at(G, 0, 0.72, 0));
    put(M.iron, new THREE.CylinderGeometry(0.3, 0.24, 0.68, 8), at(G, 0, 1.42, 0)); for (const s of [-1, 1]) put(M.iron, new THREE.SphereGeometry(0.17, 8, 6), at(G, s * 0.33, 1.68, 0));
    put(M.iron, new THREE.SphereGeometry(0.17, 10, 8).scale(1, 1.15, 1), at(G, 0, 1.98, 0));
    put(X.red, boxG(0.52, 0.06, 0.34), at(G, 0, 1.1, 0));
  };

  // ---------------- 外殼：基座、兩層牆（門洞）、角石、壁柱、腰線、屋頂、正面山牆 ----------------
  const XO = w / 2 + 0.3, ZO = d / 2 + 0.3, g0 = -GAP / 2, g1 = GAP / 2, b0 = -BG / 2, b1 = BG / 2;
  for (const [x0, x1, z0, z1] of [[-XO, XO, -ZO, -iz], [-XO, -ix, -iz, iz], [ix, XO, -iz, iz], [-XO, g0, iz, ZO], [g1, XO, iz, ZO]]) seg(M.quoin, x0, x1, z0, z1, -0.35, 0.45);
  const shell = (y0, y1, a0, a1, top) => {
    for (const [x0, x1, z0, z1] of [[-w / 2, w / 2, -d / 2, -iz], [-w / 2, -ix, -iz, iz], [ix, w / 2, -iz, iz], [-w / 2, a0, iz, d / 2], [a1, w / 2, iz, d / 2]]) seg(M.wall, x0, x1, z0, z1, y0, y1);
    seg(M.wall, a0, a1, iz, d / 2, top, y1);
  };
  shell(0.45, yT1, g0, g1, DH); shell(yT1, yT2, b0, b1, FY2 + BH);
  const quoins = (x, z, sx, sz, y1, y0 = 0.7) => { for (let k = 0, y = y0; y < y1 - 0.2; y += 0.46, k++) { const a = k % 2 ? 0.44 : 0.7, b = k % 2 ? 0.7 : 0.44; put(M.quoin, boxG(a, 0.42, b), at(F, x + sx * (-a / 2 + 0.04), y, z + sz * (-b / 2 + 0.04))); } };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) quoins(sx * w / 2, sz * d / 2, sx, sz, yT2);
  for (const sx of [-1, 1]) { for (let k = 0, y = 0.7; y < yT2 - 0.2; y += 0.46, k++) put(M.quoin, boxG(k % 2 ? 0.7 : 0.95, 0.42, 0.22), at(F, sx * 6.2, y, zf + 0.08)); }   // 正面壁柱
  const band = (y, h, o) => { for (const s of [-1, 1]) { put(M.quoin, boxG(w + 2 * o, h, o), at(F, 0, y, s * (d / 2 + o / 2))); put(M.quoin, boxG(o, h, d), at(F, s * (w / 2 + o / 2), y, 0)); } };
  band(yT1 + 0.12, 0.3, 0.16); band(yT2 + 0.06, 0.3, 0.2); band(yT2 + 0.3, 0.14, 0.3);
  const ridgeY = roof(F, w, d, yT2 + 0.42, 0.55, 0.65);
  wall(-XO, XO, -ZO, -iz); wall(-XO, -ix, -iz, iz); wall(ix, XO, -iz, iz); wall(-XO, g0, iz, ZO); wall(g1, XO, iz, ZO);
  // 正面中央的交叉山牆（石面＋爪紋徽章）
  {
    const gl = 8, gw = 11, zc = zf + 0.25 - gl / 2, gp = 0.62;
    const top = yT2 + 0.42, gRise = (gw / 2 + 0.2) * Math.tan(gp);
    roof(at(F, 0, 0, zc, E), gl, gw, top, gp, 0.55);
    const sh = new THREE.Shape([new THREE.Vector2(-gw / 2 - 0.2, 0), new THREE.Vector2(gw / 2 + 0.2, 0), new THREE.Vector2(0, gRise)]);
    const tri = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false });
    { const uv = tri.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5, uv.getY(i) * 0.5); }
    put(M.wall, tri, at(F, 0, top, zf + 0.02));
    put(M.quoin, boxG(gw + 0.6, 0.3, 0.5), at(F, 0, top, zf + 0.25));
    const G = at(F, 0, top + 1.5, zf + 0.36);
    put(M.quoin, new THREE.CylinderGeometry(1.22, 1.22, 0.16, 28).rotateX(E), G);
    put(M.iron, new THREE.TorusGeometry(1.05, 0.07, 6, 28), at(G, 0, 0, 0.1));
    put(X.red, new THREE.CircleGeometry(1.0, 28), at(G, 0, 0, 0.085));
    for (let k = 0; k < 3; k++) {                               // 三道爪痕
      const g = new THREE.ConeGeometry(0.11, 1.5, 6, 5); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 1.5 + 0.5; p.setX(i, p.getX(i) + y * y * 0.25); }
      g.computeVertexNormals(); g.scale(1, 1, 0.35);
      put(M.bronze, g, at(G, (k - 1) * 0.36, -0.05, 0.13, 0, 0, -0.25));
    }
  }
  // 屋脊中央的鐘樓：石座、四柱開口、銅鐘、四角錐頂、鐵尖與風旗
  {
    const by = ridgeY - 1.6, S = 3.4, hb = 2.9, ho = 2.8;
    put(M.wall, boxG(S, hb, S), at(F, 0, by + hb / 2, -0.4));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) quoins(sx * S / 2, -0.4 + sz * S / 2, sx, sz, by + hb + 0.1, by + 0.3);
    put(M.quoin, boxG(S + 0.4, 0.26, S + 0.4), at(F, 0, by + hb, -0.4));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(M.wall, boxG(0.55, ho, 0.55), at(F, sx * (S / 2 - 0.28), by + hb + ho / 2, -0.4 + sz * (S / 2 - 0.28)));
    for (const s of [-1, 1]) { put(M.quoin, boxG(S + 0.1, 0.3, 0.6), at(F, 0, by + hb + ho - 0.15, -0.4 + s * (S / 2 - 0.28))); put(M.quoin, boxG(0.6, 0.3, S + 0.1), at(F, s * (S / 2 - 0.28), by + hb + ho - 0.15, -0.4)); }
    put(M.bronze, new THREE.CylinderGeometry(0.42, 0.75, 1.0, 16, 1, true), at(F, 0, by + hb + ho - 0.9, -0.4));
    put(M.iron, boxG(0.12, 0.5, 0.12), at(F, 0, by + hb + ho - 0.3, -0.4));
    put(M.roof, new THREE.ConeGeometry(S * 0.86, 2.8, 4).rotateY(PI / 4), at(F, 0, by + hb + ho + 1.4, -0.4));
    put(M.iron, new THREE.ConeGeometry(0.07, 1.3, 6), at(F, 0, by + hb + ho + 3.3, -0.4));
    const p = toWorld(F, 0, 0, -0.4), pole = { x: p.x, y: Y + by + hb + ho + 2.6, z: p.z, h: 4.2 };
    const pm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, pole.h, 10), M.iron); pm.position.set(pole.x, pole.y + pole.h / 2, pole.z); pm.castShadow = true; scene.add(pm);
    out.windFlags.push(K.makeFlag(scene, pole, pole.h - 0.3, 'wind', 2.4, 1.4));
  }
  chimney(F, ix + 0.55, fz, ridgeY + 0.6, 1.1, yT2);

  // ---------------- 地板、二樓樓板（兩側留樓梯井）、天花與橫樑、護牆板 ----------------
  seg(M.plank, -ix, ix, -iz, iz, -0.05, FY1);
  seg(M.plank, g0, g1, iz, ZO, -0.05, FY1);
  seg(M.plank, -ix, ix, SZ, iz, yT1, FY2); seg(M.plank, -LAND, LAND, -iz, SZ, yT1, FY2);
  seg(M.plank, b0, b1, iz, d / 2 + 0.02, yT1, FY2);
  for (const z of [-3.0, -0.8, 1.4, 3.6, 5.6]) seg(M.beam, -ix, ix, z - 0.16, z + 0.16, yT1 - 0.42, yT1);
  seg(M.beam, -ix, ix, SZ - 0.12, SZ + 0.12, yT1 - 0.42, FY2);
  seg(M.plank, -ix, ix, -iz, iz, yT2 - 0.12, yT2 - 0.08);
  for (let x = -ix + 1.0; x < ix; x += 2.0) seg(M.beam, x - 0.13, x + 0.13, -iz, iz, yT2 - 0.42, yT2 - 0.12);
  for (const [y0, gg0, gg1, h] of [[FY1, g0, g1, 1.3], [FY2, b0, b1, 1.0]]) {
    for (const [x0, x1, z0, z1] of [[-ix, ix, -iz, -iz + 0.04], [-ix, -ix + 0.04, -iz, iz], [ix - 0.04, ix, -iz, iz], [-ix, gg0, iz - 0.04, iz], [gg1, ix, iz - 0.04, iz]]) seg(M.plank, x0, x1, z0, z1, y0, y0 + h, 1);
    for (const [x0, x1, z0, z1] of [[-ix, ix, -iz, -iz + 0.07], [-ix, -ix + 0.07, -iz, iz], [ix - 0.07, ix, -iz, iz], [-ix, gg0, iz - 0.07, iz], [gg1, ix, iz - 0.07, iz]]) seg(M.beam, x0, x1, z0, z1, y0 + h - 0.02, y0 + h + 0.06);
  }

  // ---------------- 窗：一樓是上下兩扇疊成的高窗；外側 windowAt＋室內的透光窗格 ----------------
  const inWin = (x, y, z, ry) => {
    const G = at(F, x, y, z, ry);
    put(M.pane, new THREE.PlaneGeometry(0.86, 1.1), G);
    for (const s of [-1, 1]) { put(M.beam, boxG(1.04, 0.12, 0.1), at(G, 0, s * 0.6, 0.03)); put(M.beam, boxG(0.12, 1.3, 0.1), at(G, s * 0.49, 0, 0.03)); }
    put(M.beam, boxG(0.05, 1.1, 0.04), at(G, 0, 0, 0.02));
  };
  const tall = (x, z, ry, inside, yA = 2.15) => {
    for (const y of [yA, yA + 1.32]) { windowAt(F, x, y, z + Math.cos(ry) * 0.02, ry, true, false); if (inside) inWin(x - Math.sin(ry) * TW * 0, y, z - Math.cos(ry) * (TW - 0.01), ry + PI); }
    put(M.quoin, boxG(1.4, 0.22, 0.3), at(F, x, yA + 2.05, z + Math.cos(ry) * 0.1, ry));
  };
  const y2w = FY2 + 1.6;
  for (const x of [-10.2, -8.0, 8.0, 10.2]) tall(x, d / 2, 0, true);
  for (const x of [-3.6, 3.6]) tall(x, d / 2, 0, true);
  for (const x of [-10.2, -7.2, -3.4, 3.4, 7.2, 10.2]) { windowAt(F, x, y2w, d / 2 + 0.02, 0, true, false); inWin(x, y2w, iz - 0.01, PI); }
  for (const x of [-7.0, 7.0]) { windowAt(F, x, y2w, -d / 2 - 0.02, PI, true, false); inWin(x, y2w, -iz + 0.01, 0); }
  for (const s of [-1, 1]) {
    for (const y of [2.15, 3.47]) { windowAt(F, s * (w / 2 + 0.02), y, 4.6, s * E, true, false); inWin(s * (ix - 0.01), y, 4.6, -s * E); }
  }

  // ---------------- 一樓雙開大門（向內開）與門外 ----------------
  let door;
  {
    for (const s of [-1, 1]) put(M.quoin, boxG(0.42, DH + 0.2, 0.4), at(F, s * (GAP / 2 + 0.2), (DH + 0.2) / 2, zf + 0.1));
    put(M.quoin, boxG(GAP + 1.3, 0.45, 0.46), at(F, 0, DH + 0.3, zf + 0.12));
    put(M.quoin, boxG(0.7, 0.6, 0.5), at(F, 0, DH + 0.35, zf + 0.16));
    const LW = GAP / 2 - 0.04, LH = DH - 0.06, leaves = [];
    for (const s of [-1, 1]) {
      const hinge = new THREE.Group(); at(F, s * (GAP / 2 - 0.03), 0.05, iz + TW * 0.45).decompose(hinge.position, hinge.quaternion, hinge.scale);
      const leaf = new THREE.Group(); hinge.add(leaf);
      const slab = new THREE.Mesh(boxG(LW, LH, 0.1, 0.77, 0.38), M.door); slab.position.set(-s * LW / 2, LH / 2, 0); leaf.add(slab);
      for (const yy of [0.5, LH / 2, LH - 0.5]) for (const sz of [-1, 1]) { const b = new THREE.Mesh(boxG(LW * 0.86, 0.08, 0.02), M.iron); b.position.set(-s * LW * 0.5, yy, sz * 0.06); leaf.add(b); }
      for (const sz of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 6, 14), M.iron); r.position.set(-s * (LW - 0.2), LH * 0.46, sz * 0.08); leaf.add(r); }
      leaf.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      scene.add(hinge); leaves.push([leaf, -s]);
    }
    const col = { ...wBox(g0, g1, iz - 0.05, d / 2 + 0.05, 0), off: false };
    col.z0 -= 0.15; col.z1 += 0.15; K.boxes.push(col);
    door = { leaf: leaves[0][0], leaves, col, pos: toWorld(F, 0, 1.2, zf), outside: toWorld(F, 0, 0, zf + 4.6), inside: toWorld(F, 0, 0, iz - 1.4) };
    for (const s of [-1, 1]) wallLantern(F, s * (GAP / 2 + 0.75), 2.7, zf);
    put(signMat('hq'), boxG(2.3, 1.1, 0.08), at(F, 0, DH + 1.05, zf + 0.42));
    for (const s of [-1, 1]) beam(F, M.iron, V(s * 0.9, DH + 1.6, zf + 0.05), V(s * 0.9, DH + 1.6, zf + 0.45), 0.05);
  }

  // ---------------- 門廊：四根石柱、二樓陽台（石欄杆）、三級台階、火盆、垂旗 ----------------
  const PZ = zf + 2.9, BZ = zf + 3.4;
  for (let k = 0; k < 3; k++) put(M.quoin, boxG(14.4 - k * 0.7, 0.12, 1.3), at(F, 0, 0.06 + k * 0.12, BZ + 1.55 - k * 0.45));
  seg(M.quoin, -6.6, 6.6, zf, BZ + 0.3, -0.2, 0.42);
  for (const x of [-4.7, -1.95, 1.95, 4.7]) {
    put(M.quoin, boxG(0.95, 0.35, 0.95), at(F, x, 0.6, PZ));
    put(M.wall, new THREE.CylinderGeometry(0.34, 0.4, FY2 - 1.25, 14), at(F, x, 0.78 + (FY2 - 1.25) / 2, PZ));
    put(M.quoin, boxG(0.95, 0.3, 0.95), at(F, x, FY2 - 0.5, PZ));
    lvCirc(1, x, PZ, 0.55);
  }
  seg(M.quoin, -5.7, 5.7, zf, BZ, FY2 - 0.36, FY2 - 0.02);
  put(M.plank, boxG(11.2, 0.02, BZ - zf - 0.1, 0.77, 0.38), at(F, 0, FY2 - 0.005, (zf + BZ) / 2));
  const baluster = new THREE.CylinderGeometry(0.06, 0.08, 0.8, 7);
  for (let x = -5.3; x <= 5.31; x += 0.38) put(M.quoin, baluster, at(F, x, FY2 + 0.42, BZ - 0.15));
  for (const s of [-1, 1]) for (let z = zf + 0.3; z < BZ - 0.1; z += 0.38) put(M.quoin, baluster, at(F, s * 5.45, FY2 + 0.42, z));
  put(M.quoin, boxG(11.3, 0.14, 0.3), at(F, 0, FY2 + 0.88, BZ - 0.15));
  for (const s of [-1, 1]) { put(M.quoin, boxG(0.3, 0.14, BZ - zf), at(F, s * 5.45, FY2 + 0.88, (zf + BZ) / 2)); put(M.quoin, boxG(0.42, 1.05, 0.42), at(F, s * 5.45, FY2 + 0.5, BZ - 0.15)); }
  lvBox(2, -5.7, 5.7, BZ - 0.3, BZ, 0.15); lvBox(2, -5.7, -5.3, zf, BZ, 0.15); lvBox(2, 5.3, 5.7, zf, BZ, 0.15);
  for (const s of [-1, 1]) put(M.quoin, boxG(0.3, BH + 0.2, 0.32), at(F, s * (BG / 2 + 0.15), FY2 + (BH + 0.2) / 2, zf + 0.08));
  put(M.quoin, boxG(BG + 0.9, 0.34, 0.36), at(F, 0, FY2 + BH + 0.2, zf + 0.1));
  for (const x of [-8.0, 8.0, -10.2, 10.2]) hangBanner(F, x, yT2 - 0.1, zf, 1.3, 3.0);
  hangBanner(F, 0, FY2 - 0.42, BZ - 0.05, 2.0, 1.6);
  for (const x of [-3.3, 3.3]) { put(M.lamp, boxG(0.18, 0.26, 0.18), at(F, x, FY2 - 0.85, zf + 1.6)); beam(F, M.iron, V(x, FY2 - 0.72, zf + 1.6), V(x, FY2 - 0.36, zf + 1.6), 0.02); }
  // 門口的兩座火盆：石台、鐵盆、火
  {
    const fireMat = flameMaterial(uTime);
    for (const s of [-1, 1]) {
      const x = s * 7.6, z = zf + 3.9;
      put(M.quoin, new THREE.CylinderGeometry(0.42, 0.52, 1.0, 8), at(F, x, 0.5, z));
      put(M.iron, new THREE.CylinderGeometry(0.62, 0.34, 0.36, 12, 1, true), at(F, x, 1.18, z));
      put(M.iron, new THREE.TorusGeometry(0.62, 0.04, 5, 16).rotateX(E), at(F, x, 1.36, z));
      put(M.bark, new THREE.CylinderGeometry(0.4, 0.4, 0.1, 10), at(F, x, 1.2, z));
      for (let k = 0; k < 3; k++) for (const r of [0, E]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.55 - k * 0.12, 0.85 - k * 0.18), fireMat);
        at(F, x + (k - 1) * 0.12, 1.62 - k * 0.06, z, r + k * 0.5).decompose(m.position, m.quaternion, m.scale);
        m.renderOrder = 2; scene.add(m);
      }
      const p = toWorld(F, x, 0, z); colliders.push({ x: p.x, z: p.z, r: 0.75 });
    }
  }

  // ---------------- 雙跑樓梯（16 階、石砌實心、紅毯）＋中央平台；扶手與二樓欄杆 ----------------
  const rise = (FY2 - FY1) / NSTEP, run = (S0 - LAND) / NSTEP;
  for (const s of [-1, 1]) {
    for (let i = 0; i < NSTEP; i++) {
      const a = S0 - i * run, b = a - run, top = FY1 + (i + 1) * rise;
      const x0 = Math.min(s * a, s * b), x1 = Math.max(s * a, s * b);
      seg(M.wall, x0, x1, -iz, SZ, FY1, top - 0.08);
      seg(M.quoin, x0 - 0.03, x1 + 0.03, -iz, SZ + 0.05, top - 0.08, top);
      seg(X.clothRed, x0, x1, -iz + 0.45, SZ - 0.4, top, top + 0.015);
    }
    // 扶手（順著斜度）
    const p0 = V(s * (S0 - 0.15), FY1 + 1.0, SZ + 0.1), p1 = V(s * LAND, FY2 + 1.0, SZ + 0.1);
    beam(F, M.beam, p0, p1, 0.09);
    for (let i = 0; i <= NSTEP; i += 3) { const x = S0 - i * run - 0.1, y = FY1 + i * rise; beam(F, M.beam, V(s * x, y, SZ + 0.1), V(s * x, y + 1.0, SZ + 0.1), 0.07); }
    put(M.quoin, boxG(0.42, 1.2, 0.42), at(F, s * (S0 - 0.1), 0.6, SZ + 0.12));
    // 二樓樓梯井欄杆（水平）
    for (let x = LAND + 0.3; x < ix; x += 0.5) put(M.beam, boxG(0.07, 0.95, 0.07), at(F, s * x, FY2 + 0.47, SZ + 0.14));
    put(M.beam, boxG(ix - LAND, 0.1, 0.14), at(F, s * (ix + LAND) / 2, FY2 + 0.98, SZ + 0.14));
    wall(Math.min(s * LAND, s * RAIL), Math.max(s * LAND, s * RAIL), SZ - 0.05, SZ + 0.14, 0.12);         // 樓梯內側（兩層都擋）
    lvBox(2, Math.min(s * RAIL, s * ix), Math.max(s * RAIL, s * ix), SZ - 0.05, SZ + 0.14, 0.12);      // 二樓：樓梯井下段的欄杆
  }
  // 中央平台下方的實心石座（一樓不能鑽進去）：正面是信件格與大垂旗
  seg(M.wall, -LAND, LAND, -iz, SZ, FY1, yT1);
  seg(M.quoin, -LAND - 0.05, LAND + 0.05, SZ - 0.05, SZ + 0.12, yT1 - 0.3, yT1);
  lvBox(1, -LAND, LAND, -iz, SZ, 0.15);
  {
    const zs = SZ + 0.02;
    seg(M.beam, -2.1, 2.1, zs, zs + 0.38, 1.0, 1.06); seg(M.beam, -2.1, 2.1, zs, zs + 0.38, 2.64, 2.7);
    for (let k = 0; k <= 7; k++) seg(M.beam, -2.1 + k * 0.6 - 0.025, -2.1 + k * 0.6 + 0.025, zs, zs + 0.38, 1.0, 2.7);
    for (let r = 1; r < 4; r++) seg(M.beam, -2.1, 2.1, zs, zs + 0.38, 1.0 + r * 0.42 - 0.02, 1.0 + r * 0.42 + 0.02);
    for (let k = 0; k < 7; k++) for (let r = 0; r < 4; r++) if ((k * 3 + r * 5) % 4 !== 0) put(M.paper, boxG(0.42, 0.18 + ((k + r) % 3) * 0.05, 0.03), at(F, -1.8 + k * 0.6, 1.1 + r * 0.42 + 0.1, zs + 0.2, 0.2 * ((k + r) % 2) - 0.1, 0, 0));
    hangBanner(F, 0, yT1 - 0.35, SZ - 0.1, 2.2, 2.3);
  }

  // ---------------- 一樓：壁爐（東牆） ----------------
  {
    seg(M.wall, ix - 0.9, ix, fz - 1.3, fz + 1.3, FY1, 1.9);
    seg(M.quoin, ix - 1.05, ix, fz - 1.42, fz + 1.42, 1.9, 2.1);
    seg(M.wall, ix - 0.7, ix, fz - 0.9, fz + 0.9, 2.1, yT1 - 0.42);
    seg(M.wall, ix - 0.7, ix, fz - 0.9, fz + 0.9, FY2, yT2 - 0.42);       // 二樓穿過的煙囪
    put(M.slit, new THREE.PlaneGeometry(1.4, 1.25), at(F, ix - 0.91, 0.7, fz, -E));
    seg(M.quoin, ix - 1.6, ix - 0.9, fz - 1.4, fz + 1.4, FY1, 0.14);
    const log = new THREE.CylinderGeometry(0.085, 0.095, 0.95, 7).rotateX(E);
    put(M.bark, log, at(F, ix - 1.2, 0.22, fz, 0.25)); put(M.bark, log, at(F, ix - 1.3, 0.37, fz, -0.2, 0, 0.15));
    const fireMat = flameMaterial(uTime);
    for (let k = 0; k < 3; k++) for (const r of [0, E]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5 - Math.abs(k - 1) * 0.12, 0.74 - Math.abs(k - 1) * 0.18), fireMat);
      at(F, ix - 1.25, 0.55 - Math.abs(k - 1) * 0.08, fz + (k - 1) * 0.24, r + k * 0.4).decompose(m.position, m.quaternion, m.scale);
      m.renderOrder = 2; scene.add(m);
    }
    const fire = new THREE.PointLight(0xff7a30, 0, 16, 1.6); fire.position.copy(toWorld(F, ix - 2.0, 1.1, fz)); scene.add(fire);
    lights.push({ light: fire, base: 9, flicker: 1, lv: 1 });
    put(M.pelt, new THREE.PlaneGeometry(1.6, 1.15), at(F, ix - 0.72, 3.2, fz, -E));
    for (const s of [-1, 1]) put(M.iron, new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), at(F, ix - 0.8, 2.6, fz + s * 1.05, 0, 0, s * 0.25));
    lvBox(1, ix - 1.6, ix, fz - 1.42, fz + 1.42, 0.15); lvBox(2, ix - 0.7, ix, fz - 0.9, fz + 0.9, 0.15);
  }

  // ---------------- 一樓：接待櫃台、紅毯、公告板、圓桌、長桌、展示台、武器架、甲冑、石柱、吊燈 ----------------
  {
    // 櫃台（正對大門）＋兩側的回頭板，後面接到平台石座，圍成米拉的位置
    const cz0 = -2.95, cz1 = -2.2;
    seg(M.plank, -3.4, 3.4, cz0, cz1, FY1, 1.05); seg(M.door, -3.5, 3.5, cz0 - 0.08, cz1 + 0.1, 1.05, 1.14);
    seg(M.quoin, -3.4, 3.4, cz1 - 0.04, cz1 + 0.02, FY1, 0.18);
    for (let x = -3.0; x <= 3.01; x += 0.75) seg(M.beam, x - 0.06, x + 0.06, cz1 - 0.02, cz1 + 0.04, FY1, 1.05);
    for (const s of [-1, 1]) { seg(M.plank, Math.min(s * 2.85, s * 3.4), Math.max(s * 2.85, s * 3.4), SZ, cz0, FY1, 1.05); seg(M.door, Math.min(s * 2.8, s * 3.5), Math.max(s * 2.8, s * 3.5), SZ, cz0, 1.05, 1.14); }
    put(X.red, boxG(1.6, 0.5, 0.03), at(F, 0, 0.62, cz1 + 0.05));
    put(signMat('hq'), new THREE.PlaneGeometry(1.0, 0.48), at(F, 0, 0.62, cz1 + 0.07));
    lvBox(1, -3.5, 3.5, cz0 - 0.08, cz1 + 0.1, 0.25);
    for (const s of [-1, 1]) lvBox(1, Math.min(s * 2.8, s * 3.5), Math.max(s * 2.8, s * 3.5), SZ, cz0, 0.2);
    put(M.paper, boxG(0.55, 0.05, 0.38), at(F, 1.0, 1.165, -2.55, 0.12)); put(M.beam, boxG(0.56, 0.06, 0.39), at(F, 1.0, 1.14, -2.55, 0.12));
    put(M.iron, new THREE.CylinderGeometry(0.03, 0.035, 0.07, 8), at(F, 1.45, 1.18, -2.45));
    put(M.bronze, new THREE.SphereGeometry(0.08, 10, 6, 0, PI * 2, 0, E), at(F, -0.4, 1.14, -2.4));
    for (let k = 0; k < 5; k++) put(M.paper, boxG(0.3, 0.012, 0.22), at(F, 2.4, 1.15 + k * 0.012, -2.6, k * 0.17));
    put(M.lamp, boxG(0.14, 0.2, 0.14), at(F, -2.4, 1.24, -2.6));
    // 紅毯：大門 → 櫃台
    put(X.clothRed, new THREE.PlaneGeometry(2.3, iz - cz1 - 0.2).rotateX(-E), at(F, 0, FY1 + 0.012, (iz + cz1) / 2 + 0.1));
    for (const s of [-1, 1]) put(M.bronze, boxG(0.05, 0.012, iz - cz1 - 0.2), at(F, s * 1.15, FY1 + 0.016, (iz + cz1) / 2 + 0.1));
    // 討伐公告板（西牆）
    const bw = 3.4, bh = 2.1, by = 2.05;
    put(M.board, new THREE.PlaneGeometry(bw, bh), at(F, -ix + 0.05, by, bz, E));
    for (const s of [-1, 1]) seg(M.beam, -ix, -ix + 0.15, bz + s * (bw / 2 + 0.06) - 0.09, bz + s * (bw / 2 + 0.06) + 0.09, FY1, by + bh / 2 + 0.24);
    seg(M.beam, -ix, -ix + 0.18, bz - bw / 2 - 0.18, bz + bw / 2 + 0.18, by + bh / 2, by + bh / 2 + 0.18);
    seg(M.beam, -ix, -ix + 0.15, bz - bw / 2, bz + bw / 2, by - bh / 2 - 0.12, by - bh / 2);
    put(X.red, boxG(0.04, 0.4, 2.0), at(F, -ix + 0.19, by + bh / 2 + 0.42, bz));
    put(signMat('hq'), new THREE.PlaneGeometry(1.35, 0.64), at(F, -ix + 0.22, by + bh / 2 + 0.42, bz, E));
    for (const s of [-1, 1]) { put(M.lamp, boxG(0.15, 0.22, 0.15), at(F, -ix + 0.32, by + bh / 2 + 0.3, bz + s * (bw / 2 + 0.4))); seg(M.iron, -ix, -ix + 0.32, bz + s * (bw / 2 + 0.4) - 0.02, bz + s * (bw / 2 + 0.4) + 0.02, by + bh / 2 + 0.42, by + bh / 2 + 0.46); }
    // 圓桌（玩家）、凳子
    const mug = new THREE.CylinderGeometry(0.045, 0.04, 0.11, 10);
    const roundTable = (x, z) => {
      put(M.door, new THREE.CylinderGeometry(0.8, 0.8, 0.07, 18), at(F, x, 0.8, z));
      put(M.beam, new THREE.CylinderGeometry(0.09, 0.12, 0.76, 8), at(F, x, 0.42, z));
      put(M.beam, new THREE.CylinderGeometry(0.4, 0.45, 0.06, 10), at(F, x, 0.08, z));
      for (let k = 0; k < 3; k++) put(M.bronze, mug, at(F, x + Math.cos(k * 2.1) * 0.4, 0.89, z + Math.sin(k * 2.1) * 0.4));
      lvCirc(1, x, z, 1.15);
    };
    const stool = (x, z) => { put(M.beam, new THREE.CylinderGeometry(0.22, 0.2, 0.05, 10), at(F, x, 0.48, z)); for (let k = 0; k < 3; k++) put(M.beam, boxG(0.04, 0.46, 0.04), at(F, x + Math.cos(k * 2.1) * 0.15, 0.24, z + Math.sin(k * 2.1) * 0.15)); lvCirc(1, x, z, 0.4); };
    roundTable(-6.3, 0.5); roundTable(6.4, 3.6);
    for (const [x, z] of [[-7.5, 0.0], [-7.3, 1.6], [7.6, 3.0], [6.0, 4.9], [5.2, 3.0]]) stool(x, z);
    // 長桌（西側靠前）＋兩條長凳
    { const L = at(F, -8.0, 0, 4.9);
      put(M.door, boxG(4.2, 0.08, 1.0, 0.77, 0.38), at(L, 0, 0.8, 0));
      for (const s of [-1, 1]) { put(M.beam, boxG(0.12, 0.76, 0.8), at(L, s * 1.8, 0.38, 0)); put(M.door, boxG(4.0, 0.07, 0.32, 0.77, 0.38), at(L, 0, 0.46, s * 0.85)); for (const k of [-1.6, 0, 1.6]) put(M.beam, boxG(0.08, 0.43, 0.28), at(L, k, 0.22, s * 0.85)); }
      for (let k = 0; k < 5; k++) put(M.bronze, mug, at(L, -1.6 + k * 0.8, 0.9, (k % 2 - 0.5) * 0.4));
      put(M.paper, boxG(0.5, 0.012, 0.36), at(L, 0.4, 0.85, 0.05, 0.2));
      put(M.lamp, new THREE.CylinderGeometry(0.035, 0.035, 0.18, 8), at(L, -0.6, 0.93, 0));
      lvBox(1, -10.1, -5.9, 3.9, 5.9, 0.2); }
    // 狼牙展示台（西前角）：石台、大獠牙、銅牌
    put(M.quoin, boxG(1.0, 1.05, 1.0), at(F, -11.1, 0.55, 2.0 + 3.5));
    { const g = new THREE.ConeGeometry(0.18, 1.3, 10, 4); g.translate(0, 0.65, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 1.3; p.setZ(i, p.getZ(i) + y * y * 0.26); } g.computeVertexNormals(); put(M.paper, g, at(F, -11.1, 1.08, 5.5, 0.6)); }
    put(M.bronze, boxG(0.02, 0.2, 0.5), at(F, -10.59, 0.78, 5.5));
    lvCirc(1, -11.1, 5.5, 0.8);
    // 武器架（東前角）
    for (const s of [-1, 1]) seg(M.beam, 9.8 + s * 1.3 - 0.06, 9.8 + s * 1.3 + 0.06, iz - 0.5, iz - 0.36, FY1, 2.0);
    for (const y of [0.45, 1.65]) seg(M.beam, 8.4, 11.2, iz - 0.5, iz - 0.4, y, y + 0.08);
    for (let k = 0; k < 6; k++) beam(F, k % 2 ? M.iron : M.beam, V(8.7 + k * 0.45, 0.2, iz - 0.32), V(8.7 + k * 0.45, 2.1 + (k % 2) * 0.2, iz - 0.45), 0.05);
    lvBox(1, 8.4, 11.2, iz - 0.65, iz, 0.2);
    put(M.pelt, new THREE.PlaneGeometry(1.7, 1.2), at(F, ix - 0.05, 3.0, 4.6 - 2.1, -E));
    // 門內兩側的甲冑架
    for (const s of [-1, 1]) { armour(at(F, s * 2.7, FY1, iz - 0.75, PI)); lvCirc(1, s * 2.7, iz - 0.75, 0.55); }
    // 石柱（撐二樓）
    for (const x of [-3.9, 3.9]) for (const z of [-0.9, 3.0]) {
      put(M.quoin, boxG(0.85, 0.3, 0.85), at(F, x, 0.2, z));
      put(M.wall, new THREE.CylinderGeometry(0.3, 0.34, yT1 - 0.95, 12), at(F, x, 0.35 + (yT1 - 0.95) / 2, z));
      put(M.quoin, boxG(0.8, 0.3, 0.8), at(F, x, yT1 - 0.57, z));
      lvCirc(1, x, z, 0.5);
    }
    // 吊燈：中央大燈（兩圈）＋兩側小燈
    const chandelier = (x, z, r, rings) => {
      const cy = yT1 - 1.7;
      for (let q = 0; q < rings; q++) {
        const rr = r * (1 - q * 0.42), yy = cy + q * 0.45;
        put(M.iron, new THREE.TorusGeometry(rr, 0.04, 6, 28).rotateX(E), at(F, x, yy, z));
        const n = Math.round(rr * 10);
        for (let k = 0; k < n; k++) { const a = k / n * PI * 2; put(M.lamp, new THREE.CylinderGeometry(0.03, 0.03, 0.16, 6), at(F, x + Math.cos(a) * rr, yy + 0.1, z + Math.sin(a) * rr)); }
      }
      for (let k = 0; k < 3; k++) { const a = k / 3 * PI * 2; beam(F, M.iron, V(x + Math.cos(a) * r, cy, z + Math.sin(a) * r), V(x, yT1 - 0.42, z), 0.015); }
    };
    chandelier(0, 0.9, 1.2, 2); chandelier(-7.8, 1.8, 0.8, 1); chandelier(7.8, 1.8, 0.8, 1);
    const hall = new THREE.PointLight(0xffb468, 0, 22, 1.3); scene.add(hall);
    lights.push({ light: hall, base: 9, flicker: 0.25, pos1: toWorld(F, 0, yT1 - 2.0, 0.9), pos2: toWorld(F, 0, FY2 + 2.9, 0.6) });
    hall.position.copy(lights[lights.length - 1].pos1);
    // 牆上的垂旗（後牆、樓梯上方）＋地毯
    for (const s of [-1, 1]) hangBanner(F, s * 7.2, yT1 - 0.35, -iz - 0.1, 1.3, 1.9);
    put(M.cloth, new THREE.PlaneGeometry(3.4, 3.4).rotateX(-E), at(F, -6.3, FY1 + 0.01, 0.6));
    put(M.cloth, new THREE.PlaneGeometry(3.2, 3.2).rotateX(-E), at(F, 6.4, FY1 + 0.01, 3.6));
  }

  // ---------------- 二樓：中央公會長辦公桌、東側作戰室、西側檔案室 ----------------
  {
    const Y2 = FY2;
    // 辦公桌（背對陽台門、面向樓梯平台）
    seg(M.door, -1.5, 1.5, 2.05, 3.05, Y2 + 0.76, Y2 + 0.84);
    for (const s of [-1, 1]) seg(M.beam, s > 0 ? 0.85 : -1.45, s > 0 ? 1.45 : -0.85, 2.1, 3.0, Y2, Y2 + 0.76);
    seg(M.beam, -0.85, 0.85, 2.12, 2.2, Y2 + 0.3, Y2 + 0.76);
    put(M.formation, new THREE.PlaneGeometry(0.95, 0.6).rotateX(-E), at(F, 0.3, Y2 + 0.85, 2.55, PI + 0.1));
    for (let k = 0; k < 4; k++) put(M.paper, boxG(0.3, 0.012, 0.22), at(F, -0.85, Y2 + 0.85 + k * 0.012, 2.45, k * 0.15));
    put(M.iron, new THREE.CylinderGeometry(0.035, 0.04, 0.07, 8), at(F, -0.4, Y2 + 0.88, 2.8));
    put(M.lamp, new THREE.CylinderGeometry(0.035, 0.035, 0.2, 8), at(F, 1.2, Y2 + 0.94, 2.8));
    lvBox(2, -1.5, 1.5, 2.05, 3.05, 0.25);
    { const C = at(F, 1.9, Y2, 3.75, PI - 0.5); put(M.door, boxG(0.55, 0.06, 0.55), at(C, 0, 0.5, 0)); put(M.door, boxG(0.55, 0.75, 0.06), at(C, 0, 0.9, -0.24)); for (const a of [-1, 1]) for (const b of [-1, 1]) put(M.beam, boxG(0.05, 0.5, 0.05), at(C, a * 0.22, 0.25, b * 0.22)); lvCirc(2, 1.9, 3.75, 0.45); }
    put(X.clothRed, new THREE.PlaneGeometry(5.0, 4.6).rotateX(-E), at(F, 0, Y2 + 0.012, 2.0));
    for (const s of [-1, 1]) hangBanner(F, s * 1.7, yT2 - 0.45, iz - 0.12 - 0.12, 1.0, 2.2);
    // 東側作戰室：陣形地圖桌、壁爐煙囪上的狼王頭顱、書架
    seg(M.beam, 6.3, 8.6, 1.0, 2.3, Y2 + 0.8, Y2 + 0.88);
    for (const [x, z] of [[6.4, 1.1], [8.5, 1.1], [6.4, 2.2], [8.5, 2.2]]) seg(M.beam, x - 0.05, x + 0.05, z - 0.05, z + 0.05, Y2, Y2 + 0.8);
    put(M.formation, new THREE.PlaneGeometry(2.1, 1.15).rotateX(-E), at(F, 7.45, Y2 + 0.89, 1.65));
    for (let k = 0; k < 9; k++) put(k % 3 ? M.iron : M.rust, new THREE.CylinderGeometry(0.03, 0.035, 0.07, 8), at(F, 6.8 + (k % 5) * 0.3, Y2 + 0.92, 1.3 + Math.floor(k / 5) * 0.5));
    lvBox(2, 6.3, 8.6, 1.0, 2.3, 0.25);
    { const G = at(F, ix - 0.72, Y2 + 2.0, fz, -E);
      put(M.beam, new THREE.CylinderGeometry(0.7, 0.7, 0.08, 7).rotateX(E), at(G, 0, 0, 0.04));
      put(fur, new THREE.SphereGeometry(0.36, 12, 10).scale(1, 0.9, 1.1), at(G, 0, 0.0, 0.34));
      put(fur, new THREE.ConeGeometry(0.18, 0.58, 10).rotateX(E), at(G, 0, -0.08, 0.82));
      for (const s of [-1, 1]) { put(fur, new THREE.ConeGeometry(0.1, 0.3, 6), at(G, s * 0.21, 0.35, 0.32, 0, 0, -s * 0.3)); put(M.lamp, new THREE.SphereGeometry(0.036, 8, 6), at(G, s * 0.13, 0.08, 0.63)); put(M.paper, new THREE.ConeGeometry(0.026, 0.13, 6).rotateX(PI), at(G, s * 0.07, -0.24, 0.96)); }
      for (const s of [-1, 1]) beam(G, M.iron, V(-1.4 * s, -1.05, 0.06), V(1.4 * s, 1.05, 0.06), 0.035); }
    const shelf = (x0, x1, z0, z1, axis) => {      // axis 'z'：靠東西牆、沿 z 排；'x'：靠南北牆、沿 x 排
      seg(M.beam, x0, x1, z0, z1, Y2, Y2 + 2.5);
      for (const y of [0.35, 0.85, 1.35, 1.85]) {
        if (axis === 'z') { const xf = x0 < 0 ? x1 + 0.05 : x0 - 0.05; for (let z = z0 + 0.1; z < z1 - 0.1; z += 0.09 + (Math.sin(z * 11 + y) + 1) * 0.03) put(book[Math.floor((z * 5 + y * 7 + 50) % 5)], boxG(0.26, 0.3 + (Math.sin(z * 17 + y) + 1) * 0.05, 0.065), at(F, xf, Y2 + y + 0.18, z)); }
        else { const zf2 = z0 < 0 ? z1 + 0.05 : z0 - 0.05; for (let x = x0 + 0.1; x < x1 - 0.1; x += 0.09 + (Math.sin(x * 11 + y) + 1) * 0.03) put(book[Math.floor((x * 5 + y * 7 + 50) % 5)], boxG(0.065, 0.3 + (Math.sin(x * 17 + y) + 1) * 0.05, 0.26), at(F, x, Y2 + y + 0.18, zf2)); }
      }
      lvBox(2, x0, x1, z0, z1, 0.15);
    };
    shelf(ix - 0.42, ix, 3.0, 5.9, 'z');
    shelf(ix - 0.42, ix, SZ + 0.4, -0.4, 'z');
    // 西側檔案室：整面書架、閱讀桌、備用甲冑、長椅
    shelf(-ix, -ix + 0.42, SZ + 0.4, 5.9, 'z');
    seg(M.door, -9.2, -7.0, 0.4, 1.5, Y2 + 0.76, Y2 + 0.84);
    for (const [x, z] of [[-9.1, 0.5], [-7.1, 0.5], [-9.1, 1.4], [-7.1, 1.4]]) seg(M.beam, x - 0.05, x + 0.05, z - 0.05, z + 0.05, Y2, Y2 + 0.76);
    for (let k = 0; k < 6; k++) put(book[k % 5], boxG(0.24, 0.06, 0.32), at(F, -8.6 + (k % 2) * 0.1, Y2 + 0.88 + Math.floor(k / 2) * 0.06, 0.8, k * 0.3));
    put(M.paper, boxG(0.5, 0.01, 0.36), at(F, -7.7, Y2 + 0.85, 1.0, 0.3));
    put(M.lamp, new THREE.CylinderGeometry(0.035, 0.035, 0.2, 8), at(F, -7.3, Y2 + 0.94, 0.6));
    lvBox(2, -9.2, -7.0, 0.4, 1.5, 0.3);
    armour(at(F, -5.8, Y2, 5.4, PI + 0.4)); lvCirc(2, -5.8, 5.4, 0.55);
    seg(M.door, -9.6, -6.8, iz - 0.55, iz - 0.1, Y2 + 0.44, Y2 + 0.5); for (const x of [-9.4, -7.0]) seg(M.beam, x - 0.04, x + 0.04, iz - 0.5, iz - 0.15, Y2, Y2 + 0.44);
    lvBox(2, -9.6, -6.8, iz - 0.55, iz, 0.2);
    put(M.cloth, new THREE.PlaneGeometry(3.6, 2.8).rotateX(-E), at(F, -8.1, Y2 + 0.012, 1.0));
    put(M.cloth, new THREE.PlaneGeometry(3.4, 2.6).rotateX(-E), at(F, 7.45, Y2 + 0.012, 1.65));
    for (const x of [-9.5, -4.5, 4.5, 9.5]) { put(M.iron, boxG(0.06, 0.06, 0.3), at(F, x, Y2 + 2.3, -iz + 0.15)); put(M.lamp, boxG(0.14, 0.2, 0.14), at(F, x, Y2 + 2.42, -iz + 0.28)); }
  }

  // ---------------- 站位（NPC）、互動點、樓層控制 ----------------
  const yW = (y) => Y + y;
  spot('mira', F, 1.2, -3.55, 0); out.spots.mira.y = yW(FY1);
  spot('brand', F, ix - 2.4, fz, E); out.spots.brand.y = yW(FY1);
  spot('kai', F, -6.3, -0.85, 0); out.spots.kai.y = yW(FY1);
  spot('flo', F, -4.95, 1.55, Math.atan2(-1.35, -1.05)); out.spots.flo.y = yW(FY1);
  spot('grayOffice', F, 0, 3.8, PI); out.spots.grayOffice.y = yW(FY2);
  spot('hqVia', F, 0, zf + 6.0, PI); out.spots.hqVia.y = Y;

  const inBalcony = (lx, lz) => Math.abs(lx) < 5.45 && lz >= iz && lz < BZ + 0.05;
  const storey = makeStorey({
    Y, FY1, FY2, OX, OZ, RY, ix, iz,
    inStairs: (lx, lz) => lz < SZ && Math.abs(lx) >= LAND,
    ramp: (lx) => FY1 + Math.max(0, Math.min(1, (S0 - Math.abs(lx)) / (S0 - LAND))) * (FY2 - FY1),
    upper: (lx) => Math.abs(lx) < (S0 + LAND) / 2,
    inExtra: inBalcony
  });
  out.levels.push(storey);
  const toLocal = storey.toLocal;
  out.hq = {
    storey, door, lights, L1, L2, ix, iz, y: Y, FY1: Y + FY1, FY2: Y + FY2, ceil1: Y + yT1 - 0.45, ceil2: Y + yT2 - 0.45,
    toLocal, inInterior: (x, z) => { const [lx, lz] = toLocal(x, z); return storey.inLocal(lx, lz, -0.05); },
    contains: (x, z) => { const [lx, lz] = toLocal(x, z); return storey.inLocal(lx, lz) || inBalcony(lx, lz); },
    centre: toWorld(F, 0, 0, 0), paneMat: M.pane,
    points: {
      door: { p: toWorld(F, 0, 0, iz + 0.25), reach: 2.5, lv: 1 },
      board: { p: toWorld(F, -ix + 1.0, 0, bz), reach: 2.1, lv: 1 },
      desk: { p: toWorld(F, 0, 0, 1.2), reach: 1.2, lv: 2 },
      map: { p: toWorld(F, 7.45, 0, 0.35), reach: 1.3, lv: 2 },
      trophy: { p: toWorld(F, ix - 1.7, 0, fz), reach: 1.5, lv: 2 }
    }
  };
}
