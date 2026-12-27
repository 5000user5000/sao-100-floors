// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M25「不換模型」整合層（lod=0 關閉）。由 m13-walk 在美術掛好後呼叫。human_reviewed: false
// 1. 大型靜態網格（18 m 地表、岩體、城牆、平台、下山道構件）改成分格送出：畫面不變，把省下來的面數留給不分級的房子與樹。
// 2. 全城投影代理只在陰影圖重畫時送出，不再每幀白畫一次。
// 3. 狀態寫在 window.__m25；著色器編譯失敗時帶 lod=0 重載。
import { cells, fade } from './m25-cull.js';

const SKIP = /^(m8-near-terrain|m20-grove|m135-|m25-|m22-|m21-vista|m21-water|m21-skin|m21-veg|m10-town-swap|Aincrad)/; // 索引本來就會變動、或會被別的模組暫時改畫面範圍的，不碰
const SIZE = (n) => (n === 'm3-terrain' ? 240 : /^m(23|24)-/.test(n) ? 44 : 36);

export async function init25(api, ex, { city }) {
  const T = api.THREE, t0 = performance.now(), info = window.__m25 = { state: 'loading', houses: api.h25 ? api.h25.stat : null, street: api.st25 ? api.st25.info : null }, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  { const p = city.getObjectByName('m135-shadow'); if (p) { const c = new T.InstancedMesh(p.geometry, p.material, 1); c.setMatrixAt(0, new T.Matrix4()); c.name = p.name; c.count = 0; c.castShadow = true; c.receiveShadow = false; c.frustumCulled = false; c.onBeforeShadow = () => { c.count = 1; }; c.onAfterShadow = () => { c.count = 0; }; p.parent.add(c); p.removeFromParent(); } }
  const far = [], done = (k) => { const v = window[k]; return !v || !/loading|world|white/.test(v.state || ''); };
  for (let i = 0; i < 1200 && !(done('__m22') && done('__m23') && done('__m24') && window.__m21 && window.__m21.pass2 && ['veg', 'water', 'detail'].every((k) => window.__m21.pass2[k] && window.__m21.pass2[k].state !== 'loading')); i++) await sleep(100); // 其他模組都定案後才重排索引
  const sweep = []; if (!api.query.has('qa')) { // 街上小物 12 區合成一份、改用 30 m 小格：同樣的東西少幾次 draw call
    const h = api.m24, Z = h && h.zones.filter((m) => m.userData.k === 'paint'); if (Z && Z.length > 1) { const at = {}, nv = Z.reduce((a, m) => a + m.geometry.attributes.position.count, 0), I = new Uint32Array(Z.reduce((a, m) => a + m.geometry.index.count, 0)); let v0 = 0, i0 = 0; for (const [k, z] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2]]) at[k] = new T.BufferAttribute(new Float32Array(nv * z), z);
      for (const m of Z) { const g = m.geometry, x = g.index.array; for (const k in at) at[k].array.set(g.attributes[k].array, v0 * at[k].itemSize); for (let i = 0; i < x.length; i++) I[i0 + i] = x[i] + v0; v0 += g.attributes.position.count; i0 += x.length; }
      const g = new T.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(new T.BufferAttribute(I, 1)); const o = new T.Mesh(g, Z[0].material); o.name = 'm24-paint-near25'; o.receiveShadow = true; o.frustumCulled = false; h.group.add(o); for (const m of Z) { m.removeFromParent(); h.zones.splice(h.zones.indexOf(m), 1); } const e = cells(T, o, 30, { shadow: false }); e.R = 96; e.users = [o]; sweep.push(e); } }
  for (const [n, a, b] of [['m21-water-rocks', 430, 480], ['m21-veg-contact', 0, 0]]) for (const o of api.scene.getObjectsByProperty('name', n)) { if (o.material.isShaderMaterial) continue; if (b) o.material = fade(o.material, a, b); o.geometry.computeBoundingSphere(); far.push([o, o.geometry.boundingSphere, b || 480]); } // 溪石與樹下暗斑：480 m 外不到兩個像素
  const P26 = !!(api.M10.PLAN && api.M10.PLAN.plain), CELL26 = (n) => (n === 'm3-terrain' ? 72 : SIZE(n)); // M26：18 m 地表切細，少送鏡頭外的面，換給平原的樹與屋；plain=0 時完全照舊
  const list = [...sweep], seen = new Map(); if (!api.query.has('qa')) { const L = []; api.scene.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || SKIP.test(o.name) || o.userData.own26 || !o.geometry.attributes.position || o.geometry.attributes.position.isInterleavedBufferAttribute || o.geometry.groups.length || o.geometry.drawRange.count !== Infinity) return; const g = o.geometry; if ((g.index ? g.index.count : g.attributes.position.count) / 3 < 5000) return; L.push(o); });
    for (const o of L) { if (seen.has(o.geometry)) { seen.get(o.geometry).push(o); continue; } const e = cells(T, o, P26 ? CELL26(o.name) : SIZE(o.name), { sizeY: 1e9 }); e.users = [o]; seen.set(o.geometry, e.users); list.push(e); await sleep(0); } } // 稽核（qa=…）直接讀索引，不重排
  info.culled = { meshes: list.length, cells: list.reduce((a, e) => a + e.L.length, 0), tris: Math.round(list.reduce((a, e) => a + e.n / 3, 0)) };
  const dbg = { list, hold: false }; Object.defineProperty(info, 'debug', { value: dbg, enumerable: false }); // 驗證用：hold＝整件送出，和分格送出逐像素比對
  const sc = api.scene, pB = sc.onBeforeRender, fr = new T.Frustum(), pm = new T.Matrix4(), vis = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  sc.onBeforeRender = function (r, s, cam, rt) { pB.call(this, r, s, cam, rt); if (rt) return; if (!cam.isPerspectiveCamera || !api.exploring() || dbg.hold) { for (const e of list) e.full(); for (const [o] of far) o.layers.enable(0); return; } fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const e of list) if (e.users.length > 1 || vis(e.o)) e.cull(fr, cam, e.R); for (const [o, b, R] of far) { if (cam.position.distanceTo(b.center) - b.radius < R) o.layers.enable(0); else o.layers.disable(0); } };
  if (api.land32) await api.land32.settle(); // M32：重要建築的著色器先單獨檢查，編不過就帶 lm=0 重載，不會連帶退回 lod=0
  if (api.near31) await api.near31.settle(); // M31：近景級的著色器先單獨檢查，編不過就只關近景級，不會連帶退回 lod=0
  try { await api.renderer.compileAsync(api.scene, api.camera); } catch (e) { /* 預編譯失敗不影響執行 */ }
  if (api.st25) api.st25.hold = true; { const W = [...(api.h25 ? api.h25.group.children : []), ...(api.st25 ? api.st25.meshes : [])]; for (const m of W) { if (m.visible && (m.isInstancedMesh ? m.count : m.geometry.drawRange.count)) continue; const c = m.count, d = { ...m.geometry.drawRange }; m.visible = true; if (m.isInstancedMesh) m.count = 1; else m.geometry.setDrawRange(0, 3); await sleep(40); if (m.isInstancedMesh ? m.count === 1 : m.geometry.drawRange.count === 3) { if (m.isInstancedMesh) { m.count = c; m.visible = c > 0; } else { m.geometry.setDrawRange(d.start, d.count); m.visible = d.count > 0; } } } } // 頂點資料先各畫一小片送上顯示卡，第一次看見主城時才不會頓一下
  { const W = list.map((e) => e.o); api.scene.traverse((o) => { if (o.isInstancedMesh && !o.visible && /^m21-(tree|veg|kit)-/.test(o.name)) W.push(o); }); for (const o of W) { const v = o.visible, f = o.frustumCulled; o.visible = true; o.frustumCulled = false; await sleep(20); o.frustumCulled = f; if (o.isInstancedMesh ? !o.count : !v) o.visible = v; } } // 重排過的索引與各級樹也先送上顯示卡
  if (api.st25) api.st25.hold = false; await sleep(1000); const bad = api.renderer.info.programs.filter((p) => p.diagnostics && p.diagnostics.runnable === false && /25/.test(p.cacheKey) && !/n31/.test(p.cacheKey)); if (bad.length) throw new Error(`著色器編譯失敗：${bad.length} 個`);
  info.ms = Math.round(performance.now() - t0); info.state = 'ok'; ex.forceShadow(); return info;
}
