---
quest_id: "quest-f001-hand-me-the-wind"
floor: 1
strata_act: 1
title_zh: "讓一點"
title_en: "Give It a Little"
quest_type: "支線任務"
estimated_duration_min: 10
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_kite_held"
flag_rules:
  flag_f001_kite_held:
    npc_present: ["char-f001-hedwig"]
    trigger: "玩家這回合自己寫出接過海德薇的風箏線，並試著把線放出去或拉回來。只抬頭看不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。"
  - "風要有自己的意思：玩家拉緊，它就往下掉；讓一點，它就上去。一回合只變一次。"
---

# 讓一點

**在哪裡開始**：托爾巴納有一座風車只有塔身。上面飛著一只紅風箏，在谷口就看得到。

**做什麼**：海德薇站在塔下，手裡一條線。她會看你有沒有擋到風。沒有的話，她可能把線交給你。

**怎麼算完成**：線在你手裡，風箏還在天上。

**岔子**
- 玩家一直拉：線會叫，她說：「讓一點。」
- 線斷了：她不生氣。她說這是第四次，布都會掛在同一棵樹上。
- 沒有風：她把線放在你手上，說等。這樣也算在放風箏。

**做完以後**：她收下來補。最早的那塊紅布，只剩一個手掌大。
