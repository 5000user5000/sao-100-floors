/**
 * 第 47 層 回憶之丘與繁花之城 — 一般 NPC 動畫風著色（2026-12-27 精緻化）
 * 職責：anime-pilot 方法（量測參數表 + shader 眼睛 + 兩階 toon 光 + 有色陰影）
 *       套到一般 NPC；同時把同一骨骼節點下同材質零件合併，壓 draw calls。
 * 範圍：只處理 kernel.npcs（一般 NPC）。不碰 Boss（boss-flora/face 檔）、
 *       不改玩家、不改共用 bodyMat/hairMat 本體（換成 NPC 專用 toon 材質）。
 * 依賴（kernel 共享）：THREE, npcs, bodyMat, hairMat, charMat, garmentMats, windUni
 * 匯出（kernel 共享）：applyNpcToon, npcToonStats
 * 面數：合併不增減三角形；群眾 NPC 目標 3–6k 面（統計寫入 npcToonStats）。
 */

let kernel;

function gradientMap(THREE) {
  const data = new Uint8Array([110, 175, 255]); // 三階：有色陰影 / 中間 / 受光
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function triCount(geo) {
  if (!geo || !geo.attributes.position) return 0;
  return (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
}

/* shader 眼睛高光：注入既有臉部貼圖材質（不改 face 檔、不換貼圖、眨眼切換照常）。
   在眼睛帶（UV 上半、左右眼區）對深色像素（虹膜/瞳孔/睫毛）加隨時間微動的
   濕潤高光，模擬 anime-pilot 的分層眼高光；強度克制，避免整臉發亮。 */
function injectEyeGlint(mat) {
  if (!mat || mat.userData._eyeGlint) return;
  mat.userData._eyeGlint = true;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, renderer) => {
    if (prev) prev(sh, renderer);
    sh.uniforms.uEyeTime = kernel.windUni ? kernel.windUni.uTime : { value: 0 };
    sh.fragmentShader = "uniform float uEyeTime;\n" + sh.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
       {
         vec2 fuv = vMapUv;
         float eyeBand = smoothstep(0.50, 0.58, fuv.y) * (1.0 - smoothstep(0.76, 0.84, fuv.y));
         float eyeSide = smoothstep(0.05, 0.11, abs(fuv.x - 0.5))
           * (1.0 - smoothstep(0.27, 0.34, abs(fuv.x - 0.5)));
         float lum = dot(diffuseColor.rgb, vec3(0.3333));
         float dark = smoothstep(0.62, 0.88, 1.0 - lum);
         float twinkle = 0.55 + 0.45 * sin(uEyeTime * 1.7 + fuv.x * 46.0 + fuv.y * 30.0);
         diffuseColor.rgb += vec3(1.0, 0.96, 0.90) * eyeBand * eyeSide * dark * twinkle * 0.13;
       }`);
  };
  mat.needsUpdate = true;
}

/* 遠距低模代理（群眾 LOD）：>18m 時以 1 個合併 mesh（約 600 面）取代
   17 個零件（17k-34k 面）；顏色取 look 參數表（髮/上衣/裙/膚），
   近距自動切回完整模型。切換邏輯在 npc-ai 距離降級段。 */
function buildProxy(n, bodyToon) {
  const THREE = kernel.THREE;
  const o = n.look || {};
  const female = o.female !== false;
  const items = [];
  const add = (geo, x, y, z, col, sx = 1, sy = 1, sz = 1, rz = 0) => {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz)),
      new THREE.Vector3(sx, sy, sz));
    items.push([geo, m, col]);
  };
  const skin = o.skin || 0xf2c9a8, hair = o.hair || 0x4a3626;
  const top = o.top || 0x8a6a9a, bottom = o.dress ? (o.skirt || top) : (o.bottom || 0x4a4a52);
  if (o.dress) add(new THREE.CylinderGeometry(0.13, 0.30, 0.78, 10, 1, true), 0, 0.52, 0, bottom);
  else {
    add(new THREE.CapsuleGeometry(0.075, 0.62, 3, 8), -0.09, 0.48, 0, bottom);
    add(new THREE.CapsuleGeometry(0.075, 0.62, 3, 8), 0.09, 0.48, 0, bottom);
  }
  add(new THREE.CapsuleGeometry(0.155, 0.42, 4, 10), 0, 1.12, 0, top, 1, 1, 0.78);
  add(new THREE.CapsuleGeometry(0.05, 0.42, 3, 7), -0.24, 1.08, 0, top, 1, 1, 1, 0.18);
  add(new THREE.CapsuleGeometry(0.05, 0.42, 3, 7), 0.24, 1.08, 0, top, 1, 1, 1, -0.18);
  add(new THREE.SphereGeometry(0.115, 12, 9), 0, 1.62, 0.01, skin, 0.92, 1.08, 0.98);
  add(new THREE.SphereGeometry(0.125, 12, 9), 0, 1.66, -0.035, hair, 1, 1.05, 1);
  if (female && o.style !== "short" && o.style !== "bun") {
    add(new THREE.CapsuleGeometry(0.10, 0.42, 3, 8), 0, 1.32, -0.13, hair, 1.15, 1, 0.55);
  }
  const geos = items.map(([geo, m, col]) => {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) {
      if (!["position", "normal", "uv", "color"].includes(k)) g.deleteAttribute(k);
    }
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(
      new Float32Array(g.attributes.position.count * 2), 2));
    const cnt = g.attributes.position.count;
    const c = new THREE.Color(col), arr = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    g.applyMatrix4(m);
    return g;
  });
  const mesh = new THREE.Mesh(
    THREE.BufferGeometryUtils.mergeGeometries(geos, false), bodyToon);
  mesh.castShadow = true;
  mesh.visible = false;
  mesh.name = "npc-proxy:" + (n.id || "");
  return mesh;
}

function applyNpcToon() {
  const THREE = kernel.THREE;
  if (!kernel.npcs || !kernel.npcs.length) return null;
  const grad = gradientMap(THREE);
  const bodyToon = new THREE.MeshToonMaterial({
    vertexColors: true, gradientMap: grad, side: THREE.DoubleSide });
  const hairToon = new THREE.MeshToonMaterial({
    vertexColors: true, gradientMap: grad, side: THREE.DoubleSide,
    map: kernel.hairMat ? kernel.hairMat.map : null });
  const garmentSet = new Set(kernel.garmentMats ? Object.values(kernel.garmentMats) : []);
  const stats = { npcs: 0, meshesBefore: 0, meshesAfter: 0, tris: 0, perNpc: [] };

  for (const n of kernel.npcs) {
    const root = n.ch && n.ch.root;
    if (!root) continue;
    let before = 0, tris = 0;
    root.traverse((m) => { if (m.isMesh) { before++; tris += triCount(m.geometry); } });

    /* 1) 換材質：body/hair/服裝共用材質 -> NPC 專用 toon；帶貼圖的軀幹/裙
          各自 clone 一份 toon 保留原貼圖；臉部貼圖只注入眼睛高光 shader。 */
    root.traverse((m) => {
      if (!m.isMesh) return;
      if (m === n.ch.faceMesh) { injectEyeGlint(m.material); return; }
      const mat = m.material;
      if (mat === kernel.bodyMat || mat === kernel.charMat || garmentSet.has(mat)) {
        m.material = bodyToon;
      } else if (mat === kernel.hairMat) {
        m.material = hairToon;
      } else if (mat && mat.map && !mat.transparent) {
        m.material = new THREE.MeshToonMaterial({
          map: mat.map, gradientMap: grad, side: mat.side,
          vertexColors: !!m.geometry.attributes.color });
      }
    });

    /* 2) 合併：每個骨骼節點下，同材質的直接子 mesh 烘焙本地矩陣後合併。
          動態髮束/圍巾在各自 dyn 群組內（單一 mesh 不受影響），姿勢動畫不變。 */
    const groups = [];
    root.traverse((o) => { if (o.isGroup) groups.push(o); });
    for (const grp of groups) {
      const byMat = new Map();
      for (const child of [...grp.children]) {
        if (!child.isMesh || child === n.ch.faceMesh) continue;
        if (child.material && child.material.transparent) continue;
        const key = child.material;
        if (!byMat.has(key)) byMat.set(key, []);
        byMat.get(key).push(child);
      }
      for (const [mat, meshes] of byMat) {
        if (meshes.length < 2) continue;
        const geos = [];
        let ok = true;
        for (const m of meshes) {
          m.updateMatrix();
          let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
          for (const k of Object.keys(g.attributes)) {
            if (!["position", "normal", "uv", "color"].includes(k)) g.deleteAttribute(k);
          }
          if (!g.attributes.uv) {
            g.setAttribute("uv", new THREE.BufferAttribute(
              new Float32Array(g.attributes.position.count * 2), 2));
          }
          if (!g.attributes.color) {
            const cnt = g.attributes.position.count;
            const col = new Float32Array(cnt * 3).fill(1);
            g.setAttribute("color", new THREE.BufferAttribute(col, 3));
          }
          g.applyMatrix4(m.matrix);
          geos.push(g);
        }
        let merged = null;
        try { merged = THREE.BufferGeometryUtils.mergeGeometries(geos, false); }
        catch (e) { ok = false; }
        if (!ok || !merged) continue;
        const mesh = new THREE.Mesh(merged, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = false;
        for (const m of meshes) grp.remove(m);
        grp.add(mesh);
      }
    }

    if (n.id !== "rei" && !n._proxy) {
      n._proxy = buildProxy(n, bodyToon);
      root.add(n._proxy);
      n._detail = n.ch.hips;
    }
    let after = 0;
    root.traverse((m) => { if (m.isMesh && m !== n._proxy) after++; });
    stats.npcs++;
    stats.meshesBefore += before;
    stats.meshesAfter += after;
    stats.tris += Math.round(tris);
    stats.perNpc.push({ id: n.id, meshesBefore: before, meshesAfter: after, tris: Math.round(tris), proxyTris: n._proxy ? Math.round(triCount(n._proxy.geometry)) : 0 });
    n._meshes = null; // npc-ai 遠距陰影清單重建
    n._shadowOn = undefined;
  }
  kernel.npcToonStats = stats;
  return stats;
}

export function register(context) {
  kernel = context;
  kernel.applyNpcToon = applyNpcToon;
}

export async function init(context) {
  kernel = context;
}
