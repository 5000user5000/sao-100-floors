# 第 55 層 鋼鐵要塞格朗札姆 — 3D Demo（模組版）

> 層主：jimmy77733（接手開放認領共創，先驅初稿 @roblox01011）｜SAO 100 Floors 開源共創｜AI 協作：Muse 協助生成，Jimmy 主導設計與試玩驗收
> 本目錄是單檔版（4,788 行一坨）的企業級模組化重構：程式碼逐字保留、只改模組邊界，行為等價。
> 架構總說明見同層或上層的 ARCHITECTURE.md（三層共用）。

## 這層是什麼

艾恩葛朗特第 55 層，血盟騎士團總部所在的鋼鐵要塞。一層三種氣候：草原上的主城、西側雪原與白龍 X'rphan 的水晶巢穴、東側乾燥峽谷與迷宮塔。傳送門與商隊路線把這一層和第 56 層帕尼村連起來，神聖龍聯合在檢查站與血盟較勁。

## 怎麼玩

- 點開始進入（會先經過共用 LINK START 登入過場）。
- WASD 移動、拖曳滑鼠轉向、Shift 疾跑、Space 跳躍、左鍵劍技、E 互動。
- 空中可連續衝刺，每段耗耐力、須等上一段結束。
- 白天去雪原巢穴採水晶錠，夜裡白龍會醒來——採集或戰鬥自己選。
- 手機：左下搖桿移動，右下按鈕操作，拖曳畫面轉視角。

網址參數小開關：`?nolinkstart` 跳過登入過場、`?novfx` 關閉點擊特效、`?lighting=legacy` 退回原渲染畫面。

## 目錄導覽

```
index.html        入口：只留畫面結構與載入（<300 行）
css/              樣式，依原順序分檔（base.css、dialogue.css、panels.css、touch.css）
js/main.js        組裝器：建立 kernel、依序初始化全部模組
js/core/          context.js（共享核心）、shared-modules.js（共用模組接入）
js/config.js      佈局常數（若本層有）
js/world/         地形、建築、場景物件
js/characters/    人物建模、NPC、怪物、動畫
js/systems/       碰撞、戰鬥、輸入、音效、晝夜、主迴圈
js/ui/            HUD、對話介面、選單
js/utils/         純函數工具
```

模組共 32 個、約 5747 行。每個模組檔頭都寫了職責、依賴與匯出，打開就知道它跟誰有關。

### js/utils/ — 工具

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `math.js` | 數學工具：clamp/lerp/角度/隨機種子等純函數工具 | 53 |

### js/core/ — 核心（渲染/畫質）

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `renderer.js` | 渲染器與場景：WebGLRenderer、scene、camera、自適應畫質 | 85 |

### js/world/ — 世界（地形/建築/場景）

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `sky.js` | 天空：鉛灰雲層天穹與低垂太陽 | 54 |
| `textures.js` | 程序化紋理：Canvas 繪製的 PBR 紋理 | 342 |
| `geometry.js` | 幾何收集器：靜態幾何依材質合併、屋頂稜柱 | 105 |
| `terrain.js` | 三氣候地形：草原主城、道路、排水溝與合併工具 | 91 |
| `building-parts.js` | 建築零件庫：尖頂、燈籠籠、岩石碰撞等共用零件 | 142 |
| `walls-gates.js` | 城牆與城門：環城牆、東西門、塔樓、牆上走道 | 210 |
| `fortress.js` | 血盟騎士團總部：鋼鐵高塔、玫瑰窗、銀槍、雕像騎士 | 154 |
| `teleport-gate.js` | 傳送門：傳送廣場與跨層傳送演出 | 70 |
| `town.js` | 城鎮生活區：民房、鍛冶巷、訓練場、倉庫、商隊驛站、廣場 | 390 |
| `snowfield.js` | 西側雪原：雪丘、水晶柱、白龍巢穴、西山 | 89 |
| `canyon.js` | 東側峽谷：乾燥峽谷、迷宮塔、枯樹、遠景 | 116 |

### js/systems/ — 系統（碰撞/戰鬥/輸入/音效…）

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `collision.js` | 碰撞系統：碰撞體與滑移解算 | 65 |
| `particles.js` | 粒子系統：風雪、峽谷塵、碎裂碎片池 | 100 |
| `audio.js` | 程序化音效：風、鋼鐵、鐘聲合成音效 | 93 |
| `dialogue.js` | 對話系統：SAO 風對話窗與打字機 | 168 |
| `interaction.js` | 互動系統：水晶錠採集與互動點 | 102 |
| `input.js` | 輸入：鍵盤、滑鼠、手機觸控、二段跳與空中衝刺 | 161 |
| `daynight.js` | 晝夜：天色與夜間氛圍 | 82 |
| `loop.js` | 主迴圈：每幀更新、戰鬥、相機、驗收掛鉤 window.__game | 390 |

### js/characters/ — 人物（建模/NPC/怪物/動畫）

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `figure-core.js` | 人物核心：7.5 頭身雕塑人物與材質圖集 | 298 |
| `face.js` | 頭模與臉部：雕塑頭顱、手繪臉部紋理 | 303 |
| `hair.js` | 髮型：髮蓋、分層髮束、動態長髮/馬尾 | 229 |
| `garments.js` | 服裝與身體：胸甲、制服、腰帶裝備、關節四肢、靴子 | 411 |
| `weapons.js` | 武器：劍、盾等武器建模 | 219 |
| `npcs.js` | NPC 群像與智能：作息、感知、對話、避讓 | 318 |
| `monsters.js` | 怪物：霜狼、白狼、鑄鐵蠍等怪物建模與智能 | 335 |
| `white-wyrm.js` | 白龍 X'rphan：夜行白龍建模、翅膀、霜息 | 267 |
| `player.js` | 玩家本體：玩家狀態、劍光軌跡、傷害數字 | 94 |

### js/ui/ — 介面

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `labels.js` | 名牌與泡泡：浮動名牌與對話泡泡 | 56 |
| `hud.js` | HUD 與任務：血條、提示、任務介面 | 155 |

## 想改某個功能，去哪個檔

| 想改什麼 | 去哪裡 |
|---|---|
| 城牆城門、血盟總部、城鎮建築 | js/world/walls-gates.js、fortress.js、town.js |
| 雪原/峽谷地景 | js/world/snowfield.js、canyon.js |
| 人物長相 | js/characters/face.js、hair.js、garments.js |
| NPC 與對話 | js/characters/npcs.js、js/systems/dialogue.js |
| 白龍行為 | js/characters/white-wyrm.js |
| 傳送門與跨層連接 | js/world/teleport-gate.js |
| 碰撞 | js/systems/collision.js |
| 任務與 HUD | js/ui/hud.js、js/systems/interaction.js |

改完重新整理頁面即可（模組版不需要打包）。改之前先看該檔檔頭的「依賴/匯出」，知道會影響誰。

## 共用模組沿用清單（相對路徑 import，不複製檔案）

| 共用模組 | 路徑（以部署位置 docs/demos/floor-055/ 為準） | 用途 |
|---|---|---|
| LINK START 登入 | `../../../../shared/link-start-login.js` | 共用登入過場，玩家 ID 跨層保留 |
| SAO VFX | `../../../../sao-vfx.js` | 點擊碎裂特效與菱形游標 |
| aincrad-lighting | `../../../floor-001/aincrad-lighting.js` | 電影級光影管線（Contact AO + 線性 Bloom），失敗自動降級 |

接入程式在 `js/core/shared-modules.js`，全部動態 import + 失敗降級：共用模組不在時場景照常運作。

## 已知限制

- 白龍戰尚未達多階段 Boss 標準（前搖、Switch、彈反等待補）。
- 市中心 Draw Calls 約 122、訓練場寬景仍高，效能優化進行中。
- 共用光影管線真實 GPU 預設啟用，?lighting=legacy 可退回；實機幀率待真機驗證。
- Three.js 由 CDN importmap 載入（與 floor-001 相同作法），離線開啟需要網路。
