# 🗺️ 專案完整遊戲架構與檔案分類總覽（ARCHITECTURE.md）

> AI 開發樓層前先查 [共用系統接入索引](systems/integration/README.md)。新增共用系統時同步登記適用條件、來源與驗法。

> 為了讓全球編劇、數值策劃、音效師、美術、3D 開發者與 AI 代理在面對 **100 層完整遊戲規模** 時「零迷路、零衝突、原著細節不漏項」，本倉庫嚴格區分 **🌐 全服共用系統（Global）** 與 **🏰 單層專屬資料夾（Per-Floor）**。

---

## 🧭 黃金分類法則（放檔案前問這 1 個問題）

> **「這個設定會跨越多個樓層重複出現，還是只屬於某一層？」**
> - **跨多層共用**（例：劍技、彈反、結晶、血盟騎士團、拔劍音效、UI 菜單音、礦材曲線）→ 放 **全服共用目錄**（`lore/`、`systems/`、`audio/`、`assets/`）。
> - **只屬於特定樓層**（例：第 3 層迷霧森林、茲姆福特樹洞城、邪惡樹人 Boss、第 8 層風力參數與專屬配樂）→ 放 **單層資料夾**（`floors/floor-XXX/`）。

---

## 📂 完整目錄藍圖（對標一款完整 SAO 遊戲）

```text
sao-100-floors/
├── ARCHITECTURE.md                  # 本文件：完整遊戲架構與檔案歸屬總圖
├── ART_DIRECTION_BIBLE.md           # 🎨 全塔統一 3D 美術風格（日系半寫實 PBR）、空間尺規與 AI 畫風鎖定詞
├── TECH_STACK_AND_ENGINE_MANUAL.md  # 🛠️ 2026–2027 頂級 Web 3D 技術棧、Tripo3D 管線與特效開發手冊
├── README.md / README.en.md         # 中英雙語專案首頁
├── ROADMAP.md                       # 活文檔：社群可 PR 修改的演進路線圖
├── CONTRIBUTING.md                  # 貢獻流程與審核檢查清單
├── AI_COLLABORATION.md              # AI 協作規範與紅線
├── MONUMENT_OF_BUILDERS.md          # 黑鐵宮・建造者生命之碑
├── PLAY_WITH_AI.md                  # Link Start！即時 AI 潛行試玩指南
│
├── lore/                            # 🌐【世界觀憲章與全服聖經】（CC BY-SA 4.0）
│   ├── world-charter.md             #   底層鐵律（無魔法、空間縮放、五感真實）
│   ├── STRATA_BIBLE.md              #   十幕垂直生態總綱（F001-F100）與 20:50:30 節奏
│   ├── TIMELINE.md                  #   艾恩葛朗特兩年編年史與 76-100 層延伸紀元
│   ├── CROSS_FLOOR_THREADS.md       #   跨層伏筆與接力長線賬本
│   ├── NARRATIVE_CRAFT_STANDARD.md  #   頂級劇情工藝標準、六維量表與品質升級挑戰
│   └── CONFLICT_AND_EDIT_POLICY.md  #   四級設定修改與衝突裁決法典
│
├── systems/                         # 🌐【全服共用遊戲系統】（CC BY-SA 4.0）
│   ├── CORE_MECHANICS_SPEC.md       #   經驗/STR-AGI/HP 公式、劍技幀數據技術、5類 NPC 與戰爭迷霧地圖規格
│   ├── progression-curve.yaml       #   1–100 層等級、Boss 血條、鍛造礦材與物價曲線
│   ├── save-schema.json             #   統一玩家存檔、裝備耐久、轉移門與 world_flags JSON Schema
│   ├── cardinal/                    #   卡迪納爾底層系統（生態平衡、感官匯流排、HUD）
│   ├── combat/                      #   SAO 核心戰鬥法則（劍技硬直、Switch、彈反、安全圈/紅名）
│   ├── skills/                      #   技能總庫（十格槽位、熟練度、劍技與生活技）
│   ├── items/                       #   裝備、武器大類規範（無弓箭）、耐久/強化、結晶與料理總庫
│   ├── bosses/                      #   守層 Boss 與怪物生態設計標準
│   ├── characters/                  #   跨層活躍人物與 AI NPC 人格卡規範
│   └── guilds/                      #   跨層公會體系（血盟/DKB/ALS/微笑棺木/原創公會）
│
├── floors/                          # 🏰【1–100 層單層專屬包】（CC BY-SA 4.0）
│   ├── INDEX.md                     #   100 層建設總索引與認領狀態表
│   └── floor-XXX/                   #   第 001 至 100 層（每層獨立資料夾）
│       ├── README.md                #   [v0.1 必填] 主城、地圖拓撲、原著/擴寫界線、生態
│       ├── boss.md                  #   [v0.1 必填] 守層 Boss 階段機制、前搖、LA 獎勵
│       ├── environment.yaml         #   [v0.1 必填] 全感官物理參數、微氣候、世界旗標
│       ├── audio.md                 #   [v0.1 必填] 本層城鎮／野外／迷宮／Boss 音樂規格
│       ├── quests/                  #   [v1.0 精雕] 狀態機支線與主線戰役劇本
│       ├── npcs/                    #   [v1.0 精雕] 本層常駐 AI NPC 人格卡
│       ├── items/                   #   [選填] 本層獨有裝備、素材或特產料理
│       ├── rumors/                  #   [選填] 酒館傳聞與平行異聞錄
│       └── assets/                  #   [選填] 本層輕量地圖草圖／概念圖（單檔 ≤ 500 KB）
│
├── audio/                           # 🌐【全服共用聲音與配樂庫】（CC BY-SA 4.0）
│   ├── README.md                    #   音訊版權規範與音檔提交準則
│   ├── sfx/                         #   通用戰鬥／物理／NerveGear UI 音效規格與開源索引
│   └── bgm/                         #   全塔通用主題曲（登入、黑鐵宮、轉移門、勝利/哀歌）
│
├── assets/                          # 🌐【全服共用視覺與 3D 資產規範】（CC BY-SA 4.0）
│   └── README.md                    #   概念圖、UI 圖示、地圖與 OpenUSD/glTF 外部託管規範
│
├── templates/                       # 📝【開箱即用創作模板】
│   ├── floor-template.md            #   樓層主檔模板
│   ├── boss-template.md             #   Boss 檔案模板
│   ├── environment-template.yaml    #   全感官環境 YAML 模板
│   ├── quest-template.md            #   互動狀態機劇本模板
│   ├── character-template.md        #   人物與 AI NPC 人格卡模板
│   ├── skill-template.md            #   劍技與生活技能模板
│   ├── item-template.md             #   武器／防具／結晶／料理模板
│   ├── guild-template.md            #   公會檔案模板
│   └── audio-template.md            #   音樂與聲景規格模板
│
├── rfcs/                            # 🗳️【重大架構與路線圖修改提案】
├── scripts/                         # ⚙️【MIT 開源工程腳本：校驗、建站、同步、鑄卡】
├── docs/                            # 🌐【3D 電影感觀測站官網（GitHub Pages 中英雙語）】
└── .github/                         # 🤖【Issue/PR 模板、CI 校驗、自動發卡與部署工作流】
```

---

## 🔄 樓層演進里程碑（v0.1 骨架 → v1.0 完工奪 LA Bonus）

| 階段 | 必備檔案 | 官網塔圖狀態 |
| :--- | :--- | :---: |
| **v0.1 開拓骨架** | `README.md` + `boss.md` + `environment.yaml` + `audio.md` | 🟡 建設中（自動點亮！） |
| **v0.5 深度擴充** | 補齊 `quests/`（至少 1 條帶 `world_flags` 狀態機支線）+ `npcs/`（至少 2 張 AI NPC 人格卡） | 🔵 審核中 |
| **v1.0 正式完工** | 全部核心模組通過六維品質評審，且與鄰層／`progression-curve.yaml` 完全對齊 | 🟢 已完工（頒發全層唯一 **🏆 LA 終結者鎏金卡**！） |
