---
quest_id: "quest-f048-open-the-sluice"
floor: 48
strata_act: 5
title_zh: "開閘"
title_en: "Open the Sluice"
quest_type: "主線戰役"
estimated_duration_min: 120
cross_floor_thread: ""
prerequisites:
- "完成《南北水輪之爭》或取得水位表抄本"
- "建議等級 Lv.62–66，攻略組編制（Boss 戰推薦 36 人）"
world_flags_set:
- "flag_f048_sluice_opened_for_raid"
- "flag_f048_boss_cleared"
- "flag_f048_town_water_restored"
ai_assisted: true
ai_workflow: "AI 依計畫規範（Act V 等級／血條帶、Switch 與 LA 規則）擴寫攻略主線；迷宮塔與 Boss 為本計畫原創，原作未描寫 48 層迷宮區與 Boss"
human_curator: "@roblox01011"
ai_role: "AI 依原作考據與計畫規範原創任務與深化狀態機，待人類層主審校；不改寫原作結局"
---

# 📜 劇本與任務：開閘

> **考據聲明**：原作未描寫第 48 層迷宮區與樓層 Boss；水閘迷宮塔、水閘騎士・加拉特與本主線均為【本計畫原創】。遊戲非正典《關鍵鬥士》48 層無迷宮、無樓層 Boss，僅作對照（見異聞錄）。

> 攻略組要開塔頂的閘，就得借走整條工匠街半天的水。托馬斯問了最後一個問題：「你們打完之後，水還回得來嗎？」

## 1. 劇情核心與情感張力（Synopsis & Stakes）

迷宮塔水道與全城水閘同源：要讓塔內水位進入可通行窗口，必須在指定時段全開上游第一水閘——代價是琳達斯南北區工坊停工半天，前線訂單延誤。攻略主線的難題因此不是戰力，而是**說服一座城為攻略讓路**，以及打完之後把水還回來。情感核心：前線與生活玩家第一次被迫坐在同一張水位表前談判。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）

- **觸發**：攻略組代表抵達水閘管理所，托馬斯攤開水位表。城裡水車聲如常——玩家越熟悉這聲音，越知道停工半天意味著什麼。
- **感官開場（聯動 `environment.yaml`／`audio.md`）**：談判期間背景是工匠街的錘聲與織機聲；達成協議的那一刻，音樂的節奏層逐漸退去，只剩水聲——整座城在屏息。

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）

### 第一幕：讀表
攻略組學習水閘排程與塔內水位對應關係（已完成《南北水輪之爭》者跳過教學並獲得排程情報優勢）。確定開閘窗口：下一個暮水時段。

### 第二幕：借水（談判分支）
- **分支 A（補償工匠街）**：攻略組以 Col 與素材補償停工損失（金額於 Act V 經濟帶內，由公會基金支出）。居民支持，開閘期間市集為攻略組提供補給折扣；代價是公會預算緊縮，後續樓層補給需精打細算（敘事旗標）。
- **分支 B（以工代償）**：攻略組派人協助工匠街趕工半天（生活技小任務群：搬運、研磨、護送）。不花錢、耗時長，但居民好感最高，Hanna 與北區代表會主動提供 Boss 情報（水位機關的舊紀錄）。
- **分支 C（強行開閘）**：不談判，直接操作第一水閘。最快，但 `flag_f048_sluice_opened_for_raid` 以「強行」形式寫入：工匠街停工無補償，居民好感大幅下降，市集價格帶內上漲，且 Boss 戰期間無後方補給支援。攻略組內部也會有人反對——選擇有聲音，不是無聲的選項。

### 第三幕：入塔與 Boss 戰
塔內水道依水位窗口開閉（機制見 README 與 `boss.md`）：高水位浮橋、低水位通道、水道伏鰻與閘門石像兵。塔頂 Boss 房對戰水閘騎士・加拉特（6 條血，Switch 輪替＋守輪隊分工，LA 獎勵見 `boss.md`）。

### 第四幕：還水
Boss 擊破後，塔頂閘門全開，水流回運河——全城水車重新轉動的那一刻是本層的勝利演出（音樂回到主城主題）。`flag_f048_boss_cleared: true`、`flag_f048_town_water_restored: true`。若採分支 C，居民迎接攻略組的方式明顯冷淡，托馬斯只說：「水回來了。帳還沒清。」

- **失敗與重試**：Boss 戰全滅依 SAO 規則處理；開閘窗口錯過需等下一個暮水時段，談判成果保留（分支 C 的好感懲罰亦保留）。

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）

- **World Flags**：見上；居民好感與市集價格依借水分支持久化，影響本層所有後續委託。
- **合規獎勵**：Boss 掉落與 LA 獎勵（Act V 階梯內，見 `boss.md`）；通往 49 層的道路開啟（49 層邁延為原作錨點，本任務不描寫其內容）。
- **跨層伏筆**：塔頂閘門內側刻著與舊水道相同的工匠刻痕——「無名鍛造大師」長線的氛圍呼應，不認領節點；商隊米拉的貨單將因道路暢通而增加往返頻率（長線二回聲）。

## 5. 深化：分支狀態機與獎勵量化【本計畫原創】

```yaml
state_machine:
  # 註：guard 欄的 branch_choice_locked／party_wipe_or_timeout 等為 quest 內部狀態、非 World Flag；只有 writes／flags_write 的 flag_f048_* 為 World Flag。
  flow: "available -> read_schedule -> borrow_water(compensate|labor|force) -> labyrinth_ascent -> boss_gate -> cleared -> water_restored"
  states: [available, in_progress, branch_pending, complete, failed_retryable]
  transitions:
    - {from: available, to: in_progress, guard: "prerequisites_met"}
    - {from: in_progress, to: branch_pending, guard: "branch_point_reached"}
    - {from: branch_pending, to: complete, guard: "branch_choice_locked", writes: "flag_f048_sluice_opened_for_raid／flag_f048_boss_cleared／flag_f048_town_water_restored"}
    - {from: in_progress, to: failed_retryable, guard: "party_wipe_or_timeout", note: "不寫入完成旗標，可重試；已消耗素材不返還須事前明示"}
  flags_read: ["flag_f047_giant_forest_route_open", "flag_f047_water_channel_tactic_known", "flag_f047_escort_route_trusted"]
  flags_write: "flag_f048_sluice_opened_for_raid／flag_f048_boss_cleared／flag_f048_town_water_restored"
  repeatable: false
  save_schema: "quest_stage + branch_id + flags 持久化"
reward_quantified:
  col: 7750  # 五任務合計 23,250 ≈ 收入基準 77,500 的 30% 任務份額（reference-pack-3 口徑）
  exp: "里程碑保底：約當 Lv64 EXP_to_Next 263,399 的 2-4%（主線取高、支線取低），標原創校準"
  note: "獎勵不超 Act V 幕；高額分支以好感/價格後果平衡，不另增總池"
```
