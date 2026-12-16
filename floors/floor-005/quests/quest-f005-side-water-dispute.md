---
quest_id: "quest-f005-side-water-dispute"
floor: 5
strata_act: 1
title_zh: "北坡的水"
title_en: "The Water on the North Slope"
quest_type: "支線任務 / 公會衝突"
estimated_duration_min: 75
cross_floor_thread: ""
prerequisites:
  - "完成《無菌圈的規矩》（flag_f005_sterile_rule_learned）"
  - "建議等級 Lv.14–17"
world_flags_set:
  - "flag_f005_water_dispute_side_burn"
  - "flag_f005_water_dispute_side_dig"
  - "flag_f005_water_dispute_resolved"
ai_assisted: true
ai_workflow: "層主定兩派立場與主城樣貌變化；AI 協助擴寫分支代價與感官聯動；NPC 壓力測試檢查維奧拉與哈根的動機是否合理（兩邊都不是反派）"
human_curator: "@Dawnowo1101"
---

# 📜 劇本與任務：北坡的水

> 六個病人，兩個學徒失去味覺，一口井，一條菌絲。沒有人是壞人，每個人都對，所以有人必須付代價。

## 1. 劇情核心與情感張力（Synopsis & Stakes）
北坡水井被菌毯根系污染。維奧拉主張在密封窗口內焚毯，立刻切斷污染源；哈根反對，因為菌根是坑道的屋樑，一旦燒毀可能引發塌方。玩家被兩邊同時拜託，必須在『快』與『穩』之間選邊。**這個選擇會改變主城的樣貌。**

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）
- **觸發**：完成主線第一步後，到滴定廳或鎬頭廳聽到風聲，到北坡水井現場取樣。
- **感官聯動**：井水帶著淡淡的甜腥味；菌毯根系在井壁上像一層薄薄的白網；蔓延期的井邊溫度比外圍高約 2°C。

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）
- **第一幕：取樣**
  與維奧拉到北坡井邊取樣，確認 C 株毒素；再與哈根下坑道，目睹菌根如何撐住一條 D1 坑道。
- **第二幕：選邊**
  - **分支 A（焚燒派）**：協助維奧拉在密封窗口內焚毯。
    - **立刻效果**：北坡菌毯 -25% 覆蓋，水井 3 日內恢復可用；病人逐漸好轉。
    - **代價**：7 遊戲日後二次盛放（colony pressure +25）；一條 D1 坑道塌方、鎬頭廳修理加價；哈根冷淡。
    - **主城變化**：`flag_f005_water_dispute_side_burn`——外溼區北坡出現焦黑條帶與灰燼市集，城內煙味上升；滴定廳抑制劑 -10%。
  - **分支 B（挖掘者派）**：協助哈根鋪設菌根支撐梁，改引新水渠。
    - **立刻效果**：坑道安全，新水渠 2 日後完工；但舊井仍污染，病人康復較慢。
    - **代價**：藥劑師公會短期物資緊張，維奧拉冷淡；部分抑制劑限量。
    - **主城變化**：`flag_f005_water_dispute_side_dig`——街口出現菌根支撐梁與發光綠藤；鎬頭廳修理 -15%。
  - 兩個選擇不能同時成立；玩家不能兩邊都討好。
- **第三幕：餘波**
  無論選哪邊，都寫入 `flag_f005_water_dispute_resolved`。維奧拉或哈根會獨自站在北坡，說一句沒有被記錄的話。

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）
- **寫入狀態旗標**：
  - `flag_f005_water_dispute_side_burn` ／ `flag_f005_water_dispute_side_dig`：互斥；改變主城樣貌與商店折扣。
  - `flag_f005_water_dispute_resolved`：任務結束，供水恢復。
- **合規獎勵**：EXP 約 5,000、300 Col、兩邊各有獨特外觀（灰燼斗篷／菌根護肩），皆為外觀，不影響戰力。
- **對主線影響**：焚燒派的抑制劑更便宜但二次盛放更猛；挖掘者派的坑道更穩但藥劑師物資緊。兩者都能通關，只是準備方式不同。
