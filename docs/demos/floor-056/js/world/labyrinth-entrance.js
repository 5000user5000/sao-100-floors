/**
 * 第 56 層 — 迷宮塔入場視覺（Jimmy 2026-12-27 實玩修復第 12 項）
 * 參考第 1 層城門作法：雙旗幟柱、火盆火焰（既有 fireSrc 粒子）、
 * 地面紋章環（石環+水晶鑲嵌+發光假光暈）、低霧粒子環。
 * 效能：靜態件走 put bucket 合併（零新增 draw call 類別）、旗幟 2 mesh
 * 頂點擺動只在玩家 <80m、霧氣 1 個 Points（120 點池化、<70m 才更新）、
 * 不新增 PointLight（全場點光上限守恆，發光靠 emissive+glow sprite）。
 * 註冊：main.js 在 art-polish 後、particles 前 init（glowPts/fireSrc
 * 須在粒子系統消費前加入）；動畫由 loop 呼叫 kernel.updateLabyrinthGate。
 */
let kernel;
let banners = [];   // {mesh, base, phase}
let mist = null;    // {points, base, speeds}
let fakeLight = null; // {pool, shaft, shards, baseY}

function buildEntrance() {
  const x = -30, z = -136, base = 8.7;   // 與 story-places buildLabyrinth 一致
  const gy = kernel.groundH(x, -121.5);
  /* 地面紋章：石環 + 內圈水晶鑲嵌 + 八方刻線（台階前廣場） */
  kernel.put("stone", kernel.TOR(3.1, .16), x, gy + .1, -121.5,
    { rx: Math.PI / 2, uv: 2 });
  kernel.put("crystal", kernel.TOR(2.55, .07), x, gy + .12, -121.5,
    { rx: Math.PI / 2 });
  kernel.put("stone", kernel.CYL(1.15, 1.3, .14, 8), x, gy + .07, -121.5,
    { uv: 1.4 });
  kernel.put("crystal", new kernel.THREE.OctahedronGeometry(.42, 0),
    x, gy + .34, -121.5, { sy: .55 });
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * kernel.TAU;
    kernel.put(i % 2 ? "stone" : "crystal",
      kernel.RB(.24, .1, 1.15, .03),
      x + Math.cos(a) * 1.95, gy + .1, -121.5 + Math.sin(a) * 1.95,
      { ry: -a + Math.PI / 2, uv: 1 });
  }
  kernel.bigGlowPts.push(new kernel.V3(x, gy + .8, -121.5));
  /* 雙旗幟柱（台階兩側）+ 火盆（火焰走既有 fireSrc 粒子池） */
  [-1, 1].forEach(s => {
    const px = x + s * 5.6, pz = -122.6, py = kernel.groundH(px, pz);
    kernel.put("stone", kernel.RB(1.1, .8, 1.1, .08), px, py + .3, pz, { uv: 1.4 });
    kernel.put("log", kernel.CYL(.09, .13, 7.6, 9), px, py + 4.1, pz, { uvy: 2.4, uv: 1 });
    kernel.put("iron", kernel.CYL(.04, .04, 2.1, 6), px, py + 7.45, pz,
      { rz: Math.PI / 2 });
    kernel.put("brass", kernel.SPH(.14, 9, 7), px, py + 8.0, pz);
    kernel.collide(px, pz, .34, { y0: py - .5, y1: py + 7.8, kind: "flagpole", los: false });
    const bx = x + s * 4.4, bz = -124.2, by = kernel.groundH(bx, bz);
    kernel.brazier(bx, by + .05, bz, 1.25);
    kernel.collide(bx, bz, .78, { y0: by - .4, y1: by + 1.5, kind: "brazier", los: false });
    /* 垂旗：獨立 mesh 擺動（2 draw，遠距隱藏） */
    const g = new kernel.THREE.PlaneGeometry(1.5, 3.4, 6, 10);
    g.translate(0, -1.7, 0);
    const mesh = new kernel.THREE.Mesh(g, kernel.MAT.banner);
    mesh.position.set(px, py + 7.4, pz);
    mesh.rotation.y = s * .18;
    mesh.castShadow = true;
    kernel.scene.add(mesh);
    banners.push({ mesh, base: g.attributes.position.array.slice(),
      phase: s * 1.7, x: px, z: pz });
  });
  /* 封印門兩側既有火盆補碰撞（story-places 只建長相） */
  [-1, 1].forEach(s => kernel.collide(x + s * 3.3, z + 10.9, .72,
    { y0: base, y1: base + 2.6, kind: "brazier", los: false }));
  kernel.flushBuckets(kernel.scene, true);
  /* 低霧環：池化 Points，繞紋章緩慢漂移 */
  const N = 120, pos = new Float32Array(N * 3), baseArr = new Float32Array(N * 3);
  const speeds = new Float32Array(N);
  const R = kernel.mulberry(5627);
  for (let i = 0; i < N; i++) {
    const a = R() * kernel.TAU, r = 3.5 + R() * 9;
    baseArr[i * 3] = x + Math.cos(a) * r;
    baseArr[i * 3 + 1] = gy + .35 + R() * 1.5;
    baseArr[i * 3 + 2] = -121.5 + Math.sin(a) * r * .8;
    speeds[i] = .12 + R() * .3;
  }
  pos.set(baseArr);
  const geo = new kernel.THREE.BufferGeometry();
  geo.setAttribute("position", new kernel.THREE.BufferAttribute(pos, 3)
    .setUsage(kernel.THREE.DynamicDrawUsage));
  const mat = new kernel.THREE.PointsMaterial({
    map: kernel.glowTexture ? kernel.glowTexture() : null,
    color: 0x9fc4cc, size: 3.2, transparent: true, opacity: .13,
    depthWrite: false, blending: kernel.THREE.AdditiveBlending,
    sizeAttenuation: true });
  const points = new kernel.THREE.Points(geo, mat);
  points.frustumCulled = false;
  kernel.scene.add(points);
  mist = { points, base: baseArr, speeds, cx: x, cz: -121.5 };
  /* 假光氛圍（2026-12-27 精緻化，無新 PointLight）：紋章地面光池
     （additive 圓盤）＋封印門光柱（additive 錐）＋漂浮水晶碎片
     （1 個 InstancedMesh），全靠 emissive/additive，遠距隱藏。 */
  const pool = new kernel.THREE.Mesh(
    new kernel.THREE.CircleGeometry(4.6, 28),
    new kernel.THREE.MeshBasicMaterial({ color: 0x3fa8b8, transparent: true,
      opacity: .16, blending: kernel.THREE.AdditiveBlending, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(x, gy + .16, -121.5);
  kernel.scene.add(pool);
  const shaft = new kernel.THREE.Mesh(
    new kernel.THREE.CylinderGeometry(1.1, 3.4, 9.5, 18, 1, true),
    new kernel.THREE.MeshBasicMaterial({ color: 0x7fd4e8, transparent: true,
      opacity: .07, blending: kernel.THREE.AdditiveBlending, depthWrite: false,
      side: kernel.THREE.DoubleSide }));
  shaft.position.set(x, gy + 4.9, -124.6);
  kernel.scene.add(shaft);
  const shards = new kernel.THREE.InstancedMesh(
    new kernel.THREE.OctahedronGeometry(.17, 0), kernel.MAT.crystal, 10);
  shards.castShadow = false;
  kernel.scene.add(shards);
  fakeLight = { pool, shaft, shards, cx: x, cy: gy, cz: -122.6,
    m4: new kernel.THREE.Matrix4(), q: new kernel.THREE.Quaternion(),
    e: new kernel.THREE.Euler(), v: new kernel.THREE.Vector3(),
    sc: new kernel.THREE.Vector3(1, 1.7, 1) };
}

function updateLabyrinthGate(dt, time) {
  const P = kernel.P;
  if (!P) return;
  const dx = P.pos.x + 30, dz = P.pos.z + 121.5;
  const d2 = dx * dx + dz * dz;
  const near = d2 < 6400;                    // 80m
  for (const b of banners) {
    b.mesh.visible = near;
    if (!near) continue;
    const p = b.mesh.geometry.attributes.position, base = b.base;
    for (let j = 0; j < p.count; j++) {
      const bx = base[j * 3], by = base[j * 3 + 1], t = -by / 3.4;
      p.setZ(j, Math.sin(time * 2.6 + b.phase + t * 4 + bx * 2) * .13 * t);
    }
    p.needsUpdate = true;
  }
  if (fakeLight) {
    const vis = d2 < 10000;                 // 100m
    fakeLight.pool.visible = fakeLight.shaft.visible =
      fakeLight.shards.visible = vis;
    if (vis) {
      const pulse = .82 + Math.sin(time * 1.6) * .18;
      fakeLight.pool.material.opacity = .16 * pulse;
      fakeLight.shaft.material.opacity = .07 * pulse;
      for (let i = 0; i < 10; i++) {
        const a = time * .22 + i / 10 * kernel.TAU;
        const r = 3.1 + Math.sin(time * .7 + i * 2.1) * .5;
        fakeLight.e.set(time * .9 + i, a, 0);
        fakeLight.q.setFromEuler(fakeLight.e);
        fakeLight.m4.compose(fakeLight.v.set(
          fakeLight.cx + Math.cos(a) * r,
          fakeLight.cy + 1.1 + Math.sin(time * 1.3 + i * 1.7) * .55 + (i % 3) * .5,
          fakeLight.cz + Math.sin(a) * r * .8), fakeLight.q, fakeLight.sc);
        fakeLight.shards.setMatrixAt(i, fakeLight.m4);
      }
      fakeLight.shards.instanceMatrix.needsUpdate = true;
    }
  }
  if (mist) {
    mist.points.visible = d2 < 4900;         // 70m
    if (mist.points.visible) {
      const p = mist.points.geometry.attributes.position;
      const arr = p.array, base = mist.base;
      for (let i = 0; i < mist.speeds.length; i++) {
        const a = time * mist.speeds[i] * .12 + i;
        arr[i * 3] = base[i * 3] + Math.sin(a) * 1.6;
        arr[i * 3 + 1] = base[i * 3 + 1] + Math.sin(time * .4 + i * 1.3) * .22;
        arr[i * 3 + 2] = base[i * 3 + 2] + Math.cos(a * .8) * 1.2;
      }
      p.needsUpdate = true;
    }
  }
}

export function register(context) {
  kernel = context;
  kernel.updateLabyrinthGate = updateLabyrinthGate;
}
export async function init(context) {
  kernel = context;
  buildEntrance();
}
