---
quest_id: "quest-f028-main-pack-and-lone"
floor: 28
strata_act: 3
title_zh: "群與獨"
title_en: "The Pack and the Lone (Main Campaign)"
quest_type: "主線戰役"
estimated_duration_min: 180
cross_floor_thread: "時代背景承接 TIMELINE 第 25 層慘劇後的公會分化（不描寫慘劇過程、不定義第 025 層）；本層獨立成篇，不使用第 027 層伏筆，也不替第 027／029 層定稿"
prerequisites:
  - "抵達黑岩關轉移門廣場"
  - "建議等級 Lv.42–46；Boss 戰攻略隊 36–42 人（推薦 36 人，下限 30 人）"
world_flags_set:
  - "flag_f028_main_wind_learned"
  - "flag_f028_main_scent_learned"
  - "flag_f028_main_closed_hunt"
  - "flag_f028_main_shared_hours"
  - "flag_f028_main_released_leader"
  - "flag_f028_main_board_rewritten"
ai_assisted: true
ai_role: "AI 依認領 issue #221 與 Act III 規範原創設計主線三幕，原創逐檔標註；待人類逐字審校後送交社群審核"
ai_workflow: "層主定主題「群與獨」；AI 以讀風教學、獵季之爭三分支、Boss 場地修正串聯三幕，並對照 NARRATIVE_CRAFT_STANDARD 自檢旗標一致性；待人類逐字審校後送交社群審核"
human_curator: "@clktease"
---

# 📜 劇本與任務：群與獨（主線戰役）

> 布告欄左邊寫著「狼之原練功隊，四人一組，保證安全」。右邊寫著「北三號碎石路，第二個石柱後面有人狼，別走」。兩張紙之間只隔一根釘子。

## 1. 劇情核心與情感張力

第 25 層慘劇之後，前線上的人分成兩種活法。鐵爪聯隊的隊長葛雷是那場慘劇的倖存者，他得到的結論是：一個人會死，一群人才能活。他想封鎖狼之原、用輪班隊形大量刷狼王利齒，把前線的裝備撐起來。獨行玩家阿縫得到的是另一個結論：人越多，越容易一起死；她靠碎石路與嗅跡判讀，一個人穿過狼之原，再把路線免費貼在布告欄右半邊。

兩個人都沒有錯，也都不完全對。這一層的情感核心不是選邊，而是讓玩家親身體會兩種方式各自在什麼時候有效：Boss 戰的前兩段，靠緊是唯一的解法；最後一段，靠緊會讓所有人一起被撕開。

## 2. 觸發條件與感官開場

- **正序觸發**：抵達黑岩關後與風旗塔的石鐸對話，開啟第一幕。
- **反序觸發**：直接出城門走進狼之原——嗅跡第一次跨過 40 時，遠方狼嚎與畫面邊緣的氣味霧同時出現；回城後石鐸會主動叫住玩家：「你剛剛在上風處站了多久？」直接進入第一幕的嗅跡段。
- **反序觸發（爭論）**：先去公會聯絡所看布告欄，可聽到葛雷與阿縫隔著布告欄的爭論，開啟第二幕對話，但結案前必須補完第一幕。
- **感官開場**：風旗塔頂冷得刺手，鐵旗桿被風拉得嗡嗡響。石鐸把一面小布條綁在玩家的劍柄上：「看它往哪飄。你身上的味道也往那裡飄。」

## 3. 分幕與分支

### 第一幕：讀風（教學幕）

分三段依序教學，每段都在實地操作中完成，任一段可反序觸發：

1. **風向**：在風旗塔學看鐵旗桿與 15 分鐘一次的預報；到城牆上指出狼之原上兩群血狼各在你的上風還是下風。完成寫入 `flag_f028_main_wind_learned`。
2. **嗅跡**：到遺跡哨，分別走一段草地、一段碎石路、站進溪水，看嗅跡計量怎麼升降；在狼燈亭吃一份煙燻山羊肉，親眼看嗅跡 +15（燈嬸會在端上桌前提醒你）。
3. **暴風雨**：等第一場暴風雨的三聲鐘，在雨中從遺跡哨走回城門，並在雨停後 60 秒的出巢潮前進城。兩段完成寫入 `flag_f028_main_scent_learned`。

### 第二幕：獵季之爭（談判幕，三分支互斥）

葛雷要求封鎖狼之原，以輪班隊形刷狼王利齒；阿縫要求保留獨行者的通行與布告欄右半邊。玩家須在三條解法中擇一結案，三分支互斥、解法多樣（武力、談判／情報、調查），每條都有明確代價，沒有嚴格超集的免費最優解：

- **分支 A（武力：封原輪獵）**：加入鐵爪聯隊，在狼之原完成三輪隊形狩獵（每輪擊殺血狼 20 隻、血狼首領 1 隻），證明輪獵可行。寫入 `flag_f028_main_closed_hunt`（與分支 B、C 互斥）。
- **代價**：獨行者布告欄右半邊被撤除，阿縫離開黑岩關，她的路線情報與支線《不留氣味的路》的公開選項關閉；狼之原在聯隊輪班時段禁止非成員進入。Boss 戰灌雨只有標準 3 秒雙提示。
- **收益**：狼王利齒供應增加，黑岩鍛冶場黑岩鋼武器成品 -10%（約 6,750–12,600 Col）；Boss 戰第一階段每波血狼 4 減為 3；葛雷與聯隊信任最高。
- **分支 B（談判／情報：分時共用）**：分別跟著葛雷與阿縫各走一次狼之原，蒐集兩邊的實際路線與時段，排出一張「單數小時歸聯隊、雙數小時歸獨行者」的分時表，在布告欄中央釘上。寫入 `flag_f028_main_shared_hours`（與分支 A、C 互斥）。
- **代價**：耗時最長（兩次實地同行加排表）；兩邊都只滿意一半，葛雷與阿縫的態度都停在「公事公辦」；狼王利齒供應不增也不減。
- **收益**：Boss 戰灌雨前額外 5 秒遠方鐘聲預告（兩邊各交出一半情報）；物價全部維持基準價；布告欄左右兩半都保留。
- **分支 C（調查：放生頭狼）**：追蹤血狼首領的足跡到遺跡地下的狼王舊巢，發現狼之原的狼群其實是被要塞趕出來的；在不殺死血狼首領的情況下，用防水皮革油與暴風雨掩護，把首領引往黑岩山道，狼群跟著遷走。寫入 `flag_f028_main_released_leader`（與分支 A、B 互斥）。
- **代價**：狼之原變安全，但黑岩山道的埋伏加倍（血狼出現在山道彎道，黑岩山道野外遭遇率上升）；狼王利齒供應減少，黑岩鋼武器成品 +15%（約 8,625–16,100 Col）；葛雷認為玩家毀了前線的補給，聯隊對玩家態度轉冷。Boss 戰第三階段裂陣突進每輪連續 3 次。
- **收益**：狼之原成為新手也能穿越的地方，阿縫與獨行者信任最高；Boss 戰四座狼欄只開三座。

三分支對照：A 保供應與隊形、付獨行者與情報；B 保兩邊與預告、付時間與人情；C 保狼之原與獨行者、付山道安全與供應。任一分支都不能同時拿到另一分支的收益。

### 第三幕：Boss 戰與回城（Boss 幕）

攻略隊沿黑岩山道上到黑石要塞塔，穿過獵犬欄與風洞走廊，在狼王的大廳擊敗黑岩狼王・朔牙（見 [`../boss.md`](../boss.md)，開場場地依第二幕分支修正）。

回到黑岩關，布告欄依分支改寫，寫入 `flag_f028_main_board_rewritten`：

- **A**：整面牆都是聯隊的招募與輪班表，右半邊只剩一根空釘子。葛雷站在牆前說：「下一層也這樣打。」
- **B**：中央的分時表被雨淋過、重新釘上，兩邊的紙都多了幾張；葛雷和阿縫在牆前擦肩而過，點了一下頭。
- **C**：右半邊多了一張新地圖——阿縫畫的「狼之原新手路線」。左半邊的聯隊告示改寫成「黑岩山道護送，收費」。

```yaml
quest_state_machine:
  quest_id: "quest-f028-main-pack-and-lone"
  initial_state: "S0_arrival"
  states:
    - {id: "S0_arrival", note: "抵達黑岩關"}
    - {id: "S1_wind", note: "第一幕：風向教學（風旗塔）"}
    - {id: "S1_scent", note: "第一幕：嗅跡與暴風雨教學（遺跡哨、狼燈亭）"}
    - {id: "S1_taught", note: "讀風與嗅跡皆完成，可談判結案"}
    - {id: "S2_dispute", note: "獵季之爭（可先開啟對話，結案需 S1_taught）"}
    - {id: "S2A_closed_hunt", note: "分支A 武力：封原輪獵"}
    - {id: "S2B_shared_hours", note: "分支B 談判／情報：分時共用"}
    - {id: "S2C_released_leader", note: "分支C 調查：放生頭狼"}
    - {id: "S3_fortress_boss", note: "黑石要塞塔與狼王的大廳 Boss 戰"}
    - {id: "S4_board_rewritten", note: "回城，布告欄依分支改寫，第 28 層攻略完成"}
  transitions:
    - {from: "S0_arrival", to: "S1_wind", when: "與石鐸對話開啟主線（正序）"}
    - {from: "S0_arrival", to: "S1_scent", when: "反序：先出城、嗅跡跨過 40 後回城被石鐸叫住"}
    - {from: "S0_arrival", to: "S2_dispute", when: "反序：先到布告欄圍觀爭論（僅開啟對話，不可結案）"}
    - {from: "S1_wind", to: "S1_scent", when: "風向教學完成", set_flag: "flag_f028_main_wind_learned"}
    - {from: "S1_scent", to: "S1_wind", when: "反序：嗅跡與暴風雨段完成後回風旗塔補風向課", set_flag: "flag_f028_main_scent_learned"}
    - {from: "S1_scent", to: "S1_taught", when: "已學風向（flag_f028_main_wind_learned）且嗅跡與暴風雨段完成", set_flag: "flag_f028_main_scent_learned"}
    - {from: "S1_wind", to: "S1_taught", when: "反序已學嗅跡（flag_f028_main_scent_learned）且風向課完成", set_flag: "flag_f028_main_wind_learned"}
    - {from: "S2_dispute", to: "S1_wind", when: "結案被擋：未學風向，先補風旗塔教學"}
    - {from: "S2_dispute", to: "S1_scent", when: "結案被擋：未學嗅跡，先補遺跡哨教學"}
    - {from: "S1_taught", to: "S2_dispute", when: "讀風與嗅跡皆完成，正式談判"}
    - {from: "S2_dispute", to: "S2A_closed_hunt", when: "分支A：完成三輪隊形狩獵", set_flag: "flag_f028_main_closed_hunt"}
    - {from: "S2_dispute", to: "S2B_shared_hours", when: "分支B：兩次同行完成，分時表釘上布告欄", set_flag: "flag_f028_main_shared_hours"}
    - {from: "S2_dispute", to: "S2C_released_leader", when: "分支C：血狼首領被引往黑岩山道，狼群遷走", set_flag: "flag_f028_main_released_leader"}
    - {from: "S2A_closed_hunt", to: "S3_fortress_boss", when: "上黑岩山道進入要塞（狼欄每波 3 隻）"}
    - {from: "S2B_shared_hours", to: "S3_fortress_boss", when: "上黑岩山道進入要塞（灌雨額外 5 秒預告）"}
    - {from: "S2C_released_leader", to: "S3_fortress_boss", when: "上黑岩山道進入要塞（三座狼欄、突進 3 連）"}
    - {from: "S3_fortress_boss", to: "S4_board_rewritten", when: "擊敗黑岩狼王・朔牙後回城查看布告欄", set_flag: "flag_f028_main_board_rewritten"}
  failure_rules:
    - "反序觸發只要求補齊教學旗標，不鎖死主線；三分支互斥，結案後不可改選"
    - "分支 A 輪獵失敗、分支 C 引導首領失敗只消耗補給與時間，可重試；分支 C 若誤殺血狼首領，等 600 秒刷新後重來"
    - "Boss 戰滅團依全塔通則處理，分支場地修正保留"
    - "第 25 層慘劇僅作時代背景，不描寫過程；不定義第 027／029 層內容"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：`flag_f028_main_wind_learned` 解鎖風向預報的即時顯示；`flag_f028_main_scent_learned` 解鎖嗅跡計量的數值顯示（之前只有氣味霧）；三分支旗標（`flag_f028_main_closed_hunt`／`flag_f028_main_shared_hours`／`flag_f028_main_released_leader`，互斥）分別決定 Boss 戰場地修正（每波狼 3 隻／灌雨額外預告／三座狼欄與突進 3 連，見 boss.md 第 2 節）、黑岩關物價與布告欄內容、阿縫是否留在本層；`flag_f028_main_board_rewritten` 使北側鐵門與通往上層的階梯開放，黑岩關轉為 Act III 前線補給據點。
- **合規獎勵**：主線完成額外獎勵為**每位完成者各得 EXP 14,500、Col 3,800**（個人獎勵、非總池、組隊不瓜分；EXP 約 Lv.44 升級經驗 131,695 的 11.0%）。Boss 掉落與 LA 見 [`../boss.md`](../boss.md) 第 5 節（EXP 總池 1,620,000／Col 總池 216,000 依參戰貢獻分配，36 人平均每人 EXP 45,000、Col 6,000；LA 另 +15% 與專屬掉落「孤狼之牙」）。主線個人獎勵與 Boss 平均份額合計約 EXP 59,500，約單級 45.2%，不超過 progression curve 紅線。
- **伏筆**：風旗塔記錄簿最後一頁的空白與狼之原北方山丘的遠處篝火留作本層自己的種子；不替第 027／029 層定稿，也不使用第 027 層的伏筆。
