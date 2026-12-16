---
quest_id: "quest-f028-storm-lamp"
floor: 28
strata_act: 3
title_zh: "暴雨夜的狼燈"
title_en: "The Wolf Lamp on a Storm Night"
quest_type: "支線任務 / 救援與時機判斷"
estimated_duration_min: 40
cross_floor_thread: "無跨層長線；本層暴風雨與出巢潮規則的實地考驗，結果影響狼燈亭與採集者的關係"
prerequisites:
  - "已完成主線第一幕風向段（flag_f028_main_wind_learned）"
  - "建議等級 Lv.42–46"
world_flags_set:
  - "flag_f028_storm_lamp_in_rain"
  - "flag_f028_storm_lamp_after_rain"
ai_assisted: true
ai_role: "AI 依認領承諾（issue #221）擴寫劇本與狀態機，原創逐檔標註；待人類逐字審校後送交社群審核"
ai_workflow: "層主定主題與分支方向；AI 擴寫流程、分支與狀態機並自檢旗標一致性；待人類逐字審校後送交社群審核"
human_curator: "@clktease"
---

# 📜 劇本與任務：暴雨夜的狼燈

> 燈亮了，就是誰都別出城。可是赫爾嘉自己站在門口，一直往城門那邊看。

## 1. 劇情核心與情感張力

狼燈亭門口那盞燈，只在暴風雨夜點亮，意思是「今晚別出城」。這一晚燈亮了，但一支四人採集隊還留在霧杉湖伐木營回城的路上。赫爾嘉定下的規矩是她自己最不想遵守的一條：她不能叫人出去送死，但她也不想再看一次有人沒回來。

這條支線考的是本層最危險的取捨：雨中所有人的嗅跡歸零，是救人的掩護；可是雨中看不見路、會落雷，雨停後 60 秒狼群全面出巢。

## 2. 觸發條件與開場

- **觸發**：暴風雨三聲鐘響後進入狼燈亭，赫爾嘉會說：「東邊那四個孩子還沒回來。」
- **感官開場**：窗外的雨把城牆火盆打得嘶嘶響，燈的火光在玻璃罩裡一跳一跳，松子湯的熱氣和濕斗篷的羊毛味混在一起。

## 3. 流程與分支

1. **找人**：採集隊躲在森林與狼之原交界的一處石造遺跡下。雨中能見度只有 20 m，玩家要靠遠方狼嚎的音色（上風清亮、下風悶）與伐木營划船人給的方位，在雨裡找到他們。
2. **回城**：兩條路，互斥：
- **分支 A（雨中帶回）**：趁雨還沒停，直接穿越狼之原草地帶回四人。嗅跡在雨中不累積，但雨停時若還在城外，出巢潮會正面撞上。寫入 `flag_f028_storm_lamp_in_rain`。
- **分支 B（雨停後走碎石路）**：先在遺跡下躲雨，雨停後等出巢潮的 60 秒過去，再帶四人沿碎石路慢慢走回城，全程管理五個人的嗅跡。寫入 `flag_f028_storm_lamp_after_rain`。

```yaml
quest_state_machine:
  quest_id: "quest-f028-storm-lamp"
  initial_state: "S0_available"
  states:
    - {id: "S0_available", note: "暴風雨夜於狼燈亭可接取"}
    - {id: "S1_search", note: "雨中尋找採集隊"}
    - {id: "S2_found", note: "找到採集隊，選擇回城方式"}
    - {id: "S3A_in_rain", note: "分支A 雨中帶回"}
    - {id: "S3B_after_rain", note: "分支B 雨停後走碎石路帶回"}
  transitions:
    - {from: "S0_available", to: "S1_search", when: "與赫爾嘉對話接取"}
    - {from: "S1_search", to: "S2_found", when: "在遺跡下找到採集隊"}
    - {from: "S2_found", to: "S3A_in_rain", when: "分支A：雨停前帶四人進城門", set_flag: "flag_f028_storm_lamp_in_rain"}
    - {from: "S2_found", to: "S3B_after_rain", when: "分支B：出巢潮後沿碎石路帶四人進城門", set_flag: "flag_f028_storm_lamp_after_rain"}
  failure_rules:
    - "採集隊成員 HP 歸零時以「重傷倒地、可攙扶」處理，不會死亡；倒地者移動速度減半，只消耗時間與補給"
    - "若暴風雨在找到人之前結束，任務延到下一場暴風雨，不鎖死；二分支互斥，結案後不可改選"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：`flag_f028_storm_lamp_in_rain` 使赫爾嘉新增一段對話（「你比我膽子大」），狼燈亭暴風雨夜的松子湯對玩家改為常態免費；`flag_f028_storm_lamp_after_rain` 使四名採集者之一成為伐木營的新划船人，之後支線《霧杉湖上的槳聲》的划船繞行免費。
- **合規獎勵**：支線完成獎勵為**每位完成者各得 EXP 16,500、Col 3,400**（個人獎勵、非總池、組隊不瓜分；EXP 約 Lv.44 升級經驗 131,695 的 12.5%）。
- **伏筆**：赫爾嘉為什麼特別在意「沒回來的人」，保留給支線《霧杉湖上的槳聲》的對話，本檔不預先定義。
