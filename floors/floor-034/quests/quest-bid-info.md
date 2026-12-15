---
quest_id: "quest-f034-bid-info"
floor: 34
strata_act: 4
title_zh: "情報的價格"
title_en: "The Price of Information"
quest_type: "支線任務"
estimated_duration_min: 40
cross_floor_thread: ""
prerequisites: ["flag_f034_hunting_license_issued"]
world_flags_set:
  - "flag_f034_bid_info_bought"
  - "flag_f034_bid_info_reported"
ai_assisted: true
ai_workflow: "人類層主定情報市場設定；AI 協助擴寫，經三視角審查修訂，待層主逐字審校"
human_curator: "@jacky013579"
---

# 📜 劇本與任務：情報的價格（支線）

## 1. 劇情核心與情感張力（Synopsis & Stakes）
競標前夜，有人把各公會的出價寫在獸皮上兜售。買了，你知道底價；但賣情報的人，也知道了你的底價。賣家是某公會的白手套，借競標師塞西的名聲當掩護——檢舉制度本身也會被武器化：有人正等著用你的檢舉，去打擊競爭對手。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）
競標前夜，玩家在旅店或競標所外觸發。夜裡的哨站鎮是炊煙與燉肉味，競標所的燈還亮著。一個兜帽人影在巷口晃了晃手裡的獸皮卷：「明天的底價，一口價。塞西那邊流出來的。」

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）
- **第一幕：兜售**：獸皮上寫著三家公會的出價，數字看起來可信。兜帽人開價，並暗示來源是競標所內部。
- **第二幕：抉擇**（互斥）：
  - **分支 A 買下情報**（`flag_f034_bid_info_bought`）：得標機率大幅上升；代價是賣家摸清玩家底價，下一輪競標被針對性抬價，且情報中有一家的數字是假的——白手套在用假情報操縱市場。
  - **分支 B 向塞西檢舉**（`flag_f034_bid_info_reported`）：塞西否認賣情報，點出有人借她名聲，給出白手套行為特徵；代價是檢舉被某公會拿去武器化，玩家捲入公會間的輿論戰，聲望陣營被迫表態。
  - **分支 C 兩邊都不碰**：無旗標、無獎勵，競標照常進行；白手套轉向其他買家，市場操縱在暗處繼續。
- **第三幕：餘韻**：競標結束，塞西落槌前敲兩下桌面。無論玩家選哪邊，她都多看了玩家一眼——她記得每一張臉和每一個數字，現在也記得玩家的選擇。

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）
- **寫入狀態旗標**：互斥的 `flag_f034_bid_info_bought`／`flag_f034_bid_info_reported`，影響後續競標難度與公會聲望陣營。
- **合規獎勵**：情報優勢或制度信任，皆為機制／聲望獎勵，無裝備。
- **跨層伏筆**：白手套背後的公會在其他樓層也有情報生意，留給跨層公會版圖線接力。
