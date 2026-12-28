---
quest_id: "quest-f001-muddy-boots"
floor: 1
strata_act: 1
title_zh: "左腳蟲丘，右腳泥塘"
title_en: "Left Foot, Right Foot"
quest_type: "支線任務"
estimated_duration_min: 5
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_horunka_reached"
  - "flag_f001_boots_cleaned"
flag_rules:
  flag_f001_horunka_reached:
    npc_present: ["char-f001-gret"]
    trigger: "玩家這回合自己寫出走進霍倫卡，或在村口跟葛蕾特說話。還在路上不算；旁白替玩家做的不算"
  flag_f001_boots_cleaned:
    requires_flags: ["flag_f001_horunka_reached"]
    npc_present: ["char-f001-gret"]
    trigger: "玩家到了霍倫卡後，這回合自己寫出刷靴子或洗靴子。只接下刷子不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。第一次走到霍倫卡的人都會遇到。flag_f001_horunka_reached 是跨區共用旗標，起點之鎮會用到。"
---

# 左腳蟲丘，右腳泥塘

**在哪裡開始**：霍倫卡村口。葛蕾特正在刮自己鞋底的泥。她先看玩家的鞋底，說出他踩過哪裡，指一下水桶，笑著走回鐘架。

**做什麼**：想刷就刷。刷子她願意借。泥塘的泥刷三下就掉，蟲丘的要等乾了再拍。

**怎麼算完成**：走到村子就算到了。靴子刷不刷都可以。

**岔子**
- 鞋底是乾淨的：她愣一下，問是不是飛來的。
- 玩家帶著傷：她不問，直接往旅店喊一聲，瑪爾特已經把湯盛好。

**做完以後**：村子裡的聲音一樣一樣回到耳朵裡：斧頭、井繩、有人在磨刀。肩膀比剛才低了一點。
