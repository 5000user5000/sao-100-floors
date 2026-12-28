// 載入時先把整套排練一遍，玩到一半就不用臨時準備（MIT）
// 會頓一下的三個原因：第一次出現的東西才編著色器、才送貼圖和模型、燈的數量變了要全部重編。
import * as THREE from 'three';
const TEX = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'lightMap'];
export function* warmTextures(renderer, ...roots) { const seen = new Set(); for (const root of roots) { const L = []; root.traverse(o => { for (const m of [].concat(o.material || [])) { for (const k of TEX) if (m[k]) L.push(m[k]); for (const k in m.uniforms || {}) if (m.uniforms[k]?.value?.isTexture) L.push(m.uniforms[k].value); } }); for (const t of L) { if (seen.has(t) || t.isRenderTargetTexture || !t.image) continue; seen.add(t); renderer.initTexture(t); yield seen.size; } } }
// 把目前場景裡所有東西都真的畫一次（畫在很小的一塊），不管在不在鏡頭裡
export function rehearse(scene, draw) { const held = []; scene.traverseVisible(o => { if (o.isStillMesh || o.parts && o.cull) { o.all = true; held.push(() => { o.all = false; }); } else if ((o.isMesh || o.isPoints) && o.frustumCulled) { o.frustumCulled = false; held.push(() => { o.frustumCulled = true; }); } }); try { draw(); } finally { held.forEach(f => f()); } }
