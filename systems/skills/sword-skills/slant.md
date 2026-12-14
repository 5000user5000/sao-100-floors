---
skill_id: "slant"
name_zh: "斜斬"
name_en: "Slant"
category: "單手直劍"
is_combat_skill: true
required_proficiency: 0
hits: 1
post_motion_delay_sec: 0.3
ai_assisted: true
weapon_category: one_hand_straight_sword
tags: [slash, diagonal, quick_draw]
combat_spec:
  provisional: true
  hit_count: 1
  frames_60fps: { startup: 12, active: 6, recovery: 18 }
  part_multiplier: { body: 1.0, weak_point: 1.3 }
  cooldown_sec: 1.2
mod_compatibility:
  max_slots_ref: global_skill_handbook_tbd
  accepted_mod_tags: [slash, diagonal, quick_draw]
  example_mods:
    - mod_id: slant_quickdraw_extend
      exclusive_group: draw_speed
      delta: { startup_frames: -3, recovery_frames: +6 }
      note: 起手更快，收招更慢，搶先手換破綻
    - mod_id: slant_diagonal_widen
      exclusive_group: arc_range
      delta: { arc_degrees: +25, part_multiplier_weak_point: -0.1 }
      note: 扇形更寬，弱點倍率下降
---

# ⚔️ 技能規格：斜斬（Slant）

## 1. 觸發預備動作（Pre-Motion）
劍尖朝下右斜持，系統感測後劍身泛起淡光。

## 2. 動作軌跡與物理判定
由右下至左上斜斬，單段判定。
收招硬直 0.3 秒（provisional），期間為破綻窗口，適合隊友 Switch 銜接。

## 3. 實戰定位與克制關係
搶先手與拔刀反擊，硬直短但傷害低。

> 數值全標 provisional，手冊定案後統一調整。Mod 改寫必付代價，同 exclusive_group 互斥限裝 1，冷卻縮減總上限 35%。
