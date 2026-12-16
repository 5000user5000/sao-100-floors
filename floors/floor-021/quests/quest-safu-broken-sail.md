---
quest_id: "quest-f021-side-safu"
floor: 21
strata_act: 3
title_zh: "斷帆錨點下的測繪袋"
title_en: "Survey Pouch Beneath the Broken Sail"
quest_type: "支線任務"
estimated_duration_min: 20
cross_floor_thread: ""
prerequisites:
  - "flag_f021_stagger_step_learned"
world_flags_set:
  - "flag_f021_safu_beacon_restored"
  - "flag_f021_safu_quiet_retrieval"
ai_assisted: true
ai_workflow: "依 STORY.md #S-2 第 2 節實裝（經總監採用）"
---

# 📜 支線任務：《斷帆錨點下的測繪袋》

> 委託 NPC：[**薩芙・錯步（Safu）**](../npcs/safu.md)｜建議等級：Lv.34–37

## 1. 劇情核心與情感張力（Synopsis & Stakes）
測繪學徒在風暴中遺失記錄龍骨島礁沙流的帆布袋，玩家需在「低調誘開沙蟲」與「趁機採集甲殼」之間做出有代價的取捨。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）
完成主線 Step 3（`flag_f021_stagger_step_learned: true`）後，於城門沙橇棚找正在修補帆骨的薩芙對話，趁正午高溫、多數沙蟲潛入深層避熱時出發。

## 3. 三步任務流程與雙分支

### Step 1：接受委託
得知 3 號鋼鐵龍骨島礁旁的測繪袋遺失，確認發條節拍誘餌與錯步路線後動身前往。

### Step 2：龍骨取袋（雙分支）
以錯步穿過鳴沙坡抵達 3 號鋼骨，發現測繪袋卡在沙渦邊緣，一頭 Lv.35 甲殼沙蟲正繞著鋼骨基座外圈慢速巡游：
- **分支 A（發條誘離）**：在背風沙丘投擲 2 顆發條節拍誘餌，趁沙蟲撲向空處的 15 秒窗口快速釣回測繪袋（安全、零耐久損耗，但淨耗 2 顆誘餌；額外寫入 `flag_f021_safu_quiet_retrieval: true`）。
- **分支 B（鋼骨引擊）**：站在無震鋼樑邊緣以武器敲擊外殼鋼板吸引沙蟲抬頭撞柱，趁其硬直斬斷鎖扣擊退後取袋（可額外取得「燒結鐵甲片 ×1」，但武器防具耐久損耗高且須承擔反撲風險）。

### Step 3：補刷風標
將測繪袋歸還薩芙，並回 3 號龍骨頂端以紅漆補刷沙海航向箭號。

## 4. 世界狀態變更與獎勵（World Flags & Rewards）
- **寫入 Flag**：`flag_f021_safu_beacon_restored: true`（走分支 A 另記 `flag_f021_safu_quiet_retrieval: true`）
- **獎勵**：4,200 Col、強化麻布帆索組（提升風帆沙橇抗側風穩定度）、發條節拍誘餌 ×3、中階回復結晶 ×2。
