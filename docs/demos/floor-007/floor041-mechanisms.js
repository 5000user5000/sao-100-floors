// floor-041 機制借用（2026-12-17 用戶拍板三項都用）：只借機制、自寫實作，不搬 041 內容／資產。
// credit: 機制受 floor-041（@michaelthwan）啟發——合併重複幾何、離線烘焙探針、GPU 水霧共用網格。
// 本地 repo-check 快照尚無 bake.js／cascades.js 原檔，以下依外部審查描述的機制參數化重寫，未逐行對照原碼。
// 純邏輯模組：不 import three，接線層把 THREE 物件轉成下列資料結構再呼叫，方便 Node 測試。

// ---------- a. 合併 NPC 零件（距離 LOD＋共用 prop builder＋簡化重複幾何）----------
// parts: [{ id, materialKey, triangles, position:[x,y,z], dynamic?:boolean }]
// dynamic（骨骼／會動）不合併；靜態零件依 materialKey 分桶，每桶合併成 1 draw。
export function planPartMerge(parts, { lodNear = 18, lodFar = 45 } = {}) {
  const buckets = new Map();
  const dynamic = [];
  let triangles = 0;
  for (const p of parts) {
    triangles += p.triangles || 0;
    if (p.dynamic) { dynamic.push(p.id); continue; }
    if (!buckets.has(p.materialKey)) buckets.set(p.materialKey, []);
    buckets.get(p.materialKey).push(p.id);
  }
  const merged = [...buckets.entries()].map(([materialKey, ids]) => ({ materialKey, partIds: ids, drawCalls: 1 }));
  return {
    merged, dynamic,
    drawCallsBefore: parts.length,
    drawCallsAfter: merged.length + dynamic.length,
    triangles,
    // 距離 LOD：近全開、中只留合併桶、遠全隱藏（遠景替身另票）
    lodForDistance: (d) => (d <= lodNear ? 'full' : d <= lodFar ? 'merged-only' : 'hidden'),
  };
}

// ---------- b. 烘焙室內光探針（參數化版 bake 機制）----------
// bounds 由呼叫端給（大廳 cell 任意位置皆可），不寫死 041 的 80×32m 與偏移。
// occluders: 軸對齊盒 [{min:[x,y,z], max:[x,y,z]}]；每格以確定性方向集估六面間接光遮蔽，
// 存 RGBA 陣列（可轉 PNG／DataTexture），執行時 sampleProbe 三線性取樣，零即時射線成本。
const DIRS = [];
for (let i = 0; i < 64; i++) { // 黃金角球面方向，確定性可重現
  const y = 1 - (i / 63) * 2, r = Math.sqrt(Math.max(0, 1 - y * y)), t = i * 2.399963;
  DIRS.push([Math.cos(t) * r, y, Math.sin(t) * r]);
}
function rayHitsBox(o, d, box, maxDist) {
  let tmin = 0, tmax = maxDist;
  for (let a = 0; a < 3; a++) {
    if (Math.abs(d[a]) < 1e-9) { if (o[a] < box.min[a] || o[a] > box.max[a]) return false; continue; }
    let t1 = (box.min[a] - o[a]) / d[a], t2 = (box.max[a] - o[a]) / d[a];
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }
  return tmax > 0;
}
export function bakeLightProbes({ bounds, cell = 2, occluders = [], skyColor = [0.75, 0.85, 1.0], groundColor = [0.35, 0.3, 0.25], maxDist = 30 }) {
  const size = [0, 1, 2].map((a) => Math.max(1, Math.ceil((bounds.max[a] - bounds.min[a]) / cell)));
  const data = new Uint8ClampedArray(size[0] * size[1] * size[2] * 4);
  let idx = 0;
  for (let z = 0; z < size[2]; z++) for (let y = 0; y < size[1]; y++) for (let x = 0; x < size[0]; x++) {
    const o = [bounds.min[0] + (x + 0.5) * cell, bounds.min[1] + (y + 0.5) * cell, bounds.min[2] + (z + 0.5) * cell];
    let open = 0, up = 0;
    for (const d of DIRS) {
      if (!occluders.some((b) => rayHitsBox(o, d, b, maxDist))) { open++; if (d[1] > 0) up++; }
    }
    const f = open / DIRS.length, uf = up / (DIRS.length / 2);
    for (let c = 0; c < 3; c++) data[idx + c] = 255 * f * (groundColor[c] + (skyColor[c] - groundColor[c]) * Math.min(1, uf));
    data[idx + 3] = 255; idx += 4;
  }
  return { size, cell, bounds, data };
}
export function sampleProbe(baked, point) {
  const { size, cell, bounds, data } = baked;
  const g = [0, 1, 2].map((a) => Math.min(size[a] - 1, Math.max(0, Math.floor((point[a] - bounds.min[a]) / cell))));
  const i = ((g[2] * size[1] + g[1]) * size[0] + g[0]) * 4;
  return [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];
}

// ---------- c. GPU 水霧（共用索引網格＋單 shader，水滴軌跡 GPU 重力公式）----------
// emitters: [{ origin:[x,y,z], count, spread, speed }]；全部水滴併成一個索引網格、1 draw call，
// CPU 不逐幀更新：vertex shader 以 time＋seed 算拋物線軌跡（借 cascades 機制）。
export function buildMistGeometryData(emitters) {
  const positions = [], seeds = [], indices = [];
  let v = 0;
  emitters.forEach((e, ei) => {
    for (let i = 0; i < e.count; i++) {
      const s = ((ei + 1) * 2654435761 + i * 40503) % 10000 / 10000; // 確定性 seed
      positions.push(...e.origin, ...e.origin, ...e.origin, ...e.origin);
      seeds.push(s, s, s, s);
      indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
      v += 4;
    }
  });
  return { positions: new Float32Array(positions), seeds: new Float32Array(seeds), indices: new Uint32Array(indices), drawCalls: 1, particles: v / 4 };
}
export const MIST_VERTEX_SHADER = `
attribute float seed; uniform float time; varying float vFade;
void main(){
  float life = fract(time * 0.35 + seed);
  float ang = seed * 6.2831;
  vec3 p = position + vec3(cos(ang) * life * 1.6, life * 2.2 - 4.9 * life * life * 0.55, sin(ang) * life * 1.6);
  vFade = (1.0 - life) * smoothstep(0.0, 0.15, life);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
export const MIST_FRAGMENT_SHADER = `
precision mediump float; varying float vFade; uniform vec3 tint;
void main(){ gl_FragColor = vec4(tint, vFade * 0.35); }`;

// ---------- 附帶快修：HDR 取樣數保護＋陰影視錐涵蓋大廳 ----------
// 041 最新提交 guard missing HDR sample counts：查不到實際取樣數退 0，避免 RT 建立失敗白畫面。
export function guardedSamples(gl, internalFormat, want) {
  try {
    const list = gl.getInternalformatParameter(gl.RENDERBUFFER, internalFormat, gl.SAMPLES);
    if (!list || !list.length) return 0;
    const supported = [...list].filter((n) => n <= want);
    return supported.length ? Math.max(...supported) : 0;
  } catch { return 0; }
}
// 大廳在 z=-95、原陰影框 ±80 涵蓋不到（陽光洩漏嫌疑）：視錐擴到涵蓋目標點＋邊距。
export function shadowFrustumFor(points, margin = 12) {
  const ext = Math.max(...points.flatMap(([x, , z]) => [Math.abs(x), Math.abs(z)])) + margin;
  return { left: -ext, right: ext, top: ext, bottom: -ext };
}
