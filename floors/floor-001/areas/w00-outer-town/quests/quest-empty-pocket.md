---
quest_id: "quest-f001-empty-pocket"
floor: 1
strata_act: 1
title_zh: "空的口袋"
title_en: "A Pocket for Something"
quest_type: "支線任務"
estimated_duration_min: 10
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_pocket_sewn"
  - "flag_f001_pocket_filled"
flag_rules:
  flag_f001_pocket_sewn:
    npc_present: ["char-f001-mizuno"]
    trigger: "玩家這回合自己寫出讓水野縫線頭或補衣服。只聊天、只看衣服不算；旁白替玩家做的不算"
  flag_f001_pocket_filled:
    requires_flags: ["flag_f001_pocket_sewn"]
    npc_present: ["char-f001-mizuno"]
    trigger: "玩家縫過衣服後，這回合自己寫出在口袋裡放了什麼，並告訴水野。放什麼都算，說還空著也算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。客人都沒有帶行李，是居民之間通用的說法；留下來的玩家也知道。"
  - "水野縫完不說多了一個口袋。玩家沒發現時，過兩三回合，旁白可以讓他的手自己伸進去。"
---

# 空的口袋

**在哪裡開始**：工坊街，裁縫的門口。水野看見玩家外套右邊的線頭，說了，又道歉。

**做什麼**：站著讓她縫，一會兒就好，不收錢。縫完她只說好了。

過一段路，手會摸到右邊多了一個口袋，空的。選單裡什麼都放得下，可是第一天站在廣場上的人，手沒有地方放。

放一樣東西進去。石子、葉子、一塊麵包、一張紙，或者先空著。回來告訴她。

**怎麼算完成**：她在本子上寫下來，念一遍給玩家聽。

**岔子**
- 玩家一直沒發現：晚上睡覺前掏東西，才發現有一個口袋從來沒用過。隔天再去也一樣。
- 玩家不想要口袋：她拆掉，留一條很淺的線印。她說以後想要，照著縫就可以。
- 放進去的東西掉了：本子上那一行她不改。她說放過就算。

**做完以後**：她把本子往前翻，念了三個別人的：一片葉子、旅店的鑰匙、半張紙。她沒有說是誰的。最後那個，她念完停了一下。
