/**
 * 第 47 層 回憶之丘與繁花之城 — 美術補強（Gemini 回饋）
 * 職責：出生點/廣場入口木造攀花棚架（前景框景）＋飄落花瓣（InstancedMesh）
 *       ＋噴泉廣場 4 組木製花槽長椅與鑄鐵花籃路燈（Gemini 美術審查）
 * 來源：Gemini 美術回饋 2026-12-15（參考圖 art-reference/floor047-floria-flowers.jpg）
 * 依賴（kernel 共享）：BOX, M, MM, RBOX, SPH, TAU, anim, colBox, groundH, hedgeGeo, lampPost, mulberry, player, put, reduced, scene, tube
 * 匯出（kernel 共享）：buildArtPolish, updateArtPolish
 * 效能：棚架與廣場家具全部走 kernel.put 幾何批次合併（不新增 draw call）；
 *       花瓣單一 InstancedMesh（+1 draw call），既有 Points 花瓣已減量抵銷。
 *       不加碰撞、不擋主動線（立柱在街道兩側 x=±4.8）。
 */

let kernel;
let petalMesh = null;
let petalDat = [];

const ROSE_COLS = [0xff6b9d, 0xfff9f0, 0xffc83d, 0xff8fb8];
const LEAF_COLS = [0x66b84c, 0x3b7a4a, 0x4c9a52];
const WISTERIA = [0xa882f5, 0x8f6fe0, 0xc0a4f8];

/* 噴泉廣場家具（Gemini）：紅磚環 r=6.4（圓心 0,20）外 +1.5m → r=7.9 處 4 組
   木製花槽長椅（座面朝噴泉、花槽作靠背）＋鑄鐵花籃路燈（複用 lampPost）。
   角度避開既有路燈/長椅/推車/吟遊詩人站位與南北主街、東西向通道（不擋動線）；
   NW 組取 205° 避開 (-9,17) 推車。全件 put 合批 + colBox/colCircle 碰撞。 */
function buildPlazaGroups() {
  const R = kernel.mulberry(47048);
  const rr = (a, b) => a + R() * (b - a);
  const groups = [
    { deg: -32, lampSide: 1 },   // NE
    { deg: 205, lampSide: -1 },  // NW（避推車）
    { deg: 32, lampSide: -1 },   // SE
    { deg: 148, lampSide: 1 },   // SW
  ];
  kernel.anim.plazaGroups = [];
  for (const g of groups) {
    const th = g.deg * Math.PI / 180;
    const ux = Math.cos(th), uz = Math.sin(th);       // 徑向外
    const vx = -Math.sin(th), vz = Math.cos(th);      // 切向
    const cx = ux * 7.9, cz = 20 + uz * 7.9;          // 紅磚環 6.4 + 1.5m
    const ry = -th - Math.PI / 2;                     // 本地 +x=切向、+z=朝噴泉
    const base = kernel.M(cx, kernel.groundH(cx, cz), cz, ry);
    const P = (mat, geo, lx, ly, lz, col, rx = 0) =>
      kernel.put(mat, geo, kernel.MM(base, kernel.M(lx, ly, lz, 0, rx, 0)), col);
    // 木製花槽（靠背側，本地 -z）
    P("wood", kernel.RBOX(2.3, .58, .46, .04), 0, .34, -.44, 0x8a6844);
    P("beam", kernel.RBOX(2.42, .09, .56, .03), 0, .66, -.44, 0x6a4a2c);
    P("solid", kernel.BOX(2.14, .07, .34), 0, .68, -.44, 0x3d2c1e);
    for (let i = 0; i < 6; i++) P("beam", kernel.BOX(.07, .5, .03), -1 + i * .4, .34, -.20, 0x6a4a2c);
    for (const sx of [-1, 1]) P("metal", kernel.BOX(.08, .62, .5), sx * 1.12, .34, -.44, 0x2e3a3c);
    for (const hx of [-.85, -.3, .3, .85])
      kernel.put("canopy", kernel.hedgeGeo(),
        kernel.MM(base, kernel.M(hx, .84, -.44, rr(0, 3), 0, 0, .34, .32, .30)),
        LEAF_COLS[(R() * 3) | 0]);
    for (let i = 0; i < 14; i++)
      P("solid", kernel.SPH(rr(.05, .075), 7, 5), rr(-1.05, 1.05), rr(.94, 1.1), -.44 + rr(-.14, .14),
        ROSE_COLS[(R() * 4) | 0]);
    // 座面木條 + 靠背
    for (const pz of [.02, .20, .38]) P("wood", kernel.RBOX(2.2, .07, .15, .03), 0, .46, pz, 0x9a7450);
    P("beam", kernel.RBOX(2.2, .1, .06, .02), 0, .40, .46, 0x7a5636);
    for (const py of [.84, 1.02]) P("wood", kernel.RBOX(2.2, .11, .05, .02), 0, py, -.16, 0x9a7450, -.12);
    // 鑄鐵側架/扶手/靠背柱
    for (const sx of [-1, 1]) {
      P("metal", kernel.BOX(.07, .46, .07), sx * 1.02, .23, .38, 0x2e3a3c);
      P("metal", kernel.BOX(.07, .46, .07), sx * 1.02, .23, -.05, 0x2e3a3c);
      P("metal", kernel.BOX(.06, .06, .55), sx * 1.02, .12, .16, 0x2e3a3c);
      P("metal", kernel.BOX(.07, .06, .62), sx * 1.02, .68, .16, 0x2e3a3c);
      P("metal", kernel.BOX(.06, .22, .06), sx * 1.02, .57, .40, 0x2e3a3c);
      P("metal", kernel.BOX(.06, .66, .06), sx * 1.02, .78, -.18, 0x2e3a3c);
    }
    kernel.colBox(cx + ux * .08, cz + uz * .08, 1.18, .60, ry);
    // 鑄鐵花籃路燈（切向端外側，lampPost 自帶 colCircle 碰撞與夜間光源登記）
    const lx = cx + vx * g.lampSide * 1.35 + ux * .35;
    const lz = cz + vz * g.lampSide * 1.35 + uz * .35;
    kernel.lampPost(lx, lz);
    // 登記可坐長椅（座面中心朝噴泉）
    if (kernel.anim.benches) kernel.anim.benches.push({
      x: cx - ux * .18, z: cz - uz * .18, ry: Math.atan2(-ux, -uz),
      y: kernel.groundH(cx, cz),
    });
    kernel.anim.plazaGroups.push({ x: cx, z: cz, deg: g.deg, lampX: lx, lampZ: lz });
  }
}

function buildArtPolish() {
  buildPlazaGroups();
  const R = kernel.mulberry(47047);
  const rr = (a, b) => a + R() * (b - a);
  // 棚架中心：出生點 (0,30.5) 北側、廣場南入口，初見即前景框景
  const cx = 0, cz = 28.5, gy = kernel.groundH(cx, cz);
  const PX = 4.8, PZ = 1.25, PH = 4.55; // 立柱半寬/半深/高

  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = cx + sx * PX, z = cz + sz * PZ;
    kernel.put("stone", kernel.RBOX(.78, .5, .78, .06), kernel.M(x, gy + .25, z), 0xf4efe6); // 白石柱礎
    kernel.put("beam", kernel.RBOX(.34, PH, .34, .04), kernel.M(x, gy + PH / 2 + .18, z), 0x7a5636); // 立柱
    kernel.put("beam", kernel.RBOX(.46, .22, .46, .04), kernel.M(x, gy + PH + .28, z), 0x6a4a2c); // 柱頭
    // 斜撐（朝內上方）
    kernel.put("beam", kernel.BOX(.16, 1.7, .16),
      kernel.M(x - sx * .52, gy + PH - .55, z, 0, 0, sx * .72), 0x7a5636);
    kernel.put("beam", kernel.BOX(.16, 1.7, .16),
      kernel.M(x, gy + PH - .55, z - sz * .52, 0, sz * .72, 0), 0x7a5636);
    // 玫瑰藤螺旋攀柱
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14, a = t * kernel.TAU * 2.2 + (sx > 0 ? 1.4 : 0);
      pts.push([x + Math.cos(a) * .26, gy + .35 + t * (PH - .2), z + Math.sin(a) * .26]);
    }
    kernel.put("canopy", kernel.tube(pts, .035, 42), kernel.M(), 0x3b7a4a);
    for (let i = 0; i < 16; i++) {
      const t = R(), a = t * kernel.TAU * 2.2 + rr(-.5, .5);
      const lx = x + Math.cos(a) * rr(.24, .4), ly = gy + .4 + t * (PH - .1), lz = z + Math.sin(a) * rr(.24, .4);
      kernel.put("canopy", kernel.SPH(rr(.13, .22), 8, 6),
        kernel.M(lx, ly, lz, rr(0, 3), 0, 0, 1.25, .62, 1), LEAF_COLS[(R() * 3) | 0]);
      if (R() > .42) kernel.put("solid", kernel.SPH(rr(.075, .115), 8, 6),
        kernel.M(lx + rr(-.1, .1), ly + rr(-.06, .12), lz + rr(-.1, .1)), ROSE_COLS[(R() * 4) | 0]);
    }
  }
  // 橫樑（跨街）×3 + 縱樑 ×2 + 椽條 ×7
  for (const dz of [-PZ, 0, PZ])
    kernel.put("beam", kernel.RBOX(PX * 2 + 1.3, .3, .26, .04), kernel.M(cx, gy + PH + .52, cz + dz), 0x7a5636);
  for (const sx of [-1, 1])
    kernel.put("beam", kernel.RBOX(.26, .3, PZ * 2 + 1.1, .04), kernel.M(cx + sx * PX, gy + PH + .52, cz), 0x7a5636);
  for (let i = 0; i < 7; i++) {
    const x = cx - PX + i * (PX * 2 / 6);
    kernel.put("wood", kernel.RBOX(.17, .15, PZ * 2 + 1.5, .03), kernel.M(x, gy + PH + .8, cz), 0x8a6844);
  }
  // 樑上玫瑰藤 + 葉簇（沿三道橫樑）
  for (const dz of [-PZ, 0, PZ]) {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      pts.push([cx - PX - .4 + t * (PX * 2 + .8), gy + PH + .72 + Math.sin(t * 19 + dz) * .07, cz + dz + Math.cos(t * 15) * .16]);
    }
    kernel.put("canopy", kernel.tube(pts, .04, 48), kernel.M(), 0x3b7a4a);
    for (let i = 0; i < 26; i++) {
      const x = cx + rr(-PX - .3, PX + .3), y = gy + PH + rr(.55, .95), z = cz + dz + rr(-.3, .3);
      kernel.put("canopy", kernel.SPH(rr(.15, .26), 8, 6),
        kernel.M(x, y, z, rr(0, 3), 0, 0, 1.3, .6, 1), LEAF_COLS[(R() * 3) | 0]);
      if (R() > .38) kernel.put("solid", kernel.SPH(rr(.08, .12), 8, 6),
        kernel.M(x + rr(-.14, .14), y + rr(-.05, .14), z + rr(-.14, .14)), ROSE_COLS[(R() * 4) | 0]);
    }
  }
  // 垂紫藤（樑下垂簇，避開中央通道上方淨空 >3.4m）
  for (let i = 0; i < 16; i++) {
    const sx = i % 2 ? 1 : -1;
    const x = cx + sx * rr(2.6, PX + .2), z = cz + rr(-PZ - .2, PZ + .2);
    const topY = gy + PH + .45, len = rr(.75, 1.25);
    kernel.put("canopy", kernel.tube([[x, topY, z], [x + rr(-.05, .05), topY - len * .55, z], [x, topY - len, z]], .02, 8),
      kernel.M(), 0x3b7a4a);
    for (let k = 0; k < 6; k++) {
      const t = k / 5;
      kernel.put("solid", kernel.SPH(.13 * (1 - t * .55), 8, 6),
        kernel.M(x + rr(-.05, .05), topY - .14 - t * (len - .2), z + rr(-.05, .05), 0, 0, 0, 1, 1.35, 1),
        WISTERIA[(R() * 3) | 0]);
    }
  }

  /* 飄落花瓣：單一 InstancedMesh，粉/白/黃，風吹飄移+旋轉（updateArtPolish） */
  const N = kernel.reduced ? 110 : 170;
  const geo = new kernel.THREE.PlaneGeometry(.17, .115, 3, 1);
  const gp = geo.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setZ(i, Math.pow(Math.abs(gp.getX(i)) / .085, 2) * .028); // 瓣面微彎
  geo.computeVertexNormals();
  const mat = new kernel.THREE.MeshStandardMaterial({
    roughness: .8, metalness: 0, side: kernel.THREE.DoubleSide,
    transparent: true, opacity: .94, emissive: 0xffffff, emissiveIntensity: .07,
  });
  petalMesh = new kernel.THREE.InstancedMesh(geo, mat, N);
  petalMesh.instanceMatrix.setUsage(kernel.THREE.DynamicDrawUsage);
  petalMesh.frustumCulled = false;
  const c = new kernel.THREE.Color();
  const cols = [0xff6b9d, 0xfff9f0, 0xffc83d, 0xffb7cf];
  petalDat = [];
  for (let i = 0; i < N; i++) {
    petalDat.push({
      x: rr(-24, 24), y: rr(.4, 7.5), z: cz + rr(-26, 14),
      ph: rr(0, kernel.TAU), sp: rr(.32, .72), sw: rr(.5, 1.3),
      rx: rr(1.2, 2.6), ry: rr(.8, 2.0), s: rr(.8, 1.35),
    });
    petalMesh.setColorAt(i, c.set(cols[(R() * cols.length) | 0]));
  }
  kernel.scene.add(petalMesh);
  kernel.anim.artPetals = petalMesh;
}

function updateArtPolish(t, dt) {
  if (!petalMesh || !kernel.player) return;
  const px = kernel.player.pos.x, pz = kernel.player.pos.z;
  for (let i = 0; i < petalDat.length; i++) {
    const s = petalDat[i];
    s.y -= s.sp * dt;
    /* 陣風同步花海風浪：波前掃過時飄瓣加速（池化重生不變） */
    const gust = 0.65 + 0.9 * Math.pow(Math.sin(t * 0.85 - (s.x * 0.85 + s.z * 0.52) * 0.085) * 0.5 + 0.5, 2.2);
    s.x += (Math.sin(t * 1.25 + s.ph) * s.sw + 1.05 * gust) * dt; // 風向 +X
    s.z += Math.cos(t * 1.02 + s.ph * 1.7) * s.sw * .75 * dt;
    const gy = kernel.groundH(s.x, s.z);
    if (s.y < gy + .07 || Math.hypot(s.x - px, s.z - pz) > 46) {
      s.x = px + (Math.random() * 44 - 26); // 上風側重生
      s.z = pz + (Math.random() * 40 - 24);
      s.y = kernel.groundH(s.x, s.z) + 3.5 + Math.random() * 5;
    }
    petalMesh.setMatrixAt(i, kernel.M(
      s.x + Math.sin(t * 2.4 + s.ph * 3) * .3, s.y, s.z,
      t * s.ry + s.ph, t * s.rx + s.ph * 2, Math.sin(t * 1.8 + s.ph) * .9, s.s));
  }
  petalMesh.instanceMatrix.needsUpdate = true;
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.buildArtPolish = buildArtPolish;
  kernel.updateArtPolish = updateArtPolish;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;
}
