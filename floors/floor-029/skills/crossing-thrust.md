---
skill_id: f029_crossing_thrust
name_zh: "渡線突刺"
name_en: "Crossing Thrust"
category: "單手直劍"
is_combat_skill: true
weapon_category: one_hand_straight_sword
tags: [thrust, dash]
tier: dash
required_proficiency: 400
source: original
unique: false
connect: false
floors_usable: [29, 29]
combat_spec:
  multiplier_baseline: normal_attack_average
  pre_motion_ms: 259
  motion_ms: 1204
  post_motion_delay_ms: 278
  hits:
    - { at_ms: 259, damage_mult: 2.7 }
balance_note: "倍率高於突進技建議值 2.0。代價是 22 點體力，而且落點固定在前方，在冰上容易衝進灰冰"
floor_tuning: { cooldown_s: 2.5, stamina_cost: 22 }
ai_assisted: true
ai_role: "AI 依層主方向撰寫，待層主審閱"
human_curator: "@dick12339-arch"
human_reviewed: false
---

# ⚔️ 技能規格：渡線突刺

## 1. 觸發預備動作
重心壓低，劍收到腰側，劍尖對準目標。

## 2. 動作軌跡
- **第 1 擊**：向前突進刺出，劍的範圍 2.6 公尺，左右各約 46 度。
- **收招硬直**：約 0.28 秒，往前滑一小段。

## 3. 實戰定位
追會繞圈的霜鬃狼。在冰上使用前先看落點的顏色。

## 命名與來源
本計畫原創。時間換算自遊戲程式的動作資料（播放速度 1.08 倍）。
