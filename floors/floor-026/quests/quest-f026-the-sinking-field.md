---
quest_id: "quest-f026-the-sinking-field"
floor: 26
strata_act: 3
title_zh: "會下沉的田"
title_en: "The Sinking Field"
quest_type: "支線任務"
estimated_duration_min: 25
cross_floor_thread: ""
prerequisites:
  - "在東麥村遇見過艾妲（npc-edda.md）"
  - "日落時段回到東麥村。全程沒有戰鬥"
world_flags_set:
  - "flag_f026_wheat_saved"
  - "flag_f026_seed_chest_saved"
  - "flag_f026_trust_eastfallow"
flag_rules:
  flag_f026_wheat_saved:
    excludes_flags: ["flag_f026_seed_chest_saved"]
    phases: ["evening", "night"]
  flag_f026_seed_chest_saved:
    excludes_flags: ["flag_f026_wheat_saved"]
    phases: ["evening", "night"]
  flag_f026_trust_eastfallow:
    trigger: "麥子或種子櫃救出其中一樣以後，天亮前"
ai_assisted: true
ai_role: "層主選定種子櫃裡有種子和一張紙條；其餘劇情與規則由 AI 補寫，層主已讀完英文版，中文稿待雙語核對"
ai_workflow: "依 README.md 第 3 節與 npc-edda.md 擴寫，再核對時段、旗標與艾妲的說話方式"
human_curator: "@justatipfromthedeadsequoiatree"
human_reviewed: false
---

# 📜 劇本與任務：會下沉的田

> 「這塊撐不過今晚。」艾妲說。她量過了。

## 1. 劇情核心與情感張力（Synopsis & Stakes）

東麥村最西邊那塊田，是艾妲的祖父母開的，今晚就會沉。田裡的麥子還差幾天才熟，田中央的石屋裡，放著祖父留下的種子櫃。人越多，田沉得越快，所以只救得了一樣。救麥子，村裡這個冬天有麵包；救種子櫃，才看得到祖父留下的那句話。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）

- **觸發**：日落時段，艾妲站在田邊，把木尺插進土裡，再拔出來給玩家看：「中午還在這裡。」她指著下面三道刻度的地方。「現在到這裡了。這塊撐不過今晚。」
- **感官**：麥稈全都朝田中央倒，像有人在中間輕輕拉。土縫裡冒出濕土和爛根的氣味。羊鈴正在往西走，越來越遠。
- **刺果**：入夜後，借到刺果帶牠來的話，牠走到田邊就趴下，怎麼拉都不進去。

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）

### 第一幕：最多四個人

田上同時最多站四個人；每多一個人，就早沉一刻 [暫定]。艾妲會站在田邊，誰多踏一步，她就大聲叫誰下來。整塊田在夜晚過半時沉下去 [暫定]。

艾妲沒有替玩家決定。她只說：「麥子能吃一個冬天。櫃子是我祖父的。你選。」

### 第二幕：救哪一樣

- **搶收麥子**（寫入 `flag_f026_wheat_saved`）
  - 從外圈往裡割，割一行，退一行。最後一捆抱出來時，田中央已經凹下去了。
  - 半夜，石屋連同種子櫃一起沉進坑裡。隔天清晨，梁木村的人來填坑，只撿到幾片木板，和一團糊掉的紙。艾妲看了看那團紙，收進口袋。
  - **之後**：東麥村這個冬天不缺麵包。羊群留下、她搬進旅店以後，烤的就是這批麥子：「這麵包用的是最後那塊田收的麥子。」
- **搬種子櫃**（寫入 `flag_f026_seed_chest_saved`）
  - 櫃子很重，要三個人抬；單人可以用木板車，慢一點，也搬得出來 [暫定]。沿著艾妲插的木樁走，背後的麥子一行一行折進土裡。
  - 到了田邊，艾妲打開櫃子。種子用油紙包得整整齊齊。櫃蓋內側貼著一張紙條：

    > 老一輩把鎮子蓋在羊睡覺的地方。這塊田，我也該先問問羊。

  - 艾妲看完，把紙條折起來放回去，什麼也沒說。她有話不說，這是第一次。
  - **之後**：這個冬天，東麥村的麵包要排隊買 [暫定]。樹下會議上，真相說出來以後，她會把紙條放在草地上：「我祖父早寫下來了。該先問問羊。」羊群留下、她搬進旅店以後，種子櫃就收在櫃台底下：「種子還在。等地平了再種。」

### 第三幕：天亮以前

不管救的是哪一樣，艾妲都遞來一條麵包，指著東邊那塊田：「下一塊是那塊。後天。」寫入 `flag_f026_trust_eastfallow`。留下來幫忙的人，她都信得過。

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）

- **旗標**：`flag_f026_wheat_saved` 與 `flag_f026_seed_chest_saved` 二選一；兩者都會得到 `flag_f026_trust_eastfallow`，它是主線「等霍登自己說」的條件之一。
- **獎勵**：每天清晨在東麥村可以領一條麵包，艾妲會指出下一塊要沉的田。經驗值與 Col 依第三幕標準 [暫定]。
- **伏筆**：紙條說的「羊睡覺的地方」，就是領頭羊鎮（見 [`README.md`](../README.md) §1）。整層最實的地，一開始就是羊選的。
