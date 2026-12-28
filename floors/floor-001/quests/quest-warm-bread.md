---
quest_id: "quest-f001-warm-bread"
floor: 1
strata_act: 1
title_zh: "趁熱"
title_en: "While It's Warm"
quest_type: "主線任務"
estimated_duration_min: 15
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_bread_taken"
  - "flag_f001_bread_to_inn"
  - "flag_f001_bread_to_smith"
  - "flag_f001_bread_to_gate"
  - "flag_f001_bread_round_done"
flag_rules:
  flag_f001_bread_taken:
    npc_present: ["char-f001-herta"]
    trigger: "玩家這回合自己寫出答應荷妲送麵包，或接下麵包。只看、走近、問價，都不算"
  flag_f001_bread_to_inn:
    requires_flags: ["flag_f001_bread_taken"]
    npc_present: ["char-f001-ninka"]
    trigger: "玩家這回合自己寫出在椋鳥旅店把麵包交給寧卡。只走進旅店不算"
  flag_f001_bread_to_smith:
    requires_flags: ["flag_f001_bread_taken"]
    npc_present: ["char-f001-dolf"]
    trigger: "玩家這回合自己寫出在鍛造攤把麵包交給多爾夫。只走到攤前不算"
  flag_f001_bread_to_gate:
    requires_flags: ["flag_f001_bread_taken"]
    npc_present: ["char-f001-emil"]
    trigger: "玩家這回合自己寫出在西北門把麵包交給埃米爾。只走到城門不算"
  flag_f001_bread_round_done:
    requires_flags: ["flag_f001_bread_to_inn", "flag_f001_bread_to_smith", "flag_f001_bread_to_gate"]
    npc_present: ["char-f001-herta"]
    trigger: "三條都送到後，玩家這回合自己寫出告訴荷妲某個人怎麼吃麵包。只回到攤車不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層既有設定撰寫；未經真人逐字審校"
ai_workflow: "查考原作事實、對照本層既有設定與 3D 主城店鋪位置、撰寫後自行重讀刪修"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。起點之鎮有許多不必出城的跑腿任務，出處為 Progressive 第 6 卷。"
  - "這一趟讓新玩家認識三個地點和三個人，後面的任務都從這三處開始。沒接這個任務，也能直接去找他們。"
  - "感官聯動：`environment.yaml` 的「起點之鎮中央商業街」氣味與鍛造街敲鐵聲。"
  - "獎勵只有麵包與荷妲之後的態度，沒有經驗值或柯爾。"
---

# 趁熱

**在哪裡開始**：轉移門廣場西側，紅篷麵包攤車。玩家一到廣場就聞得到。荷妲端著一整盤麵包經過，只說一句「小心燙，下一爐一個鐘頭後」，就回爐子邊。櫃檯上放著三條包好的麵包。玩家問起，或第二次來，她才說要送、她離不開爐子。

**做什麼**：接過麵包，送給三個人，順序隨意。

- 寧卡，廣場東側的椋鳥旅店：當場切成三份，一份放上要送二樓的托盤。二樓的人已經下來的話，那一份放在樓梯口的桌上。
- 多爾夫，廣場東側的鍛造攤：用火鉗夾著，把一面烤焦才吃。
- 埃米爾，西北門：掰一半收進懷裡，說等人回來再吃。

送到時讓玩家親眼看見吃法，不用另外打聽。交麵包的時候，荷妲只說三個人在哪裡，不說他們怎麼吃，因為她不知道。請人送麵包的只有荷妲，另外三個人不會提起，也不會催。

**怎麼算完成**：三條都送到，回去告訴荷妲看見了什麼。說出一個人的吃法就夠；她會追問另外兩個，答不出來也算完成。

**結尾**：荷妲第一次知道自己的麵包怎麼被吃掉。她當場決定多爾夫那條明天多烤一會兒，再塞給玩家一個剛出爐的黑麵包。

**岔子**
- 送到時涼了：埃米爾說，值夜班的本來就吃涼的。荷妲聽了，隔天替他多包一層布。
- 玩家自己吃掉一條：荷妲問的是「好吃嗎？」然後再給一條，這次叫玩家先吃飽再送。
- 給了長椅上的陌生人：她問，他有沒有吃完。第二天，她往長椅那邊看了好幾次。

**不會發生**：麵包不會被偷、不會送錯，沒有時限。

**做完以後，玩家還沒走的話**：荷妲把架子擦乾淨，拿下最上面那一條，學玩家說的其中一種吃法，咬一口，自己笑了。她從來沒有坐下來吃過。
