---
quest_id: "quest-f048-order-of-water-and-hammer"
floor: 48
strata_act: 5
title_zh: "水聲與錘聲的訂單"
title_en: "An Order of Water and Hammer"
quest_type: "支線任務"
estimated_duration_min: 50
cross_floor_thread: "無名鍛造大師的五把試作劍（僅氛圍呼應，不認領節點）"
prerequisites:
- "抵達琳達斯南區莉茲貝特武器店，與店員 Hanna 對話"
- "建議等級 Lv.62–66"
world_flags_set:
- "flag_f048_custom_sword_commissioned"
- "flag_f048_sword_rushed_quench"
- "flag_f048_sword_patient_quench"
ai_assisted: true
ai_workflow: "AI 依原作考據（莉茲貝特武器店、逐暗者素材歸屬 55 層）擴寫；任務本身為本計畫原創，不改寫《心之溫度》事件"
human_curator: "@roblox01011"
ai_role: "AI 依原作考據與計畫規範原創任務與深化狀態機，待人類層主審校；不改寫原作結局"
---

# 📜 劇本與任務：水聲與錘聲的訂單

> **考據聲明**：本任務為【本計畫原創】。原作事件——2024 年 6 月桐人訂劍、前往 55 層西山取 Crystallite Ingot、6 月 26 日鍛成逐暗者——是背景傳聞，玩家不能重演、不能取得逐暗者或其素材。玩家訂的是屬於自己的劍。

> 每個來琳達斯的劍士都聽過那個傳聞：一把在這間店裡鍛成的劍，和一個為了素材跑去西山的人。Hanna 把訂單簿推過來時說得很清楚：「傳聞歸傳聞。你的劍，要用你的素材、你的時間來換。」

## 1. 劇情核心與情感張力（Synopsis & Stakes）

玩家想在莉茲貝特武器店訂製一把 Act V 標準的劍（大馬士革疊鋼／白金秘銀階梯）。張力不在素材多稀有，而在**時間與水**：南區水量排程決定風箱與拋光機的速度，午水時段全速、其他時段半速；淬火場的溫泉淬火（本計畫原創）需要排隊。趕工的劍能早一天拿到，但韌性打折；等得起的劍，鍛造師會多敲一千錘。任務教玩家讀懂琳達斯的節奏——這座城的生產力由水排程，急不得。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）

- **觸發**：進入南區莉茲貝特武器店。露台搖椅、水車吱呀、店內展示櫃與牆面掛武器（原作描寫）；Hanna 在櫃檯後接待，工坊傳來風箱與鐵錘聲。
- **感官開場（聯動 `environment.yaml`）**：木炭與熱鋼味、運河水氣；若在非午水時段到店，水車轉速明顯較慢，Hanna 會先指給玩家看牆上的水位表——「先學看這個，再談訂單。」

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）

### 第一幕：訂單簿
Hanna 說明流程：自備或購買鋼材（Act V 階梯）、排入鍛造佇列、淬火方式三選一。莉茲貝特本人只在關鍵工序出現（她是玩家角色，不是隨叫隨到的 NPC；對話邊界見人物卡）。

### 第二幕：三種淬火（擇一，代價不同）
- **分支 A（趕工冷水淬）**：當天取劍。代價：劍的耐久度上限略低（-10%），且 `flag_f048_sword_rushed_quench: true`——之後每次回店保養，Hanna 都會提起這把劍「生下來就趕時間」。適合急著上前線的玩家。
- **分支 B（等午水＋溫泉淬）**：等到下一個午水時段鍛造、送城東南淬火場溫泉淬火（本計畫原創地點），需護送鋼材往返並在淬火池邊守候（期間河灘蟹鉗獸騷擾，小規模戰鬥）。耗時最長，成品耐久度 +10%、附「琳達斯淬火」銘文，`flag_f048_sword_patient_quench: true`。
- **分支 C（自備稀有素材）**：玩家自備純淨晶核等 Act V 素材入鋼，費用降低、品質穩定，但素材一旦入爐不可回收——若玩家之後想改訂單，素材不退。考驗的是「想清楚再下錘」。

### 第三幕：試劍
取劍時在店後空地試揮。無論哪個分支，Hanna 都會說同一句話：「劍會記得鍛它的人花了多少時間。你也是。」——致敬原作《心之溫度》的主題，但不複製台詞與事件。

- **失敗與重試**：護送途中鋼材被搶／掉落可重新採購（費用照付）；任務不鎖死玩家行動，等待期間可自由活動。

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）

- **World Flags**：`flag_f048_custom_sword_commissioned`（完成訂製，解鎖後續保養折扣對話）；分支旗標見上，影響 Hanna 與莉茲貝特的後續對話與保養價格帶內波動。
- **合規獎勵**：訂製劍一柄（Act V 標準階梯內，不超過規範一階）；經驗與店鋪好感。**不發放** Crystallite Ingot 或逐暗者相關物品——那是 55 層西山的原作素材歸屬。
- **跨層伏筆**：劍身銘文的鍛造紋路與「無名鍛造大師」傳說的刻痕有微妙相似——僅氛圍呼應，不認領長線節點，留給後續層主決定。

## 5. 深化：分支狀態機與獎勵量化【本計畫原創】

```yaml
state_machine:
  # 註：guard 欄的 branch_choice_locked／party_wipe_or_timeout 等為 quest 內部狀態、非 World Flag；只有 writes／flags_write 的 flag_f048_* 為 World Flag。
  flow: "available -> accepted -> material_choice -> quench_branch(rushed|patient) -> delivery -> complete"
  states: [available, in_progress, branch_pending, complete, failed_retryable]
  transitions:
    - {from: available, to: in_progress, guard: "prerequisites_met"}
    - {from: in_progress, to: branch_pending, guard: "branch_point_reached"}
    - {from: branch_pending, to: complete, guard: "branch_choice_locked", writes: "flag_f048_custom_sword_commissioned"}
    - {from: in_progress, to: failed_retryable, guard: "party_wipe_or_timeout", note: "不寫入完成旗標，可重試；已消耗素材不返還須事前明示"}
  flags_read: ["flag_f047_giant_forest_route_open", "flag_f047_water_channel_tactic_known", "flag_f047_escort_route_trusted"]
  flags_write: "flag_f048_custom_sword_commissioned"
  repeatable: false
  save_schema: "quest_stage + branch_id + flags 持久化"
reward_quantified:
  col: 3000  # 五任務合計 23,250 ≈ 收入基準 77,500 的 30% 任務份額（reference-pack-3 口徑）
  exp: "里程碑保底：約當 Lv64 EXP_to_Next 263,399 的 2-4%（主線取高、支線取低），標原創校準"
  note: "獎勵不超 Act V 幕；高額分支以好感/價格後果平衡，不另增總池"
```
