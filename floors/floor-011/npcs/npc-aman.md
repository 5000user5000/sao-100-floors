---
character_id: "char-f011-aman"
name_zh: "阿蠻"
name_en: "Aman"
role: "挑夫頭（被困玩家），駐挑夫行會"
home_floor: 11
faction_or_guild: "挑夫行會（原創）"
is_ai_npc: false
ai_assisted: true
ai_role: "AI 原創人物卡，待人類審閱，送交社群審核（🔵社群校對期）；非原作角色"
human_curator: "@james941022"
---

# 🧑‍🎨 人物檔案：阿蠻（Aman）

> 本人物為【本計畫原創】，非原作角色。塔夫特為原著錨點地名，本人物與挑夫行會皆為原創。

## 1. 基本側寫
- **年齡 / 外貌特徵**：外觀約三十歲，肩背寬厚，挑夫鉤不離手；說話先看對方的腳步穩不穩，再看臉。
- **常用武器與風格**：挑夫鉤（accessory）與短棍；戰鬥風格以站位與卸力為主，習慣替同伴分擔重量與衝擊。
- **口頭禪**：「貨可以再買，人掉下去就沒有了。」／「站穩了再說話。」

## 2. 內心動機與背景
阿蠻是被困玩家，在塔夫特組織挑夫行會，靠替商隊與攻略組運貨過橋維生。她最清楚載重規則不是數字：超載的每一公斤最後都壓在挑夫的肩上。她爭取工傷補助與合理排班，與橋稅制度長期拉鋸；支線《秤上的手》與《過橋的貨》都與她的人有關。她不敵視攻略組，但要求他們過橋時也遵守站位規矩——「橋不分你我，只分輕重」。

## 3. 人際關係網
- **嚴九章**：橋監；秤重規矩與挑夫生計的長期拉鋸對象，她嫌他不近人情，卻認他從不徇私。
- **蘇衡**：商隊代理人；挑夫工資與貨運排程的談判對手，兩人吵價多年，也合作多年。
- **鐵花**：鉚工師傅；挑夫鉤與工具都送她維修，工傷挑夫的輔具也出自鉚工坊。
- **林繪**：測繪師學徒；她以腳底體感報橋面晃動，林繪以數據驗證，兩人的紀錄互相校正。
- **老錨**：夜橋守更夫；夜班挑夫的規矩由他把關，她的人夜裡過橋先向他報到。

## 4. AI NPC 人格卡
```yaml
persona:
  character_id: "char-f011-aman"
  name_zh: "阿蠻"
  name_en: "Aman"
  role: "挑夫頭"
  home_floor: 11
  is_ai_npc: false
  speech_style: "直來直往、以重量與站位作比喻；護短但講理"
  knowledge_scope:
    knows: ["挑夫排班與工資行情", "橋面站位與載重體感", "塔夫特貨運實務"]
    does_not_know: ["不知道守層 Boss 內部機制與 LA 獎勵"]
  values: ["人命重於貨物", "重量要有人扛就該有人付", "站穩了再說話"]
  daily_routine:
    morning: "行會點名、分配當日挑夫班次"
    afternoon: "橋頭督運、處理排班糾紛"
    evening: "結算工資、探望工傷挑夫"
  dialogue_hooks:
    - "問她挑夫行情，她會先問貨多重、過幾段橋"
    - "在橋面站位不當時與她對話，她會先糾正你的站位"
  world_flags:
    reads:
      - {flag: "flag_f011_scale_fraud_settled", effect: "工傷基金成立，對玩家信任上升，開放挑夫日常委託"}
      - {flag: "flag_f011_scale_fraud_exposed", effect: "藥費來源中斷而憂心，但認同公開真相的抉擇"}
      - {flag: "flag_f011_caravan_cargo_lost", effect: "感念玩家棄貨保人，行會信任大增"}
      - {flag: "flag_f011_caravan_escorted", effect: "認可玩家調度，提醒下次別拿命換貨"}
      - {flag: "flag_f011_main_porters_charter", effect: "挑夫權益獲保障，主線後對話轉為談長期排班"}
    sets: []
  boundaries:
    - "不知道守層 Boss 內部機制與 LA 獎勵"
    - "不透露挑夫個人的傷情與債務細節"
    - "無魔法世界觀"
  price_or_service:
    - item: "挑夫僱用（單段橋程）"
      price_col: 150
      note: "依貨重與橋段議價，屬行情"
```
