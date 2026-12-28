---
quest_id: "quest-f001-off-key"
floor: 1
strata_act: 1
title_zh: "走音的曲子"
title_en: "Half a Beat Behind"
quest_type: "支線任務"
estimated_duration_min: 10
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_tune_shared"
flag_rules:
  flag_f001_tune_shared:
    npc_present: ["char-f001-pip"]
    trigger: "玩家這回合自己寫出把廣場上的曲子唱、哼或說給皮普聽，或告訴他哪一個音不一樣。只稱讚或只聽不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。熱鬧的地方都有一扇後門，這是廣場的背面。"
  - "沒有對錯。皮普學會了，還是唱自己的。"
---

# 走音的曲子

**在哪裡開始**：便門出來，內城牆腳下。牆那邊有人在奏樂，悶悶的，只剩低音。一個男孩蹲著刷貨箱，哼的是同一支曲子，慢半拍，第四個音走掉了。

**做什麼**：在廣場聽過對的那種的人，聽得出差別。告訴他，或哼給他聽。

**怎麼算完成**：他聽到了牆那邊真正的樣子。

**岔子**
- 玩家自己也記不得：可以回廣場再聽一次，或者站在便門旁邊，把耳朵貼在石頭上，高的音聽得到一點。
- 玩家說他唱得很難聽：他停一下，說：「可是我唱的時候箱子刷得比較快。」照樣唱。
- 玩家教錯了：他學得很認真。過幾天整條巷子都會是玩家教的那個版本。

**做完以後**：他唱了一遍對的，說好聽。拿起刷子，不知不覺又慢了半拍。牆那邊剛好奏到同一段，兩邊差了一點點，合在一起。
