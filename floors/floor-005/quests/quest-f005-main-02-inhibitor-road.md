---
quest_id: "quest-f005-main-02-inhibitor-road"
floor: 5
strata_act: 1
title_zh: "路被吃掉了"
title_en: "The Road Was Eaten"
quest_type: "主線戰役"
estimated_duration_min: 120
cross_floor_thread: ""
prerequisites:
  - "完成《無菌圈的規矩》（flag_f005_first_strain_cultured）"
  - "建議等級 Lv.14–16"
world_flags_set:
  - "flag_f005_inhibitor_brewed"
  - "flag_f005_north_pass_opened"
  - "flag_f005_maze_west_corridor_opened"
  - "flag_f005_tower_lobby_opened"
ai_assisted: true
ai_workflow: "層主定開路節奏（B1→B2→B3）與菌毯週期玩法；AI 協助擴寫分支與代價表；考據對照 map.yaml blockage_points 與 design-spec.yaml mycelium_system"
human_curator: "@Dawnowo1101"
---

# 📜 劇本與任務：路被吃掉了

> 地圖上寫著路，現實裡那是一條會呼吸的毯子。能把它推回去的，不是等級，是十二小時前放進槽裡的一小撮靜苔。

## 1. 劇情核心與情感張力（Synopsis & Stakes）
迷宮塔就在東邊，但孢子霧迷宮與外環北隘口已經被菌毯堵死。維奧拉給玩家一個交換條件：幫她從北隘口取得靜苔母株，她教你培養能把菌毯推回去的抑制劑。真正的難題不是配方，而是時機——菌毯在退縮期才肯讓路，蔓延期之後又會回來。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）
- **觸發**：完成主線第一步後，到滴定廳與維奧拉對話。
- **感官聯動**：北隘口岩縫的靜苔帶著清冷的松脂味；蔓延期的菌毯在腳下發出『噗』聲；退縮期露出的石板路有被水膜擦亮的光澤。

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）
- **第一幕：取母株**
  玩家到外環北隘口岩縫採集靜苔母株。盛放期強闖會被纏絲蛛圍攻；退縮期則平安。
- **第二幕：培養抑制劑**
  玩家回城租槽，靜苔需 12 遊戲小時；不得與血紅網同槽。
  - **分支 A（自培養）**：成本約 70 Col／單位，耗時長，可大量製作。
  - **分支 B（直接購買）**：滴定廳 180 Col／單位，節省時間，但成品每日限量。
  - **分支 C（混合）**：自培養核心批次，其餘買現成品。
- **第三幕：三處開路**
  - **B1 北隘口**：投入 12 單位，開通後維持 72 遊戲小時（`flag_f005_north_pass_opened`）。
  - **B2 迷宮西廊**：20 單位，維持 48 遊戲小時（`flag_f005_maze_west_corridor_opened`）；需面罩，能見度隨週期變化。
  - **B3 迷宮塔門廳**：30 單位，維持 24 遊戲小時（`flag_f005_tower_lobby_opened`）。
  - 每處在窗口內都有商隊／挖掘隊可通行，玩家可選擇護衛換取 Col 或情報。
- **代價**：開路是暫時的；開通窗口結束後菌毯會回來。想打 Boss 必須在 B3 窗口內完成準備與進塔（見第三任務）。

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）
- **寫入狀態旗標**：
  - `flag_f005_inhibitor_brewed`：第一批抑制劑完成；滴定廳開放大量成品。
  - `flag_f005_north_pass_opened`、`flag_f005_maze_west_corridor_opened`、`flag_f005_tower_lobby_opened`：對應堵塞點暫時通行（見 `environment.yaml` world_flag_hooks）。
- **合規獎勵**：抑制劑配方（不超過 Act I 標準）、EXP 約 8,000、每處開路商隊給予 200–400 Col。
- **通往更高層的伏筆**：塔頂 Boss 房的呼吸聲在 B3 開通時第一次聽得見，是下一任務的鉤子。
