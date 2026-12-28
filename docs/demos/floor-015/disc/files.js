// 本層素材的讀檔入口（#684）。登記在 asset-manifest.json 的檔案放在主倉外，路徑不變，由共用載入器負責下載、核對與快取；沒登記的照舊讀本層檔案。
// 本機預覽時磁碟上的檔案優先，改了素材會直接看到。
// ai_assisted: true
import { createAssets } from '../../../shared/assets/assets.js';
const FLOOR = new URL('../', import.meta.url).href;
let assets = null, urgent = null, core = null;
const kept = new Map();
// 外圈在進場後才於背景載入：檔案小而多，所以同時下載數較高；建場景時主執行緒會忙，逾時放寬；被限流就慢慢等，不影響遊玩。
const open = () => (assets ??= createAssets({ base: FLOOR, manifest: './asset-manifest.json', parallel: 16, stallMs: 30000, maxWaitMs: 330000 }));
// 玩家剛點選、正在等的檔案（換角色）走自己的佇列，不排在整個外圈後面
const openNow = () => (urgent ??= createAssets({ base: FLOOR, manifest: './asset-manifest.json', parallel: 8, stallMs: 30000 }));
// 核心峽谷的模型：不排在外圈後面。岩壁與城鎮沒有替代品，所以被限流時願意等久一點
const openCore = () => (core ??= createAssets({ base: FLOOR, manifest: './asset-manifest.json', parallel: 8, stallMs: 30000, maxWaitMs: 330000 }));
const hrefOf = (url) => { const u = new URL(url, FLOOR); u.search = u.hash = ''; return u.href; };
const pathOf = (url) => { const href = hrefOf(url); if (!href.startsWith(FLOOR)) throw new Error(`不是第 15 層的檔案：${href}`); return decodeURIComponent(href.slice(FLOOR.length)); };
/** 檔案內容；每次都是獨立的一份，可以轉移給 Worker */
export const readBytes = async (url) => open().bytes(pathOf(url));
/** 進場前就要用到的小檔案 */
export const readBytesNow = async (url) => openNow().bytes(pathOf(url));
export const readCoreModel = async (url) => openCore().bytes(pathOf(url));
export const isFloorFile = (url) => hrefOf(url).startsWith(FLOOR);
export const readBitmap = async (url, options) => createImageBitmap(new Blob([await readBytes(url)]), options);
/** 給只收網址的載入器：讀完就釋放暫時的網址 */
export async function withFileUrl(url, use, { now = false } = {}) { const a = now ? openNow() : open(), blob = await a.blobUrl(pathOf(url)); try { return await use(blob); } finally { a.release(blob); } }
/** 給 <image> 與 <img>：同一個檔案只做一個網址，留到離場才釋放。knownUrl 是已經備妥的網址，還沒好時是空字串 */
export function fileUrl(url) {
  const path = pathOf(url); let k = kept.get(path);
  if (!k) { kept.set(path, k = { url: '' }); k.wait = openNow().blobUrl(path).then((u) => (k.url = u), (err) => { if (kept.get(path) === k) kept.delete(path); throw err; }); }
  return k.wait;
}
export const knownUrl = (url) => kept.get(pathOf(url))?.url ?? '';
/** 離場時取消還沒下載完的檔案，並釋放暫時的網址 */
export function closeFiles() { for (const a of [assets, urgent, core]) a?.dispose(); assets = urgent = core = null; kept.clear(); }
