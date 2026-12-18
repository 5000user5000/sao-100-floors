// 第 028 層主城「黑岩關」擴建街區【本計畫原創】（floors/floor-028/README.md §1；2026-12 擴建）。
// 舊城核心（城門、轉移門廣場、公會聯絡所、鍛冶場、道具屋、狼燈亭）原地不動；城牆往西、東、南推出去後多出三個街區：
//   西側工匠街：黑鋼甲冑（裝備店）、鞣皮坊、木工坊、倉庫、馬廄
//   東側市場街：炭火亭（餐館）、麵包坊、藥草舖、裁縫屋、市集攤位
//   南側：鐵爪聯隊本部（兩層樓）與公會廣場、訓練場、風信禮拜堂、浴場、民宅
// 全部程序化幾何，沿用 town.js 的小工具與材質（靜態零件照樣合併進同材質的網格）。AI-assisted（Claude），human_curator: @clktease。

import { flameMaterial } from './paint.js';

export function buildDistricts(K) {
  const { THREE, scene, town, Y, M, put, T, at, V, boxG, beam, toWorld, boxCollider, spot, house, chimney, wallLantern, barrel, crate, woodpile, signMat, guildBannerTexture, colliders, anim, rand, out } = K;
  const PI = Math.PI, E = PI / 2, W = -PI / 2;            // 正面朝東（+x）／朝西（-x）
  const mat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
  const X = {
    hay: mat({ map: M.pelt.map, color: 0xc9a55a, roughness: 1 }),
    red: mat({ color: 0x9e2a22, roughness: 0.6 }), green: mat({ color: 0x5f8a3a, roughness: 0.8 }), orange: mat({ color: 0xd88a2e, roughness: 0.7 }),
    loaf: mat({ color: 0xb87a3e, roughness: 0.85 }), purple: mat({ color: 0x6a3d6e, roughness: 0.75 }), fish: mat({ color: 0x8e9aa2, roughness: 0.4, metalness: 0.3 }),
    clothBlue: mat({ map: M.cloth.map, color: 0x4f6a8e, side: THREE.DoubleSide }), clothRed: mat({ map: M.cloth.map, color: 0x8e3a2e, side: THREE.DoubleSide }),
    clothGreen: mat({ map: M.cloth.map, color: 0x55714a, side: THREE.DoubleSide }), clothCream: mat({ map: M.cloth.map, color: 0xd8c8a0, side: THREE.DoubleSide }),
    vat: mat({ color: 0x3a2a1c, roughness: 0.2, metalness: 0.1 }), straw: mat({ color: 0xb89a58, roughness: 1 }),
    target: mat({ color: 0xd9ceb2, roughness: 0.95 }), dirt: mat({ map: M.pelt.map, color: 0x8a7656, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), ring: mat({ color: 0x7d1c16, roughness: 0.8 })
  };
  const banner = new THREE.MeshStandardMaterial({ map: guildBannerTexture(), alphaTest: 0.5, roughness: 0.9, side: THREE.DoubleSide });
  const P = (F, x, z) => { const p = toWorld(F, x, 0, z); return [p.x, p.z]; };

  // ---------------- 小工具 ----------------
  const strip = (cx, cz, w, l, ry = 0) => {
    const g = new THREE.PlaneGeometry(w, l); g.rotateX(-PI / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 2.4, uv.getY(i) * l / 2.4);
    put(M.cobble, g, T(cx, Y + 0.025, cz, ry));
  };
  const lampPost = (x, z) => {
    const F = T(x, Y, z, rand() * 6);
    put(M.quoin, new THREE.CylinderGeometry(0.22, 0.28, 0.4, 8), at(F, 0, 0.2, 0));
    put(M.iron, new THREE.CylinderGeometry(0.05, 0.07, 3.2, 8), at(F, 0, 1.9, 0));
    wallLantern(F, 0, 3.1, -0.05);
    colliders.push({ x, z, r: 0.4 });
  };
  /** 木柵：柱＋兩道橫木；碰撞沿線放小圓。 */
  const fence = (ax, az, bx, bz, h = 1.1) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2.2));
    for (let i = 0; i <= n; i++) {
      const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n;
      put(M.beam, boxG(0.16, h + 0.1, 0.16), T(x, Y + (h + 0.1) / 2, z, rand() * 0.2));
    }
    for (const y of [h * 0.45, h * 0.9]) beam(new THREE.Matrix4(), M.beam, V(ax, Y + y, az), V(bx, Y + y, bz), 0.09, 0.07);
    const m = Math.ceil(L / 0.7); for (let i = 0; i <= m; i++) colliders.push({ x: ax + (bx - ax) * i / m, z: az + (bz - az) * i / m, r: 0.3 });
  };
  /** 戶外木桌與兩條長凳（F 的 x 軸是桌子長邊）。 */
  const picnic = (F) => {
    put(M.door, boxG(1.8, 0.08, 0.8, 0.77, 0.38), at(F, 0, 0.78, 0));
    for (const s of [-1, 1]) {
      put(M.beam, boxG(0.1, 0.74, 0.7), at(F, s * 0.7, 0.37, 0));
      put(M.door, boxG(1.7, 0.07, 0.3, 0.77, 0.38), at(F, 0, 0.45, s * 0.72));
      for (const k of [-1, 1]) put(M.beam, boxG(0.08, 0.42, 0.26), at(F, k * 0.65, 0.21, s * 0.72));
    }
    const [x, z] = P(F, 0, 0); colliders.push({ x, z, r: 1.05 });
  };
  const hayBale = (x, z, ry = 0, y0 = 0) => {
    put(X.hay, new THREE.CylinderGeometry(0.55, 0.55, 1.1, 14).rotateZ(PI / 2), T(x, Y + y0 + 0.55, z, ry));
    if (!y0) colliders.push({ x, z, r: 0.75 });
  };
  /** 市集攤位：四柱、斜布棚、櫃台與一盤盤貨（goods：材質清單）。正面朝 F 的 +z。 */
  const stall = (x, z, ry, cloth, goods) => {
    const F = T(x, Y, z, ry), w = 2.6, d = 1.5;
    for (const sx of [-1, 1]) for (const [sz, h] of [[-1, 2.6], [1, 2.2]]) beam(F, M.beam, V(sx * w / 2, 0, sz * d / 2), V(sx * w / 2, h, sz * d / 2), 0.12);
    const g = new THREE.PlaneGeometry(w + 0.5, d + 0.7, 6, 2); g.rotateX(-PI / 2 + 0.26);
    put(cloth, g, at(F, 0, 2.48, 0.05));
    for (let k = 0; k < 6; k++) put(cloth, new THREE.PlaneGeometry(0.5, 0.26), at(F, -w / 2 + 0.1 + k * 0.52, 2.05, d / 2 + 0.38, 0, 0.05, 0));
    put(M.door, boxG(w, 0.9, 0.7, 0.77, 0.38), at(F, 0, 0.45, d / 2 - 0.35));
    put(M.beam, boxG(w + 0.1, 0.06, 0.8), at(F, 0, 0.93, d / 2 - 0.35));
    goods.forEach((gm, i) => {
      const cx = -w / 2 + 0.45 + i * ((w - 0.9) / Math.max(1, goods.length - 1));
      put(M.beam, boxG(0.6, 0.12, 0.5), at(F, cx, 1.02, d / 2 - 0.35));
      for (let k = 0; k < 7; k++) {
        const geo = gm === X.loaf ? new THREE.CapsuleGeometry(0.06, 0.16, 3, 6).rotateZ(PI / 2) : gm === X.fish ? new THREE.ConeGeometry(0.05, 0.3, 5).rotateZ(PI / 2) : new THREE.SphereGeometry(0.075, 7, 5);
        put(gm, geo, at(F, cx + (k % 4 - 1.5) * 0.13, 1.14 + Math.floor(k / 4) * 0.07, d / 2 - 0.35 + (k % 2 - 0.5) * 0.18, rand() * 3));
      }
    });
    crate(...P(F, w / 2 + 0.5, -0.2), 0.6, rand());
    const [cx, cz] = P(F, 0, 0); colliders.push({ x: cx, z: cz, r: 1.25 });
    return F;
  };
  /** 吊在牆上的公會垂旗（F 的正面 z=zf）。 */
  const hangBanner = (F, x, y, zf, w = 1.1, h = 2.2) => {
    const g = new THREE.PlaneGeometry(w, h, 1, 6);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.04 * Math.sin(p.getY(i) * 3 + x));
    g.computeVertexNormals();
    put(banner, g, at(F, x, y - h / 2, zf + 0.12));
    beam(F, M.iron, V(x - w / 2 - 0.12, y + 0.05, zf + 0.14), V(x + w / 2 + 0.12, y + 0.05, zf + 0.14), 0.05);
  };
  const shopHouse = (x, z, ry, o, extras) => {
    const F = T(x, Y, z, ry);
    const H = house(F, { lit: 0.75, ...o });
    extras && extras(F, H);
    return F;
  };

  // ================= 街道：西街、東街、南大道、廣場兩側的橫巷、狼燈亭兩側的小巷 =================
  strip(-37, 189, 4, 86); strip(37, 189, 4, 86);
  strip(-24.5, 180.5, 3.6, 21, E); strip(23, 180.5, 3.6, 24, E);
  strip(-25.5, 210, 4, 27, E); strip(33.5, 210, 4, 43, E);
  strip(-8.6, 196, 2.8, 24); strip(8.6, 196, 2.8, 24);
  for (const [x, z] of [[-40, 150], [-40, 166], [-40, 184], [-40, 200], [-40, 218], [-40, 232],
    [34.6, 150], [34.6, 166], [34.6, 197], [34.6, 216], [34.6, 232],
    [-14, 212.4], [14, 211.6], [-28, 207.6], [28, 207.6], [50, 207.6], [-13, 182], [13, 186]]) lampPost(x, z);

  // ================= 西側工匠街（正面朝東） =================
  // 黑鋼甲冑（裝備店）：店門口的兩具甲冑架與盾牌
  shopHouse(-47, 154, E, { w: 10, d: 8, h1: 3.6, h2: 2.8, doorX: 1.8, chim: [-1], sign: 'armor', lit: 0.9 }, (F) => {
    for (const sx of [-3.2, -1.2]) {
      const A = at(F, sx, 0, 5.3);
      put(M.beam, boxG(0.5, 0.1, 0.5), at(A, 0, 0.05, 0));
      put(M.beam, boxG(0.08, 1.3, 0.08), at(A, 0, 0.7, 0));
      put(M.iron, new THREE.CylinderGeometry(0.28, 0.22, 0.62, 8), at(A, 0, 1.38, 0));
      for (const s of [-1, 1]) put(M.iron, new THREE.SphereGeometry(0.15, 8, 6), at(A, s * 0.3, 1.62, 0));
      put(M.iron, new THREE.SphereGeometry(0.16, 10, 8, 0, PI * 2, 0, PI * 0.6), at(A, 0, 1.78, 0));
      put(M.rust, boxG(0.04, 0.3, 0.12), at(A, 0, 1.86, 0.08));
      const [x, z] = P(A, 0, 0); colliders.push({ x, z, r: 0.45 });
    }
    const S = at(F, 3.6, 2.2, 4.05);
    put(M.iron, new THREE.CylinderGeometry(0.5, 0.5, 0.06, 16).rotateX(PI / 2), S);
    put(M.rust, new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10).rotateX(PI / 2), at(S, 0, 0, 0.03));
  });
  // 鞣皮坊：前院的晾皮架與鞣皮缸
  shopHouse(-48.5, 172, E, { w: 9, d: 7, h1: 3.2, h2: 0, doorX: -1.5, chim: [1], sign: 'tannery' }, (F) => {
    for (const z of [-3, 1.8]) {
      const R = at(F, z, 0, 5.3, E);
      for (const s of [-1, 1]) beam(R, M.beam, V(0, 0, s * 0.9), V(0, 2.1, s * 0.9), 0.12);
      beam(R, M.beam, V(0, 2.0, -1.0), V(0, 2.0, 1.0), 0.1);
      for (const s of [-0.45, 0.45]) put(M.pelt, new THREE.PlaneGeometry(0.75, 1.3, 2, 3), at(R, 0.04, 1.3, s, E));
      const [x, z2] = P(R, 0, 0); colliders.push({ x, z: z2, r: 0.9 });
    }
    for (const z of [-0.6, 4.1]) {
      const [x, zz] = P(F, z, 4.9);
      put(M.beam, new THREE.CylinderGeometry(0.55, 0.5, 0.7, 14, 1, true), T(x, Y + 0.35, zz));
      put(M.iron, new THREE.TorusGeometry(0.55, 0.03, 5, 18).rotateX(PI / 2), T(x, Y + 0.68, zz));
      put(X.vat, new THREE.CircleGeometry(0.52, 14).rotateX(-PI / 2), T(x, Y + 0.6, zz));
      colliders.push({ x, z: zz, r: 0.7 });
    }
  });
  // 木工坊：原木堆、鋸台、刨花
  shopHouse(-47, 189, E, { w: 10, d: 8, h1: 3.4, h2: 2.4, doorX: 2.2, chim: [1], sign: 'carpenter' }, (F) => {
    const L = at(F, -2.6, 0, 5.0);
    const log = new THREE.CylinderGeometry(0.16, 0.18, 3.2, 8).rotateZ(E);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4 - r; k++) put(M.bark, log, at(L, 0, 0.18 + r * 0.31, (k - (3 - r) / 2) * 0.36));
    for (const x of [-1, 0, 1]) { const [wx, wz] = P(L, x, 0); colliders.push({ x: wx, z: wz, r: 0.75 }); }
    const S = at(F, 3.9, 0, 5.2);
    for (const s of [-1, 1]) for (const k of [-1, 1]) beam(S, M.beam, V(s * 0.5, 0, k * 0.25), V(s * 0.45, 0.75, 0), 0.07);
    put(M.plank, boxG(2.2, 0.08, 0.3), at(S, 0.2, 0.8, 0));
    put(M.iron, boxG(0.6, 0.12, 0.01), at(S, 0.5, 0.92, 0.05, 0, 0, -0.3));
    { const [x, z] = P(S, 0, 0); colliders.push({ x, z, r: 0.8 }); }
  });
  // 倉庫：高石牆、大門、門口的貨箱
  shopHouse(-47.5, 207, E, { w: 12, d: 9, h1: 5.0, h2: 0, pitch: 0.55, doorX: 0, chim: [], sign: 'store', lit: 0.3 }, (F) => {
    for (const [x, z, s] of [[-4.2, 5.2, 0.8], [-4.2, 6.1, 0.7], [-3.3, 5.3, 0.75], [4.0, 5.3, 0.8], [3.9, 5.3, 0.65]]) { const [wx, wz] = P(F, x, z); crate(wx, wz, s, rand() * 0.3); }
    { const [wx, wz] = P(F, -4.2, 5.2); crate(wx, wz, 0.6, 0.2, 0.8); }
    for (const z of [2.6, -2.6]) { const [x, zz] = P(F, z, 5.2); barrel(x, zz, 0.9); }
  });
  // 馬廄：開放式棚、乾草、飼料槽、圍欄
  {
    const F = T(-49, Y, 225, E), w = 12, d = 6, h = 3.2;
    put(M.wall, boxG(w, h, 0.5), at(F, 0, h / 2, -d / 2));
    for (const s of [-1, 1]) put(M.plank, boxG(0.25, h, d, 0.77, 0.38), at(F, s * w / 2, h / 2, 0));
    for (const x of [-w / 2, -2, 2, w / 2]) beam(F, M.beam, V(x, 0, d / 2), V(x, h, d / 2), 0.26);
    for (const x of [-2, 2]) put(M.plank, boxG(0.12, 1.4, d - 0.6, 0.77, 0.38), at(F, x, 0.7, -0.3));
    beam(F, M.beam, V(-w / 2, h, d / 2), V(w / 2, h, d / 2), 0.3);
    K.roof(F, w, d, h, 0.48, 0.6);
    put(M.plank, boxG(w - 0.3, 0.06, d - 0.4, 0.77, 0.38), at(F, 0, 0.03, 0));
    for (const [x, z, y] of [[-4.4, -1.8, 0], [-4.4, -0.6, 0], [-4.4, -1.2, 1.1], [0, -1.8, 0], [4.3, -1.5, 0]]) { const [wx, wz] = P(F, x, z); hayBale(wx, wz, E + 0.1, y); }
    put(M.beam, boxG(2.6, 0.5, 0.6), at(F, 0, 0.45, 3.9)); put(X.vat, boxG(2.4, 0.02, 0.45), at(F, 0, 0.66, 3.9));
    { const [x, z] = P(F, 0, 3.9); colliders.push({ x, z, r: 1.0 }); }
    boxCollider(F, w + 0.4, 0.8, 0, -d / 2);
    for (const s of [-1, 1]) boxCollider(F, 0.6, d, s * w / 2, 0);
    const sg = at(F, -w / 2 + 0.8, h - 0.5, d / 2 + 0.2); put(signMat('stable'), boxG(1.3, 0.62, 0.06), sg);
    spot('stable', F, 0, 2.2, 0);
    const [ax, az] = P(F, -w / 2, d / 2 + 4.4), [bx, bz] = P(F, w / 2, d / 2 + 4.4);
    const [cx0, cz0] = P(F, -w / 2, d / 2 + 0.3), [cx1, cz1] = P(F, w / 2, d / 2 + 0.3);
    fence(ax, az, bx - 0.01, bz); fence(cx0, cz0, ax, az); fence(cx1, cz1, bx, bz);    // 前面的放牧圍欄
  }

  // ================= 東側市場街（正面朝西） =================
  // 炭火亭（餐館）：兩層樓、戶外桌、門口的炭爐
  shopHouse(47, 154, W, { w: 12, d: 9, h1: 3.6, h2: 3.0, doorX: 0, chim: [-1, 1], sign: 'food', lit: 1 }, (F) => {
    for (const x of [-3.9, 3.9]) picnic(at(F, x, 0, 6.6));
    const G = at(F, 2.0, 0, 5.2);
    put(M.wall, new THREE.CylinderGeometry(0.45, 0.5, 0.8, 10), at(G, 0, 0.4, 0));
    put(M.iron, boxG(0.8, 0.04, 0.5), at(G, 0, 0.84, 0));
    put(M.lamp, boxG(0.6, 0.06, 0.35), at(G, 0, 0.8, 0));
    for (let k = 0; k < 3; k++) put(X.loaf, new THREE.CapsuleGeometry(0.05, 0.22, 3, 6).rotateZ(E), at(G, -0.2 + k * 0.2, 0.9, 0));
    out.smoke.push({ p: toWorld(G, 0, 1.1, 0), rate: 0.6 });
    const [x, z] = P(G, 0, 0); colliders.push({ x, z, r: 0.6 });
    spot('cook', F, 2.0, 5.9, PI);
  });
  // 麵包坊：屋旁的圓頂石窯
  shopHouse(46, 171, W, { w: 8, d: 7, h1: 3.2, h2: 2.4, doorX: 1.2, chim: [1], sign: 'bread', lit: 0.9 }, (F) => {
    const O = at(F, -5.6, 0, 1.0);
    put(M.wall, new THREE.SphereGeometry(1.15, 14, 8, 0, PI * 2, 0, PI / 2), at(O, 0, 0.5, 0));
    put(M.quoin, new THREE.CylinderGeometry(1.3, 1.35, 0.5, 14), at(O, 0, 0.25, 0));
    put(M.slit, new THREE.CircleGeometry(0.38, 10, 0, PI), at(O, 0, 0.5, 1.13));
    put(M.lamp, new THREE.CircleGeometry(0.3, 10, 0, PI), at(O, 0, 0.52, 1.1));
    chimney(O, 0, -0.6, 2.4, 0.45, 1.2);
    const [x, z] = P(O, 0, 0); colliders.push({ x, z, r: 1.5 });
    woodpile(at(F, -2.6, 0, 4.2), 10);
  });
  // 藥草舖：門口的晾草架
  shopHouse(46, 187, W, { w: 8, d: 7, h1: 3.1, h2: 2.3, doorX: -1.4, chim: [], sign: 'herb', lit: 0.8 }, (F) => {
    const R = at(F, 1.9, 0, 4.4);
    for (const s of [-1, 1]) beam(R, M.beam, V(s * 1.2, 0, 0), V(s * 1.2, 2.2, 0), 0.1);
    for (const y of [1.6, 2.1]) {
      beam(R, M.beam, V(-1.3, y, 0), V(1.3, y, 0), 0.06);
      for (let k = 0; k < 7; k++) put(k % 3 ? X.green : X.purple, new THREE.ConeGeometry(0.09, 0.42, 6).rotateX(PI), at(R, -1.0 + k * 0.33, y - 0.25, 0));
    }
    const [x, z] = P(R, 0, 0); colliders.push({ x, z, r: 0.7 });
    for (const xx of [-3.2, -2.5]) { const [wx, wz] = P(F, xx, 4.2); put(M.beam, new THREE.CylinderGeometry(0.22, 0.18, 0.4, 10), T(wx, Y + 0.2, wz)); put(X.green, new THREE.SphereGeometry(0.28, 8, 6), T(wx, Y + 0.5, wz)); colliders.push({ x: wx, z: wz, r: 0.35 }); }
  });
  // 裁縫屋：屋旁的曬布繩
  shopHouse(46, 201, W, { w: 8, d: 7, h1: 3.1, h2: 2.4, doorX: 1.0, chim: [-1], sign: 'tailor', lit: 0.8 }, (F) => {
    const a = toWorld(F, -5, 0, 2.5), b = toWorld(F, -5, 0, -2.5);
    for (const p of [a, b]) { put(M.beam, boxG(0.12, 2.3, 0.12), T(p.x, Y + 1.15, p.z)); colliders.push({ x: p.x, z: p.z, r: 0.3 }); }
    beam(new THREE.Matrix4(), M.iron, V(a.x, Y + 2.15, a.z), V(b.x, Y + 2.15, b.z), 0.015);
    [X.clothBlue, X.clothRed, X.clothCream, X.clothGreen].forEach((m, k) => {
      const t = 0.15 + k * 0.22, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      const g = new THREE.PlaneGeometry(0.9, 1.1, 2, 4); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.05 * Math.sin(p.getY(i) * 4 + k));
      put(m, g, T(x, Y + 1.6, z, Math.atan2(b.x - a.x, b.z - a.z) + E));
    });
  });
  // 市集攤位（廣場東南的橫巷兩側）
  stall(16, 176.6, 0, X.clothRed, [X.red, X.green, X.orange]);
  stall(20.6, 176.6, 0, X.clothCream, [X.loaf, X.loaf]);
  stall(18, 183.8, PI, X.clothBlue, [X.fish, X.fish, X.green]);
  stall(22.6, 183.8, PI, X.clothGreen, [X.purple, X.orange, X.red]);
  { const [x, z] = [26.4, 183.9]; barrel(x, z, 0.9); crate(25.6, 176.9, 0.7, 0.4); }

  // ================= 南側：鐵爪聯隊本部與公會廣場 =================
  {
    const cx = 0, cz = 214;
    const disc = new THREE.CircleGeometry(9, 48); disc.rotateX(-PI / 2);
    { const uv = disc.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 7.5, uv.getY(i) * 7.5); }
    put(M.cobble, disc, T(cx, Y + 0.03, cz));
    for (let k = 0; k < 56; k++) { const a = k / 56 * PI * 2; put(M.kerb, boxG(1.05, 0.22, 0.32), T(cx + Math.cos(a) * 9.1, Y + 0.05, cz + Math.sin(a) * 9.1, -a + E)); }
    // 廣場中央的「狼牙碑」：八角石台上三根向內彎的黑岩獠牙，中間一圈鐵箍與聯隊垂旗
    const F = T(cx, Y, cz);
    [[2.0, 2.1, 0.4], [1.5, 1.6, 0.4]].reduce((y, [r1, r2, h]) => { put(M.quoin, new THREE.CylinderGeometry(r1, r2, h, 8), at(F, 0, y + h / 2, 0, PI / 8)); return y + h; }, 0);
    for (let k = 0; k < 3; k++) {
      const a = k / 3 * PI * 2 + PI / 2, r = 0.62;
      const g = new THREE.ConeGeometry(0.42, 4.2, 9, 6); g.translate(0, 2.1, 0);
      const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 4.2; p.setZ(i, p.getZ(i) + y * y * 0.5); }
      g.computeVertexNormals();
      put(M.wall, g, at(F, Math.cos(a) * r, 0.8, Math.sin(a) * r, -a + W));
    }
    put(M.iron, new THREE.TorusGeometry(0.95, 0.08, 6, 24).rotateX(PI / 2), at(F, 0, 2.0, 0));
    for (let k = 0; k < 3; k++) { const a = k / 3 * PI * 2 + PI / 6; hangBanner(at(F, Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05, -a + E), 0, 1.95, -0.1, 0.5, 0.95); }
    colliders.push({ x: cx, z: cz, r: 2.2 });
    for (const a of [0.5, 2.6, 3.7, 5.8]) picnic(T(cx + Math.cos(a) * 6.6, Y, cz + Math.sin(a) * 6.6, -a + E));
  }
  buildHQ(K, { X, hangBanner, P, banner });
  // 訓練場（本部東側）：圍欄、稻草假人、箭靶、武器架
  {
    const x0 = 14.5, x1 = 23.5, z0 = 215, z1 = 233.5;
    fence(x0, z0, x0 + 3.5, z0); fence(x1 - 3.5, z0, x1, z0); fence(x1, z0, x1, z1); fence(x0, z0, x0, z1);
    const dirt = new THREE.PlaneGeometry(x1 - x0 - 0.4, z1 - z0 - 0.4); dirt.rotateX(-PI / 2);
    put(X.dirt, dirt, T((x0 + x1) / 2, Y + 0.02, (z0 + z1) / 2));
    for (const [x, z] of [[17, 220], [21, 220], [17, 226], [21, 226]]) {
      const F = T(x, Y, z, PI + (rand() - 0.5) * 0.4);
      put(M.beam, boxG(0.12, 1.9, 0.12), at(F, 0, 0.95, 0));
      put(X.straw, new THREE.CylinderGeometry(0.28, 0.24, 0.85, 10), at(F, 0, 1.25, 0));
      put(X.straw, new THREE.SphereGeometry(0.2, 10, 8), at(F, 0, 1.9, 0));
      beam(F, M.beam, V(-0.6, 1.45, 0), V(0.6, 1.45, 0), 0.07);
      put(M.cloth, boxG(0.5, 0.3, 0.6), at(F, 0, 1.35, 0));
      colliders.push({ x, z, r: 0.45 });
    }
    {
      const F = T(19, Y, 231.5, PI);
      for (const s of [-1, 1]) beam(F, M.beam, V(s * 0.5, 0, -0.3), V(s * 0.2, 1.8, 0), 0.08);
      put(X.target, new THREE.CylinderGeometry(0.8, 0.8, 0.18, 20).rotateX(E), at(F, 0, 1.4, 0.08));
      for (const [r, m] of [[0.6, X.ring], [0.4, X.target], [0.2, X.ring]]) put(m, new THREE.CircleGeometry(r, 18), at(F, 0, 1.4, 0.175 + (0.6 - r) * 0.01));
      colliders.push({ x: 19, z: 231.5, r: 0.8 });
    }
    {
      const F = T(22.8, Y, 228, W);
      for (const s of [-1, 1]) beam(F, M.beam, V(s * 1.1, 0, 0), V(s * 1.1, 1.7, 0), 0.1);
      for (const y of [0.4, 1.5]) beam(F, M.beam, V(-1.2, y, 0), V(1.2, y, 0), 0.08);
      for (let k = 0; k < 5; k++) { beam(F, k % 2 ? M.iron : M.beam, V(-0.85 + k * 0.42, 0.25, 0.08), V(-0.85 + k * 0.42, 1.85, 0.06), 0.05); }
      colliders.push({ x: 22.8, z: 228, r: 1.0 });
    }
    spot('training', T(19, Y, 223), 0, 0, 0);
  }

  // ================= 南側：風信禮拜堂、浴場 =================
  {
    const F = T(-19, Y, 226, PI);
    const H = house(F, { w: 8, d: 12, h1: 4.6, h2: 0, pitch: 0.95, doorX: 0, chim: [], lit: 0.9 });
    // 正面上方的小鐘塔
    const bz = 0, by = H.ridgeY - 0.4;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) beam(F, M.beam, V(sx * 0.7, by, bz + sz * 0.7), V(sx * 0.7, by + 1.7, bz + sz * 0.7), 0.16);
    put(M.wall, boxG(1.7, 0.6, 1.7), at(F, 0, by, bz));
    put(M.roof, new THREE.ConeGeometry(1.35, 1.8, 4).rotateY(PI / 4), at(F, 0, by + 2.55, bz));
    put(M.iron, new THREE.ConeGeometry(0.05, 0.9, 6), at(F, 0, by + 3.7, bz));
    put(M.bronze, new THREE.CylinderGeometry(0.22, 0.42, 0.6, 14, 1, true), at(F, 0, by + 1.05, bz));
    // 正面圓窗
    put(M.quoin, new THREE.TorusGeometry(0.55, 0.12, 6, 20), at(F, 0, 3.95, 6.06));
    put(M.glass, new THREE.CircleGeometry(0.54, 20), at(F, 0, 3.95, 6.03));
  }
  shopHouse(30, 225, PI, { w: 9, d: 9, h1: 3.4, h2: 0, pitch: 0.6, doorX: 1.5, chim: [-1, 1], sign: 'bath', lit: 0.9 }, (F) => {
    for (const x of [-2.6, 2.6]) out.smoke.push({ p: toWorld(F, x, 4.9, -1.5), rate: 0.4 });
    for (const x of [-3.2, -2.4]) { const [wx, wz] = P(F, x, 5.3); barrel(wx, wz, 0.8); }
  });

  // ================= 新民宅 =================
  const homes = [
    [-28, 148, E, 6.5, 6, 2.4, [1]], [26, 147.5, W, 6, 6, 0, [-1]],
    [-22, 202, 0, 7, 5, 2.4, [1]], [22, 202, 0, 7, 5, 0, [-1]],
    [-31, 217, E, 7, 6, 2.5, [1]], [-31, 229, E, 7, 6, 0, [-1]],
    [47, 219, W, 7, 7, 2.6, [1]], [47, 230, W, 7, 7, 0, [1]]
  ];
  for (const [x, z, ry, w, d, h2, chim] of homes) {
    const F = T(x, Y, z, ry);
    house(F, { w, d, h1: 3.0 + rand() * 0.4, h2, pitch: 0.66 + rand() * 0.18, doorX: (rand() - 0.5) * (w - 3), chim, lit: 0.6, upperStone: h2 > 0 && rand() < 0.3 });
    if (rand() < 0.7) barrel(...P(F, w / 2 - 0.6, d / 2 + 0.8), 0.85);
    if (rand() < 0.6) crate(...P(F, -w / 2 + 0.7, d / 2 + 0.8), 0.7, rand());
  }
  // 南大道西段的水井
  {
    const [wx, wz] = [-24, 213.8];
    put(M.wall, new THREE.CylinderGeometry(1.0, 1.05, 0.9, 16, 1, true), T(wx, Y + 0.45, wz));
    put(M.quoin, new THREE.TorusGeometry(0.92, 0.14, 5, 18).rotateX(E), T(wx, Y + 0.9, wz));
    put(M.water, new THREE.CircleGeometry(0.85, 16).rotateX(-E), T(wx, Y + 0.5, wz));
    for (const s of [-1, 1]) beam(new THREE.Matrix4(), M.beam, V(wx + s, Y + 0.5, wz), V(wx + s, Y + 2.4, wz), 0.14);
    beam(new THREE.Matrix4(), M.beam, V(wx - 1.2, Y + 2.2, wz), V(wx + 1.2, Y + 2.2, wz), 0.12);
    colliders.push({ x: wx, z: wz, r: 1.4 });
  }
  return out;
}

// ================= 鐵爪聯隊本部（兩層、可進入） =================
// 一樓：櫃台（接待員米拉）、討伐公告板、圓桌（玩家）、壁爐、狼牙展示台、武器架、吊燈；沿後牆的木樓梯上二樓。
// 二樓：公會長（葛雷）辦公室——辦公桌、陣形地圖桌、書架、狼王頭顱獎盃、垂旗；正面的門通往門廊上方的陽台。
// 兩層同一塊平面：heightAt 依玩家目前所在樓層（storey.level：1／'stairs'／2）回傳地板高度；
// 只屬於某一層的碰撞（家具、樓梯扶手、陽台欄杆）由 hq.js 每幀依樓層開關。
function buildHQ(K, { X, hangBanner }) {
  const { THREE, scene, Y, M, put, T, at, V, boxG, beam, toWorld, spot, roof, chimney, windowAt, wallLantern, signMat, colliders, boxes, uTime, out } = K;
  const PI = Math.PI;
  const OX = 0, OZ = 227.5, RY = PI;
  const F = T(OX, Y, OZ, RY);
  const w = 18, d = 10, TW = 0.45, ix = w / 2 - TW, iz = d / 2 - TW, zf = d / 2;
  const h1 = 4.4, yT1 = 0.35 + h1, FY1 = 0.05, FY2 = yT1 + 0.2, yT2 = FY2 + 3.4;
  const GAP = 1.6, DH = 2.62, BG = 1.4, BH = 2.5;
  const SX0 = -8.4, SX1 = -1.2, SZ = -3.25, NSTEP = 12;      // 樓梯：沿後牆、由 SX0（底）往 SX1（頂）爬
  const fz = 1.5, bz = 0.9;                                   // 壁爐（東牆）與公告板（西牆）的中心
  const fur = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 1 });
  const book = [0x6a2a22, 0x2f4a5e, 0x4a5a32, 0x6e5a3a, 0x3a2e48].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  const seg = (mat, x0, x1, z0, z1, y0, y1, su = 1) => put(mat, boxG(x1 - x0, y1 - y0, z1 - z0, su), at(F, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  const L1 = [], L2 = [];
  const wBox = (x0, x1, z0, z1, pad) => { const a = toWorld(F, x0, 0, z0), b = toWorld(F, x1, 0, z1); return { x0: Math.min(a.x, b.x) - pad, x1: Math.max(a.x, b.x) + pad, z0: Math.min(a.z, b.z) - pad, z1: Math.max(a.z, b.z) + pad }; };
  const wall = (x0, x1, z0, z1) => boxes.push(wBox(x0, x1, z0, z1, 0.2));
  const lvBox = (lv, x0, x1, z0, z1, pad = 0.2) => { const b = { ...wBox(x0, x1, z0, z1, pad), off: lv !== 1 }; boxes.push(b); (lv === 1 ? L1 : L2).push(b); return b; };
  const lvCirc = (lv, x, z, r) => { const p = toWorld(F, x, 0, z); const c = { x: p.x, z: p.z, r: lv === 1 ? r : 0, r0: r }; colliders.push(c); (lv === 1 ? L1 : L2).push(c); return c; };
  const band = (y, h, o) => {
    for (const s of [-1, 1]) { put(M.quoin, boxG(w + 2 * o, h, o), at(F, 0, y, s * (d / 2 + o / 2))); put(M.quoin, boxG(o, h, d), at(F, s * (w / 2 + o / 2), y, 0)); }
  };

  // ---------------- 外殼：基座、一樓牆（門洞）、二樓牆（陽台門洞）、角石、腰線、屋頂 ----------------
  const XO = w / 2 + 0.25, ZO = d / 2 + 0.25, g0 = -GAP / 2, g1 = GAP / 2, b0 = -BG / 2, b1 = BG / 2;
  for (const [x0, x1, z0, z1] of [[-XO, XO, -ZO, -iz], [-XO, -ix, -iz, iz], [ix, XO, -iz, iz], [-XO, g0, iz, ZO], [g1, XO, iz, ZO]]) seg(M.wall, x0, x1, z0, z1, -0.35, 0.35);
  for (const [x0, x1, z0, z1] of [[-w / 2, w / 2, -d / 2, -iz], [-w / 2, -ix, -iz, iz], [ix, w / 2, -iz, iz], [-w / 2, g0, iz, d / 2], [g1, w / 2, iz, d / 2]]) seg(M.wall, x0, x1, z0, z1, 0.35, yT1);
  seg(M.wall, g0, g1, iz, d / 2, DH, yT1);
  for (const [x0, x1, z0, z1] of [[-w / 2, w / 2, -d / 2, -iz], [-w / 2, -ix, -iz, iz], [ix, w / 2, -iz, iz], [-w / 2, b0, iz, d / 2], [b1, w / 2, iz, d / 2]]) seg(M.wall, x0, x1, z0, z1, yT1, yT2);
  seg(M.wall, b0, b1, iz, d / 2, FY2 + BH, yT2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0, y = 0.6; y < yT2 - 0.2; y += 0.44, k++) {
    const a = k % 2 ? 0.42 : 0.66, b = k % 2 ? 0.66 : 0.42;
    put(M.quoin, boxG(a, 0.4, b), at(F, sx * (w / 2 - a / 2 + 0.04), y, sz * (d / 2 - b / 2 + 0.04)));
  }
  band(yT1 + 0.1, 0.24, 0.12); band(yT2 + 0.05, 0.22, 0.12);
  const ridgeY = roof(F, w, d, yT2 + 0.1, 0.62, 0.55);
  wall(-XO, XO, -ZO, -iz); wall(-XO, -ix, -iz, iz); wall(ix, XO, -iz, iz); wall(-XO, g0, iz, ZO); wall(g1, XO, iz, ZO);

  // ---------------- 地板、二樓樓板（留樓梯井）、天花與橫樑、護牆板 ----------------
  seg(M.plank, -ix, ix, -iz, iz, -0.05, FY1);
  seg(M.plank, g0, g1, iz, ZO, -0.05, FY1);
  seg(M.plank, -ix, ix, SZ, iz, yT1, FY2); seg(M.plank, SX1, ix, -iz, SZ, yT1, FY2);
  seg(M.plank, b0, b1, iz, d / 2 + 0.02, yT1, FY2);
  for (const z of [-2.0, -0.3, 1.4, 3.1]) seg(M.beam, -ix, ix, z - 0.13, z + 0.13, yT1 - 0.32, yT1);
  seg(M.beam, -ix, SX1, SZ - 0.1, SZ + 0.1, yT1 - 0.32, FY2);                               // 樓梯井邊的托樑
  seg(M.plank, -ix, ix, -iz, iz, yT2 - 0.12, yT2 - 0.08);
  for (let x = -ix + 0.9; x < ix; x += 1.8) seg(M.beam, x - 0.11, x + 0.11, -iz, iz, yT2 - 0.36, yT2 - 0.12);
  for (const [y0, gg0, gg1] of [[FY1, g0, g1], [FY2, b0, b1]]) {
    for (const [x0, x1, z0, z1] of [[-ix, ix, -iz, -iz + 0.04], [-ix, -ix + 0.04, -iz, iz], [ix - 0.04, ix, -iz, iz], [-ix, gg0, iz - 0.04, iz], [gg1, ix, iz - 0.04, iz]]) seg(M.plank, x0, x1, z0, z1, y0, y0 + 1.0, 1);
    for (const [x0, x1, z0, z1] of [[-ix, ix, -iz, -iz + 0.07], [-ix, -ix + 0.07, -iz, iz], [ix - 0.07, ix, -iz, iz], [-ix, gg0, iz - 0.07, iz], [gg1, ix, iz - 0.07, iz]]) seg(M.beam, x0, x1, z0, z1, y0 + 0.98, y0 + 1.06);
  }

  // ---------------- 窗：外側（windowAt）＋室內的透光窗格 ----------------
  const inWin = (x, y, z, ry) => {
    const G = at(F, x, y, z, ry);
    put(M.pane, new THREE.PlaneGeometry(0.86, 1.1), G);
    for (const s of [-1, 1]) { put(M.beam, boxG(1.04, 0.12, 0.1), at(G, 0, s * 0.6, 0.03)); put(M.beam, boxG(0.12, 1.3, 0.1), at(G, s * 0.49, 0, 0.03)); }
    put(M.beam, boxG(0.05, 1.1, 0.04), at(G, 0, 0, 0.02)); put(M.beam, boxG(1.1, 0.06, 0.22), at(G, 0, -0.62, 0.1));
  };
  const y1w = 0.35 + h1 * 0.5, y2w = FY2 + 1.55;
  for (const x of [-7.2, -4.8, 4.8, 7.2]) { windowAt(F, x, y1w, d / 2 + 0.02, 0, true); inWin(x, y1w, iz - 0.01, PI); }
  for (const x of [-7.6, -2.4, 2.4, 7.6]) { windowAt(F, x, y2w, d / 2 + 0.02, 0, true); inWin(x, y2w, iz - 0.01, PI); }
  for (const x of [2.2, 4.6, 7.0]) { windowAt(F, x, y1w, -d / 2 - 0.02, PI, true, false); }
  for (const x of [-6.6, -3.6]) { windowAt(F, x, y2w, -d / 2 - 0.02, PI, true, false); inWin(x, y2w, -iz + 0.01, 0); }
  for (const [z, y] of [[-2.6, y1w], [3.6, y2w]]) { windowAt(F, w / 2 + 0.02, y, z, PI / 2, true, false); inWin(ix - 0.01, y, z, -PI / 2); }

  // ---------------- 一樓門（左鉸鏈、向內開）與門外 ----------------
  let door;
  {
    for (const s of [-1, 1]) put(M.beam, boxG(0.22, DH + 0.1, 0.26, 1.6, 0.4), at(F, s * (GAP / 2 + 0.1), (DH + 0.1) / 2, zf + 0.06));
    put(M.beam, boxG(GAP + 0.66, 0.28, 0.3), at(F, 0, DH + 0.12, zf + 0.07));
    const hinge = new THREE.Group(); at(F, -GAP / 2 + 0.03, 0.05, iz + TW * 0.45).decompose(hinge.position, hinge.quaternion, hinge.scale);
    const leaf = new THREE.Group(); hinge.add(leaf);
    const LW = GAP - 0.06, LH = DH - 0.08;
    const slab = new THREE.Mesh(boxG(LW, LH, 0.08, 0.77, 0.38), M.door); slab.position.set(LW / 2, LH / 2, 0); leaf.add(slab);
    for (const yy of [0.45, LH - 0.45, LH / 2]) for (const sz of [-1, 1]) { const b = new THREE.Mesh(boxG(LW * 0.86, 0.07, 0.02), M.iron); b.position.set(LW * 0.45, yy, sz * 0.05); leaf.add(b); }
    for (const sz of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 12), M.iron); r.position.set(LW - 0.22, LH * 0.47, sz * 0.07); leaf.add(r); }
    leaf.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    scene.add(hinge);
    const col = { ...wBox(-GAP / 2, GAP / 2, iz - 0.05, d / 2 + 0.05, 0), off: false };
    col.z0 -= 0.15; col.z1 += 0.15; boxes.push(col);
    door = { leaf, col, pos: toWorld(F, 0, 1.2, zf), outside: toWorld(F, 0, 0, zf + 3.6), inside: toWorld(F, 0, 0, iz - 1.2) };
    for (const s of [-1, 1]) wallLantern(F, s * 1.35, 2.35, zf);
    const G = at(F, -1.95, 2.55, zf + 0.95, PI / 2);
    put(signMat('hq'), boxG(1.3, 0.62, 0.06), G);
    beam(F, M.iron, V(-1.95, 3.0, zf - 0.05), V(-1.95, 3.0, zf + 1.35), 0.06);
  }

  // ---------------- 門廊、陽台（二樓）、台階、垂旗 ----------------
  for (let k = 0; k < 3; k++) put(M.quoin, boxG(6.4 - k * 0.6, 0.18, 1.2 - k * 0.35), at(F, 0, 0.09 + k * 0.18, zf + 2.95 - k * 0.35));
  for (const s of [-1, 1]) {
    put(M.quoin, boxG(0.6, 0.3, 0.6), at(F, s * 2.6, 0.15, zf + 2.0));
    put(M.wall, new THREE.CylinderGeometry(0.26, 0.3, FY2 - 0.62, 10), at(F, s * 2.6, 0.3 + (FY2 - 0.62) / 2, zf + 2.0));
    lvCirc(1, s * 2.6, zf + 2.0, 0.5);
  }
  put(M.quoin, boxG(6.8, 0.32, 2.4), at(F, 0, FY2 - 0.16, zf + 1.2));
  put(M.plank, boxG(6.6, 0.02, 2.3, 0.77, 0.38), at(F, 0, FY2 + 0.005, zf + 1.17));
  for (let x = -3.1; x <= 3.11; x += 0.31) put(M.iron, boxG(0.045, 0.95, 0.045), at(F, x, FY2 + 0.47, zf + 2.3));
  for (const s of [-1, 1]) for (let z = zf + 0.15; z < zf + 2.31; z += 0.31) put(M.iron, boxG(0.045, 0.95, 0.045), at(F, s * 3.3, FY2 + 0.47, z));
  put(M.beam, boxG(6.75, 0.1, 0.14), at(F, 0, FY2 + 0.98, zf + 2.3));
  for (const s of [-1, 1]) put(M.beam, boxG(0.14, 0.1, 2.3), at(F, s * 3.3, FY2 + 0.98, zf + 1.15));
  lvBox(2, -3.4, 3.4, zf + 2.25, zf + 2.4, 0.15); lvBox(2, -3.45, -3.2, zf, zf + 2.4, 0.15); lvBox(2, 3.2, 3.45, zf, zf + 2.4, 0.15);
  for (const s of [-1, 1]) put(M.beam, boxG(0.2, BH + 0.1, 0.26), at(F, s * (BG / 2 + 0.1), FY2 + (BH + 0.1) / 2, zf + 0.06));
  put(M.beam, boxG(BG + 0.6, 0.26, 0.3), at(F, 0, FY2 + BH + 0.1, zf + 0.07));
  for (const x of [-5.0, 5.0]) hangBanner(F, x, yT2 - 0.15, zf, 1.4, 3.1);
  hangBanner(F, 0, FY2 - 0.4, zf + 2.3, 1.6, 1.4);
  for (const x of [-2.2, 2.2]) { put(M.lamp, boxG(0.16, 0.24, 0.16), at(F, x, FY2 - 0.75, zf + 1.6)); beam(F, M.iron, V(x, FY2 - 0.62, zf + 1.6), V(x, FY2 - 0.32, zf + 1.6), 0.02); }

  // ---------------- 方塔（西側）＋塔頂旗 ----------------
  {
    const tx = -w / 2 - 2.2, S = 4.2, TH = 14;
    put(M.wall, boxG(S, TH, S), at(F, tx, TH / 2, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0, y = 0.6; y < TH - 0.6; y += 0.46, k++) { const a = k % 2 ? 0.42 : 0.66, b = k % 2 ? 0.66 : 0.42; put(M.quoin, boxG(a, 0.42, b), at(F, tx + sx * (S / 2 - a / 2 + 0.04), y, sz * (S / 2 - b / 2 + 0.04))); }
    put(M.quoin, boxG(S + 0.5, 0.35, S + 0.5), at(F, tx, TH, 0));
    for (const [mx, mz] of [[-1.6, -1.6], [0, -1.6], [1.6, -1.6], [-1.6, 1.6], [0, 1.6], [1.6, 1.6], [-1.6, 0], [1.6, 0]]) put(M.quoin, boxG(0.7, 0.8, 0.7), at(F, tx + mx, TH + 0.55, mz));
    for (const y of [4, 8, 11.5]) for (const s of [-1, 1]) put(M.slit, boxG(0.18, 1.0, 0.06), at(F, tx, y, s * (S / 2 + 0.01)));
    const p = toWorld(F, tx, 0, 0), pole = { x: p.x, y: Y + TH + 0.2, z: p.z, h: 5.5 };
    const pm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, pole.h, 10), M.iron); pm.position.set(pole.x, pole.y + pole.h / 2, pole.z); pm.castShadow = true; scene.add(pm);
    out.windFlags.push(K.makeFlag(scene, pole, pole.h - 0.3, 'wind', 2.2, 1.3));
    wall(tx - S / 2 - 0.1, tx + S / 2 + 0.1, -S / 2 - 0.1, S / 2 + 0.1);
  }

  // ---------------- 樓梯（12 階、實心）＋扶手；二樓樓梯井欄杆 ----------------
  const rise = (FY2 - FY1) / NSTEP, run = (SX1 - SX0) / NSTEP;
  seg(M.plank, -ix, SX0, -iz, SZ, FY1, FY1 + 0.02);
  for (let i = 0; i < NSTEP; i++) {
    const x0 = SX0 + i * run, top = FY1 + (i + 1) * rise;
    seg(M.beam, x0, x0 + run, -iz, SZ, FY1, top - 0.06);
    seg(M.plank, x0 - 0.03, x0 + run, -iz, SZ + 0.03, top - 0.06, top);
  }
  beam(F, M.beam, V(SX0, FY1 + 0.3, SZ + 0.06), V(SX1, FY2 + 0.1, SZ + 0.06), 0.1, 0.22);
  for (let i = 0; i <= NSTEP; i += 3) { const x = SX0 + i * run + 0.15, y = FY1 + i * rise; beam(F, M.beam, V(x, y, SZ + 0.08), V(x, y + 1.0, SZ + 0.08), 0.07); }
  beam(F, M.beam, V(SX0 + 0.15, FY1 + 1.0, SZ + 0.08), V(SX1, FY2 + 0.95, SZ + 0.08), 0.07);
  for (let x = -ix + 0.15; x < SX1 - 0.1; x += 0.6) put(M.beam, boxG(0.06, 0.95, 0.06), at(F, x, FY2 + 0.47, SZ + 0.12));
  put(M.beam, boxG(SX1 + ix, 0.08, 0.12), at(F, (SX1 - ix) / 2, FY2 + 0.98, SZ + 0.12));
  boxes.push(wBox(-6.9, SX1, SZ - 0.05, SZ + 0.12, 0.12));      // 樓梯側邊（兩層都擋）
  lvBox(2, -ix, -6.9, SZ - 0.05, SZ + 0.12, 0.12);                // 二樓：樓梯井欄杆的下段
  lvBox(1, SX1 - 0.05, SX1 + 0.1, -iz, SZ, 0.12);                 // 一樓：樓梯頂端下面不能鑽

  // ---------------- 一樓：壁爐（東牆） ----------------
  const lights = [];
  {
    seg(M.wall, ix - 0.75, ix, fz - 1.1, fz + 1.1, FY1, 1.6);
    seg(M.quoin, ix - 0.9, ix, fz - 1.2, fz + 1.2, 1.6, 1.78);
    seg(M.wall, ix - 0.6, ix, fz - 0.75, fz + 0.75, 1.78, yT1 - 0.32);
    seg(M.wall, ix - 0.6, ix, fz - 0.75, fz + 0.75, FY2, yT2 - 0.36);       // 二樓穿過的煙囪
    put(M.slit, new THREE.PlaneGeometry(1.1, 1.05), at(F, ix - 0.76, 0.6, fz, -PI / 2));
    seg(M.quoin, ix - 1.4, ix - 0.75, fz - 1.2, fz + 1.2, FY1, 0.12);
    const log = new THREE.CylinderGeometry(0.075, 0.085, 0.8, 7).rotateX(PI / 2);
    put(M.bark, log, at(F, ix - 1.0, 0.2, fz, 0.25)); put(M.bark, log, at(F, ix - 1.1, 0.33, fz, -0.2, 0, 0.15));
    const fireMat = flameMaterial(uTime);
    for (let k = 0; k < 3; k++) for (const r of [0, PI / 2]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42 - Math.abs(k - 1) * 0.1, 0.62 - Math.abs(k - 1) * 0.16), fireMat);
      at(F, ix - 1.05, 0.5 - Math.abs(k - 1) * 0.08, fz + (k - 1) * 0.2, r + k * 0.4).decompose(m.position, m.quaternion, m.scale);
      m.renderOrder = 2; scene.add(m);
    }
    const fire = new THREE.PointLight(0xff7a30, 0, 14, 1.6); fire.position.copy(toWorld(F, ix - 1.8, 1.0, fz)); scene.add(fire);
    lights.push({ light: fire, base: 8, flicker: 1, lv: 1 });
    chimney(F, ix + 0.6, fz, ridgeY + 1.0, 1, yT2);
    put(M.pelt, new THREE.PlaneGeometry(1.4, 1.0), at(F, ix - 0.62, 2.6, fz, -PI / 2));
    lvBox(1, ix - 1.4, ix, fz - 1.2, fz + 1.2, 0.15); lvBox(2, ix - 0.6, ix, fz - 0.75, fz + 0.75, 0.15);
  }

  // ---------------- 一樓：櫃台、背後的帳簿架、公告板、圓桌、狼牙展示台、武器架、吊燈、地毯 ----------------
  {
    seg(M.plank, 0.6, 5.6, -1.65, -0.95, FY1, 1.0); seg(M.beam, 0.52, 5.68, -1.72, -0.88, 1.0, 1.08);
    for (let x = 0.8; x < 5.6; x += 0.8) seg(M.beam, x - 0.05, x + 0.05, -0.97, -0.9, FY1, 1.0);
    seg(M.quoin, 0.6, 5.6, -0.97, -0.9, FY1, 0.16);
    put(M.paper, boxG(0.42, 0.04, 0.3), at(F, 2.6, 1.1, -1.3, 0.15)); put(M.iron, new THREE.CylinderGeometry(0.03, 0.035, 0.07, 8), at(F, 2.95, 1.12, -1.2));
    put(M.bronze, new THREE.SphereGeometry(0.07, 10, 6, 0, PI * 2, 0, PI / 2), at(F, 4.3, 1.08, -1.15));
    put(M.lamp, boxG(0.12, 0.18, 0.12), at(F, 1.2, 1.17, -1.3));
    lvBox(1, 0.6, 5.6, -1.72, -0.88, 0.25);
    for (const x of [1.0, 3.4, 5.8]) seg(M.beam, x - 0.05, x + 0.05, -iz, -iz + 0.4, FY1, 2.6);
    for (const y of [0.9, 1.5, 2.1]) {
      seg(M.plank, 0.95, 5.85, -iz, -iz + 0.4, y, y + 0.05);
      for (let x = 1.1; x < 5.7; x += 0.16 + (Math.sin(x * 9) + 1) * 0.04) put(book[Math.floor((x * 7 + y * 3) % 5)], boxG(0.07, 0.3 + (Math.sin(x * 13 + y) + 1) * 0.05, 0.26), at(F, x, y + 0.2, -iz + 0.2));
    }
    lvBox(1, 0.95, 5.85, -iz, -iz + 0.4, 0.15);
    hangBanner(F, 3.4, yT1 - 0.4, -iz - 0.1, 1.3, 1.5);
    // 討伐公告板（西牆）
    const bw = 3.0, bh = 1.9, by = 1.75;
    put(M.board, new THREE.PlaneGeometry(bw, bh), at(F, -ix + 0.04, by, bz, PI / 2));
    for (const s of [-1, 1]) seg(M.beam, -ix, -ix + 0.14, bz + s * (bw / 2 + 0.05) - 0.08, bz + s * (bw / 2 + 0.05) + 0.08, FY1, by + bh / 2 + 0.2);
    seg(M.beam, -ix, -ix + 0.16, bz - bw / 2 - 0.15, bz + bw / 2 + 0.15, by + bh / 2, by + bh / 2 + 0.16);
    seg(M.beam, -ix, -ix + 0.14, bz - bw / 2, bz + bw / 2, by - bh / 2 - 0.12, by - bh / 2);
    put(X.red, boxG(0.04, 0.32, 1.6), at(F, -ix + 0.17, by + bh / 2 + 0.33, bz));
    put(signMat('hq'), new THREE.PlaneGeometry(1.15, 0.55), at(F, -ix + 0.2, by + bh / 2 + 0.33, bz, PI / 2));
    for (const s of [-1, 1]) { put(M.lamp, boxG(0.14, 0.2, 0.14), at(F, -ix + 0.3, by + bh / 2 + 0.25, bz + s * (bw / 2 + 0.35))); seg(M.iron, -ix, -ix + 0.3, bz + s * (bw / 2 + 0.35) - 0.02, bz + s * (bw / 2 + 0.35) + 0.02, by + bh / 2 + 0.36, by + bh / 2 + 0.4); }
    // 圓桌（玩家）×2
    const roundTable = (x, z) => {
      put(M.door, new THREE.CylinderGeometry(0.78, 0.78, 0.07, 18), at(F, x, 0.8, z));
      put(M.beam, new THREE.CylinderGeometry(0.09, 0.12, 0.76, 8), at(F, x, 0.42, z));
      put(M.beam, new THREE.CylinderGeometry(0.4, 0.45, 0.06, 10), at(F, x, 0.08, z));
      for (let k = 0; k < 3; k++) put(M.bronze, new THREE.CylinderGeometry(0.045, 0.04, 0.11, 10), at(F, x + Math.cos(k * 2.1) * 0.4, 0.89, z + Math.sin(k * 2.1) * 0.4));
      lvCirc(1, x, z, 1.15);
    };
    roundTable(-3.4, 1.4); roundTable(4.6, 2.9);
    for (const [x, z] of [[-4.5, 0.9], [-4.0, 2.45], [5.6, 3.8]]) { put(M.beam, new THREE.CylinderGeometry(0.22, 0.2, 0.05, 10), at(F, x, 0.48, z)); for (let k = 0; k < 3; k++) put(M.beam, boxG(0.04, 0.46, 0.04), at(F, x + Math.cos(k * 2.1) * 0.15, 0.24, z + Math.sin(k * 2.1) * 0.15)); lvCirc(1, x, z, 0.4); }
    // 狼牙展示台（門內左側）：石台、一根大獠牙、銅牌
    put(M.quoin, boxG(0.9, 1.0, 0.9), at(F, -5.9, 0.55, 3.4));
    { const g = new THREE.ConeGeometry(0.16, 1.1, 10, 4); g.translate(0, 0.55, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 1.1; p.setZ(i, p.getZ(i) + y * y * 0.22); } g.computeVertexNormals(); put(M.paper, g, at(F, -5.9, 1.05, 3.4, 0.6)); }
    put(M.bronze, boxG(0.5, 0.2, 0.02), at(F, -5.9, 0.75, 3.86));
    lvCirc(1, -5.9, 3.4, 0.75);
    // 武器架（門內右側）
    for (const s of [-1, 1]) seg(M.beam, 5.8 + s * 1.2 - 0.06, 5.8 + s * 1.2 + 0.06, iz - 0.45, iz - 0.33, FY1, 1.9);
    for (const y of [0.45, 1.6]) seg(M.beam, 4.5, 7.1, iz - 0.45, iz - 0.35, y, y + 0.08);
    for (let k = 0; k < 6; k++) beam(F, k % 2 ? M.iron : M.beam, V(4.8 + k * 0.42, 0.2, iz - 0.3), V(4.8 + k * 0.42, 2.0 + (k % 2) * 0.2, iz - 0.42), 0.05);
    lvBox(1, 4.5, 7.1, iz - 0.6, iz, 0.2);
    // 吊燈：鐵環＋蠟燭＋吊鏈
    const cy = yT1 - 1.05, cxx = -0.8, czz = 0.6;
    put(M.iron, new THREE.TorusGeometry(0.75, 0.035, 6, 24).rotateX(PI / 2), at(F, cxx, cy, czz));
    for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; put(M.lamp, new THREE.CylinderGeometry(0.03, 0.03, 0.16, 6), at(F, cxx + Math.cos(a) * 0.75, cy + 0.1, czz + Math.sin(a) * 0.75)); }
    for (let k = 0; k < 3; k++) { const a = k / 3 * PI * 2; beam(F, M.iron, V(cxx + Math.cos(a) * 0.75, cy, czz + Math.sin(a) * 0.75), V(cxx, yT1 - 0.34, czz), 0.015); }
    put(M.cloth, new THREE.PlaneGeometry(2.2, 6.4).rotateX(-PI / 2), at(F, 0, FY1 + 0.012, 1.4));
  }

  // ---------------- 二樓：公會長辦公室 ----------------
  {
    const Y2 = FY2;
    // 辦公桌（面向陽台門）＋桌上的地圖、墨水瓶、蠟燭、文件
    seg(M.door, -1.25, 1.25, -2.75, -1.75, Y2 + 0.74, Y2 + 0.82);
    for (const s of [-1, 1]) seg(M.beam, s * 1.25 - (s > 0 ? 0.55 : 0), s * 1.25 + (s < 0 ? 0.55 : 0), -2.7, -1.8, Y2, Y2 + 0.74);
    seg(M.beam, -0.7, 0.7, -2.7, -2.62, Y2 + 0.3, Y2 + 0.74);
    put(M.formation, new THREE.PlaneGeometry(0.9, 0.56).rotateX(-PI / 2), at(F, -0.25, Y2 + 0.83, -2.2, 0.1));
    for (let k = 0; k < 4; k++) put(M.paper, boxG(0.3, 0.012, 0.22), at(F, 0.75, Y2 + 0.83 + k * 0.012, -2.1, k * 0.15));
    put(M.iron, new THREE.CylinderGeometry(0.035, 0.04, 0.07, 8), at(F, 0.4, Y2 + 0.86, -2.5));
    put(M.lamp, new THREE.CylinderGeometry(0.035, 0.035, 0.2, 8), at(F, -1.0, Y2 + 0.92, -2.5));
    lvBox(2, -1.25, 1.25, -2.75, -1.75, 0.25);
    // 椅子（推到桌邊）
    { const C = at(F, 1.75, Y2, -3.4, -0.5); put(M.door, boxG(0.5, 0.06, 0.5), at(C, 0, 0.48, 0)); put(M.door, boxG(0.5, 0.6, 0.06), at(C, 0, 0.8, -0.22)); for (const a of [-1, 1]) for (const b of [-1, 1]) put(M.beam, boxG(0.05, 0.48, 0.05), at(C, a * 0.2, 0.24, b * 0.2)); lvCirc(2, 1.75, -3.4, 0.45); }
    // 陣形地圖桌（東半邊）
    seg(M.beam, 3.5, 5.7, -0.05, 1.25, Y2 + 0.78, Y2 + 0.86);
    for (const [x, z] of [[3.6, 0.05], [5.6, 0.05], [3.6, 1.15], [5.6, 1.15]]) seg(M.beam, x - 0.05, x + 0.05, z - 0.05, z + 0.05, Y2, Y2 + 0.78);
    put(M.formation, new THREE.PlaneGeometry(2.0, 1.1).rotateX(-PI / 2), at(F, 4.6, Y2 + 0.87, 0.6));
    for (let k = 0; k < 9; k++) put(k % 3 ? M.iron : M.rust, new THREE.CylinderGeometry(0.03, 0.035, 0.07, 8), at(F, 4.0 + (k % 5) * 0.28, Y2 + 0.9, 0.3 + Math.floor(k / 5) * 0.45));
    lvBox(2, 3.5, 5.7, -0.05, 1.25, 0.25);
    // 書架（東牆，煙囪兩側）
    for (const [z0, z1] of [[-4.2, -0.3]]) {
      seg(M.beam, ix - 0.42, ix, z0, z1, Y2, Y2 + 2.4);
      for (const y of [0.35, 0.85, 1.35, 1.85]) for (let z = z0 + 0.1; z < z1 - 0.1; z += 0.09 + (Math.sin(z * 11 + y) + 1) * 0.03) put(book[Math.floor((z * 5 + y * 7 + 50) % 5)], boxG(0.26, 0.3 + (Math.sin(z * 17 + y) + 1) * 0.05, 0.065), at(F, ix - 0.47, Y2 + y + 0.18, z));
      lvBox(2, ix - 0.6, ix, z0, z1, 0.15);
    }
    // 狼王頭顱獎盃（後牆）＋交叉長槍
    { const G = at(F, 4.4, Y2 + 2.0, -iz + 0.05);
      put(M.beam, new THREE.CylinderGeometry(0.65, 0.65, 0.08, 7).rotateX(PI / 2), at(G, 0, 0, 0.04));
      put(fur, new THREE.SphereGeometry(0.34, 12, 10).scale(1, 0.9, 1.1), at(G, 0, 0.0, 0.32));
      put(fur, new THREE.ConeGeometry(0.17, 0.55, 10).rotateX(PI / 2), at(G, 0, -0.08, 0.78));
      for (const s of [-1, 1]) { put(fur, new THREE.ConeGeometry(0.09, 0.28, 6), at(G, s * 0.2, 0.33, 0.3, 0, 0, -s * 0.3)); put(M.lamp, new THREE.SphereGeometry(0.035, 8, 6), at(G, s * 0.12, 0.08, 0.6)); put(M.paper, new THREE.ConeGeometry(0.025, 0.12, 6).rotateX(PI), at(G, s * 0.07, -0.23, 0.92)); }
      for (const s of [-1, 1]) beam(G, M.iron, V(-1.3 * s, -1.0, 0.06), V(1.3 * s, 1.0, 0.06), 0.035);
    }
    hangBanner(F, 0, yT2 - 0.45, -iz - 0.1, 1.5, 2.4);
    // 西半邊：備用的甲冑、長椅、地毯
    { const A = at(F, -6.6, Y2, 2.8, 0.6);
      put(M.beam, boxG(0.5, 0.1, 0.5), at(A, 0, 0.05, 0)); put(M.beam, boxG(0.08, 1.3, 0.08), at(A, 0, 0.7, 0));
      put(M.iron, new THREE.CylinderGeometry(0.3, 0.24, 0.66, 8), at(A, 0, 1.38, 0)); for (const s of [-1, 1]) put(M.iron, new THREE.SphereGeometry(0.16, 8, 6), at(A, s * 0.32, 1.64, 0));
      put(X.red, boxG(0.5, 0.06, 0.32), at(A, 0, 1.06, 0));
      lvCirc(2, -6.6, 2.8, 0.55); }
    seg(M.door, -ix, -ix + 0.5, -1.6, 1.4, Y2 + 0.42, Y2 + 0.48); seg(M.beam, -ix, -ix + 0.08, -1.6, 1.4, Y2 + 0.48, Y2 + 1.0);
    for (const z of [-1.5, 1.3]) seg(M.beam, -ix + 0.05, -ix + 0.45, z - 0.04, z + 0.04, Y2, Y2 + 0.42);
    lvBox(2, -ix, -ix + 0.55, -1.6, 1.4, 0.2);
    put(X.clothRed, new THREE.PlaneGeometry(4.2, 3.0).rotateX(-PI / 2), at(F, 0, Y2 + 0.012, 0.6));
    const lamp2 = new THREE.PointLight(0xffb060, 0, 13, 1.6); lamp2.position.copy(toWorld(F, 1.5, Y2 + 2.6, 0.2)); scene.add(lamp2);
    lights.push({ light: lamp2, base: 6, flicker: 0.2, lv: 2 });
    for (const x of [-4, 2]) { put(M.iron, boxG(0.06, 0.06, 0.3), at(F, x, Y2 + 2.28, -iz + 0.15)); put(M.lamp, boxG(0.14, 0.2, 0.14), at(F, x, Y2 + 2.4, -iz + 0.28)); }
  }

  // ---------------- 站位（NPC）、互動點、樓層控制 ----------------
  const yW = (y) => Y + y;
  spot('mira', F, 3.1, -2.45, 0); out.spots.mira.y = yW(FY1);
  spot('brand', F, 6.6, 0.3, PI / 2); out.spots.brand.y = yW(FY1);
  spot('kai', F, -3.3, 0.25, 0); out.spots.kai.y = yW(FY1);
  spot('flo', F, -2.3, 2.25, Math.atan2(-1.1, -0.85)); out.spots.flo.y = yW(FY1);
  spot('grayOffice', F, 0, -3.3, 0); out.spots.grayOffice.y = yW(FY2);
  spot('hqVia', F, 0, zf + 4.0, PI); out.spots.hqVia.y = Y;

  const cs = Math.cos(RY), sn = Math.sin(RY);
  const toLocal = (x, z) => { const dx = x - OX, dz = z - OZ; return [cs * dx - sn * dz, sn * dx + cs * dz]; };
  const inInterior = (lx, lz, m = 0.05) => Math.abs(lx) < ix + m && Math.abs(lz) < iz + m;
  const inBalcony = (lx, lz) => Math.abs(lx) < 3.45 && lz >= iz && lz < zf + 2.45;
  const inStairs = (lx, lz) => lx > -ix - 0.05 && lx < SX1 && lz > -iz - 0.05 && lz < SZ;
  const ramp = (lx) => FY1 + Math.max(0, Math.min(1, (lx - SX0) / (SX1 - SX0))) * (FY2 - FY1);
  const storey = { level: 1 };
  const effLevel = (lx) => (storey.level === 'stairs' ? (lx > (SX0 + SX1) / 2 ? 2 : 1) : storey.level);
  /** 玩家所在樓層的地板高度（不在本部範圍內回傳 null）。 */
  storey.heightAt = (x, z) => {
    const [lx, lz] = toLocal(x, z);
    const inI = inInterior(lx, lz), inB = inBalcony(lx, lz);
    if (!inI && !inB) return null;
    if (inI && inStairs(lx, lz)) return Y + ramp(lx);
    const lv = effLevel(lx);
    if (lv === 2) return Y + FY2;
    return inI ? Y + FY1 : null;
  };
  /** 每幀（玩家移動後）：確定樓層。 */
  storey.step = (x, z) => {
    const [lx, lz] = toLocal(x, z);
    const inI = inInterior(lx, lz), inB = inBalcony(lx, lz);
    if (!inI && !inB) { storey.level = 1; return 1; }
    if (inI && inStairs(lx, lz)) storey.level = 'stairs';
    else storey.level = effLevel(lx);
    return storey.level;
  };
  out.levels.push(storey);
  out.hq = {
    storey, door, lights, L1, L2, ix, iz, y: Y, FY1: Y + FY1, FY2: Y + FY2, ceil1: Y + yT1 - 0.4, ceil2: Y + yT2 - 0.4,
    toLocal, inInterior: (x, z) => { const [lx, lz] = toLocal(x, z); return inInterior(lx, lz, -0.05); },
    contains: (x, z) => { const [lx, lz] = toLocal(x, z); return inInterior(lx, lz) || inBalcony(lx, lz); },
    centre: toWorld(F, 0, 0, 0), paneMat: M.pane,
    points: {
      door: { p: toWorld(F, 0, 0, iz + 0.225), reach: 2.1, lv: 1 },
      board: { p: toWorld(F, -ix + 1.0, 0, bz), reach: 1.9, lv: 1 },
      desk: { p: toWorld(F, 1.9, 0, -1.5), reach: 1.0, lv: 2 },
      map: { p: toWorld(F, 4.6, 0, -0.65), reach: 1.2, lv: 2 },
      trophy: { p: toWorld(F, 4.4, 0, -3.5), reach: 1.3, lv: 2 }
    }
  };
}
