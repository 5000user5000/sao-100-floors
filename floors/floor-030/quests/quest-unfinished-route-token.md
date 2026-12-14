---
quest_id: "quest-f030-unfinished-route-token"
floor: 30
strata_act: 3
title_zh: "未完路線的信物"
title_en: "Token of the Unfinished Route"
quest_type: "支線任務 / 上下層接口"
estimated_duration_min: 40
cross_floor_thread: "flag_f029_unfinished_route_to_f030（待 029 定稿）"
prerequisites: ["抵達特里鐘", "建議等級 Lv.42-48"]
world_flags_set: ["flag_f029_unfinished_route_to_f030", "flag_f030_token_registered"]
ai_assisted: true
ai_workflow: "AI 依層主方向擴寫原創支線；不定義第 29 層主題"
human_curator: "@roblox01011"
---

# 📜 劇本與任務：未完路線的信物

> **本計畫原創**。第 29 層同批自由原創同步製作中，本任務不定義 029 主題，只承接接口旗標 `flag_f029_unfinished_route_to_f030`。

## 1. 劇情核心
一枚來自 029 未完路線的信物抵達特里鐘，附帶的回報只寫了出發與抵達，缺撤退聲。守鐘人請玩家確認信物真偽、登記名冊，並決定是否派人回頭查證。衝突在於：查證能救人，卻可能把隊伍送進暴風雨；只登記不查證最安全，卻讓未回報者繼續懸著。

## 2. 觸發與感官開場
玩家在雨鐘塔下聽見回報鐘只響兩聲，第三聲遲遲不來。雨打木瓦、石渠水聲與針葉林風聲同時變密，守鐘人把信物放在名冊旁。

## 3. 分支
- **分支 A（派隊查證）**：護送回報隊沿針葉林回頭確認，耗時且遇雨針松鼠與狼群；收穫是信物來源更完整，待 029 定稿後可接力。
- **分支 B（只登記保存）**：把信物與缺聲紀錄封存名冊；代價是 NPC 牽掛未解，收穫是特里鐘回報制度更嚴格。
- **分支 C（公開徵求情報）**：在商街公告信物特徵；可能引來雲帆商隊情報，也可能引來冒領者，需要玩家辨真偽。

## 4. 旗標與獎勵
- `flag_f029_unfinished_route_to_f030: true`；`flag_f030_token_registered: true`。
- 獎勵：2,500 Col（專案寫法；原作貨幣名 Cor）、雨具修理券、回報鈴繩。不越階裝備。

## 5. 深化 v2：flag_rules 狀態機（本計畫原創，引擎可載入）

```yaml
flag_rules:
  quest_id: "quest-f030-unfinished-route-token"
  states: [available, active, branch_chosen, completed, failed_soft]
  transitions:
    - {from: available, to: active, on: accept}
    - {from: active, to: branch_chosen, on: choose_branch}
    - {from: branch_chosen, to: completed, on: report_back, set_flags: ["flag_f029_unfinished_route_to_f030", "flag_f030_token_registered"]}
    - {from: active, to: failed_soft, on: abandon, note: "可重新接取，不鎖旗標"}
  idempotent: true
  cross_floor: "僅讀寫 flag_f029_*/flag_f030_*，不定義相鄰層"
```
