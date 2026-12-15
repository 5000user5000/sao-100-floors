# 第 56 層 帕尼村與巨樹古道 — 3D Demo（模組版）

> 層主：jimmy77733｜SAO 100 Floors 開源共創｜AI 協作：Muse 協助生成，Jimmy 主導設計與試玩驗收
> 本目錄是單檔版（6,960 行一坨）的企業級模組化重構：程式碼逐字保留、只改模組邊界，行為等價。
> 架構總說明見同層或上層的 ARCHITECTURE.md（三層共用）。

## 這層是什麼

艾恩葛朗特第 56 層。岩鑿屋群縮在不可破壞的木樁牆後，西側木門外是峽谷，鐵甲大蛇 Geocrawler 盤踞其中；村裡有露露與她的搖籃曲、守門人與牧羊犬、聖龍聯合要塞、雲帆商隊驛站，還有長著鋼柱的巨樹與螺旋棧道。這一層的核心問題是「NPC 是不是活人」。

## 怎麼玩

- 點「進入樓層」開始（會先經過共用 LINK START 登入過場）。
- WASD 移動、拖曳滑鼠轉向、Shift 疾跑、Space 跳躍、左鍵劍技、E 互動。
- 空中再按 Space／Shift 可以連續衝刺：每段耗一格耐力，必須等上一段結束才能再按，落地快速回復。
- 按 N 或右上「入夜」切換晝夜；入夜後去井邊找露露，聽搖籃曲。
- 手機：左下搖桿移動（推滿疾跑），右下按鈕劍技／跳躍／互動／衝刺，拖曳畫面轉視角。
- 右上「樓層誌」有劇情與考據說明。

網址參數小開關：`?nolinkstart` 跳過登入過場、`?novfx` 關閉點擊特效、`?lighting=legacy` 退回原渲染畫面。

## 目錄導覽

```
index.html        入口：只留畫面結構與載入（<300 行）
css/              樣式，依原順序分檔（base.css、hud.css、intro.css、touch.css）
js/main.js        組裝器：建立 kernel、依序初始化全部模組
js/core/          context.js（共享核心）、shared-modules.js（共用模組接入）
js/config.js      佈局常數（若本層有）
js/world/         地形、建築、場景物件
js/characters/    人物建模、NPC、怪物、動畫
js/systems/       碰撞、戰鬥、輸入、音效、晝夜、主迴圈
js/ui/            HUD、對話介面、選單
js/utils/         純函數工具
```

模組共 45 個、約 8368 行。每個模組檔頭都寫了職責、依賴與匯出，打開就知道它跟誰有關。

### js/utils/ — 工具

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `math.js` | 數學工具：clamp/lerp/噪聲/隨機種子等純函數工具 | 55 |

### js/ — 入口與設定

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `config.js` | 樓層佈局常數：牆半徑、房屋/巨樹/要塞座標等佈局常數（公尺） | 38 |

### js/world/ — 世界（地形/建築/場景）

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `terrain-height.js` | 地形高度：原始地形函數與高度格網，groundH(x,z) 是全場高度真相來源 | 67 |
| `textures.js` | 程序化紋理：Canvas 繪製的 PBR 紋理（石、木、草、皮革…） | 314 |
| `ground-paint.js` | 地面彩繪：一張 2048 俯視圖畫完整層地面（含烘焙 AO） | 92 |
| `sky.js` | 天空：鉛灰雲層天穹、太陽、月亮與星星 | 90 |
| `materials.js` | 材質庫：全場共用材質定義 | 58 |
| `geometry.js` | 幾何收集器：倒角盒、岩石等幾何工具與依材質合併（壓 Draw Calls） | 136 |
| `terrain-mesh.js` | 地形網格與天穹：地面網格、上層鋼鐵底盤與支柱 | 81 |
| `props.js` | 共用道具：燈籠、木桶、柵欄等可重用場景零件 | 106 |
| `palisade-gate.js` | 木樁牆與西門：不可破壞木樁牆、牆上走道、瞭望台、木門 | 216 |
| `village.js` | 帕尼村：岩鑿屋、市集、鐵匠鋪、羊圈、小門 | 320 |
| `giant-tree.js` | 巨樹古道：巨樹、鋼柱、螺旋棧道、瞭望台 | 207 |
| `fortress.js` | 聖龍聯合要塞：東側高地要塞與城牆 | 130 |
| `canyon.js` | 峽谷與遠景：峽谷岩壁、拱門、落石、遠山 | 104 |
| `vegetation.js` | 植被散佈：松樹、岩石、草叢、花、旗幟 | 112 |
| `story-places.js` | 劇情地點：會議桌、公告欄、商隊驛站、迷宮塔封印門等 | 454 |
| `assemble.js` | 世界組裝：依序建造各區、木門掛載、遠距 LOD | 124 |

### js/core/ — 核心（渲染/畫質）

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `renderer.js` | 渲染器與場景：WebGLRenderer、scene、camera、PMREM 環境光 | 79 |
| `quality.js` | 後製與畫質：Bloom 後製、視窗縮放、自適應畫質 | 68 |

### js/systems/ — 系統（碰撞/戰鬥/輸入/音效…）

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `collision.js` | 碰撞系統：碰撞體、支撐面、岩石實測碰撞、滑移解算 | 350 |
| `particles.js` | 粒子系統：火花、碎片、火、煙、螢火蟲、搖籃曲音符 | 186 |
| `audio.js` | 程序化音效：風、蟲鳴、鋼鐵聲與原創搖籃曲 | 166 |
| `input.js` | 輸入：鍵盤、滑鼠拖曳、手機搖桿與觸控按鈕 | 98 |
| `combat.js` | 戰鬥動作：移動輸入、空中衝刺、劍技判定與傷害 | 338 |
| `movement.js` | 玩家移動物理：加速、跳躍、攻擊時間軸、步頻 | 230 |
| `dialogue.js` | 對話系統：SAO 風對話泡泡、打字機、環境閒聊 | 322 |
| `daynight.js` | 晝夜：天色、燈光與夜間氛圍切換 | 55 |
| `camera.js` | 相機：跟隨相機、碰撞拉近、震動 | 70 |
| `loop.js` | 主迴圈：每幀更新順序與驗收掛鉤 window.__floor56 | 170 |

### js/characters/ — 人物（建模/NPC/怪物/動畫）

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `geocrawler.js` | Geocrawler 模型：鐵甲大蛇野外 Boss 的建模 | 159 |
| `figure-atlas.js` | 人物材質圖集：7.5 頭身人物的一張圖集八種材質 | 266 |
| `face.js` | 臉部繪製：虹膜、睫毛、眉毛、鼻影、嘴唇、腮紅的程序化臉 | 257 |
| `head-hair.js` | 頭模與髮型：雕塑頭模、髮蓋、分層髮束、鬍鬚、哨兵盔 | 339 |
| `garments.js` | 服裝：胸甲、罩袍、圍裙、長大衣等彩繪服裝與手腳靴 | 417 |
| `figure-builder.js` | 人物組裝器：主角與所有 NPC 共用的人物建構函數 | 347 |
| `npcs.js` | NPC 群像：露露、守門人、哨兵、石匠等 13 位 NPC 的建立 | 271 |
| `creatures.js` | 野外生態：岩蜥、山羊、野犬、鐵甲幼蛇與訓練假人 | 248 |
| `player.js` | 玩家本體：玩家狀態、劍光軌跡、空中衝刺殘影 | 134 |
| `animation.js` | 人物動畫：步態、呼吸、攻擊、披風與髮束次級擺動 | 184 |
| `npc-ai.js` | NPC 智能：NPC 移動、避讓、名牌與作息 | 164 |
| `monster-ai.js` | 怪物智能：感知狀態機、碎裂、掉落、蝴蝶 | 435 |
| `geocrawler-ai.js` | Geocrawler 智能：感知、頭部追蹤、身體碰撞、前搖攻擊 | 189 |

### js/ui/ — 介面

| 檔案 | 做什麼 | 行數 |
|---|---|---|
| `hud.js` | HUD 工具：提示、字幕、傷害數字等介面小工具 | 69 |
| `start.js` | 開始與按鈕：進入樓層、晝夜/音效/樓層誌按鈕 | 53 |

## 想改某個功能，去哪個檔

| 想改什麼 | 去哪裡 |
|---|---|
| 村莊建築、木門、巨樹、要塞長相 | js/world/ 底下對應檔案（village.js、palisade-gate.js、giant-tree.js、fortress.js） |
| 人物長相（臉、髮型、服裝） | js/characters/face.js、head-hair.js、garments.js |
| NPC 對話內容與作息 | js/characters/npcs.js（建立）、js/systems/dialogue.js（對話系統） |
| 怪物強度與行為 | js/characters/monster-ai.js、geocrawler-ai.js |
| 碰撞（穿牆、卡住） | js/systems/collision.js |
| 跳躍/衝刺/耐力數值 | js/systems/combat.js、movement.js |
| 音效與搖籃曲 | js/systems/audio.js |
| 介面文字與 HUD | index.html（結構）+ css/hud.css（樣式）+ js/ui/hud.js |
| 晝夜光線 | js/systems/daynight.js |

改完重新整理頁面即可（模組版不需要打包）。改之前先看該檔檔頭的「依賴/匯出」，知道會影響誰。

## 共用模組沿用清單（相對路徑 import，不複製檔案）

| 共用模組 | 路徑（以部署位置 docs/demos/floor-056/ 為準） | 用途 |
|---|---|---|
| LINK START 登入 | `../../../../shared/link-start-login.js` | 共用登入過場，玩家 ID 跨層保留 |
| SAO VFX | `../../../../sao-vfx.js` | 點擊碎裂特效與菱形游標 |
| aincrad-lighting | `../../../floor-001/aincrad-lighting.js` | 電影級光影管線（Contact AO + 線性 Bloom），失敗自動降級 |

接入程式在 `js/core/shared-modules.js`，全部動態 import + 失敗降級：共用模組不在時場景照常運作。

## 已知限制

- 完整三幕主線抉擇、信任值後果、守門巨像 Boss 戰尚未開放（下一階段）。
- 共用光影管線（aincrad-lighting）在真實 GPU 上預設啟用，畫面會比單檔版更電影感；加 ?lighting=legacy 可退回原畫面。軟體渲染自動退回。
- 實機幀率與手機手感待真機驗證。
- Three.js 由 CDN importmap 載入（與 floor-001 相同作法），離線開啟需要網路。
