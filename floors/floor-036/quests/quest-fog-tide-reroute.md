---
quest_id: "quest-f036-fog-tide-reroute"
floor: 36
strata_act: 4
title_zh: "霧潮改道"
title_en: "The Fog Tide Reroutes"
quest_type: "支線任務"
estimated_duration_min: 50
cross_floor_thread: ""
prerequisites: ["flag_f036_twin_map_adopted"]
world_flags_set:
  - "flag_f036_ford_route_surveyed"
ai_assisted: true
ai_workflow: "AI 原創擴寫，待逐字審校"
---

# 📜 劇本與任務：霧潮改道

> 全原創註明：原作未描寫第 36 層，本任務皆本計畫原創。霧潮改道為物理水位機制，非魔法、非 35 層森林隨機換位。

## 1. 劇情核心
一場異常霧潮把淺灘石列淹掉大半，舊權威路線作廢。小滿需要有人陪她在漲水前測完新路線——測繪的人不能同時看儀器又看狼。情感核心：**地圖的價值不在紙上，在有人願意去更新它。**

## 2. 觸發與開場
《兩份地圖》完成後於測繪塔觸發。水位標尺刻度一格格被淹沒，秦渡敲船舷示警。

## 3. 分幕與分支
- **第一幕**：讀三十六座標石中指定六座的水位刻度，學標石讀法。
- **第二幕**：小滿架儀器測繪，玩家護衛（淺灘蟹、標石苔蜥、霧狼群依水位換棲地）。
  - 分支 A（等退水）：安全但商隊補給延誤，羅帆好感下降、獎勵 Col 減少。
  - 分支 B（漲水前搶測）：霧潮鰻上溯，戰鬥加壓，測得完整路線，登記所公告提前更新。
- **第三幕**：新路線同步登記所，雙份地圖換新。

## 4. 旗標與獎勵
設定 `flag_f036_ford_route_surveyed`；淺灘權威路線更新（world 狀態）。獎勵：標石苔粉、測繪銅、經驗依 Act IV 帶。
