// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M25「不換模型」的開關（純函式）。human_reviewed: false
// 主網址（同 M24／M22 的完整美術入口）預設開；lod=0 回到 M25 之前的分級。開啟後任何一步失敗會自動帶 lod=0 重載，原因在 window.__m25。
// 其他入口（鳥瞰、較低的 art、不帶 road=21、city／plan 關閉、qa=8／10）一律不啟用，也不載入 m25-* 其餘檔案。
import { city23 } from './m23-flag.js';
import { plan24 } from './m24-flag.js';
export function lod25(q) { return q.get('lod') !== '0' && city23(q) && plan24(q); }
