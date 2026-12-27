// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M25 樹、草、沿路石件的漸變（由 m21-veg、m21-kit、m22-build 在 lod25 開啟時呼叫）。human_reviewed: false
// 樹：遠近版本在一段距離內同時畫，用同一組抖動圖樣互補（近版缺的像素正好由遠版補上），沒有哪一步會整棵換掉。
// 草與灌木：密度隨距離漸減，視距放大三成；面數上限變動時半徑慢慢追上，不會轉個頭整片縮短。
import { IGN, fade } from './m25-cull.js';

export const TREE25 = { near: 27, nearSmall: 50, mid: 78, h: [6, 9, 12] }; // 樹：近→中（重／輕的樹）、中→遠（m）、各自的半寬
export const VEG25 = { r: 1.3, cap: { high: 135000, mid: 80000, low: 32000 } };

export function band(m, [a0, a1, b0, b1]) { // a0–a1 漸顯、b0–b1 漸隱（以植株位置量，整株一致）
  const c = m.clone(), f = m.onBeforeCompile, ck = m.customProgramCacheKey, u = { value: [a0, a1, b0, b1] }; c.name = `${m.name}-b25`;
  c.onBeforeCompile = function (s, r) { f.call(m, s, r); s.uniforms.bd25 = u; s.vertexShader = `varying float vBd25;\n${s.vertexShader.replace(/void main\(\)\s*\{/, (t) => `${t}\n#ifdef USE_INSTANCING\n\tvBd25 = distance(instanceMatrix[3].xz, cameraPosition.xz);\n#else\n\tvBd25 = -1.0;\n#endif`)}`;
    s.fragmentShader = `varying float vBd25; uniform vec4 bd25;\n${IGN}\n${s.fragmentShader.replace(/void main\(\)\s*\{/, (t) => `${t}\n\tif (vBd25 >= 0.0) { float t25 = ign25(gl_FragCoord.xy); if (t25 >= clamp((vBd25 - bd25.x) / (bd25.y - bd25.x), 0.0, 1.0) + step(bd25.y, 0.0) || t25 < clamp((vBd25 - bd25.z) / (bd25.w - bd25.z), 0.0, 1.0)) discard; }`)}`; };
  c.customProgramCacheKey = () => `${ck.call(m)}|bd25`; return c;
}

// 每種樹各級的距離帶：[漸顯起, 漸顯止, 漸隱起, 漸隱止]；最後一級一直畫到 far（樹牌接手）或看不見為止
export function treeBands(tri, geos, lod0, rk) {
  const T = TREE25, e0 = lod0 ? (tri[0] > 3000 ? T.near : T.nearSmall) : -99, e1 = T.mid * rk, has2 = geos[2] !== geos[1], out = [e0, has2 ? e1 : 1e6, 1e6], B = [];
  for (let l = 0; l < 3; l++) { const i = l ? out[l - 1] : -99, h0 = l ? T.h[l - 1] : 1; B.push([i - h0, i + h0, out[l] - T.h[l], out[l] + T.h[l]]); } return B;
}

export function kit25(api, root) { // 沿路石件：牆段 420 m 內都畫（遠處不到一個像素）、貼地散件 120–150 m 漸顯；移動 1 m 或轉 3° 重挑，只送視野內
  const T = api.THREE, sc = api.scene, prev = sc.onBeforeRender, fr = new T.Frustum(), pm = new T.Matrix4(), sph = new T.Sphere(), dir = new T.Vector3(), last = { x: 1e9, y: 0, z: 0, yaw: 9, el: 9 }, M = new Map();
  for (const m of root.children) { const wall = m.castShadow && m.userData.far > 100; m.userData.far = wall ? 420 : 150; if (!wall) { if (!M.has(m.material)) M.set(m.material, fade(m.material, 120, 150)); m.material = M.get(m.material); } m.frustumCulled = false; }
  const fill = root.userData.fill = (p, view) => { for (const m of root.children) { const R = m.userData.far, A = m.instanceMatrix.array, C = m.instanceColor.array; let n = 0; for (const e of m.userData.list) { if (p) { const d = Math.hypot(e[2] - p.x, e[3] - p.y, e[4] - p.z); if (d > R) continue; if (view) { sph.center.set(e[2], e[3], e[4]); sph.radius = 3.5 + d * 0.06; if (!fr.intersectsSphere(sph)) continue; } } e[0].toArray(A, n * 16); e.c.toArray(C, n * 3); n++; } m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } };
  for (const m of [...root.children]) if (m.castShadow) { m.castShadow = false; const c = new T.InstancedMesh(m.geometry, m.material, m.userData.list.length); m.userData.list.forEach((e, i) => c.setMatrixAt(i, e[0])); c.name = `m25-cast-${m.name}`; c.frustumCulled = false; c.castShadow = true; c.receiveShadow = false; c.count = 0; c.onBeforeShadow = () => { c.count = m.userData.list.length; }; c.onAfterShadow = () => { c.count = 0; }; root.parent.add(c); } // 投影另送整批：畫面上只挑視野內的，影子不能跟著少
  sc.onBeforeRender = function (r, s, cam, rt) { prev.call(this, r, s, cam, rt); if (rt || !cam.isPerspectiveCamera || root.userData.all || !api.exploring()) return; const p = cam.position; cam.getWorldDirection(dir); const yaw = Math.atan2(dir.x, dir.z); if (Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) < 1 && Math.abs(Math.atan2(Math.sin(yaw - last.yaw), Math.cos(yaw - last.yaw))) < 0.05 && Math.abs(dir.y - last.el) < 0.05) return; Object.assign(last, { x: p.x, y: p.y, z: p.z, yaw, el: dir.y }); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); fill(p, true); };
}
