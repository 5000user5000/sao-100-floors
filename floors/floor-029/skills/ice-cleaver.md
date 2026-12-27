---
skill_id: f029_ice_cleaver
name_zh: "破冰斬"
name_en: "Ice Cleaver"
category: "單手直劍"
is_combat_skill: true
weapon_category: one_hand_straight_sword
tags: [slash, vertical, heavy]
tier: basic
required_proficiency: 400
source: original
unique: false
connect: false
floors_usable: [29, 29]
combat_spec:
  multiplier_baseline: normal_attack_average
  pre_motion_ms: 444
  motion_ms: 1315
  post_motion_delay_ms: 398
  hits:
    - { at_ms: 444, damage_mult: 3.4 }
balance_note: "倍率高於基本技建議值 2.2。代價是 444 毫秒前搖、26 點體力，而且敲在白冰或灰冰上會把自己腳下的冰也敲薄"
floor_tuning: { cooldown_s: 3, stamina_cost: 26 }
ai_assisted: true
ai_role: "AI 依層主方向撰寫，待層主審閱"
human_curator: "@dick12339-arch"
human_reviewed: false
---

# ⚔️ 技能規格：破冰斬

## 1. 觸發預備動作
雙腳站定，劍舉過肩，刃上泛淡藍光。

## 2. 動作軌跡
- **第 1 擊**：由上往下劈，距離 3 公尺，左右各約 66 度。
- **收招硬直**：約 0.4 秒後才能接下一個動作，這時讓洛棠換手。

## 3. 實戰定位
打重甲，也打冰。追來的怪站在灰冰上時，這一劍可以直接把冰敲破。

## 命名與來源
本計畫原創。時間換算自遊戲程式的動作資料（播放速度 1.08 倍）。
