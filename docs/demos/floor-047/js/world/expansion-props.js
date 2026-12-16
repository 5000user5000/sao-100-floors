/**
 * 第 47 層 回憶之丘與繁花之城 — 探索擴充物件（2026-12-15 世界擴充）
 * 職責：隱藏寶箱、花種圖鑑收集點、觀景點、可控制物件（風車/水車/路燈開關/
 * 篝火/機關花門）、許願池魚群與漂浮花瓣、前景花拱/旗串/光柱/花瓣粒子層。
 * 靜態件走 put() 合批；動態件一律 InstancedMesh 或單一合併 mesh，壓 Draw Calls。
 * 依賴（kernel 共享）：BOX, CONE, CYL, M, MM, POND, RBOX, SPH, TAU, TOR, V3, anim,
 *   buildings, colBox, colCircle, doorWorld, groundH, hedgeGeo, lathe, mulberry, prepGeo, put,
 *   scene, softC, tex, tube, vineArch
 * 匯出（kernel 共享）：buildExpansionProps, explore
 */

let kernel;
let rng;
const rr = (a, b) => a + rng() * (b - a);
const pick = a => a[(rng() * a.length) | 0];

function putAt(mat, geo, x, y, z, color, ry = 0, rx = 0, rz = 0, sx = 1, sy, sz) {
  kernel.put(mat, geo, kernel.M(x, y, z, ry, rx, rz, sx, sy, sz), color);
}

/* ---------- 寶箱（箱身合批 + 箱蓋 InstancedMesh） ---------- */
const CHESTS = [
  { id: 'chest-chapel', x: -37.5, z: -11.5, ry: 0.8, name: '教堂後院的舊木箱', reward: 650 },
  { id: 'chest-gate', x: 22, z: -38.5, ry: 3.1, name: '花門後的藏寶箱', reward: 900 },
  { id: 'chest-hill', x: -13.5, z: -63, ry: 1.9, name: '花道旁的石箱', reward: 750 },
  { id: 'chest-field', x: -31, z: -39, ry: 0.4, name: '風車下的補給箱', reward: 550 },
  { id: 'chest-town', x: 9.5, z: 49.5, ry: -0.6, name: '轉移門後的行李箱', reward: 500 },
];
function buildChests() {
  for (const c of CHESTS) {
    c.y = kernel.groundH(c.x, c.z);
    const base = kernel.M(c.x, c.y, c.z, c.ry);
    const put = (mat, geo, lx, ly, lz, col, ry = 0) =>
      kernel.put(mat, geo, kernel.MM(base, kernel.M(lx, ly, lz, ry)), col);
    put('wood', kernel.RBOX(0.95, 0.52, 0.62, 0.05), 0, 0.28, 0, 0x8a5a34);
    for (const s of [-0.34, 0.34]) put('beam', kernel.BOX(0.12, 0.56, 0.66), s, 0.28, 0, 0x543c20);
    put('gold', kernel.BOX(0.2, 0.26, 0.08), 0, 0.42, 0.33, 0xe8b84d);
    put('gold', kernel.SPH(0.06, 8, 6), 0, 0.42, 0.38, 0x8a6a1d);
    for (let i = 0; i < 6; i++)
      put('canopy', kernel.SPH(0.16, 8, 6), rr(-0.6, 0.6), 0.1, rr(0.35, 0.65), 0x5d7d46);
    kernel.colCircle(c.x, c.z, 0.55);
  }
  const lidGeo = kernel.prepGeo(kernel.RBOX(0.98, 0.3, 0.64, 0.09),
    kernel.M(0, 0.15, 0.32), 0xa86a3c);
  const lids = new kernel.THREE.InstancedMesh(lidGeo,
    new kernel.THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), CHESTS.length);
  lids.instanceMatrix.setUsage(kernel.THREE.DynamicDrawUsage);
  lids.castShadow = true; lids.frustumCulled = false;
  kernel.scene.add(lids);
  kernel.anim.chestLids = lids;
  CHESTS.forEach((c, i) => c.lidIndex = i);
}

/* ---------- 花種圖鑑收集點 ---------- */
const SEEDS = [
  { id: 'seed-cosmos', name: '晨露波斯菊', x: -9.5, z: 17.5, col: 0xff8fb8, desc: '花瓣帶露，芙蘿拉花攤的招牌。送人不說保重，說「明天見」。' },
  { id: 'seed-marigold', name: '金盞花', x: 10.5, z: -6.5, col: 0xffd23e, desc: '染坊最愛的黃色染料來源，曬乾後能泡花茶。' },
  { id: 'seed-bell', name: '風鈴草', x: -17, z: 9.5, col: 0x9a7fc9, desc: '教堂庭園的紫色小鈴鐺，風一吹整片庭園都像在低語。' },
  { id: 'seed-tulip', name: '鬱金香', x: 17.5, z: 6.5, col: 0xe86a5e, desc: '庭園旅館露台的紅鬱金香，瑪莉安每天清晨親自澆水。' },
  { id: 'seed-daisy', name: '白雛菊', x: 30.5, z: -41.5, col: 0xffffff, desc: '池畔的白雛菊，花瓣數恰好是十三——皮可數過很多次。' },
  { id: 'seed-corn', name: '矢車菊', x: -6, z: -45, col: 0x6f9fd8, desc: '花道邊的藍色小花，奧托說它能提醒旅人別貪稀有花。' },
  { id: 'seed-rose', name: '藤蔓玫瑰', x: 4.5, z: -19, col: 0xe86a7a, desc: '北門花拱上的玫瑰，婚禮彩排的新娘最喜歡站在它下面。' },
  { id: 'seed-soul', name: '靈魂之花（種子）', x: 7.5, z: -80, col: 0xffd9ec, desc: '回憶之丘邊緣的珍稀種子。真正的靈魂之花，只為思念綻放。' },
];
function buildSeeds() {
  for (const s of SEEDS) {
    s.y = kernel.groundH(s.x, s.z);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * kernel.TAU, px = s.x + Math.cos(a) * 0.32, pz = s.z + Math.sin(a) * 0.32;
      putAt('solid', kernel.CYL(0.016, 0.022, 0.62, 5), px, s.y + 0.31, pz, 0x3d6330);
      putAt('canopy', kernel.SPH(0.13, 7, 5), px, s.y + 0.42, pz, 0x4a7538, 0, 0, 0, 1.3, 0.55, 1);
      for (let k = 0; k < 6; k++) {
        const pa = k / 6 * kernel.TAU;
        putAt('solid', kernel.SPH(0.08, 7, 5), px + Math.cos(pa) * 0.09, s.y + 0.66, pz + Math.sin(pa) * 0.09, s.col, 0, 0, 0, 1, 0.5, 1);
      }
      putAt('solid', kernel.SPH(0.05, 7, 5), px, s.y + 0.7, pz, 0xffd23e);
    }
    putAt('stone', kernel.lathe([[0.3, 0], [0.24, 0.12], [0.3, 0.2]], 12), s.x, s.y, s.z, 0xe2d8c2);
  }
  const glowGeo = kernel.prepGeo(kernel.SPH(0.17, 12, 9), kernel.M(), 0xffffff);
  const glow = new kernel.THREE.InstancedMesh(glowGeo,
    new kernel.THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3,
      emissive: 0xffe6a8, emissiveIntensity: 1.5, transparent: true, opacity: 0.9 }), SEEDS.length);
  glow.instanceMatrix.setUsage(kernel.THREE.DynamicDrawUsage);
  glow.frustumCulled = false;
  const cTmp = new kernel.THREE.Color();
  SEEDS.forEach((s, i) => {
    s.glowIndex = i;
    glow.setColorAt(i, cTmp.set(s.col));
    glow.setMatrixAt(i, kernel.M(s.x, s.y + 1.05, s.z));
  });
  kernel.scene.add(glow);
  kernel.anim.seedGlow = glow;
}

/* ---------- 觀景點 ---------- */
const VIEWPOINTS = [
  { id: 'view-plaza', name: '噴泉廣場觀景台', x: 8.5, z: 29.5, yaw: Math.PI, desc: '從這裡看噴泉與花街，花瓣像雪一樣落在石板路上。' },
  { id: 'view-chapel', name: '教堂庭園觀景點', x: -14.5, z: 12.5, yaw: -2.2, desc: '白拱、長椅與鐘塔同框，是弗洛莉亞最像婚禮照片的角度。' },
  { id: 'view-pond', name: '花田池塘觀景點', x: 28.5, z: -42.5, yaw: 2.4, desc: '池面倒映整片花田，魚群在蓮葉下慢慢繞圈。' },
  { id: 'view-hill', name: '回憶之丘觀景點', x: -6.5, z: -79, yaw: 0.4, desc: '整座弗洛莉亞在腳下鋪開——花海、教堂、北邊的巨大花森林。' },
];
function buildViewpoints() {
  for (const v of VIEWPOINTS) {
    v.y = kernel.groundH(v.x, v.z);
    putAt('stone', kernel.lathe([[0.42, 0], [0.3, 0.18], [0.22, 0.75], [0.32, 0.92]], 14), v.x, v.y, v.z, 0xe2d8c2);
    putAt('gold', kernel.CYL(0.09, 0.13, 0.85, 12),
      v.x + Math.sin(v.yaw) * 0.18, v.y + 1.22, v.z + Math.cos(v.yaw) * 0.18, 0xc9a04d, v.yaw, 1.15);
    putAt('beam', kernel.BOX(0.62, 0.4, 0.07), v.x, v.y + 0.62, v.z - 0.3, 0x6a4c2c);
    for (let i = 0; i < 5; i++)
      putAt('solid', kernel.SPH(0.07, 7, 5), v.x + rr(-0.55, 0.55), v.y + 0.16, v.z + rr(0.3, 0.6),
        pick([0xff8fb8, 0xffffff, 0xffd23e]));
    kernel.colCircle(v.x, v.z, 0.45);
  }
}

/* ---------- 可控制物件 ---------- */
function buildWindmill() {
  const x = -34, z = -34, y = kernel.groundH(x, z), base = kernel.M(x, y, z, 0.6);
  const put = (mat, geo, lx, ly, lz, col, ry = 0, rx = 0, rz = 0) =>
    kernel.put(mat, geo, kernel.MM(base, kernel.M(lx, ly, lz, ry, rx, rz)), col);
  put('stone', kernel.lathe([[2.1, 0], [1.9, 0.5], [1.45, 3.2], [1.25, 6.2], [1.45, 6.7]], 18), 0, 0, 0, 0xe6dcc4);
  put('roof', kernel.CONE(2.0, 2.2, 14), 0, 7.8, 0, 0xb85a42);
  put('gold', kernel.SPH(0.16, 10, 8), 0, 9.05, 0, 0xe8b84d);
  put('win', new kernel.THREE.PlaneGeometry(0.7, 1.0), 0, 4.6, 1.38, 0xffffff);
  put('beam', kernel.BOX(0.95, 1.9, 0.14), 0, 0.95, 1.78, 0x6a4c2c);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * kernel.TAU;
    put('canopy', kernel.SPH(rr(0.3, 0.5), 8, 6), Math.cos(a) * 2.2, 0.35, Math.sin(a) * 2.2, 0x5d7d46);
    put('solid', kernel.SPH(0.09, 7, 5), Math.cos(a) * 2.35, 0.62, Math.sin(a) * 2.35, pick([0xff8fb8, 0xffd23e, 0xffffff]));
  }
  // 葉片：單一 partMesh 旋轉（1 draw call）
  const items = [[kernel.SPH(0.34, 12, 9), kernel.M(), 0xc9a04d]];
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * kernel.TAU;
    items.push([kernel.BOX(0.14, 3.6, 0.1), kernel.M(0, 0, 0, 0, 0, a).multiply(kernel.M(0, 1.8, 0)), 0x6a4c2c]);
    items.push([kernel.RBOX(1.05, 2.7, 0.06, 0.03),
      kernel.M(0, 0, 0, 0, 0, a).multiply(kernel.M(0.62, 2.15, 0.05)), i % 2 ? 0xf6e3c8 : 0xf2d3dc]);
    for (let k = 0; k < 4; k++)
      items.push([kernel.SPH(0.11, 7, 5),
        kernel.M(0, 0, 0, 0, 0, a).multiply(kernel.M(0.62, 1.15 + k * 0.65, 0.12)),
        pick([0xff8fb8, 0xffd23e, 0xe86a5e])]);
  }
  const blades = kernel.partMesh(items, kernel.MAT.cloth);
  const hub = new kernel.THREE.Vector3(0, 6.1, 1.55).applyMatrix4(base);
  blades.position.copy(hub); blades.rotation.y = 0.6;
  kernel.scene.add(blades);
  // 開關拉桿台
  const sw = new kernel.THREE.Vector3(1.9, 0, 2.2).applyMatrix4(base);
  putAt('stone', kernel.BOX(0.55, 0.95, 0.55), sw.x, kernel.groundH(sw.x, sw.z) + 0.48, sw.z, 0xd8cdb4, 0.6);
  putAt('gold', kernel.SPH(0.13, 10, 8), sw.x, kernel.groundH(sw.x, sw.z) + 1.12, sw.z, 0xe8b84d);
  kernel.colCircle(x, z, 2.0); kernel.colCircle(sw.x, sw.z, 0.42);
  kernel.anim.windmill = { blades, on: true, speed: 0, x, z, switchX: sw.x, switchZ: sw.z };
}
function buildWaterwheel() {
  const x = 28.2, z = -47.5, y = Math.max(kernel.groundH(x, z), -0.4);
  for (const s of [-1, 1]) {
    putAt('beam', kernel.BOX(0.24, 3.1, 0.24), x + s * 0.75, y + 1.35, z, 0x5a4026, 0, 0, s * 0.16);
    putAt('stone', kernel.BOX(0.7, 0.5, 0.7), x + s * 0.95, y + 0.2, z, 0xd8cdb4);
  }
  putAt('beam', kernel.tube([[x - 2.6, y + 2.5, z - 1.4], [x - 0.8, y + 2.75, z - 0.4], [x + 0.4, y + 2.6, z]], 0.17, 12), 0, 0, 0, 0x8a6844);
  const items = [
    [kernel.TOR(1.55, 0.11), kernel.M(), 0x7a5a3c],
    [kernel.TOR(1.55, 0.09), kernel.M(0.55, 0, 0), 0x7a5a3c],
    [kernel.CYL(0.16, 0.16, 1.5, 10), kernel.M(0.27, 0, 0, 0, 0, Math.PI / 2), 0x543c20],
  ];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * kernel.TAU;
    items.push([kernel.BOX(0.09, 3.0, 0.09), kernel.M(0, 0, 0, 0, 0, a), 0x8a6844]);
    items.push([kernel.RBOX(0.62, 0.5, 0.09, 0.03),
      kernel.M(0, 0, 0, 0, 0, a).multiply(kernel.M(0.27, 1.55, 0)), 0xa87e52]);
  }
  const wheel = kernel.partMesh(items, kernel.MAT.wood);
  wheel.position.set(x - 0.27, y + 1.85, z);
  wheel.rotation.y = Math.PI / 2; // 輪面朝池塘
  kernel.scene.add(wheel);
  // 溪石與小瀑布感（白色泡沫球合批）
  for (let i = 0; i < 12; i++)
    putAt('stone', kernel.SPH(rr(0.24, 0.45), 8, 6), x + rr(-1.6, 1.8), -0.35, z + rr(-1.4, 1.6), 0xcfc2a8, 0, 0, 0, 1, 0.6, 1);
  for (let i = 0; i < 9; i++)
    putAt('solid', kernel.SPH(rr(0.1, 0.2), 8, 6), x + rr(-0.7, 0.9), -0.3, z + rr(-0.8, 0.9), 0xeaf6fa, 0, 0, 0, 1, 0.45, 1);
  kernel.colCircle(x, z, 1.15);
  kernel.anim.waterwheel = { wheel, on: true, speed: 0, x, z };
}
function buildCampfire() {
  const x = 26.5, z = -39.5, y = kernel.groundH(x, z);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * kernel.TAU;
    putAt('stone', kernel.SPH(0.24, 8, 6), x + Math.cos(a) * 0.72, y + 0.14, z + Math.sin(a) * 0.72, 0xb8a888, 0, 0, 0, 1, 0.7, 1);
  }
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * kernel.TAU;
    putAt('beam', kernel.CYL(0.07, 0.09, 0.95, 8), x + Math.cos(a) * 0.2, y + 0.2, z + Math.sin(a) * 0.2, 0x543c20, a, 1.25);
  }
  // 坐木
  for (const [lx, lz, ry] of [[-1.5, 0.4, 1.2], [1.4, 0.7, -1.0], [0.2, 1.6, 0.1]]) {
    putAt('bark', kernel.CYL(0.24, 0.26, 1.9, 11), x + lx, y + 0.26, z + lz, 0x7a5a3c, ry, 0, Math.PI / 2);
    kernel.colCircle(x + lx, z + lz, 0.5);
  }
  const flameGeo = kernel.THREE.BufferGeometryUtils.mergeGeometries([
    kernel.prepGeo(kernel.CONE(0.42, 1.15, 12), kernel.M(0, 0.62, 0), 0xff9a3c),
    kernel.prepGeo(kernel.CONE(0.26, 0.85, 10), kernel.M(0.08, 0.55, 0.05), 0xffd23e),
    kernel.prepGeo(kernel.CONE(0.14, 0.55, 9), kernel.M(-0.05, 0.45, -0.04), 0xfff0c8),
  ], false);
  const flame = new kernel.THREE.Mesh(flameGeo, new kernel.THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.88, depthWrite: false,
    blending: kernel.THREE.AdditiveBlending }));
  flame.position.set(x, y + 0.18, z);
  kernel.scene.add(flame);
  const light = new kernel.THREE.PointLight(0xff9a4d, 0, 13, 1.8);
  light.position.set(x, y + 1.3, z);
  kernel.scene.add(light);
  kernel.colCircle(x, z, 0.85);
  kernel.anim.campfire = { flame, light, lit: false, x, z, y };
}
function buildFlowerGate() {
  // 花籬牆 + 機關花門（22,-34），門後藏寶箱；拉桿開門
  const gx = 22, gz = -34;
  for (let x = 13.5; x <= 30.5; x += 0.85) {
    if (Math.abs(x - gx) < 1.55) continue;
    const y = kernel.groundH(x, gz);
    { const hr = rr(0.55, 0.8);
      putAt('canopy', kernel.hedgeGeo(), x, y + rr(0.75, 1.15), gz + rr(-0.2, 0.2),
        pick([0x4f7040, 0x5d7d46, 0x42643a]), 0, 0, 0, hr, hr * 1.45, hr * 0.8); }
    if (rng() > 0.35)
      putAt('solid', kernel.SPH(0.1, 7, 5), x + rr(-0.3, 0.3), y + rr(0.9, 1.7), gz + 0.42,
        pick([0xff8fb8, 0xffffff, 0xe86a7a, 0xffd23e]));
    kernel.colCircle(x, gz, 0.55);
  }
  for (const s of [-1, 1]) {
    const px = gx + s * 1.55, py = kernel.groundH(px, gz);
    putAt('stone', kernel.lathe([[0.42, 0], [0.34, 0.25], [0.26, 2.4], [0.36, 2.75]], 13), px, py, gz, 0xe2d8c2);
    putAt('gold', kernel.SPH(0.15, 10, 8), px, py + 2.95, gz, 0xe8b84d);
    kernel.colCircle(px, gz, 0.45);
  }
  const archPts = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14, a = Math.PI * (1 - t);
    archPts.push([gx + Math.cos(a) * 1.55, kernel.groundH(gx, gz) + 2.75 + Math.sin(a) * 0.85, gz]);
  }
  putAt('beam', kernel.tube(archPts, 0.06, 28), 0, 0, 0, 0x5a4630);
  putAt('canopy', kernel.tube(archPts.map((p, i) => [p[0], p[1] + Math.sin(i * 1.6) * 0.1,
    p[2] + Math.cos(i * 1.6) * 0.12]), 0.06, 36), 0, 0, 0, 0x4a6a3a); // 主藤 .06
  { const leaves = [];
    for (let i = 0; i < 40; i++) { const t = i / 40, a = Math.PI * (1 - t);
      leaves.push({ x: gx + Math.cos(a) * 1.55 + Math.sin(i * 2.3) * 0.13,
        y: kernel.groundH(gx, gz) + 2.75 + Math.sin(a) * 0.85 + Math.cos(i * 1.9) * 0.12,
        z: gz + Math.sin(i * 2.7) * 0.15, ry: i * 0.7, rx: (i % 5 - 2) * 0.28,
        rz: (i % 3 - 1) * 0.35, s: 1.05,
        col: i % 4 === 0 ? pick([0xff8fb8, 0xffffff, 0xe86a7a]) : 0x5d7d46 }); }
    if (kernel.vineLeaves) kernel.vineLeaves(kernel.M(), leaves); }
  // 花門雙扇（InstancedMesh 2 扇，旋轉開門）
  const panelItems = [
    [kernel.RBOX(1.42, 2.35, 0.09, 0.04), kernel.M(0.71, 1.18, 0), 0x7a5a3c],
  ];
  for (let i = 0; i < 30; i++) // 扁葉片 0.18x0.04x0.12 取代門扇圓球串
    panelItems.push([kernel.BOX(0.18, 0.04, 0.12),
      kernel.M(0.18 + (i % 5) * 0.28, 0.35 + ((i / 5) | 0) * 0.38, 0.1 + (i % 2) * 0.05,
        i * 0.7, (i % 3 - 1) * 0.4, (i % 4 - 1.5) * 0.3, 1.25),
      i % 5 === 0 ? [0xff8fb8, 0xffffff, 0xe86a7a, 0xffd23e][i % 4] : (i % 2 ? 0x5d7d46 : 0x4f7040)]);
  const panelGeo = kernel.THREE.BufferGeometryUtils.mergeGeometries(
    panelItems.map(([g, m, c]) => kernel.prepGeo(g, m, c)), false);
  const panels = new kernel.THREE.InstancedMesh(panelGeo,
    new kernel.THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), 2);
  panels.instanceMatrix.setUsage(kernel.THREE.DynamicDrawUsage);
  panels.castShadow = true; panels.frustumCulled = false;
  kernel.scene.add(panels);
  // 拉桿
  const lx = gx + 2.5, lz = gz + 1.3, ly = kernel.groundH(lx, lz);
  putAt('stone', kernel.BOX(0.55, 0.9, 0.55), lx, ly + 0.45, lz, 0xd8cdb4);
  putAt('metal', kernel.CYL(0.035, 0.045, 0.85, 8), lx, ly + 1.2, lz, 0x8a7a4a, 0, 0, 0.5);
  putAt('solid', kernel.SPH(0.13, 10, 8), lx - 0.2, ly + 1.58, lz, 0xe86a5e);
  kernel.colCircle(lx, lz, 0.42);
  kernel.anim.flowerGate = { panels, open: 0, target: 0, x: gx, z: gz, leverX: lx, leverZ: lz };
}
function buildLampSwitch() {
  const x = 7.3, z = 15.2, y = kernel.groundH(x, z);
  putAt('stone', kernel.lathe([[0.4, 0], [0.28, 0.2], [0.22, 0.9], [0.34, 1.05]], 13), x, y, z, 0xd8cdb4);
  putAt('lamp', kernel.lathe([[0.001, 0], [0.17, 0.14], [0.21, 0.36], [0.1, 0.55], [0.001, 0.64]], 12), x, y + 1.06, z, 0xffd9a0);
  putAt('metal', kernel.CONE(0.3, 0.24, 11), x, y + 1.82, z, 0x2e3a3c);
  kernel.colCircle(x, z, 0.42);
  kernel.anim.lampSwitch = { x, z };
}

/* ---------- 許願池：魚群 / 漂浮花瓣 / 反射感 ---------- */
function buildPondLife() {
  const { x: cx, z: cz, r } = kernel.POND;
  // 餵魚平台（西岸）+ 蓮葉蓮花
  const px = cx - r - 0.4, pz = cz + 2;
  for (let i = 0; i < 5; i++)
    putAt('wood', kernel.BOX(2.6, 0.12, 0.52), px + 0.6, 0.02, pz - 1.1 + i * 0.55, i % 2 ? 0x9a7450 : 0xa87e52);
  for (const s of [-1, 1])
    putAt('beam', kernel.CYL(0.07, 0.09, 1.5, 9), px + 1.75, 0.55, pz + s * 1.25, 0x5a4026);
  putAt('lamp', kernel.lathe([[0.001, -0.18], [0.14, -0.1], [0.17, 0.05], [0.1, 0.18], [0.001, 0.22]], 11),
    px + 1.75, 1.45, pz, 0xffd9a0);
  kernel.lanternPts.push(new kernel.V3(px + 1.75, 1.45, pz));
  for (let i = 0; i < 16; i++) {
    const a = rr(0, kernel.TAU), d = rr(2.5, r - 2);
    const lx = cx + Math.cos(a) * d, lz = cz + Math.sin(a) * d;
    putAt('canopy', kernel.CYL(rr(0.4, 0.75), rr(0.4, 0.75), 0.05, 13), lx, -0.36, lz, 0x4a7d4c);
    if (i % 3 === 0) {
      for (let k = 0; k < 6; k++) {
        const pa = k / 6 * kernel.TAU;
        putAt('solid', kernel.SPH(0.11, 8, 6), lx + Math.cos(pa) * 0.13, -0.22, lz + Math.sin(pa) * 0.13,
          0xffb7cf, 0, 0, 0, 1, 0.65, 1);
      }
      putAt('solid', kernel.SPH(0.07, 8, 6), lx, -0.16, lz, 0xffd23e);
    }
  }
  // 水面反射光帶（合併一 mesh，additive）
  const streaks = [];
  for (let i = 0; i < 14; i++) {
    const a = rr(0, kernel.TAU), d = rr(1, r - 2.2);
    streaks.push(kernel.prepGeo(new kernel.THREE.PlaneGeometry(rr(1.2, 2.8), rr(0.14, 0.3)),
      kernel.M(cx + Math.cos(a) * d, -0.38, cz + Math.sin(a) * d, rr(0, 3), -Math.PI / 2), 0xffffff));
  }
  const streakMesh = new kernel.THREE.Mesh(
    kernel.THREE.BufferGeometryUtils.mergeGeometries(streaks, false),
    new kernel.THREE.MeshBasicMaterial({ color: 0xbfe4f2, transparent: true, opacity: 0.34,
      depthWrite: false, blending: kernel.THREE.AdditiveBlending, side: kernel.THREE.DoubleSide }));
  kernel.scene.add(streakMesh);
  // 魚群 InstancedMesh
  const fishGeo = kernel.THREE.BufferGeometryUtils.mergeGeometries([
    kernel.prepGeo(kernel.SPH(0.22, 11, 8), kernel.M(0, 0, 0, 0, 0, 0, 0.75, 0.62, 1.7), 0xffffff),
    kernel.prepGeo(kernel.CONE(0.17, 0.34, 8), kernel.M(0, 0, -0.48, 0, -Math.PI / 2, 0, 1, 1, 0.35), 0xffffff),
    kernel.prepGeo(kernel.SPH(0.045, 7, 5), kernel.M(0.11, 0.06, 0.24), 0x22303c),
    kernel.prepGeo(kernel.SPH(0.045, 7, 5), kernel.M(-0.11, 0.06, 0.24), 0x22303c),
  ], false);
  const NF = 18;
  const fishMesh = new kernel.THREE.InstancedMesh(fishGeo,
    new kernel.THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45,
      emissive: 0x334455, emissiveIntensity: 0.25 }), NF);
  fishMesh.instanceMatrix.setUsage(kernel.THREE.DynamicDrawUsage);
  fishMesh.frustumCulled = false;
  const fishCols = [0xff9a5c, 0xf2f2f2, 0xe86a5e, 0xffd23e, 0xf2a0c0];
  const cTmp = new kernel.THREE.Color(), fish = [];
  for (let i = 0; i < NF; i++) {
    const orbit = rr(2.2, r - 2.6), a = rr(0, kernel.TAU);
    fish.push({ cx, cz, orbit, a, sp: rr(0.1, 0.24) * (i % 3 ? 1 : -1), r: rr(0, 1.1),
      x: cx + Math.cos(a) * orbit, z: cz + Math.sin(a) * orbit * 0.8, ph: rr(0, 9) });
    fishMesh.setColorAt(i, cTmp.set(fishCols[i % fishCols.length]));
  }
  kernel.scene.add(fishMesh);
  // 漂浮花瓣 InstancedMesh（可撈收集）
  const petalGeo = kernel.prepGeo(kernel.SPH(0.16, 9, 6), kernel.M(0, 0, 0, 0, 0, 0, 1.25, 0.28, 0.85), 0xffffff);
  const NP = 42;
  const petalMesh = new kernel.THREE.InstancedMesh(petalGeo,
    new kernel.THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7,
      emissive: 0xff8fb8, emissiveIntensity: 0.12 }), NP);
  petalMesh.instanceMatrix.setUsage(kernel.THREE.DynamicDrawUsage);
  petalMesh.frustumCulled = false;
  const petals = [];
  for (let i = 0; i < NP; i++) {
    const a = rr(0, kernel.TAU), d = Math.sqrt(rng()) * (r - 1.8);
    petals.push({ x: cx + Math.cos(a) * d, z: cz + Math.sin(a) * d, a: rr(0, 9), sp: rr(0.05, 0.16), ph: rr(0, 9) });
    petalMesh.setColorAt(i, cTmp.set(pick([0xffb7cf, 0xff8fb8, 0xffffff, 0xf2d3dc])));
  }
  kernel.scene.add(petalMesh);
  kernel.anim.pond = { fish, fishMesh, petals, petalMesh, streakMesh,
    feed: { x: px + 3.4, z: pz, t: 0 }, platform: { x: px + 0.6, z: pz } };
}

/* ---------- 華麗度：花拱框景 / 旗串 / 光柱 / 花瓣層 ---------- */
function buildSplendor() {
  kernel.vineArch(0, 27.5, 0, 11.5, 5.8, { cols: [0xff8fb8, 0xffffff, 0xf2a0c0] }); // 出生前景框
  kernel.vineArch(27, -40.5, 0.75, 6.4, 4.2, { cols: [0xffffff, 0xffb7cf, 0xc4e2d4] }); // 池畔拱
  // 花街旗串
  const flagCols = [0xff8fb8, 0xffd23e, 0x6f9fd8, 0xe86a5e, 0x9a7fc9, 0x7dc8a8];
  for (const z of [6, -6, -16]) {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      pts.push([-8.6 + t * 17.2, 5.6 - Math.sin(t * Math.PI) * 0.85, z]);
    }
    putAt('beam', kernel.tube(pts, 0.022, 32), 0, 0, 0, 0x6a5a42);
    for (let i = 1; i < 16; i++) {
      const p = pts[i];
      const sh = new kernel.THREE.Shape();
      sh.moveTo(-0.3, 0); sh.lineTo(0.3, 0); sh.lineTo(0, -0.78); sh.closePath();
      putAt('cloth', new kernel.THREE.ShapeGeometry(sh), p[0], p[1], p[2],
        flagCols[i % flagCols.length], rr(-0.3, 0.3));
    }
  }
  // 特色建築光柱（合併 shader 一 mesh；夜間增強）
  const pillars = [];
  for (const b of kernel.buildings) {
    if (!b.featured) continue;
    const d = kernel.doorWorld(b).out;
    pillars.push(kernel.prepGeo(
      new kernel.THREE.CylinderGeometry(0.55, 1.15, 15, 14, 1, true),
      kernel.M(d.x, 7.5, d.z), 0xffffff));
  }
  if (pillars.length) {
    const mat = new kernel.THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: kernel.THREE.DoubleSide,
      blending: kernel.THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uOn: { value: 0.16 } },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform float uTime,uOn;
        void main(){float a=pow(1.-v.y,1.8)*(.5+.22*sin(v.y*22.-uTime*2.4)+.16*sin(v.x*36.+uTime));
          gl_FragColor=vec4(vec3(1.,.8,.88),a*uOn);}` });
    const mesh = new kernel.THREE.Mesh(
      kernel.THREE.BufferGeometryUtils.mergeGeometries(pillars, false), mat);
    mesh.frustumCulled = false;
    kernel.scene.add(mesh);
    kernel.anim.lightPillars = mesh;
  }
  // 城鎮花瓣粒子層（第二層，大片慢飄；1 draw call）
  const N = 320, pos = new Float32Array(N * 3), dat = [];
  for (let i = 0; i < N; i++) {
    dat.push({ x: rr(-34, 34), y: rr(0.5, 13), z: rr(-26, 44), ph: rr(0, 9), sp: rr(0.22, 0.55) });
    pos.set([dat[i].x, dat[i].y, dat[i].z], i * 3);
  }
  const g = new kernel.THREE.BufferGeometry();
  g.setAttribute('position', new kernel.THREE.BufferAttribute(pos, 3));
  const pts = new kernel.THREE.Points(g, new kernel.THREE.PointsMaterial({
    size: 0.34, map: kernel.tex(kernel.softC, false), transparent: true, opacity: 0.55,
    color: 0xffc4dc, depthWrite: false }));
  pts.frustumCulled = false;
  kernel.scene.add(pts);
  kernel.anim.expPetals = { pts, dat, pos };
}

function buildExpansionProps() {
  rng = kernel.mulberry(20261215);
  buildChests(); buildSeeds(); buildViewpoints();
  buildWindmill(); buildWaterwheel(); buildCampfire();
  buildFlowerGate(); buildLampSwitch(); buildPondLife(); buildSplendor();
  kernel.explore = { chests: CHESTS, seeds: SEEDS, viewpoints: VIEWPOINTS };
}

export function register(context) {
  kernel = context;
  kernel.buildExpansionProps = buildExpansionProps;
}
export async function init(context) {
  kernel = context;
  kernel.explore = { chests: [], seeds: [], viewpoints: [] };
}
