---
floor: 7
quest_id: "quest_f007_mediation_cage"
name_zh: "收購價調停與籠門的聲音"
type: "side_chain"
duration_min: 60
recommended_level: 15
recommended_level_range: "15-19"
giver_npc: "npc_f007_dora"
world_flags_set: ["flag_f007_arena_strike", "flag_f007_arena_festival", "flag_f007_aru_compromised", "flag_f007_old_arena_open"]
prerequisites: ["與朵拉或阿爐對話"]
ai_assisted: true
human_curator: "@kttcat"
---

# 《收購價調停》＋《籠門的聲音》＋《最後一場夜賽》

## 調停（有代價分支）
捕捉隊要求收購價 +20%，賭場只肯 +5%。玩家查三方底線（朵拉養隊成本、赫朗停賽損失、賭場抽成去向）後提出方案：
- 成功（雙方各退一步，收購價 +12% 鎖定 7 天）：flag_f007_arena_festival，夜賽加開表演場、旅店漲價 15%。
- 失敗或偏袒賭場壓到底線下：flag_f007_arena_strike，停賽 3 天、聲景失去歡呼與鐵鏈聲、海濱旅店降價 20%、情報價漲 30%。
- 偏袒捕捉隊硬漲 20%：賭場縮減場次至每日 6 場，情報產出下降（經濟回寫）。

## 籠門的聲音（聽覺教學）
跟阿爐辨認四道籠門音高，在夜賽中盲聽預判釋放方向三次全對。獎勵：貴賓席免費入場權＋迷宮塔籠門辨位被動提示。逾時未介入阿爐學費事件：flag_f007_aru_compromised。

## 最後一場夜賽（隱藏區域）
查清舊場封存原因（舊賽程牌與損壞怪物籠的紀錄對照），開啟地下二層：flag_f007_old_arena_open。舊場內只放物件與紀錄，不放原作劇情；封蠟帳本在此取得，銜接跨層任務。
