/**
 * 第 56 層 帕尼村與巨樹古道 — Gemini 美術補強（art-polish）
 * 職責：參考圖 art-reference/floor056-pani-dusk.png 的場景元素補齊：
 *       燈籠串（巨樹枝＋街道）、垂藤（巨樹/岩拱/門樓）、溪流（餵水車池）、
 *       垂旗（門樓/棧道，布料擺動）、村口前景棧道框景（西門內兩側欄杆）。
 * 既有不重複：水車本體與轉動在 exploration.js（池畔東岸）、市集/驛站燈籠串在
 *       story-places.js、公會旗在 vegetation.js；本檔只補參考圖有而場景缺的部分。
 * 效能：燈泡/燈罩 InstancedMesh（2 draw）、垂藤合併 1 mesh、繩索/葉卡走既有
 *       bucket 合併、垂旗 8 面各自擺動（遠距隱藏）、溪流 1 mesh。無新增點光源，
 *       發光靠 emissive #FFC857 + 既有 glowPts 假發光 sprite。
 * 碰撞：棧道欄杆/柱與溪岸石加碰撞；燈籠串/垂藤/垂旗都在頭頂或貼牆，不擋主動線。
 * 註冊：main.js 在 exploration 之後、particles 之前 init（glowPts 須在粒子系統
 *       消費前加入）；動畫由 loop.js 呼叫 kernel.updateArtPolish。
 * 依賴（kernel 共享）：CYL, GATE_X, MAT, PLANE, RB, SPH, TAU, TREE, V3, beam,
 *       cnv, collide, collideSeg, composeM, flushBuckets, glowPts, groundH, lerp,
 *       put, rng, rockGeo, rr, scene, supportBox, supportRamp, tex, tube
 * 匯出（kernel 共享）：updateArtPolish
 */

let kernel;
let banners = [];        // {mesh, base, phase, x, z, h}
let streamTex = null;    // 溪流水紋（uv 流動）

const LANTERN = 0xffb95a;  // Gemini 燈籠色
const VINE = 0x3c5a37;     // Gemini 藤色

/* 燈籠串：繩索走 rope bucket，燈泡/燈罩收集後一次 InstancedMesh */
const bulbPts = [];
function lanternString(a, b, sag, n) {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    pts.push([kernel.lerp(a[0], b[0], t),
              kernel.lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag,
              kernel.lerp(a[2], b[2], t)]);
  }
  kernel.put("rope", kernel.tube(pts, .018, 24, 5), 0, 0, 0);
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n;
    const x = kernel.lerp(a[0], b[0], t), z = kernel.lerp(a[2], b[2], t);
    const y = kernel.lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag - .16;
    bulbPts.push([x, y, z]);
    kernel.glowPts.push(new kernel.V3(x, y, z));   // 假發光，不加點光
  }
}

function buildLanternStrings() {
  const { x, z } = kernel.TREE, y0 = kernel.groundH(x, z);
  // 巨樹下層枝椏兩圈燈籠串（參考圖左上巨樹串燈）；半徑避開螺旋棧道外欄（≤11.4）
  [[12.5, y0 + 8.5, 6, .55], [13.5, y0 + 23, 7, .8]].forEach(([r, y, seg, sag]) => {
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * kernel.TAU + .3, a1 = (i + 1) / seg * kernel.TAU + .3;
      lanternString([x + Math.cos(a0) * r, y, z + Math.sin(a0) * r],
                    [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], sag, 6);
    }
  });
  // 街道串燈：橫跨主路（柱位沿用 village.js 既有燈柱，串高在柱頭下）
  const post = (px, pz) => [px, kernel.groundH(px, pz) + 3.85, pz];
  lanternString(post(-20, -5.5), post(-20, 6), .55, 7);      // 廣場西口（出生點視野）
  lanternString(post(-4, -6.5), post(2, 7), .6, 8);          // 廣場斜跨
  lanternString(post(16, 12), post(22, -3), .65, 9);         // 東街
  lanternString([-28.5, kernel.groundH(-28.5, -4.3) + 4.15, -4.3],
                [-28.5, kernel.groundH(-28.5, 4.3) + 4.15, 4.3], .5, 6); // 村口框景柱間
  // InstancedMesh：燈泡（emissive）+ 燈罩（深色錐）
  const bulb = new kernel.THREE.InstancedMesh(
    kernel.SPH(.095, 10, 8),
    new kernel.THREE.MeshStandardMaterial({ color: 0x8a5a1e, emissive: LANTERN,
      emissiveIntensity: 1.6, roughness: .4 }),
    bulbPts.length);
  const cap = new kernel.THREE.InstancedMesh(
    kernel.CONE(.13, .12, 8),
    new kernel.THREE.MeshStandardMaterial({ color: 0x3a2c1e, roughness: .8 }),
    bulbPts.length);
  bulbPts.forEach((p, i) => {
    bulb.setMatrixAt(i, kernel.composeM(p[0], p[1], p[2], { sy: 1.3 }));
    cap.setMatrixAt(i, kernel.composeM(p[0], p[1] + .17, p[2], {}));
  });
  kernel.scene.add(bulb, cap);
}

/* 垂藤：合併成一個 vertex-color mesh（藤色 #3C5A37 深淺變化）+ 葉卡 bucket */
function buildVines() {
  const c = new kernel.Col();
  const shades = [VINE, 0x2f4a2c, 0x4a6b40, 0x35522f];
  function vine(x, y, z, len, sway) {
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      pts.push([x + Math.sin(t * 5 + x) * sway * t, y - len * t,
                z + Math.cos(t * 4 + z) * sway * t]);
    }
    c.put(kernel.tube(pts, .035, 10, 5), shades[(kernel.rng() * 4) | 0], 0, 0, 0);
    for (let i = 1; i <= 3; i++) {           // 葉簇
      const t = i / 3.4;
      kernel.put("leaf", kernel.PLANE(kernel.rr(.55, .95), kernel.rr(.7, 1.1)),
        x + Math.sin(t * 5 + x) * sway * t, y - len * t,
        z + Math.cos(t * 4 + z) * sway * t, { ry: kernel.rr(0, 3) });
    }
  }
  const { x, z } = kernel.TREE, y0 = kernel.groundH(x, z);
  for (let i = 0; i < 30; i++) {             // 巨樹枝椏垂藤（既有 moss 葉卡旁補藤莖）
    const a = kernel.rr(0, kernel.TAU), r = kernel.rr(6, 14);
    vine(x + Math.cos(a) * r, y0 + kernel.rr(23, 32), z + Math.sin(a) * r,
         kernel.rr(3, 6.5), .35);
  }
  for (let i = 0; i < 6; i++) {              // 樹幹表面攀藤（貼幹螺旋向上）
    const a0 = i / 6 * kernel.TAU + .5, pts = [];
    for (let j = 0; j <= 6; j++) {
      const t = j / 6, a = a0 + t * 1.6, r = 4.9 - t * 2.2;
      pts.push([x + Math.cos(a) * r, y0 + .5 + t * 13, z + Math.sin(a) * r]);
    }
    c.put(kernel.tube(pts, .06, 18, 5), shades[i % 4], 0, 0, 0);
  }
  const az = 4 + 7 * Math.sin((-63 + 40) * .018);   // 峽谷岩拱（canyon.js 同式）
  for (let i = 0; i < 10; i++) {
    const s = i % 2 ? 1 : -1;
    vine(-63 + kernel.rr(-1.5, 1.5), 11.5 + kernel.rr(0, 2.5),
         az + s * kernel.rr(6, 10), kernel.rr(2.5, 5), .3);
  }
  [-1, 1].forEach(s => {                     // 西門門柱垂藤（貼柱，不入門洞）
    for (let i = 0; i < 3; i++)
      vine(kernel.GATE_X + 1.05, 7.6, s * (4.55 + kernel.rr(-.5, .5)),
           kernel.rr(2, 3.6), .18);
  });
  const m = c.mesh(); m.castShadow = false; kernel.scene.add(m);
}

/* 垂旗：三色布面（參考圖紅/赭/藍垂旗），頂邊固定、下擺 sin 擺動 */
function bannerTex(base, trim) {
  return kernel.tex(kernel.cnv(128, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, base); gr.addColorStop(.5, trim); gr.addColorStop(1, base);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(240,220,180,.85)"; g.lineWidth = 4;
    g.strokeRect(9, 9, w - 18, h - 30);
    g.fillStyle = "rgba(240,220,180,.9)";
    g.save(); g.translate(w / 2, h * .36); g.rotate(Math.PI / 4);
    g.fillRect(-17, -17, 34, 34); g.restore();
    g.beginPath();                            // 燕尾缺口
    g.moveTo(0, h); g.lineTo(w / 2, h - 34); g.lineTo(w, h);
    g.lineTo(w, h + 2); g.lineTo(0, h + 2); g.closePath();
    g.globalCompositeOperation = "destination-out"; g.fill();
    g.globalCompositeOperation = "source-over";
  }), false);
}
function hangBanner(x, y, z, ry, w, h, mat, phase) {
  const g = new kernel.THREE.PlaneGeometry(w, h, 6, 10);
  g.translate(0, -h / 2, 0);
  const mesh = new kernel.THREE.Mesh(g, mat);
  mesh.position.set(x, y, z); mesh.rotation.y = ry; mesh.castShadow = true;
  kernel.scene.add(mesh);
  banners.push({ mesh, base: g.attributes.position.array.slice(), phase, x, z, h });
  // 橫桿
  kernel.put("log", kernel.CYL(.035, .035, w + .3, 7), x, y + .04, z,
             { rz: Math.PI / 2, ry });
}
function buildBanners() {
  const mats = [["#8a3428", "#b8543f"], ["#b06a28", "#d98a3a"], ["#26485c", "#3a6b82"]]
    .map(([a, b]) => new kernel.THREE.MeshStandardMaterial({
      map: bannerTex(a, b), side: kernel.THREE.DoubleSide, roughness: .85,
      metalness: 0, alphaTest: .4 }));
  let i = 0; const M = () => mats[i++ % 3];
  [-1, 1].forEach(s =>                       // 西門內側門樓垂旗（底邊 y4.6，不擋門洞）
    hangBanner(kernel.GATE_X + 1.0, 7.2, s * 3.4, Math.PI / 2, .95, 2.6, M(), s));
  [[36.14, 4.59], [35.86, -.59]].forEach(p => // 東門柱（village.js 小門柱位換算）
    hangBanner(p[0] - .55, kernel.groundH(p[0], p[1]) + 5.2, p[1], -Math.PI / 2, .85, 2.3, M(), p[1]));
  [[-12.57, -35.47], [-7.83, -33.33]].forEach(p => // 北門柱
    hangBanner(p[0], kernel.groundH(p[0], p[1]) + 5.2, p[1], 2.72 + Math.PI / 2, .85, 2.3, M(), p[0]));
  [[-21.47, -68.73], [-22.06, -71.36]].forEach(p => // 巨樹棧道入口柱（stairPt(0,±1.35)）
    hangBanner(p[0], kernel.groundH(p[0], p[1]) + 2.45, p[1], .3, .7, 1.7, M(), p[0]));
}

/* 溪流：南側岩壁下小溪餵入水車池（水車本體已在 exploration 轉動） */
function buildStream() {
  const path = [[39, 41], [37.5, 36], [35.8, 32], [34.9, 29.5], [34.4, 27.2]];
  const pos = [], uv = [], idx = [];
  path.forEach((p, i) => {
    const q = path[Math.min(i + 1, path.length - 1)], o = path[Math.max(i - 1, 0)];
    let dx = q[0] - o[0], dz = q[1] - o[1]; const L = Math.hypot(dx, dz) || 1;
    dx /= L; dz /= L;
    const wHalf = .62, y = kernel.groundH(p[0], p[1]) + .07;
    pos.push(p[0] - dz * wHalf, y, p[1] + dx * wHalf,
             p[0] + dz * wHalf, y, p[1] - dx * wHalf);
    uv.push(0, i * 1.4, 1, i * 1.4);
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    // 岸石（低矮、加碰撞，溪面本身可涉）
    [-1, 1].forEach(s => {
      if ((i + (s > 0)) % 2) return;
      const bx = p[0] + s * dz * (wHalf + .35), bz = p[1] - s * dx * (wHalf + .35);
      const g = kernel.rockGeo(i * 3.1 + s, 9, .42, .35);
      const oo = { sx: kernel.rr(.5, .8), sy: .38, sz: .55, ry: kernel.rr(0, 3), uv: 1.3 };
      kernel.put("rock", g, bx, kernel.groundH(bx, bz) + .12, bz, oo);
      kernel.collide(bx, bz, .42, { y1: kernel.groundH(bx, bz) + .55, kind: "creekrock", los: false });
    });
  });
  const g = new kernel.THREE.BufferGeometry();
  g.setAttribute("position", new kernel.THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new kernel.THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  streamTex = kernel.tex(kernel.cnv(128, 128, (c2, w, h) => {
    c2.fillStyle = "#2e5a6b"; c2.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      c2.strokeStyle = i % 3 ? "rgba(190,230,240,.35)" : "rgba(255,200,140,.30)";
      c2.lineWidth = 1 + kernel.rng() * 2;
      const x = kernel.rng() * w, y = kernel.rng() * h;
      c2.beginPath(); c2.moveTo(x, y); c2.lineTo(x + (kernel.rng() - .5) * 8, y + 18 + kernel.rng() * 30); c2.stroke();
    }
  }));
  const water = new kernel.THREE.Mesh(g, new kernel.THREE.MeshStandardMaterial({
    map: streamTex, color: 0x9fc4cc, roughness: .15, metalness: .55,
    emissive: 0x0d2a33, emissiveIntensity: .45, transparent: true, opacity: .94 }));
  water.receiveShadow = true; kernel.scene.add(water);
}

/* 村口前景棧道框景：西門內兩側木棧道＋欄杆＋框景柱（主路中央保持暢通） */
function buildGateBoardwalk() {
  [-1, 1].forEach(s => {
    const zc = s * 3.6, x0 = -34, x1 = -26.5;
    for (let x = x0; x < x1; x += .52) {      // 棧板
      const y = kernel.groundH(x + .26, zc);
      kernel.put("wood", kernel.RB(.48, .09, 1.45, .015), x + .26, y + .1, zc,
                 { uv: 1, ry: (kernel.rng() - .5) * .02 });
    }
    const ym = kernel.groundH((x0 + x1) / 2, zc);
    kernel.supportBox((x0 + x1) / 2, zc, (x1 - x0) / 2, .72, 0, ym + .145,
                      { kind: "boardwalk", thick: .16 });
    kernel.supportRamp(x1, zc, ym + .145, x1 + 1.1, zc, kernel.groundH(x1 + 1.1, zc) + .02,
                       1.4, { kind: "boardwalk", thick: .14 });
    const railZ = s * 4.3, posts = [];
    for (let x = x0 + .3; x <= x1; x += 1.85) {
      const y = kernel.groundH(x, railZ);
      kernel.put("log", kernel.CYL(.06, .075, 1.15, 8), x, y + .62, railZ);
      kernel.put("log", kernel.CYL(.075, .075, .07, 8), x, y + 1.22, railZ);
      kernel.collide(x, railZ, .13, { y1: y + 1.25, kind: "railpost", los: false });
      posts.push([x, y, railZ]);
    }
    for (let i = 1; i < posts.length; i++) {  // 上下繩欄（參考圖繩欄棧道）
      const a = posts[i - 1], b = posts[i];
      kernel.beam("rope", [a[0], a[1] + 1.12, a[2]], [b[0], b[1] + 1.12, b[2]], .032);
      kernel.beam("rope", [a[0], a[1] + .62, a[2]], [b[0], b[1] + .62, b[2]], .026);
    }
    kernel.collideSeg(x0 + .3, railZ, x1, railZ, .07,
      { y0: ym + .1, y1: ym + 1.2, kind: "rail", los: false });
    // 框景柱（棧道東端，掛燈籠串端點；柱身加碰撞）
    const fx = -28.5, fy = kernel.groundH(fx, railZ);
    kernel.put("log", kernel.CYL(.11, .14, 4.3, 10), fx, fy + 2.15, railZ, { uvy: 2, uv: 1 });
    kernel.put("log", kernel.CYL(.05, .05, .9, 7), fx, fy + 4.05, railZ - s * .35,
               { rx: Math.PI / 2 });
    kernel.collide(fx, railZ, .2, { y1: fy + 4.3, kind: "framepost", los: false });
  });
}

function updateArtPolish(dt, time) {
  if (streamTex) streamTex.offset.y -= dt * .45;   // 溪水往池塘流
  const px = kernel.P ? kernel.P.pos.x : 0, pz = kernel.P ? kernel.P.pos.z : 0;
  banners.forEach(b => {
    b.mesh.visible = Math.hypot(px - b.x, pz - b.z) < 95;
    if (!b.mesh.visible) return;
    const p = b.mesh.geometry.attributes.position, base = b.base;
    for (let j = 0; j < p.count; j++) {
      const bx = base[j * 3], by = base[j * 3 + 1], t = -by / b.h;
      p.setZ(j, Math.sin(time * 3.1 + b.phase + t * 4.2 + bx * 2.4) * .11 * t
              + Math.sin(time * 5.3 + b.phase * 2 + t * 7) * .035 * t);
      p.setX(j, bx + Math.sin(time * 2.2 + b.phase + t * 3) * .03 * t);
    }
    p.needsUpdate = true;
  });
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時呼叫。 */
export function register(context) {
  kernel = context;
  kernel.updateArtPolish = updateArtPolish;
}

/** 依序建造補強元素；須在 particles init 前（glowPts）執行。 */
export async function init(context) {
  kernel = context;
  buildGateBoardwalk();
  buildLanternStrings();
  buildVines();
  buildBanners();
  buildStream();
  kernel.flushBuckets(kernel.scene, true);
}
