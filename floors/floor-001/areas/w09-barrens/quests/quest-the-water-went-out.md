---
quest_id: "quest-f001-the-water-went-out"
floor: 1
strata_act: 1
title_zh: "出去的水"
title_en: "The Water Went Out"
quest_type: "支線任務"
estimated_duration_min: 25
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_water_heard"
  - "flag_f001_nilo_told"
flag_rules:
  flag_f001_water_heard:
    trigger: "玩家這回合自己寫出在那塊平石頭上趴下來或把耳朵貼在地上聽。站著聽、問別人都不算；旁白替玩家做的不算"
  flag_f001_nilo_told:
    npc_present: ["char-f001-nilo"]
    trigger: "玩家聽過水聲以後，這回合自己寫出告訴尼洛水在地底下，或水往南走"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。先聽見再回去說，或先認識尼洛再去聽，都可以。"
  - "旁白不說這裡以前是湖。玩家看過大廳地上的圖、柱子上的白印，自己說出來最好。"
  - "水不會在這個任務裡回來。也不要說它永遠不會回來。"
---

# 出去的水

**在哪裡開始**：荒野中間有一座碼頭，伸出去三十步，底下是乾的。一個老人坐在尾端釣魚。他說水只是出去了。

**做什麼**：往谷口村的方向走，路邊有一塊平平的石頭，邊上被很多隻手磨過。趴下來聽。

**怎麼算完成**：很深的地方，水在走，往南。你走回去告訴他。

**岔子**
- 玩家聽不到：把旁邊的人叫開，等風停。再趴一次。
- 玩家直接跟尼洛說這裡以前是湖：他點頭，說你也看出來了。然後問你要不要坐一下。
- 玩家說水不會回來了：他說喔。過了一會兒，他把線收起來，換了一個餌，又放下去。

**做完以後**：他站起來，把綁船的繩子又放長了一截。那天晚上，桅杆上的燈亮得比平常早。
