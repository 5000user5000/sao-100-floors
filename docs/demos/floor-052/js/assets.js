// 載入貼圖與模型，回報真實位元組進度
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Motion, lib } from './motion.js';
import { setHewn } from './fabric.js';
import { loadSkyData } from './world.js';
const MOTION = 209; // 動作庫 KB
import { adaptHero } from './hero.js';
// 主角跟第 29 層一樣，用計畫共用模型，原檔不改。第二個數字是 KB，給載入進度用
const at = f => new URL('../../../shared/models/players/' + f, import.meta.url).href, HERO = { high: [at('hero_kirito.glb'), 1486], low: [at('hero_kirito_low.glb'), 672] };
const TEX = { cobble_d: 139, cobble_n: 148, wood_d: 118, wood_n: 32, hewn: 379 }, FILE = { wood_d: 'oak_wood_d', wood_n: 'oak_wood_n' };
const LIGHT = { field: 200, under: 17, gallery: 15, king: 23 }; // 預先烘好的間接光
const GLB = { yandi: 479, osla: 405, sig: 438, marta: 449, nilo: 462, rat: 232, weevil: 136, guard: 483, boss: 385 };
export async function loadAssets(base, onP, low = false) {
  const [heroUrl, heroKB] = low ? HERO.low : HERO.high, total = heroKB + [...Object.values(GLB), ...Object.values(TEX), ...Object.values(LIGHT)].reduce((a, b) => a + b) + MOTION; let got = 0; const tex = {}, glb = {}, light = {};
  const grab = async (url, kb) => { let err; for (let t = 0; t < 3; t++) { let n = 0; try { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); if (!r.body || !r.body.getReader) { const b = await r.arrayBuffer(); got += kb; onP(got / total); return b; } const rd = r.body.getReader(), parts = []; let len = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); len += value.length; const k = value.length / 1024; n += k; got += k; onP(Math.min(1, got / total)); } const o = new Uint8Array(len); let p = 0; for (const c of parts) { o.set(c, p); p += c.length; } return o.buffer; } catch (e) { got -= n; err = e; await new Promise(q => setTimeout(q, 600 * (t + 1))); } } throw err; };
  const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // 內嵌貼圖改用 <img> 解碼，避開部分環境不允許 fetch(blob:) 的限制
  if (typeof Image !== 'undefined') L.register(p => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'img' }; });
  const sky = loadSkyData().catch(() => { }); await Promise.all([sky, grab(new URL('../../floor-029/assets/motion.glb', import.meta.url).href, MOTION).then(b => { lib.m = new Motion(b); }), ...Object.keys({ ...TEX, ...LIGHT }).map(async n => {
    const b = await grab(base + (LIGHT[n] ? 'light/' + n : 'tex/' + (FILE[n] || n)) + '.webp', LIGHT[n] || TEX[n]); let im; const blob = new Blob([b], { type: 'image/webp' }); if (typeof createImageBitmap === 'function') im = await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); else im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(blob); });
    const t = new THREE.Texture(im); t.flipY = !(typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap); t.premultiplyAlpha = false; if (LIGHT[n]) { light[n] = t; return; } t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = n.endsWith('_d') || n === 'hewn' || n === 'pines' ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; tex[n] = t;
  }), ...Object.keys(GLB).map(async n => { const b = await grab(base + n + '.glb', GLB[n]); glb[n] = await L.parseAsync(b, ''); }), grab(heroUrl, heroKB).then(async b => { glb.hero = adaptHero(await L.parseAsync(b, '')); })]);
  setHewn(tex.hewn); return { tex, glb, light };
}
