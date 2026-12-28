---
quest_id: "quest-f001-next-day"
floor: 1
strata_act: 1
title_zh: "說好隔天來拿"
title_en: "He Said Tomorrow"
quest_type: "支線任務"
estimated_duration_min: 15
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_strap_name_read"
  - "flag_f001_strap_note_left"
flag_rules:
  flag_f001_strap_name_read:
    npc_present: ["char-f001-kaspar"]
    trigger: "玩家這回合自己寫出翻看最邊上那條背帶的扣子，或讀出上面刻的名字。只問賣不賣不算；旁白替玩家做的不算"
  flag_f001_strap_note_left:
    requires_flags: ["flag_f001_strap_name_read"]
    trigger: "玩家看過名字後，這回合自己寫出寫一張紙條給阿隆，或說要把話留在廣場、旅店或告示旁，並說出要寫什麼。只表示同情不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。阿隆是原創人物，只出現名字，不說他的下落。"
  - "不讓玩家去確認生死。旁白不得說他死了或活著，也不得替任何人猜。"
---

# 說好隔天來拿

**在哪裡開始**：工坊街，皮匠門口的橫桿。最邊上那條背帶不賣，油上得最勤。

**做什麼**：扣子背面刻著兩個字：阿隆。那天早上訂的，說好隔天來拿。那天鐘響得特別久。

卡斯帕不請人幫忙。玩家想做什麼都可以，最簡單的是留一句話：寫在紙上，貼在廣場的告示旁，或託人帶到旅店。他聽到以後會停下鎚子，說：「寫短一點。」

**怎麼算完成**：話留出去了。有沒有人看到，不知道。

**岔子**
- 玩家想買：不賣。他拿左邊的給玩家試，一樣牢。
- 玩家問那個人是不是不在了：他點頭，說知道。然後照樣上油。
- 紙條被雨打濕了，字糊掉：蜜拉經過看見，會照著描一遍，有一個字描錯。

**做完以後**：隔天那條背帶還在。再過幾天，也許還在，也許不在了。沒有人說是誰拿走的。如果不在，那個位置空了一個晚上，早上掛著一條新的，還沒有上過油。
