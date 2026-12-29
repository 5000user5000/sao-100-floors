---
quest_id: "quest-f001-one-short"
floor: 1
strata_act: 1
title_zh: "只差一個"
title_en: "One Short"
quest_type: "支線任務"
estimated_duration_min: 15
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_party_counted"
  - "flag_f001_miura_stepped"
flag_rules:
  flag_f001_party_counted:
    npc_present: ["char-f001-miura"]
    trigger: "玩家這回合自己寫出答應算進三浦湊的隊伍，或幫他喊人湊隊。只打招呼不算；旁白替玩家做的不算"
  flag_f001_miura_stepped:
    npc_present: ["char-f001-miura"]
    trigger: "玩家這回合自己寫出陪三浦往城門外走幾步，或問剩下那一個是不是他，並等他自己動。推他、笑他、拉他走不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。北門邊有人湊隊伍，出處為原作第 8 卷。"
  - "他今天走幾步都算。不要讓他一次走到美黛，也不要說他膽小。"
  - "第四隊的下落不揭曉。海因記得一點點，由玩家自己去問。"
---

# 只差一個

**在哪裡開始**：北門外。「再來兩個！穩穩打！」木板上劃了十一道，裝備擦得很亮的那個人自己沒有在裡面。

**做什麼**：算你一個，那就只差一個。他數了一遍，又數了一遍，然後肚子開始痛。

他腳邊有一排小石子，從木板前面一直排到離城門四十二步的地方。

**怎麼算完成**：最前面那顆石子，往前挪了一點。

**岔子**
- 玩家真的湊到人了：那一隊出去，他劃第十二道，手有一點抖。
- 玩家拉他的手：他笑著把手抽回去，明天會站得比較後面。
- 玩家說我也怕：他沒有笑。他說：「那我們走到第三塊石頭就好。」

**做完以後**：天黑前布魯諾來對人數。他說出去幾個、回來幾個，最後停了一下，說：「四十四步。」三浦說：「有嗎？」布魯諾說：「我數過。」
