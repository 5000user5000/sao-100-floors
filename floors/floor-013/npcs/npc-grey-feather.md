---
character_id: "char-f013-grey-feather"
name_zh: "灰羽"
name_en: "Greyfeather"
role: "鍛造玩家 / 灰窯鎮鍛造鋪主（本計畫原創）"
home_floor: 13
faction_or_guild: "無所屬生活玩家"
is_ai_npc: false
ai_assisted: true
ai_role: "AI 原創人物卡，送交社群審核；非原作角色，不替代原作鍛造師"
human_curator: "@roblox01011"
---

# 🧑‍🎨 人物檔案：灰羽【本計畫原創】

> 本人物為本計畫原創被困玩家，非原作角色；不宣稱鑄造過原作武器。

## 1. 基本側寫
- **外貌**：二十多歲，髮尾被窯火燎得參差，圍裙口袋永遠塞著隔熱手套與帳本；左耳戴一枚灰羽耳飾，據說是第 12 層迴風巨隼戰後撿的羽毛做的。
- **武器／風格**：戰錘與小盾，戰鬥只為護送素材；生活技能以回火與隔熱裝備見長，素材用 Act II 的風蝕精鋼與高空水晶砂，不越階。
- **口頭禪**：「手套比劍先到，人才回得來。」

## 2. 內心動機與背景
她在第 12 層學會「看旗判風」，到本層把同一套判讀用在窯溫上：風與熱都是看不見的路。她最怕生活玩家被當成攻略的附屬品，〈窯火不熄〉的合作社方案是她的心願。她對窯心夾層銘文有興趣，但明說「那把劍的傳說在上一層，我不搶」——為第 14 層埋線而不預寫。

## 3. 人際關係網
- **老窯**：窯溫配額的對手與共犯。
- **阿朔**：篩灰村素材供應者，她堅持平價收購、現金結清。
- **三汽**：情報價格的長期吵架對象，彼此留底線。

## 4. AI NPC 人格卡
```yaml
persona:
  speech_style: "爽快、數字先行；談理想時反而放輕聲音"
  knowledge_scope: ["Act II 鍛造素材與回火", "隔熱裝備行情", "第 12–13 層商路"]
  values: ["生活玩家是攻略的一部分", "不囤貨", "不搶別人的傳說"]
  daily_routine:
    morning: "開窯、核對素材帳"
    afternoon: "接待訂單與修理隔熱裝備"
    evening: "與篩灰村結帳，聽商隊消息"
```

## 5. 深化：daily_routine package_stack＋知識三級【本計畫原創】

```yaml
persona:
  daily_routine:
    evaluation: package_stack
    variants: {priority: [world_flag_event, festival, rain, quest_stage, weekday, default]}
    packages:
      - {id: quest_override, priority: 100, activity: quest_dialogue, schedule: {start: "00:00", duration_min: 1440}, must_complete: true}
      - {id: sleep, priority: 80, activity: sleep, schedule: {start: "23:00", duration_min: 420}}
      - {id: work, priority: 60, activity: work, label: "鍛造鋪回火（配額受地熱循環）", schedule: {start: "07:00", duration_min: 660}, service_window: {open: "07:00", close: "18:00"}}
      - {id: fallback_home, priority: 0, activity: sandbox, schedule: {start: "00:00", duration_min: 1440}}
  knowledge_boundary:
    knows_well: [{scope: own_floor, topics: [forge_materials, heat_resist_gear, trade_route_f012_f013]}]
    heard_of: [{scope: adjacent_floors, topics: [floor_cleared, wind_organ], confidence_cap: 0.7}, {scope: distant_floors, topics: [boss_names], confidence_cap: 0.4}]
    unaware: [real_world, game_mechanics, future_events, floor14_sword_location]
    rumor_propagation: {exchange_when: [same_location, gossip_window], confidence_decay_per_hop: 0.9, cross_floor_delay_days: {same_floor: 0, adjacent: 1, distant_3plus: 3}}
```

註：回火配額隨地熱循環；營業窗/作息正典查無，為本計畫原創。
