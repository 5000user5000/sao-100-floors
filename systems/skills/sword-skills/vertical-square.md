---
skill_id: "vertical_square"
name_zh: "垂直四方斬"
name_en: "Vertical Square"
category: "單手直劍"
is_combat_skill: true
required_proficiency: 150
hits: 4
post_motion_delay_sec: 0.6
ai_assisted: true
weapon_category: one_hand_straight_sword
tags: [slash, vertical, multi_hit]
combat_spec:
  provisional: true
  hit_count: 4
  frames_60fps: { startup: 20, active: 28, recovery: 36 }
  part_multiplier: { body: 1.15, weak_point: 1.5 }
  cooldown_sec: 5.0
mod_compatibility:
  max_slots_ref: global_skill_handbook_tbd
  accepted_mod_tags: [slash, vertical, multi_hit]
  example_mods:
    - mod_id: vertical_square_finisher
      exclusive_group: damage_shift
      delta: { final_hit_multiplier: +0.4, recovery_frames: +12 }
      note: 終結擊更重，收招破綻最大化
    - mod_id: vertical_square_flow
      exclusive_group: cooldown
      delta: { cooldown_sec: -1.2, per_hit_multiplier: -0.08 }
      note: 循環更快，每擊傷害下降
---

# ⚔️ 技能規格：垂直四方斬（Vertical Square）

## 1. 觸發預備動作（Pre-Motion）
劍身垂直立於身前蓄勢。

## 2. 動作軌跡與物理判定
上下左右四方連斬畫出方形軌跡。
收招硬直 0.6 秒（provisional），期間為破綻窗口，適合隊友 Switch 銜接。

## 3. 實戰定位與克制關係
高熟練終結技，總傷最高、硬直最長，須隊友掩護或抓硬直窗口。

> 數值全標 provisional，手冊定案後統一調整。Mod 改寫必付代價，同 exclusive_group 互斥限裝 1，冷卻縮減總上限 35%。
