---
quest_id: "quest-f010-teahouse-information"
floor: 10
strata_act: 1
title_zh: "茶屋的情報交換"
title_en: "Information at the Teahouse"
quest_type: "支線任務 / 情報與博弈"
estimated_duration_min: 40
cross_floor_thread: "貫穿百層的「雲帆商隊」經濟史（lore/CROSS_FLOOR_THREADS.md 長線二的補給種子節點）"
prerequisites:
  - "抵達竹取町並進入茶屋「霧笛」"
  - "建議等級 Lv.17–20"
world_flags_set:
  - "flag_f010_teahouse_trust"
  - "flag_f010_false_bamboo_route_exposed"
  - "flag_f010_caravan_seed_to_f011"
  - "flag_f010_information_buyout"
ai_assisted: true
ai_role: "AI 依認領承諾（issue #72）擴寫劇本與狀態機，原創逐檔標註；待人類審閱，送交社群審核（🔵社群校對期）"
ai_workflow: "層主定主題與分支方向；AI 擴寫三幕/分支/狀態機並對照 NARRATIVE_CRAFT_STANDARD 自檢旗標一致性；待人類審閱，送交社群審核"
human_curator: "@james941022"
---

# 📜 劇本與任務：茶屋的情報交換

> 【本計畫原創】阿千代的茶屋不賣情報，只賣茶。但全町的人都知道，想知道竹海裡發生了什麼，來這裡坐一個下午就夠了——前提是你也得說一點什麼。

## 1. 劇情核心與情感張力

茶屋「霧笛」是竹取町的情報心臟：老闆娘阿千代以「交換」而非販售的方式流通消息——你說一件你知道的，她回一件你不知道的。情報商風見慎則主張明碼標價，認為交換制讓情報品質無法保證。近期一條「竹海捷徑」的假情報在町內流傳，已有採集者因此迷路受傷；假情報的源頭指向兩人之一的客人。玩家要在交換與買賣兩套情報倫理之間查清真相，並決定假情報的處置方式。

## 2. 觸發條件與感官開場

- **觸發**：進入茶屋「霧笛」點一杯茶，阿千代問「今天帶來什麼消息」；或先在商店街遇見風見慎兜售竹海地圖。
- **感官開場**：焙茶香與風鈴聲，紙門外是參道人聲；阿千代斟茶的手穩得像量尺，風見慎的算盤聲從隔壁桌傳來。
- **sensory_hooks**（聯動 `environment.yaml`）：茶屋段聯動 `sensory_details.olfactory_scents` 茶屋項與 `taste_profiles` 抹茶和菓子、`soundscape_layers.midground_events` 風鈴紙門聲；實地驗證捷徑段聯動 `mist_system.visibility_m` 與 `gameplay_modifiers.bamboo_fog`。
- **跨支線接口**：若已寫入 `flag_f010_sword_grave_known`（支線《道場破門弟子》分支 C），阿千代會多一段隱藏對話，承認送米之事她早已知情，並開放一條竹海東側險徑情報。

## 3. 分幕與分支

### 第一幕：交換的規矩

阿千代示範交換制：玩家分享任一野外見聞（怪物分布、採集點、風向規律皆可），她回報一條等值情報。風見慎插話，指出交換制的盲點：沒人驗證真偽，假情報就是這樣混進來的。

### 第二幕：假捷徑的源頭

玩家追查「竹海捷徑」情報的傳播鏈：採集者、旅籠客人、商隊護衛。實地驗證捷徑路線（竹海迷宮中圈），確認那是一條通往竹甲武者巢穴的死路。源頭是一名想獨佔採集點的採集者，故意放出假情報引開競爭者。

- **分支 A（茶屋公開澄清）**：透過阿千代的交換網絡公開真相，假情報在一日內被町內人盡皆知。寫入 `flag_f010_false_bamboo_route_exposed` 與 `flag_f010_teahouse_trust`，茶屋情報對玩家永久開放進階交換。
- **分支 B（明碼標價買斷）**：與風見慎合作，買斷假情報的傳播者名單並逐一通知受害者，情報以價格而非人情流通，寫入 `flag_f010_information_buyout`。風見慎的生意擴大，阿千代的茶屋冷清了幾天——但她說「這樣也好，茶要慢慢喝」。
- **分支 C（商隊種子）**：玩家提出第三條路：把驗證過的竹海路線與竹鋼補給需求整理成商隊委託，公開招募護衛與採集者，讓正確情報變成生意。假情報本身同步處置：委託公告旁張貼澄清告示，標明「竹海捷徑」為通往竹甲武者巢穴的死路、附驗證路線圖，並逐一通知已知受害採集者；放假情報的採集者被要求公開道歉並參與首趟商隊護衛將功補過。寫入 `flag_f010_caravan_seed_to_f011` 與 `flag_f010_false_bamboo_route_exposed`，作為通往第 011 層的商隊補給種子（不替上層定主題）。

### 第三幕：茶的價格

阿千代為玩家斟最後一杯茶，說情報的價格從來不是 Col，是「你願意為它負責到什麼程度」。風見慎在隔壁桌默默把算盤收了起來。

```yaml
quest_state_machine:
  quest_id: "quest-f010-teahouse-information"
  initial_state: "S0_available"
  states:
    - {id: "S0_available", note: "茶屋或商店街接取"}
    - {id: "S1_exchange_rule", note: "體驗交換制情報"}
    - {id: "S2_trace_false_route", note: "追查假捷徑傳播鏈並實地驗證"}
    - {id: "S3A_teahouse_clarify", note: "茶屋公開澄清"}
    - {id: "S3B_buyout", note: "情報商買斷名單"}
    - {id: "S3C_caravan_seed", note: "整理商隊委託"}
    - {id: "S4_resolved", note: "依分支寫入旗標"}
  transitions:
    - {from: "S0_available", to: "S1_exchange_rule", when: "完成一次情報交換"}
    - {from: "S1_exchange_rule", to: "S2_trace_false_route", when: "接受追查"}
    - {from: "S2_trace_false_route", to: "S3A_teahouse_clarify", when: "選擇茶屋澄清"}
    - {from: "S2_trace_false_route", to: "S3B_buyout", when: "選擇買斷"}
    - {from: "S2_trace_false_route", to: "S3C_caravan_seed", when: "選擇商隊委託"}
    - {from: "S3A_teahouse_clarify", to: "S4_resolved", when: "真相公開", set_flags: ["flag_f010_false_bamboo_route_exposed", "flag_f010_teahouse_trust"]}
    - {from: "S3B_buyout", to: "S4_resolved", when: "受害者通知完成", set_flag: "flag_f010_information_buyout"}
    - {from: "S3C_caravan_seed", to: "S4_resolved", when: "委託與澄清公告張貼、受害者通知完成", set_flags: ["flag_f010_caravan_seed_to_f011", "flag_f010_false_bamboo_route_exposed"]}
  failure_rules:
    - "實地驗證捷徑時迷路不致死，代價為時間與補給；可循溪流聲返回近郊"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：teahouse_trust 解鎖茶屋進階情報交換；false_bamboo_route_exposed（分支 A 或 C 皆寫入）使假情報被公開澄清、死路被標記、採集者回流近郊；information_buyout 使風見慎情報價格下降 15%、茶屋進階交換不開放；caravan_seed_to_f011 在參道公告板留下商隊委託並使參道補給點提前額外開放，作為跨層長線二（雲帆商隊）的種子節點。
- **合規獎勵（每位完成玩家各得，個人獎勵、非隊伍總額，組隊不瓜分）**：1,000 Col、EXP 4,000（約 Lv.19 升級經驗 27,853 的 14%）、解毒結晶 ×1、竹海路線圖（道具，Act I 標準內）。
- **伏筆**：商隊委託指向第 011 層（塔夫特）方向的補給需求，僅留種子，不預設上層內容。

## 5. 商隊委託範例（分支 C 的具體呈現）

以下為分支 C 公告板可直接張貼的**範例委託**，用來把「商隊種子」落成可讀的貨單與責任分工；數量與報酬是本層範例值，不是第 011 層的定價或任務定義，上層可自願讀取 `flag_f010_caravan_seed_to_f011`，無旗標時其內容須完整成立。

| 項目 | 範例內容 |
| :--- | :--- |
| 路線 | 竹取町北門 → 近郊竹林已驗證路線 → 參道補給點；假「竹海捷徑」死路在公告旁同步標記，不列入路線 |
| 貨物 | 竹鋼維護材料、低階回復結晶與解毒結晶（限量）、竹製水筒；售價沿用本層商店規格（回復 300 Col／解毒 450 Col／水筒 80 Col），不預設上層物價 |
| 人員 | 採集者負責路線標記、護衛負責近郊至參道段警戒；放假情報的採集者公開道歉並參與首趟護衛將功補過 |
| 情報節點 | 阿千代茶屋可打聽護衛招募；風見慎販售商隊護衛與補給需求情報，兩者不壟斷委託 |
| 完成判準 | 委託與澄清公告張貼、已知受害採集者逐一通知、首趟貨物抵達參道補給點；完成後寫入 `flag_f010_caravan_seed_to_f011` 與 `flag_f010_false_bamboo_route_exposed` |
| 本層效果 | 參道補給點在主線測繪完成前提前額外開放，並增加護衛招募公告；主線測繪完成後補給點常駐，商隊聲層與公告保留 |
| 跨層邊界 | 只留下路線、補給需求與竹鋼工法種子；不替第 011 層定主題、商隊規模、物價、護衛報酬或任務流程 |
