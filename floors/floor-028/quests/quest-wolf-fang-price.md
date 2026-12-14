---
quest_id: "quest-f028-wolf-fang-price"
floor: 28
strata_act: 3
title_zh: "狼王利齒的價格"
title_en: "The Price of a Wolf King's Fang"
quest_type: "支線任務 / 經濟與多解"
estimated_duration_min: 55
cross_floor_thread: "無跨層長線；Act III 關鍵素材狼王利齒的供需支線，結果影響黑岩鍛冶場"
prerequisites:
  - "抵達黑岩關並進入黑岩鍛冶場"
  - "建議等級 Lv.42–46"
world_flags_set:
  - "flag_f028_fang_hunted"
  - "flag_f028_fang_second_buyer"
  - "flag_f028_fang_goat_horn"
ai_assisted: true
ai_role: "AI 依認領承諾（issue #221）擴寫劇本與狀態機，原創逐檔標註；待人類逐字審校後送交社群審核"
ai_workflow: "層主定主題與分支方向；AI 擴寫流程、分支與狀態機並自檢旗標一致性；待人類逐字審校後送交社群審核"
human_curator: "@clktease"
---

# 📜 劇本與任務：狼王利齒的價格

> 托爾格把一枚狼牙放在砧上，用錘柄敲了一下。「上個月一枚收四百。這個月聯隊說兩百五，不賣就別想拿到。」

## 1. 劇情核心與情感張力

狼王利齒是 Act III 的關鍵鍛造素材。鐵爪聯隊包下了狼之原大部分的狩獵時段，順勢壓低了收購價，再把利齒轉賣給其他層的鍛冶場。托爾格不收聯隊的低價貨就沒有素材，收了就等於承認這個價格。這條支線沒有反派——聯隊需要錢養前線，托爾格需要素材養爐子。

## 2. 觸發條件與開場

- **觸發**：在黑岩鍛冶場與托爾格對話，或在公會聯絡所看到聯隊的「利齒統一收購」告示。
- **感官開場**：鍛冶場的爐煙往南飄出下風煙囪，屋裡只剩熱鐵味；牆上掛著一排標了價錢的空掛鉤。

## 3. 流程與分支

三種解法互斥，各自寫入旗標：

- **分支 A（武力：替他獵）**：在聯隊輪班之外的時段，親手在狼之原獵到 6 枚狼王利齒（掉落自血狼首領與血狼，掉率依常規）交給托爾格。寫入 `flag_f028_fang_hunted`。
- **分支 B（情報：找第二個賣家）**：追查霧杉湖伐木營的皮革匠——他們剝狼皮時會留下牙，但從沒想過可以賣。說服伐木營直接供貨給托爾格。寫入 `flag_f028_fang_second_buyer`。
- **分支 C（生活技：山羊角替代）**：和托爾格一起試鍛，用黑岩山道巖鬃山羊的角代替部分利齒（需採集 10 支山羊角並通過三次鍛造試驗）。寫入 `flag_f028_fang_goat_horn`。

```yaml
quest_state_machine:
  quest_id: "quest-f028-wolf-fang-price"
  initial_state: "S0_available"
  states:
    - {id: "S0_available", note: "黑岩鍛冶場可接取"}
    - {id: "S1_choose", note: "了解供需後選擇解法"}
    - {id: "S2A_hunted", note: "分支A 替托爾格獵到 6 枚利齒"}
    - {id: "S2B_second_buyer", note: "分支B 伐木營成為第二個供貨者"}
    - {id: "S2C_goat_horn", note: "分支C 山羊角替代鍛造成功"}
  transitions:
    - {from: "S0_available", to: "S1_choose", when: "與托爾格對話接取"}
    - {from: "S1_choose", to: "S2A_hunted", when: "交付 6 枚狼王利齒", set_flag: "flag_f028_fang_hunted"}
    - {from: "S1_choose", to: "S2B_second_buyer", when: "說服伐木營供貨", set_flag: "flag_f028_fang_second_buyer"}
    - {from: "S1_choose", to: "S2C_goat_horn", when: "三次鍛造試驗通過", set_flag: "flag_f028_fang_goat_horn"}
  failure_rules:
    - "在聯隊輪班時段狩獵不會失敗，但聯隊態度下降一次；鍛造試驗失敗只消耗素材，可重試"
    - "三分支互斥，結案後不可改選"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：`flag_f028_fang_hunted` 使托爾格對玩家的維護費 -10%；`flag_f028_fang_second_buyer` 使利齒收購價回升，聯隊告示改寫為「歡迎競價」，葛雷態度略降；`flag_f028_fang_goat_horn` 使黑岩鍛冶場新增「山羊角獵刀」（黑岩鋼獵刀的變體，耐久 -10%、價格 -15%，同階不越階）。三者皆不影響主線分支物價修正，修正依主線結案疊加。
- **合規獎勵**：支線完成獎勵為**每位完成者各得 EXP 18,500、Col 4,400**（個人獎勵、非總池、組隊不瓜分；EXP 約 Lv.44 升級經驗 131,695 的 14.0%）。
- **伏筆**：聯隊把利齒轉賣到哪一層，本檔不定義。
