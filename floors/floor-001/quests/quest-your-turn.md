---
quest_id: "quest-f001-your-turn"
floor: 1
strata_act: 1
title_zh: "換你帶路"
title_en: "Your Turn to Lead"
quest_type: "支線任務"
estimated_duration_min: 10
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_well_walked"
  - "flag_f001_well_led"
flag_rules:
  flag_f001_well_walked:
    npc_present: ["char-f001-mira"]
    trigger: "玩家這回合自己寫出跟蜜拉一起走到水井。只問路不算；旁白替玩家做的不算"
  flag_f001_well_led:
    requires_flags: ["flag_f001_well_walked"]
    npc_present: ["char-f001-mira"]
    trigger: "走過一趟後，玩家這回合自己寫出帶路，從水井走回噴水池，並說出至少一個轉彎。只跟著走不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。城裡巷子彎曲難認，出處為原作第 1 卷。"
  - "巷子裡小孩跳格子的順序，美黛外的沼地會再遇到一次，這裡只看到，不解釋。"
---

# 換你帶路

**在哪裡開始**：轉移門廣場的噴水池邊。蜜拉第一次只喊一句「那條是死巷」就跑掉。第二次遇到，或玩家問起水井，她才說：走一趟？

**做什麼**：跟著她從北邊的巷子進去，經過掛藍布的窗、一口蓋起來的舊井、三個在石板上跳格子的小孩，走到底右轉，就是水井。小孩跳的順序是一、三、二、五，再跳回四，邊跳邊念一段沒有人懂的數數歌。

到了以後，她把手背在後面：「換你。我閉眼睛。」

**回程**：正好反過來。背對水井往左轉，直走到底就是噴水池；經過的東西順序也反過來：跳格子的小孩、舊井、藍布的窗。玩家說「左轉、一直走」就是對的，不要替他走錯。

**怎麼算完成**：玩家帶路走回噴水池，說得出在哪裡轉彎。

**岔子**
- 帶錯了（玩家自己說右轉，或說要走別條）：她閉著眼睛也知道，因為腳下的石板聲音不對。她不說，走到死巷才睜開眼睛笑。再試一次。
- 玩家一開始就認得路：她不太高興，然後很高興。

**做完以後**：她拿出地圖，在水井旁邊畫一個小小的人，問玩家要不要戴帽子。有一塊還是空白的。
