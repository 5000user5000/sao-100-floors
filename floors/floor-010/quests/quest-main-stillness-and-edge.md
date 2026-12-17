---
quest_id: "quest-f010-main-stillness-and-edge"
floor: 10
strata_act: 1
title_zh: "靜與鋒（主線戰役）"
title_en: "Stillness and Edge (Main Campaign)"
quest_type: "主線戰役"
estimated_duration_min: 180
cross_floor_thread: "Act I 收尾戰役；商隊種子銜接長線二（雲帆商隊），不替上層定稿"
prerequisites:
- "抵達竹取町轉移門廣場"
- "建議等級 Lv.17–21；攻略隊 24–48 人（推薦 36 人）"
world_flags_set:
- "flag_f010_main_three_rules_learned"
- "flag_f010_main_approach_mapped"
- "flag_f010_main_disciplined_approach"
- "flag_f010_main_forced_breakthrough"
- "flag_f010_boss_ichimonji_defeated"
ai_assisted: true
ai_role: "AI 依認領承諾（issue #72）與 Hero Floor 標準擴寫主線戰役，原創逐檔標註；待人類審閱，送交社群審核（🔵社群校對期）"
ai_workflow: "層主定主題「靜與鋒」；AI 串聯四支線旗標與 Boss 機制成三段戰役並對照 NARRATIVE_CRAFT_STANDARD 自檢；待人類審閱，送交社群審核"
human_curator: "@james941022"
---

# 📜 劇本與任務：靜與鋒（主線戰役）

> Act I 的最後一課不是更強的怪物，而是紀律：竹海懲罰迷路的人，演武場懲罰急躁的人。

## 1. 劇情核心與情感張力

攻略組抵達竹取町時，前九層的勝利讓隊伍習慣以輸出與人數壓過問題。第 10 層的竹海迷宮先拆掉方向感，守層 Boss 一文字再拆掉節奏感：看破機制專打搶輸出的人，假情報「竹海捷徑」則考驗情報紀律。主線三段依序教學導航、情報驗證與佯攻騙招，最終在演武場把「靜」變成全隊的共同語言。支線旗標會改變主線的難度與對話：嚮導、導航知識、茶屋信任與竹鋼工法都是可累積的戰前準備，而非裝飾。

## 2. 觸發條件與感官開場

- **觸發**：踏出竹取町轉移門，町北門木牌「入林三則」與道場木劍聲同時入耳；與師範或茶屋阿千代任一對話後正式開啟。
- **感官開場**：雨後竹葉與焙茶香、參道水道晨霧、遠處道場木劍聲；抬頭是翻湧的竹海聲浪。
- **sensory_hooks**（聯動 `environment.yaml`）：入林段聯動 `climate.weather_cycle` 與 `mist_system.visibility_m`；參道段聯動 `soundscape_layers` 聲浪逐漸抽離；Boss 段聯動 `gameplay_modifiers.wind_reading.period_s: 40` 與 `sand_footprints.retention_s: 60`。

## 3. 分幕與分支

### 第一幕：入林三則

攻略組在筍芽村與近郊竹林學習辨風向、記竹節、莫追聲，完成三處導航信標測繪。若已完成支線《竹林走失的採筍童》並寫入 `flag_f010_bamboo_navigation_learned`，本幕感官檢定自動通過一項；若青葉已成為竹海嚮導（`flag_f010_disciple_reconciled`），可聘請嚮導降低迷宮繞路機率。完成寫入 `flag_f010_main_three_rules_learned`。

### 第二幕：參道無聲

穿越竹海迷宮與千本鳥居參道，驗證茶屋假捷徑情報並完成迷宮測繪。若 `flag_f010_false_bamboo_route_exposed` 或 `flag_f010_information_buyout` 已寫入，假捷徑死路預先標記；若 `flag_f010_caravan_seed_to_f011` 已寫入，參道補給點在測繪完成前額外提前開放（見 README 參道補給點）；測繪完成寫入 approach_mapped 後補給點常駐。若兩者皆無，隊伍須在迷宮中自行驗證路線，代價為補給消耗。完成寫入 `flag_f010_main_approach_mapped`。

- **分支 A（紀律推進）**：全隊依入林三則緩行測繪，耗時長但抵達 Boss 房時補給完整、情報員先報 Boss 戰首輪風向，開場落葉密度為常態。寫入 `flag_f010_main_disciplined_approach`（與分支 B 互斥）。
- **分支 B（強行突破）**：以輸出清怪直進，速度快但觸發竹甲武者巢穴伏擊，且驚擾竹海使 Boss 戰開場落葉密度升至最高檔（開場即達 Phase 2 密度，見 boss.md 場地修正），首輪風向無「無風」喘息。寫入 `flag_f010_main_forced_breakthrough`（與分支 A 互斥）。

### 第三幕：演武場對決

守層 Boss 竹海劍聖・一文字戰（機制詳見 [`../boss.md`](../boss.md)）：佯攻指在劍技預備動作光效亮起前收勢騙出居合，Switch 輪替輸出，情報員報風向與「聲停」。師範的泛用劍理「急著出劍的人，先把自己的破綻遞給對手」在此回收——玩家此時才明白那句話說的正是看破。擊敗後寫入 `flag_f010_boss_ichimonji_defeated`，開啟通往第 11 層的階梯；商隊種子與竹鋼工法作為跨層伏筆保留，不替上層定稿。

```yaml
quest_state_machine:
  quest_id: "quest-f010-main-stillness-and-edge"
  initial_state: "S0_arrival"
  states:
    - {id: "S0_arrival", note: "抵達竹取町"}
    - {id: "S1_three_rules", note: "入林三則與導航測繪"}
    - {id: "S2_silent_approach", note: "迷宮與參道測繪"}
    - {id: "S2A_disciplined_approach", note: "紀律推進：緩行測繪，補給完整"}
    - {id: "S2B_forced_breakthrough", note: "強行突破：伏擊與高落葉密度開場"}
    - {id: "S3_arena_duel", note: "守層 Boss 戰"}
    - {id: "S4_cleared", note: "第 10 層攻略完成"}
  transitions:
    - {from: "S0_arrival", to: "S1_three_rules", when: "與師範或阿千代對話開啟主線"}
    - {from: "S1_three_rules", to: "S2_silent_approach", when: "三處導航信標測繪完成", set_flag: "flag_f010_main_three_rules_learned"}
    - {from: "S2_silent_approach", to: "S2A_disciplined_approach", when: "選擇紀律推進", set_flag: "flag_f010_main_disciplined_approach"}
    - {from: "S2_silent_approach", to: "S2B_forced_breakthrough", when: "選擇強行突破", set_flag: "flag_f010_main_forced_breakthrough"}
    - {from: "S2A_disciplined_approach", to: "S3_arena_duel", when: "測繪完成抵達演武場", set_flag: "flag_f010_main_approach_mapped"}
    - {from: "S2B_forced_breakthrough", to: "S3_arena_duel", when: "突破伏擊抵達演武場", set_flag: "flag_f010_main_approach_mapped"}
    - {from: "S3_arena_duel", to: "S4_cleared", when: "擊敗一文字", set_flag: "flag_f010_boss_ichimonji_defeated"}
  failure_rules:
    - "迷宮繞路與伏擊只消耗補給與時間，不鎖死主線；Boss 戰滅團依全塔通則處理"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：three_rules_learned 解鎖竹海導航輔助；disciplined_approach 使 Boss 戰開場落葉密度常態且首輪風向預先播報；forced_breakthrough 使 Boss 戰開場落葉密度最高檔、首輪無「無風」喘息（見 boss.md 第 2 節場地修正）；approach_mapped 使參道補給點常駐（caravan_seed_to_f011 則使其提前額外開放）；boss_defeated 開啟上層階梯，竹取町與筍芽村轉為後方補給聚落。
- **合規獎勵**：Boss 掉落與 LA 見 [`../boss.md`](../boss.md) 第 5 節（EXP／Col 為總池、依參戰貢獻分配，36 人平均每人 EXP 9,000、Col 1,500）；主線完成額外獎勵為**每位完成者各得 EXP 3,000**（個人獎勵、非總池、組隊不瓜分），與 Boss 平均份額合計約 EXP 12,000，約 Lv.19 升級經驗 27,853 的 43%。
- **伏筆**：商隊種子 `flag_f010_caravan_seed_to_f011` 與竹鋼工法通往上層接力；青葉去留依支線分支，不替上層定稿。

## 5. 劇情回收對照（Payoff）

下表把既有支線旗標在主線中的回收點集中列明，**不新增旗標、獎勵或鄰層定義**。未完成支線時主線仍可完整推進；差異只在對話、準備資訊與戰後態度，不鎖死攻略。

| 前置伏筆／旗標 | 主線回收點 | 無旗標版本 |
| :--- | :--- | :--- |
| 師範劍理「急著出劍的人，先把自己的破綻遞給對手」 | 第三幕看破居合首次觸發後，情報員以同一句話提醒全隊改用佯攻；戰後師範只問「聽見安靜了嗎」 | 仍由 Boss 架勢、鞘鳴與落葉密度教學看破 |
| `flag_f010_bamboo_navigation_learned`／`flag_f010_child_rescued` | 第一幕一項感官檢定自動通過；戰後小滿在筍芽村公告板旁考玩家辨竹節，回收導航教學 | 三處信標照常測繪，小滿維持一般採集對話 |
| `flag_f010_disciple_reconciled`／`flag_f010_disciple_departed` | 前者青葉可受聘嚮導，戰後回道場門口而不入內，師範默許；後者演武場木劍刻「不急」，師範提及遠行弟子時停頓 | 青葉不介入主線，道場維持日常對練 |
| `flag_f010_teahouse_trust`／`flag_f010_information_buyout` | 前者阿千代在第二幕前提供進階路線交換；後者風見慎以較低情報價出售路線標註，但茶屋進階交換不開放 | 隊伍自行驗證假捷徑，代價為時間與補給 |
| `flag_f010_false_bamboo_route_exposed` | 第二幕假捷徑死路預先標記，採集者回流近郊，參道公告板保留澄清告示 | 迷宮中自行驗證並標記死路 |
| `flag_f010_blade_pattern_restored`／`flag_f010_blade_pattern_sealed` | 前者源三在戰前開放改良竹紋刀與工法對話；後者工坊走無紋實用路線、維護價格下降 10%，戰後不再提拓本 | 鍛冶町維持一般維護與訂製服務 |
| `flag_f010_caravan_seed_to_f011` | 第二幕參道補給點提前額外開放並出現護衛招募公告；戰後商隊種子只作跨層伏筆，不替第 011 層定主題、物價或任務 | 補給點於 `flag_f010_main_approach_mapped` 後常駐開放 |
| `flag_f010_main_disciplined_approach`／`flag_f010_main_forced_breakthrough` | 前者戰後情報員承認「慢，才是這次的快」；後者師範只評「活著回來，不等於學會」 | 分支二選一，兩者互斥，皆可通關 |
