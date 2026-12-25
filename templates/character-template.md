---
character_id: "char-example-001"
name_zh: "角色中文名"
name_en: "Character Name"
role: "攻略組前衛 / 武器鍛造師 / 情報商 / 城鎮 NPC"
home_floor: 1
faction_or_guild: "所屬公會或無所屬獨行玩家"
is_ai_npc: false # true 代表系統原住民 NPC，false 代表被困玩家（原創同人角色）
ai_assisted: false
---

# 🧑‍🎨 人物檔案：角色名稱

## 1. 基本側寫
- **年齡 / 外貌特徵**：
- **常用武器與戰鬥/生活風格**：
- **口頭禪與行為習慣**：

## 2. 內心動機與背景故事
在艾恩葛朗特這個可能失去生命的鋼鐵之城裡，他／她最在意什麼？害怕什麼？為什麼做出現在的選擇？

## 3. 人際關係網
- 盟友、宿敵、師徒或交易對象

## 4. AI NPC 人格卡（若為互動 NPC，供未來對話/模擬引擎使用）
```yaml
persona:
  speech_style: "簡短冷靜、愛用鍛造術語比喻人生"
  knowledge_scope: ["第 1～5 層礦石行情", "單手劍耐久度保養"]
  does_not_know: ["守層 Boss 的招式", "第 6 層以上長什麼樣子"] # 必填：他不知道的事。沒寫，他就會什麼都答
  values: ["重視工匠尊嚴", "厭惡浪費好鋼材的莽夫"]
  daily_routine:
    morning: "點燃熔爐並採購木炭"
    afternoon: "接待玩家修補武器與打造訂單"
    evening: "到街角酒館喝一杯蘋果酒並聽前線情報"
```
