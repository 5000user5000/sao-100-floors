---
quest_id: "quest-f029-missing-weight"
floor: 29
strata_act: 3
recommended_level: 43
title_zh: "秤上少了一人"
title_en: "The missing weight"
quest_type: "支線任務"
estimated_duration_min: 9
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f029_missing_weight_done"
ai_assisted: true
ai_workflow: "AI 依層主需求補寫並實作，已由層主逐字審閱"
human_curator: "@dick12339-arch"
ai_role: "故事、互動、存檔和遊戲測試"
human_reviewed: true
---

# 秤上少了一人

公秤的指針短了三格。沿東岸追查貨單，找出失蹤的乘客。

## 調查順序

在渡誌追蹤，或直接到第一站互動。下列座標依序為東、北，單位為公尺。

1. **公秤亭 [10, -124]**　檢查空秤。秤上留了貨單。銅纜五格，救生艇三格，濕網兩格。出港只記七格，有人把「一名乘客」劃掉了。
2. **纜工的貨架 [53, -138]**　核對纜捲。纜捲下壓著一行歪歪扭扭的小字。「我不夠高，算貨物就好。」角落畫了一艘朝東的小艇。
3. **擱淺的救生艇 [213, -27]**　找救生艇的乘客。艇身刻著十幾道逐年長高的記號，最後一道是昨天。旁邊有張新貨單。「謝謝，那天搭便船的小孩現在是舵手了。」
4. **公秤亭 [10, -124]**　重配回港砝碼。銅纜跟濕網還在船上，救生艇已經放下水。舵手佔一格。秤上要留幾格？

## 結果與報酬

完成可得 650 Col 和 船銅絲 ×2、藍晶鹽 ×2。

五格銅纜、兩格濕網和一格舵手共八格。選錯可回公秤重試。

每階段存入本層存檔 `voyage.step.rope`。結局只發一次獎勵，不改共用旗標，也不影響第 30 層。
