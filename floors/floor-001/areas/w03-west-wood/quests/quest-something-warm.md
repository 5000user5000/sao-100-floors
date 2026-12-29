---
quest_id: "quest-f001-something-warm"
floor: 1
strata_act: 1
title_zh: "水桶裡放點熱的"
title_en: "Something Warm in the Bucket"
quest_type: "支線任務"
estimated_duration_min: 10
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_bucket_filled"
flag_rules:
  flag_f001_bucket_filled:
    npc_present: ["char-f001-uno"]
    trigger: "玩家這回合自己寫出在水桶裡放了吃的、喝的或別的東西給樹上的宇野。只喊他下來不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務。"
  - "不要讓任務的完成等於他下來。他今天不下來也沒有關係。"
---

# 水桶裡放點熱的

**在哪裡開始**：西林裡第一棵特別大的橡樹。水桶從上面慢慢降下來，停在胸口的高度，裡面是空的。有人在上面說別上來，然後說抱歉。

**做什麼**：放一樣東西進去。麵包、湯、一顆石頭、一句寫下來的話都可以。拉兩下繩子，它就會升上去。

**怎麼算完成**：上面安靜了一陣子，然後開始有人說話，說得很快，像存了很久。

**岔子**
- 玩家想爬上去：第一根樹枝在三公尺高。他說左邊那個瘤可以踩，說完馬上說不要踩。
- 玩家叫他下來：他說好，下禮拜。旁邊的樹幹上刻著一排很短的線，那是他說過幾次下禮拜。
- 玩家放了一個壞掉的東西：他謝謝，過一會兒水桶又降下來，裡面是那個東西，修好了一半。

**做完以後**：水桶降下來，裡面放著一張紙，畫著整座林子，每一條路都是一圈一圈的。最裡面空著一塊，旁邊寫：這裡我看不到。
