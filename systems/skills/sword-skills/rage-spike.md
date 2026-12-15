---
skill_id: "rage_spike"
name_zh: "憤怒刺擊"
name_en: "Rage Spike"
category: "單手直劍"
is_combat_skill: true
required_proficiency: 50
hits: 1
post_motion_delay_sec: 0.4
ai_assisted: true
weapon_category: one_hand_straight_sword
tags: [charge, slash]
combat_spec:
  provisional: true
  hit_count: 1
  frames_60fps: { startup: 18, active: 10, recovery: 24 }
  part_multiplier: { body: 1.1, weak_point: 1.4 }
  cooldown_sec: 3.0
mod_compatibility:
  max_slots_ref: global_skill_handbook_tbd
  accepted_mod_tags: [charge, slash]
  example_mods:
    - mod_id: rage_spike_long_dash
      exclusive_group: mobility
      delta: { dash_distance_m: +3.0, recovery_frames: +10 }
      note: 突進更遠，落地硬直更長
    - mod_id: rage_spike_short_cooldown
      exclusive_group: cooldown
      delta: { cooldown_sec: -0.8, dash_distance_m: -1.5 }
      note: 冷卻更短，突進距離縮水
---

# ⚔️ 技能規格：憤怒刺擊（Rage Spike）

## 1. 觸發預備動作（Pre-Motion）
壓低重心，劍尖向前。

## 2. 動作軌跡與物理判定
突進斬切入，位移換硬直。
收招硬直 0.4 秒（provisional），期間為破綻窗口，適合隊友 Switch 銜接。

## 3. 實戰定位與克制關係
切入與追擊，被格擋風險高。

> 數值全標 provisional，手冊定案後統一調整。Mod 改寫必付代價，同 exclusive_group 互斥限裝 1，冷卻縮減總上限 35%。
