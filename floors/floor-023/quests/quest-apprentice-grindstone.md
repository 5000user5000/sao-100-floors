---
quest_id: "quest-f023-apprentice-grindstone"
floor: 23
strata_act: 3
title_zh: "學徒的砥石"
title_en: "The Apprentice Grindstone"
quest_type: "支線 / 生活技"
estimated_duration_min: 50
cross_floor_thread: ""
prerequisites: ["抵達鍛冶橫丁", "建議等級 Lv.37–40"]
world_flags_set: ["flag_f023_apprentice_grindstone_found"]
ai_assisted: true
ai_workflow: "AI 協助擴寫，經層主方向整合"
human_curator: "@roblox01011"
---

# 📜 學徒的砥石【本計畫原創】

## 1. 核心
研磨學徒弄丟了師父的祖傳砥石——其實是被黑岩掘鼠拖進花原礦脈。找回砥石不難，難的是學徒不敢說自己把砥石放在礦脈邊偷懶午睡。

## 2. 分支（有代價）
- **A 直接找回**：清掘鼠巢取回砥石，學徒坦白，師父罰他磨一百把刀。
- **B 替他圓謊**：謊稱砥石借給別家工坊，短期無事，學徒心虛影響後續研磨服務品質。
- **C 新砥石**（生活技）：以湖底銀沙與黑岩重做砥石，性能更好，舊砥石成為傳聞。

## 3. 狀態機（引擎可載入規格）
```yaml
quest_state_machine:
  quest_id: "quest-f023-apprentice-grindstone"
  initial_state: "S0_available"
  states:
    - {id: "S0_available", note: "NPC 發布委託"}
    - {id: "S1_investigate", note: "調查／採集／護送進行中"}
    - {id: "S2_branch", note: "分支抉擇點，代價在此鎖定"}
    - {id: "S3_resolved", note: "結算獎勵與 NPC 態度", set_flag: "flag_f023_apprentice_grindstone_found"}
  transitions:
    - {from: "S0_available", to: "S1_investigate", when: "接受委託"}
    - {from: "S1_investigate", to: "S2_branch", when: "關鍵證據／物資齊備"}
    - {from: "S2_branch", to: "S3_resolved", when: "任一分支完成"}
  failure_rules: ["無永久失敗；戰鬥失敗回主城，進度保留至 S1"]
```

## 4. 獎勵與旗標
3,600 Col、研磨服務折扣（永久）。 寫入 `flag_f023_apprentice_grindstone_found`。
