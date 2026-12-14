---
skill_id: "vertical_arc"
name_zh: "垂直弧形斬"
name_en: "Vertical Arc"
category: "單手直劍"
is_combat_skill: true
required_proficiency: 50
hits: 2
post_motion_delay_sec: 0.43
ai_assisted: true
weapon_category: one_hand_straight_sword
tags: [slash, vertical, multi_hit]
combat_spec:
  provisional: true
  hit_count: 2
  frames_60fps: { startup: 16, active: 14, recovery: 26 }
  part_multiplier: { body: 1.05, weak_point: 1.35 }
  cooldown_sec: 2.2
mod_compatibility:
  max_slots_ref: global_skill_handbook_tbd
  accepted_mod_tags: [slash, vertical, multi_hit]
  example_mods:
    - mod_id: vertical_arc_rising
      exclusive_group: anti_air
      delta: { adds_tag: anti_air, startup_frames: +4 }
      note: 第一擊改上挑可打浮空，起手變慢
    - mod_id: vertical_arc_heavy_second
      exclusive_group: damage_shift
      delta: { second_hit_multiplier: +0.25, recovery_frames: +8 }
      note: 第二擊更重，收招破綻更大
---

# ⚔️ 技能規格：垂直弧形斬（Vertical Arc）

## 1. 觸發預備動作（Pre-Motion）
高舉劍身過頭蓄勢。

## 2. 動作軌跡與物理判定
由上而下劈斬接反手上挑，兩段判定。
收招硬直 0.43 秒（provisional），期間為破綻窗口，適合隊友 Switch 銜接。

## 3. 實戰定位與克制關係
破防後追擊與單體壓制，硬直中等。

> 數值全標 provisional，手冊定案後統一調整。Mod 改寫必付代價，同 exclusive_group 互斥限裝 1，冷卻縮減總上限 35%。
