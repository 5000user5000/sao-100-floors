// 本層素材的讀檔入口（#684）。登記在 asset-manifest.json 的檔案放在主倉外，路徑不變，由共用載入器負責下載、核對與快取。
// 沒登記的檔案（例如 BGM）照舊讀本層；別層與共用包的模型也照舊由原本的載入器讀取。
// 本機預覽時磁碟上的檔案優先，改了素材會直接看到。
// ai_assisted: true
import * as THREE from 'three';
import { getSmartGltfLoader } from '../../floor-001/glb-rig-loader.js';
import { createAssets } from '../../../shared/assets/assets.js';

const FLOOR = new URL('../', import.meta.url).href;
// 進場時主執行緒忙著建場景，逾時放寬；被限流就慢慢等，因為建築與碰撞殼沒有替代品。
const open = (parallel) => createAssets({ base: FLOOR, manifest: './asset-manifest.json', parallel, stallMs: 30000, maxWaitMs: 330000 });
const world = open(16);
// 音效走自己的佇列，腳步聲不必排在整座城的模型後面。同時下載數由 winter-audio.js 控制。
const sounds = open(18);
const images = new THREE.ImageLoader();

/** 本層檔案回傳相對路徑，其他位置回傳 null */
function pathOf(url) {
  const u = new URL(url, FLOOR);
  u.search = u.hash = '';
  return u.href.startsWith(FLOOR) ? decodeURIComponent(u.href.slice(FLOOR.length)) : null;
}

/** 用法與 GLTFLoader.load 相同 */
export function loadGlb(url, onLoad, onProgress, onError) {
  const path = pathOf(url);
  const loader = getSmartGltfLoader();
  if (path === null) return void loader.load(url, onLoad, onProgress, onError);
  world.bytes(path)
    .then((data) => loader.parseAsync(data, new URL('./', new URL(path, FLOOR)).href))
    .then(onLoad)
    .catch((err) => (onError ? onError(err) : console.error(err)));
}

/** 用法與 TextureLoader.load 相同：立刻回傳貼圖，圖片到了再補上 */
export function loadTexture(url) {
  const path = pathOf(url);
  if (path === null) return new THREE.TextureLoader().load(url);
  const tex = new THREE.Texture();
  world.blobUrl(path)
    .then((blob) => images.loadAsync(blob).finally(() => world.release(blob)))
    .then((img) => { tex.image = img; tex.needsUpdate = true; })
    .catch((err) => console.warn(`[F090] 貼圖載入失敗 ${path}：`, err));
  return tex;
}

/** 音效內容，給 decodeAudioData 使用 */
export const readSound = async (url) => sounds.bytes(pathOf(url));
