---
quest_id: "quest-f030-rain-gear-blackrock"
floor: 30
strata_act: 3
title_zh: "雨具與黑岩重鐵"
title_en: "Rain Gear and Blackrock Iron"
quest_type: "支線任務 / 雲帆商隊輕觸"
estimated_duration_min: 50
cross_floor_thread: "雲帆商隊雨具、黑岩重鐵與情報護衛（輕觸，不宣稱認領既有節點）"
prerequisites: ["抵達特里鐘商街", "建議等級 Lv.42-48"]
world_flags_set: ["flag_f030_caravan_rain_gear_delivered", "flag_f030_blackrock_route_guarded"]
ai_assisted: true
ai_workflow: "AI 依層主方向擴寫原創支線；雲帆商隊只作輕觸"
human_curator: "@roblox01011"
---

# 📜 劇本與任務：雨具與黑岩重鐵

> **本計畫原創**。雲帆商隊為跨層長線，本任務只輕觸雨具、黑岩重鐵與情報護衛，不宣稱認領既有節點。

## 1. 劇情核心
雲帆商隊雨具商帶來一批斗篷、防水繩與黑岩重鐵，卻在黑岩排水峽被暴風雨與排水蟹堵住。玩家要護送貨物到特里鐘，並決定優先保雨具、保重鐵，還是保情報信筒。

## 2. 觸發與感官開場
商街雨棚被風掀起，皮革雨具與熱湯氣味混在一起；遠處排水峽水門聲變急，商隊回報鐘只響一聲。

## 3. 分支
- **分支 A（保雨具）**：特里鐘雨具價格下降，野外隊伍更安全；黑岩重鐵延遲，鍛造訂單排隊。
- **分支 B（保黑岩重鐵）**：排水工匠能修水門與鐘錘；雨具短缺，商街抱怨上升。
- **分支 C（保情報信筒）**：取得迷宮水位與狼群活動情報；貨物損失最大，但 Boss 前情報最完整。

## 4. 旗標與獎勵
- `flag_f030_caravan_rain_gear_delivered: true`；`flag_f030_blackrock_route_guarded: true`。
- 獎勵：3,000 Col、防水斗篷、黑岩重鐵碎片 ×2。維持 Act III 階梯。

## 5. 深化 v2：flag_rules 狀態機（本計畫原創，引擎可載入）

```yaml
flag_rules:
  quest_id: "quest-f030-rain-gear-blackrock"
  states: [available, active, branch_chosen, completed, failed_soft]
  transitions:
    - {from: available, to: active, on: accept}
    - {from: active, to: branch_chosen, on: choose_branch}
    - {from: branch_chosen, to: completed, on: report_back, set_flags: ["flag_f030_caravan_rain_gear_delivered", "flag_f030_blackrock_route_guarded"]}
    - {from: active, to: failed_soft, on: abandon, note: "可重新接取，不鎖旗標"}
  idempotent: true
  cross_floor: "僅讀寫 flag_f029_*/flag_f030_*，不定義相鄰層"
```
