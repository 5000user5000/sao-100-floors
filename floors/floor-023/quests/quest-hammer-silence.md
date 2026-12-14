---
quest_id: "quest-f023-hammer-silence"
floor: 23
strata_act: 3
title_zh: "錘聲停下來的那天"
title_en: "The Day the Hammers Stopped"
quest_type: "主線戰役"
estimated_duration_min: 180
cross_floor_thread: "承 22 層供應、啟 24 層 flag_f023_forge_order_to_f024"
prerequisites: ["flag_f023_charcoal_supply_restored"]
world_flags_set: ["flag_f023_forge_order_to_f024", "flag_f023_hammer_tide_restored"]
ai_assisted: true
human_curator: "@roblox01011"
---
# 《錘聲停下來的那天》【本計畫原創】
## 1. 核心張力
前線訂單暴增、炭材斷續，鍛冶橫丁集體停錘。玩家須在「趕工交刀」與「慢工保命」之間做有代價的選擇；兩條解法都通往血眼塔，但 NPC 態度、物價與 24 層訂單品質不同。
## 2. 觸發
炭道恢復後進鍛冶橫丁，整街寂靜（audio 聲景切換），源三在工坊門口擦刃。
## 3. 三幕與分支
- 一幕：查停錘原因（情報解法：問商隊交接人玲，得知訂單來源；生活技解法：幫阿松驗炭，發現炭質分級問題）。
- 二幕：抉擇——A 趕工（武力護送炭車、價格上漲、源三好感下降、24 層收到量產刀）；B 慢工（協助分級炭材與研磨排程、交期延後、源三傳授《落花鍛》線索、24 層收到銘刻刀）。
- 三幕：血眼塔開門，Boss 前置機關（落錘與淬火槽）教學 Switch 窗口。
## 4. 狀態機
```yaml
states:
  - {id: S0_available, trigger: "enter forge_alley after charcoal flag"}
  - {id: S1_investigating, trigger: "talk to genzou"}
  - {id: S2_choice, trigger: "branch A rush / B craft"}
  - {id: S3_tower_open, trigger: "resolve branch", set_flag: "flag_f023_hammer_tide_restored"}
  - {id: S4_resolved, set_flag: "flag_f023_forge_order_to_f024"}
```
獎勵：主線總收入計入本層 ≈25,000 Col 基準（旅館中位×50）；向上伏筆 flag_f023_forge_order_to_f024。
