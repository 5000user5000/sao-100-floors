---
quest_id: "quest-f001-both-ends"
floor: 1
strata_act: 1
title_zh: "兩端都要有人"
title_en: "Someone at the Other End"
quest_type: "支線任務"
estimated_duration_min: 10
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_rope_held"
flag_rules:
  flag_f001_rope_held:
    npc_present: ["char-f001-makabe"]
    trigger: "玩家這回合自己寫出替真壁拉住或踩住繩子的一頭，陪他量一段。只問數字不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。石頭上的字是誰磨掉的，沒有答案；問誰都說不知道。"
  - "真壁不是在做任務道具，他是真的想知道。不要給他頒獎。"
---

# 兩端都要有人

**在哪裡開始**：第二根里程石。齊腰高，正面是平的，背面也是平的。旁邊插著一根木樁，一個人在拉繩子，邊拉邊數。

**做什麼**：他量了兩次，差了十五步。他以為是自己數錯。看一會兒就看得出來：繩子一個人拉，中間會垂到草上。

站到木樁旁邊，把繩頭按住，等他走到另一端。他走很遠，變得很小。繩子忽然繃直了，在手裡輕輕跳了一下。那是他在另一端拉緊了。

**怎麼算完成**：有一段路，兩個人都知道它有多長。

**岔子**
- 玩家中途放手：繩子軟下去。過了一會兒，他從遠遠的地方走回來，說沒關係，剛好走一走。
- 玩家說選單上有地圖：他說知道，那個只告訴你在哪裡。
- 玩家想用步伐量：他很高興，兩個人各走一次，差了三步。他把兩個數字都記下來。

**做完以後**：他把今天的數字寫在石頭上，用的是炭，正面的正中間。下一次下雨就會不見。他說沒關係，下次再寫。

下過雨以後再來，石頭上真的又有一個數字，比上次少一步。
