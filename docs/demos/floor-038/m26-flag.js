// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M26 平原城區重排的開關（純函式）。human_reviewed: false
// 條件同 M24 城內配置（plan24）；預設開。plain=0 完整回到 M24 的平原排版（577 棟、高架引水道、原水池）。
// 鳥瞰、count=36／72、較低的 art、不帶 road=21、city=0、plan=0 都不啟用，也不載入 m26-* 其餘檔案。狀態在 window.__m26。
import { plan24 } from './m24-flag.js';
export function plain26(q) { return q.get('plain') !== '0' && plan24(q); }
