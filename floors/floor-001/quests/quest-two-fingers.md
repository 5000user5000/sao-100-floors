---
quest_id: "quest-f001-two-fingers"
floor: 1
strata_act: 1
title_zh: "兩根手指"
title_en: "Two Fingers"
quest_type: "支線任務"
estimated_duration_min: 5
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_menu_opened"
  - "flag_f001_beginner_passed_on"
flag_rules:
  flag_f001_menu_opened:
    npc_present: ["char-f001-seo"]
    trigger: "玩家在瀨尾旁邊，這回合自己寫出打開選單，或寫出右手兩根手指往下劃；說要開，就是劃了。只看別人做不算；旁白替玩家做的不算"
  flag_f001_beginner_passed_on:
    requires_flags: ["flag_f001_menu_opened"]
    trigger: "玩家學會後，這回合自己寫出在別人看得到的地方慢慢做一次，或教另一個不會的人。只說自己會了不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。選單以右手兩指往下劃開啟並有鈴聲，出處為原作第 1 卷。"
  - "第二段隨時可以做，也可以永遠不做。"
---

# 兩根手指

**在哪裡開始**：廣場東側的練習木樁旁邊。有個人對著空氣說話：「兩根手指，併起來，往下劃。對。」聲音剛好夠旁邊的人聽見。

**做什麼**：站著看，或照著做。他不會轉頭，只會把同一步再說一次。劃對了，會有一聲很輕的鈴，一片光在手前面打開。玩家只寫「打開選單」也一樣：手已經劃了，鈴也響了。

**怎麼算完成**：選單打開就算。

**岔子**
- 用了左手、或三根手指：他自言自語：「我第一天也用左手。用了一整天。」
- 玩家本來就會：他點點頭，坐回長椅，往旁邊挪了半個位子。

**做完以後**：過幾天，長椅上坐著另一個人，看著別人在空中劃手指，假裝在看鴿子。瀨尾看了玩家一眼，沒有說話。
