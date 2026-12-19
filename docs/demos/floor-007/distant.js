// 外圈遠景融合層：與現行第七層低模場景融合，POI/樹點讀 blockout.json 與地圖同源。
// 融合原則（見 sao-distant/report-v2-20261219.md）：
// 1. 色票只用現行場景色：白牆 0xf6f1e2／鈷藍 0x2456a6／石 0xd9d2bd／
//    植被 0x6f9a5e・0x4d8b57／陶土 0xb75d43，不引入新色相。
// 2. 霧：現行 Fog(150→420) 會把 r>300 全部吃掉（terrain 既有遠山環
//    r285–450 因此幾乎不可見）。本層 fog:false，改以材質色階手動霾化：
//    近圈混霧色 22%、遠圈 48%，並由 applySkyTime 同步霧色，
//    黃金時刻/夜晚自動跟色，不另做一套色階。
// 3. 尺度衰減：r113 可玩 → r120–200 既有 backdrop 村鎮（細節級）→
//    r190–290 田野/森林（色塊級）→ r260–320 近山脊 → r380–460 遠山脊
//    （剪影級）。越遠越少細節、越大色塊、越淡。
// 4. 邊界：道路往 POI 延伸但在霾中淡出、不畫硬終點；遠景只給方位感，
//    與邊界提示「前面的區域，以後再來探索吧」同一敘事。
// 5. POI 方位與 900m 地圖一致：哈林森林 NW、迷宮塔 W（既有）、
//    特里布拉 NW（既有）、萊克西奧 NE（既有）、沃爾普塔 SW（本層補，暫定）。
// eco：整層不建（既有 backdrop 仍在，eco 已減量）。
export function buildDistant(THREE, scene, { eco = false, blockout = null } = {}) {
  // 同源：POI/樹點讀 blockout.json（由 floor-007-plan.svg 匯出），
  // 載入失敗才用內建同值後備，地圖與遠景永遠同一座標。
  const poi = (name, fx, fz) => {
    const hit = blockout?.pois?.find((q) => q.name === name);
    return hit ? [hit.x, hit.z] : [fx, fz];
  };
  const VOLPUTA = poi('沃爾普塔', -255, 205);
  const group = new THREE.Group(); group.name = 'distant';
  const tiers = []; // { mat, haze } 供天空時間同步霾色
  const stats = { calls: 0, tris: 0 };
  if (eco || new URLSearchParams(location.search).has('nodistant')) {
    return { group, stats, setHaze() {} };
  }
  scene.add(group);
  let seed = 20261219;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const M = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
    new THREE.Vector3(sx, sy, sz));
  // 合併幾何（頂點色）成單一 mesh；haze = 混霧色比例（材質色乘算近似）
  function merged(parts, haze) {
    const P = [], N = [], C = [], col = new THREE.Color();
    for (const [geo, hex, m] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      g.applyMatrix4(m);
      const p = g.attributes.position, n = g.attributes.normal;
      col.set(hex);
      for (let i = 0; i < p.count; i++) {
        P.push(p.getX(i), p.getY(i), p.getZ(i));
        N.push(n.getX(i), n.getY(i), n.getZ(i));
        C.push(col.r, col.g, col.b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true, flatShading: true, roughness: 1, fog: false,
    });
    tiers.push({ mat, haze, attr: g.attributes.color, base: Float32Array.from(C) });
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = mesh.receiveShadow = false;
    group.add(mesh);
    stats.calls++; stats.tris += P.length / 9;
    return mesh;
  }
  const instanced = (geo, hex, spots, haze) => {
    const mat = new THREE.MeshStandardMaterial({
      color: hex, flatShading: true, roughness: 1, fog: false,
    });
    tiers.push({ mat, haze, base: new THREE.Color(hex) });
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    spots.forEach((s, i) => im.setMatrixAt(i, s));
    im.castShadow = im.receiveShadow = false;
    group.add(im);
    const tris = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
    stats.calls++; stats.tris += tris * spots.length;
    return im;
  };

  // ---- 遠山脊 r380–460（剪影級，南面海灣開口）----
  const far = [];
  for (let a = 0; a < Math.PI * 2; a += 0.075) {
    if (Math.sin(a) > 0.5) continue; // 南向留海
    const r = 400 + rnd() * 55, h = 42 + rnd() * 42, w = 72 + rnd() * 40;
    far.push([new THREE.ConeGeometry(w, h, 5),
      [0x7d97a8, 0x718ca0, 0x8aa2b2][(rnd() * 3) | 0],
      M(Math.cos(a) * r, h / 2 - 6, Math.sin(a) * r, rnd() * 3, 1, 1, 0.62)]);
  }
  merged(far, 0.58);

  // ---- 近山脊 r260–325（橄欖綠，POI 視線留缺口）----
  // 缺口方位：迷宮塔 W(π)、哈林 NW、萊克西奧 NE、沃爾普塔 SW
  const gaps = [poi('迷宮塔', -150, -30), poi('哈林樹宮', -60, -150),
    poi('萊克西奧', 128, -118), VOLPUTA].map(([x, z]) => Math.atan2(z, x));
  const near = [];
  for (let a = 0; a < Math.PI * 2; a += 0.1) {
    if (Math.sin(a) > 0.42) continue;
    if (gaps.some((g) => Math.abs(((a - g + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.16)) continue;
    if (rnd() < 0.18) continue;
    const r = 275 + rnd() * 45, h = 24 + rnd() * 26, w = 52 + rnd() * 30;
    near.push([new THREE.ConeGeometry(w, h, 5),
      [0x5d8266, 0x52755e, 0x6b8f70][(rnd() * 3) | 0],
      M(Math.cos(a) * r, h / 2 - 4, Math.sin(a) * r, rnd() * 3, 1, 1, 0.66)]);
  }
  merged(near, 0.38);

  // ---- 中景田野 r190–285（色塊級，現行植被/沙色系）----
  const fields = [];
  const fieldCols = [0x8fae6d, 0x7da05f, 0xd9d2bd, 0x6f9a5e, 0xcbb98f];
  for (let i = 0; i < 64; i++) {
    const a = rnd() * Math.PI * 2;
    if (Math.sin(a) > 0.45) continue; // 南面是海
    const r = 195 + rnd() * 90, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const w = 30 + rnd() * 38;
    fields.push([new THREE.BoxGeometry(w, 0.8, w * (0.6 + rnd() * 0.7)),
      fieldCols[(rnd() * fieldCols.length) | 0], M(x, 0.2, z, rnd() * 3)]);
  }
  // 道路續段：既有 backdrop 道路終點往外淡出（不畫硬終點，霾化承接）
  for (const [px, pz] of [poi('迷宮塔', -150, -30), poi('萊克西奧', 128, -118),
                          poi('特里布拉', -107, -98), poi('哈林樹宮', -60, -150)]) {
    const [x1, z1, x2, z2] = [px * 0.92, pz * 0.92, px * 1.42, pz * 1.42];
    const len = Math.hypot(x2 - x1, z2 - z1);
    fields.push([new THREE.BoxGeometry(6, 0.7, len), 0xe8dcc0,
      M((x1 + x2) / 2, 0.35, (z1 + z2) / 2, Math.atan2(x2 - x1, z2 - z1))]);
  }
  merged(fields, 0.22);

  // ---- 哈林森林 NW：樹宮（-60,-150）後方林帶延伸 ----
  const trees = [], trees2 = [];
  // 樹點同源：blockout.trees 取哈林 NW 象限（z<-140），每點種子抖動成簇；
  // 無 blockout 時退回程序化林帶（同中心同密度）。
  const spots = [];
  const srcTrees = (blockout?.trees || []).filter(([x, z]) => z < -140 && x < 20);
  if (srcTrees.length) {
    for (const [tx, tz, ts] of srcTrees)
      for (let k = 0; k < 4; k++)
        spots.push([tx + (rnd() - 0.5) * 22, tz + (rnd() - 0.5) * 22, ts]);
  } else {
    for (let i = 0; i < 380; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 95;
      spots.push([-95 + Math.cos(a) * r, -225 + Math.sin(a) * r * 0.78, 1]);
    }
  }
  for (const [x, z, ts] of spots) {
    if (Math.hypot(x, z) < 185) continue; // 不侵入既有 backdrop 層
    const s = (0.9 + rnd() * 1.2) * (0.7 + ts * 0.5);
    trees.push(M(x, 5.5 * s, z, rnd() * 3, s, s, s));
    trees2.push(M(x + 3.5, 8 * s, z + 2.5, rnd() * 3, s, s, s));
  }
  instanced(new THREE.ConeGeometry(3.4, 11, 6), 0x4d7a52, trees, 0.26);
  instanced(new THREE.ConeGeometry(2.5, 8, 6), 0x5d8a5e, trees2, 0.26);

  // ---- 沃爾普塔 SW（暫定，同地圖灰盒）：白牆＋鈷藍圓頂，同既有村鎮語彙 ----
  const houses = [], domes = [];
  for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 42;
    const x = VOLPUTA[0] + Math.cos(a) * r, z = VOLPUTA[1] + Math.sin(a) * r * 0.8;
    const s = 0.85 + rnd() * 0.9;
    houses.push(M(x, 3 * s, z, rnd() * 3, s, s, s));
    domes.push(M(x, 6 * s, z, 0, s, s, s));
  }
  instanced(new THREE.BoxGeometry(8, 6, 7), 0xf6f1e2, houses, 0.34);
  instanced(new THREE.SphereGeometry(3.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    0x2456a6, domes, 0.34);

  group.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); });

  // 天空時間同步：霧色混入各層材質（乘算近似霾化，夜晚自動壓暗偏藍）
  const tmp = new THREE.Color();
  function setHaze(fogColor) {
    for (const t of tiers) {
      if (t.attr) { // 頂點色真混合向霧色（乘算只壓暗、色相不退）
        const a = t.attr.array, b = t.base;
        for (let i = 0; i < a.length; i += 3) {
          tmp.setRGB(b[i], b[i + 1], b[i + 2]).lerp(fogColor, t.haze);
          a[i] = tmp.r; a[i + 1] = tmp.g; a[i + 2] = tmp.b;
        }
        t.attr.needsUpdate = true;
      } else if (t.base) t.mat.color.copy(t.base).lerp(fogColor, t.haze);
    }
  }
  setHaze(scene.fog ? scene.fog.color : new THREE.Color(0xc4e2ea));
  return { group, stats, setHaze };
}
