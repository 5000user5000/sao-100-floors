---
quest_id: "quest-f001-cows-first"
floor: 1
strata_act: 1
title_zh: "牛先走"
title_en: "Cows First"
quest_type: "支線任務"
estimated_duration_min: 10
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_cows_waited"
flag_rules:
  flag_f001_cows_waited:
    npc_present: ["char-f001-otto"]
    trigger: "玩家這回合自己寫出停下來，等牛群全部過完馬路才走。繞過去、催牠們、從中間穿過去不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。做的事就是不做事。"
---

# 牛先走

**在哪裡開始**：谷口村南邊的路上，牌子寫著：「牛先走。」七隻牛，一隻接一隻，慢慢走過來。最後面跟著一個戴草帽的人。

**做什麼**：站著，等牠們過完。每一隻的鈴聲不一樣，過完要一會兒。

**怎麼算完成**：第七隻也過去了。

**岔子**
- 玩家趕時間：從旁邊繞也過得去。帶頭的那隻會停下來看，全部的牛就都停下來看。
- 玩家從中間跑過去：牛散了。奧圖一隻一隻找，少一個音就往那邊走。幫他找回來也可以，那要花一整個下午。
- 有一隻停在玩家面前不走了：牠在聞麵包。給不給都可以，給了，其他六隻會知道。

**做完以後**：奧圖從後面走上來，把七隻的名字從後面往前念一遍。念到伯爵夫人，她已經走遠了，尾巴甩了一下。
