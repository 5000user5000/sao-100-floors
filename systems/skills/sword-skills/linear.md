---
skill_id: "linear"
name_zh: "線性突刺"
name_en: "Linear"
category: "細劍"
is_combat_skill: true
required_proficiency: 0
hits: 1
motion_duration_sec: 0.43
post_motion_delay_sec: 0.23
ai_assisted: true
weapon_category: rapier
tags: [thrust]
combat_spec:
  provisional: true
  hit_count: 1
  frames_60fps: { startup: 7, active: 5, recovery: 14 }
  hit_frames_60fps: [[7, 12]]
  hit_multiplier: [2.04]
  multiplier_baseline: normal_attack_average
  travel_distance_m: 0.9
floor_tuning:
  floor_024:
    provisional: true
    cooldown_sec: 4.0
    note: 第 24 層實測值，非全塔預設
mod_compatibility:
  max_slots_ref: global_skill_handbook_tbd
  accepted_mod_tags: [thrust]
---

# ⚔️ 技能規格：線性突刺（Linear）

## 1. 觸發預備動作（Pre-Motion）
前腳輕提，劍尖收到腰側，劍身亮起淡粉光。

## 2. 動作軌跡與物理判定
弓步踏出約 0.9 公尺，同時直刺一劍，收招時劍尖仍指向對手。

| 擊 | 有效格（60 FPS） | 倍率 |
| :---: | :---: | :---: |
| 1 | 7–12 | 2.04 |

倍率以同一把武器普通攻擊的平均單擊傷害為 1。收招硬直 0.23 秒，期間為破綻窗口，適合隊友 Switch 銜接。

## 3. 實戰定位與克制關係
細劍最基本也最快的劍技，適合打對手收招的空檔。判定是一條細線，瞄不準就會落空，也掃不到旁邊的敵人。

冷卻與能量條件均屬第 24 層暫定調校，其他樓層請以動作時間（`motion_duration_sec`）與收招硬直（`post_motion_delay_sec`）為準。

> 數值全標 provisional，手冊定案後統一調整。
