// Pictures packed for the graphics card (KTX2), and what to do when they cannot be unpacked · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { getSmartGltfLoader } from '../../shared/models/rig-loader.js';
import { Trouble, tries, tell } from './borrow.js';

// The unpacker is served from this floor, so that it works offline and always matches the engine (r170). See vendor/.
const basis = new URL('vendor/basis/', import.meta.url).href;
let renderer = null, reader = null, shut = null, waiting = new Set(), silent = 0, watch = 0;

const open = () => tries(async () => {
  try {
    const { KTX2Loader } = await import('./vendor/loaders/KTX2Loader.js'), ktx = new KTX2Loader().setTranscoderPath(basis).detectSupport(renderer);
    try { await ktx.init(); } catch (error) { ktx.dispose(); throw error; }
    return ktx;
  } catch (error) { throw new Trouble('picture', 'KTX2 unpacker unavailable: ' + (error?.message ?? error), true); }
});
function close() { clearInterval(watch); watch = 0; reader?.then(ktx => ktx.dispose(), () => {}); reader = null; }
// A worker that dies says nothing. Count quiet seconds, not the clock, so that a busy page is not mistaken for a dead worker.
function tend() {
  silent++;
  if (waiting.size && silent > 25) { shut = new Trouble('picture', 'KTX2 unpacker stopped answering'); for (const fail of [...waiting]) fail(shut); }
  else if (waiting.size || silent < 12) return;
  close(); // Four workers are not kept for a city that is already standing.
}
async function unpack(url) {
  if (shut) throw shut;
  let fail; const stuck = new Promise((_, no) => { fail = no; }); waiting.add(fail); silent = 0; watch ||= setInterval(tend, 1000);
  try { return await Promise.race([stuck, (reader ??= open()).then(ktx => ktx.loadAsync(url))]); }
  catch (error) { if (error.kind === 'picture') shut = error; throw error; }
  finally { waiting.delete(fail); silent = 0; }
}
// Without its picture a model still has its shape. bare() takes the blank off again and paints what is left.
function blank() { const t = new T.DataTexture(new Uint8Array(4).fill(255), 1, 1); t.userData.blank = true; t.needsUpdate = true; return t; }

// Give the one shared loader its unpacker. Call this once the renderer exists and before anything is borrowed.
export function openPictures(r) {
  renderer = r; shut = null;
  getSmartGltfLoader().setKTX2Loader({ load(url, done, progress, fail) { unpack(url).catch(error => { tell('pictures', new Trouble('picture', String(error?.message ?? error))); return blank(); }).then(done).catch(fail); } });
}
export function closePictures() { close(); getSmartGltfLoader().setKTX2Loader(null); }

const maps = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'];
export function bare(material, tone = 0x857f78) {
  const lost = maps.filter(k => material[k]?.userData.blank); for (const k of lost) material[k] = null;
  if (lost.includes('map')) material.color.set(tone);
  if (lost.includes('roughnessMap')) { material.roughness = 0.9; material.metalness = 0; }
  if (lost.includes('emissiveMap')) material.emissive.set(0);
}

// Keep pictures no larger than `px`. One picture may serve several maps and several materials, so each source is made smaller once.
const drawn = new WeakMap(), kinds = ['ImageBitmap', 'HTMLImageElement', 'HTMLCanvasElement', 'OffscreenCanvas'].map(k => globalThis[k]).filter(Boolean);
function smaller(source, px) {
  if (!drawn.has(source)) drawn.set(source, (async () => {
    const { data: image } = source, { width, height } = image;
    try {
      const small = await createImageBitmap(image, { resizeWidth: px, resizeHeight: Math.max(1, Math.round(px * height / width)), resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
      image.close?.(); return new T.Source(small);
    } catch { return null; } // Too large is better than missing.
  })());
  return drawn.get(source);
}
// A packed picture already carries its smaller sizes. Leave the large ones out and it stays packed.
function trim(t, px) {
  const i = t.mipmaps.findIndex(m => m.width <= px), top = t.mipmaps[i]; if (i < 1 || top.width % 4 || top.height % 4) return;
  if (!drawn.has(t.source)) drawn.set(t.source, new T.Source({ width: top.width, height: top.height })); // Copies of one picture go on sharing it.
  t.mipmaps = t.mipmaps.slice(i); t.source = drawn.get(t.source); t.needsUpdate = true;
}
export async function shrink(material, px, tone) {
  bare(material, tone);
  const done = new Map();
  await Promise.all([...new Set(maps.map(k => material[k]).filter(Boolean))].map(async t => {
    if (t.isCompressedTexture) { trim(t, px); return; }
    if (t.isDataTexture || !kinds.some(k => t.image instanceof k)) return;
    if (!drawn.has(t.source) && !(t.image.width > px)) return;
    const source = await smaller(t.source, px); if (!source) return;
    const next = t.clone(); next.source = source; next.needsUpdate = true; done.set(t, next); t.dispose();
  }));
  for (const k of maps) if (done.has(material[k])) material[k] = done.get(material[k]);
}
