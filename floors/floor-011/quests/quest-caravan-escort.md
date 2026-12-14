---
quest_id: "quest-f011-caravan-escort"
floor: 11
strata_act: 2
title_zh: "過橋的貨"
title_en: "Cargo Across the Bridge"
quest_type: "支線任務 / 護衛與載重調度"
estimated_duration_min: 55
cross_floor_thread: "貫穿百層的「雲帆商隊」經濟史（lore/CROSS_FLOOR_THREADS.md 長線二）；讀取第 010 層商隊種子旗標 flag_f010_caravan_seed_to_f011"
prerequisites:
  - "抵達塔夫特並前往橋稅所旁商棧"
  - "建議等級 Lv.21–24"
  - "建議已理解載重規則（近橋段 4,000kg／中索段 2,500kg／遠塔段 1,800kg）"
world_flags_set:
  - "flag_f011_caravan_escorted"
  - "flag_f011_caravan_cargo_lost"
ai_assisted: true
ai_role: "AI 依認領承諾（issue #132）擴寫劇本與狀態機，原創逐檔標註；待人類審閱，送交社群審核（🔵社群校對期）"
ai_workflow: "層主定主題與分支方向；AI 擴寫三幕/分支/狀態機並對照 NARRATIVE_CRAFT_STANDARD 自檢旗標一致性；待人類審閱，送交社群審核"
human_curator: "@james941022"
---

# 📜 劇本與任務：過橋的貨

> 蘇衡說，貨過了橋才算貨。沒過橋之前，都只是重量。

## 1. 劇情核心與情感張力

商隊代理人蘇衡有一批貨要過橋：高碳鋼胚料、結晶補給與下層進口的竹鋼維護材（僅一小筆）。橋的三段載重上限逐段遞減，貨必須分批、配重、排程，挑夫阿蠻的人手與橋面排班都吃緊。玩家擔任護衛兼調度：決定每批貨的組成與過橋順序、應對峽谷魔物與橋面傾斜警告，並在意外發生時抉擇保貨還是保人——貨可以再買，挑夫掉下去就沒有了。

**跨層種子接口（兩版皆可完整完成）**：若已寫入 `flag_f010_caravan_seed_to_f011`（第 010 層支線《茶屋的情報交換》分支 C），下層商隊規模較大：貨量與挑夫人手皆增加、塔夫特物價 -10%（旅店不參與折扣，維持 180／220）、蘇衡開出護衛委託的正式合約（本支線即該委託），調度批次更多但容錯較高；若無該旗標，則為小商隊版：蘇衡臨時拼湊的小批貨物、物價常態、人手緊缺，批次較少但每批更吃緊。兩版劇情骨幹、分支與旗標相同，僅規模與物價不同，無旗標不鎖任務。

## 2. 觸發條件與感官開場

- **觸發**：在橋稅所旁商棧接取蘇衡的護衛委託；或先在挑夫行會聽阿蠻談人手吃緊、或在秤重所看見商隊貨單後，再到商棧接取（反序觸發，見狀態機）。傳聞中提及竹海商隊自下層而來，僅一句帶過。
- **感官開場**：商棧裡是木箱、油布與結晶包裝紙的氣味，蘇衡的算盤聲與橋頭的號子聲隔牆相和；貨箱上秤時秤桿的吱呀聲，是這座城的背景音。
- **sensory_hooks**（聯動 `environment.yaml`）：商棧段聯動 `sensory_details.olfactory_scents` 木箱與油布項、`sensory_details.soundscape_layers` 算盤與號子聲；橋面段聯動 `climate.wind`（峽谷風影響橋面晃動與傾斜判讀）、`sensory_details.tactile_surfaces` 橋面鋼板與貨繩項、`lighting.sunlight_kelvin_noon`（5600K）。

## 3. 分幕與分支

### 第一幕：分批與配重

玩家與蘇衡、阿蠻共同排程：貨物總重超過遠塔段上限 1,800kg，必須分批。玩家決定每批的貨物組成（重貨先行或輕貨先行、結晶與胚料是否同批），並分配挑夫與護衛站位——單段同側站位超過上限 60% 觸發傾斜警告（傾角 3°→6°→9°，9° 滑落判定），站位分散是基本功。嚴九章在秤重所逐批複秤，超重批次直接退回重排（不懲罰，僅耗時）。

### 第二幕：橋上的意外

貨隊行至中索段（上限 2,500kg）時，峽谷飛行魔物被貨箱的反光驚動，俯衝騷擾貨隊；同時一陣峽谷強風使橋面傾角上升，傾斜警告響起。玩家須同時應對：擊退魔物（武力）、以聲響／道具驅散（情報／道具解）、或指揮挑夫停步蹲低、分散站位穩橋（調度解）——多解，任一為主、其餘為輔。混亂中一批貨的綁繩鬆脫，貨箱滑向橋緣，壓住一名挑夫的衣角；橋面傾角逼近 9°。

### 第三幕：保貨或保人（二分支互斥，各有代價）

- **分支 A（全貨過橋）**：玩家冒險穩住滑動的貨箱（需在傾角警告中完成綁繩修復與站位再分配，期間承受魔物攻擊與滑落判定風險；組隊時可分工，一人穩貨、一人護衛），全批貨物完整過橋。代價：玩家與挑夫承受實質 HP 損耗與補給消耗，過橋時程大幅延誤，蘇衡須支付橋面逾時費；若修復失敗則轉入分支 B 結算。寫入 `flag_f011_caravan_escorted`。
- **分支 B（棄貨保人）**：玩家當機立斷割斷綁繩，讓滑動的貨箱墜入峽谷，橋面傾角立刻回穩，挑夫全員無恙。代價：該批貨物（高碳鋼胚料為主）全損，蘇衡損失慘重、商棧短期缺貨漲價，玩家報酬降低；但阿蠻與挑夫行會對玩家信任大增——「貨可以再買」是這座城的規矩。寫入 `flag_f011_caravan_cargo_lost`。

兩分支皆使商隊其餘貨物過橋、任務完成，差異在代價由誰承擔：保貨的代價是人身風險與補給，棄貨的代價是貨物損失與報酬。無免費最優解。

```yaml
quest_state_machine:
  quest_id: "quest-f011-caravan-escort"
  initial_state: "S0_available"
  states:
    - {id: "S0_available", note: "商棧接取護衛委託"}
    - {id: "S0b_heard_rumor", note: "反序觸發：先在行會或秤重所得知商隊需求"}
    - {id: "S1_scheduling", note: "分批配重與站位排程（讀取 flag_f010_caravan_seed_to_f011 決定商隊規模）"}
    - {id: "S2_crossing", note: "逐批過橋"}
    - {id: "S3_incident", note: "中索段魔物騷擾與傾斜警告、貨箱滑動"}
    - {id: "S4A_save_cargo", note: "穩貨修復、全貨過橋"}
    - {id: "S4B_drop_cargo", note: "割繩棄貨、保全挑夫"}
    - {id: "S5_resolved", note: "依分支寫入旗標"}
  transitions:
    - {from: "S0_available", to: "S1_scheduling", when: "接受蘇衡委託"}
    - {from: "S0_available", to: "S0b_heard_rumor", when: "先在行會或秤重所得知需求"}
    - {from: "S0b_heard_rumor", to: "S1_scheduling", when: "持線索到商棧接取，排程教學縮短"}
    - {from: "S1_scheduling", to: "S2_crossing", when: "排程通過嚴九章複秤"}
    - {from: "S2_crossing", to: "S3_incident", when: "中索段意外發生"}
    - {from: "S3_incident", to: "S4A_save_cargo", when: "選擇穩貨修復"}
    - {from: "S3_incident", to: "S4B_drop_cargo", when: "選擇割繩棄貨"}
    - {from: "S4A_save_cargo", to: "S5_resolved", when: "全批貨物過橋", set_flag: "flag_f011_caravan_escorted"}
    - {from: "S4A_save_cargo", to: "S4B_drop_cargo", when: "穩貨修復失敗，貨箱墜谷但挑夫無恙"}
    - {from: "S4B_drop_cargo", to: "S5_resolved", when: "其餘貨物過橋、清點損失", set_flag: "flag_f011_caravan_cargo_lost"}
  failure_rules:
    - "排程超重僅退回重排，不懲罰"
    - "穩貨修復失敗轉入棄貨結算，不致任務失敗、不致挑夫死亡"
    - "玩家 HP 歸零依系統規則處理，任務可重新接取，未寫入旗標前不結算"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：`flag_f011_caravan_escorted` 使商棧貨源充足、蘇衡開放進階商隊委託；`flag_f011_caravan_cargo_lost` 使商棧短期缺貨漲價、阿蠻與挑夫行會信任上升並開放挑夫日常委託。兩旗標互斥，僅寫入其一。`flag_f010_caravan_seed_to_f011` 僅影響規模與物價（大商隊版物價 -10%，旅店除外），不影響旗標寫入。
- **合規獎勵（每位完成玩家各得，個人獎勵、非隊伍總額，組隊不瓜分）**：分支 A：EXP 5,800（約 Lv.22 升級經驗 36,531 的 15.9%）、Col 1,600；分支 B：EXP 5,800（約 Lv.22 升級經驗 36,531 的 15.9%）、Col 900（貨損反映於報酬，經驗不打折——保人的抉擇不該被系統懲罰）。
- **伏筆**：商隊貨流是雲帆商隊長線在本層的節點，貨物去向指向更高層的補給需求，僅留種子，不預設上層內容。
