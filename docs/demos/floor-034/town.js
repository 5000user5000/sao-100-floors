// 第 34 層 3D 哨站鎮 — 場景建置（程序化為主、共用 GLB 延遲熱替換）
// ai_assisted: true | ai_role: 人類層主定空間拓撲與調色盤，AI 協助實作，待層主逐字審校 | human_curator: @jacky013579
// 佈局來源：floors/floor-034/map.yaml 哨站鎮 9 地標，場景縮放 0.38（鎮半徑 450m → 171m，可玩密度）
// 座標轉換：map x 東 / y 北 → three.js X 東 / Z = -北
import { ZONE_DEFS, bandOf, bossRoute } from "./ecology.js";

export const SCALE = 0.38;
const P = (x, y) => ({ x: x * SCALE, z: -y * SCALE });
export const LANDMARKS = {
  plaza:   { ...P(0, 0),       name: "轉移門廣場" },
  board:   { ...P(30, 40),     name: "獵場告示板" },
  auction: { ...P(120, 80),    name: "競標所" },
  scale:   { ...P(160, -60),   name: "獵獲秤重所" },
  workshop:{ ...P(200, -110),  name: "皮革工坊" },
  inn:     { ...P(-90, -70),   name: "旅店" },
  record:  { ...P(-180, 60),   name: "生態紀錄所" },
  office:  { ...P(60, 130),    name: "獵場監辦公室" },
  tower:   { ...P(-350, 350),  name: "哨塔" },
  gateN:   { x: 0, z: -168,    name: "北獸道門（B 區）" },
  gateNW:  { x: -119, z: -119, name: "西北獸道門（A 區）" },
  gateSW:  { x: -119, z: 119,  name: "西南獸道門（D 區）" },
  market:  { x: -20, z: 18,    name: "市場" }
};
export const FENCE_R = 171;

// art-prompts.md PBR 調色盤
const PAL = {
  dirt: 0x6b5b47, pine: 0x8a6f52, hide: 0x7a5a3e, stone: 0x73777c,
  steel: 0xb0b6bc, mithril: 0xc9cdd4, amber: 0xc47b2b, wet: 0x4a4038,
  plaster: 0xe6dcc4, roof: 0x7a4a3a, grass: 0x5e7a44, pineDark: 0x2e4a34
};

function canvasTexture(THREE, w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { canvas: c, tex };
}
function signTexture(THREE, text) {
  return canvasTexture(THREE, 512, 128, (g, w, h) => {
    g.fillStyle = "#4e3823"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#d8c98a"; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = "#f2efe4"; g.textAlign = "center"; g.textBaseline = "middle";
    g.font = "700 56px 'Noto Sans TC',sans-serif";
    g.fillText(text, w / 2, h / 2 + 2);
  }).tex;
}

export function buildTown(THREE, scene, onNotice) {
  const colliders = []; // {x,z,r} 圓形碰撞體
  const group = new THREE.Group();
  scene.add(group);
  const mat = (color, rough = 0.9, metal = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const box = (w, h, d, m, x, y, z, ry = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z); mesh.rotation.y = ry;
    mesh.castShadow = true; mesh.receiveShadow = true;
    group.add(mesh); return mesh;
  };

  /* ---------- 天空、上層底盤、光 ---------- */
  scene.background = new THREE.Color(0x9fc4d8);
  scene.fog = new THREE.Fog(0xa8c4cc, 190, 720);
  const hemi = new THREE.HemisphereLight(0xcfe4ee, 0x5e6e4a, 0.95);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.5);
  sun.position.set(120, 170, 60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -190; sun.shadow.camera.right = 190;
  sun.shadow.camera.top = 190; sun.shadow.camera.bottom = -190;
  sun.shadow.camera.far = 520; sun.shadow.bias = -0.0006;
  scene.add(sun);
  // 上層底盤陰影（鋼鐵可見度 30%：底盤＋護欄＋哨塔）
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(640, 48),
    new THREE.MeshStandardMaterial({ color: 0x4c545c, roughness: 0.7, metalness: 0.55, side: THREE.DoubleSide })
  );
  disc.rotation.x = Math.PI / 2; disc.position.y = 150;
  scene.add(disc);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(640, 4, 8, 72),
    mat(PAL.steel, 0.45, 0.7)
  );
  rim.rotation.x = Math.PI / 2; rim.position.y = 150;
  scene.add(rim);

  /* ---------- 地面（Canvas 貼圖：廣場石板＋獸道走向） ---------- */
  const groundTex = canvasTexture(THREE, 1024, 1024, (g, w, h) => {
    g.fillStyle = "#5e7a44"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${60 + Math.random() * 60},${95 + Math.random() * 55},${40 + Math.random() * 35},.5)`;
      g.fillRect(Math.random() * w, Math.random() * h, 3, 3);
    }
    const cx = w / 2, cy = h / 2, s = w / 760; // 世界 ±380m → 貼圖
    const W = (x, z) => [cx + x * s, cy + z * s];
    // 鎮內夯土
    g.fillStyle = "#7d6c50";
    g.beginPath(); g.arc(cx, cy, FENCE_R * s, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 5000; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * FENCE_R * s;
      g.fillStyle = `rgba(${105 + Math.random() * 45},${88 + Math.random() * 35},${58 + Math.random() * 26},.55)`;
      g.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3, 3);
    }
    // 獸道（泥土色帶往三個出口＋鎮內主路）
    g.strokeStyle = "#6b5b47"; g.lineCap = "round";
    const road = (x1, z1, x2, z2, width) => {
      g.lineWidth = width * s; g.beginPath();
      const [ax, ay] = W(x1, z1), [bx, by] = W(x2, z2);
      g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    };
    road(0, 0, 0, -380, 10); road(0, 0, -270, -270, 8); road(0, 0, -270, 270, 7);
    road(0, 0, 76, 42, 6); road(0, 0, -68, -23, 6); road(0, 0, 46, -30, 6);
    // 廣場石板
    g.fillStyle = "#8b8d88";
    g.beginPath(); g.arc(cx, cy, 21 * s, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(70,72,70,.65)"; g.lineWidth = 1.4;
    for (let r = 4; r <= 21; r += 3.4) { g.beginPath(); g.arc(cx, cy, r * s, 0, Math.PI * 2); g.stroke(); }
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2;
      g.beginPath(); g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a) * 21 * s, cy + Math.sin(a) * 21 * s); g.stroke();
    }
  }).tex;
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(380, 64),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  group.add(ground);

  /* ---------- 遠景五區色帶（隨生態指數變色） ---------- */
  const zoneDir = { A: [-0.72, -0.69], B: [0, -1], C: [0.72, -0.69], D: [-0.72, 0.72], E: [0.28, 0.96] };
  const zoneBands = {};
  for (const z of ZONE_DEFS) {
    const [dx, dz] = zoneDir[z.id];
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(150, 40),
      new THREE.MeshStandardMaterial({ color: 0x5e7a44, roughness: 1, transparent: true, opacity: 0.55 })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(dx * 430, 0.4, dz * 430);
    group.add(m);
    zoneBands[z.id] = m;
  }

  /* ---------- 程序建築 ---------- */
  function house(x, z, w, d, hgt, wallColor, roofColor, ry = 0, sign = null) {
    const g = new THREE.Group();
    g.position.set(x, 0, z); g.rotation.y = ry;
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, d), mat(wallColor, 0.95));
    walls.position.y = hgt / 2; walls.castShadow = walls.receiveShadow = true;
    // 石砌基座＋木樑
    const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.8, d + 0.5), mat(PAL.stone, 1));
    base.position.y = 0.4; base.castShadow = base.receiveShadow = true;
    const roofH = Math.min(w, d) * 0.52;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 0.7, roofH, 4), mat(roofColor, 0.95));
    roof.position.y = hgt + roofH / 2; roof.rotation.y = Math.PI / 4;
    roof.scale.set(w / Math.hypot(w, d) * 1.42, 1, d / Math.hypot(w, d) * 1.42);
    roof.castShadow = true;
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.25, 0.1), mat(0x4e3823, 0.9));
    door.position.set(0, 1.12, d / 2 + 0.06);
    g.add(walls, base, roof, door);
    // 窗（暖光）
    const winMat = new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xffb84d, emissiveIntensity: 0.85 });
    const nWin = Math.max(2, Math.floor(w / 3.4));
    for (let i = 0; i < nWin; i++) {
      const wx = -w / 2 + (i + 0.5) * (w / nWin);
      if (Math.abs(wx) < 1.1) continue;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.05, 0.08), winMat);
      win.position.set(wx, hgt * 0.58, d / 2 + 0.05);
      g.add(win);
    }
    if (sign) {
      const sp = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(6.4, w * 0.72), 1.5),
        new THREE.MeshStandardMaterial({ map: signTexture(THREE, sign), roughness: 0.9 })
      );
      sp.position.set(0, hgt - 0.4, d / 2 + 0.12);
      g.add(sp);
    }
    group.add(g);
    colliders.push({ x, z, r: Math.hypot(w, d) / 2 * 0.82 });
    return g;
  }
  const proxies = {};
  proxies.inn = house(LANDMARKS.inn.x, LANDMARKS.inn.z, 13, 10, 6.4, PAL.plaster, PAL.roof, 0.5, "旅店");
  proxies.auction = house(LANDMARKS.auction.x, LANDMARKS.auction.z, 12, 9, 5.8, 0xdcc8a8, 0x5e4a6e, -0.6, "競標所");
  house(LANDMARKS.office.x, LANDMARKS.office.z, 10, 8, 5.2, PAL.plaster, 0x4a5a6e, 0.25, "獵場監辦公室");
  house(LANDMARKS.scale.x, LANDMARKS.scale.z, 11, 8, 4.6, 0xcbb894, PAL.roof, -0.35, "獵獲秤重所");
  proxies.workshop = house(LANDMARKS.workshop.x, LANDMARKS.workshop.z, 11, 9, 5.0, 0xb59a78, 0x5e4030, -0.9, "皮革工坊");
  house(LANDMARKS.record.x, LANDMARKS.record.z, 10, 8, 4.8, 0xd8e0cc, 0x3f5a4a, 0.7, "生態紀錄所");
  // 收容棚（紀錄所旁）
  const shed = new THREE.Group(); shed.position.set(LANDMARKS.record.x - 9, 0, LANDMARKS.record.z + 5);
  const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(7, 0.18, 5), mat(PAL.hide, 1));
  shedRoof.position.y = 2.7; shedRoof.rotation.z = 0.1; shedRoof.castShadow = true;
  shed.add(shedRoof);
  for (const [px, pz] of [[-3.2, -2.2], [3.2, -2.2], [-3.2, 2.2], [3.2, 2.2]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.7, 8), mat(PAL.pine));
    post.position.set(px, 1.35, pz); shed.add(post);
  }
  group.add(shed);
  // 民居群（填充鎮容，避開主路）
  const homes = [
    [-46, -34, 0.4], [-58, 6, 1.1], [-30, 48, -0.3], [8, 58, 0.15], [44, 34, -0.8],
    [66, -6, 0.9], [34, -66, 0.2], [-16, -58, -0.5], [92, 18, 0.6], [-88, -44, 0.9],
    [104, -44, -0.2], [-104, 34, 0.3], [58, 78, 0.5], [-52, 84, -0.6]
  ];
  for (const [hx, hz, ry] of homes)
    house(hx, hz, 7 + (Math.abs(hx * 7) % 3), 6, 4.2 + (Math.abs(hz) % 3) * 0.5,
      [PAL.plaster, 0xdcc8a8, 0xcdbb9c][Math.abs(hx + hz) % 3], [PAL.roof, 0x6e4a3a, 0x54604e][Math.abs(hx) % 3], ry);

  /* ---------- 轉移門 ---------- */
  const gate = new THREE.Group(); gate.position.set(0, 0, 0);
  const ringMat = new THREE.MeshStandardMaterial({ color: PAL.mithril, roughness: 0.3, metalness: 0.85, emissive: 0x3a5a6e, emissiveIntensity: 0.5 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.22, 12, 48), ringMat);
  ring.position.y = 3.4;
  const portal = new THREE.Mesh(
    new THREE.CircleGeometry(2.9, 40),
    new THREE.MeshBasicMaterial({ color: 0x9fd4e8, transparent: true, opacity: 0.34, side: THREE.DoubleSide })
  );
  portal.position.y = 3.4;
  // 基座為平面石盤（貼地圓盤＋環紋），無突起、人物腳不穿透
  const plinth = new THREE.Mesh(new THREE.CircleGeometry(5, 40), mat(PAL.stone, 1));
  plinth.rotation.x = -Math.PI / 2; plinth.position.y = 0.03; plinth.receiveShadow = true;
  const plinthRing = new THREE.Mesh(new THREE.RingGeometry(4.55, 5, 40), ringMat);
  plinthRing.rotation.x = -Math.PI / 2; plinthRing.position.y = 0.045;
  gate.add(ring, portal, plinth, plinthRing);
  group.add(gate);
  colliders.push({ x: 0, z: 0, r: 3.4 });

  /* ---------- 生態告示板（CanvasTexture 即時重繪） ---------- */
  const boardPos = LANDMARKS.board;
  const boardGroup = new THREE.Group();
  boardGroup.position.set(boardPos.x, 0, boardPos.z);
  boardGroup.rotation.y = Math.atan2(-boardPos.x, -boardPos.z); // 板面朝廣場
  const boardCanvas = canvasTexture(THREE, 1024, 640, () => {});
  function drawBoard(state) {
    const g = boardCanvas.canvas.getContext("2d");
    g.fillStyle = "#2e3a33"; g.fillRect(0, 0, 1024, 640);
    g.strokeStyle = "rgba(242,239,228,.5)"; g.lineWidth = 4; g.strokeRect(14, 14, 996, 612);
    g.textAlign = "center"; g.fillStyle = "#f2efe4";
    g.font = "700 58px 'Noto Sans TC',sans-serif";
    g.fillText("獵 場 告 示 板", 512, 82);
    g.font = "400 27px 'Noto Sans TC',sans-serif"; g.fillStyle = "#c9c4ae";
    g.fillText(`第 ${state.day} 天・獵場不是無主之地`, 512, 126);
    ZONE_DEFS.forEach((z, i) => {
      const y = 168 + i * 78, pop = state.pop[z.id], band = bandOf(pop);
      g.textAlign = "left"; g.fillStyle = "#f2efe4";
      g.font = "700 33px 'Noto Sans TC',sans-serif";
      g.fillText(z.name, 56, y + 12);
      g.font = "400 24px 'Noto Sans TC',sans-serif"; g.fillStyle = "#c9c4ae";
      g.fillText(z.holder + (state.rest[z.id] ? "・休獵中" : ""), 56, y + 44);
      g.fillStyle = "rgba(255,255,255,.16)"; g.fillRect(400, y - 16, 380, 30);
      g.fillStyle = band.color; g.fillRect(400, y - 16, 380 * pop / 100, 30);
      g.textAlign = "right"; g.fillStyle = band.color;
      g.font = "700 40px 'Noto Sans TC',sans-serif";
      g.fillText(pop.toFixed(1), 968, y + 14);
      g.font = "400 24px 'Noto Sans TC',sans-serif";
      g.fillText(band.label + (pop < 44 && z.id === "C" ? " ↓" : ""), 968, y + 46);
    });
    const route = bossRoute(state.pop, state.rest);
    g.textAlign = "center";
    g.fillStyle = route.key === "assault" ? "#eda08d" : route.key === "rest" ? "#9fc7e8" : "#8fbf6f";
    g.font = "700 30px 'Noto Sans TC',sans-serif";
    g.fillText(route.label, 512, 606);
    boardCanvas.tex.needsUpdate = true;
  }
  const boardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 4.75, 0.22),
    [mat(PAL.pine), mat(PAL.pine), mat(PAL.pine), mat(PAL.pine),
     new THREE.MeshStandardMaterial({ map: boardCanvas.tex, roughness: 0.92 }), mat(PAL.pine)]
  );
  boardMesh.position.y = 3.1; boardMesh.castShadow = true;
  const boardRoof = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.18, 1.6), mat(PAL.roof, 0.95));
  boardRoof.position.y = 5.75; boardRoof.rotation.x = 0.16; boardRoof.castShadow = true;
  boardGroup.add(boardMesh, boardRoof);
  for (const px of [-3.3, 3.3]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 5.6, 10), mat(0x5e4630));
    post.position.set(px, 2.8, -0.25); post.castShadow = true;
    boardGroup.add(post);
  }
  group.add(boardGroup);
  colliders.push({ x: boardPos.x, z: boardPos.z, r: 2.6 });

  /* ---------- 哨塔（程序木石塔，鋼鐵鉚接） ---------- */
  const tower = new THREE.Group();
  tower.position.set(LANDMARKS.tower.x, 0, LANDMARKS.tower.z);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.2, 24, 8), mat(PAL.stone, 1));
  shaft.position.y = 12; shaft.castShadow = true;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.6, 6.4), mat(PAL.pine, 0.95));
  cabin.position.y = 25.8; cabin.castShadow = true;
  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(5.4, 3.6, 4), mat(0x3f4a52, 0.6, 0.5));
  towerRoof.position.y = 29.4; towerRoof.rotation.y = Math.PI / 4; towerRoof.castShadow = true;
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0xffc46b, emissive: 0xff9a2e, emissiveIntensity: 1.6 })
  );
  beacon.position.y = 27.9;
  tower.add(shaft, cabin, towerRoof, beacon);
  group.add(tower);
  colliders.push({ x: LANDMARKS.tower.x, z: LANDMARKS.tower.z, r: 5 });

  /* ---------- 市場攤位 / 推車代理 ---------- */
  function stall(x, z, ry, awningColor) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, 1.6), mat(PAL.pine, 0.95));
    counter.position.y = 0.55; counter.castShadow = counter.receiveShadow = true;
    const awning = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.1, 2.4), mat(awningColor, 1));
    awning.position.y = 2.45; awning.rotation.x = 0.14; awning.castShadow = true;
    g.add(counter, awning);
    for (const [px, pz] of [[-1.7, -0.9], [1.7, -0.9], [-1.7, 0.9], [1.7, 0.9]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.45, 8), mat(0x5e4630));
      post.position.set(px, 1.22, pz); g.add(post);
    }
    for (let i = 0; i < 5; i++) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.4, 0.52),
        mat([PAL.hide, PAL.amber, 0x9a7a52][i % 3], 1));
      crate.position.set(-1.3 + i * 0.65, 1.28, (i % 2) * 0.5 - 0.25);
      crate.castShadow = true; g.add(crate);
    }
    group.add(g);
    colliders.push({ x, z, r: 1.9 });
    return g;
  }
  proxies.cart = stall(LANDMARKS.market.x, LANDMARKS.market.z, 0.7, 0xa84a3a);
  stall(-27, 8, 1.25, 0x3f6e5a);
  stall(-14, 27, 0.15, 0xc47b2b);
  stall(18, 24, -0.5, 0x5e4a6e);

  /* ---------- 護欄環（InstancedMesh 木樁＋橫桿，三出口開口） ---------- */
  const exitAngles = [Math.atan2(-1, 0), Math.atan2(-1, -1), Math.atan2(1, -1)]; // N / NW / SW（atan2(z,x)）
  const nearExit = a => exitAngles.some(e => {
    let d = Math.abs(a - e); if (d > Math.PI) d = Math.PI * 2 - d;
    return d < 0.045;
  });
  const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 2.5, 7);
  const postMat = mat(0x5e4630, 1);
  const angles = [];
  for (let a = 0; a < Math.PI * 2; a += 0.021) if (!nearExit(a)) angles.push(a);
  const posts = new THREE.InstancedMesh(postGeo, postMat, angles.length);
  const railGeo = new THREE.BoxGeometry(3.7, 0.13, 0.07);
  const rails = new THREE.InstancedMesh(railGeo, postMat, angles.length * 2);
  const dummy = new THREE.Object3D();
  angles.forEach((a, i) => {
    const x = Math.cos(a) * FENCE_R, z = Math.sin(a) * FENCE_R;
    dummy.position.set(x, 1.25, z); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
    for (let k = 0; k < 2; k++) {
      dummy.position.set(x, k ? 1.85 : 0.95, z);
      dummy.rotation.set(0, -a - Math.PI / 2, 0); dummy.updateMatrix();
      rails.setMatrixAt(i * 2 + k, dummy.matrix);
    }
  });
  posts.castShadow = rails.castShadow = true;
  group.add(posts, rails);
  // 出口門柱＋牌
  for (const [key, label] of [["gateN", "B 區・獸道草原"], ["gateNW", "A 區・疏林"], ["gateSW", "D 區・岩脊"]]) {
    const gp = LANDMARKS[key];
    const ang = Math.atan2(gp.z, gp.x);
    const g = new THREE.Group(); g.position.set(gp.x, 0, gp.z); g.rotation.y = -ang - Math.PI / 2;
    for (const px of [-4.4, 4.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 5.4, 10), mat(PAL.stone, 1));
      post.position.set(px, 2.7, 0); post.castShadow = true; g.add(post);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xffc46b, emissive: 0xff9a2e, emissiveIntensity: 1.1 }));
      cap.position.set(px, 5.65, 0); g.add(cap);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.5, 0.4), mat(0x5e4630, 0.95));
    beam.position.y = 5.1; beam.castShadow = true; g.add(beam);
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 1.5),
      new THREE.MeshStandardMaterial({ map: signTexture(THREE, label), roughness: 0.9, side: THREE.DoubleSide }));
    sp.position.y = 4.05; g.add(sp);
    group.add(g);
  }
  proxies.gate = null; // 城門 GLB 若載入成功，置於北門外側作獸道門樓

  /* ---------- 植被與岩石（InstancedMesh） ---------- */
  const treeCount = 340;
  const trunkI = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.26, 2.6, 7), mat(0x5e4630, 1), treeCount);
  const crownI = new THREE.InstancedMesh(new THREE.ConeGeometry(1.9, 5.6, 8), mat(PAL.pineDark, 1), treeCount);
  const crown2I = new THREE.InstancedMesh(new THREE.ConeGeometry(1.35, 4.2, 8), mat(0x3a5e3e, 1), treeCount);
  let placed = 0, guard = 0;
  while (placed < treeCount && guard++ < 6000) {
    const a = Math.random() * Math.PI * 2;
    const r = 186 + Math.pow(Math.random(), 0.7) * 330;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 9 && z < -160) continue;              // 北獸道淨空
    if (Math.abs(x + z) < 12 && x < -150 && z < -150) continue;
    if (Math.abs(x - z) < 12 && x < -150 && z > 150) continue;
    const s = 0.8 + Math.random() * 1.15;
    dummy.rotation.set(0, Math.random() * 6.28, 0);
    dummy.position.set(x, 1.3 * s, z); dummy.scale.setScalar(s); dummy.updateMatrix();
    trunkI.setMatrixAt(placed, dummy.matrix);
    dummy.position.y = (2.6 + 2.6) * s; dummy.updateMatrix();
    crownI.setMatrixAt(placed, dummy.matrix);
    dummy.position.y = (2.6 + 4.6) * s; dummy.updateMatrix();
    crown2I.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  trunkI.count = crownI.count = crown2I.count = placed;
  crownI.castShadow = crown2I.castShadow = true;
  group.add(trunkI, crownI, crown2I);
  // 鎮內零星樹
  for (const [tx, tz] of [[-38, -18], [28, 44], [-64, 40], [72, -38], [-24, -44], [52, 8]]) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 3, 8), mat(0x5e4630, 1));
    trunk.position.set(tx, 1.5, tz); trunk.castShadow = true;
    const crown = new THREE.Mesh(new THREE.ConeGeometry(2.3, 6.4, 9), mat(PAL.pineDark, 1));
    crown.position.set(tx, 6, tz); crown.castShadow = true;
    group.add(trunk, crown);
    colliders.push({ x: tx, z: tz, r: 0.55 });
  }
  const rockI = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat(0x7d7f7c, 1), 130);
  for (let i = 0; i < 130; i++) {
    const a = Math.random() * Math.PI * 2, r = 182 + Math.random() * 300;
    dummy.position.set(Math.cos(a) * r, 0.25, Math.sin(a) * r);
    dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    dummy.scale.setScalar(0.5 + Math.random() * 2.1);
    dummy.updateMatrix(); rockI.setMatrixAt(i, dummy.matrix);
  }
  rockI.castShadow = true;
  group.add(rockI);
  dummy.scale.setScalar(1);


  /* ---------- 廣場石板細紋 / 草叢 / 路燈 ---------- */
  const cobbleTex = canvasTexture(THREE, 512, 512, (g, w, h) => {
    g.fillStyle = "#83857f"; g.fillRect(0, 0, w, h);
    const cell = 64;
    for (let y = 0; y < h / cell; y++) for (let x = 0; x < w / cell; x++) {
      const v = 118 + ((x * 37 + y * 61) % 42);
      g.fillStyle = `rgb(${v},${v + 2},${v - 4})`;
      g.beginPath();
      g.roundRect(x * cell + 3, y * cell + 3, cell - 6, cell - 6, 12);
      g.fill();
    }
  }).tex;
  cobbleTex.wrapS = cobbleTex.wrapT = THREE.RepeatWrapping;
  cobbleTex.repeat.set(14, 14);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(21.5, 48),
    new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.95 }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.03; plaza.receiveShadow = true;
  group.add(plaza);
  const tuftI = new THREE.InstancedMesh(new THREE.ConeGeometry(0.34, 0.85, 6), mat(0x5e7a44, 1), 520);
  let tufts = 0, tGuard = 0;
  while (tufts < 520 && tGuard++ < 5000) {
    const a = Math.random() * Math.PI * 2, r = 24 + Math.sqrt(Math.random()) * 142;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 6.5 && z < 0) continue;
    dummy.position.set(x, 0.4, z);
    dummy.rotation.set((Math.random() - 0.5) * 0.35, Math.random() * 6.28, (Math.random() - 0.5) * 0.35);
    dummy.scale.setScalar(0.7 + Math.random() * 1.1);
    dummy.updateMatrix(); tuftI.setMatrixAt(tufts++, dummy.matrix);
  }
  tuftI.count = tufts;
  group.add(tuftI);
  dummy.scale.setScalar(1); dummy.rotation.set(0, 0, 0);
  for (const [lx, lz] of [[16, 16], [-16, 16], [16, -16], [-16, -16], [0, -44], [-34, 30], [40, 6], [24, -40]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.6, 8), mat(0x3a3f45, 0.6, 0.5));
    post.position.set(lx, 1.8, lz); post.castShadow = true;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xffb84d, emissiveIntensity: 1.5 }));
    lamp.position.set(lx, 3.75, lz);
    group.add(post, lamp);
    colliders.push({ x: lx, z: lz, r: 0.3 });
  }

  /* ---------- 共用 GLB 延遲熱替換（失敗保留程序代理並明示） ---------- */
  const glbStatus = {};
  async function loadGlbs() {
    let loadEnvGlb;
    try {
      ({ loadEnvGlb } = await import("../floor-001/env-model-loader.js"));
    } catch (e) {
      onNotice && onNotice("共用 GLB 載入器不可用，保留程序建築（" + e.message + "）");
      return glbStatus;
    }
    const jobs = [
      ["inn", "env_tudor_tavern_blue.glb", LANDMARKS.inn, 10.5, 0.5],
      ["auction", "env_tudor_shop_red.glb", LANDMARKS.auction, 9.5, -0.6],
      ["cart", "env_market_cart.glb", LANDMARKS.market, 3.4, 0.7],
      ["workshop", "env_blacksmith_stall.glb", { x: LANDMARKS.workshop.x - 8, z: LANDMARKS.workshop.z + 4 }, 4.2, -0.9],
      ["gate", "env_south_gatehouse.glb", { x: 0, z: -186 }, 13, 0]
    ];
    for (const [key, file, pos, targetHeight, ry] of jobs) {
      try {
        const loaded = await loadEnvGlb(file, { targetHeight });
        if (!loaded) { glbStatus[key] = "null（保留程序代理）"; continue; }
        loaded.group.position.set(pos.x, 0, pos.z);
        loaded.group.rotation.y = ry;
        group.add(loaded.group);
        if (proxies[key]) { proxies[key].visible = false; }
        glbStatus[key] = "ok " + file;
      } catch (e) {
        glbStatus[key] = "失敗（保留程序代理）：" + e.message;
      }
    }
    const ok = Object.values(glbStatus).filter(v => v.startsWith("ok")).length;
    onNotice && onNotice(`共用建築 GLB 載入 ${ok}/${jobs.length} 件` + (ok < jobs.length ? "，其餘保留程序建築" : ""));
    return glbStatus;
  }

  let t = 0;
  return {
    group, colliders, landmarks: LANDMARKS, drawBoard, loadGlbs, glbStatus,
    setZoneBands(state) {
      for (const z of ZONE_DEFS) {
        const band = bandOf(state.pop[z.id]);
        zoneBands[z.id].material.color.set(band.key === "collapsed" ? 0x8c4a3a
          : band.key === "depleted" ? 0x9a9455 : band.key === "over" ? 0x6e8c3e : 0x5e7a44);
        zoneBands[z.id].material.opacity = band.key === "collapsed" ? 0.75 : 0.55;
      }
    },
    setVegetationVisible(v) { crownI.visible = crown2I.visible = trunkI.visible = v; },
    update(dt) {
      t += dt;
      ring.rotation.z = t * 0.12;
      portal.material.opacity = 0.28 + Math.sin(t * 1.7) * 0.09;
      beacon.material.emissiveIntensity = 1.3 + Math.sin(t * 2.2) * 0.5;
    }
  };
}
