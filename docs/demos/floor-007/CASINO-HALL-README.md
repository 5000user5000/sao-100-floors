# 第 7 層賭場大廳增量（Tier 2，jimmy77733 協助）

只新增檔案、最小接入，不改既有系統與 provisional 數值。

## 檔案導覽（想改 X 去哪）
- `js/config.js` — 大廳位置/尺寸/互動半徑、常夏天空 preset
- `js/world/casino-hall.js` — 大廳建築、賭桌/輪盤/櫃台、碰撞、互動點
- `js/characters/casino-npcs.js` — 荷官/櫃員/情報販子/賭客/守衛（7.5 頭身、情緒動畫）
- `js/systems/sky-bgm-bridge.js` — 共用天空＋共用 BGM fail-soft 接入
- `preview.html` — 獨立預覽（不依賴上游 index，WASD+E）
- `tests/tests-hall.mjs` — 邏輯測試

## 接入 index.html（最小改動，待層主確認）
在 `casinoSys` 建立後加：
```js
import { createCasinoHall } from './js/world/casino-hall.js';
import { initSkyBgm } from './js/systems/sky-bgm-bridge.js';
const hall = createCasinoHall(THREE, { casino: casinoSys, onStatus: setStatus });
scene.add(hall.group);
// animate 迴圈內：hall.update(t);
// E 鍵/互動：hall.nearestInteract(explore.pos)?.action();
// 正門互動傳送：explore.pos.set(0,1,-87) 進入大廳；exit 互動傳回 (0,5,-44)
initSkyBgm({ scene, renderer, camera, sun, hemi, onStatus: setStatus });
```
原作錨點：常夏、沃爾普塔、巨大賭場、輪盤。原創擴充：大廳格局、NPC、潮汐三籤桌對應。

## 互動（2026-12-16 補齊）
- 9 名 NPC 靠近按 E 對話：頭頂對話泡泡＋台詞輪替（荷官/櫃員/情報/賭客/守衛各 2 句），守衛巡邏位置同步。
- 賭桌/兌換櫃按 E 開既有 casino panel；情報販子走 buyInfo；輪盤為展示桌：按 E 轉動動畫＋停格數字，不扣籌碼（不改既有數值）。
- 人物：7.5 頭身參數造型；修自訂幾何繞序反轉造成的三角格紋。
