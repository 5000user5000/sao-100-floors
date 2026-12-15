---
quest_id: "quest-f021-side-soran"
floor: 21
strata_act: 3
title_zh: "盆中牽沙引巨蟲"
title_en: "Guiding the Wyrm by Basin Rhythm"
quest_type: "支線任務"
estimated_duration_min: 20
cross_floor_thread: ""
prerequisites:
  - "flag_f021_city_tuning_briefed"
world_flags_set:
  - "flag_f021_worm_charmer_rhythm_mastered"
ai_assisted: true
ai_workflow: "依 STORY.md #S-2 第 3 節實裝（經總監採用）"
---

# 📜 支線任務：《盆中牽沙引巨蟲》

> 委託 NPC：[**蘇蘭・拍砂（Soran Sand-Tapper）**](../npcs/soran-sand-tapper.md)｜建議等級：Lv.34–37

## 1. 劇情核心與情感張力（Synopsis & Stakes）
作為「發條節拍誘餌」的進階操作訓練，將「主動用節奏牽引沙蟲移動與咬樁」的純聲學物理觀念，化為攻略 Boss 戰打樁機機制的劇情伏筆。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）
完成主線 Step 2（`flag_f021_city_tuning_briefed: true`）後，白天於石窟市集北角或夜晚於井畔火塘邊觀看弄蟲人蘇蘭表演並搭話。

## 3. 三步任務流程

### Step 1：破除迷信・見證無聲之振
面對旅人質疑「馴服光效」，蘇蘭請玩家將厚羊毛氈墊在銅底沙盆下隔絕振動，讓圍觀者對著鐵絲籠大聲吹哨——幼年沙蟲毫無反應；抽掉毛氈以鹿皮木槌輕點銅底兩下，幼蟲立刻抬起犁首循振探出沙面，徹底印證純固體震動感應原理（嚴禁魔法或心靈感應）。

### Step 2：城外沙坑・節拍牽引實戰
蘇蘭帶著套住大顎的小型野生幼蟲來到城外練習沙坑，發給玩家一對鹿皮木槌與兩塊共鳴小鐵板。玩家須在沙坑邊三處小岩礁間移動，依指示敲出連續三段節拍鏈——**「短促三拍喚頭 → 緩距單拍轉向牽引 → 沉重雙擊引向目標樁」**，將沙蟲從西側迂迴牽引繞過障礙石塊並誘導牠咬住東側測試硬木樁（停拍超過 2 秒或節拍過急則幼蟲縮回深沙須重來）。

### Step 3：木樁卡顎・伏筆揭示
小沙蟲一口咬進測試硬木樁，鋸齒小顎被木紋卡住 3 秒才掙脫。蘇蘭點破關鍵伏筆：算準強震源的節奏與擺位，就能強迫沙蟲朝指定位置咬上去並露出破綻；日後在遺跡或東北深坑看到大型打樁機關時，務必把它當成「超大號的弄蟲木槌」來用。

## 4. 世界狀態變更與獎勵（World Flags & Rewards）
- **寫入 Flag**：`flag_f021_worm_charmer_rhythm_mastered: true`（後續主線 Step 4 與 Boss 戰啟動打樁機時，HUD 顯示精確誘咬波紋方位指示，並解鎖向蘇蘭購買進階版「雙拍發條誘餌」）
- **獎勵**：3,500 Col、[`item-rhythm-mallet.md`](../items/item-rhythm-mallet.md)、[`雙拍發條誘餌`](../items/item-clockwork-rhythm-lure.md) ×2。
