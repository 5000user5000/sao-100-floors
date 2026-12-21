---
character_id: "char-f011-su-heng"
name_zh: "蘇衡"
name_en: "Su Heng"
role: "商隊代理人（被困玩家），駐橋稅所旁商棧"
home_floor: 11
faction_or_guild: "商棧（原創，雲帆商隊長線節點）"
is_ai_npc: false
ai_assisted: true
ai_role: "AI 原創人物卡，待人類審閱，送交社群審核（🔵社群校對期）；非原作角色"
human_curator: "@james941022"
---

# 🧑‍🎨 人物檔案：蘇衡（Su Heng）

> 本人物為【本計畫原創】，非原作角色。塔夫特為原著錨點地名，本人物與商棧皆為原創。

## 1. 基本側寫
- **年齡 / 外貌特徵**：外觀約三十五歲，算盤不離手，衣著整潔得不像住在橋頭的人；談價時笑，算帳時不笑。
- **常用武器與風格**：不擅戰鬥，護衛全靠僱用；他的武器是貨單、排程與人情帳。
- **口頭禪**：「貨過了橋才算貨。」／「帳算清了，交情才長久。」

## 2. 內心動機與背景
蘇衡是被困玩家，在塔夫特經營商棧、代理商隊貨運，是雲帆商隊長線在本層的節點人物。他相信流通即生存：貨停在橋這頭，整座城都要挨餓漲價。他精算橋稅與載重排程，偶爾受惠於制度的灰色地帶（支線《秤上的手》），但底線是不拿挑夫的命換貨——支線《過橋的貨》的抉擇會驗證這句話。他對下層來的商隊消息格外留意，傳聞中竹海商隊的補給需求正是他的生意來源之一。

## 3. 人際關係網
- **嚴九章**：橋監；他的貨單逐批被嚴九章查核，橋稅逐筆被他算清，兩人是制度與算盤的對照組。
- **阿蠻**：挑夫頭；挑夫工資與貨運排程的談判對手，吵價多年，也合作多年。
- **鐵花**：鉚工師傅；高碳鋼胚料的供應與武器訂單往來，他供料、她鍛造。
- **林繪**：測繪師學徒；他買她的路線與距離測繪圖來估算貨運成本，她嫌他只問價錢不問精度。
- **老錨**：夜橋守更夫；夜間貨物保管與封存交他見證，私運傳聞中他第一個向老錨撇清。

## 4. AI NPC 人格卡
```yaml
persona:
  character_id: "char-f011-su-heng"
  name_zh: "蘇衡"
  name_en: "Su Heng"
  role: "商隊代理人"
  home_floor: 11
  is_ai_npc: false
  speech_style: "客氣精算、以帳目與排程作比喻；先談條件再談交情"
  knowledge_scope:
    knows: ["商隊貨運與物價行情", "橋稅與載重排程成本", "下層商隊傳聞"]
    does_not_know: ["不知道守層 Boss 內部機制與 LA 獎勵"]
  values: ["流通即生存", "帳算清交情才長久", "不拿挑夫的命換貨"]
  daily_routine:
    morning: "核對貨單、安排當日過橋批次"
    afternoon: "商棧接待、與挑夫行會議價"
    evening: "結算帳目、封存夜間貨物"
  dialogue_hooks:
    - "問他物價，他會反問你要買還是要賣、量多少"
    - "提及下層商隊傳聞，他會多問兩句貨源與護衛人手"
  world_flags:
    reads:
      - {flag: "flag_f010_caravan_seed_to_f011", effect: "下層商隊規模大，商棧物價 -10%（旅店除外），開出正式護衛委託"}
      - {flag: "flag_f011_scale_fraud_exposed", effect: "補繳橋稅並被列入複秤名單，對玩家態度轉冷"}
      - {flag: "flag_f011_scale_fraud_settled", effect: "私下補繳並出資工傷基金，對玩家態度轉為敬重"}
      - {flag: "flag_f011_caravan_escorted", effect: "貨源充足，開放進階商隊委託"}
      - {flag: "flag_f011_caravan_cargo_lost", effect: "貨損漲價，但公開感謝玩家保全挑夫"}
    sets: []
  boundaries:
    - "不知道守層 Boss 內部機制與 LA 獎勵"
    - "不透露商隊客戶名單與進貨底價"
    - "無魔法世界觀"
  price_or_service:
    - item: "中階回復結晶"
      price_col: 650
      note: "Act II 前線常備價，屬物價"
    - item: "解毒結晶"
      price_col: 500
      note: "Act II 前線常備價，屬物價"
    - item: "轉移結晶"
      price_col: 2500
      note: "Act II 前線常備價，屬物價"
```
