---
quest_id: "quest-f001-lamp-before-dark"
floor: 1
strata_act: 1
title_zh: "天黑前的燈"
title_en: "A Lamp Before Dark"
quest_type: "支線任務"
estimated_duration_min: 15
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_lamp_taken"
  - "flag_f001_lamp_hung"
flag_rules:
  flag_f001_lamp_taken:
    npc_present: ["char-f001-udo"]
    trigger: "玩家這回合自己寫出從烏多那裡拿起樹樁上的燈。只問話不算；旁白替玩家做的不算"
  flag_f001_lamp_hung:
    requires_flags: ["flag_f001_lamp_taken"]
    trigger: "玩家拿了燈以後，這回合自己寫出把燈掛在有三道刀痕的樹上。掛在別的樹上不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。往霍倫卡的林間小徑像迷宮，出處為原作第 8 卷；刀痕與掛燈為原創。"
  - "之後發生大事時會再用到這盞燈，所以平常就要碰過一次。"
---

# 天黑前的燈

**在哪裡開始**：林緣炭窯。樹樁上放著一盞點好的燈，燒炭的人自己不用。他不說要做什麼。玩家問起，或拿起來看，他說：「岔林，有刀痕的那棵。天黑前。」早一點去掛也可以，燈油夠燒到半夜。

**做什麼**：提著燈往前走到岔林，三條小路，找到砍了三道刀痕的樹，掛上去。樹枝上有一截磨得發亮的鐵鉤，每天都有燈掛在那裡。

**怎麼算完成**：燈掛上去。

**岔子**
- 掛錯了樹：玩家會繞一圈，從同一個路口出來，看見自己掛的燈還亮著，在錯的那一邊。移過去就好。
- 白天就掛好了：火在日光裡幾乎看不見。葛蕾特傍晚敲第一下，抬頭看見林子裡有光，就只敲了三下。
- 天已經黑了：葛蕾特的鐘聲還在敲，三下、停、又三下。她在等燈。掛上去，鐘就停了。
- 燈在路上滅了：往回走幾步，炭窯的火還在。烏多重新點好，什麼也沒說。

**做完以後**：鐘聲三下，很慢。過一會兒，林子深處有人說話的聲音，兩個採藥的揹著籃子走出來，看見燈，沒看見玩家，直接往村子去了。
