---
quest_id: "quest-f001-night-visitors"
floor: 1
strata_act: 1
title_zh: "昨晚誰來過"
title_en: "Last Night’s Visitors"
quest_type: "支線任務"
estimated_duration_min: 20
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_rail_held"
  - "flag_f001_tracks_followed"
  - "flag_f001_herd_seen"
  - "flag_f001_visitors_told"
flag_rules:
  flag_f001_rail_held:
    npc_present: ["char-f001-otsuki"]
    trigger: "玩家這回合自己寫出幫大槻扶住柱子或欄杆。只看、只問話不算；旁白替玩家做的不算"
  flag_f001_tracks_followed:
    trigger: "玩家這回合自己寫出跟著蹄印走，或蹲下來看蹄印往哪裡去。只沿路走不算；旁白替玩家做的不算"
  flag_f001_herd_seen:
    requires_flags: ["flag_f001_tracks_followed"]
    trigger: "玩家跟過蹄印後，這回合自己寫出在草地、獨木橋或泥塘看著野豬群。那個時段牠們真的在那裡才算；旁白替玩家做的不算"
  flag_f001_visitors_told:
    requires_flags: ["flag_f001_herd_seen"]
    npc_present: ["char-f001-otsuki"]
    trigger: "玩家看過野豬群後，這回合自己寫出告訴大槻牠們在哪裡、在做什麼。只回到菜田不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。青野豬不先動手、衝撞前刨地，出處為原作第 8 卷；夜裡翻菜田是原創。"
  - "重點是看，不是打。野豬的位置照區域 README 的時段：清晨獨木橋、白天草地、傍晚泥塘、下雨泥塘、夜裡菜田。"
---

# 昨晚誰來過

**在哪裡開始**：西北門外被翻開的菜田。大槻一個人在扶欄杆，扶了這頭倒那頭。他不會開口求助。玩家伸手扶了，或看久了，他才說：昨晚又來過。

**做什麼**：

1. 田尾倒掉的欄杆外面有一排蹄印，兩瓣的，邊緣還是濕的，往前走。
2. 跟著走。早上走到獨木橋，白天在草地，傍晚或下雨時一路到泥塘。中間經過蟲丘，蹄印會繞開軟的地方，照著走就對。
3. 看見牠們。五六頭，低著頭，其中一頭會先抬起頭看人，再繼續做自己的事。玩家想看多久都可以。
4. 回去告訴大槻。

**大槻的反應**：他停下手，問的不是有幾頭，是牠們在做什麼。聽完，他說：「原來牠們白天也要上班。」然後把那根柱子敲進去最後一下。

**怎麼算完成**：說出牠們在哪裡、在做什麼，一句就夠。

**岔子**
- 玩家去殺了一頭：大槻不罵人，只問是哪一頭。隔天晚上照樣有牠們來，少一頭，他看得出來。
- 走到一半天黑了：牠們已經往回走，玩家會在路上迎面遇到。往路邊站，牠們自己會過去。
- 沒有人扶欄杆就先去追：回來時大槻自己扶好了，照樣想聽。

**做完以後**：漢諾喊吃飯。玩家可以坐下來喝一碗湯，也可以走。天色暗下來，漢諾看了一眼田尾，沒有說話，把燈移遠了一點。
