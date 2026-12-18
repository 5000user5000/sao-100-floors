---
skill_id: "shooting_star"
name_zh: "流星"
name_en: "Shooting Star"
category: "細劍"
is_combat_skill: true
required_proficiency: 50
hits: 1
motion_duration_sec: 0.63
post_motion_delay_sec: 0.23
ai_assisted: true
weapon_category: rapier
tags: [charge, thrust]
combat_spec:
  provisional: true
  hit_count: 1
  frames_60fps: { startup: 9, active: 15, recovery: 14 }
  hit_frames_60fps: [[15, 24]]
  hit_multiplier: [1.57]
  multiplier_baseline: normal_attack_average
  travel_distance_m: 6
floor_tuning:
  floor_024:
    provisional: true
    cooldown_sec: 6.0
    note: 第 24 層實測值，非全塔預設
mod_compatibility:
  max_slots_ref: global_skill_handbook_tbd
  accepted_mod_tags: [charge, thrust]
---

# ⚔️ 技能規格：流星（Shooting Star）

## 1. 觸發預備動作（Pre-Motion）
身體壓低，劍往後拉，劍尖對準目標，劍身亮起淡粉光。

## 2. 動作軌跡與物理判定
劍尖朝前，弓步貼地滑行最多 6 公尺，以整個身體的速度刺出一劍。途中遇到目標會停在劍能碰到的距離。

| 擊 | 有效格（60 FPS） | 倍率 |
| :---: | :---: | :---: |
| 1 | 15–24 | 1.57 |

倍率以同一把武器普通攻擊的平均單擊傷害為 1。收招硬直 0.23 秒，期間為破綻窗口，適合隊友 Switch 銜接。

## 3. 實戰定位與克制關係
拉近距離的手段，比單手直劍的突進更遠，但只打正前方一條線。被側閃後背部會露出來，開闊處比狹窄處好用。

冷卻與能量條件均屬第 24 層暫定調校，其他樓層請以動作時間（`motion_duration_sec`）與收招硬直（`post_motion_delay_sec`）為準。

> 數值全標 provisional，手冊定案後統一調整。
