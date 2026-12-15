---
quest_id: "quest-f048-testimony-at-the-gate"
floor: 48
strata_act: 5
title_zh: "傳送門前的證言"
title_en: "Testimony at the Gate"
quest_type: "支線任務"
estimated_duration_min: 45
cross_floor_thread: ""
prerequisites:
- "抵達琳達斯傳送門廣場，聽見居民議論圈內事件"
- "建議等級 Lv.62–66（以調查與交涉為主，戰鬥可避免）"
world_flags_set:
- "flag_f048_gate_testimony_protected"
- "flag_f048_gate_testimony_shared"
- "flag_f048_gate_rumor_sold"
ai_assisted: true
ai_workflow: "AI 依原作考據（2024 年 4 月圈內事件後聖龍聯合於傳送門圍堵桐人）擴寫餘波；任務為本計畫原創，不改寫原作結局"
human_curator: "@roblox01011"
ai_role: "AI 依原作考據與計畫規範原創任務與深化狀態機，待人類層主審校；不改寫原作結局"
---

# 📜 劇本與任務：傳送門前的證言

> **考據聲明**：原作正典——2024 年 4 月「圈內事件」後，桐人查完生命之碑、與亞絲娜分開後回琳達斯，在傳送門被聖龍聯合成員圍住，Schmitt 要求他交出調查結果與兇器。本任務為【本計畫原創】的餘波：玩家不是桐人，不改變原作事件與結局；處理的是事件之後，謠言如何在一座工匠街裡發酵。

> 圈內也能殺人——這句話在琳達斯傳了三天。第四天，開始有人問：那天在傳送門前，到底誰看見了什麼？

## 1. 劇情核心與情感張力（Synopsis & Stakes）

圈內事件的恐慌未退，聖龍聯合的調查人員（原創配角）留在琳達斯逐戶詢問，居民人心惶惶：說多了怕被盯上，不說又怕兇手就在街上。廣場市集的攤主、水閘管理所的托馬斯、武器店的 Hanna 各自看見了事件當晚的一小片。玩家被居民推舉為「外來但中立」的整理者，收集證言並決定如何處置——張力在於真相、安寧與利益三者不可兼得。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）

- **觸發**：傍晚進入傳送門廣場。教堂鐘聲、運河水聲照常，但市集人聲比平日低——人們說話前先看左右（聯動 `environment.yaml` 暮水時段）。
- **調查點**：廣場石橋、水閘管理所、莉茲貝特武器店露台、北區織品街口。每處證言只給一片拼圖，且互相矛盾之處正是謠言的來源。

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）

### 第一幕：三天後的廣場
居民代表說明來意：不是要玩家破案（原作事件的真相不在本任務範圍），是要玩家幫忙把「看見的」和「聽說的」分開，寫成一份能讓街坊睡得著的紀錄。

### 第二幕：收集證言
- 托馬斯（水閘管理人，原創 NPC）：當晚水位表與閘門紀錄能證明運河水道無人通行——排除一種謠言。
- Hanna：店裡當晚的訂單簿時間戳能證明南區工坊人員動向。
- 市集攤主：看見的「黑衣人影」其實是收攤的布棚影子——謠言的源頭往往無聊得令人失望，這正是重點。
- 調查人員（原創配角）動機合理：公會要給成員交代，壓力下詢問方式過於強硬；他不是反派，是被恐慌推著走的人。

### 第三幕：處置證言（三選一，永久後果）
- **分支 A（交給居民自治）**：紀錄留在教堂由居民保管，不對外公開。`flag_f048_gate_testimony_protected: true`——琳達斯居民好感上升，市集價格帶內微降；公會調查人員不滿，後續在 55 層格朗札姆相關任務中態度冷淡（跨層回聲，僅建議）。
- **分支 B（交給調查人員）**：公開紀錄協助調查。`flag_f048_gate_testimony_shared: true`——公會好感上升，居民覺得被出賣，廣場市集對玩家價格帶內微漲一段時間。
- **分支 C（賣給情報商）**：把整理好的證言賣出高價。`flag_f048_gate_rumor_sold: true`——獲得一筆 Col，但謠言被加工轉賣，琳達斯恐慌延長，低水位事件期間居民更不信任外來者（影響《南北水輪之爭》交涉難度）。

- **失敗與重試**：調查可分段進行，無時間鎖；選錯分支不可回頭——這是本任務的代價設計。

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）

- **World Flags**：見上三旗標，影響居民／公會態度與市集價格帶內波動。
- **合規獎勵**：經驗、居民或公會好感、情報費（分支 C，金額於 Act V 經濟帶內）；無裝備獎勵——這條任務的報酬是信任。
- **跨層伏筆**：證言紀錄中提到「有人在問舊水道的走法」——指向本層隱藏區域舊水道維修廊，也為紅名陰影的跨層氛圍留一筆（不認領長線節點）。

## 5. 深化：分支狀態機與獎勵量化【本計畫原創】

```yaml
state_machine:
  # 註：guard 欄的 branch_choice_locked／party_wipe_or_timeout 等為 quest 內部狀態、非 World Flag；只有 writes／flags_write 的 flag_f048_* 為 World Flag。
  flow: "available -> investigation -> testimony_compiled -> disposition(protected|shared|sold) -> complete"
  states: [available, in_progress, branch_pending, complete, failed_retryable]
  transitions:
    - {from: available, to: in_progress, guard: "prerequisites_met"}
    - {from: in_progress, to: branch_pending, guard: "branch_point_reached"}
    - {from: branch_pending, to: complete, guard: "branch_choice_locked", writes: "flag_f048_gate_testimony_*（三選一互斥）"}
    - {from: in_progress, to: failed_retryable, guard: "party_wipe_or_timeout", note: "不寫入完成旗標，可重試；已消耗素材不返還須事前明示"}
  flags_read: ["flag_f047_giant_forest_route_open", "flag_f047_water_channel_tactic_known", "flag_f047_escort_route_trusted"]
  flags_write: "flag_f048_gate_testimony_*（三選一互斥）"
  repeatable: false
  save_schema: "quest_stage + branch_id + flags 持久化"
reward_quantified:
  col: 2500  # 五任務合計 23,250 ≈ 收入基準 77,500 的 30% 任務份額（reference-pack-3 口徑）
  exp: "里程碑保底：約當 Lv64 EXP_to_Next 263,399 的 2-4%（主線取高、支線取低），標原創校準"
  note: "獎勵不超 Act V 幕；高額分支以好感/價格後果平衡，不另增總池"
```
