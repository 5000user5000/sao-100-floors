---
rfc_id: "RFC-0010" # 討論見 Issue #315。0001–0004、0006 已使用，0005 是 #364、0007 是 #405、0008 是 #441、0009 是 #457 的草案，所以先用下一個空號；維護者要改號時，檔名、rfc_id、標題、4 個連結和接入索引（systems/integration/README.md S16）裡的 2 處路徑會一起改
title: "角色數值與體能系統（Character Stats & Stamina）：負重、耐久、攻速、體力與異常狀態的資料規格"
author: "@jeffery0103"
status: "Draft" # Draft | Under Review | Accepted | Rejected | Superseded
created: "2026-12-15"
ai_assisted: true
ai_role: "由作者的 AI 助手盤點 upstream/main 與 The Seed 的現有規格、起草數值與 JSON Schema，並以 Node 實際跑過參考實作；經作者人工審校"
human_curator: "@jeffery0103"
affects:
  - "systems/CORE_MECHANICS_SPEC.md（不改；跟著 #444 的版本）"
  - "systems/save-schema.json"
  - "systems/items/WEAPONS_AND_GEAR_SPEC.md"
  - "systems/combat/README.md"
  - "systems/stats/stats-rules.yaml（新增）"
  - "systems/stats/stats.schema.json（新增）"
  - "docs/shared/stats/（新增，純邏輯參考實作、舊樓層轉接、node:test 測試）"
  - "scripts/build_stats_rules.py、scripts/test_build_stats_rules.py（新增，YAML→JSON 建置與檢查）"
  - "scripts/validate_item_stats.py、scripts/test_validate_item_stats.py（新增，物品欄位檢查，只發警告）"
  - ".github/workflows/validate.yml（新增 stats 檢查工作）"
---

# RFC-0010：角色數值與體能系統（Character Stats & Stamina）

> 討論：Issue [#315](https://github.com/waterdolphinkiller/sao-100-floors/issues/315)；開放討論的各點已由[維護者 2026-12-16 定案](https://github.com/waterdolphinkiller/sao-100-floors/issues/315#issuecomment-7774541346)（原則：核心公式定案、其餘透過 `stats-rules.yaml` 可組態、不破壞既有樓層），本版已照定案修改，定案對照見 §5。作者在 Discord 詢問過，目前還沒有人負責角色數值與體能系統，所以先在本倉庫把它補齊。目標不是重寫戰鬥，而是把**已經寫在文件裡、但沒有公式或沒有機器可讀格式**的部分補齊，讓各層 3D demo 不必各自發明 HP、體力與耐久。
>
> **範圍**：本提案只管角色數值（屬性、負重、耐久、攻速倍率、體力、異常狀態）。以下明確**不在**本提案內：傷害公式與部位傷害（另開一份 RFC）；硬直、頓幀、前搖等時間窗與動畫相位（戰鬥規格與角色動畫格式 RFC）；按鍵配置（[RFC-0004](0004-unified-desktop-input.md)，鍵鼠操作統一提案，#317 已合併）；HUD 顯示方式。本提案只定義**動作 ID** 與**攻速倍率**這兩個介面。

## 1. 動機與背景（Motivation）

### 1.1 現有規格盤點

以下行號皆指 2026-12-15 的 `upstream/main`。

| 項目 | 現況 | 出處 |
| :--- | :--- | :--- |
| 屬性 | **只有 STR（筋力）、AGI（敏捷力）**，明文「無 INT、無 MP」；升級時 HP、STR、AGI 自動成長、技能槽隨等級增加（CORE §1 引第 1 卷）；沒有自由配點（#444 的本專案規則；原作說法見 §2.1） | `systems/CORE_MECHANICS_SPEC.md:15-18` |
| STR 的用途 | 物理攻擊、重兵器門檻、**負重上限** | 同上 `:16`（只有文字，沒有公式） |
| AGI 的用途 | 移速、攻擊與收招流暢度、翻滾距離、高速劍技連擊 | 同上 `:17`（只有文字，沒有公式） |
| 經驗曲線 | `EXP_to_Next(Lv) = round(120 × Lv^1.85)` | 同上 `:12` |
| HP 上限 | `HP_Max(Lv) = round(342 + (Lv−1)×128.356 + (Lv−1)^1.52×5.8)`，**不含任何屬性**；錨點是第 1 卷 Lv.1 `342/342`、第 2 卷 Lv.78 `14,500`（#444） | 同上 `:24-26` |
| 「體能系統」 | §2 標題是「血量（HP）與體能系統」，**內文沒有任何體力規則** | 同上 `:21` |
| 劍技幀數據 | `pre_motion_ms`、`post_motion_delay_ms`、`hits[].at_ms` 等（本提案只用前兩個） | 同上 `:38-53` |
| 收招硬直 | 0.4–1.8 秒 | `systems/combat/README.md:13` |
| 傷害類型 | 斬擊／突刺／打擊相剋（只有文字） | `systems/combat/README.md:22-25` |
| 異常狀態 | 麻痺、中毒、灼傷、出血、致盲、恐懼僵直（只有名稱） | `systems/combat/README.md:36` |
| 疲勞與飽食 | 「反應變慢、視野發虛、提高異常狀態機率」（只有文字） | `systems/CORE_MECHANICS_SPEC.md:106` |
| Arms Blast | 「精準斬斷敵方武器耐久」（只有一句） | `systems/CORE_MECHANICS_SPEC.md:104` |
| 耐久修理 | 鐵匠 NPC「修補裝備耐久度」 | `systems/CORE_MECHANICS_SPEC.md:69` |
| 裝備欄位 | 必填 `weight_kg`、`durability_max`；強化 `+1`～`+10` | `systems/items/WEAPONS_AND_GEAR_SPEC.md:44-45` |
| 稀有度與強化次數 | 道具範本有 `rarity`（Common／Uncommon／Rare／LastAttackBonus）與 `enhance_slots`，**沒有任何規格說明稀有度會影響什麼** | `templates/item-template.md:8`、`:12` |
| 等級區間 | Act 1 Lv.1–22 … Act 10 Lv.118–135 | `systems/progression-curve.yaml:12`、`:111` |
| 存檔 | `level`（1–150）、`hp`、`hp_max`、物品 `durability`、`enhance_level`（0–15）；**沒有 STR／AGI、體力、飽食度、異常狀態** | `systems/save-schema.json:16-19`、`:77-78` |
| 驗收標準 | 要求「翻滾／墊步無敵幀與**耐力管理**」 | `AINCRAD_GOLD_STANDARD.md:110-111` |

**已經在用「體力」但沒有定義的樓層**：第 12 層 LA 披肩「探索移動的耐力消耗降低 3%」（`floors/floor-012/boss.md:49`）；第 80 層失溫低壓「體力恢復速度驟降 35%、劍技後搖延長 0.15 秒」（`floors/floor-080/README.md:24`）；第 11 層整套載重規則，含玩家體重（`floors/floor-011/README.md:98`）。這三層各自假設了一條不存在的體力條和負重公式。

**3D demo 各做各的**（只略讀，作為相容性參考）：

| Demo | HP | 體力 | 耐久 | 其他 |
| :--- | :--- | :--- | :--- | :--- |
| F001 `docs/demos/floor-001/game.js` | 固定 `hpMax: 1000`（`:1153`），沒用 HP 公式 | 無 | 無 | 閃避無敵 0.34 秒（`:1534`） |
| F015 `docs/demos/floor-015/world-engine.js` | 升級 `+45`（`:1519`） | 無 | **0–100 百分比**（取到小數一位、最低 5）；< 25 傷害 ×0.72（`:1486`）；每擊磨損 0.45，鹽霧區 1.45（`:1496-1497`） | 武器冷卻 0.34–0.56 秒（`world-data.js:38,54,70`） |
| F056 `docs/demos/floor-056/js/` | — | **上限 100**（`characters/player.js:92`）；空中衝刺 20、不足 20 不能用、地面回復 38/秒、空中 7/秒、落地立刻回復、地面疾跑免費、沒有力竭（`systems/combat.js:39-45`、`:68-72`、`:321-326`） | 無 | — |

### 1.2 發現的不一致

1. **VIT 只存在於 The Seed，不存在於本倉庫。** The Seed 的 `systems/CORE_MECHANICS_SPEC.md:16-19` 定義 STR／AGI／**VIT** 三屬性，`:23` 的 HP 是 `250 + 68(L−1) + 1.85(L−1)² + 14·VIT`；本倉庫只有 STR／AGI，HP 公式也不同（Lv.100 時本倉庫 19,312，The Seed 在 VIT=0 時 25,113）。The Seed 同一段允許「世界包自訂對映欄位」（`:16`），所以這不是錯誤，但**本倉庫從未宣告 VIT 要怎麼對映**。
2. **傷害公式只存在於 The Seed。** `Damage = max(1, (WeaponATK + 2.4·STR) × SkillMult × (1 − Mitigation) × …)` 與 DEF 減傷（The Seed `:30-32`）在本倉庫找不到；本倉庫的武器也沒有 ATK 欄位（裝備規範 §3.4 還明文不鼓勵「攻擊力 +999」）。**決定：傷害公式與部位傷害另開一份 RFC**，本提案只預留欄位（§2.7）。
3. **經驗曲線兩邊不同**：本倉庫 `120 × Lv^1.85`，The Seed `120 × L^2.15 + 80L`（The Seed `:15`）。
4. **HP 錨點（已由 #444 處理）。** 舊版 CORE_MECHANICS 把 `14,500 HP` 寫成「第 74 層前線玩家」的數值。#444 合併後改成：這是第 2 卷〈黑之劍士〉中**桐人個人** Lv.78 的數值，不是第 74 層前線的平均；HP 公式也改成以第 1 卷 Lv.1 `342`、第 2 卷 Lv.78 `14,500` 為錨點。本提案直接沿用，原作對照見 §5 第 5 點。
5. **強化上限**：裝備規範寫 `+1`～`+10`，存檔的 `enhance_level` 允許 0–15，道具範本另有每件物品的 `enhance_slots`（已有物品填到 12）。三者的關係沒有寫清楚。
6. **稀有度沒有作用**：道具範本有 `rarity`，已經有 13 層填了，但沒有任何規格說明它影響什麼。目前 upstream `main` 有 13 層共填了 47 件（2026-12-16 試跑），其中可強化（`enhance_slots` > 0）的 17 件，全部是裝備：Uncommon 4–6、Rare 6–10、LastAttackBonus 3–12；也有 Rare 裝備填 0（例如 F003 精靈腰包、F049 護目晶片），還沒有一致的規律（也有 LA 防具只有 3，比 Rare 防具的 6 還少）。
7. **「沒有耐久」的寫法不一**：同樣是素材／消耗品，有的寫 `durability_max: 0`（如 `floor-020/items/item-crystal-sand.md`），有的寫 `1`（如 `floor-003/items/item-treant-heartwood.md`），讀的人分不出是「不適用」「無限耐久」還是「一碰就壞」。
8. **武器大類沒有機器可讀 ID**：`sub_category` 有「單手直劍」「單手長劍」「one_hand_sword」三種寫法指同一類。

### 1.3 要解決的問題

文件說了 STR 決定負重、AGI 決定收招流暢度，也說了有疲勞與飽食，但**沒有任何一個數字能讓兩個樓層算出一樣的結果**。每個 3D 層都要自己猜，猜出來的東西無法跨層延續（存檔裡也沒有地方放）。

## 2. 具體方案（Proposal）

### 2.0 原則

- **純資料＋參考公式**：常數全部放在 `systems/stats/stats-rules.yaml`，由 `stats.schema.json` 驗證；公式由 `docs/shared/stats/` 的純邏輯模組實作（無 DOM、無 Three.js、無亂數）。The Seed kernel 之後要接手時，直接讀同一份 YAML。
- **不動既有數字**：HP 公式、EXP 公式、升級自動成長、收招硬直 0.4 秒下限、劍技幀數據格式全部照 `CORE_MECHANICS_SPEC.md`（#444 合併後的版本）。
- **無魔法**：所有效果都來自重量、材質、疲勞、溫度與道具；異常狀態必須有物理來源。
- **選用、向下相容**：沒採用的樓層照舊運作；新欄位全部選填。
- **只算數值，不管表現**：體力等數值一律在背景計算；HUD 怎麼顯示、動畫怎麼配合、按哪個鍵，都由各自的規格決定。

### 2.1 屬性與 HP

| 規則 | 提案 |
| :--- | :--- |
| 屬性 | 只有 STR、AGI（沿用 CORE_MECHANICS；原作有 STR、AGI〔來源 S9〕，但是否只有這兩項**未查證**）。`seed_vit_mapping: "none"`：在本世界包中 VIT 不存在，由 The Seed 匯入的 VIT 一律視為 0 |
| 成長 | Lv.1 時 STR = AGI = **10**；之後升級時 HP、STR、AGI 自動成長、技能槽隨等級增加（CORE §1 引第 1 卷）；**沒有自由配點**（#444 的本專案規則）。原作第 1 卷寫升級時 HP、筋力、敏捷力與技能槽會上升〔來源 S14〕；二手資料另寫每級 3 點、由玩家加在 STR 或 AGI〔來源 S13，標第 8 卷〈起始之日〉〕，兩者都還沒對照原書。CORE_MECHANICS 標為原作規則，但引用的第 1 卷原句沒有提到能不能自己配點，所以本 RFC 只當成專案規則沿用。Lv.L 的 STR = `10 + floor(str_per_level × (L−1))`，AGI 相同；每級各 1.5 是本專案設計（總量跟二手資料的每級 3 點〔來源 S13〕相同，平均分給兩項），實測再調，Lv.100 約 158。角色之間的差異由裝備與狀態的 `modifiers` 提供 |
| HP 上限 | 照抄 CORE_MECHANICS（#444）：`round(342 + (L−1)×128.356 + (L−1)^1.52×5.8)`，只與等級有關；裝備可加 `hp_max_add` |
| 存檔 | 只需要存檔裡原本就有的 `level`；STR、AGI 每次由等級算出，不存檔。`deriveStats()` 收到 `str`／`agi` 輸入時會報錯，避免沿用舊的配點寫法 |

**起始 10 點的理由**：沒有它，Lv.1 角色 STR = 0，連第 1 層的鐵劍都「力量不足」。

**傷害公式與部位傷害另開 RFC。** 命中頭部、心臟、手部的傷害差異，以及打手可能讓武器脫手，都屬於那份 RFC。本提案只在武器資料預留 `atk` 欄位（§2.7），**不規定它的尺度和算法**；另外輸出兩個倍率給傷害 RFC 使用：STR 不足時的攻速懲罰，以及耐久過低時的 `damage_mult`。

### 2.2 負重（Carry Weight）

```text
負重上限 capacity_kg = 20 + 0.15 × STR（再加裝備與狀態的 carry_kg，合計後至少 carry.min_kg = 1；STR 加成以千分之一點、carry_kg 以公克換成整數加總，上限算成整數毫克後四捨五入一次到公克）
目前負重 load_kg     = 所有已裝備物品＋背包物品的 weight_kg × 數量
負重比 load_ratio    = load_kg / capacity_kg
```

重量和上限都換算成整數公克再加總、比較（每件的 `weight_kg` 照十進位數值四捨五入到公克，半公克進位；0.5005 kg 算 501 g），所以同一組物品不管排列順序如何都落在同一檔，正好在分界上（例如正好 90%）算較輕的那一檔。

裝備與狀態的加減值合計後會套用下限，所以疊加或損壞怎麼組合都不會出現不合理的結果；若計算後仍有非有限值（輸入本身不是有限數字，或有限倍率大到合計溢位），`deriveStats` 會指出欄位並拒絕輸出。下限是：負重上限至少 `carry.min_kg`（上限再低只會讓負重比變高，不會解除超重）、HP 上限是至少 1 的整數（`hp_max_add` 只收整數）、STR／AGI 至少 0、SP 上限至少 1、移速與消耗倍率至少 0（消耗不會變成回補）。

| 等級 | `load_ratio` | 移速 | 翻滾距離 | 無敵時間倍率 | 體力消耗 | 體力回復 | 限制 |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | :--- |
| 輕裝 light | ≤ 30% | ×1.00 | ×1.10 | ×1.10（0.33 秒） | ×0.85 | ×1.00 | — |
| 標準 medium | ≤ 60% | ×1.00 | ×1.00 | ×1.00（0.30 秒） | ×1.00 | ×1.00 | — |
| 重裝 heavy | ≤ 90% | ×0.88 | ×0.80 | ×0.80（0.24 秒） | ×1.25 | ×0.85 | — |
| 超載 overloaded | ≤ 100% | ×0.70 | ×0.55 | 0 | ×1.50 | ×0.60 | 不能疾跑、不能閃避 |
| 超出上限 over_cap | > 100% | ×0.50 | 0 | 0 | ×2.00 | ×0.40 | 不能疾跑、不能閃避 |

**閃避無敵時間**（定案區間；0.30 秒與重裝 0.24 秒是本提案推算的值，實測再調）：`dodge_iframe.base_s` 0.30 秒 × `iframe_mult`，但沒有被鎖住閃避的等級最少 `min_s` 0.20 秒；輕裝 0.33 秒對齊[技術手冊](../TECH_STACK_AND_ENGINE_MANUAL.md) §6「輕裝大衣翻滾享有 0.33 s 無敵幀」。一般重裝不壓得過死（維持 0.20–0.33 秒），超載直接不能閃避（含後撤）。`deriveStats()` 輸出 `iframe_s`；動畫怎麼配合仍屬戰鬥規格。

- 一般拾取或裝備時，系統會**拒絕**超出上限的操作。不可拒絕的任務貨物、裝備損壞或增益結束導致容量下降時，角色仍可能進入 `over_cap`。（這是本提案的設計，不是引用原著。）
- 數字感覺：Lv.1 起始（劍 1.4 kg＋布甲 2.4 kg＋20 瓶藥水 6 kg）＝ 9.8 / 21.5 kg，**標準**。Lv.100（STR 158）上限 43.7 kg，穿重甲＋塔盾＋戰錘（18.8 kg）仍是標準。
- **樓層體重**：第 11 層吊橋的承重判定「玩家體重＋裝備＋貨物」由樓層自己加上體重，共用模組只提供 `load_kg`。

**基準移動速度（選填，定案為參考基準）**：本提案原本只規定速度「倍率」（`move_mult`），沒有規定基準速度，所以各層各寫各的；依 #315 補充留言的盤點，走路從 1.4 到 10.2 m/s、跑步從 5.0 到 18 m/s 都有（F021、F028、F041、F080）。在 `stats-rules.yaml` 提供一組全塔參考基準值：

| 模式 | 鍵 | 基準值 | 說明 |
| :--- | :--- | ---: | :--- |
| 走路 | `base_speed.walk_m_s` | 2.0 m/s | |
| 跑步 | `base_speed.run_m_s` | 4.5 m/s | 預設的移動 |
| 疾跑 | `base_speed.sprint_m_s` | 6.5 m/s | RFC-0004 的 `move.sprint` 長按；體力消耗見 §2.5 |

- **實際速度 = 基準值 × `move_mult`（負重、狀態、裝備）× 樓層自己的地形係數**（沙地、雪地等由樓層決定）。疾跑被鎖住時（超載、力竭）退回跑步速度；被鎖住移動時（麻痺、破防）為 0。
- 這一段是**選填**：schema 不要求它；建置程式另外檢查「走路 ≤ 跑步 ≤ 疾跑」。
- 樓層可以為了玩法覆寫（`moveSpeed()` 的 `opts.base`，或舊設定的 `base_speed`），但建議在樓層文件寫明理由，方便別人參考。既有 demo 維持向後相容，只在接入共用模組時再逐步對齊。
- 舊設定只給部分速度時，缺的會補共用值，`fromLegacy()` 補完後檢查「走路 ≤ 跑步 ≤ 疾跑」，不符就報錯（沒有另外疾跑的樓層請把疾跑設成跟跑步一樣）。

### 2.3 裝備耐久（Durability）與 Arms Blast

**磨損**（每次事件扣的耐久點數，樓層可乘環境倍率 `env_mult`）：

| 事件 | 扣耐久 | 對象 |
| :--- | ---: | :--- |
| 命中 | 1 | 主手武器；劍技每一段命中各算一次 |
| 命中被克制的目標（例：斬擊打石甲） | 2 | 主手武器 |
| 用武器格擋 | 3（重擊 8） | 主手武器 |
| 用盾格擋 | 2（重擊 6） | 副手盾 |
| 被命中 | 1 | 身體防具 |

數字感覺：F015 的碎潮曲刃（`durability_max` 680）一般環境約 510 次命中後才進入低耐久；F015 demo 的鹽霧區（0.45 → 1.45，約 ×3.2）一場 40 擊扣 128 點，打 4 場就該回城保養，和 demo 現在的手感一致。

**耐久過低的效果**：

| 剩餘比例 | 效果 |
| :--- | :--- |
| ≥ 50% | 無 |
| < 50% | 開始提示（`warn_ratio`；怎麼提示由樓層決定） |
| < 25% | 輸出 `damage_mult` 0.75，由傷害 RFC 套用（F015 demo 是 < 25% ×0.72，改成共用值後幾乎不變） |
| 0 | 依遊戲模式處理（定案）：探索模式（預設）**損壞失效**、鐵人模式**碎裂**，見下面 |

**耐久歸零：依遊戲模式區分**（定案；只適用一般裝備，`indestructible` 物品不受影響）。下表保留兩個做法的比較，作為定案的理由：

| | 探索模式（預設）：可修 `broken_repairable` | 鐵人模式（Ironman）：碎裂 `shatter` |
| :--- | :--- | :--- |
| 規則 | 損壞失效（Broken）：不提供屬性與劍技加成（傷害倍率 0），可帶回城鎮找鐵匠修；每修一次 `durability_max` 永久 −10%（`broken_repair_max_loss_ratio`） | 化為多邊形碎片、永久消失 |
| 原著 | 未見原著依據（未查證） | **貼近原著**：原作有武器被打斷或碎掉的例子——第 1 集第 7 章打斷庫拉帝爾的雙手劍〔來源 S1、S2〕、莉茲貝特的劍被闡釋者砍斷、第 1 集最後暗之驅逐者碎掉〔來源 S9〕（二手資料）。但「耐久歸零的裝備一律碎裂」這條一般規則**查不到原文** |
| 優點 | 玩家不會因一次疏忽失去培養很久的武器（尤其 LA 武器、強化到高等的武器）；`−10%` 仍讓斷裂有代價；鐵匠修理多一個用途 | 最貼近原著，死亡遊戲的緊張感；讓耐久提示、保養、磨刀石、備用武器真的重要；Arms Blast 打斷敵人武器時，敵我規則一致 |
| 缺點 | 和原著中武器碎裂的描寫不同；斷裂的懲罰較輕，玩家可能不太在意耐久 | 一次失誤可能永久失去 LA 武器或劇情外的稀有裝備，挫折感大；樓層作者得考慮「武器碎掉後玩家還能不能繼續這一層」 |
| 對樓層的要求 | 鐵匠 NPC 要能處理「斷裂」狀態 | 低耐久提示要夠明顯；建議樓層附近有可取得的替代武器 |

常數表寫成 `durability.default_mode: "explore"` 與 `zero_policy_by_mode: { explore: broken_repairable, ironman: shatter }`；樓層或存檔用 `applyWear()` 的 `opts.mode` 指定模式，也可以用 `opts.zero_policy` 直接指定。`repairItem()` 處理鐵匠修理（費用與 −10%）；碎裂的物品不能修。損壞或碎裂的物品重量照算，但不提供任何加成；主手武器損壞時攻速和 STR 需求都當作空手。鐵人模式下，共用模組只把物品標成 `shattered: true`，**由樓層（或之後的背包系統）把碎片移出裝備與背包**。
**不會損壞的物品**：劇情信物、任務道具、鑰匙、劇情武器，以及消耗品和素材，都可以標 `indestructible: true`（#315 定案第 9 點），意思是沒有耐久、不會壞；這時不寫 `durability_max`，磨損與低耐久規則都不適用。`indestructible` 只管耐久；能不能賣、丟、拿去合成，由 `key_item: true`／存檔的 `key_items[]` 決定，不看這個欄位。**`durability_max` 一律照字面解讀**（1 就是碰一次就壞），不再用 0 或 1 代表無限耐久（既有檔案只發警告）；素材和消耗品沒有耐久，可以不寫這個欄位，或標 `indestructible: true`。

**修理**：鐵匠 NPC 修滿的費用 `base_price_col × 0.15 × 缺損比例`（例：碎潮曲刃 16,500 Col，修一半約 1,238 Col，約 Act II 的 3–7 晚旅館費）。野外可用磨刀石（`item_tags: ["whetstone"]`）一次回復 15%，但最高只能磨到 70%。

**Arms Blast（系統外技能）**：把「斬斷敵方武器耐久」落成可判定的規則。

1. 敵人的武器也有 `weight_kg` 與 `durability_max`（寫在生物資料，對接 [Issue #286](https://github.com/waterdolphinkiller/sao-100-floors/issues/286) 的共用生物庫）。
2. 你的攻擊**擊中敵方武器的判定體**，且同時滿足：發生在對方攻擊的有效幀內、距離對方命中前 **160 ms** 以內（與 The Seed 的 `just_parry_window_ms` 相同）、擊中點與刃面法線夾角 ≤ **15°**。考量網頁 3D 幀率不一，判定時再放寬 `angle_tolerance_deg`（10°，實測再調）。
   - 只對生物資料標成**可損壞**的敵方武器、或 Boss 的破武機制生效（`breakable_only: true`），避免玩家因誤觸過度受挫（定案）。
3. 一次成立扣對方武器 `120 × clamp(我方武器重 / 對方武器重, 0.5, 2.0)` 點。例：1.45 kg 的劍砍 3.0 kg 的巨斧，每次 60 點；一把 240 耐久的怪物武器要 4 次。
4. **一般攻擊和劍技都能觸發**（`normal_attacks_only: false`，定案）。原作第 1 集第 7 章，桐人就是用劍技〈音速衝擊（Sonic Leap）〉瞄準庫拉帝爾雙手劍的弱點把它打斷〔來源 S1〕；Arms Blast 在原作被稱為「系統外技能」，指攻擊武器的弱點把它破壞〔來源 S2〕（二手資料）。樓層如果想讓它更難，可以把 `normal_attacks_only` 設成 `true`。
5. 武器歸零的敵人進入「斷刃」狀態，由生物資料決定換成徒手招式或逃跑；Boss 可以標 `arms_blast_immune`，或把斷刃設計成階段轉換。玩家的武器同樣可能被會 Arms Blast 的敵人（或決鬥對手）打斷，這類敵人必須有可讀的前搖。

### 2.4 攻速（Attack Speed）

```text
AGI 加成     = 1 + 0.30 × AGI / (AGI + 150)        # 漸近 +30%，AGI 150 時 +15%
重量係數     = (1.2 / weight_kg) ^ 0.2              # 1.2 kg 為中性
STR 需求     = 武器的 str_required，沒寫就用 ceil(weight_kg × 6 × strata_act)（重量以整數公克、係數以千分之一計算，不受浮點誤差影響：1.6 kg、第五幕正好 48）
STR 不足係數 = 0.75 + 0.25 × STR / STR需求（STR 足夠時為 1）
攻速倍率 m   = clamp(AGI 加成 × 重量係數 × STR 不足係數 × 狀態倍率, 0.75, 1.30)
```

**介面**：攻速倍率 `m` 只縮放作者寫好的前搖與收招，其他時間一概不動：

```text
實際前搖 = pre_motion_ms / m
實際收招 = max(戰鬥規格的收招下限, post_motion_delay_ms / m + post_motion_add_ms)
一般攻擊冷卻 = cooldown / m
```

硬直、頓幀、前搖等時間窗本身怎麼定、動畫片段怎麼跟著加速，都不屬於角色數值，分別由戰鬥規格與角色動畫格式 RFC 決定；本提案只提供 `m` 和上面兩個縮放結果。收招下限目前沿用 `systems/combat/README.md` 的 0.4 秒（YAML 的 `post_motion_floor_ms`），戰鬥規格改了就跟著改。

**實際數值**（以參考實作計算）：

| 情境 | STR 需求 | 攻速倍率 | 垂直四方斬（220 / 620 ms）實際前搖／硬直 |
| :--- | ---: | ---: | :--- |
| Lv.1 起始，1.4 kg 鐵劍 | 9 | ×0.99 | — |
| F015 碎潮曲刃 1.35 kg，Lv.28 | 17 | ×1.05 | — |
| F021 加蘭銀紋短劍 1.05 kg，Lv.40 | 19 | ×1.12 | — |
| F080 星塵破風劍 1.45 kg，Lv.100 | 70 | ×1.11 | 198 / 558 ms |
| 同上，加上 F080「失溫低壓」 | 70 | ×1.11 | 198 / **708 ms**（+150 ms，與 F080 README 一致） |
| F080 零號配重錘 3.10 kg，Lv.100（STR 158） | 149 | ×0.95 | — |
| 同上，Lv.60（STR 98，未達需求） | 149 | ×0.85 | — |

### 2.5 體力（Stamina，SP）

CORE_MECHANICS §2 的標題已經寫了「體能系統」，驗收標準也要求「耐力管理」，但規格裡沒有體力規則。本提案補上。體力**一律在背景計算**，不論樓層有沒有顯示它；HUD 怎麼顯示不在本提案範圍。

```text
SP 上限 = min(180, 100 + 0.2 × AGI + 0.1 × STR) × 狀態倍率      # Lv.1 為 103，Lv.100 約 147
SP 回復 = 30 /秒 × 負重等級倍率 × 狀態倍率；任何消耗後停 0.8 秒才開始回復
```

**閃避與疾跑**（定案）：

- 三個動作 ID：`backstep`（沒有指定方向的閃避，一律往後撤）、`dodge`（有指定方向的閃避，往該方向閃出）、`sprint`（持續的疾跑）。三者可以由同一個鍵觸發（[RFC-0004](0004-unified-desktop-input.md) 的 `move.sprint`），按鍵怎麼配置以 [RFC-0004](0004-unified-desktop-input.md)（#317，鍵鼠操作統一提案）為準，本提案不綁按鍵。
- **閃避按下時扣一次體力；繼續按住就接成疾跑。**「閃避＋往前」本身就是疾跑的起步，這一下就是疾跑唯一的起步成本，不會重複扣，也不存在誤扣；之後依疾跑的規則扣。
- **非戰鬥時疾跑不扣體力**（照常回復），**戰鬥中疾跑每秒扣 8**、期間不回復。「是否在戰鬥中」由樓層程式判定後傳入參考模組（沒傳時當作戰鬥中）；常數是 `stamina.costs.sprint_per_s: 8` 與 `sprint_out_of_combat_per_s: 0`。

| | 定案：非戰鬥疾跑不扣 | 不採用：非戰鬥也照扣（8／秒） |
| :--- | :--- | :--- |
| 優點 | 跑圖順暢，大地圖探索不會被體力卡住；體力只在戰鬥中是需要管理的資源，玩家容易理解 | 規則只有一套，不需要判定「是否在戰鬥中」；負重與飢餓等狀態在探索時也有感覺（例如 F012 LA 披肩「探索移動的耐力消耗 −3%」才有意義）；逃跑與追擊不會因為切換戰鬥狀態而突然變便宜 |
| 缺點 | 需要可靠的「戰鬥中」判定，判定邊界可能被利用（例如脫戰後疾跑回滿）；F012 披肩的探索效果，可能要由層主重新考慮 | 長距離移動要走走停停，探索節奏變慢；大型樓層（沙海、高原）需要額外的移動手段（如 F021 的風帆沙橇） |

「非戰鬥也照扣」不採用（與 RFC-0004 對齊）；常數表的 `sprint_out_of_combat_per_s` 保留成可調的值，之後若要改，只要改這一個數字。

| 動作（動作 ID） | 消耗 | 備註 |
| :--- | ---: | :--- |
| 疾跑 `sprint`（戰鬥中） | 8 /秒 | 疾跑中不回復 |
| 疾跑 `sprint`（非戰鬥） | 0 | 照常回復 |
| 閃避 `dodge`（有指定方向） | 20 | 與 F056 demo 的空中衝刺消耗相同；按住接成疾跑時不另扣 |
| 後撤 `backstep`（沒有指定方向） | 12 | 位移較短，所以較便宜 |
| 跳躍 `jump` | 6 | |
| 一般攻擊 `attack` | 2 + 1.5 × 武器重 kg | 1.4 kg 劍 ≈ 4.1，3.1 kg 錘 ≈ 6.7 |
| 重擊 `heavy_attack`（蓄力或重型的一般攻擊） | 8 + 2.5 × 武器重 kg | 約 11–20：1.4 kg 劍 11.5、4.8 kg 重武器 20；略高於一般攻擊，和閃避 20 形成取捨（定案參考值，實測再調） |
| 劍技 `skill` | 6 + 3 × 段數 | 1 段 9、4 段 18、16 段 54 |
| 格擋 `guard`（每擋下一擊） | 6 + 120 × 原始傷害 / HP 上限 | 用盾 ×0.6；舉盾期間回復 ×0.3 |
| 精準彈反 `just_parry` | **回補 10** | 鼓勵技術而不是硬擋 |
| 攀爬 `climb`（陡壁、機關梯） | 4.5 /秒；靜止抓牆 1 /秒 | 選用動作（定案 4–5／秒，數字實測再調）；攀爬中不回復 |

以上消耗都再乘負重等級與狀態的 `sp_cost_mult`。

- **最後一點體力也能動**：只要 SP > 0，任何動作都能發動，即使消耗比剩下的多；動作完成後 SP 歸零並進入「力竭」。
- **力竭（exhausted）**：SP 歸零時觸發，至少 2 秒，且 SP 回到 30% 才解除；期間不能疾跑、閃避（含後撤）、發動劍技、攀爬，但一般攻擊（含重擊）與格擋照常，移速 ×0.8，回復延遲改為 1.6 秒。
- **攀爬中體力用完不會瞬死**（定案）：SP 歸零的**那一幀**，`staminaTick()` 就回傳 `climbing: false`（疾跑也回傳 `sprinting: false`），由樓層顯示握力警告，讓角色沿牆滑落。
- **破防（Guard Break）**：格擋時 SP 歸零，直接進入 1.1 秒全動作鎖定（數值沿用 The Seed `systems/CORE_MECHANICS_SPEC.md:58`）：移動、跳躍、攻擊、重擊、劍技、格擋、精準彈反、閃避、後撤、疾跑、攀爬、**道具與結晶**都鎖住，只有說話（`voice`）不鎖。`spend()` 回傳的 `guard_break: true` 是一次性事件，樓層在同一幀開始 `guard_break` 狀態，依常數表的 `duration_s` 計時（共用模組 README 附範例）；破防結束後若仍在力竭，照力竭的限制。
- 數字感覺：Lv.22（SP 112）（只帶一把劍、屬輕裝）在戰鬥中可以連續疾跑約 16 秒，或連續閃避 7 次（第 7 次進入力竭）；SP 回滿需要約 3.7 秒，力竭時還要先等 1.6 秒延遲（共約 5.3 秒）。

**和疲勞、飽食的關係**（CORE_MECHANICS §6.4）：飽食度 `satiety` 與休息度 `rest` 都是 0–100，以**遊戲內時間**下降（每小時 −12 與 −6；換算成現實時間時，跟隨各層 `environment.yaml` 的時間週期，對接 RFC-0002 的 `cycles`）。低於門檻時自動掛上對應的狀態（門檻累加）：

| 量表 | 門檻 | 狀態 | 效果 |
| :--- | :--- | :--- | :--- |
| 飽食 | < 30 | 飢餓 `hungry` | SP 回復 ×0.8 |
| 飽食 | < 10 | 極度飢餓 `starving` | 再加 SP 上限 ×0.85、SP 回復 ×0.85 |
| 休息 | < 30 | 睏倦 `drowsy` | 攻速 ×0.95（「反應變慢」） |
| 休息 | < 10 | 精神疲憊 `worn_out` | SP 上限 ×0.85、受異常狀態機率 ×1.25 |

料理以 `satiety_restore` 回復飽食，旅館過夜把 `rest` 回滿。這讓「吃一頓熱料理、找旅館過夜」真的影響戰鬥，而不是裝飾。

### 2.6 異常狀態（Status Effects as Data）

所有狀態都是同一種資料結構（詳見 `stats.schema.json` 的 `$defs/status_effect`）：持續時間、跳傷（以 HP 上限比例計）、疊加方式、數值修正（`modifiers`，與裝備共用同一組欄位）、鎖定的動作（`locks`）、解除方式（`cured_by` 道具標籤、`cleared_on` 事件）。

| ID | 名稱 | 持續 | 主要效果 | 解除 |
| :--- | :--- | ---: | :--- | :--- |
| `paralysis` | 麻痺 | 10 秒 | 鎖定移動、跳躍、攻擊、劍技、格擋與精準彈反、翻滾、**道具與結晶**（只有說話不鎖） | 防麻痺結晶／藥劑、時間到 |
| `poison` | 中毒 | 30 秒 | 每秒 −0.5% HP 上限 | 解毒結晶／藥劑 |
| `burn` | 灼傷 | 8 秒 | 每秒 −1%；**只能來自物理熱源**（焦油火、熾熱金屬、蒸汽） | 進水、連續翻滾 |
| `bleed` | 出血 | 20 秒 | 每秒 −0.4%，疾跑時加倍，最多疊 3 層 | 繃帶、解毒 |
| `blind` | 致盲 | 6 秒 | 視野半徑 3 m | 時間到 |
| `fear_stun` | 恐懼僵直 | 1.2 秒 | 鎖定移動、跳躍、疾跑與攻擊；格擋、精準彈反、道具、結晶照常；結束後 8 秒免疫 | 時間到 |
| `guard_break` | 破防 | 1.1 秒 | 鎖定說話以外的全部動作（含道具與結晶） | 時間到 |
| `exhausted` | 力竭 | 直到回復 | 見 §2.5 | SP 回到 30% |
| `hungry` 等 4 種 | 需求狀態 | 持續 | 見 §2.5 | 進食、睡眠 |

樓層自訂的狀態加上樓層前綴（例如 `f080_hypothermia`），只在該層生效，避免名稱衝突。麻痺時仍可說話、但不能使用結晶，所以 `voice` 不鎖、`crystal` 鎖住；目前沒有任何狀態鎖說話。鎖住格擋的狀態也一定鎖精準彈反（共用模組會自動補上）；任何鎖住移動的狀態下按住疾跑都不算疾跑、不扣 SP。「麻痺時只能慢慢動慣用手、勉強能說話」有二手資料支持（Progressive 第 1 集〔來源 S10〕）；「麻痺時不能用結晶」是本提案的設計，查不到原作依據。

### 2.7 機器可讀格式

新增兩個檔案（完整內容附在本 PR）：

- `systems/stats/stats.schema.json`（JSON Schema 2020-12）：頂層驗證全塔常數表；`$defs` 另外提供 `item_stats`（給物品 frontmatter 用）、`character_stats`（存檔輸入）、`derived_stats`（計算結果，不存檔）、`status_effect`、`save_extension`（給 `save-schema.json` 用）。
- `systems/stats/stats-rules.yaml`：上面所有數字。以 `schema: "sao-100-floors/stats-rules/v1"` 標示格式，比照 The Seed `kernel/combat-physics.schema.yaml` 的 `schema: "the-seed/combat-physics/v1"` 寫法。

範例（節錄）：

```yaml
schema: "sao-100-floors/stats-rules/v1"
version: "0.2.0"
magic_allowed: false
attributes: { stats: ["str", "agi"], base_str: 10, base_agi: 10, str_per_level: 1.5, agi_per_level: 1.5, seed_vit_mapping: "none", level_cap: 135 }
carry: { base_kg: 20, per_str_kg: 0.15, min_kg: 1 }
base_speed: { walk_m_s: 2.0, run_m_s: 4.5, sprint_m_s: 6.5 }   # 選填的參考基準（定案）
dodge_iframe: { base_s: 0.30, min_s: 0.20 }
attack_speed: { agi_max_bonus: 0.30, agi_half: 150, weight_ref_kg: 1.2, weight_exp: 0.2,
                str_req_per_kg_per_act: 6, under_str_floor: 0.75, min: 0.75, max: 1.30, post_motion_floor_ms: 400 }
stamina:
  base: 100
  per_agi: 0.2
  per_str: 0.1
  max: 180
  regen_per_s: 30
  costs: { sprint_per_s: 8, sprint_out_of_combat_per_s: 0, dodge: 20, heavy_attack_base: 8, heavy_attack_per_kg: 2.5,
           skill_base: 6, skill_per_hit: 3, guard_base: 6, guard_dmg_scale: 120, just_parry_refund: 10, climb_per_s: 4.5, climb_hold_per_s: 1 }
durability:
  default_mode: "explore"
  zero_policy_by_mode: { explore: "broken_repairable", ironman: "shatter" }
enhance: { level_cap: 10, level_cap_special: 15 }
status_effects:
  - id: "f080_hypothermia"
    name_zh: "失溫低壓"
    kind: "environment"
    origin_floor: 80
    duration_s: null
    modifiers: { sp_regen_mult: 0.65, post_motion_add_ms: 150 }
```

**物品 frontmatter**：現有的 `weight_kg`、`durability_max` 不變，另外可以選填：

```yaml
weapon_class: "one_handed_sword"   # 12 大類的機器 ID；sub_category 仍是自由文字
rarity: "Rare"                    # 範本既有欄位；只給 enhance_slots 的建議區間（定案，見 §5 第 8 點）
enhance_slots: 8                   # 範本既有欄位；可強化的嘗試次數（成功失敗都算一次），不設預設值；任何稀有度都可以填 0
atk: 120                           # 預留欄位，數字僅示意：尺度與算法由傷害 RFC 決定
indestructible: false              # true＝任務道具、鑰匙、劇情武器，此時不寫 durability_max
damage_type: "slash"               # slash | thrust | blunt
str_required: 70                   # 不寫就用預設公式
balance: "center"                  # front | center | rear
floor_modifiers:                   # 只給該層程式讀的數字，共用模組原樣傳遞
  x_f080: { cold_accum_mult: 0.5 }
```

另外統一：**`durability_max` 照字面解讀，0 和 1 都不代表無限耐久**；不會壞的物品用 `indestructible: true`（只管耐久），素材和消耗品也可以直接不寫 `durability_max`。schema 會把 `durability_max: 0`，以及同時寫 `indestructible` 和 `durability_max` 的物品判為不符；CI 只發警告、不擋。

**存檔**：`save-schema.json` 的 `player` 沒有設 `additionalProperties: false`，所以下列選填欄位加進去，v1.0 的存檔仍然有效；體力是瞬間值，不存檔。

```json
"player": {
  "needs": { "satiety": 62, "rest": 40 },
  "status_effects": [{ "id": "f080_hypothermia", "remaining_s": null }]
}
```

**與 RFC-0002 的關係**：RFC-0002（PR #140）的開放問題 5 問到戰鬥與 HP 曲線要不要進守門流程。本提案的公式是**確定性的純函式**，同一份 YAML 可以同時給 Cardinal 服務與 3D 客戶端；守門程式至少可以檢查存檔的等級與屬性範圍。資料寫法沿用 RFC-0002 的方向：選填欄位、YAML 給人寫、JSON Schema 給機器驗。

### 2.8 參考實作（`docs/shared/stats/`）

沒有相依套件的 ES module。常數只寫在 `systems/stats/stats-rules.yaml`；`scripts/build_stats_rules.py` 先用 schema 驗證，再產生 `docs/shared/stats/stats-rules.json` 給程式讀，JSON 裡記著 YAML 的雜湊，CI 與 Node 測試都會檢查兩者是否同步。

| 檔案 | 內容 |
| :--- | :--- |
| `stats-core.js` | 下表的函式 |
| `legacy.js` | `fromLegacy()`：既有樓層保留自己的數字、逐步接入（見 §3） |
| `stats-rules.json` | 自動產生，不手改 |
| `tests/*.test.mjs` | `node:test` 測試 |
| `README.md` | 各層怎麼接 |

`stats-core.js` 的函式：

| 函式 | 用途 |
| :--- | :--- |
| `hpMax(level)` | CORE_MECHANICS 的 HP 公式 |
| `deriveStats({ level, gear, statuses, needs }, rules)` | 算出 HP 上限、負重與負重等級、移速、閃避無敵秒數、SP 上限與回復、消耗倍率、攻速倍率、武器 STR 需求、被鎖定的動作 |
| `moveSpeed(mode, derived, rules, { terrain_mult, base })` | 移動速度（m/s）：`base_speed` × `move_mult` × 地形係數；疾跑被鎖住時退回跑步 |
| `actionCost(action, derived, rules, ctx)` | 單一動作的 SP 消耗；只收一次性動作（`SPEND_ACTIONS`：攻擊、重擊、劍技、格擋、精準彈反、閃避、後撤、跳躍），其他 ID 直接報錯，SP 不會變成 NaN |
| `explainAction(state, action, derived, rules, ctx)`、`canAct(…)` | 判斷某個動作現在能不能做：拒絕原因（被鎖、力竭、沒有 SP）、消耗、做完剩多少 SP、會不會破防；收全部 14 種動作 ID，HUD 和 `spend()` 用同一套判定。回答「現在能不能開始」：SP 為 0 時和接著 `spend()`／`staminaTick()` 的結果一致（開啟力竭時 SP 0 一律當作力竭，包含讀檔等還沒標記的狀態；關閉力竭的舊模式下，疾跑和攀爬在 0 SP 照舊可以）；持續動作在這一幀把剩下的 SP 用完時，以 `staminaTick()` 回傳的結果為準。只有力竭擋住時回 `exhausted`，負重或其他狀態也鎖住時回 `locked`，`locked_by` 列出全部來源（含力竭）；能不能做只看 `locks`。負重量、負傷害、非正整數段數、不合理的疾跑費率或溢位的每秒消耗直接報錯，不會變成回補 |
| `spend(state, action, derived, rules, ctx)` | 扣體力，處理力竭與破防，回傳新狀態；只收一次性動作 |
| `staminaTick(state, dt, { sprinting, guarding, in_combat, climbing }, derived, rules)` | 每幀更新體力；非戰鬥疾跑的消耗讀 `sprint_out_of_combat_per_s`（常數表沒有這個值時直接報錯）；攀爬時扣 `climb_per_s`／`climb_hold_per_s`，不能攀爬時回傳 `climbing: false`；回傳的 `climbing`／`sprinting` 是這一幀結算後實際允許的動作；`dt` 必須是 ≥ 0 的有限秒數，否則報錯 |
| `skillTiming(skill, derived, rules)` | 攻速倍率介面：作者寫的前搖與收招 → 縮放後的時間 |
| `zeroPolicy(rules, { mode, zero_policy })` | 耐久歸零時的處理：探索模式（預設）可修、鐵人模式碎裂 |
| `applyWear(item, event, rules, { mode, zero_policy })`、`damageMultFromDurability(item, rules)` | 耐久磨損與低耐久傷害倍率（`indestructible` 物品不磨損，倍率恆為 1） |
| `repairItem(item, rules)` | 鐵匠修滿：回傳修好的物品與費用；損壞過的物品耐久上限永久 −10%，碎裂的不能修 |
| `armsBlastWear(hit, rules)` | Arms Blast 判定與扣耐久量 |

所有函式都**不修改輸入**、不碰畫面，所以可以用 Node 直接測試，也可以放進 Cardinal 服務或 Web Worker。本提案附上 `node:test` 測試（`docs/shared/stats/tests/`），涵蓋 `deriveStats`、`spend`、`explainAction`（schema 的每個動作 ID 都測）、`staminaTick`（含攀爬與體力耗盡那一幀）、破防計時（0、1.09 秒、剛解除）、損壞武器（損壞、碎裂、修好）、`applyWear` 與 `repairItem`（含兩種遊戲模式、不會損壞的物品）、§2.2–§2.5 表格中的數字、YAML 與 JSON 是否同步，以及三個舊樓層的轉接；另有 Python 測試檢查建置腳本。執行方式見 `docs/shared/stats/README.md`。

<details>
<summary>參考實作節錄：<code>deriveStats</code>（簡化，省略部分輸出欄位）與 <code>staminaTick</code>（和正式模組逐字相同，測試會檢查）</summary>

```js
export const hpMax = (L) => Math.round(342 + (L - 1) * 128.356 + Math.pow(L - 1, 1.52) * 5.8);   // CORE_MECHANICS §2（#444）
// 重量換成整數公克，半公克進位。直接以 kg 比較半公克邊界，避免乘法造成誤判。
const grams = (kg) => {
  const scaled = kg * 1000;
  const whole = Math.floor(scaled);
  if (!Number.isFinite(scaled) || Math.abs(whole) >= 2 ** 52) return Math.round(scaled);
  return kg >= (whole + 0.5) / 1000 ? whole + 1 : whole;
};
const MIN_DIVISOR_KG = 0.001;                  // 當分母的重量至少 1 g，0 kg 武器不會除以零

export function deriveStats(input, rules) {
  if ('str' in input || 'agi' in input) throw new Error('沒有自由配點（#444）');
  const { level, gear = [], statuses = [], needs } = input;
  const R = rules, A = R.attack_speed, S = R.stamina;
  const ids = [...statuses, ...needStatuses(needs, R)];
  const fx = ids.map((id) => R.status_effects.find((e) => e.id === id)).filter(Boolean);
  const working = gear.filter((g) => !g.broken && !g.shattered);   // 損壞／碎裂的裝備不給加成，重量照算
  const mods = [...working.map((g) => g.modifiers || {}), ...fx.map((e) => e.modifiers || {})];
  const mul = (k) => mods.reduce((m, o) => m * (o[k] ?? 1), 1);
  const add = (k) => mods.reduce((s, o) => s + (o[k] ?? 0), 0);

  const B = R.attributes;                                   // 升級自動成長（#444），沒有自由配點
  // 合計後的數值在算出的地方就夾限：裝備、狀態、損壞怎麼組合都不會出現負 HP、負上限或會回補的消耗倍率
  // STR／AGI 加成以千分之一點、carry_kg 以公克換成整數再加總，裝備順序不會改變合計
  const addFixed = (k, per) => mods.reduce((s, o) => {
    const x = o[k] ?? 0, scaled = x * per, whole = Math.floor(scaled);
    // 在原單位比較半值，避免乘法先將接近半值的數字進位。
    if (!Number.isFinite(scaled) || Math.abs(whole) >= 2 ** 52) return s + Math.round(scaled);
    return s + (x >= (whole + 0.5) / per ? whole + 1 : whole);
  }, 0);
  const strMilli = Math.max(0, (B.base_str + Math.floor(B.str_per_level * (level - 1))) * 1000 + addFixed('str', 1000));
  const STR = strMilli / 1000;
  const AGI = Math.max(0, (B.base_agi + Math.floor(B.agi_per_level * (level - 1))) * 1000 + addFixed('agi', 1000)) / 1000;
  // 重量用整數公克加總，與排列順序無關；分界比較精確（正好 90% 算 heavy）
  const capG = Math.max(Math.ceil(R.carry.min_kg * 1000 - 1e-9), 1,
    Math.floor(((grams(R.carry.base_kg) + addFixed('carry_kg', 1000)) * 1000 + grams(R.carry.per_str_kg) * strMilli + 500) / 1000));   // 毫克整數，四捨五入一次；上限再低也不會解除超重
  const loadG = gear.reduce((s, g) => s + grams(Math.max(0, g.weight_kg || 0)) * (g.qty || 1), 0);
  const tier = R.load_tiers.find((t) => loadG <= t.max_ratio * capG + 1e-6) || R.load_tiers.at(-1);
  const capacity = capG / 1000, load = loadG / 1000;

  const weapon = working.find((g) => g.slot === 'main_hand');      // 損壞的主手武器當作空手
  let atk = 1 + A.agi_max_bonus * AGI / (AGI + A.agi_half);
  if (weapon) {
    atk *= Math.pow(A.weight_ref_kg / Math.max(MIN_DIVISOR_KG, weapon.weight_kg || 0), A.weight_exp);   // 0 kg 當 1 g
    const req = strRequired(weapon, R);
    if (STR < req) atk *= A.under_str_floor + (1 - A.under_str_floor) * (STR / req);
  }
  atk = clamp(atk * mul('attack_speed_mult'), A.min, A.max);

  return {
    hp_max: Math.max(1, Math.round(hpMax(level) + add('hp_max_add'))),   // 整數、至少 1
    carry_capacity_kg: capacity, load_kg: load, load_tier: tier.id,
    move_mult: Math.max(0, tier.move_mult * mul('move_mult')),
    sp_max: Math.max(1, Math.round(Math.min(S.max, S.base + S.per_agi * AGI + S.per_str * STR) * mul('sp_max_mult'))),
    sp_regen_per_s: Math.max(0, S.regen_per_s * tier.sp_regen_mult * mul('sp_regen_mult')),
    sp_cost_mult: Math.max(0, tier.sp_cost_mult * mul('sp_cost_mult')),   // 消耗不會變成回補
    attack_speed_mult: atk,
    post_motion_add_ms: add('post_motion_add_ms'),
    locks: [...new Set([...(tier.locks || []), ...fx.flatMap((e) => e.locks || [])])],
    // …其餘欄位見完整檔案
  };
}

// a hand-built d must still carry the fields every check reads
function checkDerived(d, fn) {
  if (!d || !Array.isArray(d.locks)) throw new Error(`${fn}: d.locks is missing (pass the result of deriveStats())`);
}

// With exhaustion on, SP 0 always means exhausted. A state that says SP 0 but not exhausted (new character, a loaded
// save, SP set from outside) is treated as if it had just run out, the same way in explainAction() and staminaTick().
function syncExhaustion(state, rules) {
  const S = rules.stamina;
  if (S.exhaustion === false || state.exhausted || !(state.sp <= 0)) return state;
  return { ...state, exhausted: true, exhausted_t: S.exhausted_s, delay: S.exhausted_regen_delay_s };
}

// The one place a sprint rate is read, for explainAction() and staminaTick() alike: it must be a finite number >= 0.
// An override that is not used (out-of-combat rate while in combat) is ignored.
function sprintRate(input, rules) {
  const inCombat = input.in_combat ?? true;
  const r = inCombat ? rules.stamina.costs.sprint_per_s
    : input.sprint_out_of_combat_per_s ?? rules.stamina.costs.sprint_out_of_combat_per_s;
  if (r == null) throw new Error('staminaTick: sprint_out_of_combat_per_s is not set (#315: 0 = free)');
  if (!(Number.isFinite(r) && r >= 0)) {
    throw new Error(`sprint rate ${inCombat ? 'sprint_per_s' : 'sprint_out_of_combat_per_s'} = ${r} (must be a finite number >= 0)`);
  }
  return r;
}

// SP per second for sprint or climb, after sp_cost_mult; the same check for explainAction() and staminaTick().
// rate is the rules (or override) value, per_s what is actually drained; both must be finite.
function continuousCost(kind, input, d, rules) {
  const C = rules.stamina.costs;
  const rate = kind === 'climb' ? (input.climbing === 'hold' ? C.climb_hold_per_s : C.climb_per_s) : sprintRate(input, rules);
  const per_s = rate * d.sp_cost_mult;
  if (!Number.isFinite(per_s)) throw new Error(`${kind} cost per second = ${rate} x sp_cost_mult ${d.sp_cost_mult} is not a finite number`);
  return { rate, per_s };
}

// called every frame; input = { sprinting, guarding, in_combat (default true), climbing: 'move' | 'hold' }
// Climbing drains SP and stops regen. When climbing is not possible (exhausted or locked) the result has
// climbing: false: the floor then shows the grip warning and lets the character slide down (never instant death).
export function staminaTick(state, dt, input, d, rules) {
  checkDerived(d, 'staminaTick');
  const S = rules.stamina;
  let { sp, delay, exhausted, exhausted_t } = syncExhaustion(state, rules);
  if (!Number.isFinite(sp)) throw new Error('staminaTick: state.sp is not a finite number');
  // dt = 0 is allowed (paused frame). Large dt is not capped: capping after a tab switch is the floor loop's choice.
  if (!(Number.isFinite(dt) && dt >= 0)) throw new Error(`staminaTick: dt = ${dt} (must be a finite number of seconds >= 0)`);
  // validated whenever held, even when blocked this frame, so preview and tick reject the same input
  const sprintCost = input.sprinting ? continuousCost('sprint', input, d, rules) : null;
  const climbCost = input.climbing ? continuousCost('climb', input, d, rules) : null;
  const climbing = input.climbing && !exhausted && !d.locks.includes('climb') ? input.climbing : false;
  // standing still (anything that locks move, e.g. fear_stun) is not sprinting and costs no SP
  const sprinting = !climbing && input.sprinting && !exhausted && !d.locks.includes('sprint') && !d.locks.includes('move');
  const cost = climbing ? climbCost : sprinting ? sprintCost : null;
  if (cost && cost.rate > 0) { sp -= cost.per_s * dt; delay = S.regen_delay_s; }
  else if (delay > 0) delay = Math.max(0, delay - dt);
  else sp += d.sp_regen_per_s * (input.guarding ? S.costs.guard_hold_regen_mult : 1) * dt;
  sp = clamp(sp, 0, d.sp_max);
  if (!Number.isFinite(sp)) throw new Error('staminaTick: SP came out non-finite (check d.sp_max, d.sp_regen_per_s, d.sp_cost_mult)');
  if (sp <= 0 && !exhausted && S.exhaustion !== false) { exhausted = true; exhausted_t = S.exhausted_s; delay = S.exhausted_regen_delay_s; }
  if (exhausted) {
    exhausted_t = Math.max(0, exhausted_t - dt);
    if (exhausted_t === 0 && sp >= S.exhausted_recover_ratio * d.sp_max) exhausted = false;
  }
  // report what is actually allowed after this frame: the frame that empties SP already stops climbing and sprinting
  // (with exhaustion: false nothing changes, as before)
  return { ...state, sp, delay, exhausted, exhausted_t,
           sprinting: sprinting && !exhausted, climbing: exhausted ? false : climbing, guard_break: false };
}
```

</details>

**樓層怎麼接**：

1. 載入時 `import` 共用模組與 `stats-rules.json`。
2. 玩家換裝、吃東西、狀態增減時呼叫一次 `deriveStats()`（不需要每幀算）。
3. 每幀呼叫 `staminaTick()`；按下動作時先 `spend()`，回傳 `ok: false` 就不播動畫。HUD 要顯示能不能做、還差多少時用 `explainAction()`。破防和其他有持續時間的狀態由樓層依 `duration_s` 計時。
4. 劍技開始時用 `skillTiming()` 取得縮放後的前搖與收招時間。
5. 命中、格擋、被打時呼叫 `applyWear()`；樓層自己的環境倍率（鹽霧、沙塵）用 `env_mult` 傳入。
6. 樓層特有的量表（寒害值、潮位）留在樓層程式，觸發時把對應狀態 ID 加進 `statuses` 即可。

### 2.9 先行試點：第 21 層與第 80 層

兩層都由本提案作者負責，會先接上共用模組，驗證規則在兩種極端環境下都說得通。**兩層的既有數字都不改**，只是改由共用模組計算。

**第 80 層（高空低溫，Act VIII，Lv.94–108）**

- **寒害值**：720 點量表與累計速率留在樓層程式（`floors/floor-080/README.md:24`）。滿 720 時加上 `f080_hypothermia`，效果直接寫成資料：SP 回復 ×0.65、劍技收招 +150 ms。以 Lv.100 計算，垂直四方斬的硬直從 558 ms 變成 708 ms；若同時飢餓，SP 回復從 30/秒降到 15.6/秒。
- **防風斗篷**：一般斗篷 `floor_modifiers.x_f080.cold_accum_mult: 0.5`、稀有披風《平流層織紋》0.25、熱香料湯給 20 分鐘的 `f080_spice_warmth`（同樣 0.5）、抗低壓藥劑 0。倍率相乘的規則照 README，由樓層程式讀這些欄位。斗篷本身也有 `weight_kg`，會算進負重。
- **高空切風**：外殼棧道 18–26 m/s 的側風推力，樓層可用 `風力 / (體重 + load_kg)` 計算——重裝角色站得穩、輕裝 AGI 角色容易被吹偏，負重第一次有了「好處」。
- **兩把 LA 武器**：星塵破風劍（1.45 kg、1180 耐久）STR 需求 70，Lv.100 攻速 ×1.11；零號配重錘（3.10 kg、1120 耐久）STR 需求 149，Lv.100（STR 158）也只有 ×0.95，等級不夠時更慢（Lv.60 為 ×0.85）。

**第 21 層（高原冷沙海，Act III，Lv.34–48）**

- **錯步潛行**（三短一停、輕重交替）：沙下震動強度由樓層程式用 `體重 + load_kg` 與 `load_tier` 計算（建議 light ×0.6、medium ×1.0、heavy ×1.5、overloaded ×2.0），對應「重裝整齊行軍＝共振招死」。錯步期間鎖定 `sprint`，「停」的那一拍照常回復 SP。
- **鬆沙禁用重型劍技**：README 規定鬆沙上不能用 0.65 秒硬直的重型劍技。建議樓層判斷**原始**幀數據的 `post_motion_delay_ms ≥ 650`，不看 AGI 加速後的時間，讓文件上的規則永遠成立。
- **上緊打樁機發條**（2 人推絞盤約 8 秒，`floors/floor-021/boss.md:33`）：做成持續動作，每人每秒消耗 5 SP（8 秒共 40），期間不回復；力竭時進度暫停。時間維持 8 秒，不受 STR 影響，保留 Boss 戰的節奏設計。
- **風帆沙橇**：加速度用 `帆力 / (沙橇重 + 體重 + load_kg)`；收放帆每秒 4 SP；跳島下橇算一次 `dodge`。`over_cap` 的角色不能上橇。
- **加蘭銀紋短劍**（1.05 kg、620 耐久）：STR 需求 19；Lv.40 攻速 ×1.12，匕首的定位因此有了數字。

## 3. 影響範圍（Impact）

- **不破壞任何東西**：沒有採用的樓層與 demo 照舊；新欄位全部選填；HP、EXP、升級成長與硬直下限都照 #444 合併後的 CORE_MECHANICS，本 PR 不另外改。
- **本 PR 一起改的規格文字**（定案第 8 點，只改說明、不改數字或結構）：`systems/items/WEAPONS_AND_GEAR_SPEC.md` 的強化上限（一般 +10，特殊成品最多 +15）；`systems/save-schema.json` 的 `enhance_level` 加上說明。
- **其他文件修改**（另送 PR）：
  - `systems/CORE_MECHANICS_SPEC.md` §2 補上體力一小節並連到 `stats-rules.yaml`；§1 註明 VIT 對映為 none。
  - `systems/items/WEAPONS_AND_GEAR_SPEC.md` 補選填欄位 `weapon_class`、`damage_type`、`str_required`、`balance`、`indestructible`，以及預留的 `atk`；`durability_max` 改為只對裝備必填，並註明「0 和 1 不代表無限耐久」。
  - 現有物品中寫 `durability_max: 0` 或 `1` 的素材、消耗品、任務道具：驗證程式先只發警告，要不要改成「不寫」或 `indestructible: true`，由各層作者決定（2026-12-16 試跑：9 層 21 件，寫 0 的 12 件、寫 1 的 9 件，全部是素材或消耗品；裝備都有真實耐久）。
  - `systems/combat/README.md` 的異常狀態表連到資料定義。
  - `systems/save-schema.json` 加入 `$defs/save_extension` 的三個選填欄位（存檔 v1.1 的遷移在 #386 討論，目前沒有包含這三個欄位；之後另外提）。
- **物品檢查**（隨本 PR）：新增的 `scripts/validate_item_stats.py` 用 `$defs/item_stats` 檢查物品 frontmatter，只發警告（呼應 RFC-0002 要 CI 真正解析 YAML 的建議）；不改 `validate_floors.py`。
- **CI**（隨本 PR）：`validate.yml` 新增 `stats` 工作，比照 `creatures` 安裝 `systems/stats/requirements.txt`，執行 `build_stats_rules.py --check`、建置腳本的 Python 測試與 `node --test`。
- **現有 demo 的遷移**（各層自願）：

| Demo | 對應方式 |
| :--- | :--- |
| F001 | `fromLegacy(rules, { hp_max: 1000 })`：HP 維持 1000，其他照共用規則；之後刪掉這一欄就改用 `hpMax(level)` |
| F015 | `fromLegacy` 的 `durability: { low_ratio: 0.25, low_damage_mult: 0.72, min_ratio: 0.05, percent_decimals: 1 }`，加上 `percentToItem`／`wearPercent`／`itemToPercent`，百分比與傷害倍率都和現在相同；之後可以改成 `durability / durability_max` 與共用的 0.75 |
| F056 | `LEGACY_PROFILES.floor056`：上限 100、空中衝刺 20、回復 38／7、延遲 0.82 秒、落地立刻回復、沒有力竭，逐幀與現在相同；之後可以逐項刪掉改用共用規則 |
| 其他 | 不用動 |

三個轉接都有測試：測試裡重寫一份舊程式的邏輯，確認轉接後的結果相同。所以既有樓層可以先接上共用模組、**完全不改數字**，再一項一項換成共用規則。

- **The Seed**：The Seed 倉庫目前沒有計算角色數值的模組（依 2026-12-15 的內容），本提案不改 The Seed。等本倉庫試行穩定後，可以把 `stats-rules` 的格式提回 The Seed，作為世界包可覆寫的預設值。

## 4. 替代方案（Alternatives Considered）

1. **直接採用 The Seed 的 STR／AGI／VIT 與公式**：數字現成，但違反本倉庫 CORE_MECHANICS 的「只有 STR／AGI」設定（原著是否只有這兩項屬性：**未查證**），也會改掉本倉庫的 HP 曲線（Lv.100 從 20,373 變 25,113 起跳，再加 14 × VIT），所有樓層的 Boss 血量與任務獎勵都要重算。不採用；改為宣告 VIT 對映 none。
2. **完全不做體力**（原著是否有體力條：**未查證**）：可能最貼近原作，但驗收標準要求耐力管理，F012、F080 也已經在用。採用的做法：體力一律在背景計算，要不要畫成 HUD 條不在本提案範圍。
3. **維持各層自行實作**：零成本，但存檔無法跨層，F012 的「−3%」和 F080 的「−35%」也無從比較。
4. **AGI 線性加攻速**：簡單，但 Lv.135 純 AGI 會超過 +60%，必須硬切；漸近公式加上下限更平滑。
5. **把重量直接換算成硬直秒數**（重一公斤加 0.1 秒）：直覺，但會讓作者寫好的劍技幀數據失真；改成只縮放前搖與收招，系統輔助段不動。
6. **先做 kernel 版本**：The Seed 還沒有數值模組，先在世界包內試行，再往上提，風險較小。

## 5. 討論結果（2026-12-16 維護者定案）

#315 的開放討論點已由維護者在 [2026-12-16 的留言](https://github.com/waterdolphinkiller/sao-100-floors/issues/315#issuecomment-7774541346) 定案，原則是「核心公式定案、其餘透過 `stats-rules.yaml` 可組態、不破壞既有樓層」。本版照下表修改；標「實測再調」的數字只要改 YAML。

| # | 題目 | 定案 | 本 PR 的對應 |
| :--- | :--- | :--- | :--- |
| 1 | 原則 | 保留 `HP_Max(Lv)`、`EXP_to_Next(Lv)` 與每級 3 點（只有 STR／AGI，無 VIT／INT／MP）。**之後 #444 合併**，CORE_MECHANICS 改成升級時 HP、STR、AGI 自動成長、技能槽隨等級增加（CORE §1 引第 1 卷）；沒有自由配點（#444 的本專案規則；原作說法見 §2.1），HP 公式也換了錨點 | 跟著 #444：`attributes.str_per_level`／`agi_per_level`（每級各 1.5，本專案設計、實測再調）、`hpMax()` 用新公式；EXP 公式不變（§2.1） |
| 2 | 耐久歸零 | 依遊戲模式：探索模式（預設）損壞失效、可修，每次修理耐久上限永久 −10%；鐵人模式直接碎裂 | `durability.default_mode`、`zero_policy_by_mode`；`zeroPolicy()`、`repairItem()`（§2.3） |
| 3 | 重擊體力 | 獨立動作 `heavy_attack`，`8 + 2.5 × 武器重`（約 11–20） | `costs.heavy_attack_base`、`heavy_attack_per_kg`（§2.5，實測再調） |
| 4 | 攀爬體力 | 選用動作 `climb`，攀爬時約 4–5 SP/s，靜止抓牆低耗；SP 歸零不瞬死，握力警告並沿牆滑落 | `costs.climb_per_s` 4.5、`climb_hold_per_s` 1；`staminaTick()` 的 `climbing`；力竭鎖住 `climb`（§2.5，實測再調） |
| 5 | HP 錨點 | 公式不動；只把 CORE_MECHANICS 的文字說明依查到的出處補成更精確的註記 | #444 已直接改寫 CORE_MECHANICS 的 HP 註記與公式，本 PR 不再改這個檔案；`hpMax()` 跟著新公式（出處見下面） |
| 6 | 負重與無敵幀 | 輕裝略增、超載禁用閃避；一般重裝維持 0.20–0.33 秒 | `dodge_iframe`（0.30 秒，最少 0.20；實測再調）、輕裝 ×1.10、超載鎖住 `dodge`／`backstep`；`deriveStats()` 輸出 `iframe_s`（§2.2） |
| 7 | Arms Blast | 一般攻擊與劍技都能觸發；提供角度寬容度；只作用於可損壞的敵方武器或特定 Boss 的破武機制 | `angle_tolerance_deg` 10（實測再調）、`breakable_only: true`（§2.3） |
| 8 | 強化上限與稀有度 | 一般裝備上限 `+10`；`save-schema.json` 的 0–15 保留給極少數傳說／特殊成品；稀有度只給 `enhance_slots` 建議區間，不強制改寫既有物品，可填 0 | `enhance.level_cap` 10、`level_cap_special` 15、`slots_guide`（目前物品的現況，只供參考）；`WEAPONS_AND_GEAR_SPEC.md`、`save-schema.json` 的說明 |
| 9 | 耐久 0／1 與 `indestructible` | 新增 `indestructible: true`（劇情信物、消耗品與素材都可用）；現存寫 0 或 1 的檔案只發警告、不擋 CI | schema 的 `indestructible`（只管耐久，不管能不能賣、丟、合成）；`validate_item_stats.py` 只發警告 |
| 10 | 疾跑體力 | 非戰鬥不扣、戰鬥中每秒 8（與 RFC-0004 對齊） | `sprint_per_s` 8、`sprint_out_of_combat_per_s` 0（§2.5） |
| 11 | 基準移動速度 | 參考基準 走路 2.0／跑步 4.5／疾跑 6.5 m/s；實際 = 基準 × `move_mult` × 地形係數；既有 demo 向後相容 | 選填的 `base_speed`、`moveSpeed()`（§2.2） |

**第 5 點的出處**（#444 合併後的 CORE_MECHANICS §2 以此為準；新公式在 Lv.1 = 342、Lv.75 ≈ 13,864、Lv.78 = 14,500、Lv.100 ≈ 19,312）：

- `14,500 HP` 是第 2 卷〈黑之劍士〉中**桐人個人**的數值，當時是 **Lv.78**，不是第 74 層前線的平均。依據：#444 合併後的 CORE_MECHANICS §2 錨點與 #444 引用的第 2 卷原文〔來源 S14〕，以及 HentaiP 在 #315 的留言（2026-12-17）〔來源 S15〕：第 2 卷裡桐人直接說自己 Lv.78、HP 14,500。我方沒有對照原書；二手資料另有 Lv.74 的說法〔來源 S4〕，以 #444 的版本為準。
- Lv.1 `342/342` 出自第 1 卷（#444 的引文〔來源 S14〕；我方未對照原書）；動畫第 1 集是 250〔來源 S16〕，小說和動畫可能不同。升級時 HP、筋力、敏捷力會上升、技能槽隨等級增加，同樣依 #444 引的第 1 卷〔來源 S14〕；「沒有自由配點」是 #444 的本專案規則，二手資料另有每級 3 點、由玩家分配的說法〔來源 S13〕。
- 第 2 卷的事件發生在第 35、47 層（2024 年 2 月），當時前線約在第 55 層〔來源 S5、S12〕，而且桐人等級遠高於一般攻略組，所以用他一個人的等級推不出各層的平均等級。
- 原著是否有等級上限、或「安全等級＝樓層＋10」之類的明文：**未查證**（只在粉絲 Wiki 看到〔來源 S8〕）。

**動作 ID**：本提案用 `sprint`、`dodge`（有指定方向）、`backstep`（沒有指定方向）、`jump`、`attack`、`heavy_attack`、`skill`、`guard`、`just_parry`、`climb`、`item`、`crystal`、`voice`。按鍵怎麼對應到這些動作由 [RFC-0004](0004-unified-desktop-input.md) 決定；RFC-0004 用的 `backstep`、`dodge`、`sprint` 與本提案一致，攀爬中鬆手是 RFC-0004 的 `move.drop`。

**還會再調的**：重擊、攀爬、閃避無敵時間（0.30 秒與重裝 0.24 秒是本提案推算的值）、Arms Blast 角度寬容度與 `slots_guide` 的數字，都等試玩結果再改 YAML；改數字不需要新的 RFC。

## 參考來源

本 RFC 引用原著的地方都標了〔來源 Sn〕；沒有來源的，標為「未查證」。原著相關的來源是二手資料（粉絲 Wiki、問答網站），以及 #444 引用的原文與 #315 的留言；我方都還沒對照原書；fandom 頁面依原作查證報告（2026-12-15）讀取的內容整理。

- S1 SAO fandom Wiki〈Kuradeel〉：決鬥時桐人用〈Sonic Leap〉瞄準對方武器的弱點把劍打斷（標第 1 集第 7 章）。https://swordartonline.fandom.com/wiki/Kuradeel
- S2 SAO fandom Wiki〈Outside System Skill〉：Arms Blast＝攻擊武器的弱點把它破壞（標第 1 集第 7 章、第 7 集第 6 章）。https://swordartonline.fandom.com/wiki/Outside_System_Skill
- S3 SAO fandom Wiki〈Kirigaya Kazuto〉能力表：2024-02-24 Lv.78／HP 14,500（HP 標第 2 集〈黑之劍士〉第 3 節，等級標動畫第 4 集）；End of game Lv.96／HP 18,500（無出處）。https://swordartonline.fandom.com/wiki/Kirigaya_Kazuto
- S4 SAO fandom Wiki〈Hill of Memories〉：寫「Level 74 with 14,500 hit points」，與 S3 不一致。https://swordartonline.fandom.com/wiki/Hill_of_Memories
- S5 SAO fandom Wiki〈Sword Art Online Episode 05〉：2024-03-06 第 56 層攻略會議。https://swordartonline.fandom.com/wiki/Sword_Art_Online_Episode_05
- S6 SAO fandom Wiki〈Hit Points〉：Lv.96 的畫面是 2024 年 10 月被庫拉帝爾麻痺時。https://swordartonline.fandom.com/wiki/Hit_Points
- S7 Yahoo!知恵袋使用者回答：「クリア時のキリトですら 96」（無頁碼）。https://detail.chiebukuro.yahoo.co.jp/qa/question_detail/q13235293093
- S8 SAOP atwiki〈安全マージン〉：安全等級＝樓層＋10 的說法（查不到原文）。https://w.atwiki.jp/saop/pages/1138.html
- S9 SAO fandom Wiki〈Elucidator〉：武器有「Requires」與「Strength +48」；莉茲貝特的劍被闡釋者砍斷、暗之驅逐者在決鬥中碎掉。https://swordartonline.fandom.com/wiki/Elucidator
- S10 SAO fandom Wiki〈Status Effect〉：麻痺時只能慢慢動慣用手、嘴唇勉強能說話（標 Progressive 第 1 集〈虛幻之劍的輪舞曲〉第 12 節）。https://swordartonline.fandom.com/wiki/Status_Effect
- S11 SAO fandom Wiki〈Enhancement System〉：每件可強化的物品有「最大強化嘗試次數」，成功和失敗都算一次（標 Progressive 第 1 集〈虛幻之劍的輪舞曲〉第 1 節）；名稱的 +X 只計成功次數，次數用完後再強化會碎掉（標同集〈虛幻之劍的輪舞曲〉第 9 節、〈無星夜的詠嘆調〉第 3 節）。https://swordartonline.fandom.com/wiki/Enhancement_System
- S12 SAO fandom Wiki〈Sword Art Online Episode 04〉：2024-02-23，第 35 層。https://swordartonline.fandom.com/wiki/Sword_Art_Online_Episode_04
- S13 SAO fandom Wiki〈Sword Art Online〉Level System：每次升級得到 3 點能力點，由玩家加在 STR 或 AGI（標第 8 卷〈起始之日〉）。二手資料，未對照原書。https://swordartonline.fandom.com/wiki/Sword_Art_Online
- S14 #444（已合併）的 PR 說明與 `systems/CORE_MECHANICS_SPEC.md` §1、§2 引用的第 1 卷（升級時 HP、筋力、敏捷力與技能槽上升；Lv.1 `342/342`）與第 2 卷（Lv.78、HP 14,500）原文。我方未對照原書。https://github.com/waterdolphinkiller/sao-100-floors/pull/444
- S15 HentaiP 在 #315 的留言（2026-12-17）：第 2 卷〈黑之劍士〉桐人說自己 Lv.78、HP 14,500。https://github.com/waterdolphinkiller/sao-100-floors/issues/315#issuecomment-7811713022
- S16 SAO fandom Wiki〈Hit Points〉：初始 HP 250（標動畫第 1 集）。https://swordartonline.fandom.com/wiki/Hit_Points
