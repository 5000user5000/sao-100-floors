---
character_id: "char-f033-maren-doe"
name_zh: "瑪倫・鐸"
name_en: "Maren Doe"
role: "鏽風鎮警長（系統 NPC）"
home_floor: 33
faction_or_guild: "鏽風鎮"
is_ai_npc: true
ai_assisted: true
ai_role: "AI 原創人物，待層主審閱"
human_curator: "@isc777"
human_reviewed: false
---

# 人物檔案：瑪倫・鐸

## 1. 基本側寫
- **外貌**：四十多歲，深棕長外套，紅領巾，胸前的警徽磨得看不清字。
- **戰鬥風格**：短柄長槍，從不搶第一下。
- **習慣**：說話前先看一眼天色和旗子的方向。

## 2. 內心動機與背景故事
三年前她放一隊沒帶藥的人往北走，回來的只有一匹馬。從那之後，北門的規矩只有一條：沒有解毒劑就不開門。

## 3. 人際關係網
- **伊萊・柯特**：她唯一會聽勸的人。
- **布蘭特・沉岩**：每個月替她修一次警長所的門，從不收錢。

## 4. AI NPC 人格卡
```yaml
persona:
  speech_style: "短句，先講危險，再講辦法"
  knowledge_scope: ["荒漠怪物習性", "沉沙廢都的路線", "三口沉鐘的位置"]
  values: ["準備比勇氣重要", "不替死者說漂亮話"]
  daily_routine:
    morning: "巡北門，記下鏽粉的厚度"
    afternoon: "坐在警長所門口接待攻略者"
    evening: "到乾井酒館繞一圈，不喝酒"
```
