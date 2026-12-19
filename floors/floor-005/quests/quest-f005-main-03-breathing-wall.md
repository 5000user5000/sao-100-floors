---
quest_id: "quest-f005-main-03-breathing-wall"
floor: 5
strata_act: 1
title_zh: "會呼吸的牆"
title_en: "The Breathing Wall"
quest_type: "主線戰役"
estimated_duration_min: 90
cross_floor_thread: ""
prerequisites:
  - "完成《路被吃掉了》（flag_f005_tower_lobby_opened）"
  - "建議等級 Lv.15–18，組隊 18–36 人"
world_flags_set:
  - "flag_f005_raid_prepared"
  - "flag_f005_mycelia_cleared"
ai_assisted: true
ai_workflow: "層主定戰役主題『準備比等級重要』；AI 協助擴寫分工與備料清單；考據對照 boss.md 與 design-spec.yaml 數值一致性"
human_curator: "@Dawnowo1101"
---

# 📜 劇本與任務：會呼吸的牆

> 攻略會議上，有人說『我們等級夠』。維奧拉看著他，問：『你帶了幾瓶？』

## 1. 劇情核心與情感張力（Synopsis & Stakes）
B3 窗口只有 24 遊戲小時。攻略組集結在無菌圈廣場，哈根與維奧拉被迫坐在同一張桌子兩側：一邊負責坑道與繩梯，一邊負責抑制劑與面罩。他們沒有和解，只是暫時同意——不是為了彼此，是為了那面牆後面的路。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）
- **觸發**：B3 開通後，在廣場與維奧拉或哈根對話。
- **感官聯動**：進入呼吸廳的門時，空氣突然變暖、變甜；腳下石板出現一圈圈漣漪般的菌絲紋路；遠處傳來一聲緩慢的長音。

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）
- **第一幕：備料會議**
  玩家與攻略組討論分工：36 人如何分成盾衛 6、輸出 14、清菌班 12、補給 4。維奧拉給出最低備料清單（每人 3 瓶抑制劑、全員面罩、清菌班消毒結晶）。
  - **分支 A（自培養路線）**：玩家把前面培養的抑制劑貢獻給隊伍，成本低，但需要時間。
  - **分支 B（購買路線）**：節省時間，花費約 27,000 Col。
  - **分支 C（焚毯路線）**：少備抑制劑、多備燃油；清格快，但 Boss 怒氣累積，第三階段更難（見 `boss.md`）。
- **第二幕：討伐**
  進入呼吸廳，依三階段戰鬥（詳見 `boss.md`）。
- **第三幕：餘韻**
  菌牆乾縮成灰白色殼，被打開的缺口後可以看見通往上層的階梯。哈根拿起一撮菌殼，用手指碾碎；維奧拉彎腰撿起一小片，放進瓶中。兩人沒有說話，各自離開。

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）
- **寫入狀態旗標**：
  - `flag_f005_raid_prepared`：備料完成，攻略會議通過（由 NPC 確認）。
  - `flag_f005_mycelia_cleared`：擊敗菌母；遺跡心室變乾，迷宮塔門廳首次保持乾燥。
- **合規獎勵**：LA 活絲圓盾；EXP 與 Col 依貢獻分配（見 `design-spec.yaml`）。
- **通往更高層的伏筆**：菌殼內壁刻有一條筆直的鋼縫——像是整個遺跡被當作某個東西的「外殼」。僅為伏筆，不替上層定稿，留給後續層主接力。
