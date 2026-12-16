---
quest_id: "quest-f005-side-beneath-the-monolith"
floor: 5
strata_act: 1
title_zh: "石碑之下"
title_en: "Beneath the Monolith"
quest_type: "支線任務 / 隱藏事件"
estimated_duration_min: 60
cross_floor_thread: ""
prerequisites:
  - "已按過登出石碑（flag_f005_monolith_pressed）或與哈根對話過石碑"
  - "建議等級 Lv.16–18（D3–D4 選配）"
world_flags_set:
  - "flag_f005_steel_slab_seen"
  - "flag_f005_monolith_origin_known"
ai_assisted: true
ai_workflow: "層主定『登出石碑為何而立』的情感核心；AI 協助擴寫對話與場景；考據對照 world-charter 與 environment.yaml 鋼鐵可見度"
human_curator: "@Dawnowo1101"
---

# 📜 劇本與任務：石碑之下

> 挖到底，就是出口？挖到底，是一面鉚接的鋼梁。

## 1. 劇情核心與情感張力（Synopsis & Stakes）
哈根的挖掘隊曾相信一個傳聞：只要挖到足夠深，就能抵達這個世界的盡頭——也許也是出口。他們沒有找到出口，找到的是整面鉚接的鋼梁。石碑是他們面對那面鋼梁之後，決定笑一笑的方式。玩家要親眼看一次，並決定把這件事帶回去給哈根，還是讓它留在坑底。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）
- **觸發**：與歐拉夫談到石碑由來，或哈根提到『D4 的鋼梁』。
- **感官聯動**：D4 空氣溫熱潮濕，繩梯在黑暗中吱嘎作響；鋼梁表面的鉚釘排列整齊，帶有金屬寒意；你呼出的氣在冷鋼上凝成一小片霧。

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）
- **第一幕：下坑**
  與哈根的隊員一起下到 D3，再獨自（或組隊）前往 D4 的鋼梁露頭點。D4 的怪物倍率 ×2.6，菁英率 35%；建議用面罩並避開噪音。
- **第二幕：鋼梁**
  玩家看見整面鉚接鋼梁——寬得看不到邊，上面刻有早期挖掘隊的粉筆痕：『到了。』『不是這裡。』『我想回家。』
  - **分支 A（把粉筆痕抄下來帶回）**：回報給哈根，他沉默很久，說『謝謝，不用告訴別人』。
  - **分支 B（在鋼梁旁留下一行字）**：寫在岩壁上，成為新的粉筆痕；歐拉夫在申請簿上多一個記號。
  - **分支 C（什麼都不做，安靜離開）**：不寫入額外情節，但會寫入 `flag_f005_steel_slab_seen`；哈根在你回來時問『看到了？』你點頭，他只說『挖下去就知道了。』
- **第三幕：石碑旁**
  歐拉夫與哈根在石碑旁碰杯。你可以選擇加入，也可以只是路過。

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）
- **寫入狀態旗標**：
  - `flag_f005_steel_slab_seen`：看過鋼梁；稱號『見過底的人』（純稱號）。
  - `flag_f005_monolith_origin_known`：知道石碑由來；歐拉夫更新申請簿記號。
- **合規獎勵**：稀有遺物一件（可換 Col，不影響戰力）、EXP 約 4,000。
- **通往更高層的伏筆**：鋼梁刻痕中有幾行不屬於任何已知玩家的字跡——留給後續層主決定是否補完。
