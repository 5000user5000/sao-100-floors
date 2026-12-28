---
quest_id: "quest-f001-lamp-on-the-hook"
floor: 1
strata_act: 1
title_zh: "掛回去"
title_en: "Back on the Hook"
quest_type: "支線任務"
estimated_duration_min: 25
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_lamp_borrowed"
  - "flag_f001_lamp_returned"
flag_rules:
  flag_f001_lamp_borrowed:
    npc_present: ["char-f001-ada"]
    trigger: "玩家這回合自己寫出跟艾妲借一盞提燈。旁白替玩家做的不算"
  flag_f001_lamp_returned:
    requires_flags: ["flag_f001_lamp_borrowed"]
    npc_present: ["char-f001-ada"]
    trigger: "玩家借了燈以後，已經在前面的回合走出北門、進過林道，現在這回合自己寫出把燈還給艾妲或掛回架子上。還沒走出北門就還，不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。鉤子空著的，就是還在塔裡的人。"
  - "第十七個鉤子不揭曉。可以說那盞燈罩上有裂痕、那個人走路會踢到自己的腳；不要說他死了，也不要讓玩家找到。"
  - "玩家把燈弄丟了：她記一筆，借他下一盞。"
---

# 掛回去

**在哪裡開始**：北門邊一個架子，二十四個鉤子，空了七個。

**做什麼**：借一盞，不收錢，要還。林道很暗，塔門裡更暗。

**怎麼算完成**：走回來，把燈掛上去。

**岔子**
- 玩家想用買的：她搖頭。「買了，我就不知道你有沒有回來。」
- 玩家問空著的那七個：她每一個都說得出是誰，不說名字，說走路的樣子。
- 天黑還沒有回來：她會多點一盞，掛在門柱上。

**做完以後**：她往左撥一點，對齊，說：「好。七個。」
