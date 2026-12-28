// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M32 重要建築與公會據點接進城的開關（純函式）。human_reviewed: false
// 主網址預設開；lm=0 完整退回柱廊佔位與原本的據點民房。需要新平原（plain26）、全程版建物（lod25）與新石紋（stone30）；qa=8／10 不啟用。狀態在 window.__m32。
import { lod25 } from './m25-flag.js';
import { plain26 } from './m26-flag.js';
import { stone30 } from './m30-stone.js';
export function lm32(q) { return q.get('lm') !== '0' && lod25(q) && plain26(q) && stone30(q) && (!q.has('qa') || ['21', '22', '24'].includes(q.get('qa'))); }
