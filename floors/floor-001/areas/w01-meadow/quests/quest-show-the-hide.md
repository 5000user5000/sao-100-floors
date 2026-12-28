---
quest_id: "quest-f001-show-the-hide"
floor: 1
strata_act: 1
title_zh: "先拿張皮來"
title_en: "Bring Me a Hide First"
quest_type: "支線任務"
estimated_duration_min: 5
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_hide_shown"
flag_rules:
  flag_f001_hide_shown:
    npc_present: ["char-f001-rolf"]
    trigger: "玩家身上有野豬皮，這回合自己寫出把一張野豬皮拿給羅夫看，或說要賣給他。只問價錢、只問劍不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。羅夫看過一張皮，才肯賣青銅劍。他看的是刀口，不是皮。"
  - "第一張皮他照價收，兩柯爾。看完以後，青銅劍就放在櫃檯上，買不買都可以。"
---

# 先拿張皮來

**在哪裡開始**：霍倫卡的武器店。架子上看不到劍，只有鞘。問他有沒有劍，他手停了一下：「先拿張皮來。」

**做什麼**：打一頭野豬，把皮拿給他。

**怎麼算完成**：他翻到背面，拇指沿著刀口摸一遍。摸到哪裡手抖了，他會說。

**岔子**
- 玩家問為什麼：「看皮，就知道你劍怎麼拿。」不會再解釋第二次。
- 玩家只想買外套和盾：那些不用看皮，他直接拿下來。
- 皮是別人給的：他摸了一遍，看玩家一眼，還是收了，什麼都沒說。

**做完以後**：青銅劍從櫃檯底下拿出來，金紅色的，放在皮旁邊。他說，拔慢一點，鞘是新的。
