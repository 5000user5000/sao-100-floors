---
quest_id: "quest-f023-lake-fish-feast"
floor: 23
strata_act: 3
title_zh: "湖魚與爐火"
title_en: "Lake Fish & Forge Fire"
quest_type: "支線"
estimated_duration_min: 50
cross_floor_thread: "承第 22 層湖產（長線二）"
prerequisites: ["抵達鍛冶橫丁", "建議等級 Lv.37–40"]
world_flags_set: ["flag_f023_lake_fish_feast_held"]
ai_assisted: true
ai_workflow: "AI 協助擴寫，經層主方向整合"
human_curator: "@roblox01011"
---

# 📜 湖魚與爐火【本計畫原創】

## 1. 核心
雲帆商隊送來 22 層稀有淡水魚，鍛冶街要辦停錘後的復工宴。魚要新鮮、爐火要旺、工匠們的心結要解——宴席辦得好不好，決定主線後段工匠們願不願意為前線趕工。

## 2. 分支（有代價）
- **A 大宴全街**：耗盡湖產，士氣最高，主線趕工段工匠配合度提升。
- **B 留魚備戰**：只辦小宴、湖產做成行軍糧，攻略組補給提升，工匠態度平平。
- **C 邀炭窯村同席**：把供應鏈兩端拉到同一桌，炭價與魚價同時回穩，解鎖商隊夜話傳聞。

## 3. 狀態機（引擎可載入規格）
```yaml
quest_state_machine:
  quest_id: "quest-f023-lake-fish-feast"
  initial_state: "S0_available"
  states:
    - {id: "S0_available", note: "NPC 發布委託"}
    - {id: "S1_investigate", note: "調查／採集／護送進行中"}
    - {id: "S2_branch", note: "分支抉擇點，代價在此鎖定"}
    - {id: "S3_resolved", note: "結算獎勵與 NPC 態度", set_flag: "flag_f023_lake_fish_feast_held"}
  transitions:
    - {from: "S0_available", to: "S1_investigate", when: "接受委託"}
    - {from: "S1_investigate", to: "S2_branch", when: "關鍵證據／物資齊備"}
    - {from: "S2_branch", to: "S3_resolved", when: "任一分支完成"}
  failure_rules: ["無永久失敗；戰鬥失敗回主城，進度保留至 S1"]
```

## 4. 獎勵與旗標
4,000 Col、湖魚行軍糧 ×5。 寫入 `flag_f023_lake_fish_feast_held`。
