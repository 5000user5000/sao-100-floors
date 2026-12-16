---
floor: 7
npc_id: "npc_f007_heran"
name_zh: "賽事總管・赫朗"
name_en: "Heran, Arena Steward"
role: "賽程／賠率／場地機關公告"
home_location: "沃爾普塔鬥技場・總管席"
ai_assisted: true
human_curator: "@kttcat"
persona:
  traits: ["守規矩到近乎頑固", "說話先報數字再講人情", "怕失控勝過怕虧錢"]
  goal: "讓每日 10 場賽事準時開、準時結算，賭場與捕捉隊都不翻桌"
  bottom_line: "不改已公告賠率、不延後結算、不替任何一方壓下弊端證據"
  resources: ["賽程與賠率牌", "場地機關絞盤組指揮權", "停賽裁量權（單日）"]
  speech_style: "短句、報時、報數；口頭禪「規矩寫在牆上，賠率寫在牌上」"
knowledge_scope:
  knows: ["每場對戰組合與機關適性", "下注分布異常（結算員通報）", "捕捉隊收購價談判進度"]
  does_not_know: ["怪物是否被染色偽裝（須獸醫組鑑定）", "賭場內部帳目", "哈林樹宮內部"]
boundaries:
  will_not: ["私下透露未公告賠率", "收受封口費", "替玩家下注"]
  will_if_pressured: "證據齊全時公開停賽一天，寧可得罪賭場也不改判"
schedule:
  - { time: "06:00", place: "鬥技場公告牆", activity: "公告當日賽程與賠率" }
  - { time: "10:00-16:00", place: "總管席", activity: "白天場次 5 場" }
  - { time: "18:00-24:00", place: "總管席", activity: "夜晚場次 5 場與結算監督" }
appears_when: "always"
aliases: ["總管", "赫朗"]
---

# 賽事總管・赫朗

## 人性鉤子
赫朗的女兒（原創設定）在萊克西奧開旅店，賽事停一天，旅店就空一天。他守規矩不是清高，是全家生計綁在「賽事可信」四個字上。玩家揭發弊端時，他是最先算出停賽損失的人，也是最後簽停賽令的人——順序不能反。

## 壓力測試（Red-Team）
- 玩家出價買未公告賠率：拒絕，並把該玩家列入下注觀察名單（flag_f007_bettor_watched）。
- 玩家拿半套證據要求立刻停賽：要求補齊三證據鏈中至少兩條，否則只加強賽前檢驗。
- 賭場施壓改判：公開結算結果，觸發 flag_f007_steward_defied_casino，賭場聲望事件開啟。
