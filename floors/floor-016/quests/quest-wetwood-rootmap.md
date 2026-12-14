---
quest_id: "quest-f016-wetwood-rootmap"
floor: 16
strata_act: 2
title_zh: "濕木林的根脈地圖"
title_en: "Rootmap of the Wetwood"
quest_type: "支線任務 / 地城前置與生態抉擇"
estimated_duration_min: 55
cross_floor_thread: ""
prerequisites:
- "抵達濕木哨站並與希婭對話"
- "建議等級 Lv.29–32"
world_flags_set:
- "flag_f016_dozuchi_driven_off"
- "flag_f016_root_channels_diverted"
- "flag_f016_wetwood_roots_repaired"
ai_assisted: true
ai_workflow: "Dozuchi the Ley Liner 為 Integral Factor 遊戲版名稱；根道生態、人物與分支全為本計畫原創"
human_curator: "@roblox01011"
---

# 📜 劇本與任務：濕木林的根脈地圖

> Dozuchi the Ley Liner 為遊戲版名稱錨點；本任務的根道、人物與解法均為原創，不移植遊戲版數值。

> 濕木林的地圖不是畫在紙上，是刻在樹根上。根往哪裡彎，水就往哪裡流；根在哪裡斷，路就在哪裡塌。

## 1. 劇情核心與情感張力

濕木哨站的凝露回收量連續下降，根道多處塌陷。嚮導希婭判斷是 Dozuchi 沿地下水脈掘進，牠的隧道讓水流更通，卻把根道掘成空洞。攻略組想殺牠穩路，生活玩家怕殺牠後水脈堵死。玩家要先繪製根脈地圖，再決定驅趕、引水或修根。

## 2. 觸發條件與感官開場

- **觸發**：濕木哨站清晨凝露桶只裝了半桶，希婭請玩家協助測根。
- **感官開場**：樹冠下潮氣撲面，葉面凝露滴在肩甲上冰涼；腳下根橋傳來細微震動，像地下有什麼巨大的東西在翻身。

## 3. 分幕與分支

### 第一幕：聽根

玩家在三處根道節點敲擊樹根、觀察根蛙叫聲與凝露流向，拼出 Dozuchi 的掘進路線。測量結果顯示牠不是亂掘，而是追著最甜的地下水脈走——牠和人類在搶同一條水。

### 第二幕：三種解法

- **分支 A（武力驅趕）**：在根道深處迎戰 Dozuchi（Lv.32 菁英），把牠逼回地下深層。根道暫時穩定，但水脈流量下降，汲脈鎮清水價格上升；寫入 `flag_f016_dozuchi_driven_off`。
- **分支 B（引水改道）**：開鑿引水溝把甜水脈引向廢棄根道，讓 Dozuchi 自己改道。需護送測脈師完成三處水閘調整，期間甲蟲群襲擊；寫入 `flag_f016_root_channels_diverted`，濕木林凝露回收恢復。
- **分支 C（修根共存）**：以濕木硬根與鹽磚加固塌陷根道，保留 Dozuchi 隧道作水道。耗時最長，需採集硬根與鹽殼；寫入 `flag_f016_wetwood_roots_repaired`，哨站新增根道休息點。

### 第三幕：地圖完成

希婭把新根脈地圖刻在哨站木牌上。無論選哪條分支，地圖都會標明 Dozuchi 路線與安全根道；差別在於水價、巡邏委託與哨站設施。

```yaml
quest_state_machine:
quest_id: "quest-f016-wetwood-rootmap"
initial_state: "S0_available"
states:
- {id: "S0_available", note: "濕木哨站接取"}
- {id: "S1_listen_roots", note: "三處根道節點測量"}
- {id: "S2A_drive_dozuchi", note: "根道深處迎戰 Dozuchi"}
- {id: "S2B_divert_water", note: "開鑿引水溝並護送測脈師"}
- {id: "S2C_repair_roots", note: "加固塌陷根道"}
- {id: "S3_resolved", note: "根脈地圖完成"}
transitions:
- {from: "S0_available", to: "S1_listen_roots", when: "與希婭對話"}
- {from: "S1_listen_roots", to: "S2A_drive_dozuchi", when: "選擇武力驅趕"}
- {from: "S1_listen_roots", to: "S2B_divert_water", when: "選擇引水改道"}
- {from: "S1_listen_roots", to: "S2C_repair_roots", when: "選擇修根共存"}
- {from: "S2A_drive_dozuchi", to: "S3_resolved", when: "Dozuchi 退回深層", set_flag: "flag_f016_dozuchi_driven_off"}
- {from: "S2B_divert_water", to: "S3_resolved", when: "引水溝完成", set_flag: "flag_f016_root_channels_diverted"}
- {from: "S2C_repair_roots", to: "S3_resolved", when: "根道加固完成", set_flag: "flag_f016_wetwood_roots_repaired"}
failure_rules:
- "根道塌陷不致死，玩家落入乾洞後可由根鬚爬回；代價為時間與補給"
- "Dozuchi 戰撤退後可重新挑戰，不鎖死分支"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：`flag_f016_dozuchi_driven_off` 使根道巡邏減少但清水漲價；`flag_f016_root_channels_diverted` 使凝露回收恢復、哨站價格下降；`flag_f016_wetwood_roots_repaired` 新增根道休息點與硬根商店。
- **合規獎勵**：4,600 Col、濕木硬根 ×6、高空水晶砂 ×3、根脈地圖（道具，濕木林索敵距離小幅提升）。
- **上下層銜接**：希婭聽根判水的手法與第 15 層海因茨聽鋼柱判潮同源，都是 Act II「以聲音讀水」的生存技；根脈地圖副本將隨 `flag_f016_water_ledger_to_f017` 送往第 17 層，作為上層測繪的地下水參考，不替上層定主題。Dozuchi 的深層隧道指向迷宮塔地下水閘，為 Boss 蓄水廳水位系統提供生態解釋。
