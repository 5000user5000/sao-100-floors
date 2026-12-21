---
quest_id: "quest-f036-second-map-bearer"
floor: 36
strata_act: 4
title_zh: "渡口的第二持圖人"
title_en: "The Second Map-Bearer at the Ford"
quest_type: "支線任務"
estimated_duration_min: 40
cross_floor_thread: "單人玩家夥伴制度（呼應原作獨行者處境，不改寫正典人物）"
prerequisites: ["flag_f036_twin_map_adopted"]
world_flags_set:
  - "flag_f036_second_bearer_registered"
ai_assisted: true
ai_workflow: "AI 原創擴寫，待逐字審校"
---

# 📜 劇本與任務：渡口的第二持圖人

> 全原創註明：原作未描寫第 36 層，本任務皆本計畫原創；不借用或改寫原作獨行角色。

## 1. 劇情核心
一名原創獨行玩家拒絕登記：「我一個人慣了。」秦渡不勸，只問：「那你倒在河階上，誰知道去哪撿你？」玩家陪他走一趟河階，在霧狼圍獵中證明第二持圖人不是束縛，是保險。情感核心：**獨行是選擇，消失不是。**

## 2. 觸發與開場
渡口觸發。霧起，渡船纜繩輕響，獨行者把登記表推回來。

## 3. 分幕與分支
- **第一幕**：河階護送，霧狼專挑隊尾——這次隊尾有人報位。
- **第二幕**：獨行者受傷（劇情），玩家以第二份地圖領路回驛。
  - 分支 A（登記夥伴持圖）：單人模式 AI 夥伴持第二份制度解鎖，獨行者成為渡口常客。
  - 分支 B（仍拒絕）：尊重選擇，秦渡在渡口名冊留一欄空白——「等你想填的時候。」制度不強迫，但門一直開著。

## 4. 旗標與獎勵
分支 A 設定 `flag_f036_second_bearer_registered`（player，persistent）；分支 B 不設定但可重接。獎勵：霧狼毛皮、Col、渡口好感。
