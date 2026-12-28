---
quest_id: "quest-f001-fourth-bowl"
floor: 1
strata_act: 1
title_zh: "第四碗"
title_en: "The Fourth Bowl"
quest_type: "支線任務"
estimated_duration_min: 30
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_fourth_seat_sat"
  - "flag_f001_fourth_told"
flag_rules:
  flag_f001_fourth_seat_sat:
    npc_present: ["char-f001-kuga"]
    trigger: "玩家這回合自己寫出在那張桌子的第四個位子坐下，或問第四碗是誰的。旁白替玩家做的不算"
  flag_f001_fourth_told:
    npc_present: ["char-f001-nishina"]
    trigger: "玩家這回合自己開口告訴仁科，第四碗是點給他的，或那三個人在等他。只問他是誰、只打招呼不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。接《只差一個》裡沒有回來的第四隊。"
  - "三個人在噴水池邊的桌子，仁科在鎮東農家。三個人不知道他就在同一個鎮；仁科每天都看得到他們，只是以為第四碗是點來提醒自己他不在。"
  - "不要讓玩家把人拉過去。仁科聽完，自己決定；通常當天傍晚，他用走的走過去。"
  - "見面那一幕很短：沒有人說話，湯推過去，他問湯冷了嗎。不要哭成一團。"
---

# 第四碗

**在哪裡開始**：噴水池邊一張桌子，四個位子，三個人，四碗湯。

**做什麼**：他們是從起點之鎮北門出來的第四隊。跑到一半，三個人坐下來喘，最前面那一個沒有停。他們在最顯眼的地方等，每餐都點對人數。

鎮東的農家，樓上有一間沒掛招牌的房間。每天傍晚，有個人站在牧草地邊邊，看著噴水池那邊的燈。

**怎麼算完成**：他天天看著那張桌子，只有一件事不知道：第四碗是點給他的。告訴他。

**岔子**
- 玩家先遇到仁科：他說沒有在等誰。說得太快了。
- 玩家先跟三個人說：他們同時站起來，又同時坐下。久我說：「先不要去。他會自己走過來。」
- 玩家回北門告訴三浦：他會把炭筆放下，說那一道不用再描了。

**做完以後**：桌子還是四碗。第四碗是熱的。
