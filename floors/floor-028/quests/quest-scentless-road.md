---
quest_id: "quest-f028-scentless-road"
floor: 28
strata_act: 3
title_zh: "不留氣味的路"
title_en: "The Road That Leaves No Scent"
quest_type: "支線任務 / 探索與抉擇"
estimated_duration_min: 45
cross_floor_thread: "無跨層長線；碎石路與嗅跡規則的探索支線，結果影響獨行者布告欄與鐵爪聯隊"
prerequisites:
  - "已完成主線第一幕嗅跡段（flag_f028_main_scent_learned）"
  - "主線分支 A（flag_f028_main_closed_hunt）結案後，公開分支不可選（阿縫已離開）"
  - "建議等級 Lv.42–46"
world_flags_set:
  - "flag_f028_scentless_map_posted"
  - "flag_f028_scentless_map_sold"
ai_assisted: true
ai_role: "AI 依認領承諾（issue #221）擴寫劇本與狀態機，原創逐檔標註；待人類逐字審校後送交社群審核"
ai_workflow: "層主定主題與分支方向；AI 擴寫流程、分支與狀態機並自檢旗標一致性；待人類逐字審校後送交社群審核"
human_curator: "@clktease"
---

# 📜 劇本與任務：不留氣味的路

> 「碎石不吸味道。」阿縫說，「所以只要有一條全是碎石的路，一個人也能走過去。我找了三個月，還差三段。」

## 1. 劇情核心與情感張力

阿縫想畫一張只走碎石路就能穿過狼之原的地圖，讓獨行玩家不必組隊也能安全往返。她缺最後三段路的實地確認。這張地圖畫完之後，是一份給所有人的禮物，也是一份很值錢的情報——鐵爪聯隊願意出高價買斷，讓它只在聯隊內部流通。

## 2. 觸發條件與開場

- **觸發**：在獨行者布告欄右半邊看到阿縫的手繪草圖，上面有三處問號；或在遺跡哨遇到正在量路的阿縫。若主線已走分支 A（阿縫離開），改由布告欄上留下的草圖觸發，只能走分支 B。
- **感官開場**：碎石在靴底喀喀響，阿縫蹲在路邊，用手指捻起一撮草地上的土聞了聞，又捻起一撮碎石聞了聞，然後把兩撮都遞給你。

## 3. 流程與分支

1. **實地走完三段碎石路**：北三號碎石路（人狼斥候埋伏點）、遺跡環道（要在血狼首領巡邏間隔中通過）、湖畔斷路（碎石中斷 40 m，必須站進淺水裡過去）。全程嗅跡不得超過 40；超過不算失敗，但該段要重走。
2. **在遺跡標記交叉點**：在三段路的交會石柱刻下記號。
3. **抉擇**，互斥：
- **分支 A（公開）**：把完整地圖釘在布告欄右半邊。寫入 `flag_f028_scentless_map_posted`。
- **分支 B（賣給聯隊）**：把地圖賣給葛雷，聯隊付 6,000 Col 的情報費（任務獎勵外另計），地圖只在聯隊內部流通。寫入 `flag_f028_scentless_map_sold`。

```yaml
quest_state_machine:
  quest_id: "quest-f028-scentless-road"
  initial_state: "S0_available"
  states:
    - {id: "S0_available", note: "布告欄草圖或遺跡哨可接取"}
    - {id: "S1_survey", note: "實地走完三段碎石路"}
    - {id: "S2_marked", note: "交叉點已標記，地圖完成"}
    - {id: "S3A_posted", note: "分支A 公開地圖"}
    - {id: "S3B_sold", note: "分支B 賣給鐵爪聯隊"}
  transitions:
    - {from: "S0_available", to: "S1_survey", when: "與阿縫對話或取下布告欄草圖接取"}
    - {from: "S1_survey", to: "S2_marked", when: "三段路皆在嗅跡 40 以下走完並刻下記號"}
    - {from: "S2_marked", to: "S3A_posted", when: "分支A：地圖釘上布告欄右半邊（主線分支 A 結案後不可選）", set_flag: "flag_f028_scentless_map_posted"}
    - {from: "S2_marked", to: "S3B_sold", when: "分支B：地圖交給葛雷", set_flag: "flag_f028_scentless_map_sold"}
  failure_rules:
    - "嗅跡超過 40 只需重走該段，不鎖死支線；二分支互斥，結案後不可改選"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：`flag_f028_scentless_map_posted` 使狼之原碎石路在地圖上以虛線常駐顯示，獨行玩家的委託增加，阿縫態度上升；`flag_f028_scentless_map_sold` 使聯隊巡邏隊開始使用碎石路，人狼斥候改在碎石路兩端埋伏，阿縫態度轉冷（若她仍在本層）。
- **合規獎勵**：支線完成獎勵為**每位完成者各得 EXP 15,500、Col 3,000**（個人獎勵、非總池、組隊不瓜分；EXP 約 Lv.44 升級經驗 131,695 的 11.8%）。分支 B 的情報費 6,000 Col 只發給交出地圖的玩家，不屬任務獎勵。
- **伏筆**：地圖上第四個問號（指向北方山丘）留白，本檔不定義。
