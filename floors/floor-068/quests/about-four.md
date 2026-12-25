---
quest_id: quest-f068-about-four
floor: 68
strata_act: 7
title_zh: 不能寫「約」
title_en: Do Not Write “About”
quest_type: 支線任務
repeatable: false
prerequisites: []
world_flags_set: [flag_f068_registry, flag_f068_heights, flag_f068_met_lighter]
ai_assisted: true
ai_role: "核對名冊、刻痕、點燈人與守層戰的兩條回應路徑"
human_curator: "@5000user5000"
human_reviewed: false
---

# 不能寫「約」

名冊上，四一七只剩下一個大概的年紀。育幼庭的門框上，每長高一點就有人替孩子多刻一道。

## 兩筆記錄

讀到名冊庫的四一七，記錄 `world_flag.flag_f068_registry = true`。查看育幼庭的刻痕，記錄 `world_flag.flag_f068_heights = true`。先去哪裡都可以。湊齊兩筆記錄，旅人才有把握說出伊芙的名字。

## 誰來應聲

月背的點燈人答應過要接她。解開他的謎題、和他相認時，記錄 `world_flag.flag_f068_met_lighter = true`。光見過他，還不等於拿到了他的承諾。

兩筆記錄齊全，且已和點燈人相認，這條支線便在日誌裡結束。沒上月背的人，若已在安息廳讓送葬者交班，日誌也接受既有的 `flag_f068_relieved`。支線本身不替玩家作答，也不寫入守層戰的結果。沒有額外物品獎勵。
