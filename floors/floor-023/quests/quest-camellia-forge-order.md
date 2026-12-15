---
quest_id: "quest-f023-camellia-forge-order"
floor: 23
strata_act: 3
title_zh: "山茶花的訂單"
title_en: "The Camellia Order"
quest_type: "支線"
estimated_duration_min: 50
cross_floor_thread: "啟第 24 層接口 flag_f023_forge_order_to_f024"
prerequisites: ["抵達鍛冶橫丁", "建議等級 Lv.37–40"]
world_flags_set: ["flag_f023_forge_order_to_f024"]
ai_assisted: true
ai_workflow: "AI 協助擴寫，經層主方向整合"
human_curator: "@roblox01011"
---

# 📜 山茶花的訂單【本計畫原創】

## 1. 核心
一張沒有署名的訂單：要一把刃紋如山茶花的劍，交期卻在花季結束前。鍛冶師懷疑訂單來自上層（24 層方向），學徒想接、師父想退——接了可能趕不上前線訂單，退了可能錯過讓工坊揚名的機會。

## 2. 分支（有代價）
- **A 接單趕工**：玩家協助採黑岩與湖底銀沙，劍成，花原驛傳出名聲；前線訂單延誤一日，工坊價格微漲。
- **B 退單守約**：專心前線訂單，工匠態度提升，訂單轉交上層——旗標照樣寫入，24 層可接續此訂單線索。
- **C 兩單並行**（需完成《炭道斷續》）：以恢復的炭供應同時趕兩單，最耗時間，獎勵最佳。

## 3. 狀態機（引擎可載入規格）
```yaml
quest_state_machine:
  quest_id: "quest-f023-camellia-forge-order"
  initial_state: "S0_available"
  states:
    - {id: "S0_available", note: "NPC 發布委託"}
    - {id: "S1_investigate", note: "調查／採集／護送進行中"}
    - {id: "S2_branch", note: "分支抉擇點，代價在此鎖定"}
    - {id: "S3_resolved", note: "結算獎勵與 NPC 態度", set_flag: "flag_f023_forge_order_to_f024"}
  transitions:
    - {from: "S0_available", to: "S1_investigate", when: "接受委託"}
    - {from: "S1_investigate", to: "S2_branch", when: "關鍵證據／物資齊備"}
    - {from: "S2_branch", to: "S3_resolved", when: "任一分支完成"}
  failure_rules: ["無永久失敗；戰鬥失敗回主城，進度保留至 S1"]
```

## 4. 獎勵與旗標
5,000 Col、黑岩重鐵 ×3。旗標為給第 24 層的接口，不預設其主題。 寫入 `flag_f023_forge_order_to_f024`。
