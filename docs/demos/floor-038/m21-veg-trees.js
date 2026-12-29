// AI-assisted（Claude Code）· 第 38 層 M21 第九步：候選樹的載入層。只引用其他樓層的既有檔案（相對路徑），不複製、不另載 Three.js。
// 來源與授權（詳見各層文件；本檔不代填核准）：
//   F041 海岸常綠樹（oak）與柏樹（cypress）：docs/demos/floor-041/assets/vegetation/trees.js 等，第 41 層（Michael Wan 提交）。程式 MIT、樓層內容 CC BY-SA 4.0（floors/floor-041/README.md）。
//   F074 山毛櫸（beech，充當榆形喬木）與雲杉（spruce）：docs/demos/floor-074/world/models/trees.glb、textures/foliage_*.webp，第 74 層（Weichi Shen 提交）。
//     CC BY-SA 4.0（docs/demos/floor-074/world/docs/ASSETS.md；GLB 內 asset.copyright 同）。
//   改作：只在執行時改材質（配合本層光線的增益與偏色）與縮放，原檔未動。
// F041 的模組寫死匯入自己那份 three r170。直接 import 會在同頁多載一份 Three.js，所以先以文字取回，把匯入改指本頁的 'three'，再用 Blob 模組載入。
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const here = (p) => new URL(p, import.meta.url).href;

async function load41(T, U) {
  const memo = new Map(), urls = [];
  const wrap = (url) => { // 相依只有 crowns、fruit、profiles、leaves、wind 幾個小檔；同一檔只包一次，模組狀態（風的時鐘）才會共用
    if (!memo.has(url)) memo.set(url, (async () => {
      const r = await fetch(url); if (!r.ok) throw new Error(`${url.split('/').pop()} HTTP ${r.status}`);
      let t = await r.text();
      for (const m of [...t.matchAll(/from\s*(['"])([^'"]+)\1/g)]) { const dep = m[2], to = /three\.module/.test(dep) ? 'three' : dep.startsWith('.') ? await wrap(new URL(dep, url).href) : dep; t = t.split(m[0]).join(`from ${m[1]}${to}${m[1]}`); }
      const b = URL.createObjectURL(new Blob([t], { type: 'text/javascript' })); urls.push(b); return b;
    })());
    return memo.get(url);
  };
  try {
    const mod = await import(await wrap(here('../floor-041/assets/vegetation/trees.js'))), wind = await import(await wrap(here('../floor-041/assets/wind.js'))), lib = mod.treeLibrary();
    const height = (g) => { g.computeBoundingBox(); return g.boundingBox.max.y; };
    const mat = lib('oak', 0, 1).material, orig = mat.onBeforeCompile; // 原材質在本層暖光下樹皮偏紅黑、葉色過飽和：只在輸出前校色，形狀、風與透光照原作
    mat.onBeforeCompile = (s, r) => { orig(s, r); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif (vMapUv.x < 0.045) diffuseColor.rgb *= vec3(2.2, 3.0, 3.6); else diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.25, 0.65, 0.10))), diffuseColor.rgb, 0.9) * vec3(1.5, 1.12, 0.85);'); };
    mat.customProgramCacheKey = () => 'm21-tree41';
    const make = (kind, form) => { const L = [0, 1, 2].map((l) => lib(kind, form, l)); return { geos: L.map((x) => x.geometry), mat: L[0].material, h: height(L[0].geometry), tint: true }; };
    return { sets: { oakRound: make('oak', 0), oakTall: make('oak', 1), oakWide: make('oak', 3), cypress: make('cypress', 0) }, tick: () => { wind.windClock.value = U.uT.value; } };
  } finally { for (const u of urls) URL.revokeObjectURL(u); }
}

async function load74(T, U, aniso) {
  const ld = new GLTFLoader(); ld.setMeshoptDecoder(MeshoptDecoder);
  const img = async (f) => { const r = await fetch(here(`../floor-074/world/textures/${f}`)); if (!r.ok) throw new Error(`${f} HTTP ${r.status}`); return createImageBitmap(await r.blob()); };
  const [gltf, a, b] = await Promise.all([ld.loadAsync(here('../floor-074/world/models/trees.glb')), img('foliage_top.webp'), img('foliage_bottom.webp')]);
  const cv = document.createElement('canvas'); cv.width = a.width; cv.height = a.height * 2; // 與第 74 層的 foliage() 相同：上下兩張拼成一張圖集
  const c = cv.getContext('2d'); c.drawImage(a, 0, 0); c.drawImage(b, 0, a.height); a.close(); b.close();
  const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; map.flipY = false; map.anisotropy = aniso;
  const mat = new T.MeshLambertMaterial({ name: 'm21-tree74', map, alphaTest: 0.4, side: T.DoubleSide, vertexColors: true });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; varying float vLeaf; varying vec3 vWp;').replace('#include <begin_vertex>', `#include <begin_vertex>
  vLeaf = step(0.2505, uv.x);
  #ifdef USE_INSTANCING
  { vec3 ip = instanceMatrix[3].xyz; float ph = ip.x * 0.13 + ip.z * 0.17, hk = clamp(position.y / 14.0, 0.0, 1.2);
    transformed.x += (sin(uT * 0.9 + ph) * 0.10 + 0.04) * hk * hk; transformed += vLeaf * 0.04 * vec3(sin(uT * 2.3 + position.y * 2.0 + ph * 3.0), sin(uT * 2.9 + position.x * 2.0 + ph), cos(uT * 2.1 + position.z * 2.0));
    vWp = (instanceMatrix * vec4(transformed, 1.0)).xyz; }
  #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSun; varying float vLeaf; varying vec3 vWp;')
      .replace('#include <map_fragment>', 'vec4 tx = texture2D(map, vMapUv); float lod = length(fwidth(vMapUv)) * 2048.0; tx.a *= 1.0 + max(0.0, log2(max(lod, 1.0))) * 0.28; diffuseColor *= vec4(tx.rgb, vLeaf > 0.5 ? tx.a : 1.0);')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb * mix(vec3(1.9, 1.5, 1.1) * (vMapUv.x > 0.125 ? 0.7 : 1.0), vec3(2.0, 2.05, 1.55), vLeaf); diffuseColor.a = vLeaf > 0.5 ? diffuseColor.a : 1.0; float tao = vColor.a;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= tao * mix(1.2, 1.6, vLeaf);')
      .replace('#include <emissivemap_fragment>', 'vec3 vd = normalize(vWp - cameraPosition); totalEmissiveRadiance += vLeaf * diffuseColor.rgb * vec3(0.9, 0.95, 0.6) * (0.16 + 0.5 * pow(max(dot(vd, uSun), 0.0), 4.0));');
  };
  mat.customProgramCacheKey = () => 'm21-tree74';
  gltf.scene.updateMatrixWorld(true);
  const get = (name) => { // 量化座標還原成公尺；顏色第四分量是烘好的遮蔽
    let o = null; gltf.scene.traverse((m) => { if (m.isMesh && (m.name === name || (m.parent && m.parent.name === name))) o = m; });
    if (!o) throw new Error(`trees.glb 缺少 ${name}`);
    const src = o.geometry, n = src.attributes.position.count, g = new T.BufferGeometry(), v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(o.matrixWorld);
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2), C = new Float32Array(n * 4), sc = src.attributes.color;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(src.attributes.position, i).applyMatrix4(o.matrixWorld).toArray(P, i * 3); v.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(nm).normalize().toArray(N, i * 3); UV[i * 2] = src.attributes.uv.getX(i); UV[i * 2 + 1] = src.attributes.uv.getY(i); C[i * 4] = sc.getX(i); C[i * 4 + 1] = sc.getY(i); C[i * 4 + 2] = sc.getZ(i); C[i * 4 + 3] = sc.itemSize > 3 ? sc.getW(i) : 1; }
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(UV, 2)); g.setAttribute('color', new T.BufferAttribute(C, 4)); g.setIndex(new T.BufferAttribute(Uint32Array.from(src.index.array), 1));
    g.computeBoundingBox(); return g;
  };
  const set = (id) => { const g0 = get(`${id}_lod0`), g1 = get(`${id}_lod1`); return { geos: [g0, g1, g1], mat, h: g0.boundingBox.max.y }; };
  return { sets: { beech: set('beech'), spruce: set('spruce') }, tick: () => {} };
}

// 回傳 { sets: { 種類: { geos: [近, 中, 遠], mat, h } }, tick, errors }；兩個來源各自獨立失敗
export async function loadTrees(T, U, aniso) {
  const out = { sets: {}, ticks: [], errors: [] }, R = await Promise.allSettled([load41(T, U), load74(T, U, aniso)]);
  R.forEach((r, i) => { if (r.status === 'fulfilled') { Object.assign(out.sets, r.value.sets); out.ticks.push(r.value.tick); } else out.errors.push(`${i ? 'F074' : 'F041'}：${r.reason && r.reason.message ? r.reason.message : r.reason}`); });
  return out;
}
