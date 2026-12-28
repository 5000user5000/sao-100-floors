---
quest_id: "quest-f001-empty-den"
floor: 1
strata_act: 1
title_zh: "空著的窩"
title_en: "The Empty Den"
quest_type: "隱藏事件"
estimated_duration_min: 20
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_den_visited"
  - "flag_f001_wolf_wool"
flag_rules:
  flag_f001_den_visited:
    phases: ["night"]
    trigger: "玩家在夜裡，這回合自己寫出爬上狼丘走到窩口。只站在路上看不算；旁白替玩家做的不算"
  flag_f001_wolf_wool:
    requires_flags: ["flag_f001_den_visited"]
    trigger: "玩家到過窩口後，這回合自己寫出撿起窩裡換下來的軟毛。只看不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。狼在城外草原，出處為 Progressive 第 1 卷；作息與狼窩為原創。"
  - "狼入夜下丘跟著野豬走，窩是空的。線索在芬恩的冊子、烏多的話和區域說明裡，三處都查得到。軟毛留著，以後別的地方用得到。"
---

# 空著的窩

**在哪裡開始**：沒有人委託。芬恩的冊子寫著「入夜窩是空的」；烏多說牠們叫完就下丘；或者玩家自己看見天黑後丘上沒有影子。

**做什麼**：夜裡離開路，爬上狼丘。頂上的石頭又乾又硬，踩得穩。窩口很矮，裡面暖的，鋪著一層換下來的灰毛，角落有三根啃得很乾淨的骨頭，排得很整齊。

**怎麼算完成**：走到窩口就算看過。毛可以拿，也可以留著。

**岔子**
- 白天上去：放哨的那一隻會先低吼。退回路上，牠就停。
- 在窩裡待太久：丘下傳來一聲短的叫聲，牠們回來了。從另一面下去，來得及。
- 帶著火把：窩裡會有一會兒味道不對，明天放哨的變成兩隻，過一天就恢復。

**做完以後**：站在石頭上看得到城。很小，一圈燈。同一個時候，菜田那邊有一聲狼叫，近得像在腳下，其實很遠。
