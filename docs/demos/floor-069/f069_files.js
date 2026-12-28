// Floor 069 · MIT · AI-assisted · @luckystar7810
// 第 69 層讀模型的唯一入口。登記在 asset-manifest.json 的模型從資產倉（Hugging Face）下載。
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createAssets } from '../../shared/assets/assets.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const A = createAssets({ base: import.meta.url, manifest: './asset-manifest.json', stallMs: 30000, maxWaitMs: 330000, onWait: ({ seconds }) => { const w = document.getElementById('w'); if (w) w.textContent = `下載的人太多，約 ${seconds} 秒後繼續…`; } });
export const glb = async url => L.parseAsync(await A.bytes(url.replace(/^\.\//, '')), '');
