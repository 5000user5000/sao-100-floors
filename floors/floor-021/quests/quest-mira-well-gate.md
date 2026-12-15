---
quest_id: "quest-f021-side-mira"
floor: 21
strata_act: 3
title_zh: "井壁深處的冷鐵閘"
title_en: "Cold Iron Gate in the Well"
quest_type: "支線任務"
estimated_duration_min: 20
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f021_well_gate_repaired"
ai_assisted: true
ai_workflow: "依 STORY.md #S-2 第 2 節實裝（經總監採用）"
---

# 📜 支線任務：《井壁深處的冷鐵閘》

> 委託 NPC：[**米拉・井火（Mira Well-Hearth）**](../npcs/mira-well-hearth.md)｜建議等級：Lv.34–37

## 1. 劇情核心與情感張力（Synopsis & Stakes）
維持聽振岩城日常運作的地下水井突然泛起紅沙，在解決濾水閘門故障的同時，也須調解前線公會與獨行玩家搶水的緊張氣氛。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）
玩家於城內宿過一次夜或經歷過赤砂暴避風後，見地下水井混濁且絞盤卡死，與米拉對話接取委託。

## 3. 三步任務流程

### Step 1：下井查異
沿井壁鐵梯下探地下 18 m 的玄武岩蓄水層，查明是半埋於井壁後方的舊鋼構濾水閘門因連日地底震動鬆脫兩枚鉚釘，使外層細沙滲入水脈。

### Step 2：搶修與調停
向葛倫索取兩枚黑岩鋼鉚釘與油麻封墊，下井重新鉚緊濾水閘門並壓實過濾沙袋。回到井口時，見大型公會後勤隊想獨占頭輪井水裝滿二十個水袋而與獨行斥候起衝突；玩家可選擇協助米拉推出「水井竹牌輪灌制」，或自掏 300 Col 買下備用儲水桶平息紛爭。

### Step 3：井火夜宴
夜幕降臨氣溫驟降，恢復清冽的井水與剛沸騰的大鍋塊根燉羊肉在主火塘邊開鍋；先前爭吵的公會後勤與獨行玩家並肩坐在石凳上烘烤靴底，融入聽振岩城夜晚日常。

## 4. 世界狀態變更與獎勵（World Flags & Rewards）
- **寫入 Flag**：`flag_f021_well_gate_repaired: true`（地下水井水質恢復，火塘石宿對玩家長期維持 350 Col 通鋪／單人石窟八折優惠，且城內熱湯料理持續抗寒時間延長）
- **獎勵**：3,800 Col、[`item-mira-well-stew.md`](../items/item-mira-well-stew.md) ×4、防麻痺結晶 ×1。
