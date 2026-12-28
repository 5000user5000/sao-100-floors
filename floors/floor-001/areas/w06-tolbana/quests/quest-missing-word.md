---
quest_id: "quest-f001-missing-word"
floor: 1
strata_act: 1
title_zh: "少了一個字"
title_en: "One Word Short"
quest_type: "支線任務"
estimated_duration_min: 20
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_echo_heard"
  - "flag_f001_seventh_sack"
  - "flag_f001_city_has_bread"
flag_rules:
  flag_f001_echo_heard:
    trigger: "玩家這回合自己寫出對著谷道的回音壁喊話，並聽到回來的聲音。只是經過、只看岩壁不算；旁白替玩家做的不算"
  flag_f001_seventh_sack:
    npc_present: ["char-f001-rosalin"]
    trigger: "玩家這回合自己寫出幫羅莎琳綁那袋紅繩子的麵粉，或搬它上車。只是看、只是問不算；旁白替玩家做的不算"
  flag_f001_city_has_bread:
    npc_present: ["char-f001-rosalin"]
    trigger: "玩家這回合自己開口告訴羅莎琳，城裡其實有麵包。旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。話傳到遠處會走樣；城裡一直有麵包。"
  - "回音壁回來的話會少一個字。玩家喊「城裡沒麵包嗎」，回來的是「城裡……沒……麵包……」。"
  - "不要替玩家說破「所以是這樣來的」。他自己想到就好。"
  - "羅莎琳知道真相以後，第七袋還是照送。不要讓她停，也不要讓她難過。"
---

# 少了一個字

**在哪裡開始**：托爾巴納的麵包店。羅莎琳一聽到你從南邊來，就說：「城裡好可憐，聽說沒有麵包了。」

**做什麼**：門口七袋麵粉往南送，第七袋綁著紅繩子，是她聽說以後多加的。還差一個結。

谷道上有一面很平的岩壁，喊什麼，它就回什麼，只是會少一個字。

**怎麼算完成**：城裡有沒有麵包，你比誰都清楚。說不說，由你。

**岔子**
- 玩家沒有先聽過岩壁：也沒關係。直接告訴她城裡有麵包，一樣算。
- 玩家怕她白忙，叫她不要送了：她會說：「那今天已經綁好了。」每天都這樣說。
- 玩家想知道第七袋最後去哪裡：起點之鎮的荷妲常說，麵粉每天都多一點，她以為是秤壞了。

**做完以後**：她看著第七袋，想了一下，又把紅繩子綁緊一點：「那就當作他們今天比較餓。」
