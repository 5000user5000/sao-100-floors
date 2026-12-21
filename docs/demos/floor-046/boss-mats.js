// 第 46 層｜贔屓材質修飾（載入後套用；依材質名稱比對，換成別的模型時對不上就整段略過）
//   1. 頭、頸、前肢：皮膚反照率較亮（淡赭黃，帶縱紋），與背甲、後肢形成前亮後暗的對比——
//      後肢與尾巴略壓暗。從觀測亭往下看水下的影子時，亮的一端就是頭。這是固定的物體顏色，不隨距離或視角變。
//   2. 背甲老釉：釉只在盾片中央積得厚（較亮、略有光澤），往溝縫變薄、露出灰褐胎土，較暗、較粗糙；
//      整面再疊兩層開片（大片冰裂＋細碎紋，3D Voronoi 邊界），裂紋吃進污垢，略暗、略凹、較粗糙。
//   3. 碑面水漬：由碑頂往下流的深色水痕與白色鈣化流痕（程序化遮罩，碑座座標），碑面依規格無字。
import * as THREE from 'three';

// 3D Voronoi：回傳 F2 - F1（越小越接近裂紋）
const VORONOI = /* glsl */`
vec3 bxHash3(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
float bxCrack(vec3 x) {
  vec3 i = floor(x), f = fract(x); float d1 = 8.0, d2 = 8.0;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int h = -1; h <= 1; h++) {
    vec3 g = vec3(float(h), float(j), float(k)); vec3 r = g + bxHash3(i + g) - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return sqrt(d2) - sqrt(d1);
}
float bxNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float n = mix(mix(mix(bxHash3(i).x, bxHash3(i + vec3(1, 0, 0)).x, f.x), mix(bxHash3(i + vec3(0, 1, 0)).x, bxHash3(i + vec3(1, 1, 0)).x, f.x), f.y),
                mix(mix(bxHash3(i + vec3(0, 0, 1)).x, bxHash3(i + vec3(1, 0, 1)).x, f.x), mix(bxHash3(i + vec3(0, 1, 1)).x, bxHash3(i + vec3(1, 1, 1)).x, f.x), f.y), f.z);
  return n; }
// 由高度場在螢幕空間的導數擾動法線（同 three.js perturbNormalArb）
vec3 bxBump(vec3 surfPos, vec3 N, float h, float scale) {
  vec3 sx = dFdx(surfPos), sy = dFdy(surfPos);
  vec2 dH = vec2(dFdx(h), dFdy(h)) * scale;
  vec3 R1 = cross(sy, N), R2 = cross(N, sx); float det = dot(sx, R1);
  vec3 grad = sign(det) * (dH.x * R1 + dH.y * R2);
  return normalize(abs(det) * N - grad);
}`;

function patch(mat, key, { vert = '', vertMain = '', frag = '', afterMap = '', afterRough = '', afterNormal = '', afterLights = '', afterColor = '' }) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${vert}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertMain}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${VORONOI}\n${frag}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${afterMap}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${afterColor}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${afterRough}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${afterNormal}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${afterLights}`);
  };
  mat.customProgramCacheKey = () => key;
  mat.needsUpdate = true;
}

// 靜止姿勢下的頂點位置（公尺，模型根座標）。glb 用了 KHR_mesh_quantization，position 是正規化整數，
// 必須乘上節點矩陣才是真實尺寸；裂紋、紋理的頻率都以公尺為準。
function restPos(mesh, rootInv) {
  const p = mesh.geometry.attributes.position, M = new THREE.Matrix4().multiplyMatrices(rootInv, mesh.matrixWorld), v = new THREE.Vector3(), a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); a[i * 3] = v.x; a[i * 3 + 1] = v.y; a[i * 3 + 2] = v.z; }
  mesh.geometry.setAttribute('aBxP', new THREE.BufferAttribute(a, 3));
  return a;
}

// 每個背甲頂點離最近盾溝頂點的距離 → 0（溝緣）…1（盾片中央）
function scuteWeight(shellMesh, sp, gp) {
  const CELL = 0.4, grid = new Map(), key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512);
  for (let i = 0; i < gp.length / 3; i++) {
    const k = key(Math.floor(gp[i * 3] / CELL), Math.floor(gp[i * 3 + 1] / CELL), Math.floor(gp[i * 3 + 2] / CELL));
    let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(i);
  }
  const n = sp.length / 3, out = new Float32Array(n), MAXD = 0.8, R = Math.ceil(MAXD / CELL);
  for (let i = 0; i < n; i++) {
    const x = sp[i * 3], y = sp[i * 3 + 1], z = sp[i * 3 + 2], cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), cz = Math.floor(z / CELL);
    let best = MAXD * MAXD;
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) for (let c = -R; c <= R; c++) {
      const arr = grid.get(key(cx + a, cy + b, cz + c)); if (!arr) continue;
      for (const j of arr) { const dx = gp[j * 3] - x, dy = gp[j * 3 + 1] - y, dz = gp[j * 3 + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < best) best = d; }
    }
    out[i] = Math.sqrt(best) / MAXD;
  }
  shellMesh.geometry.setAttribute('aScute', new THREE.BufferAttribute(out, 1));
}

export function applyBossMaterials(rig) {
  const byName = new Map(); const meshes = [];
  rig.scene.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(rig.scene.matrixWorld).invert();
  rig.scene.traverse((o) => { if (!o.isMesh) return; meshes.push(o); const m = o.material; if (m && m.name) { if (!byName.has(m.name)) byName.set(m.name, []); byName.get(m.name).push(o); } });

  // ---- 1. 頭、頸、前肢的亮皮 ----
  const skin = byName.get('M_bixi_skin');
  if (skin) {
    const bright = skin[0].material.clone(); bright.name = 'M_bixi_skin_fore';
    bright.color.setRGB(1, 1, 1);
    patch(bright, 'bx-skin-fore', {
      vert: 'attribute vec3 aBxP; varying vec3 vBxP;', vertMain: 'vBxP = aBxP;', frag: 'varying vec3 vBxP;',
      afterMap: `{ float st = smoothstep(0.35, 0.75, bxNoise(vec3(vBxP.x * 9.0, vBxP.y * 2.0, vBxP.z * 1.2)));
        // 皮膚貼圖平均反照率約 0.18／0.15／0.09（深褐皮革）；頭頸、前肢改成約 0.5／0.44／0.31 的淡赭黃，保留貼圖的皺紋明暗
        float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) / 0.15;
        diffuseColor.rgb = vec3(0.5, 0.44, 0.31) * clamp(0.65 + 0.35 * lum, 0.5, 1.3) * mix(0.85, 1.1, st); }`,   // 縱向淡紋（龜頭常見的縱斑）
    });
    const fore = new Set();
    for (const k of ['neck', 'head', 'jaw', 'foreL', 'foreR']) if (rig[k]) rig[k].traverse((o) => { if (o.isMesh) fore.add(o); });
    for (const o of fore) if (o.material && o.material.name === 'M_bixi_skin') { o.material = bright; restPos(o, rootInv); }
    rig.mats.add(bright);
    for (const m of new Set(skin.map((o) => o.material))) if (m !== bright) m.color.multiplyScalar(0.7);   // 後肢、尾巴略暗：前亮後暗
  }

  // ---- 2. 背甲老釉 ----
  const shell = byName.get('M_bixi_shell'), groove = byName.get('M_bixi_shell_groove');
  if (shell && groove) {
    for (const s of shell) { const g = groove.find((o) => o.parent === s.parent) || groove[0]; scuteWeight(s, restPos(s, rootInv), restPos(g, rootInv)); }
    for (const m of new Set(shell.map((o) => o.material))) {
    m.color.setRGB(0.5, 0.64, 0.64);                     // 原 0.60/0.80/0.78：整體壓暗
    if (m.normalScale) m.normalScale.multiplyScalar(0.8);
    if (m.clearcoat !== undefined) { m.clearcoat = Math.min(m.clearcoat, 0.22); m.clearcoatRoughness = Math.max(m.clearcoatRoughness, 0.4); }   // 原 0.45：老釉不該像拋光石
    patch(m, 'bx-shell-glaze', {
      vert: 'attribute float aScute; attribute vec3 aBxP; varying float vScute; varying vec3 vBxP;', vertMain: 'vScute = aScute; vBxP = aBxP;',
      frag: 'varying float vScute; varying vec3 vBxP; float bxGlaze; float bxCr;',
      afterMap: `
        diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11))), diffuseColor.rgb, 0.55);   // 釉下紋理減彩，不像大理石紋
        bxGlaze = smoothstep(0.08, 0.85, vScute) * (0.8 + 0.4 * bxNoise(vBxP * 2.3));      // 釉層厚度：盾片中央厚、溝緣薄
        { vec3 q = vBxP + 0.35 * vec3(bxNoise(vBxP * 1.3), bxNoise(vBxP * 1.3 + 4.1), bxNoise(vBxP * 1.3 + 8.7));   // 扭曲座標，裂片不成規則多邊形
          float big = bxCrack(q * 2.6), fine = bxCrack(q * 9.0 + 7.3);
          bxCr = max(1.0 - smoothstep(0.0, 0.03 + 0.03 * bxNoise(q * 6.0), big), 0.45 * (1.0 - smoothstep(0.0, 0.03, fine))) * (0.3 + 0.7 * bxGlaze) * smoothstep(0.2, 0.6, bxNoise(q * 0.9) + 0.3); }
        { vec3 body = diffuseColor.rgb * vec3(0.62, 0.58, 0.5);                            // 釉薄處透出灰褐胎色
          diffuseColor.rgb = mix(body * 0.62, diffuseColor.rgb, bxGlaze); }
      `,
      // 頂點色（青苔）乘完之後再上釉：釉厚的盾片中央蓋住青苔、呈天青；溝緣釉薄，青苔與胎色露出
      afterColor: `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.29, 0.28) * (0.8 + 0.4 * bxNoise(vBxP * 1.7)), 0.5 * smoothstep(0.15, 1.0, bxGlaze));
        diffuseColor.rgb *= 1.0 - 0.38 * bxCr;`,                                             // 開片吃進污垢
      afterRough: 'roughnessFactor = clamp(mix(0.92, 0.6, bxGlaze) + 0.3 * bxCr, 0.45, 1.0) * mix(1.0, roughnessFactor, 0.3);',
      afterNormal: 'normal = bxBump(-vViewPosition, normal, -bxCr * 0.006, 1.0);',
      afterLights: '#ifdef USE_CLEARCOAT\n material.clearcoat *= bxGlaze * (1.0 - bxCr);\n material.clearcoatRoughness = max(material.clearcoatRoughness, 0.4 + 0.4 * bxCr);\n#endif',
    });
    }
    for (const gm of new Set(groove.map((o) => o.material))) {
      gm.color.multiplyScalar(0.7); gm.roughness = 1;
      patch(gm, 'bx-shell-groove', { afterRough: 'roughnessFactor = max(roughnessFactor, 0.92);' });
    }
  }

  // ---- 3. 碑面水漬與鈣化流痕 ----
  const stele = byName.get('M_bixi_stele');
  if (stele && rig.stele) {
    // 頂點換到碑座（Stele 節點）座標，碎片飛出去時水漬跟著碎片走
    rig.scene.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(rig.stele.matrixWorld).invert(), M = new THREE.Matrix4(), v = new THREE.Vector3();
    let yMin = Infinity, yMax = -Infinity; const parts = [];
    for (const o of stele) {
      M.multiplyMatrices(inv, o.matrixWorld); const p = o.geometry.attributes.position, a = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); a.set([v.x, v.y, v.z], i * 3); yMin = Math.min(yMin, v.y); yMax = Math.max(yMax, v.y); }
      parts.push([o, a]);
    }
    for (const [o, a] of parts) o.geometry.setAttribute('aSteleP', new THREE.BufferAttribute(a, 3));
    for (const m of new Set(stele.map((o) => o.material))) patch(m, 'bx-stele-stain', {
      vert: 'attribute vec3 aSteleP; varying vec3 vSP;', vertMain: 'vSP = aSteleP;',
      frag: `varying vec3 vSP; float bxWet; float bxCal; const float BX_Y0 = ${yMin.toFixed(3)}, BX_Y1 = ${yMax.toFixed(3)};`,
      afterMap: `{
        float h = clamp((vSP.y - BX_Y0) / (BX_Y1 - BX_Y0), 0.0, 1.0);                       // 0 碑腳 … 1 碑頂
        float u = vSP.x + vSP.z * 1.7;                                                     // 橫向座標（正面、側面都用）
        float col = bxNoise(vec3(u * 3.2, 0.0, 1.7));                                      // 每一道流痕的起點強度
        float len = 0.4 + 0.6 * bxNoise(vec3(u * 3.2, 5.0, 0.3));                         // 流痕往下流多長
        float streak = smoothstep(0.3, 0.62, bxNoise(vec3(u * 6.0, vSP.y * 0.45, 3.1))) * smoothstep(1.0 - len, 1.0, h + 0.08 * bxNoise(vSP * 4.0));
        bxWet = clamp(streak * (0.6 + 0.6 * col) + smoothstep(0.86, 1.0, h) * 0.5, 0.0, 1.0);
        float cal = smoothstep(0.5, 0.78, bxNoise(vec3(u * 11.0, vSP.y * 0.35, 8.0))) * smoothstep(0.2, 0.9, h) * smoothstep(0.25, 0.7, col) * (1.0 - bxWet * 0.6);
        bxCal = cal * (0.6 + 0.4 * bxNoise(vSP * 9.0));
        diffuseColor.rgb *= 0.86 * mix(vec3(1.0), vec3(0.3, 0.31, 0.26), bxWet);          // 碑石整體略舊；深色水痕（含水、藻）
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.79, 0.74), bxCal * 0.85);     // 白色碳酸鈣流痕
      }`,
      afterRough: 'roughnessFactor = clamp(roughnessFactor - 0.25 * bxWet + 0.15 * bxCal, 0.35, 1.0);',
      afterNormal: 'normal = bxBump(-vViewPosition, normal, bxCal * 0.004, 1.0);',
    });
  }
  void meshes;
}
