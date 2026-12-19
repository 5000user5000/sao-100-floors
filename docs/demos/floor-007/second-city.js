// second-city.js — 第二城（東北沿岸山城，255,-205）：梯田台地＋盤山之字路＋40 棟白牆鈷藍建築
// 維護者拍板擴可走世界：主城外環 NE 出口沿盤山路可走至第二城，出生點傳送門雙向直達。
// 高度分層：港區低（y≈3）→ 住宅坡地中（y≈12–20）→ 瞭望塔高（y≈28）。
// 全部 InstancedMesh／合併幾何，新增 draw calls 約 14；碰撞為座標式 OBB（index 讀 CITY2_COLLIDERS）。
// 不改賭場／抗火／Boss 數值。

export const SECOND_CITY = { center: [255, -205], rx: 92, rz: 76 };
export const CITY2_PORTAL = { x: 262, z: -148, landing: [252, -140] }; // 山城傳送門（港區入口廣場東側）
export const MAIN_PORT = { x: -16, z: 74, boat: [-16, 84], landing: [-10, 62] };   // 主城南岸港口（出生棧道西側）
export const CITY2_PORT = { x: 308, z: -150, boat: [320, -142], landing: [302, -154] }; // 第二城山腳港口（東南沿岸）
export const MAIN_PORTAL = { x: 6.5, z: 58, landing: [-3.5, 58] };     // 主城傳送門（出生點東側，不擋出生朝向）

// 盤山之字路：主城外環 NE（r113）→ 港區 → 住宅坡地 → 瞭望塔，[x, z, 路面 y]
export const CITY2_ROAD = [
  [80, -80, 0], [122, -104, 2], [158, -84, 4], [188, -124, 6], [222, -104, 8],
  [248, -142, 10], [210, -158, 13], [196, -182, 16], [210, -206, 19],
  [196, -230, 22], [228, -248, 24], [255, -250, 26],
];

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smoothstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

export function city2RoadInfo(x, z) {
  let best = { d: Infinity, y: 0 };
  for (let i = 0; i < CITY2_ROAD.length - 1; i++) {
    const [ax, az, ay] = CITY2_ROAD[i], [bx, bz, by] = CITY2_ROAD[i + 1];
    const dx = bx - ax, dz = bz - az;
    const t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (d < best.d) best = { d, y: lerp(ay, by, t) };
  }
  return best;
}

// 40 棟建築：港區 8（低）＋住宅三排 27（中）＋上坡 5（高）；確定性排布，避盤山路（audit 驗）
function buildBuildingList() {
  const list = [];
  const rows = [
    { tier: 'harbour', z: -162, xs: [224, 236, 248, 260, 272, 284, 296, 308, 318], y: 3 },
    { tier: 'residential', z: -188, xs: [222, 235, 248, 261, 274, 287, 300, 312], y: 12 },
    { tier: 'residential', z: -206, xs: [224, 237, 250, 263, 276, 289, 302, 314], y: 16 },
    { tier: 'residential', z: -224, xs: [222, 235, 248, 261, 274, 287, 300, 312], y: 20 },
    { tier: 'upper', z: -240, xs: [224, 238, 272, 286, 300, 312, 318], y: 24 },
  ];
  let i = 0;
  for (const row of rows) for (const x of row.xs) {
    const s = 0.85 + ((i * 37) % 10) / 28; // 確定性尺度變化
    list.push({
      x, z: row.z + ((i * 13) % 5) - 2, y: row.y, tier: row.tier,
      w: 7.5 * s, d: 6.5 * s, h: (row.tier === 'harbour' ? 5.2 : 6.4) * s,
      ry: ((i * 29) % 7 - 3) * 0.045, dome: i % 3 !== 2,
    });
    i++;
  }
  return list;
}
export const CITY2_BUILDINGS = buildBuildingList();
export const CITY2_STALLS = Array.from({ length: 8 }, (_, i) => ({ x: 270 + i * 4.6, z: -154.5, y: 4.5 })); // 廣場→碼頭主軸市集小攤
export const CITY2_COLLIDERS = [...CITY2_BUILDINGS.map((b) => ({ x: b.x, z: b.z, hw: b.w / 2 + .35, hd: b.d / 2 + .35, ry: b.ry })),
  ...CITY2_STALLS.map((t) => ({ x: t.x, z: t.z, hw: 1.5, hd: 1.1, ry: 0 }))];
export const CITY2_LOOKOUT = { x: 255, z: -254, y: 28, r: 4.2 };
// 階梯路線資料先行（與 Three 解耦）：只借資料先行機制，不複製任何 layout 座標/名稱/常數；
// 第二城座標（255,-205）與階梯建模皆為本層自有（原作道路為貼地色帶，階梯為自加）。
export const CITY2_SEED = 'f007-city2-20261219';
export const CITY2_STAIRS = [
  { id: 'sky-stair', name_zh: '天階', from: [254, -154, 4.5], to: [254, -196, 16], width: 3.2, stepH: 0.2 },
  { id: 'contour-lane-1', name_zh: '等高線巷一', from: [228, -178, 9], to: [292, -178, 9], width: 2.4, stepH: 0.2 },
  { id: 'contour-lane-2', name_zh: '等高線巷二', from: [230, -196, 14], to: [294, -196, 14], width: 2.4, stepH: 0.2 },
  { id: 'contour-lane-3', name_zh: '等高線巷三', from: [232, -214, 18], to: [292, -214, 18], width: 2.4, stepH: 0.2 },
];
export function city2LayoutData() {
  return { seed: CITY2_SEED, center: SECOND_CITY.center, road: CITY2_ROAD,
    buildings: CITY2_BUILDINGS.map((b) => [b.x, b.z, b.y, b.tier]),
    stairs: CITY2_STAIRS, stalls: CITY2_STALLS };
}
export function city2StairInfo(x, z) {
  let best = null;
  for (const r of CITY2_STAIRS) {
    const [ax, az, ay] = r.from, [bx, bz, by] = r.to;
    const dx = bx - ax, dz = bz - az;
    const t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (d <= r.width / 2 && (!best || d < best.d)) {
      const rawY = lerp(ay, by, t);
      const y = ay + Math.floor((rawY - ay) / r.stepH) * r.stepH; // 台階面高度（heightAt 對齊）
      best = { d, y, route: r, t };
    }
  }
  return best;
}

function baseHeight(x, z) {
  // 山坡：南低北高＋橢圓收邊入海；梯田量化（2.8m 台階部分混合）
  const e = Math.hypot((x - SECOND_CITY.center[0]) / SECOND_CITY.rx, (z - SECOND_CITY.center[1]) / SECOND_CITY.rz);
  const edge = 1 - smoothstep(0.78, 1.18, e);
  let h = clamp01((-148 - z) / 104) * 30 * edge - 2.2 * (1 - edge);
  const step = Math.round(h / 2.8) * 2.8;
  h = lerp(h, step, 0.62 * edge);
  return h;
}

export function secondCityHeightAt(x, z) {
  let h = baseHeight(x, z);
  // 盤山路走廊：路基隆起連主城，路面壓平
  const road = city2RoadInfo(x, z);
  if (road.d < 34) {
    const ridge = road.y - 0.35 - Math.max(0, road.d - 5) * 0.5;
    h = Math.max(h, ridge);
    h = lerp(h, road.y, 1 - smoothstep(2.6, 6.5, road.d));
  }
  // 建築台地壓平（貼坡基座）
  for (const b of CITY2_BUILDINGS) {
    const d = Math.hypot(x - b.x, z - b.z);
    if (d < 9) h = lerp(h, b.y, 1 - smoothstep(5.5, 9, d));
  }
  const ld = Math.hypot(x - CITY2_LOOKOUT.x, z - CITY2_LOOKOUT.z);
  if (ld < 11) h = lerp(h, CITY2_LOOKOUT.y, 1 - smoothstep(6, 11, ld));
  const pd = Math.hypot(x - CITY2_PORTAL.x, z - CITY2_PORTAL.z);
  if (pd < 10) h = lerp(h, 10, 1 - smoothstep(5, 10, pd)); // 傳送門廣場與港區路面同高
  const stair = city2StairInfo(x, z);
  if (stair) h = stair.y; // 可走高度按階梯函式：不懸空不穿階
  return h;
}

export function inSecondCityWalkable(x, z) {
  const e = Math.hypot((x - SECOND_CITY.center[0]) / SECOND_CITY.rx, (z - SECOND_CITY.center[1]) / SECOND_CITY.rz);
  if (e < 0.98) return true;
  return city2RoadInfo(x, z).d < 13; // 盤山路走廊
}

export function buildPortal(THREE, x, y, z, ry = 0) {
  const g = new THREE.Group(); g.name = 'city-portal'; g.position.set(x, y, z); g.rotation.y = ry;
  const stone = new THREE.MeshStandardMaterial({ color: 0xe8dfc8, roughness: .85 });
  const cobalt = new THREE.MeshStandardMaterial({ color: 0x2456a6, roughness: .4, metalness: .1 });
  for (const s of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(.7, 4.6, .7), stone);
    pillar.position.set(s * 1.9, 2.3, 0); pillar.castShadow = true; g.add(pillar);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.55, 10, 8), cobalt);
    cap.position.set(s * 1.9, 4.85, 0); g.add(cap);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, .16, 10, 36),
    new THREE.MeshStandardMaterial({ color: 0x7fd4e8, emissive: 0x2a9ec4, emissiveIntensity: .9, roughness: .3 }));
  ring.position.y = 2.5; g.add(ring);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.78, 32),
    new THREE.MeshBasicMaterial({ color: 0x9fe4f2, transparent: true, opacity: .38, side: THREE.DoubleSide, depthWrite: false }));
  disc.position.y = 2.5; g.add(disc);
  const step = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 3.0, .35, 24), stone);
  step.position.y = .17; step.receiveShadow = true; g.add(step);
  g.userData.ring = ring; g.userData.disc = disc;
  return g;
}

export function buildFerryBoat(THREE, x, y, z, ry = 0) {
  const g = new THREE.Group(); g.name = 'ferry-boat'; g.position.set(x, y, z); g.rotation.y = ry;
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: .9 });
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 1.2, 11, 8), hullMat);
  hull.rotation.x = Math.PI / 2; hull.scale.set(1, 1, .55); hull.position.y = .8; hull.castShadow = true; g.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, .35, 9.4),
    new THREE.MeshStandardMaterial({ color: 0xc9a86a, roughness: .95 }));
  deck.position.y = 1.75; g.add(deck);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.9, 3.4),
    new THREE.MeshStandardMaterial({ color: 0xebe7df, roughness: .85 }));
  cabin.position.set(0, 2.85, -1.6); cabin.castShadow = true; g.add(cabin);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.3, 4),
    new THREE.MeshStandardMaterial({ color: 0x2456a6, roughness: .5 }));
  roof.position.set(0, 4.45, -1.6); roof.rotation.y = Math.PI / 4; g.add(roof);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, 7.5, 6), hullMat);
  mast.position.set(0, 5.4, 1.8); g.add(mast);
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4.6),
    new THREE.MeshStandardMaterial({ color: 0xf7f1de, roughness: .9, side: THREE.DoubleSide }));
  sail.position.set(0, 5.6, 1.72); g.add(sail);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(.3, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffc46b, emissiveIntensity: 1.2 }));
  lamp.position.set(0, 9.3, 1.8); g.add(lamp);
  return g;
}

export function buildSecondCity(THREE, scene, { eco = false, mainHeightAt = null, scheduler = null } = {}) {
  // 開場分批建構：碰撞/BFS 資料（CITY2_COLLIDERS/ROAD/STAIRS）為純資料先載，
  // 幾何分 4 步經 frameJobs 分批（每幀最多 3 個/2ms 預算由呼叫端佇列保證）；
  // 出生點附近（主城傳送門/港口）由 index 先建，第二城未建區碰撞先行不穿模，
  // 傳送/渡船前 ensureBuilt() 同步補完。不做完整空間分段，鳥瞰靠合併/instanced。
  const group = new THREE.Group(); group.name = 'second-city'; scene.add(group);
  const dummy = new THREE.Object3D();

  const steps = [];
  steps.push(() => {
  // 梯田地形 patch（覆蓋盤山走廊＋第二城；與主地形重疊區取主地形下 0.05 防 z-fight）
  const X0 = 55, X1 = 350, Z0 = -300, Z1 = -52, SX = eco ? 98 : 147, SZ = eco ? 82 : 124;
  const geo = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, SX, SZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color(), dry = new THREE.Color(0xcbb98a), grass = new THREE.Color(0x8a9a5b),
    stoneC = new THREE.Color(0xd8cdb4), beachC = new THREE.Color(0xe8d9b0), under = new THREE.Color(0x7d9a8e);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + (X0 + X1) / 2, z = pos.getZ(i) + (Z0 + Z1) / 2;
    let h = secondCityHeightAt(x, z);
    if (mainHeightAt && x < 182 && z > -182) h = Math.max(h, mainHeightAt(x, z) - 0.05);
    pos.setXYZ(i, x, h, z);
    if (h < 0.2) c.copy(under).lerp(beachC, clamp01((h + 2) / 2.2));
    else if (h < 4) c.copy(beachC).lerp(dry, clamp01(h / 4));
    else c.copy(dry).lerp(grass, clamp01((h - 4) / 18)).lerp(stoneC, clamp01((h - 20) / 12) * .6);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96 }));
  terrain.receiveShadow = true; terrain.name = 'second-city-terrain'; group.add(terrain);

  });
  steps.push(() => {
  // 盤山路面 ribbon（單一幾何）
  {
    const P = [], idx = [];
    CITY2_ROAD.forEach(([x, z, y], i) => {
      const [px, pz] = CITY2_ROAD[Math.max(0, i - 1)], [nx, nz] = CITY2_ROAD[Math.min(CITY2_ROAD.length - 1, i + 1)];
      let dx = nx - px, dz = nz - pz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      P.push(x - dz * 2.6, y + .07, z + dx * 2.6, x + dz * 2.6, y + .07, z - dx * 2.6);
      if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const road = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xe6d9bd, roughness: .95, side: THREE.DoubleSide }));
    road.receiveShadow = true; group.add(road);
  }

  // 40 棟建築：白牆／鈷藍圓頂或陶瓦錐頂／暖窗，全部 InstancedMesh
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0xebe7df, roughness: .85 }), CITY2_BUILDINGS.length);
  const domes = CITY2_BUILDINGS.filter((b) => b.dome), cones = CITY2_BUILDINGS.filter((b) => !b.dome);
  const domeIM = new THREE.InstancedMesh(new THREE.SphereGeometry(.62, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2456a6, roughness: .42, metalness: .08 }), domes.length);
  const coneIM = new THREE.InstancedMesh(new THREE.ConeGeometry(.72, .55, 4),
    new THREE.MeshStandardMaterial({ color: 0xb75d43, roughness: .9 }), cones.length);
  const winIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(.85, 1.15),
    new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xffb84d, emissiveIntensity: .85 }), CITY2_BUILDINGS.length * 2);
  CITY2_BUILDINGS.forEach((b, i) => {
    dummy.position.set(b.x, b.y + b.h / 2 - .3, b.z); dummy.rotation.set(0, b.ry, 0);
    dummy.scale.set(b.w, b.h, b.d); dummy.updateMatrix(); walls.setMatrixAt(i, dummy.matrix);
    for (let k = 0; k < 2; k++) {
      const ox = (k ? 1 : -1) * b.w * .24;
      dummy.position.set(b.x + ox * Math.cos(b.ry) + (b.d / 2 + .03) * Math.sin(b.ry),
        b.y + b.h * .55, b.z - ox * Math.sin(b.ry) + (b.d / 2 + .03) * Math.cos(b.ry));
      dummy.rotation.set(0, b.ry, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      winIM.setMatrixAt(i * 2 + k, dummy.matrix);
    }
  });
  domes.forEach((b, i) => {
    dummy.position.set(b.x, b.y + b.h - .3, b.z); dummy.rotation.set(0, b.ry, 0);
    dummy.scale.set(b.w, b.h * .62, b.d); dummy.updateMatrix(); domeIM.setMatrixAt(i, dummy.matrix);
  });
  cones.forEach((b, i) => {
    dummy.position.set(b.x, b.y + b.h + b.h * .24, b.z); dummy.rotation.set(0, b.ry + Math.PI / 4, 0);
    dummy.scale.set(b.w, b.h, b.d); dummy.updateMatrix(); coneIM.setMatrixAt(i, dummy.matrix);
  });
  walls.castShadow = walls.receiveShadow = true; domeIM.castShadow = coneIM.castShadow = true;
  group.add(walls, domeIM, coneIM, winIM);

  });
  steps.push(() => {
  // 階梯 InstancedMesh：一條天階＋等高線巷＋門口石台階，全部 1 call
  {
    const steps = [];
    for (const r of CITY2_STAIRS) {
      const [ax, az, ay] = r.from, [bx, bz, by] = r.to;
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.ceil(Math.abs(by - ay) / 0.2), Math.round(len / 0.95)); // stepRise≤0.2
      const ry = Math.atan2(bx - ax, bz - az);
      for (let i = 0; i < n; i++) {
        const t = (i + .5) / n, x = lerp(ax, bx, t), z = lerp(az, bz, t);
        steps.push({ x, z, y: city2StairInfo(x, z).y, ry, w: r.width, d: len / n + .08 });
      }
    }
    for (const b of CITY2_BUILDINGS) for (let k = 0; k < 2; k++) // 門口石台階（南向兩級）
      steps.push({ x: b.x + Math.sin(b.ry) * (b.d / 2 + .45 + k * .55),
        z: b.z + Math.cos(b.ry) * (b.d / 2 + .45 + k * .55),
        y: b.y - .16 - k * .18, ry: b.ry, w: 2.2, d: .6 });
    const stepIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .34, 1),
      new THREE.MeshStandardMaterial({ color: 0xd8cdb4, roughness: .92 }), steps.length);
    steps.forEach((st, i) => {
      dummy.position.set(st.x, st.y - .17, st.z); dummy.rotation.set(0, st.ry, 0);
      dummy.scale.set(st.w, 1, st.d); dummy.updateMatrix(); stepIM.setMatrixAt(i, dummy.matrix);
    });
    stepIM.castShadow = stepIM.receiveShadow = true;
    group.add(stepIM);
  }

  // 市集小攤（廣場→碼頭主軸高頻設施，instanced 2 calls）
  {
    const counters = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 1.1, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x9a7a54, roughness: .95 }), CITY2_STALLS.length);
    const canopies = new THREE.InstancedMesh(new THREE.ConeGeometry(2.1, 1.0, 4),
      new THREE.MeshStandardMaterial({ color: 0xc96f3b, roughness: .9 }), CITY2_STALLS.length);
    CITY2_STALLS.forEach((t, i) => {
      dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
      dummy.position.set(t.x, t.y + .55, t.z); dummy.updateMatrix(); counters.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.x, t.y + 2.2, t.z); dummy.rotation.set(0, Math.PI / 4, 0);
      dummy.updateMatrix(); canopies.setMatrixAt(i, dummy.matrix);
    });
    counters.castShadow = canopies.castShadow = true;
    group.add(counters, canopies);
  }

  // 瞭望塔／燈塔尖塔（上層地標）
  {
    const stone = new THREE.MeshStandardMaterial({ color: 0xe8dfc8, roughness: .85 });
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 13, 12), stone);
    tower.position.set(CITY2_LOOKOUT.x, CITY2_LOOKOUT.y + 6.5, CITY2_LOOKOUT.z); tower.castShadow = true;
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, .6, 12), stone);
    deck.position.set(CITY2_LOOKOUT.x, CITY2_LOOKOUT.y + 13.2, CITY2_LOOKOUT.z);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 3.2, 12),
      new THREE.MeshStandardMaterial({ color: 0x2456a6, roughness: .42 }));
    roof.position.set(CITY2_LOOKOUT.x, CITY2_LOOKOUT.y + 15.6, CITY2_LOOKOUT.z); roof.castShadow = true;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(.85, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffc46b, emissiveIntensity: 1.4 }));
    beacon.position.set(CITY2_LOOKOUT.x, CITY2_LOOKOUT.y + 13.9, CITY2_LOOKOUT.z);
    group.add(tower, deck, roof, beacon);
  }

  // 港區碼頭＋貨箱（低層）
  {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(34, 1.2, 7),
      new THREE.MeshStandardMaterial({ color: 0x9a7a54, roughness: .95 }));
    pier.position.set(310, 2.3, -148); pier.rotation.y = -.5; pier.receiveShadow = true; group.add(pier);
    const crates = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 1.4, 1.4),
      new THREE.MeshStandardMaterial({ color: 0xb08a5a, roughness: .95 }), 18);
    for (let i = 0; i < 18; i++) {
      dummy.position.set(290 + (i % 6) * 2.6, 4.2 + Math.floor(i / 6) * 1.42, -157 + (i % 2) * 2.2);
      dummy.rotation.set(0, i * .37, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      crates.setMatrixAt(i, dummy.matrix);
    }
    crates.castShadow = true; group.add(crates);
  }

  });
  steps.push(() => {
  // 盤山路燈＋路緣石（instanced，夜間暖光點綴、不洗白）
  {
    const lampPts = [];
    for (let i = 0; i < CITY2_ROAD.length - 1; i++) {
      const [ax, az, ay] = CITY2_ROAD[i], [bx, bz, by] = CITY2_ROAD[i + 1];
      const len = Math.hypot(bx - ax, bz - az), n = Math.floor(len / 16);
      for (let k = 1; k <= n; k++) {
        const t = k / (n + 1);
        lampPts.push([lerp(ax, bx, t) + 3.1, lerp(ay, by, t), lerp(az, bz, t)]);
      }
    }
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .09, 3.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: .7 }), lampPts.length);
    const glows = new THREE.InstancedMesh(new THREE.SphereGeometry(.26, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffc46b, emissiveIntensity: 1.2 }), lampPts.length);
    lampPts.forEach(([x, y, z], i) => {
      dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
      dummy.position.set(x, y + 1.6, z); dummy.updateMatrix(); poles.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, y + 3.35, z); dummy.updateMatrix(); glows.setMatrixAt(i, dummy.matrix);
    });
    group.add(poles, glows);
  }

  // 橄欖樹散佈（避路避屋，確定性）
  {
    let seed = 20261219;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const pts = [];
    for (let guard = 0; pts.length < (eco ? 36 : 64) && guard++ < 900;) {
      const x = 180 + rnd() * 150, z = -262 + rnd() * 118;
      if (city2RoadInfo(x, z).d < 9) continue;
      if (CITY2_BUILDINGS.some((b) => Math.hypot(x - b.x, z - b.z) < 8.5)) continue;
      const h = secondCityHeightAt(x, z);
      if (h < 1.5) continue;
      pts.push([x, h, z, .8 + rnd() * .7]);
    }
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.16, .3, 1.7, 6),
      new THREE.MeshStandardMaterial({ color: 0x6e5638, roughness: 1 }), pts.length);
    const canopies = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.35, 1),
      new THREE.MeshStandardMaterial({ color: 0x6f7f4a, roughness: .95, flatShading: true }), pts.length);
    pts.forEach(([x, h, z, s], i) => {
      dummy.rotation.set(0, i * 1.7, .05); dummy.scale.setScalar(s);
      dummy.position.set(x, h + .8 * s, z); dummy.updateMatrix(); trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, h + 2.5 * s, z); dummy.scale.set(s * 1.25, s * .72, s * 1.25);
      dummy.updateMatrix(); canopies.setMatrixAt(i, dummy.matrix);
    });
    trunks.castShadow = canopies.castShadow = true;
    group.add(trunks, canopies);
  }

  const portal = buildPortal(THREE, CITY2_PORTAL.x, 10, CITY2_PORTAL.z, -0.5);
  group.add(portal);
  group.add(buildFerryBoat(THREE, CITY2_PORT.boat[0], 0.55, CITY2_PORT.boat[1], 0.7));
  group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); } });
  portal.userData.ring.matrixAutoUpdate = true; portal.userData.disc.matrixAutoUpdate = true;
  });
  const stats = { meshes: 0, tris: 0, buildings: CITY2_BUILDINGS.length };
  let nextStep = 0;
  const runStep = () => {
    if (nextStep >= steps.length) return;
    steps[nextStep++]();
    let meshes = 0, tris = 0;
    group.traverse((o) => {
      if (!o.isMesh) return;
      meshes++;
      const g = o.geometry;
      tris += ((g.index ? g.index.count : g.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1);
    });
    stats.meshes = meshes; stats.tris = Math.round(tris);
  };
  const ensureBuilt = () => { while (nextStep < steps.length) runStep(); };
  if (scheduler) steps.forEach(() => scheduler(runStep));
  else ensureBuilt();
  return { group, stats, ensureBuilt, isBuilt: () => nextStep >= steps.length };
}
