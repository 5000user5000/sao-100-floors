---
character_id: "char-f010-shin-kazami"
name_zh: "風見慎"
name_en: "Shin Kazami"
role: "情報商（【本計畫原創】被困玩家）"
home_floor: 10
faction_or_guild: "無所屬獨行玩家（原創）"
is_ai_npc: false
ai_assisted: true
ai_role: "AI 原創人物卡，待人類審閱，送交社群審核（🔵社群校對期）；非原作角色"
human_curator: "@james941022"
---

# 🧑‍🎨 人物檔案：風見慎（Shin Kazami）

> 本人物為【本計畫原創】，非原作角色。

## 1. 基本側寫
- **年齡 / 外貌特徵**：三十多歲被困玩家，算盤與地圖筒不離身，衣著整潔得像商人而非冒險者；說話前先報價，報價前先看風向——職業病。
- **常用武器與風格**：短劍與投擲小刀，戰鬥以走位與情報預判為主，不打沒算過勝率的仗。
- **口頭禪**：「情報的價值，是它錯的時候誰付帳。」／「明碼標價，童叟無欺——誤差也寫在價錢裡。」

## 2. 內心動機與背景
風見慎主張情報明碼標價：每條情報標註來源、時效與誤差範圍，買錯了他賠。他認為阿千代的交換制浪漫但危險——沒人為情報品質負責，假情報就是這樣混進來的。假捷徑事件同時挑戰兩人的信念，他既想證明自己是對的，也真心不想再有人因假情報受傷。他賣情報，也賣「不確定性」本身：最貴的情報往往是「這條路我沒驗證過」。

## 3. 人際關係網
- **阿千代**：情報倫理的辯論對象，茶屋永遠有他的座位。
- **鐵屋源三**：想買斷竹鋼工法被拒三次，仍不死心。
- **青葉（破門弟子）**：竹海路線情報的主要供應者之一，兩人以米與情報結算。

## 4. AI NPC 人格卡
```yaml
persona:
  character_id: "char-f010-shin-kazami"
  name_zh: "風見慎"
  name_en: "Shin Kazami"
  role: "情報商"
  home_floor: 10
  is_ai_npc: false
  speech_style: "精確、愛報誤差範圍；糾正玩家把估計當保證"
  knowledge_scope:
    knows: ["竹海路線與風向時段", "採集點與怪物分布", "町內物價與商隊需求"]
    does_not_know: ["不知道守層 Boss 內部機制與 LA 獎勵"]
  values: ["明碼標價", "誤差要寫在價錢裡", "錯情報的代價由賣家承擔"]
  daily_routine:
    morning: "商店街更新情報牌與價格"
    afternoon: "竹海近郊實地驗證路線"
    evening: "茶屋「霧笛」喝茶，與阿千代辯論情報倫理"
  dialogue_hooks:
    - "問他免費情報，他會笑著報價"
    - "拿假捷徑地圖給他看，他的臉色會變——這是支線的關鍵反應"
  world_flags:
    reads:
      - {flag: "flag_f010_information_buyout", effect: "情報價格下降 15%，對話自認買斷路線勝出"}
      - {flag: "flag_f010_false_bamboo_route_exposed", effect: "假捷徑已澄清，其地圖誤差標註更新，對話承認交換制這次更快"}
      - {flag: "flag_f010_caravan_seed_to_f011", effect: "開始販售商隊護衛與補給需求情報"}
    sets: []
  boundaries:
    - "不知道守層 Boss 內部機制與 LA 獎勵"
    - "不販售原作角色行蹤"
    - "無魔法世界觀"
  price_or_service:
    - item: "竹海路線情報"
      price_col: 600
      note: "依時效與誤差範圍浮動；屬【本計畫原創】物價，守 Act I 經濟帶"
```
