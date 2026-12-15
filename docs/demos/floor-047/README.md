# 第 47 層 回憶之丘與繁花之城 — 3D Demo（模組版）

> 層主：jimmy77733（接手開放認領共創，先驅初稿 @roblox01011）｜SAO 100 Floors 開源共創｜AI 協作：Muse 協助生成，Jimmy 主導設計與試玩驗收
> 本目錄是單檔版（5,780 行一坨）的企業級模組化重構：程式碼逐字保留、只改模組邊界，行為等價。
> 架構總說明見同層或上層的 ARCHITECTURE.md（三層共用）。

## 這層是什麼

艾恩葛朗特第 47 層，繁花之城弗洛莉亞。傳送噴泉廣場、藤蔓拱門花街、婚禮教堂、六色花海，紅磚花徑通往回憶之丘——丘頂白石花床的靈魂之花，是全塔唯一能讓使魔復活的地方。護送使魔少女玲音上丘，是這一層的核心任務。

## 怎麼玩

- 點開始進入（會先經過共用 LINK START 登入過場）。
- WASD 移動、拖曳滑鼠轉向、Shift 疾跑、Space 跳躍、J 或左鍵劍技、E 互動、N 切換晝夜、C 風景模式。
- 空中可連續衝刺，每段耗耐力、須等上一段結束。
- 跟著任務提示護送玲音到回憶之丘，夜裡花海有螢火蟲。
- 手機：左下搖桿移動（已修復隱形卡片擋搖桿問題），右下按鈕操作，可同時移動轉視角。

網址參數小開關：`?nolinkstart` 跳過登入過場、`?novfx` 關閉點擊特效、`?lighting=legacy` 退回原渲染畫面。

## 目錄導覽

```
index.html        入口：只留畫面結構與載入（<300 行）
css/              樣式，依原順序分檔（base.css、hud.css、dialogue.css、touch.css、intro.css）
js/main.js        組裝器：建立 kernel、依序初始化全部模組
js/core/          context.js（共享核心）、shared-modules.js（共用模組接入）
js/config.js      佈局常數（若本層有）
js/world/         地形、建築、場景物件
js/characters/    人物建模、NPC、怪物、動畫
js/systems/       碰撞、戰鬥、輸入、音效、晝夜、主迴圈
js/ui/            HUD、對話介面、選單
js/utils/         純函數工具
```

模組共 38 個、約 6882 行。每個模組檔頭都寫了職責、依賴與匯出，打開就知道它跟誰有關。

### js/utils/ — 工具

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `math.js` | 數學工具：clamp/lerp/噪聲等純函數工具 | 66 |

### js/ — 入口與設定

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `config.js` | 世界佈局常數：地標座標與佈局常數（公尺，北 = -Z） | 81 |

### js/core/ — 核心（渲染/畫質）

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `renderer.js` | 渲染器與場景：WebGLRenderer、scene、camera、軟體渲染降級 | 87 |

### js/world/ — 世界（地形/建築/場景）

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `textures.js` | 程序化紋理：Canvas 繪製的 PBR 紋理 | 332 |
| `materials.js` | 材質庫：全場共用材質定義 | 48 |
| `geometry.js` | 幾何批次：幾何合併批次（壓 Draw Calls） | 151 |
| `sky.js` | 天空與遠景：天空、雲、遠景山巒 | 78 |
| `flower-fields.js` | 花田色塊定義：地形染色與花朵散佈共用的色塊表 | 46 |
| `terrain.js` | 地形與道路：地形網格、道路與廣場 | 117 |
| `buildings.js` | 建築與街道家具：建築零件、攤位、燈柱等 | 365 |
| `landmarks.js` | 地標建築：噴泉、轉移門、教堂、旅館、回憶之丘花床 | 557 |
| `vegetation.js` | 樹木：櫻花、綠樹、丘頂大樹、巨大花森林 | 143 |
| `flower-sea.js` | 花海：多花種 InstancedMesh 與風吹波浪 | 254 |
| `ambient-animation.js` | 環境動畫：噴泉、旗幟、花海波浪等環境動態 | 183 |
| `assemble.js` | 世界建置：分步建置流程與載入進度 | 46 |

### js/systems/ — 系統（碰撞/戰鬥/輸入/音效…）

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `collision.js` | 碰撞系統：全場碰撞與滑移解算 | 63 |
| `particles.js` | 粒子系統：花瓣、花粉、螢火蟲、蝴蝶、蜜蜂、鳥 | 101 |
| `audio.js` | 程序化音效：合成音效與環境聲 | 95 |
| `effects.js` | 特效池：碎裂多邊形、火花、花粉彈 | 142 |
| `interaction.js` | 互動系統：互動點、護送任務、靈魂之花事件 | 173 |
| `input.js` | 輸入與相機：鍵盤、滑鼠、手機搖桿（修復版）與相機 | 261 |
| `daynight.js` | 晝夜：天色與夜間螢火蟲氛圍 | 80 |
| `movement.js` | 玩家更新：移動、跳躍、空中衝刺、戰鬥 | 168 |
| `loop.js` | 主迴圈：每幀更新與驗收掛鉤 window.__state 等 | 167 |

### js/characters/ — 人物（建模/NPC/怪物/動畫）

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `figure-core.js` | 人物核心：7.5 頭身人物骨架與髮束/布條工具 | 168 |
| `face.js` | 頭模與臉部：雕塑頭模與貼合曲面的臉部繪製（含眨眼幀） | 313 |
| `hair.js` | 髮型：髮蓋、冠部髮束、瀏海、動態長髮/雙馬尾 | 333 |
| `garments.js` | 服裝紋理：布料、領口、馬甲、外套、裙褶、蕾絲 | 408 |
| `figure-builder.js` | 人物組裝與姿勢：身體零件、組裝、程序化姿勢與次級擺動 | 624 |
| `familiar.js` | 使魔羽龍：使魔建模與動畫 | 86 |
| `npcs.js` | NPC 群像：12 位原創 NPC 的建立 | 163 |
| `monsters.js` | 植物系怪物：捕蠅草、海葵、非洲菊等怪物建模 | 185 |
| `player.js` | 玩家本體：玩家狀態與本體 | 101 |
| `npc-ai.js` | NPC 智能：NPC 作息、移動與對話智能 | 215 |
| `monster-ai.js` | 怪物智能：植物怪物感知狀態機 | 157 |

### js/ui/ — 介面

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `hud.js` | HUD 與對話介面：名牌、泡泡、傷害數字、對話 | 122 |
| `menu.js` | 選擇選單：SAO 風選擇選單 | 57 |
| `minimap.js` | 小地圖與標記：小地圖、區域與目標標記 | 146 |

## 想改某個功能，去哪個檔

| 想改什麼 | 去哪裡 |
|---|---|
| 花海顏色與密度 | js/world/flower-fields.js（色塊表）、flower-sea.js（散佈） |
| 地標建築（教堂、噴泉、旅館） | js/world/landmarks.js |
| 人物長相 | js/characters/face.js、hair.js、garments.js |
| NPC 與護送任務 | js/characters/npcs.js、js/systems/interaction.js |
| 植物怪物 | js/characters/monsters.js、monster-ai.js |
| 手機搖桿與觸控 | js/systems/input.js + css/touch.css |
| 碰撞 | js/systems/collision.js |
| 小地圖 | js/ui/minimap.js |

改完重新整理頁面即可（模組版不需要打包）。改之前先看該檔檔頭的「依賴/匯出」，知道會影響誰。

## 共用模組沿用清單（相對路徑 import，不複製檔案）

| 共用模組 | 路徑（以部署位置 docs/demos/floor-047/ 為準） | 用途 |
|---|---|---|
| LINK START 登入 | `../../../../shared/link-start-login.js` | 共用登入過場，玩家 ID 跨層保留 |
| SAO VFX | `../../../../sao-vfx.js` | 點擊碎裂特效與菱形游標 |
| aincrad-lighting | `../../../floor-001/aincrad-lighting.js` | 電影級光影管線（Contact AO + 線性 Bloom），失敗自動降級 |

接入程式在 `js/core/shared-modules.js`，全部動態 import + 失敗降級：共用模組不在時場景照常運作。

## 已知限制

- Draw Calls 仍遠高於 120 目標（花海已合批，靜態批次與陰影待優化），低階手機可能卡頓。
- 樓層 Boss 戰尚未實作。
- 共用光影管線真實 GPU 預設啟用，?lighting=legacy 可退回；實機幀率待真機驗證。
- Three.js 由 CDN importmap 載入（與 floor-001 相同作法），離線開啟需要網路。
