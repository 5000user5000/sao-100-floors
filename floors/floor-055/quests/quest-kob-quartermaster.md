---
quest_id: "quest-f055-kob-quartermaster"
floor: 55
strata_act: 6
title_zh: "總部的倉庫比戰場難管"
title_en: "The Headquarters Warehouse Is Harder Than the Battlefield"
quest_type: "支線任務 / 公會後勤"
estimated_duration_min: 45
cross_floor_thread: "雲帆商隊（補給線與物價，僅建議接力點）"
prerequisites:
  - "抵達格朗札姆並進入 KoB 總部接待廳"
  - "建議等級 Lv.72–76"
world_flags_set:
  - "flag_f055_supply_line_secured"
  - "flag_f055_life_players_trusted"
  - "flag_f055_quartermaster_debt"
ai_assisted: true
ai_workflow: "原作錨點僅 KoB 總部遷入格朗札姆；人物、帳目與分支全為原創，不改寫原作角色行程"
human_curator: "@roblox01011"
---

# 📜 劇本與任務：總部的倉庫比戰場難管

> 前線缺的從來不只是劍。缺的是結晶在對的時間、出現在對的倉庫、而且帳面上寫得清是誰拿走的。

## 1. 劇情核心與情感張力

KoB 總部遷入格朗札姆後（原作錨點），攻略組規模與補給需求一起膨脹。後勤玩家瑪爾塔·鐵帳（原創）發現倉庫帳目與實物對不上：不是有人偷竊，而是三套紀錄——公會帳、商隊帳、生活玩家代購帳——彼此不相容。玩家要在「嚴格清查傷信任」與「睜一隻眼傷紀律」之間找第三條路。

## 2. 觸發條件與感官開場

- **觸發**：KoB 接待廳公告板接取「後勤協助」，瑪爾塔在倉庫門口數箱子，數到第三遍仍對不上。
- **感官開場**：總部鋼鐵塔內冷風沿樓梯灌下，倉庫有皮革、乾糧與結晶包裝紙的氣味；窗外旗幟拍打聲與鍛爐巷打鐵聲交疊。

## 3. 分幕與分支

### 第一幕：三本帳

玩家比對三套紀錄，發現差額來自商隊以「前線優先」名義先行出貨、生活玩家代購未即時入帳。沒有反派，只有程序跟不上戰爭。

### 第二幕：三種解法

- **分支 A（嚴格清查）**：逐箱盤點、凍結出貨一天。帳目最乾淨，但前線補給延遲，寫入 `flag_f055_quartermaster_debt`（人情債），商隊後續對玩家態度轉冷。
- **分支 B（信任協調）**：邀商隊與生活玩家代表對帳，承認程序問題，共同訂新表。耗時最長，需完成護送與食堂談判小事件，寫入 `flag_f055_life_players_trusted`，圈內生活區物價穩定。
- **分支 C（武力護送）**：先護送一批結晶走草原補給線，途中遭草原灰狼與石牆伏擊者襲擊；以實績換取各方配合對帳，寫入 `flag_f055_supply_line_secured`。

### 第三幕：新表上牆

新帳表貼上接待廳公告板。瑪爾塔的結語依分支不同，但核心一致：「要塞不是牆，是每天有人把帳算清。」

```yaml
quest_state_machine:
  quest_id: "quest-f055-kob-quartermaster"
  initial_state: "S0_available"
  states:
    - {id: "S0_available", note: "接待廳公告板接取"}
    - {id: "S1_three_ledgers", note: "比對公會／商隊／代購三本帳"}
    - {id: "S2A_audit", note: "嚴格清查，凍結出貨"}
    - {id: "S2B_coordinate", note: "三方對帳協調"}
    - {id: "S2C_escort", note: "護送結晶補給線"}
    - {id: "S3_resolved", note: "新帳表上牆，依分支寫入旗標"}
  transitions:
    - {from: "S0_available", to: "S1_three_ledgers", when: "與瑪爾塔對話"}
    - {from: "S1_three_ledgers", to: "S2A_audit", when: "選擇嚴格清查"}
    - {from: "S1_three_ledgers", to: "S2B_coordinate", when: "選擇信任協調"}
    - {from: "S1_three_ledgers", to: "S2C_escort", when: "選擇武力護送"}
    - {from: "S2A_audit", to: "S3_resolved", when: "盤點完成", set_flag: "flag_f055_quartermaster_debt"}
    - {from: "S2B_coordinate", to: "S3_resolved", when: "三方達成新表", set_flag: "flag_f055_life_players_trusted"}
    - {from: "S2C_escort", to: "S3_resolved", when: "補給送達並對帳", set_flag: "flag_f055_supply_line_secured"}
  failure_rules:
    - "護送失敗可重試，已消耗補給不退；對帳失敗回到第一幕重新抉擇"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：補給線 secured 後草原護送委託報酬上升；life_players_trusted 後圈內食堂與旅店對玩家小幅折扣；debt 旗標使商隊情報漲價，直到後續任務償還。
- **合規獎勵**：9,000 Col、特級回復結晶 ×2、要塞冷鋼錠 ×2（Act VI 標準內）。
- **跨層伏筆**：商隊帳本可銜接雲帆商隊長線與第 67 層前線中繼城補給線，僅建議接力。
