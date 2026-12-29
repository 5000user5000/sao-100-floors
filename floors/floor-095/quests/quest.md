---
quest_id: "quest-f001-example"
floor: 1
strata_act: 1 # 對應 lore/STRATA_BIBLE.md 第 1–10 幕
title_zh: "劇本／任務標題"
title_en: "Quest Title"
quest_type: "主線戰役 / 支線任務 / 隱藏事件 / 公會衝突"
estimated_duration_min: 30
cross_floor_thread: "" # 選填：關聯 lore/CROSS_FLOOR_THREADS.md 中的跨層長線
prerequisites: []
world_flags_set:
  - "flag_f001_example_resolved"
ai_assisted: false
ai_workflow: "" # 建議記錄使用的 Multi-Agent 審校流程
---

# 📜 劇本與任務：任務標題

> 提示：動筆前請參考 [`lore/NARRATIVE_CRAFT_STANDARD.md`](../lore/NARRATIVE_CRAFT_STANDARD.md) 六維品質量表，確保無水文、具五感真實感與有代價的分支選擇。

## 1. 劇情核心與情感張力（Synopsis & Stakes）
用 3～5 句話交代起因、資訊差反轉與人性代價。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）
在什麼時間、地點、觸發什麼天氣／聲音／氣味變化（可聯動本層 `environment.yaml`）？

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）
- **第一幕：引子與異常**
- **第二幕：調查與博弈（反派／NPC 必須有合理動機，嚴禁降智）**
  - **分支 A（武力／劍技突圍）**：過程、風險與永久後果
  - **分支 B（情報／交涉／鍛造等生活技解法）**：過程、代價與不同收穫
- **第三幕：高潮反轉與餘韻**

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）
- **寫入狀態旗標（World Flags）**：此任務結束後，主城 NPC 態度、物價、環境聲景會產生什麼持久化變化？
- **合規獎勵**：請確認裝備／礦材不超過 [`systems/progression-curve.yaml`](../systems/progression-curve.yaml) 該幕標準
- **通往更高層的伏筆**：留給哪一層層主接力？
