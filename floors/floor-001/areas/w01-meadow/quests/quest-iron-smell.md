---
quest_id: "quest-f001-iron-smell"
floor: 1
strata_act: 1
title_zh: "水聲"
title_en: "The Sound of Water"
quest_type: "隱藏事件"
estimated_duration_min: 15
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_iron_left"
  - "flag_f001_deer_seen"
  - "flag_f001_iron_back"
flag_rules:
  flag_f001_iron_left:
    trigger: "玩家這回合自己寫出把身上的武器和鐵的東西都寄放在樺皮旅店，或放在別的地方。只放下武器、還穿著盔甲不算；旁白替玩家做的不算"
  flag_f001_deer_seen:
    requires_flags: ["flag_f001_iron_left"]
    phases: ["morning"]
    trigger: "玩家身上沒有鐵，在清晨，這回合自己寫出走到村後的水窪，安靜地等或看。帶著武器去不算，寄放過又拿回來帶在身上也不算；旁白替玩家做的不算"
  flag_f001_iron_back:
    requires_flags: ["flag_f001_iron_left"]
    trigger: "玩家這回合自己寫出把寄放的武器和鐵的東西拿回來。只問還在不在、只說之後再拿都不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創。沒有人委託，也不提示。"
  - "守夜的伯恩說村裡沒有鹿，因為他從不離開長槍；伊爾莎說天天來。兩個人說的都是真的。"
---

# 水聲

**在哪裡開始**：不開始。清晨在霍倫卡，旅店後面聽得到水聲。帶著劍走過去，只看到水面還在晃，旁邊幾個小蹄印。

**問得到的**：伯恩說村裡沒有鹿，他守了九年。伊爾莎說，鹿啊，不是天天來嗎。她每天怎麼去的，她會照實說：天沒亮，提著籃子，別的什麼也沒帶。她的扣子是木頭的。

**做什麼**：把身上的鐵都放下，天剛亮時走過去，等。

**看得到的**：霧貼著水面。對面的草先動，然後是一隻母鹿，低頭喝水，後面跟著一隻還站不穩的。牠看了玩家一眼，繼續喝。

**寫三句就停。** 玩家不動，牠們就多待一會兒。伸手或走近，牠們就走，走得不急。

**岔子**
- 忘了口袋裡有一枚鐵釘：水聲停了。拿出來放在地上，明天再來。
- 帶朋友一起：可以，每個人都一樣要放下。

- 等到一半想把劍拿回來：隨時可以，瑪爾特照原樣還。帶著劍再去，又只剩蹄印。

**做完以後**：不用告訴誰。告訴伯恩，他會想很久，然後說他明天把槍靠在牆上試試看。隔天他還是帶著。
