// 貼圖陣列：把共用 PBR 貼圖與本層自製遮罩在 GPU 上合成兩個 2D 陣列（顏色＋粗糙度、法線），整個場景共用一個材質。
// MIT. ai_assisted: true, human_reviewed: false
import * as THREE from 'three';

const PBR = '../floor-001/textures/pbr/';                        // 共用貼圖以相對路徑引用，不複製檔案
export const LAYER = { cobble: 0, castle_stone: 1, plaster: 2, roof: 3, oak_wood: 4, steel: 5, strata: 6, petal: 7, detail: 8 };
const SHARED = ['cobble', 'castle_stone', 'plaster', 'roof', 'oak_wood'];
const OWN = ['steel', 'strata', 'petal', 'detail'];

const quad = (fragmentShader, uniforms) => new THREE.ShaderMaterial({
  uniforms, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'
});

/**
 * 自製的遮罩與光照圖把通道由上到下疊成灰階圖（見 web/tools/make_tex.py），s 是疊了幾格；回傳取第 i 格的 GLSL。
 */
const CELL = 'float cell(sampler2D t, float i){ return texture2D(t, vec2(vUv.x, (s - 1. - i + vUv.y) / s)).g; }';
/** 在 GPU 上把 fn 畫的東西寫進貼圖；借用一下 renderer，不留下痕跡 */
function paint(renderer, mat, fn) {
  const scene = new THREE.Scene(), cam = new THREE.Camera(), mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), keep = renderer.toneMapping;
  mesh.frustumCulled = false;
  scene.add(mesh);
  renderer.toneMapping = THREE.NoToneMapping;
  fn((rt, layer) => { renderer.setRenderTarget(rt, layer); renderer.render(scene, cam); });
  renderer.setRenderTarget(null);
  renderer.toneMapping = keep;
  mesh.geometry.dispose();
  mat.dispose();
}
/** 疊起來的光照圖合回一張有 mipmap 的彩色貼圖 */
export async function loadStacked(renderer, loader, url) {
  const t = await loadTexture(loader, url, { mip: false }), n = t.image.width;
  const rt = new THREE.WebGLRenderTarget(n, n, { type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  paint(renderer, quad(`uniform sampler2D a; varying vec2 vUv; const float s = 3.; ${CELL} void main(){ gl_FragColor = vec4(cell(a, 0.), cell(a, 1.), cell(a, 2.), 1.); }`, { a: { value: t } }), (draw) => draw(rt));
  t.dispose();
  rt.texture.dispose = () => rt.dispose();
  return rt.texture;
}

/** 在背景執行緒解碼；直接上傳 <img> 會在主執行緒解碼，十幾張圖要卡住將近一秒。不認得翻轉選項的舊瀏覽器回傳 null */
async function bitmap(url) {
  if (typeof createImageBitmap !== 'function') return null;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  let flips = false;
  const image = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', get imageOrientation() { flips = true; return 'flipY'; } }).catch(() => null);
  if (image && flips) return image;
  image?.close();
  return null;
}
export async function loadTexture(loader, url, { srgb = false, mip = true } = {}) {
  const image = await bitmap(url);
  let t;
  if (image) {
    t = new THREE.Texture(image);
    t.flipY = false;                                               // 解碼時已經翻好
    t.needsUpdate = true;
    t.onUpdate = () => { image.close(); t.onUpdate = null; };      // 上傳後就不必留著解開的像素
  } else t = await loader.loadAsync(url);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.generateMipmaps = mip;
  t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  return t;
}

export async function buildArrays(renderer, loader, size, onFile = () => {}) {
  const names = [...SHARED, ...OWN], n = names.length;
  const make = (format) => {
    const rt = new THREE.WebGLArrayRenderTarget(size, size, n, {
      format, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping
    });
    rt.texture.colorSpace = THREE.NoColorSpace;
    rt.texture.anisotropy = Math.min(size > 512 ? 8 : 2, renderer.capabilities.getMaxAnisotropy());
    return rt;
  };
  const color = make(THREE.RGBAFormat), normal = make(THREE.RGFormat);
  const files = names.map((k, i) => i < SHARED.length
    ? [`${PBR}${k}_diff.webp`, `${PBR}${k}_nor.webp`, `${PBR}${k}_rough.webp`]
    : [`./tex/${k}.webp`, `./tex/${k}-n.webp`]);
  const tex = await Promise.all(files.map((f) => Promise.all(f.map((u) => loadTexture(loader, u, { mip: false }).then((t) => { onFile(); return t; })))));

  // 共用貼圖是一般的彩色圖（s = 0），自製的是疊起來的
  const mat = quad(`uniform sampler2D a, b; uniform float k, s; varying vec2 vUv;
    ${CELL}
    void main(){ gl_FragColor = s > 0. ? vec4(cell(a, 0.), cell(a, 1.), s > 2. ? cell(a, 2.) : 1., 1.) : vec4(texture2D(a, vUv).rgb, mix(1., texture2D(b, vUv).g, k)); }`,
    { a: { value: null }, b: { value: null }, k: { value: 0 }, s: { value: 0 } });
  // 逐層繪製；mip 只在最後一層後產生一次
  paint(renderer, mat, (draw) => {
    for (const [rt, pick] of [[color, 0], [normal, 1]]) {
      rt.texture.generateMipmaps = false;
      for (let i = 0; i < n; i++) {
        if (i === n - 1) rt.texture.generateMipmaps = true;
        mat.uniforms.a.value = tex[i][pick];
        mat.uniforms.b.value = tex[i][2] ?? tex[i][0];
        mat.uniforms.s.value = i < SHARED.length ? 0 : pick ? 2 : 3;
        mat.uniforms.k.value = pick === 0 && tex[i][2] ? 1 : 0;
        draw(rt, i);
      }
    }
  });
  tex.flat().forEach((t) => t.dispose());
  return { color, normal, dispose() { color.dispose(); normal.dispose(); } };
}
