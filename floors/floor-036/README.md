---
floor: 36
name_zh: "第 36 層：雙圖驛霧河測繪"
name_en: "Floor 36: Twin-Map Ford & the Fog River Survey"
status: "review"
floor_keeper: "community-open"
pioneer_draft: "@roblox01011"
canon_anchor: false
diameter_km: 6.5
recommended_level: "49-53"
biome: "霧河淺峽與河階、雙圖驛渡口市集、白牆紅瓦與河石地基、測繪塔、三十六座路線標石與水位標尺、測繪迷宮"
ai_assisted: true
ai_role: "人類定方向（承第35層地圖接口、全面原創、不冒充正典）；AI 協助擴寫樓層/NPC/任務/Boss並對齊計畫數值，待逐字審校後再對外送出"
human_curator: "@roblox01011"
---

# 第 36 層：雙圖驛霧河測繪（Floor 36）

> **全原創註明**：原作未描寫第 36 層。本層地名、NPC、怪物、任務、守層 Boss、LA 與全部數值皆為**本計畫原創**，不是川原礫原作設定；僅承接第 35 層已查證的正典母題（迷路森林、地圖昂貴且常只有一人持有）與本計畫在 35 層留下的接口旗標。世界觀遵守原著通則：無魔法、劍技與 Switch、轉移結晶、死亡遊戲中的生活經濟；本層不提前套用第 74 層抗水晶區規則。

踏出轉移門，先聞到河水與濕木頭的味道。雙圖驛的白牆紅瓦沿河階排開，測繪塔的銅標在霧裡一閃一閃；登記所門口的告示只寫一句話——**「出發帶兩份地圖，兩個持圖人。」**第 35 層教玩家地圖只有一張時誰先被丟下；這一層把教訓做成制度，而霧河每逢霧潮就改寫淺灘的路，逼每支隊伍證明自己真的學會了。

## 0. 考據分層（Source Layers）

| 來源層 | 本層採用 | 不可混寫 |
|:---|:---|:---|
| 原作正典（經第 35 層查證） | 密歇與迷路森林在 35 層；森林一分鐘換位、轉移結晶只送往森林另一區、地圖昂貴；無魔法、劍技/Switch 通則 | 上述森林規則不外溢到本層；本層轉移結晶正常可用 |
| 本計畫跨層接口 | `flag_f035_boss_cleared` 為本層轉移門解鎖判定；`flag_f035_map_sharing_learned` 觸發「雙地圖慣例」對話與主線捷徑 | 35 層未定義本層主題，本層主題為新原創 |
| 本計畫原創 | 雙圖驛、霧河、測繪塔、三十六座標石、4 NPC、4 任務、怪物生態、守層 Boss「霧河水門巨像」、LA「霧河定線儀」、全部價格與數值 | 不得宣稱為正典；與正典衝突時以正典為準並修訂本層 |
| 鄰層伏筆 | 遠處河谷上游、刻文石、機偶傳聞僅作遠景，指向第 38 層方向 | 不定義 37/38 層主題，不解讀古代文字，不搶其內容 |

## 1. 空間結構與地圖拓撲

直徑 **6.5 km**（INDEX 預估），Act IV（F031–F040），鋼鐵可見度約 30%（測繪塔鋼肋、上一層底盤陰影、水門鉚接結構）。建議等級 **Lv.49–53**，承 35 層 48–52、接 38 層 52–58。

- **主城：雙圖驛（原創，安全區）**：轉移門廣場、雙圖登記所、渡口市集（斜棚布紋、木架、招牌、貨箱層次）、測繪塔、雲帆商隊河運棧、旅館（約 900 Col/晚，Act IV 帶內原創定價）。
- **霧河淺灘（原創）**：霧潮依水位改寫可走石列路線（物理水位＋霧，非魔法）；三十六座路線標石／水位標尺沿河階分布，讀標是本層核心生活技能。
- **河階測繪台（原創）**：疏林漸退的台地，測繪練習與野外狩獵區；遠眺可見峽谷剪影與刻文巨石（不可抵達，伏筆）。
- **測繪迷宮（原創）**：霧潮改道房間——水位漲落開關不同通道，須雙持圖人分頭確認後會合；非隨機換位，與 35 層森林機制明確區別。
- **Boss 房（原創）**：水門大廳，守層 Boss「霧河水門巨像」5 條血，詳見 [`boss.md`](./boss.md)。

```text
[雙圖驛轉移門] ──> [登記所/渡口市集/測繪塔/河運棧]
       │                        │
       └──(河階道)──> [河階測繪台] ──> [霧河淺灘：霧潮改道]
                              └──> [測繪迷宮] ──> [水門大廳 Boss 房]
[遠景：河谷上游/刻文石（不可抵達，38層方向伏筆）]
```

座標與點位見 [`map.yaml`](./map.yaml)；五感與霧潮參數見 [`environment.yaml`](./environment.yaml)。

## 2. 核心劇本與事件

主線《兩份地圖》承 `flag_f035_map_sharing_learned`：未學過者先在登記所補課，學過者直接被請去當別人的第二持圖人。支線《霧潮改道》《渡口的第二持圖人》《刻文石不說話》分別處理路線測繪、單人玩家的夥伴制度、與指向 38 層的未解伏筆。詳見 [`quests/`](./quests/)。

核心機制（原創）：**雙地圖慣例**——隊伍兩名持圖人各持一份地圖並登記；單人模式由 AI 夥伴持第二份。持圖人倒下時第二份自動成為權威路線，不重演 35 層「地圖只在隊長身上」的事故。

## 3. 關鍵人物與 NPC（全原創）

- [陸衡・雙圖登記員](./npcs/npc-twin-map-registrar.md)：登記制度守門人。
- [秦渡・霧河擺渡人](./npcs/npc-fog-river-ferryman.md)：讀水位比讀人準。
- [小滿・測繪師學徒](./npcs/npc-survey-apprentice.md)：標石巡檢與測繪教學。
- [羅帆・雲帆商隊河運管事](./npcs/npc-caravan-river-manager.md)：河運補給節點（雲帆商隊長線輕觸）。

每人 ≥6 行日常對話＋任務階段行，職業 idle 照計畫標準。

## 4. 怪物生態與守層 Boss（全原創）

野怪 Lv.49–53：霧河淺灘蟹、標石苔蜥、河階霧狼群、霧潮鰻、水門齒輪獸（菁英）。不搬用 35 層醉狂猿人或背教者尼可拉斯。詳見 [`monsters.md`](./monsters.md)。
守層 Boss「霧河水門巨像」Lv.53、**5 條血**、推薦 36 人、三階段、形狀 telegraph（扇／線／環／圓），LA 為原創測繪器物「霧河定線儀」。詳見 [`boss.md`](./boss.md) 與 [`frame-data.json`](./frame-data.json)。

## 5. 數值與經濟（原創校準，非原作公式）

- 等級帶：野外 49–52、迷宮 50–53、Boss 基準 Lv.53；HP/EXP 用 repo 專案公式（見 [`design-spec.yaml`](./design-spec.yaml)），註明非原作公式。
- 素材階梯：精鍊秘銀／龍骨鋼（承 35 層）；本層新增河階測繪銅、霧河沉木（原創素材）。
- 旅館約 900 Col/晚；雙地圖登記免費（制度刻意不收費，敘事重點），地圖副本工本費原創定價見 design-spec。

## 6. 世界旗標（flag_f036_*）

| 旗標 | 設定時機 | 用途 |
|:---|:---|:---|
| `flag_f036_twin_map_adopted` | 《兩份地圖》完成 | 雙地圖慣例生效、登記所對話 |
| `flag_f036_ford_route_surveyed` | 《霧潮改道》完成 | 淺灘權威路線更新 |
| `flag_f036_second_bearer_registered` | 《渡口的第二持圖人》完成 | 單人夥伴持圖制度 |
| `flag_f036_glyph_stone_seen` | 《刻文石不說話》完成 | 給 37/38 層接口，不定義其主題 |
| `flag_f036_labyrinth_entered` | 首次進入測繪迷宮 | 迷宮地圖解鎖 |
| `flag_f036_caravan_river_node_active` | 河運棧補給線開通 | 雲帆商隊長線節點 |
| `flag_f036_boss_cleared` | 水門巨像討伐完成 | 第 37 層轉移門解鎖判定 |
| `flag_f036_markers_polished` | 支線《三十六銅標》完成 | 標石維護紀錄 |
| `flag_f036_ferry_rope_checked` | 支線《纜繩與船舷》完成 | 渡口安全紀錄 |

入站接口：`flag_f035_boss_cleared`（轉移門）、`flag_f035_map_sharing_learned`（主線捷徑）。

## 7. THE SEED 接入【原創校準】

demo `seed-runtime.js` 實際接入 THE SEED kernel 概念：deterministic seed 36036、霧潮 cycle `cycle-f036-fog-tide`（900s 野外水位循環見 environment.yaml）、sensory bus（霧/水位/溫度驅動場景）、flag gatekeeper（requires/npc_present 見 design-spec flag_rules，與 runtime 逐字對齊）。kernel 持有狀態權威，demo 只呈現，不自創未宣告旗標。

## 8. 檔案索引

[`overview.md`](./overview.md) 總覽｜[`boss.md`](./boss.md)｜[`monsters.md`](./monsters.md)｜[`audio.md`](./audio.md)｜[`environment.yaml`](./environment.yaml)｜[`design-spec.yaml`](./design-spec.yaml)｜[`map.yaml`](./map.yaml)｜[`sword-skills.json`](./sword-skills.json)｜[`frame-data.json`](./frame-data.json)｜[`rumors/source-notes-and-rumors.md`](./rumors/source-notes-and-rumors.md)｜[English](./README.en.md)

> 狀態（與 INDEX／overview 統一）：`status: review`、keeper `community-open`（INDEX 🤝 開放認領共創，初稿 @roblox01011，非專屬認領）；本地 demo 已存在於 `docs/demos/floor-036/`（本地大包，未送審、未宣稱 Gold／段位），實機證據以 demo README 與 quality 紀錄為準。
