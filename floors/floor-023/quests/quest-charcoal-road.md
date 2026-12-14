---
quest_id: "quest-f023-charcoal-road"
floor: 23
strata_act: 3
title_zh: "炭道斷續"
title_en: "The Broken Charcoal Road"
quest_type: "主線前置 / 支線"
estimated_duration_min: 50
cross_floor_thread: "CROSS_FLOOR_THREADS 長線二；承第 22 層 flag_f022_cloudsail_order_fulfilled"
prerequisites: ["抵達鍛冶橫丁", "建議等級 Lv.37–40"]
world_flags_set: ["flag_f023_charcoal_supply_restored"]
ai_assisted: true
ai_workflow: "AI 協助擴寫，經層主方向整合"
human_curator: "@roblox01011"
---

# 📜 炭道斷續【本計畫原創】

## 1. 核心
炭窯村的炭材運不進鍛冶街：22 層針葉木到貨延誤、炭道被花原野豬群佔據。玩家要查清是供應問題還是路的問題——答案是兩者都有，且商隊交接人壓著消息怕工坊搶炭漲價。

## 2. 分支（有代價）
- **A 清路護送**：清野豬群護送炭車，炭價立刻回穩，商隊信譽受損。
- **B 公開班次**：說服交接人公開供應班次表，工坊按表排程，短期停錘但長期穩定；解鎖主線穩礦段。
- **C 生活技改窯**：協助炭窯頭改良窯體省炭三成，最慢，炭窯村新增永久設施。

## 3. 狀態機（引擎可載入規格）
```yaml
quest_state_machine:
  quest_id: "quest-f023-charcoal-road"
  initial_state: "S0_available"
  states:
    - {id: "S0_available", note: "NPC 發布委託"}
    - {id: "S1_investigate", note: "調查／採集／護送進行中"}
    - {id: "S2_branch", note: "分支抉擇點，代價在此鎖定"}
    - {id: "S3_resolved", note: "結算獎勵與 NPC 態度", set_flag: "flag_f023_charcoal_supply_restored"}
  transitions:
    - {from: "S0_available", to: "S1_investigate", when: "接受委託"}
    - {from: "S1_investigate", to: "S2_branch", when: "關鍵證據／物資齊備"}
    - {from: "S2_branch", to: "S3_resolved", when: "任一分支完成"}
  failure_rules: ["無永久失敗；戰鬥失敗回主城，進度保留至 S1"]
```

## 4. 獎勵與旗標
4,500 Col、針葉硬木炭 ×6。 寫入 `flag_f023_charcoal_supply_restored`。
