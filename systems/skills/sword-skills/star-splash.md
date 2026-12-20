---
skill_id: "star_splash"
name_zh: "星屑飛濺"
name_en: "Star Splash"
category: "細劍"
is_combat_skill: true
required_proficiency: 350
hits: 8
motion_duration_sec: 1.82
post_motion_delay_sec: 0.6
ai_assisted: true
weapon_category: rapier
tags: [thrust, multi_hit]
combat_spec:
  provisional: true
  hit_count: 8
  frames_60fps: { startup: 16, active: 57, recovery: 36 }
  hit_frames_60fps: [[16, 20], [23, 27], [30, 34], [37, 41], [44, 48], [51, 55], [58, 62], [68, 73]]
  hit_multiplier: [0.78, 0.78, 0.78, 0.78, 0.78, 0.78, 0.78, 2.35]
  multiplier_baseline: normal_attack_average
  travel_distance_m: 1.3
floor_tuning:
  floor_024:
    provisional: true
    cooldown_sec: 0.0
    requires_full_energy: true
    note: 第 24 層實測值，非全塔預設
mod_compatibility:
  max_slots_ref: global_skill_handbook_tbd
  accepted_mod_tags: [thrust, multi_hit]
---

# ⚔️ 技能規格：星屑飛濺（Star Splash）

## 1. 觸發預備動作（Pre-Motion）
側身把劍收到肩側，停頓一瞬，劍身亮起淡粉光。

## 2. 動作軌跡與物理判定
連續八次突刺，前七擊快速點向不同的高低位置，最後一擊踏出弓步深刺，共前進約 1.3 公尺。每一擊在命中處留下一顆小星光。

| 擊 | 有效格（60 FPS） | 倍率 |
| :---: | :---: | :---: |
| 1 | 16–20 | 0.78 |
| 2 | 23–27 | 0.78 |
| 3 | 30–34 | 0.78 |
| 4 | 37–41 | 0.78 |
| 5 | 44–48 | 0.78 |
| 6 | 51–55 | 0.78 |
| 7 | 58–62 | 0.78 |
| 8 | 68–73 | 2.35 |

倍率以同一把武器普通攻擊的平均單擊傷害為 1。收招硬直 0.6 秒，期間為破綻窗口，適合隊友 Switch 銜接。

## 3. 實戰定位與克制關係
細劍的單體爆發。每一擊都輕，遇到厚甲要靠最後一擊。整套約 1.8 秒，中途不能轉向，對手側移就會打空後段。

冷卻與能量條件均屬第 24 層暫定調校，其他樓層請以動作時間（`motion_duration_sec`）與收招硬直（`post_motion_delay_sec`）為準。

> 數值全標 provisional，手冊定案後統一調整。
