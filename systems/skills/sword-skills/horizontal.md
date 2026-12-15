---
skill_id: "horizontal"
name_zh: "水平斬"
name_en: "Horizontal"
category: "單手直劍"
is_combat_skill: true
required_proficiency: 0
hits: 1
post_motion_delay_sec: 0.33
ai_assisted: true
weapon_category: one_hand_straight_sword
tags: [slash, horizontal]
combat_spec:
  provisional: true
  hit_count: 1
  frames_60fps: { startup: 14, active: 8, recovery: 20 }
  part_multiplier: { body: 1.0, weak_point: 1.25 }
  cooldown_sec: 1.4
mod_compatibility:
  max_slots_ref: global_skill_handbook_tbd
  accepted_mod_tags: [slash, horizontal]
  example_mods:
    - mod_id: horizontal_sweep_extend
      exclusive_group: arc_range
      delta: { arc_degrees: +30, cooldown_sec: +0.4 }
      note: 橫掃範圍更大，冷卻變長
    - mod_id: horizontal_step_in
      exclusive_group: mobility
      delta: { step_in_m: +0.8, recovery_frames: +5 }
      note: 出招前踏步更遠，收招更慢
---

# ⚔️ 技能規格：水平斬（Horizontal）

## 1. 觸發預備動作（Pre-Motion）
劍身水平拉至身側蓄勢。

## 2. 動作軌跡與物理判定
水平橫掃，判定寬。
收招硬直 0.33 秒（provisional），期間為破綻窗口，適合隊友 Switch 銜接。

## 3. 實戰定位與克制關係
基礎清怪與壓制，單發傷害中。

> 數值全標 provisional，手冊定案後統一調整。Mod 改寫必付代價，同 exclusive_group 互斥限裝 1，冷卻縮減總上限 35%。
