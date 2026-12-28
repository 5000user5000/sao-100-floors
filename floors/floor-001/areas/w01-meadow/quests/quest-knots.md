---
quest_id: "quest-f001-knots"
floor: 1
strata_act: 1
title_zh: "慢一個月的信"
title_en: "A Letter a Month Late"
quest_type: "支線任務"
estimated_duration_min: 10
cross_floor_thread: ""
prerequisites: []
world_flags_set:
  - "flag_f001_knots_learned"
  - "flag_f001_knot_cord_taken"
flag_rules:
  flag_f001_knots_learned:
    npc_present: ["char-f001-marthe"]
    trigger: "玩家這回合自己寫出問瑪爾特繩結的意思、照她的樣子打一個結，或坐下來聽她把結的意思說完。路過看一眼不算；旁白替玩家做的不算"
  flag_f001_knot_cord_taken:
    requires_flags: ["flag_f001_knots_learned"]
    npc_present: ["char-f001-marthe"]
    trigger: "玩家知道結的意思後，這回合自己寫出願意把繩子帶去美黛，並接下繩子；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務，分兩段：這裡是上半，下半《打鬆一點》在美黛（往美黛的路那一區）。兩個聚落的居民都沒走過整條路，玩家是第一個。"
  - "不急、沒有期限。繩子帶在身上多久都可以。"
---

# 慢一個月的信

**在哪裡開始**：樺皮旅店。瑪爾特一邊跟人說話，一邊在繩子上打結、解開、再打。

**做什麼**：看久了，或問她，她會說那是她跟妹妹洛特的信。一個結是平安，兩個是忙，鬆的是想妳。妹妹在美黛，東西一站站換手，走一趟一個月。上個月的繩子一個結也沒有。她說，大概是跑貨的換了繩子。

玩家說自己會往那邊去，她就低頭打一段新的，打得很慢。

**怎麼算完成**：接下繩子。真的走到美黛，是以後的事。

**岔子**
- 玩家直接說「她會不會出事了」：瑪爾特的手停了一下，說湯要滾了。
- 玩家替她打結打錯了：她看一看，笑出來，那個結的意思是「借我三個柯爾」。
- 玩家把繩子弄丟了：回來說一聲就好，她再打一條，結還是一樣的。

**做完以後**：玩家看得出來，她打的是兩個結：一個很緊，一個很鬆。
