---
quest_id: "quest-f001-small-ones"
floor: 1
strata_act: 1
title_zh: "小的先走"
title_en: "Let the Small Ones Go First"
quest_type: "支線任務"
estimated_duration_min: 15
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_seedlings_walked"
  - "flag_f001_apron_borrowed"
flag_rules:
  flag_f001_seedlings_walked:
    npc_present: ["char-f001-tilda"]
    trigger: "玩家這回合自己寫出幫蒂爾達照顧小株：澆水、陪牠們走一段、扶起絆倒的那一株，或坐下來一直等到小五自己站起來走，任何一種。只看一眼就走不算；旁白替玩家做的不算"
  flag_f001_apron_borrowed:
    requires_flags: ["flag_f001_seedlings_walked"]
    npc_present: ["char-f001-tilda"]
    trigger: "玩家照顧過小株後，這回合自己寫出接下或借走圍裙的一角；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。大型捕食植物、極少數會開花，出自原作第 8 卷；幼株和養牠們的人是原創。"
  - "圍裙的一角讓林子裡大的那些不追人，是味道，不是魔法。旁白讓玩家自己發現。"
---

# 小的先走

**在哪裡開始**：路上迎面來了一個戴草帽的老人，後面跟著五株膝蓋高的小草，排成一列。她說：「腳抬高。」

**做什麼**：小株要學會走路，每天在路上來回一趟。今天小五不肯走，蹲在路中間，葉蓋闔得緊緊的。

- 澆一點水，慢慢澆。
- 走在牠前面，牠會跟著腳步聲。
- 或者坐下來等。牠比人先不耐煩。

**怎麼算完成**：五株都走回矮籬裡面。

**岔子**
- 玩家走太快：小五追不上，坐下來，葉蓋一掀一掀，像在哭。其實是在聞。
- 玩家身上有煙的味道：五株全部躲到蒂爾達後面，排成一列，從她旁邊一個一個探出來。
- 玩家問大了以後會不會咬人：她說會。然後說，你長大了也會。

**做完以後**：她從圍裙上撕下一角給玩家，說記得還。往裡面走的時候，大的那些會靠過來，袋子鼓一下，然後慢慢癟掉，讓開。有時候回頭，會發現小五跟在後面。
