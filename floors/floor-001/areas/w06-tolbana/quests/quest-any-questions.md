---
quest_id: "quest-f001-any-questions"
floor: 1
strata_act: 1
title_zh: "有沒有問題"
title_en: "Any Questions"
quest_type: "支線任務"
estimated_duration_min: 10
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_hand_raised"
flag_rules:
  flag_f001_hand_raised:
    npc_present: ["char-f001-itakura"]
    trigger: "玩家這回合自己寫出在會場舉手或開口問一個問題，或散會以後去找板倉問，問什麼都算。只坐著聽不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。托爾巴納有半圓形的會場，出處為 Progressive 第 2 卷；原作的會議、人物和對話不重寫，也不影射。"
  - "板倉怎麼回答都答不完整。讓別人接話，不要讓他忽然變厲害。"
---

# 有沒有問題

**在哪裡開始**：傍晚的半圓會場。門口一塊牌子：「開會中，請小聲。」其實沒有人在說話。

**做什麼**：坐下來。聽他講到第二頁。最後他會問：「有沒有問題？」然後是一段很長的安靜。

**怎麼算完成**：有人舉手。

**岔子**
- 玩家問很難的問題：他翻紙，翻到第四頁背面。上面寫著一模一樣的問題。
- 玩家問要不要先吃飯：大家都笑了，會就散了。
- 玩家不想在這裡問：散會以後去找他也算，他會站起來回答。

**做完以後**：隔天會議多了兩個人舉手。板倉的紙從四頁變成一頁，正面是空的。
