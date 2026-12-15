---
quest_id: "quest-f048-craft-corridor-caravan"
floor: 48
strata_act: 5
title_zh: "工藝走廊的商隊"
title_en: "Caravan of the Craft Corridor"
quest_type: "支線任務"
estimated_duration_min: 60
cross_floor_thread: "雲帆商隊經濟史（F048 琳達斯 ↔ F050 阿爾格特工藝貿易走廊）"
prerequisites:
- "抵達城北商隊驛站，與米拉對話"
- "建議等級 Lv.62–66，建議組隊"
world_flags_set:
- "flag_f048_caravan_delivered_intact"
- "flag_f048_caravan_delivered_damaged"
- "flag_f048_caravan_route_scouted"
ai_assisted: true
ai_workflow: "AI 依 lore/CROSS_FLOOR_THREADS.md 長線二（雲帆商隊 F048↔F050 節點）擴寫；任務與角色為本計畫原創"
human_curator: "@roblox01011"
ai_role: "AI 依原作考據與計畫規範原創任務與深化狀態機，待人類層主審校；不改寫原作結局"
---

# 📜 劇本與任務：工藝走廊的商隊

> **考據聲明**：本任務為【本計畫原創】，認領 `lore/CROSS_FLOOR_THREADS.md` 長線二「雲帆商隊」之 F048↔F050 節點。原作未描寫此商隊；第 50 層阿爾格特為原作商業都市，本任務只到本層邊界交貨，不描寫 50 層內部（留給該層層主）。

> 琳達斯鍛的劍、織的甲，要賣到阿爾格特才變成前線的補給。米拉把貨單捲起來塞進腰帶：「路不長，麻煩的是路上的人和怪都覺得這批貨值錢。」

## 1. 劇情核心與情感張力（Synopsis & Stakes）

雲帆商隊駐琳達斯聯絡人米拉（原創生活玩家）要護送一批工藝品（淬火鋼半成品、皮革甲片、織品）至本層北界的交貨點，轉往 50 層阿爾格特。張力在於生活玩家的經濟命脈與野外風險：貨物損壞不只是賠錢，是整條工匠街下個月的訂單。途中還要面對低買高賣的攔路商人與野怪群——打、談、繞，各有帳要算。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）

- **觸發**：城北商隊驛站清晨。秤台、倉庫、護衛招募告示板；貨車木輪與運河水聲、工匠街遠處的錘聲（聯動 `environment.yaml` 晨水時段，北區織機全速）。
- **前置呼應**：若《南北水輪之爭》採均衡排程結局，貨物齊全、準時出發；若偏袒任一區，另一區貨物延遲，任務開場多一段等待或減貨抉擇。

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）

### 第一幕：點貨
米拉逐箱點貨，說明底線：「貨可以慢，不能少；人可以傷，不能死。」玩家選擇路線：河灘近路（快，蟹鉗獸與長角鹿群）或緩丘大道（慢，野怪少但有攔路商人）。

### 第二幕：路上（三種遭遇，依路線與選擇觸發）
- **野怪襲擾**：長角鹿群受驚衝撞貨車——武力驅散快但可能損貨；用噪音與走位引導鹿群改道慢但無損（生活技／索敵判定）。
- **攔路商人**（原創配角，動機合理：他賭阿爾格特行情上漲，想低價整批吃下）：高價收購的誘惑 vs 商隊信譽。賣給他立刻拿錢，但 `flag_f048_caravan_delivered_damaged` 以「信譽受損」形式寫入，米拉後續委託減少。
- **水道伏鰻上岸段**：運河改道處的泥濘路段，貨車陷輪——需卸貨、墊河磨石、再裝車，期間守護貨物。考驗分工而非輸出。

### 第三幕：交貨
北界交貨點與阿爾格特來的接貨人（原創配角）清點。完整交貨：`flag_f048_caravan_delivered_intact: true`；損貨交貨：`flag_f048_caravan_delivered_damaged: true`，報酬按損耗扣減，米拉的反應依損耗原因而異（為救人損貨她不怪，為貪快損貨她記帳）。

- **失敗與重試**：貨物全損則任務失敗，可重新接取（貨物重新備齊需等待一個排程週期）；玩家死亡依 SAO 規則處理，本任務不設計死亡豁免。

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）

- **World Flags**：見上；完整交貨解鎖米拉的定期護衛委託與商隊情報（阿爾格特行情，價格帶內參考）。
- **合規獎勵**：護衛費 Col（Act V 經濟帶內）、經驗、商隊好感；完整交貨另贈淬火鋼半成品或皮革甲片（Act V 素材階梯內）。
- **跨層伏筆**：貨單末尾有一箱「無名刻痕的試作刃胚」——米拉說是上層訂的、不要問。呼應長線一「無名鍛造大師的五把試作劍」，僅埋線不認領節點；50 層接貨人的回條留給 F050 層主接力。

## 5. 深化：分支狀態機與獎勵量化【本計畫原創】

```yaml
state_machine:
  # 註：guard 欄的 branch_choice_locked／party_wipe_or_timeout 等為 quest 內部狀態、非 World Flag；只有 writes／flags_write 的 flag_f048_* 為 World Flag。
  flow: "available -> loading -> escort_route -> ambush_or_offer -> delivery(intact|damaged) -> complete"
  states: [available, in_progress, branch_pending, complete, failed_retryable]
  transitions:
    - {from: available, to: in_progress, guard: "prerequisites_met"}
    - {from: in_progress, to: branch_pending, guard: "branch_point_reached"}
    - {from: branch_pending, to: complete, guard: "branch_choice_locked", writes: "flag_f048_caravan_delivered_*／flag_f048_caravan_route_scouted"}
    - {from: in_progress, to: failed_retryable, guard: "party_wipe_or_timeout", note: "不寫入完成旗標，可重試；已消耗素材不返還須事前明示"}
  flags_read: ["flag_f047_giant_forest_route_open", "flag_f047_water_channel_tactic_known", "flag_f047_escort_route_trusted"]
  flags_write: "flag_f048_caravan_delivered_*／flag_f048_caravan_route_scouted"
  repeatable: false
  save_schema: "quest_stage + branch_id + flags 持久化"
reward_quantified:
  col: 5500  # 五任務合計 23,250 ≈ 收入基準 77,500 的 30% 任務份額（reference-pack-3 口徑）
  exp: "里程碑保底：約當 Lv64 EXP_to_Next 263,399 的 2-4%（主線取高、支線取低），標原創校準"
  note: "獎勵不超 Act V 幕；高額分支以好感/價格後果平衡，不另增總池"
```
