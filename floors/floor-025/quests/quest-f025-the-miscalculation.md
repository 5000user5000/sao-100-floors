---
quest_id: "quest-f025-the-miscalculation"
floor: 25
strata_act: 3
title_zh: "第 25 層的誤算"
title_en: "The Miscalculation of Floor 25"
quest_type: "主線戰役"
estimated_duration_min: 75
cross_floor_thread: "blood-oath-and-frontline-reorganization"
prerequisites:
  - "抵達第 25 層黑磐鎮並向灰楔哨站瑪麗娜完成報到"
  - "建議等級 Lv.39-43（可選先完成三項支線以解鎖減損分支）"
world_flags_set:
  - "flag_f025_tragedy_witnessed"
  - "flag_f025_ironclad_gate_unlocked"
  - "flag_f025_floor_cleared"
ai_assisted: true
ai_workflow: "由 @Complexcattt-1105 設計主線與支線旗標閉環，AI 輔助結構整理與 YAML 校驗"
---
# 📜 劇本與任務：第 25 層的誤算

> 本主線為第三幕「溫暖日常與最初慘劇」的歷史轉折點，嚴守無魔法、重物理與五感真實感原則，所有戰鬥機制對齊 [`../boss.md`](../boss.md)。

## 1. 劇情核心與情感張力（Synopsis & Stakes）
一份「黑鐵鐘塔守層 Boss 情報已完全鎖定、屬於行動緩慢的純重裝木樁」的報告，在前線攻略組之間迅速流傳。急於搶功的聯軍集結 48 人推開青銅巨門，卻在開戰 10 秒後遭遇入口落閘鐵門物理封鎖，以及 Boss「鐵壁暴君・阿爾卡斯」在 Phase 2 主動棄盾狂飆的致命反轉。玩家必須在資訊差崩潰、退路被鎖死與暴雨滲水的混亂戰場中，決定如何掩護撤退、破甲撐過過載攻擊，並見證前線公會秩序因此徹底重組的瞬間。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）
- **觸發地點與條件**：自黑磐鎮沿黑石軍道抵達灰楔哨站，於天氣轉為 `sudden_squall`（突發暴雨）或陰雲低壓（`overcast`）時與哨站長瑪麗娜對話觸發。
- **五感開場**：西北風速驟升至 `12 m/s`，濕潤玄武岩與鐵鏽氣味撲面而來；遠處黑鐵鐘塔頂層傳來沉悶的鋼柱共振聲。背景配樂由 [`../audio.md`](../audio.md) 的 `outpost`（`bgm-guild-hall.ogg`）交叉淡入 `field`（`floor-025-ironrain-moor.ogg` 暫代）。

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）
- **第一幕：引子與異常**
  - 聯軍在灰楔哨站完成集結，多數輕甲輸出手依賴流傳的「慢速 Boss 情報」輕裝上陣。若玩家已持有 `flag_f025_tampered_log_found: true`，瑪麗娜會當場拿出遭塗改的原始巡邏紀錄，爭取到 5 分鐘戰前緊急換裝時間；若持有 `flag_f025_anti_shock_shield_forged: true`，加爾文會提前將抗震盾胚分發給前衛坦組。
- **第二幕：調查與博弈（落閘鎖死與情報差殺機）**
  - 推開青銅巨門後 10 秒，重力落閘鐵門墜地鎖死，Boss「鐵壁暴君・阿爾卡斯」啟動。當第 3 條 HP 歸零、進入 Phase 2 主動卸除塔盾高速衝鋒時，前線陣型瞬間出現潰敗風險。
  - **分支 A（武力／Switch 誘導撞柱突圍）**：玩家帶領 Switch 游擊組正面吸引「高壓蒸汽衝鋒」（1.1 s 汽笛前搖），將 Boss 誘導撞擊中央巨型鉚接鋼柱製造 2.0 s 暈眩窗口，再集火背部壓力閥。**風險與代價**：需在積水濕滑地磚上承受高頻震波與高溫蒸汽噴射，若閃避失誤會消耗大量中階回復結晶，但可更快壓低 Boss 血量並保住後排補給線。
  - **分支 B（情報／機械機關解除撤離閘門）**：玩家脫離正面集火，與支援組繞往入口兩側拆除重力落閘鐵門的配重齒輪機關，替重傷員與輕甲隊伍打開臨時撤離通道（若已持有 `flag_f025_quarry_supply_saved: true`，托比亞斯提供的鋼索與油布工具可將拆解時間縮短一半）。**風險與代價**：正面坦組人數減少、承受壓力劇增，必須多撐過兩輪 Phase 3「過載處決劈」（1.4 s 前搖）。
- **第三幕：高潮反轉與餘韻**
  - 最終眾人在過載警報聲中擊破鐵壁暴君，巨像化為漫天多邊形碎片消散；但部分誤信假情報且未及撤離的前線隊員已永遠留在石廊之中。配樂淡出後切入 `bgm-requiem.ogg`，為第三幕前半段的安逸日常畫下沉重句點。

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）
- **寫入狀態旗標（World Flags）**：
  - `flag_f025_tragedy_witnessed: true`——黑磐鎮與灰楔哨站 NPC 對話全面轉為沉痛且謹慎；瑪麗娜於哨站牆面新增「陣亡者名錄木牌」，並開始強制要求所有入塔隊伍核驗風速與撤退結晶數量。
  - `flag_f025_ironclad_gate_unlocked: true`——黑鐵鐘塔迷宮入口落閘鐵門維持開啟狀態，開放玩家自由重訪 Boss 房大廳與北側維修夾層觀測點。
  - `flag_f025_floor_cleared: true`——第 26 層轉移門啟動；黑磐鎮裝備工坊開放「黑岩鋼／銀紋合金」完整防禦強化清單。
- **合規獎勵**：經驗值與 Col 依第三幕標準（Lv.39–43）結算；常規掉落「黑岩鋼錠／銀紋鋼板／過載黃銅核心」，Last Attack 獎勵為《黑磐鐵壁・大徽章盾》（不突破第三幕 `max_weapon_tier_leap: 1` 上限）。
- **通往更高層的伏筆**：這場誤算與慘劇直接撕裂了早期鬆散的攻略聯軍，促使部分倖存核心戰力重新集結，為後續樓層（如第 26～27 層）中「血盟騎士團（KoB）」的崛起與嚴格紀律化埋下種子。
