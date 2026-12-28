---
quest_id: "quest-f001-keep-it-lit"
floor: 1
strata_act: 1
title_zh: "別讓它熄"
title_en: "Keep It Lit"
quest_type: "支線任務"
estimated_duration_min: 25
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_ember_taken"
  - "flag_f001_ember_lit"
flag_rules:
  flag_f001_ember_taken:
    npc_present: ["char-f001-bertha"]
    trigger: "玩家這回合自己寫出從蓓莎的火堆裝了炭火要帶走。只烤火、只加柴不算；旁白替玩家做的不算"
  flag_f001_ember_lit:
    requires_flags: ["flag_f001_ember_taken"]
    trigger: "玩家帶著炭火到了渡口，這回合自己寫出把火倒進火盆或點燃它。用別的火點也可以，但要先帶過蓓莎的火；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。"
  - "兩個人吵的是哪一句話，旁白不要說出來；玩家問，兩個人說的不一樣，都說得很有道理。"
  - "火熄了不算失敗，走回去再拿一次。走幾趟都可以。"
---

# 別讓它熄

**在哪裡開始**：牧人的石圈。火在中間，四十年沒有熄過。或者從另一頭開始：渡口有一個空的火盆，約爾格搓著手，說不冷。

**做什麼**：把上面的火帶到下面。用鐵籠子裝一點紅的，蓋半邊，慢慢走，一公里半，全是下坡。蓓莎只說一句：「別跑。」

路上會遇到的：
- 沒有字的石頭那裡風最大。把籠子提到背風的那一邊，離身體遠一點，或躲在石頭背後等一陣。
- 沒有風的窪地，火會自己亮起來。
- 快到河邊，草是濕的，不要放在地上。

**怎麼算完成**：渡口的火盆亮了。

**岔子**
- 玩家用跑的：籠子暗下去。回頭看，石圈那邊的煙還在。
- 下雨：蓓莎把自己的披肩解下來，那個縫成花的洞剛好可以透氣。
- 玩家半路遇到真壁，他也冷：分一點給他，籠子裡的不會變少。

**做完以後**：約爾格把手伸過去，烤了很久，罵了一句老太婆。他遞過來一條魚，說是多的，叫玩家順路帶上去。沒有人回頭往上走是順路的。那條魚用新的繩子綁著，綁得很漂亮。

傍晚他划去點橋墩的燈，第一次不用打火石。
