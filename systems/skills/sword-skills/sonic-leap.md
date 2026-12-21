---
skill_id: "sonic_leap"
name_zh: "音速衝擊"
name_en: "Sonic Leap"
category: "單手直劍"
is_combat_skill: true
required_proficiency: 50
hits: 1
motion_duration_sec: 0.65
post_motion_delay_sec: 0.23
ai_assisted: true
weapon_category: one_hand_straight_sword
tags: [charge, slash]
combat_spec:
  provisional: true
  hit_count: 1
  frames_60fps: { startup: 10, active: 15, recovery: 14 }
  hit_frames_60fps: [[19, 25]]
  hit_multiplier: [1.65]
  multiplier_baseline: normal_attack_average
  travel_distance_m: 5
floor_tuning:
  floor_024:
    provisional: true
    cooldown_sec: 6.0
    note: 第 24 層實測值，非全塔預設
mod_compatibility:
  max_slots_ref: global_skill_handbook_tbd
  accepted_mod_tags: [charge, slash]
---

# ⚔️ 技能規格：音速衝擊（Sonic Leap）

## 1. 觸發預備動作（Pre-Motion）
壓低重心，把劍舉到右肩後方，劍身亮起淡藍光。

## 2. 動作軌跡與物理判定
蹬地躍出，最多前進 5 公尺，途中遇到目標會停在劍能碰到的距離。落地時由右上往左下斬一劍。

| 擊 | 有效格（60 FPS） | 倍率 |
| :---: | :---: | :---: |
| 1 | 19–25 | 1.65 |

倍率以同一把武器普通攻擊的平均單擊傷害為 1。收招硬直 0.23 秒，期間為破綻窗口，適合隊友 Switch 銜接。

## 3. 實戰定位與克制關係
用來拉近距離，或追擊後退的敵人。起手短、命中晚，對手看到起跳就有時間格擋或側閃。前方有牆或水時衝不滿距離，狹窄走廊要先看落點。

冷卻與能量條件均屬第 24 層暫定調校，其他樓層請以動作時間（`motion_duration_sec`）與收招硬直（`post_motion_delay_sec`）為準。

> 數值全標 provisional，手冊定案後統一調整。
