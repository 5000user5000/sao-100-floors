---
floor: 13
doc: "deepening-modules"
ai_assisted: true
human_curator: "@roblox01011"
---

# 第 13 層深化模組（Tier 2 相容擴寫）

> 分層：原作未描寫第 13 層；Integral Factor 火山/Alaz/弱點鈍擊+水為非正典錨點；灰窯鎮、NPC、任務、數值全原創。數值規格見 `design-spec.yaml`，幀數據見 `data/frame-data.json`，環境見 `environment.yaml`（sub_zones）。

## 1. 劇本任務狀態機（有代價分支）

| 任務 | 狀態機 | 雙解法與代價 | world_flags_set |
|---|---|---|---|
| 冷卻水道守夜人 | available→watch_night→decision→resolved | 修閘：耗備用齒輪+靜默期窗口，鎮子水位穩定；拆閘繞道：攻略快 1 循環，篩灰村水價上漲一週 | flag_f013_sluice_repaired / flag_f013_sluice_bypassed |
| 灰裡的信 | available→search_ash→escort_choice→resolved | 先救護衛：信遲到、商隊信任+；先送信：護衛自力脫困機率、信準時 | flag_f013_letter_delivered / flag_f013_escort_found |
| 窯火不熄 | available→price_dispute→resolved | 公平價：商隊利潤薄、雲帆接口開；高價：短期物資足、鎮民好感- | flag_f013_supply_fair_price |
| 銘文的下一行 | locked(靜默期)→kiln_layer→read_inscription | 讀銘文須在 8 分鐘內撤出，貪採集有熱傷風險；只給方向不給劍 | flag_f013_kiln_layer_visited / flag_f013_inscription_read |

跨層：讀取 `flag_f012_middle_pipe_open`（12 層三音回響）；`flag_f013_inscription_read` 供 14 層風切接力；雲帆商隊接口於〈窯火不熄〉。

## 2. NPC 五類對照＋daily_routine package_stack＋知識三級

五類歸屬：老窯=引導/守護型系統 NPC；灰羽=工匠/玩家型；三汽=情報商型；阿朔=採集/護衛型。（第五類「敵對/事件型」本層由焰蜥戰士生態事件承擔，無專屬 NPC，不硬造人。）

persona 縮排範例（套用至四張 NPC 卡，persona 下一層縮排）：

```yaml
persona:
  speech_style: "慢、短句；用窯與水打比方"
  knowledge_scope: ["地熱循環", "冷卻水道閘門", "灰窯鎮日常"]
  daily_routine:
  evaluation: package_stack
  variants: {priority: [world_flag_event, festival, rain, quest_stage, weekday, default]}
  packages:
  - {id: quest_override, priority: 100, activity: quest_dialogue, schedule: {start: "00:00", duration_min: 1440}, must_complete: true}
  - {id: sleep, priority: 80, activity: sleep, schedule: {start: "23:00", duration_min: 420}}
  - {id: work, priority: 60, activity: work, schedule: {start: "07:00", duration_min: 660}, service_window: {open: "07:00", close: "18:00"}}
  - {id: fallback_home, priority: 0, activity: sandbox, schedule: {start: "00:00", duration_min: 1440}}
  knowledge_boundary:
  knows_well: [{scope: own_floor, topics: [geothermal_cycle, sluice, town_prices]}]
  heard_of: [{scope: adjacent_floors, topics: [floor_cleared, wind_organ], confidence_cap: 0.7}, {scope: distant_floors, topics: [boss_names], confidence_cap: 0.4}]
  unaware: [real_world, game_mechanics, future_events, floor14_sword_location]
  rumor_propagation: {exchange_when: [same_location, gossip_window], confidence_decay_per_hop: 0.9, cross_floor_delay_days: {same_floor: 0, adjacent: 1, distant_3plus: 3}}
```

四人差異：灰羽 work=鍛造鋪（回火配額受地熱循環）、三汽 gossip_window 於廣場傍晚、阿朔 work=篩灰村帶隊（ash_drift 天氣取消）、老窯 quest_override 綁〈冷卻水道守夜人〉。營業窗/作息正典查無，標原創。

## 3. 空間地圖與 zone tags

1 unit=1 m；戰爭迷霧開啟，未探索區僅顯示汽柱聲源方向。zone tags 見 design-spec.yaml zones（safe_zone×3/field×3/labyrinth×2/anti_crystal Boss 房）。Boss 房直徑 60m（≥40）、挑高 22m（≥18）；迷宮走廊 ≥3.6m 供 Switch 交錯；門框 2.3×1.3m。轉移門入口先定義：硫磺味、東南風、陶瓦石板微燙。

## 4. 音樂聲景狀態觸發

| 狀態 | 觸發 | 音樂 |
|---|---|---|
| town | 進入 safe_zone | 〈水道邊的窯火〉92BPM D大調 loop |
| field_day | field 白天 | 稀疏撥弦+熱浪顫音 |
| vent_rotation | 噴口輪轉期 | 低頻鼓點跟汽柱順序（判讀工具） |
| silent_period | 靜默期 8 分鐘 | 近無聲，腳步+水聲 |
| labyrinth | 冷卻水道塔 | 蒸汽嘶聲+鏈條+熱管金屬細響 |
| boss_p1/p2/p3 | Boss HP 階段 | 132BPM D小調，兩音警示動機與前搖同步；全場蓄壓前抽空 2 秒 |

## 5. 已知偏離（誠實揭露）

- LA「熔渣長弓・窯火」與無弓箭鐵律衝突：建議 Tier 2 更正為投擲刃類，待維護者確認（見 design-spec.yaml la_item）。
- Boss 階段邊界 v1.0 敘述 70/35，深化對齊聖經 60/25，事件不變。
- 旅店 240 Col 採 Act II 帶中位口徑，與 +1.8%/層服務公式口徑不同，已註明不混用。
