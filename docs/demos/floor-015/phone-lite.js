// 手機與平板的輕量載入：同一個世界，但記憶體用量要壓在行動瀏覽器的上限內（超過時 iPhone 會直接關掉整頁）。
// 模型貼圖解碼後會同時留在主記憶體與顯示記憶體，所以在讀進來的當下就縮小。網址加 ?lite=1 或 ?lite=0 可強制開關。
// ai_assisted: true · human_reviewed: false
import * as THREE from 'three';

const asked = new URLSearchParams(globalThis.location?.search ?? '').get('lite');
export const LITE = asked === '1' || (asked !== '0' && !!globalThis.matchMedia?.('(pointer: coarse)').matches);
export const LITE_TEXTURE = 512;

/** 等比縮到長邊不超過 cap；已經夠小就回傳 null */
export function fitted(width, height, cap = LITE_TEXTURE) {
  const k = cap / Math.max(width, height);
  return k < 1 ? [Math.max(1, Math.round(width * k)), Math.max(1, Math.round(height * k))] : null;
}

// 共用居民每位約 18 萬個頂點，現場加骨架後還會各存一份。第 3 層有同一批角色的簡化版（約 1 萬個頂點）
const LIGHT_NPC = {
  npc_intel_ranger: 'npc_ranger_f003', npc_female_blacksmith_classic: 'npc_smith_f003', npc_potion_crystal_merchant: 'npc_merchant_f003',
  npc_assault_light_knight: 'npc_light_knight_f003', npc_town_gate_guard: 'npc_guard_f003'
};
/** 手機改讀簡化版居民；其他裝置或沒有簡化版時，原樣回傳 */
export function npcUrl(url, lite = LITE) {
  const light = lite && LIGHT_NPC[/([^/]+)\.glb$/.exec(url)?.[1]];
  return light ? `../floor-003/models/${light}.glb` : url;
}

/** 只在手機上縮小；原圖用完立刻釋放 */
export async function shrinkBitmap(bitmap, cap = LITE_TEXTURE) {
  const size = LITE && fitted(bitmap.width, bitmap.height, cap);
  if (!size) return bitmap;
  const small = await createImageBitmap(bitmap, { resizeWidth: size[0], resizeHeight: size[1], resizeQuality: 'medium', premultiplyAlpha: 'none', colorSpaceConversion: 'none', imageOrientation: 'none' });
  bitmap.close();
  return small;
}

function shrinkImage(image) {
  const size = image && fitted(image.naturalWidth || image.width, image.naturalHeight || image.height);
  if (!size) return image;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, size[0], size[1]);
  return canvas;
}

// 這一頁有好幾個 GLTFLoader（本層、共用角色、借用的模型），都經過 three 的這兩個讀圖類別，在這裡處理一次就夠
if (LITE) {
  const loadBitmap = THREE.ImageBitmapLoader.prototype.load, loadTexture = THREE.TextureLoader.prototype.load;
  THREE.ImageBitmapLoader.prototype.load = function (url, onLoad, onProgress, onError) {
    return loadBitmap.call(this, url, (bitmap) => { shrinkBitmap(bitmap).catch(() => bitmap).then(onLoad); }, onProgress, onError);
  };
  THREE.TextureLoader.prototype.load = function (url, onLoad, onProgress, onError) {
    return loadTexture.call(this, url, (texture) => { texture.image = shrinkImage(texture.image); onLoad?.(texture); }, onProgress, onError);
  };
}

/**
 * 外圈載入途中整頁被系統關掉時，瀏覽器會自動重開；同一個分頁第二次就不再載入外圈，至少核心峽谷能玩。
 * 正常離開、切到背景都不算。storage 只活在這個分頁，開新分頁會重新嘗試。
 */
export function createCrashGuard({ lite = LITE, storage, page = globalThis.document, key = 'f015-outer-loading' } = {}) {
  if (storage === undefined) { try { storage = globalThis.sessionStorage; } catch { storage = null; } }
  const write = (v) => { try { if (v) storage?.setItem(key, v); else storage?.removeItem(key); } catch { /* 無法記錄時照常載入 */ } };
  let was = null; try { was = storage?.getItem(key); } catch { /* 同上 */ }
  if (!lite) return { skip: false, begin() {}, end() {} };
  const skip = was === '1' || was === 'skip';
  if (skip) write('skip');
  const mark = () => write(page.hidden ? '' : '1'), leave = () => write('');
  return {
    skip,
    begin() { mark(); page.addEventListener('visibilitychange', mark); globalThis.addEventListener?.('pagehide', leave); },
    end() { page.removeEventListener('visibilitychange', mark); globalThis.removeEventListener?.('pagehide', leave); write(''); }
  };
}
