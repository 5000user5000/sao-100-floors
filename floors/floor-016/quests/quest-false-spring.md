---
quest_id: "quest-f016-false-spring"
floor: 16
strata_act: 2
title_zh: "鹽殼下的假泉"
title_en: "The False Spring Beneath the Salt"
quest_type: "支線任務 / 情報與商隊護送"
estimated_duration_min: 50
cross_floor_thread: "雲帆商隊經濟史（F015 托比亞斯鹽貨線 → F016 鹽原路線 → F017 補給種子）"
prerequisites:
- "在鹽殼營地聽聞假泉情報"
- "建議等級 Lv.28–31"
world_flags_set:
- "flag_f016_false_spring_exposed"
- "flag_f016_caravan_water_route"
- "flag_f016_salt_scale_trust"
ai_assisted: true
ai_workflow: "人物、假泉情報與商隊分支全為本計畫原創"
human_curator: "@roblox01011"
---

# 📜 劇本與任務：鹽殼下的假泉

> 原作未描寫第 16 層商隊與水脈情報；本任務全為原創。

> 鹽原上最危險的不是沒有水，是地圖上畫著一口泉，而你把最後一囊水都押在它身上。

## 1. 劇情核心與情感張力

鹽殼營地流傳一張便宜的水脈圖，標著一口「鹽殼下的清泉」，位置正好在商隊捷徑上。鹽商奧倫懷疑是假圖，卻不敢公開揭發——他自己也賣情報，揭發會讓所有人懷疑他的圖。玩家要實地驗證假泉，並護送雲帆商隊走完鹽原，決定真相的公布方式。

## 2. 觸發條件與感官開場

- **觸發**：鹽殼營地情報攤，奧倫把兩張地圖並排：一張貴、一張便宜，標記卻幾乎相同。
- **感官開場**：正午鹽原反光刺眼，蒸發池在遠處像湖面一樣晃動；商隊駝獸的鈴聲被熱風吹得斷斷續續。

## 3. 分幕與分支

### 第一幕：兩張地圖

奧倫說明真圖的測脈日期與誤差範圍，假圖則精確得不合理。玩家選擇先驗證假泉，或先護送商隊走大道。

### 第二幕：鹽原驗證

- **分支 A（武力清路）**：直接清掉假泉周邊鹽塵獵犬巢，讓假圖路線變成真路。最快，但獵犬領地真空招來跳蜥擴張，鹽殼採集委託報酬下降。
- **分支 B（情報揭發）**：蒐集賣圖者證據並在營地公告板公開，寫入 `flag_f016_false_spring_exposed`；奧倫生意受損但信任玩家，寫入 `flag_f016_salt_scale_trust`，後續情報折扣。
- **分支 C（商隊實測）**：護送商隊沿真圖路線走完鹽原，以實際水位與鹽殼聲響重繪路線，寫入 `flag_f016_caravan_water_route`，解鎖商隊補給站。

### 第三幕：地圖的價格

奧倫把新地圖定價，定價邏輯依分支不同。結語：「情報的價值不是它多準，是它錯的時候誰渴死。」

```yaml
quest_state_machine:
quest_id: "quest-f016-false-spring"
initial_state: "S0_available"
states:
- {id: "S0_available", note: "鹽殼營地情報攤接取"}
- {id: "S1_two_maps", note: "比較真假水脈圖"}
- {id: "S2A_clear_hounds", note: "清掉假泉獵犬巢"}
- {id: "S2B_expose_map", note: "蒐證並公開假圖"}
- {id: "S2C_escort_caravan", note: "護送商隊實測路線"}
- {id: "S3_resolved", note: "新地圖定價"}
transitions:
- {from: "S0_available", to: "S1_two_maps", when: "與奧倫對話"}
- {from: "S1_two_maps", to: "S2A_clear_hounds", when: "選擇武力清路"}
- {from: "S1_two_maps", to: "S2B_expose_map", when: "選擇情報揭發"}
- {from: "S1_two_maps", to: "S2C_escort_caravan", when: "選擇商隊實測"}
- {from: "S2A_clear_hounds", to: "S3_resolved", when: "獵犬巢清除"}
- {from: "S2B_expose_map", to: "S3_resolved", when: "證據公開", set_flag: "flag_f016_false_spring_exposed"}
- {from: "S2C_escort_caravan", to: "S3_resolved", when: "商隊抵達汲脈鎮", set_flag: "flag_f016_caravan_water_route"}
failure_rules:
- "鹽塵中迷路不致死，代價為時間與水囊；可回鹽殼大道重新驗證"
- "商隊護送失敗可重新接取，不鎖死分支"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：`flag_f016_false_spring_exposed` 使假圖商消失、真情報短期漲價；`flag_f016_caravan_water_route` 解鎖鹽原補給站；`flag_f016_salt_scale_trust` 使奧倫情報對玩家折扣。
- **合規獎勵**：4,200 Col、風蝕精鋼 ×3、濾布 ×4、防鹽塵面巾（防具，鹽塵遮蔽減輕，Act II 標準內）。
- **上下層銜接**：奧倫的貨源與路線情報承接第 15 層鹽官托比亞斯的峽鹽商隊；若下層走 `flag_f015_salt_convoy_canyon_route`，鹽灘怪物密度上升使商隊更依賴本層鹽殼大道，假泉圖因此熱賣。重繪後的水脈路線圖副本將隨 `flag_f016_water_ledger_to_f017` 送往第 17 層測繪隊，不替上層定主題。
