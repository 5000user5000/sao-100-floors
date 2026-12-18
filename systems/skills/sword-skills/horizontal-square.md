---
skill_id: "horizontal_square"
name_zh: "水平四方斬"
name_en: "Horizontal Square"
category: "單手直劍"
is_combat_skill: true
required_proficiency: 150
hits: 4
motion_duration_sec: 1.6
post_motion_delay_sec: 0.6
ai_assisted: true
weapon_category: one_hand_straight_sword
tags: [slash, horizontal, multi_hit]
combat_spec:
  provisional: true
  hit_count: 4
  frames_60fps: { startup: 18, active: 42, recovery: 36 }
  hit_frames_60fps: [[18, 24], [29, 35], [40, 46], [53, 60]]
  hit_multiplier: [1.49, 1.49, 1.71, 3.31]
  multiplier_baseline: normal_attack_average
  travel_distance_m: 1.4
floor_tuning:
  floor_024:
    provisional: true
    cooldown_sec: 0.0
    requires_full_energy: true
    note: 第 24 層實測值，非全塔預設
mod_compatibility:
  max_slots_ref: global_skill_handbook_tbd
  accepted_mod_tags: [slash, horizontal, multi_hit]
---

# ⚔️ 技能規格：水平四方斬（Horizontal Square）

## 1. 觸發預備動作（Pre-Motion）
側身收劍蓄勢，劍身亮起淡藍光，起手比一般劍技長。

## 2. 動作軌跡與物理判定
左右來回四道橫斬，邊斬邊踏四步，共前進約 1.4 公尺。四道劍光在空中圍成一個方形，最後一擊最重。

| 擊 | 有效格（60 FPS） | 倍率 |
| :---: | :---: | :---: |
| 1 | 18–24 | 1.49 |
| 2 | 29–35 | 1.49 |
| 3 | 40–46 | 1.71 |
| 4 | 53–60 | 3.31 |

倍率以同一把武器普通攻擊的平均單擊傷害為 1。收招硬直 0.6 秒，期間為破綻窗口，適合隊友 Switch 銜接。

## 3. 實戰定位與克制關係
單體爆發，也能掃到站在一起的敵人。起手與收招都長，適合在對手失去平衡或隊友擋下攻擊後使用，空揮很危險。

冷卻與能量條件均屬第 24 層暫定調校，其他樓層請以動作時間（`motion_duration_sec`）與收招硬直（`post_motion_delay_sec`）為準。

> 數值全標 provisional，手冊定案後統一調整。
