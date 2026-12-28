---
quest_id: "quest-f001-stone-a-day"
floor: 1
strata_act: 1
title_zh: "一天一塊"
title_en: "One Stone a Day"
quest_type: "支線任務"
estimated_duration_min: 10
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_stone_laid"
flag_rules:
  flag_f001_stone_laid:
    npc_present: ["char-f001-walle"]
    trigger: "玩家這回合自己寫出挑了一塊石頭，砌到沒砌完的牆上。只搬、只問不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。外城沒砌完的牆為原創；城牆與西北門出自原作第 8 卷。"
  - "一天只能砌一塊，這是他的規矩，不是限制。之後第 1 層任何人都可能走過這道牆。"
---

# 一天一塊

**在哪裡開始**：走到田的盡頭往左，外城的牆少了一段，兩頭像樓梯一樣低下去。老石匠站在石堆旁邊，今天的那一塊還沒有放。他問：「你手有空？」

**做什麼**：從石堆裡挑一塊。方的、扁的、缺角的都可以，他不說哪一塊好。放上去，轉一轉，找到坐得穩的那一面，拍一拍。

**怎麼算完成**：石頭坐穩了，沒有搖。

**岔子**
- 放上去會搖：他遞一小片碎石墊在下面。墊過的比沒墊過的牢。
- 玩家想一次砌十塊：他說明天還有明天的。晚上偷偷砌的，早上他會一塊一塊拿下來，放回石堆，留最好的那一塊。
- 玩家挑了一塊很小的：他放在兩塊大的中間，剛剛好。

**做完以後**：他在旁邊坐下來，從布包裡拿出兩份飯，好像本來就是兩份。照一天一塊，還要四百年。他說的時候在笑。羊從後面走過去，咬了一口他的帽子。
