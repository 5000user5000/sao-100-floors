// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M25 共用工具：分格送出與距離抖動漸顯。human_reviewed: false
// cells()：把一個大網格的索引依格子重排，之後每次只送視野內（與距離內）的格子。幾何、材質、畫面都不變，只是不再把鏡頭外的面整塊送出。
//   索引前半是完整的一份（重排過），後半是本次要畫的；陰影圖與鳥瞰用前半，實景用後半。
// fade()：材質複本加一段依鏡頭距離的抖動淘汰。遠處一點一點浮現，不會整件跳出來。
export const IGN = 'float ign25(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }';

export function cells(T, o, size, { sizeY = 1e9, shadow = o.castShadow } = {}) { // o：網格。回傳 { o, cull(fr, cam, R), full() }
  const g = o.geometry, P = g.attributes.position.array, I = g.index ? g.index.array : null, nt = Math.floor((I ? I.length : P.length / 3) / 3), M = new Map(), at = (t, k) => (I ? I[t * 3 + k] : t * 3 + k) * 3;
  for (let t = 0; t < nt; t++) { const a = at(t, 0), b = at(t, 1), c = at(t, 2), x = (P[a] + P[b] + P[c]) / 3, y = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3, k = `${Math.floor(x / size)},${Math.floor(y / sizeY)},${Math.floor(z / size)}`; let e = M.get(k); if (!e) M.set(k, (e = { t: [], b: [1e9, -1e9, 1e9, -1e9, 1e9, -1e9] })); e.t.push(t); for (const v of [a, b, c]) for (let q = 0; q < 3; q++) { const w = P[v + q]; if (w < e.b[q * 2]) e.b[q * 2] = w; if (w > e.b[q * 2 + 1]) e.b[q * 2 + 1] = w; } }
  const n = nt * 3, A = new Uint32Array(n * 2), L = []; let w = 0;
  for (const e of M.values()) { const s = w; for (const t of e.t) for (let k = 0; k < 3; k++) A[w++] = at(t, k) / 3; const b = e.b; L.push({ s, n: w - s, c: new T.Vector3((b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2), r: Math.hypot(b[1] - b[0], b[3] - b[2], b[5] - b[4]) / 2, on: false }); }
  const ix = new T.BufferAttribute(A, 1); ix.setUsage(T.DynamicDrawUsage); g.setIndex(ix); g.setDrawRange(0, n); const sph = new T.Sphere(), wc = new T.Vector3(); let isFull = true, tail = 0;
  const full = () => { if (!isFull) { isFull = true; g.setDrawRange(0, n); } };
  const E = { o, n, L, full, cull(fr, cam, R = 1e9) { let ch = isFull; for (const c of L) { wc.copy(c.c).applyMatrix4(o.matrixWorld); const d = wc.distanceTo(cam.position); sph.center.copy(wc); sph.radius = c.r + 1 + Math.min(60, d * 0.05); const on = d - c.r < R && fr.intersectsSphere(sph); if (on !== c.on) { c.on = on; ch = true; } } // 餘裕約 3°：小幅轉頭不用重組
    if (!ch) return; isFull = false; let q = n; for (const c of L) if (c.on) { A.copyWithin(q, c.s, c.s + c.n); q += c.n; } tail = q - n; if (tail) { ix.clearUpdateRanges(); ix.addUpdateRange(n, tail); ix.needsUpdate = true; } g.setDrawRange(n, tail); } };
  if (shadow) { const pb = o.onBeforeShadow, pa = o.onAfterShadow; let was = false; o.onBeforeShadow = function (...a) { was = isFull; g.setDrawRange(0, n); pb.apply(this, a); }; o.onAfterShadow = function (...a) { pa.apply(this, a); if (!was) g.setDrawRange(n, tail); }; } // 陰影圖照舊送整件
  return E;
}

const SRC = new WeakMap();
export function fade(m, r0, r1, name = `${m.name}25`) { // r0–r1（m）：由完整到消失。已經漸變過的材質改由原材質重做，不會疊兩層
  m = SRC.get(m) || m; const c = m.clone(), f = m.onBeforeCompile, ck = m.customProgramCacheKey; c.name = name; c.userData = { ...m.userData }; delete c.userData.c23; const u = { value: [r0, r1] };
  c.onBeforeCompile = function (s, r) { f.call(m, s, r); s.uniforms.fd25 = u; if (!s.vertexShader.includes('#include <project_vertex>')) return;
    s.vertexShader = `varying float vFd25;\n${s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n\tvFd25 = length(mvPosition.xyz);')}`; s.fragmentShader = `varying float vFd25; uniform vec2 fd25;\n${IGN}\n${s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n\tif (vFd25 > fd25.x && ign25(gl_FragCoord.xy) < (vFd25 - fd25.x) / (fd25.y - fd25.x)) discard;')}`; };
  c.customProgramCacheKey = () => `${ck.call(m)}|fd25`; SRC.set(c, m); return c;
}
