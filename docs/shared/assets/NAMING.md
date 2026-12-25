---
ai_assisted: true
human_reviewed: false
---

# 素材的位置與命名

主倉與資產倉共用這一份規則。資產倉的路徑，就是主倉的路徑去掉 `docs/demos/` 或 `docs/`。

## 三個原則

1. **路徑是永久編號**。發布後不搬、不改名，內容更新沿用原路徑。
2. **路徑只寫不會變的事**：屬於哪裡、是什麼。作者、授權、版本、狀態、誰在用都會變，寫在資產清單，由[索引](https://waterdolphinkiller.github.io/sao-100-floors/shared/assets/)列出。
3. **沒有列到的情況照前兩條判斷**，不必為新格式改規則。載入器只認路徑，不管格式。

## 放哪裡

|情況|位置|
|---|---|
|為某一層做的|`floor-NNN/`|
|一開始就打算給多層用的|`shared/`，依主題分資料夾|
|節日或限時活動|`shared/`，一個活動一個資料夾|
|生物|位置同上，另依 [ACL 指南](../../../systems/creatures/guides/CREATURE_CREATION_GUIDE.md)登記編號|
|原本屬於某層，後來別層也要用|**留在原處**，別層直接借用，見下方|
|樓層換人接手或整層重做|仍用同一個 `floor-NNN/`，新設計放新的子資料夾|

借用第 15 層的素材，不必複製檔案：

```js
const borrowed = createAssets({ base: new URL('../floor-015/', import.meta.url), manifest: './asset-manifest.json' });
```

## 資料夾

`floor-NNN/種類/場景/檔名`，場景可省略，例如 `floor-015/models/harbor/`。

|種類|內容|
|---|---|
|`models/`|模型|
|`textures/`|貼圖|
|`audio/`|音樂、音效；語音用 `audio/voice/zh-tw/`、`audio/voice/ja/`|
|`motions/`|獨立的動作檔|
|`sky/`|天空與環境光|
|`ui/`|圖示、頭像、插圖|
|`fonts/`、`video/`|字型、短片|
|`data/`|地形、碰撞、路徑等資料，以及不屬於以上的格式|

單一資料夾超過幾百個檔案時，再依場景分開。

## 檔名

`名稱-狀態-貼圖用途-等級.副檔名`，只寫需要的部分，順序固定：

|例子|意思|
|---|---|
|`tide-guard.glb`|基本版|
|`tide-guard-phase2.glb`|第二階段|
|`tide-guard-low.glb`|低面數版|
|`stone-wall-snow-nor.webp`|積雪石牆的法線貼圖|
|`market-night.ogg`|夜市音樂|

- 只用小寫英文、數字與連字號。舊樓層已經用底線的，新檔沿用底線，同一層不混用。
- 名稱寫「是什麼」，不寫 `K02` 這類只有自己懂的編號。中文名稱用 `--note` 寫進清單，索引就搜得到。
- 不寫 `v2`、`final`、`new`。同時保留兩種設計時，寫出差別，例如 `gate-wood`、`gate-iron`。
- 貼圖用途：`diff` 顏色、`nor` 法線、`rough` 粗糙、`metal` 金屬、`ao` 遮蔽、`emit` 發光、`height` 高度、`mask` 遮罩。
- 等級：`low` 低面數，`1k`、`2k` 貼圖大小。
- **搬移舊檔一律保留原檔名**，不套用以上寫法。

## 工具會檢查的事

|情況|結果|
|---|---|
|中文、空格或特殊符號；只差大小寫的兩個檔名；路徑超過 160 字元|`--add` 與 CI 擋下，因為部分系統會打不開或互相覆蓋|
|大寫、`v2`、`final` 等字樣|`--add` 提醒，不擋|

## 不適合放進來的

- **製作原始檔**（`.blend`、`.psd`）：放 GitHub Releases，並在樓層文件附連結。
- **長影片**：載入器會整個檔案下載完才能播放。只放短片。
- **還會大改的半成品**：舊版本會一直佔用資產倉的容量。
