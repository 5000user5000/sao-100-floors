---
quest_id: "quest-f010-lost-bamboo-child"
floor: 10
strata_act: 1
title_zh: "竹林走失的採筍童"
title_en: "The Lost Bamboo-Shoot Child"
quest_type: "支線任務 / 搜救與導航教學"
estimated_duration_min: 35
cross_floor_thread: ""
prerequisites:
  - "抵達竹取町，於町北門公告板或茶屋得知走失消息"
  - "建議等級 Lv.17–19"
world_flags_set:
  - "flag_f010_child_rescued"
  - "flag_f010_bamboo_navigation_learned"
  - "flag_f010_shoot_grove_protected"
ai_assisted: true
ai_workflow: "樓層主題為 INDEX 錨點；人物、搜救流程與分支全為【本計畫原創】"
human_curator: "@james941022"
---

# 📜 劇本與任務：竹林走失的採筍童

> 【本計畫原創】小滿今年九歲，採筍的本事比大人還好。她走失那天，霧比平常濃，竹葉聲比平常大——大到聽不見溪流。

## 1. 劇情核心與情感張力

採筍童小滿（原創 NPC）在近郊竹林與竹海迷宮交界處走失。她的母親在町北門等了一夜，公告板貼滿尋人啟事。搜救的難題不是怪物，而是竹海的三大導航規則在濃霧中同時失效：看不見竹節刻痕、風向紊亂、溪流聲被竹葉聲浪蓋過。玩家必須在搜救過程中學會「入林三則」的進階版——用氣味與觸覺辨路。這是全層的導航教學任務，也是情感錨點：這一層的「靜」，是為了聽見該聽見的聲音。

## 2. 觸發條件與感官開場

- **觸發**：町北門公告板接取，或茶屋「霧笛」聽阿千代提起；母親在北門邊，抱著小滿的竹簍。
- **感官開場**：北門外霧氣貼地，竹葉聲浪一陣陣壓過來；竹簍裡還有半簍新筍，筍衣的清香混著霧氣的潮味。

## 3. 分幕與分支

### 第一幕：入林三則失效

玩家進入近郊竹林，依竹節刻痕追蹤小滿的足跡與筍衣碎片。霧漸濃，刻痕看不清，風向開始紊亂——教學提示依序失效，逼玩家改用其他感官：筍衣的清香（嗅覺）、竹節刻痕的凹槽（觸覺）、遠處隱約的哭聲（聽覺）。

### 第二幕：竹海邊緣

小滿躲在一座廢棄採筍小屋裡，扭傷了腳，抱著竹簍不放——簍裡是她要帶回家給母親的筍。屋外有青竹蛇與竹節猿徘徊，濃霧未散，回程路線不明。

- **分支 A（背負返程）**：玩家背起小滿循溪流聲返程，途中需在霧中辨路三次（感官檢定），戰鬥時移動速度下降。最快，但風險最高。寫入 `flag_f010_child_rescued`。
- **分支 B（就地等待霧散）**：留在小屋生火取暖，陪小滿等霧散，期間她教玩家辨認筍的生長聲音與竹節年齡——導航知識的傳承。耗時最長，寫入 `flag_f010_child_rescued` 與 `flag_f010_bamboo_navigation_learned`，竹海迷宮導航輔助永久解鎖。
- **分支 C（標記筍林）**：返程時玩家發現小滿走失的原因是採集者過度採筍、她被迫深入竹海。回町後提議劃定筍林保護區與採集輪休。寫入 `flag_f010_shoot_grove_protected`，近郊採集點產量穩定化，茶屋筍料理價格下降。

### 第三幕：北門的燈

母親在北門提著燈等。小滿第一句話不是哭，是把竹簍遞過去：「筍還新鮮。」結語落在町北門重新亮起的燈與霧氣退散的參道。

```yaml
quest_state_machine:
  quest_id: "quest-f010-lost-bamboo-child"
  initial_state: "S0_available"
  states:
    - {id: "S0_available", note: "北門公告板或茶屋接取"}
    - {id: "S1_tracking", note: "依刻痕與筍衣追蹤，霧漸濃"}
    - {id: "S2_found_child", note: "廢棄採筍小屋找到小滿"}
    - {id: "S3A_carry_back", note: "背負返程，霧中辨路"}
    - {id: "S3B_wait_fog", note: "就地等待，學習導航"}
    - {id: "S3C_protect_grove", note: "返程後提議筍林保護"}
    - {id: "S4_resolved", note: "依分支寫入旗標"}
  transitions:
    - {from: "S0_available", to: "S1_tracking", when: "接受搜救"}
    - {from: "S1_tracking", to: "S2_found_child", when: "抵達採筍小屋"}
    - {from: "S2_found_child", to: "S3A_carry_back", when: "選擇立即返程"}
    - {from: "S2_found_child", to: "S3B_wait_fog", when: "選擇等待霧散"}
    - {from: "S3A_carry_back", to: "S3C_protect_grove", when: "返程後調查走失原因"}
    - {from: "S3A_carry_back", to: "S4_resolved", when: "抵達北門", set_flag: "flag_f010_child_rescued"}
    - {from: "S3B_wait_fog", to: "S4_resolved", when: "霧散返程", set_flag: "flag_f010_bamboo_navigation_learned"}
    - {from: "S3C_protect_grove", to: "S4_resolved", when: "保護區公告", set_flag: "flag_f010_shoot_grove_protected"}
  failure_rules:
    - "霧中辨路失敗不致死，代價為繞路與時間；小滿不會因玩家選擇而死亡或受重傷"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：child_rescued 使北門公告板尋人啟事撤下、母親成為採集情報來源；bamboo_navigation_learned 解鎖竹海迷宮導航輔助；shoot_grove_protected 使近郊採集點穩定、茶屋筍料理降價。
- **合規獎勵**：800 Col、藥草 ×3、竹製水筒 ×1（Act I 標準內）。
- **伏筆**：小滿的導航知識與道場「入林三則」互為表裡，可供後續竹海相關擴寫引用。
