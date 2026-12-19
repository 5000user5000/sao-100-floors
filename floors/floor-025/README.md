---
floor: 25
name_zh: "第 25 層：最初的慘劇之層"
name_en: "Floor 25: Fortress of the First Tragedy"
status: "review"
floor_keeper: "@Complexcattt-1105"
canon_anchor: true
diameter_km: 7.6
recommended_level: "39-43"
biome: "黑石要塞 / 暴風雨斷崖與鐵鏽戰場"
ai_assisted: true
ai_role: "世界觀規格統整、全感官環境與機讀數值建模及格式校驗（經 @Complexcattt-1105 人工審校定稿）"
---
# 第 25 層：最初的慘劇之層（Floor 25）

> 踏出轉移門的瞬間，夾雜鐵鏽與濕潤玄武岩氣息的刺骨山風迎面撲來；烏雲裂縫間懸著第 26 層的巨型鉚接鋼樑陰影，將整座冷峻的黑石要塞籠罩在暴風雨前的壓抑之中。

## 1. 空間結構與地圖拓撲（Map & Spatial Layout）

第 25 層直徑約 **7.6 km**，屬於第三幕（F021–F030）「溫暖日常與最初慘劇」的轉折核心。與第 22 層溫馨的針葉木屋形成劇烈反差，本層地形以層疊的黑色玄武岩斷崖、深切峽谷與軍事要塞建築為主體，鋼鐵結構可見度約 25%。

- **轉移門主城 — 黑磐鎮（Blackrock Bastion）**：位於南側台地，由厚重黑岩條石與鑄鐵護欄構築的要塞都市。街道狹窄且排水溝深鑿，旅店（基礎住宿約 520 Col／晚）與鍛造工坊比鄰而立，供應「黑岩鋼／銀紋合金」階梯的整備需求。
- **周邊村莊 / 據點**：
  - **灰楔哨站（Ashwedge Outpost）**：通往迷宮區的最後補給前哨，設有無魔法純機械運作的絞盤吊橋與風向信號塔，是攻略組出發前的集結點。
  - **斷崖礦營（Cragside Quarry）**：西側採石與煉鐵聚落，開採「黑岩重鐵」，並透過懸索滑輪向主城輸送建材。
- **野外區域**：
  - **鐵雨荒原（Ironrain Moor）**：多風且常有突發暴雨的碎石荒原，地面散落著生鏽的古代齒輪殘骸與濕滑苔岩。
  - **斷風峽谷（Windbreak Gorge）**：連接哨站與迷宮塔的必經險徑，兩側岩壁高聳，暴雨時會形成強勁的狹管陣風。
- **迷宮區（Labyrinth）**：**黑鐵鐘塔迷宮（The Ironclad Spire）**。高聳的迷宮塔內部圍繞著一根貫穿上下層的巨型鉚接鋼柱建造，層間佈滿壓力踏板、落閘鐵門與雙層迴廊；部分通道在觸發特定機關後會物理性鎖閉，成為攻略戰中的致命陷阱。
- **隱藏區域 / 鋼鐵之城視覺錨點**：
  - **外緣鐵橋夾層（Outer Truss Catwalk）**：位於主城北側斷崖邊緣的維修棧道，從此處抬頭可清晰看見上層（第 26 層）底盤的龐大陰影與外緣鋼鐵護欄，以及下方雲海中的金屬支撐桁架。

```text
[黑磐鎮（主城）] ──(黑石軍道)──> [灰楔哨站] ──(斷風峽谷)──> [黑鐵鐘塔迷宮] ──> [Boss 房]
       │                                                            │
       └──(西側懸索道)──> [斷崖礦營] ──(鐵雨荒原)──────────────────┘
       │
       └──(北側維修階)──> [外緣鐵橋夾層（隱藏觀測點）]
```

## 2. 核心劇本與事件（Main Arc & Quests）

完整分幕劇本與 `world_flags` 閉環已拆分至 [`quests/`](./quests/)：

- **主線戰役**：[`quest-f025-the-miscalculation.md`](./quests/quest-f025-the-miscalculation.md) —《第 25 層的誤算》（匯集三項支線旗標解鎖減損分支）。
- **支線任務**：
  1. [`quest-f025-silent-windvane.md`](./quests/quest-f025-silent-windvane.md) —《沉默的風向旗》（瑪麗娜／揭露巡邏記錄塗改）。
  2. [`quest-f025-weight-of-silvervein.md`](./quests/quest-f025-weight-of-silvervein.md) —《銀紋的重量》（加爾文／鍛造銀紋抗震盾胚）。
  3. [`quest-f025-rainy-night-crystal.md`](./quests/quest-f025-rainy-night-crystal.md) —《雨夜的轉移結晶》（托比亞斯／暴雨夜礦營救援）。

## 3. 關鍵人物與 NPC（Characters）

完整四時段作息與 The Seed 結構化 `knowledge_scope` 人格卡收錄於 [`npcs/`](./npcs/)：

- [`npc-garvin.md`](floors/floor-025/npcs/npc-gravin.md) — **鐵匠・加爾文（Garvin）**：黑磐鎮鍛造工坊老師傅，擅長「黑岩鋼／銀紋合金」淬火工藝。
- [`npc-marina.md`](floors/floor-025/npcs/npc-marina.md) — **哨站長・瑪麗娜（Marina）**：駐守灰楔哨站的情報整理員，持有機械懷錶與真實巡邏紀錄簿。
- [`npc-tobias.md`](floors/floor-025/npcs/npc-tobias.md) — **礦營工頭・托比亞斯（Tobias）**：駐守斷崖礦營，熟悉暴雨徵兆與懸索滑輪檢修。

## 4. 怪物生態、數值表與守層 Boss（Ecosystem, Data & Floor Boss）

- **機讀數值與裝備鍛造表**：見 [`items.yaml`](./items.yaml)（涵蓋空間節點座標、怪物階梯、鍛造素材與裝備數值，嚴守第三幕 `max_weapon_tier_leap: 1`）。
- **守層 Boss**：見 [`boss.md`](./boss.md) — **「鐵壁暴君・阿爾卡斯（Arcas, the Ironclad Tyrant）」**（6 條 HP、建議 48 人聯軍、Phase 2 棄盾加速、全招式 `≥ 0.8 s` 視覺／聽覺前搖與 Switch 窗口）。

## 5. 全感官環境與音樂（Sensory Environment & Audio）

- **環境物理與五感規格**：見 [`environment.yaml`](./environment.yaml)（涵蓋重力、氣壓、暴雨循環、黑石濕滑觸感與 25% 鋼鐵可見度）。
- **城鎮／野外／迷宮／Boss 音樂規格**：見 [`audio.md`](./audio.md)（涵蓋 BPM／拍號／調性、氣候變奏、空間聲景與全塔共用 BGM `BgmCrossfader` 映射表）。
