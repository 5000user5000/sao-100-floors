---
skill_id: f052_scale_breaker
name_zh: "斷秤斬"
name_en: "Scale Breaker"
category: "單手直劍"
is_combat_skill: true
weapon_category: one_hand_straight_sword
tags: [slash, vertical, heavy]
tier: basic
required_proficiency: 650
source: original
unique: false
connect: false
floors_usable: [52, 52]
combat_spec:
  multiplier_baseline: normal_attack_average
  pre_motion_ms: 444
  motion_ms: 1315
  post_motion_delay_ms: 398
  hits:
    - { at_ms: 444, damage_mult: 3.4 }
balance_note: "倍率高於基本技建議值 2.2。代價是 444 毫秒前搖和 26 點體力，出手時不能扛糧袋"
floor_tuning: { cooldown_s: 3, stamina_cost: 26 }
ai_assisted: true
ai_role: "AI 依層主方向撰寫規格、製作遊戲，數值取自遊戲程式，待層主審閱"
human_curator: "@dick12339-arch"
human_reviewed: false
---

# ⚔️ 技能規格：斷秤斬

## 1. 觸發預備動作
雙腳站穩，劍舉過頭頂，劍身微微下沉。

## 2. 動作軌跡
- **第 1 擊**：垂直劈下，範圍 3.0 公尺，左右各約 66 度。
- **收招硬直**：約 0.4 秒。

## 3. 實戰定位
震翻硬殼的穀象。打鐵頷時留到鏈子繃緊、頸扣露出來再用。

## 命名與來源
本計畫原創。時間換算自遊戲程式的動作資料（播放速度 1.08 倍）。
