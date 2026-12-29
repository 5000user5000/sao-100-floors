---
quest_id: "quest-f001-listen-for-it"
floor: 1
strata_act: 1
title_zh: "聽到聲音變了"
title_en: "When the Sound Changes"
quest_type: "支線任務"
estimated_duration_min: 15
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_butter_churned"
  - "flag_f001_butter_taken"
flag_rules:
  flag_f001_butter_churned:
    npc_present: ["char-f001-britta"]
    trigger: "玩家這回合自己寫出接手攪奶油，並說出聽到聲音怎麼變了、在那時候停下來。只攪不聽、只問要幾下不算；旁白替玩家做的不算"
  flag_f001_butter_taken:
    requires_flags: ["flag_f001_butter_churned"]
    npc_present: ["char-f001-britta"]
    trigger: "玩家攪過奶油後，這回合自己寫出答應把一罐奶油帶去城裡的麵包店；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。奶油往南走，麵包往北走，兩頭的人都不認識對方。帶到城裡，抹在麥束麵包店的麵包上給荷妲看，是下半段。"
  - "變了的聲音不要替玩家形容，問他聽到什麼。"
---

# 聽到聲音變了

**在哪裡開始**：谷口村的奶油房。布麗塔把冰冰的手貼上來，說謝謝，暖了。木桶裡咚、咚、咚。

**做什麼**：換手攪一會兒。問要幾下，她說不是幾下，要聽。攪著攪著，有一下會不一樣。那時候停。

**怎麼算完成**：停在那一下。蓋子打開，奶油浮在上面，黃黃的一塊。

**岔子**
- 攪過頭：變成一粒一粒的，倉田說這種他做過。拿來煎東西很香。
- 停得太早：還是牛奶。喝掉，再來一次。貓會來幫忙喝。
- 玩家說聽不出來：她說她聽了三年。然後握著玩家的手一起攪，她的手很冰，那一下過去的時候，兩個人都停了。

**做完以後**：她把一片葉子壓在蓋子底下，說如果剛好要往城裡去。那裡有一個做麵包的人，奶油每個月送過去，從來沒有人告訴她，那個人是怎麼抹的。
