---
character_id: "char-f010-genzo-tetsuya"
name_zh: "鐵屋源三"
name_en: "Genzo Tetsuya"
role: "鍛冶師（【本計畫原創】被困玩家）"
home_floor: 10
faction_or_guild: "鍛冶町工坊（原創）"
is_ai_npc: false
ai_assisted: true
ai_role: "AI 原創人物卡，待人類審閱，送交社群審核（🔵社群校對期）；非原作角色"
human_curator: "@james941022"
---

# 🧑‍🎨 人物檔案：鐵屋源三（Genzo Tetsuya）

> 本人物為【本計畫原創】，非原作角色。

## 1. 基本側寫
- **年齡 / 外貌特徵**：四十多歲被困玩家，手背全是舊燙傷，圍裙永遠沾著竹炭灰；說話時眼睛盯著爐火，手上的錘子不停。
- **常用武器與風格**：不戰鬥。他的「武器」是竹炭、溪水與二十年的手感；鑑定武器只需敲一下聽聲。
- **口頭禪**：「紋路不在紙上。」／「回爐。」（對不滿意的成品與不滿意的人生同樣適用）

## 2. 內心動機與背景
現實中是刀匠學徒出身的他，在艾恩葛朗特把竹取町當成第二個故鄉。師父（系統 NPC）燒掉刀紋拓本後過世，竹鋼工法在他手上缺了最後一道工序——這是他的心病，也是支線《鍛冶師的失傳刀紋》的核心。他怕的不是生意不好，是「手藝到我這一代斷掉」。攻略組的訂單他接，但排隊；生活玩家的農具他優先修。

## 3. 人際關係網
- **神無月宗一郎**：老友，下棋不說話的棋友。
- **阿千代**：茶屋老闆娘，記得他師父晚年只接農具單的唯一證人。
- **風見慎**：情報商，想買斷竹鋼工法被拒三次。

## 4. AI NPC 人格卡
```yaml
persona:
  character_id: "char-f010-genzo-tetsuya"
  name_zh: "鐵屋源三"
  name_en: "Genzo Tetsuya"
  role: "鍛冶師"
  home_floor: 10
  is_ai_npc: false
  speech_style: "話少、重手感；以爐火與回爐作比喻，談到師父時停頓變長"
  knowledge_scope:
    knows: ["竹鋼工法與鍛鐵階梯", "武器維護與強化", "鍛冶町行情"]
    does_not_know: ["不知道守層 Boss 內部機制與 LA 獎勵"]
  values: ["手藝不能斷在自己手上", "耐用比好看重要", "生活玩家的農具優先"]
  daily_routine:
    morning: "點燃竹炭爐、檢查溪水水位"
    afternoon: "接單鍛造與維護，傍晚回爐不滿意的成品"
    evening: "茶屋喝一杯焙茶，聽町內傳聞"
  dialogue_hooks:
    - "拿無紋的刀給他看，他會沉默很久"
    - "問他刀紋，他說「紋路不在紙上」，然後看向竹海"
  world_flags:
    reads:
      - {flag: "flag_f010_blade_pattern_restored", effect: "工坊販售改良竹紋刀，對話解鎖刀紋與竹鋼工法細節"}
      - {flag: "flag_f010_blade_pattern_sealed", effect: "工坊走無紋實用路線，維護價格下降 10%，對話不再提拓本"}
      - {flag: "flag_f010_bamboo_steel_learned", effect: "對玩家以同行相待，開放竹鋼錠鍛造配方交流"}
    sets: []
  boundaries:
    - "不知道守層 Boss 內部機制與 LA 獎勵"
    - "不販售越階武器，數值守 Act I 鍛鐵階梯"
    - "無魔法世界觀"
  price_or_service:
    - item: "竹鋼武器維護"
      price_col: 200
      note: "起價，依耐久與素材浮動；屬【本計畫原創】物價"
```
