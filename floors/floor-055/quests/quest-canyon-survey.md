---
quest_id: "quest-f055-canyon-survey"
floor: 55
strata_act: 6
title_zh: "峽谷裡的風向標"
title_en: "Wind Markers in the Canyon"
quest_type: "支線任務 / 測繪與情報"
estimated_duration_min: 50
cross_floor_thread: ""
prerequisites:
  - "抵達格朗札姆並與測繪師瑟拉對話"
  - "建議等級 Lv.73–76"
world_flags_set:
  - "flag_f055_canyon_route_mapped"
  - "flag_f055_false_route_exposed"
  - "flag_f055_sella_trust"
ai_assisted: true
ai_workflow: "原作錨點僅迷宮區位於乾旱峽谷荒野；測繪人物、假情報與分支全為原創"
human_curator: "@roblox01011"
---

# 📜 劇本與任務：峽谷裡的風向標

> 峽谷裡最危險的不是怪物，是地圖上那條看起來最短的線。

## 1. 劇情核心與情感張力

通往迷宮區的峽谷路線情報在格朗札姆賣得火熱，其中一條「捷徑」地圖價格便宜、標記精美，卻把隊伍引向揚塵死路與岩蝠巢。測繪師瑟拉·讀風者（原創）懷疑有人故意賣假圖，但她自己也賣情報——揭發假圖會傷她的生意，不揭發會死人。玩家要實地驗證三條路線，並決定真相的公布方式。

## 2. 觸發條件與感官開場

- **觸發**：轉移門廣場情報攤與瑟拉對話，她攤位上三張地圖價格差三倍。
- **感官開場**：峽谷向陽岩壁燙手、陰影驟涼，揚塵時索敵距離下降，碎石滾落聲是風向改變的預警。

## 3. 分幕與分支

### 第一幕：三張地圖

瑟拉說明三條路線：大道（慢、安全）、礦道（中、機關）、捷徑（快、可疑）。玩家選擇驗證順序，每條路線的實測結果改變後續對話。

### 第二幕：實地驗證

- **分支 A（武力清巢）**：直接清掉捷徑上的岩蝠巢，讓假圖變成真路。最快，但生態真空招來揚塵蜥擴張，後續巡邏委託增加。
- **分支 B（情報揭發）**：蒐集賣圖者證據並在公告板公開，寫入 `flag_f055_false_route_exposed`；瑟拉生意受損但信任玩家，寫入 `flag_f055_sella_trust`，後續情報折扣。
- **分支 C（測繪重繪）**：以風向標與刻度重新測繪正確路線，耗時最長，需在揚塵時段完成標記，寫入 `flag_f055_canyon_route_mapped`，迷宮前哨站解鎖。

### 第三幕：地圖的價格

瑟拉把新地圖定價，定價邏輯依分支不同。結語：「情報的價值不是它多準，是它錯的時候誰付帳。」

```yaml
quest_state_machine:
  quest_id: "quest-f055-canyon-survey"
  initial_state: "S0_available"
  states:
    - {id: "S0_available", note: "廣場情報攤接取"}
    - {id: "S1_three_maps", note: "比較三張地圖與價格"}
    - {id: "S2A_clear_nest", note: "清掉捷徑岩蝠巢"}
    - {id: "S2B_expose", note: "蒐證並公開假圖"}
    - {id: "S2C_resurvey", note: "揚塵中重繪路線"}
    - {id: "S3_resolved", note: "新地圖定價，依分支寫入旗標"}
  transitions:
    - {from: "S0_available", to: "S1_three_maps", when: "與瑟拉對話"}
    - {from: "S1_three_maps", to: "S2A_clear_nest", when: "選擇武力"}
    - {from: "S1_three_maps", to: "S2B_expose", when: "選擇情報揭發"}
    - {from: "S1_three_maps", to: "S2C_resurvey", when: "選擇測繪重繪"}
    - {from: "S2A_clear_nest", to: "S3_resolved", when: "巢穴清除"}
    - {from: "S2B_expose", to: "S3_resolved", when: "證據公開", set_flag: "flag_f055_false_route_exposed"}
    - {from: "S2C_resurvey", to: "S3_resolved", when: "標記完成", set_flag: "flag_f055_canyon_route_mapped"}
  failure_rules:
    - "揚塵時段迷路不致死，代價為時間與補給；可回大道重新驗證"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：route_mapped 解鎖迷宮前哨休息點；false_route_exposed 使假圖商消失、真情報價格短期上漲；sella_trust 使瑟拉情報對玩家折扣。
- **合規獎勵**：10,000 Col、黑曜晶石 ×3、峽谷測繪圖（道具，Act VI 標準內）。
- **伏筆**：正確路線圖可供後續迷宮攻略與 Boss 前哨使用，不替他層定稿。
