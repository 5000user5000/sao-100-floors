// 第 46 層｜贔屓材質修飾：B+ 畫風（ART_DIRECTION_BIBLE §1「日系半寫實動畫 3D」）
// 載入後依材質名稱套用；換成別的模型時名稱對不上就整段略過。
//   0. 柔和分層明暗（soft layered shading）：直射光的受光量改成三層柔邊色階（暗面／半調／亮面），
//      仍保留 PBR 的粗糙度與清漆反應，所以殼、皮、碑三種表面的光澤差異還在。不加任何描邊。
//   1. 殼（天青釉）：中等光澤＋清漆；盾片中央略亮，往溝緣漸暗（aScute）；溝縫為暗苔綠霧面。
//   2. 皮（苔綠）：低光澤；程序化分塊鱗紋（3D Voronoi），每塊鱗片色調略有差異、鱗縫略暗略凹。
//      頭、頸、前肢比後肢與尾巴略亮，從觀測亭往下看時亮的一端就是頭。
//   3. 碑（石灰白）：粗石，大顆粒凹凸；少量由碑頂往下的淡水痕。碑面依規格無字。
import * as THREE from 'three';

const NOISE = /* glsl */`
vec3 bxHash3(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
// 3D Voronoi：x = F2 - F1（越小越接近鱗縫），yzw = 所在細胞的亂數
vec4 bxCell(vec3 x) {
  vec3 i = floor(x), f = fract(x); float d1 = 8.0, d2 = 8.0; vec3 id = vec3(0.0);
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int h = -1; h <= 1; h++) {
    vec3 g = vec3(float(h), float(j), float(k)); vec3 o = bxHash3(i + g); vec3 r = g + o - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = o; } else if (d < d2) d2 = d;
  }
  return vec4(sqrt(d2) - sqrt(d1), id);
}
float bxNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(bxHash3(i).x, bxHash3(i + vec3(1, 0, 0)).x, f.x), mix(bxHash3(i + vec3(0, 1, 0)).x, bxHash3(i + vec3(1, 1, 0)).x, f.x), f.y),
             mix(mix(bxHash3(i + vec3(0, 0, 1)).x, bxHash3(i + vec3(1, 0, 1)).x, f.x), mix(bxHash3(i + vec3(0, 1, 1)).x, bxHash3(i + vec3(1, 1, 1)).x, f.x), f.y), f.z); }
vec3 bxBump(vec3 surfPos, vec3 N, float h, float scale) {
  vec3 sx = dFdx(surfPos), sy = dFdy(surfPos);
  vec2 dH = vec2(dFdx(h), dFdy(h)) * scale;
  vec3 R1 = cross(sy, N), R2 = cross(N, sx); float det = dot(sx, R1);
  vec3 grad = sign(det) * (dH.x * R1 + dH.y * R2);
  return normalize(abs(det) * N - grad);
}
// 柔和分層：三層柔邊色階，與原本的 Lambert 混合（保留一點體積感）
float bxBand(float d) {
  float s = 0.42 * smoothstep(0.0, 0.07, d) + 0.58 * smoothstep(0.30, 0.42, d);
  return mix(d, s, 0.5);
}`;

// 把 RE_Direct_Physical 的 irradiance 換成分層版本（只動這一行；陰影仍由 directLight.color 帶入）
const LAYERED = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  'vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = bxBand( dotNL ) * directLight.color;');

function patch(mat, key, { vert = '', vertMain = '', frag = '', afterMap = '', afterColor = '', afterRough = '', afterNormal = '', afterLights = '' }) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${vert}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertMain}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}\n${frag}`)
      .replace('#include <lights_physical_pars_fragment>', LAYERED)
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
// 必須乘上節點矩陣才是真實尺寸；鱗紋頻率以公尺為準。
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

const SKIN_SCALES = (freq, tint) => ({
  vert: 'attribute vec3 aBxP; varying vec3 vBxP;', vertMain: 'vBxP = aBxP;', frag: 'varying vec3 vBxP; float bxSeam;',
  afterColor: `{ vec4 c = bxCell(vBxP * ${freq.toFixed(2)});
      bxSeam = 1.0 - smoothstep(0.02, 0.12, c.x);                               // 鱗縫
      diffuseColor.rgb *= ${tint} * (0.93 + 0.12 * c.y) * (1.0 - 0.2 * bxSeam); }`,
  afterRough: 'roughnessFactor = clamp(roughnessFactor + 0.1 * bxSeam, 0.6, 1.0);',
  afterNormal: 'normal = bxBump(-vViewPosition, normal, -bxSeam * 0.01, 1.0);',
});

export function applyBossMaterials(rig) {
  const byName = new Map();
  rig.scene.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(rig.scene.matrixWorld).invert();
  rig.scene.traverse((o) => { if (!o.isMesh) return; const m = o.material; if (m && m.name) { if (!byName.has(m.name)) byName.set(m.name, []); byName.get(m.name).push(o); } });
  const fore = new Set();
  for (const k of ['neck', 'head', 'jaw', 'foreL', 'foreR']) if (rig[k]) rig[k].traverse((o) => { if (o.isMesh) fore.add(o); });

  // ---- 2. 皮：前半身（頭頸前肢）略亮、後半身略暗；鱗紋 ----
  for (const nm of ['M_bixi_skin', 'M_bixi_skin_plate']) {
    const list = byName.get(nm); if (!list) continue;
    const base = list[0].material, plate = nm.endsWith('plate');
    const front = base.clone(); front.name = nm + '_fore';
    patch(front, `bx-${nm}-fore`, SKIN_SCALES(plate ? 1.1 : 1.7, '1.06'));
    patch(base, `bx-${nm}-hind`, SKIN_SCALES(plate ? 1.1 : 1.7, '0.86'));
    for (const o of list) { restPos(o, rootInv); if (fore.has(o)) o.material = front; }
    rig.mats.add(front);
  }

  // ---- 1. 殼：天青釉 ----
  const shell = byName.get('M_bixi_shell'), groove = byName.get('M_bixi_shell_groove');
  if (shell && groove) {
    for (const s of shell) { const g = groove.find((o) => o.parent === s.parent) || groove[0]; scuteWeight(s, restPos(s, rootInv), restPos(g, rootInv)); }
    for (const m of new Set(shell.map((o) => o.material))) {
      if (m.clearcoat !== undefined) { m.clearcoat = 0.4; m.clearcoatRoughness = 0.32; }
      patch(m, 'bx-shell-bplus', {
        vert: 'attribute float aScute; attribute vec3 aBxP; varying float vScute; varying vec3 vBxP;', vertMain: 'vScute = aScute; vBxP = aBxP;',
        frag: 'varying float vScute; varying vec3 vBxP; float bxG;',
        afterColor: `bxG = smoothstep(0.05, 0.7, vScute);
          diffuseColor.rgb *= mix(0.68, 1.06, bxG) * (0.96 + 0.08 * bxNoise(vBxP * 0.6));`,      // 盾片中央亮、溝緣暗（柔和兩層）
        afterRough: 'roughnessFactor = mix(0.7, roughnessFactor, bxG);',
        afterLights: '#ifdef USE_CLEARCOAT\n material.clearcoat *= 0.3 + 0.7 * bxG;\n#endif',
      });
    }
    for (const gm of new Set(groove.map((o) => o.material))) patch(gm, 'bx-groove-bplus', {});
  }

  // ---- 腹甲、爪、眼：只套分層明暗 ----
  for (const nm of ['M_bixi_plastron', 'M_bixi_claw', 'M_bixi_eye', 'M_bixi_iris']) {
    const list = byName.get(nm); if (!list) continue;
    for (const m of new Set(list.map((o) => o.material))) patch(m, 'bx-flat-' + nm, {});
  }

  // ---- 3. 碑：石灰白粗石 ----
  const stele = byName.get('M_bixi_stele'), core = byName.get('M_bixi_stele_core');
  if (stele && rig.stele) {
    // 頂點換到碑座（Stele 節點）座標，碎片飛出去時紋路跟著碎片走
    rig.scene.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(rig.stele.matrixWorld).invert(), M = new THREE.Matrix4(), v = new THREE.Vector3();
    let yMin = Infinity, yMax = -Infinity; const parts = [];
    for (const o of [...stele, ...(core || [])]) {
      M.multiplyMatrices(inv, o.matrixWorld); const p = o.geometry.attributes.position, a = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); a.set([v.x, v.y, v.z], i * 3); yMin = Math.min(yMin, v.y); yMax = Math.max(yMax, v.y); }
      parts.push([o, a]);
    }
    for (const [o, a] of parts) if (!o.geometry.attributes.aSteleP) o.geometry.setAttribute('aSteleP', new THREE.BufferAttribute(a, 3));
    const mats = new Set([...stele, ...(core || [])].map((o) => o.material));
    for (const m of mats) patch(m, 'bx-stele-bplus-' + m.name, {
      vert: 'attribute vec3 aSteleP; varying vec3 vSP;', vertMain: 'vSP = aSteleP;',
      frag: `varying vec3 vSP; float bxGr; const float BX_Y0 = ${yMin.toFixed(3)}, BX_Y1 = ${yMax.toFixed(3)};`,
      afterColor: `{
        float h = clamp((vSP.y - BX_Y0) / (BX_Y1 - BX_Y0), 0.0, 1.0);
        float u = vSP.x + vSP.z * 1.7;
        bxGr = bxNoise(vSP * 7.0) * 0.6 + bxNoise(vSP * 19.0) * 0.4;                  // 粗石顆粒
        float streak = smoothstep(0.55, 0.75, bxNoise(vec3(u * 2.2, 0.0, 1.7))) * smoothstep(0.35, 1.0, h);   // 少量淡水痕
        diffuseColor.rgb *= (0.9 + 0.14 * bxGr) * (1.0 - 0.22 * streak) * mix(0.9, 1.0, h); }`,
      afterRough: 'roughnessFactor = 0.97;',
      afterNormal: 'normal = bxBump(-vViewPosition, normal, bxGr * 0.012, 1.0);',
    });
  }
}
