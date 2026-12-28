---
quest_id: "quest-f001-old-thimble"
floor: 1
strata_act: 1
title_zh: "擦得很亮"
title_en: "Polished Bright"
quest_type: "支線任務"
estimated_duration_min: 15
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_thimble_found"
  - "flag_f001_thimble_returned"
flag_rules:
  flag_f001_thimble_found:
    requires_flags: ["flag_f001_shiny_left"]
    trigger: "玩家給過狗頭人東西以後，再回到近路的北段，這回合自己寫出從路邊的石頭上拿起那支舊頂針。只看到、只問是誰的不算；旁白替玩家做的不算"
  flag_f001_thimble_returned:
    npc_present: ["char-f001-gudrun"]
    trigger: "玩家身上有舊頂針，這回合自己寫出把它交給古德倫。只拿給她看、只問是不是她的不算；旁白替玩家做的不算"
afterwards:
  flag_f001_thimble_returned: "古德倫把頂針套上手指，敲了一下屋脊，聲音很小。她從裙子上扯下一顆扣子，在袖子上擦了擦，放進口袋，說明天要繞一點路。"
ai_assisted: true
ai_role: "AI 依本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務，接在《手上是空的那一隻》後面。那邊的結尾，狗頭人會在石頭上放一樣東西回送，這次放的是頂針。"
  - "不要由旁白或居民說出頂針是誰的。裡面刻著一個屋頂，讓玩家自己想。"
  - "古德倫不怪狗頭人，也不要安排誰去討伐牠們。"
---

# 擦得很亮

**在哪裡開始**：近路的北段，路邊那塊石頭。上次你留了一樣亮的東西給牠們，這次石頭上也放著一樣：一支舊頂針，擦得比新的還亮。

**做什麼**：拿起來，翻過來看。裡面刻著很小的一個屋頂。

沼裡有五個屋頂。其中一個，每天有人在掃。

**怎麼算完成**：頂針回到一根手指上。

**岔子**
- 玩家去問別人：布麗塔的手太冰，不用頂針。魯本說那是縫東西的人才有的，他不縫東西，他補土。沒有人會直接說出是誰的。
- 玩家想把它賣掉：沒有人收。羅夫翻過來看了看裡面，又推回來。
- 玩家把它放回石頭上：沒關係。下次經過還在，又更亮了一點。

**做完以後**：她說，比掉的時候亮。過幾天經過蘆葦窩，那一排最左邊空著的那一格，多了一顆扣子。
