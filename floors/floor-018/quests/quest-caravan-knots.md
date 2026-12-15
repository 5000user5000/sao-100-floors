---
quest_id: "quest-f018-caravan-knots"
floor: 18
strata_act: 2
title_zh: "商隊的繩子"
title_en: "The Caravan's Ropes"
quest_type: "支線任務"
estimated_duration_min: 50
cross_floor_thread: "CROSS_FLOOR_THREADS 長線二《雲帆商隊》"
prerequisites: ["與雲帆商隊領隊對話", "建議等級 Lv.29–32"]
world_flags_set: ["flag_f018_caravan_route_secured"]
ai_assisted: true
ai_workflow: "AI 協助擴寫，經層主確認方向後整合"
human_curator: "@roblox01011"
---

# 📜 商隊的繩子

> 商隊的貨可以晚到，繩子不能出錯。錯一條結，整隊人今晚睡在水裡。

## 1. 核心
雲帆商隊要把第 17 層送來的灰肥與苗木（隨 `flag_f017_echo_ledger_to_f018`）連同麻繩村的亞麻繩與沼澤韌革運往驛鎮再轉上層，途中三段獵徑標記被改。玩家護送並沿途以結繩語言查驗：三結商路、繩尾方向、鈴聲音高。領隊的私心是趕在霧季前交貨，壓著隊伍想抄近路。

## 2. 分支
- **A 走查驗過的遠路**：安全但遲到，領隊被扣款，卻把「查結」寫進商隊規矩；之後商隊情報對玩家降價一成。
- **B 抄近路、玩家殿後查結**：省時，途中觸發一次吊網伏擊（吊網蛛群），貨物無損則領隊額外付獎金；若貨物受損，報酬減半且麻繩村委託暫停一輪。
- **C 說服領隊停隊整繩**（需完成《回音圖與空心地》）：以空心地證據說服，商隊停半日整繩，驛鎮 NPC 態度提升，解鎖商隊夜話傳聞。

## 3. 獎勵與伏筆
4,200 Col、沼澤韌革 ×4。寫入 `flag_f018_caravan_route_secured`；商路往上銜接 F022 供應線，往下回連 F008 風車高台的麵粉／香料線（長線二）。
