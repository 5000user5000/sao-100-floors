---
quest_id: "quest-f048-north-south-water"
floor: 48
strata_act: 5
title_zh: "南北水輪之爭"
title_en: "The North–South Waterwheel Dispute"
quest_type: "支線任務"
estimated_duration_min: 55
cross_floor_thread: ""
prerequisites:
- "低水位事件期間進入琳達斯，或與水閘管理所托馬斯對話"
- "建議等級 Lv.62–66"
world_flags_set:
- "flag_f048_water_schedule_balanced"
- "flag_f048_water_priority_south"
- "flag_f048_water_priority_north"
- "flag_f048_upstream_sluice_cleared"
ai_assisted: true
ai_workflow: "AI 依原作考據（南區莉茲貝特店一座水車、北區 Ashley 店兩座水車）與本計畫原創水量排程系統擴寫"
human_curator: "@roblox01011"
ai_role: "AI 依原作考據與計畫規範原創任務與深化狀態機，待人類層主審校；不改寫原作結局"
---

# 📜 劇本與任務：南北水輪之爭

> **考據聲明**：南區莉茲貝特武器店附一座水車、北區 Ashley 裁縫店兩座水車且面積約三倍，為原作正典。水量排程系統與本任務為【本計畫原創】；原作未描寫琳達斯的水量分配制度。

> 水位降了三天。南區說鍛造不能等，北區說訂單排到下個月。托馬斯把水位表拍在桌上：「河就這麼寬。你們自己說，誰先轉？」

## 1. 劇情核心與情感張力（Synopsis & Stakes）

低水位期，運河水量只夠一區全速。南區工匠街（鍛造）與北區織品街（裁縫）都握有前線訂單，誰停工誰違約。水閘管理人托馬斯（原創 NPC）請玩家調查上游水源林的第一水閘——水量異常可能不只是天氣，而是閘門被水道伏鰻巢與漂流木堵住。張力雙層：表層是分配之爭，深層是「先查清原因，還是先分贓」——工匠街的日常政治，沒有反派，只有生計。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）

- **觸發**：低水位事件期間，水車吱呀聲明顯變慢、運河水位低於石橋刻痕（聯動 `environment.yaml`）。南北區代表在水閘管理所爭執，玩家被托馬斯拉來當中立調查者。
- **感官開場**：平日托著錘聲的水聲變薄了——整條街都聽得出不對勁。

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）

### 第一幕：水位表前
南區代表（工坊學徒，原創配角）與北區代表（皮革行老闆，原創配角）各自陳情。玩家可先承諾分配方案（快，但治標），或堅持先查上游（慢，期間兩區都半速、訂單延誤）。

### 第二幕：上游調查
前往西北水源林第一水閘（野外區域，Lv.63–65 水道伏鰻棲地）。發現閘門被漂流木與伏鰻巢堵塞——清除需戰鬥＋機關操作（手動絞盤開閘，期間守護操作者，Switch 輪替的小規模預演，為 Boss 戰守輪隊機制教學）。
- 若玩家曾完成《傳送門前的證言》分支 C（賣情報），居民不信任外來者，托馬斯提供的上游情報較少，調查難度上升。

### 第三幕：分配與結帳（三種結局）
- **分支 A（疏濬＋均衡排程）**：清除堵塞後水量恢復，玩家說服兩區接受均衡排程表。`flag_f048_water_schedule_balanced: true`、`flag_f048_upstream_sluice_cleared: true`——全城加工速度穩定，市集價格回到帶內中位；托馬斯後續開放水閘情報服務。
- **分支 B（優先南區）**：不查上游或查後仍偏袒鍛造。`flag_f048_water_priority_south: true`——武器訂製加速、費用微降；北區成衣價格微漲，Ashley 店對話帶刺。
- **分支 C（優先北區）**：`flag_f048_water_priority_north: true`——裁縫訂製加速；南區鍛造排隊變長，Hanna 會提醒玩家「下次訂劍記得看水位表」。

- **失敗與重試**：上游戰鬥失敗可重整再來，堵塞不消失；分配結局一經選定，排程旗標持久化（後續可由主線《開閘》再次調整）。

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）

- **World Flags**：見上；直接影響 `environment.yaml` 水量排程系統的實際運作與兩區加工速度／價格。
- **合規獎勵**：經驗、Col（Act V 經濟帶內）、托馬斯的水閘情報（迷宮塔水位預判道具「水位表抄本」）；疏濬結局另贈河磨石與純淨晶核碎片。
- **跨層伏筆**：第一水閘的機關結構與迷宮塔同源——本任務是主線《開閘》的機制前置；托馬斯的舊紀錄提到「塔裡的閘門比城裡的老」，指向 Boss 房水位機關。

## 5. 深化：分支狀態機與獎勵量化【本計畫原創】

```yaml
state_machine:
  # 註：guard 欄的 branch_choice_locked／party_wipe_or_timeout 等為 quest 內部狀態、非 World Flag；只有 writes／flags_write 的 flag_f048_* 為 World Flag。
  flow: "available -> low_water_survey -> upstream_choice -> schedule_decision(balanced|south|north) -> complete"
  states: [available, in_progress, branch_pending, complete, failed_retryable]
  transitions:
    - {from: available, to: in_progress, guard: "prerequisites_met"}
    - {from: in_progress, to: branch_pending, guard: "branch_point_reached"}
    - {from: branch_pending, to: complete, guard: "branch_choice_locked", writes: "flag_f048_water_schedule_*／flag_f048_upstream_sluice_cleared"}
    - {from: in_progress, to: failed_retryable, guard: "party_wipe_or_timeout", note: "不寫入完成旗標，可重試；已消耗素材不返還須事前明示"}
  flags_read: ["flag_f047_giant_forest_route_open", "flag_f047_water_channel_tactic_known", "flag_f047_escort_route_trusted"]
  flags_write: "flag_f048_water_schedule_*／flag_f048_upstream_sluice_cleared"
  repeatable: false
  save_schema: "quest_stage + branch_id + flags 持久化"
reward_quantified:
  col: 4500  # 五任務合計 23,250 ≈ 收入基準 77,500 的 30% 任務份額（reference-pack-3 口徑）
  exp: "里程碑保底：約當 Lv64 EXP_to_Next 263,399 的 2-4%（主線取高、支線取低），標原創校準"
  note: "獎勵不超 Act V 幕；高額分支以好感/價格後果平衡，不另增總池"
```
