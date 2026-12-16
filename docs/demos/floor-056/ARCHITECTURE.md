# SAO 樓層 Demo 模組架構說明（47／55／56 三層共用）

給第一次看這份程式碼的人：三層原本各是一個 4,800–6,960 行的單檔 HTML，
現在拆成企業級分層模組。**程式碼逐字保留、只改模組邊界**，所以場景、
碰撞、NPC、任務、觸控行為與單檔版一致；差別只在「檔案怎麼組織」。

## 一眼看懂

```
index.html          入口：畫面結構（DOM）+ 載入 css 與 js/main.js，<300 行
css/                樣式分檔，載入順序 = 原單檔順序（cascade 不變）
js/main.js          組裝器：建立 kernel → 註冊全部模組 → 依序初始化 → 接共用模組
js/core/
  context.js        kernel：模組共享狀態的唯一通道 + renderFrame 光影接入點
  shared-modules.js 上游共用模組接入（登入/VFX/光影，相對路徑、失敗降級）
  renderer.js       Three.js 渲染器、場景、相機
  quality.js        後製與自適應畫質（56 層）
js/config.js        佈局常數（座標、尺寸，公尺）
js/utils/           純函數工具（數學、噪聲），不依賴場景
js/world/           世界長相：地形、紋理、材質、建築、植被、道具
js/characters/      人物：臉、髮型、服裝、組裝器、NPC、怪物、動畫
js/systems/         玩法系統：碰撞、戰鬥、移動、輸入、音效、晝夜、主迴圈
js/ui/              介面：HUD、對話、選單、名牌
```

## 模組怎麼合作（kernel 模式）

原單檔是一個大閉包，幾百個變數互相共用。拆分後規則很簡單：

1. **只在自己模組內用的變數**，留在模組內（檔案頂部的 `let`），外面看不到。
2. **跨模組共用的變數**，掛在 `kernel` 上（例如 `kernel.scene`、`kernel.npcs`）。
   每個模組檔頭都自動列出它「依賴」和「匯出」哪些 kernel 變數。
3. 每個模組匯出兩個函數：
   - `register(kernel)`：先把自己的函數登記到 kernel（等同原閉包的函數提升，
     所以任何模組在初始化時都能呼叫別人的函數）。
   - `init(kernel)`：依原單檔順序執行本模組的頂層敘述（建場景、掛事件…）。
4. `main.js` 先對全部模組呼叫 register，再依序呼叫 init。順序與原單檔完全相同。

這樣拆的好處：找功能先看目錄（world/characters/systems/ui），改一個檔案
不會誤傷其他地方，檔頭的依賴清單就是影響範圍。

## 共用模組（不複製、相對路徑 import）

| 模組 | 路徑 | 說明 |
|---|---|---|
| LINK START 登入 | `docs/shared/link-start-login.js` | `../../../../shared/link-start-login.js` |
| SAO VFX | `docs/sao-vfx.js` | `../../../../sao-vfx.js` |
| aincrad-lighting 光影 | `docs/demos/floor-001/aincrad-lighting.js` | `../../../floor-001/aincrad-lighting.js` |

全部在 `js/core/shared-modules.js` 動態載入，失敗自動降級不擋場景。
光影管線在真實 GPU 預設啟用（畫面更電影感），軟體渲染或 `?lighting=legacy`
退回原本渲染；登入可用 `?nolinkstart` 跳過、VFX 用 `?novfx` 關閉。

Three.js 本身用 importmap 從 CDN 載入（與 floor-001 相同），
addons（EffectComposer、RoundedBoxGeometry 等）在 main.js 組回
與原單檔相同的 `THREE` 物件形狀，場景程式碼不用改。

## 怎麼改東西

1. 先看該層 README 的「想改某個功能，去哪個檔」表。
2. 打開模組看檔頭：職責、依賴、匯出、原單檔行號。
3. 改完重新整理即可，不需打包。新增模組：在對應目錄建檔
   （register/init 兩個匯出），再到 main.js 的 modules 清單加進去（注意順序）。

## 拆分工具

`tools/modularize.cjs`（在 sao-100-floors 工作目錄）：用 AST 作用域分析
把單檔機械式拆成上述結構，三層共用同一套切分規則。之後若單檔版有更新，
重跑工具即可重新產生模組版，再跑等價驗證（場景物件/NPC/碰撞/互動數量對照）。

## 紅線提醒（專案規則）

- 共用模組禁止複製進自己樓層，一律相對路徑 import。
- 圖片 ≤500KB、.glb ≤3MB、Draw Calls 目標 <120。
- 同作者同時最多 1 個 open Demo PR，依序合併。
