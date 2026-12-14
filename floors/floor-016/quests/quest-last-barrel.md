---
quest_id: "quest-f016-last-barrel"
floor: 16
strata_act: 2
title_zh: "最後一桶清水"
title_en: "The Last Barrel of Clear Water"
quest_type: "攻略主線 / 配水與迷宮前置"
estimated_duration_min: 70
cross_floor_thread: "雲帆商隊經濟史（F008 麵粉 ↔ F015 峽鹽 ↔ F016 清水與濾布 ↔ F022）"
prerequisites:
- "抵達汲脈鎮並在配水廣場登記水囊"
- "建議等級 Lv.28–32"
- "可選承接第 15 層 flag_f015_cableway_reinforced／flag_f015_salt_convoy_canyon_route：影響蒸餾棚維護價與商隊補給節奏，不鎖主線"
world_flags_set:
- "flag_f016_water_ration_reformed"
- "flag_f016_private_cistern_exposed"
- "flag_f016_distillery_expanded"
- "flag_f016_labyrinth_sluice_open"
ai_assisted: true
ai_workflow: "遊戲版僅借炎熱缺水主題；城鎮、人物、配水衝突與分支全為本計畫原創"
human_curator: "@roblox01011"
---

# 📜 劇本與任務：最後一桶清水

> 原作未描寫第 16 層主城與配水制度；本任務人物、地點與分支均為原創。

> 攻略組說：「沒有水，我們進不了迷宮。」生活玩家說：「沒有水，我們活不過明天。」水務官把最後一桶清水放在廣場中央，問所有人：這一桶，到底該給誰？

## 1. 劇情核心與情感張力

汲脈鎮蓄水庫連續三日低於配給線。表面原因是水脈改道，實際同時發生三件事：蒸餾棚鹽堵降低產量、濕木林根道塌陷減少凝露回收、鹽商奧倫把一批清水囤進私人水窖準備高價賣給商隊。水務官塔莉亞不是壞人，她只是用舊配給表分配新現實；攻略組也不是強盜，他們若延誤進迷宮，整層前線都會停滯。玩家要查清真相，並決定清水先給誰、制度怎麼改。

## 2. 觸發條件與感官開場

- **觸發**：配水廣場水位線露出內圈，銅鑼敲三聲；塔莉亞請玩家協助調查。
- **感官開場**：鹽粉吹進嘴裡，蒸餾棚白汽比平日稀薄，排隊領水的人把空水囊捏得咯咯作響；廣場地面三圈水位線中，最內圈在熱光下白得刺眼。

## 3. 分幕與分支

### 第一幕：三個缺口

玩家依序調查蒸餾棚、濕木哨站與商隊倉庫。每處都有一部分真相：巴魯的蒸餾棚鹽堵是真的，希婭的根道塌陷是真的，奧倫囤水也是真的，但囤水量不足以解釋全部缺口——真正的大缺口是地下汲水廊一處鹽堵把水引向廢棄支道。

### 第二幕：清淤與分配

- **分支 A（武力清淤）**：直接進地下汲水廊清除鹽堵與水脈盲鰻，恢復水流。最快，但清淤震動會驚動濕木林甲蟲群，濕木哨站巡邏委託增加；寫入 `flag_f016_labyrinth_sluice_open`。
- **分支 B（情報揭發）**：蒐集奧倫囤水證據並在配水廣場公開，迫使商隊釋出清水。短期水價下跌，奧倫信任下降，後續商隊護送報酬提高；寫入 `flag_f016_private_cistern_exposed`。
- **分支 C（生活技擴產）**：協助巴魯改良蒸餾棚濾芯並擴建集露布，以產量解決分配。耗時最長，需完成鹽殼採集與濕木根修補；寫入 `flag_f016_distillery_expanded`，汲脈鎮清水價格永久下降。

### 第三幕：最後一桶

無論選哪條分支，玩家都要在廣場決定最後一桶清水的用途：給攻略組進迷宮、給生活區維持配給、或留給商隊運往第 15／17 層。選擇不改變 Boss 是否可打，但改變 NPC 態度、物價與迷宮水閘初始水位。完成制度改革後寫入 `flag_f016_water_ration_reformed`。

```yaml
quest_state_machine:
quest_id: "quest-f016-last-barrel"
initial_state: "S0_available"
states:
- {id: "S0_available", note: "配水廣場銅鑼三聲，塔莉亞委託"}
- {id: "S1_three_gaps", note: "調查蒸餾棚、濕木哨站、商隊倉庫"}
- {id: "S2A_clear_silt", note: "地下汲水廊武力清淤"}
- {id: "S2B_expose_cistern", note: "蒐證並公開私人水窖"}
- {id: "S2C_expand_distillery", note: "改良濾芯與擴建集露布"}
- {id: "S3_last_barrel", note: "決定最後一桶清水用途"}
- {id: "S4_resolved", note: "配水制度改革，迷宮水閘開啟"}
transitions:
- {from: "S0_available", to: "S1_three_gaps", when: "接受塔莉亞委託"}
- {from: "S1_three_gaps", to: "S2A_clear_silt", when: "選擇武力清淤"}
- {from: "S1_three_gaps", to: "S2B_expose_cistern", when: "選擇情報揭發"}
- {from: "S1_three_gaps", to: "S2C_expand_distillery", when: "選擇生活技擴產"}
- {from: "S2A_clear_silt", to: "S3_last_barrel", when: "鹽堵清除", set_flag: "flag_f016_labyrinth_sluice_open"}
- {from: "S2B_expose_cistern", to: "S3_last_barrel", when: "證據公開", set_flag: "flag_f016_private_cistern_exposed"}
- {from: "S2C_expand_distillery", to: "S3_last_barrel", when: "蒸餾棚擴建完成", set_flag: "flag_f016_distillery_expanded"}
- {from: "S3_last_barrel", to: "S4_resolved", when: "完成分配決策", set_flag: "flag_f016_water_ration_reformed"}
failure_rules:
- "地下汲水廊水位上升時可撤退至檢修台，不致死；代價為時間與水囊補給"
- "揭發失敗只改變奧倫態度與價格，不鎖死主線"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：`flag_f016_water_ration_reformed` 使配水廣場公告改為即時水位制；`flag_f016_private_cistern_exposed` 使清水短期降價、商隊護送報酬上升；`flag_f016_distillery_expanded` 使蒸餾棚新增濾芯商店；`flag_f016_labyrinth_sluice_open` 使迷宮入口水閘初始為中水位。
- **合規獎勵**：5,200 Col、風蝕精鋼 ×4、高空水晶砂 ×4、汲脈水囊（道具，熱壓累積速度小幅下降，Act II 標準內）。
- **上下層銜接**：蒸餾棚鹽鍋與防鏽油來自第 15 層布萊恩港的峽鹽補給（托比亞斯商隊線）；測脈方法承接海因茨的鋼柱聲學判讀。任務完成後，汲脈鎮與雲帆商隊簽下往上補給約定，Boss 擊破後以 `flag_f016_water_ledger_to_f017` 把水位帳本與清水送往尚未定稿的第 17 層，只留種子不替他層定主題。
