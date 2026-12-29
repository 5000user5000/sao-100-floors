// 本層所有 glb 都從這裡載入，貼圖記憶體控制在 180 MB 內。縮圖做法在共用模組 docs/shared/models/texture-budget.js，這裡只有本層的檔案清單。
import { GLTFLoader } from '../floor-010/vendor/loaders/GLTFLoader.js';
import { limitTextures } from '../../shared/models/texture-budget.js';

// 村民、魔物、小道具與石窟門用 512；主角、Boss、希爾文、建築與岩壁維持原尺寸
const SMALLER = /(^|\/)(npc_|foe_|grotto-gate-kit)|\/props\//;
export const capOf = (url) => (SMALLER.test(url) ? 512 : 0);
export const glb = limitTextures(new GLTFLoader(), capOf);
