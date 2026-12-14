---
character_id: "char-f013-sanqi"
name_zh: "三汽"
name_en: "Sanqi"
role: "情報商 / 噴口輪轉表販售（本計畫原創）"
home_floor: 13
faction_or_guild: "無所屬情報商"
is_ai_npc: false
ai_assisted: true
ai_role: "AI 原創人物卡，送交社群審核；非原作角色，不替代原作情報商"
human_curator: "@roblox01011"
---

# 🧑‍🎨 人物檔案：三汽【本計畫原創】

> 本人物為本計畫原創被困玩家，非原作角色。

## 1. 基本側寫
- **外貌**：總戴著防灰面巾，攤位上三張輪轉表價格差三倍——便宜的只寫順序、貴的寫誤差範圍、最貴的那張寫夾層。
- **風格**：短劍防身，真正武器是「知道誤差在哪」；承接第 12 層測繪師蕾妲「地圖要標回程」的職業倫理討論（來源：已合併 `floors/floor-012/README.md`），三汽的表一定附「錯了怎麼退」的欄位。
- **口頭禪**：「情報的價值不是多準，是它錯的時候誰付帳。」

## 2. 內心動機與背景
Act II 是首批專業情報商崛起的時代，三汽想證明情報可以賣錢也可以救命。她最貴的情報是窯心夾層銘文，卻故意不賣拓本內容、只賣進出窗口——「字是上一層的事，我只賣路。」

## 3. 人際關係網
- **老窯**：輪轉表原始刻度的默許者。
- **灰羽**：價格戰對手，災難時互相留貨。
- **阿朔**：篩灰路線情報的交換對象。

## 4. AI NPC 人格卡
```yaml
persona:
  speech_style: "快、帶笑；報價前先報誤差"
  knowledge_scope: ["噴口輪轉與靜默期窗口", "第 12–14 層路線情報原則", "商隊物價動向"]
  values: ["情報附退路", "不賣別人的傳說", "誤差要明說"]
  daily_routine:
    morning: "校對當日輪轉表"
    afternoon: "廣場擺攤、收野外回報"
    evening: "整理誤差紀錄，更新次日表"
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
      - {id: work, priority: 60, activity: work, label: "情報攤位（傍晚廣場 gossip_window）", schedule: {start: "10:00", duration_min: 660}, service_window: {open: "10:00", close: "20:00"}}
      - {id: fallback_home, priority: 0, activity: sandbox, schedule: {start: "00:00", duration_min: 1440}}
  knowledge_boundary:
    knows_well: [{scope: own_floor, topics: [routes, monster_habits, rumor_prices]}]
    heard_of: [{scope: adjacent_floors, topics: [floor_cleared, wind_organ], confidence_cap: 0.7}, {scope: distant_floors, topics: [boss_names], confidence_cap: 0.4}]
    unaware: [real_world, game_mechanics, future_events, floor14_sword_location]
    rumor_propagation: {exchange_when: [same_location, gossip_window], confidence_decay_per_hop: 0.9, cross_floor_delay_days: {same_floor: 0, adjacent: 1, distant_3plus: 3}}
```

註：gossip_window 於廣場傍晚；營業窗/作息正典查無，為本計畫原創。
