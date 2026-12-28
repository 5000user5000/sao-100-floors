---
quest_id: "quest-f001-short-signs"
floor: 1
strata_act: 1
title_zh: "很矮的牌子"
title_en: "Signs for People Who Walk"
quest_type: "支線任務"
estimated_duration_min: 10
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_signs_read"
  - "flag_f001_flower_seen"
flag_rules:
  flag_f001_signs_read:
    trigger: "玩家這回合自己寫出放慢下來、蹲下或用走的，把北大路上那些很矮的牌子一塊一塊看完。跑過去、只看一塊不算；旁白替玩家做的不算"
  flag_f001_flower_seen:
    requires_flags: ["flag_f001_signs_read"]
    trigger: "玩家看過牌子以後，這回合自己寫出回頭或停下來找那朵花，並看到它；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。六塊牌子的字照任務正文，照順序出現，一回合最多兩塊；不要替牌子改字。"
  - "是海因釘的。玩家不必查出來，查出來了他也不承認。"
---

# 很矮的牌子

**在哪裡開始**：出北門走一小段，路右邊有一塊牌子，只到小腿那麼高。字很醜，要彎腰才看得清楚。

**做什麼**：用走的。一塊一塊看下去，一共六塊，每一塊接著上一塊的話，字就是這樣寫的：

1. 「走這麼快，」
2. 「前面又不會少。」
3. 「你剛剛跑過一朵花。」
4. 「（真的有。在前面右邊。）」
5. 「狼也喜歡快的。」
6. 「到了。沒有很久吧？」

**怎麼算完成**：看到最後一塊的時候，人已經在美黛了。

**岔子**
- 玩家用跑的：只來得及看到「你剛剛」三個字。
- 花找不到：在第四塊前面右邊，很小，外面圍了一圈小石頭，有一顆是新的。
- 玩家把花摘下來：可以。隔天那一圈小石頭還在，中間是空的。牌子沒有改。

**做完以後**：最後一塊牌子的背面有人用小刀刻了「謝謝」，下面還有另外三種筆跡的「謝謝」。留了一點空白。
