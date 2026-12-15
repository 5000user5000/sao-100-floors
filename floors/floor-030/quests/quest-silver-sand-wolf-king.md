---
quest_id: "quest-f030-silver-sand-wolf-king"
floor: 30
strata_act: 3
title_zh: "銀沙池與狼王利齒"
title_en: "Silver Sand Pool and the Wolf King's Fang"
quest_type: "支線任務 / 生態與素材"
estimated_duration_min: 55
cross_floor_thread: "Act III 關鍵素材湖底銀沙與狼王利齒"
prerequisites: ["抵達銀沙沉澱村", "建議等級 Lv.44-48"]
world_flags_set: ["flag_f030_silver_sand_pool_safe", "flag_f030_wolf_king_driven_off"]
ai_assisted: true
ai_workflow: "AI 依層主方向擴寫原創生態支線"
human_curator: "@roblox01011"
---

# 📜 劇本與任務：銀沙池與狼王利齒

> **本計畫原創**。銀沙池、狼群與狼王皆為本計畫原創生態，素材對齊 Act III 湖底銀沙與狼王利齒。

## 1. 劇情核心
銀沙沉澱村在暴風雨後要淘洗湖底銀沙，卻發現針葉狼群把沉澱池當雨夜獵場，狼王利齒卡在排水閘門邊。玩家要保護淘洗隊、判讀水位鐘，並決定追獵狼王或只驅離狼群。

## 2. 觸發與感官開場
沉澱池水面浮著細銀光，濕沙與金屬粉末氣味清冷；遠處針葉林傳來狼嚎，雨鐘水位聲變低，代表池邊可下水但時間有限。

## 3. 分支
- **分支 A（驅離狼群）**：用鐘聲節奏與火把打亂圍獵，保住淘洗隊；狼王利齒取得量少。
- **分支 B（追獵狼王）**：深入針葉林決戰，獎勵最高；代價是沉澱池作業停擺，村莊收入下降。
- **分支 C（修閘門分流）**：排水工匠協助分流水位，讓狼群獵場消失；耗時最久，但銀沙產量最穩定。

## 4. 旗標與獎勵
- `flag_f030_silver_sand_pool_safe: true`；`flag_f030_wolf_king_driven_off: true`（分支 A／C）。
- 獎勵：3,500 Col、湖底銀沙 ×3、狼王利齒 ×1（分支 B）。不越階。

## 5. 深化 v2：flag_rules 狀態機（本計畫原創，引擎可載入）

```yaml
flag_rules:
  quest_id: "quest-f030-silver-sand-wolf-king"
  states: [available, active, branch_chosen, completed, failed_soft]
  transitions:
    - {from: available, to: active, on: accept}
    - {from: active, to: branch_chosen, on: choose_branch}
    - {from: branch_chosen, to: completed, on: report_back, set_flags: ["flag_f030_silver_sand_pool_safe", "flag_f030_wolf_king_driven_off"]}
    - {from: active, to: failed_soft, on: abandon, note: "可重新接取，不鎖旗標"}
  idempotent: true
  cross_floor: "僅讀寫 flag_f029_*/flag_f030_*，不定義相鄰層"
```
