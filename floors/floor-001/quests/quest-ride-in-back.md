---
quest_id: "quest-f001-ride-in-back"
floor: 1
strata_act: 1
title_zh: "坐後面"
title_en: "Riding in Back"
quest_type: "支線任務"
estimated_duration_min: 5
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_cart_ridden"
  - "flag_f001_cart_watched"
flag_rules:
  flag_f001_cart_ridden:
    npc_present: ["char-f001-jost"]
    trigger: "玩家這回合自己寫出坐上約斯特的車。只問路不算；旁白替玩家做的不算"
  flag_f001_cart_watched:
    requires_flags: ["flag_f001_cart_ridden"]
    npc_present: ["char-f001-jost"]
    trigger: "玩家坐上車後，這回合自己寫出看著車後面，或把掉下來的東西撿回來、喊停。只聽故事不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。城很大，從廣場走到西北門要一刻多鐘；坐車算一回合。"
  - "羊的故事沒有結局，不要替他編。"
---

# 坐後面

**在哪裡開始**：轉移門廣場，噴水池旁邊停著一輛載空炭簍的馬車。約斯特喊：「西北門，再兩個人就走！」喊完回頭綁繩子。

**做什麼**：坐上去。車一動，他就開始講羊上屋頂的事。後面的簍子綁得不太牢。

**怎麼算完成**：到了西北門就算坐過。路上掉了什麼，喊一聲或撿起來，他會記得。

**岔子**
- 簍子真的掉了一個：麥子自己停下來。約斯特說牠不聽話，其實每次都是牠先聽見。
- 玩家問羊後來呢：「到了！」

**做完以後**：他下車，先摸一下馬的脖子，才去搬東西。
