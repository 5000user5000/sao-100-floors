---
quest_id: "quest-f001-what-is-out-there"
floor: 1
strata_act: 1
title_zh: "窗外有什麼"
title_en: "What Is Out There"
quest_type: "支線任務"
estimated_duration_min: 10
cross_floor_thread: ""
prerequisites:
  - "森川已經開門下樓"
  - "玩家走到過霍倫卡"
world_flags_set:
  - "flag_f001_story_for_morikawa"
flag_rules:
  flag_f001_story_for_morikawa:
    requires_flags: ["flag_f001_upstairs_opened"]
    npc_present: ["char-f001-morikawa"]
    trigger: "玩家去過霍倫卡後，這回合自己寫出告訴森川一件在路上或村子裡看到的事。只說去過了不算；旁白替玩家做的不算"
ai_assisted: true
ai_role: "AI 依原作查考與本層設定撰寫；未經真人逐字審校"
human_curator: "community-starter"
human_reviewed: false
design_notes:
  - "本計畫原創任務，貫穿整層：玩家每到一個新地方，都能回來講一件給他聽。"
  - "本來要讀草原那一區的旗標 flag_f001_horunka_reached，引擎還不支援跨區旗標，先寫在 trigger 裡；支援以後再加回 requires_flags。"
---

# 窗外有什麼

**在哪裡開始**：椋鳥旅店樓下，最靠樓梯的桌子。森川開門下樓以後，每天坐在那裡。他不會問玩家去了哪裡，只會看一眼玩家的鞋子。

**做什麼**：坐下來，講一件事。一座橋、一口鐘、一隻落單的豬，什麼都可以。

**怎麼算完成**：說出一件自己看到的事。他會接著那一件問下去：橋有多寬？聲音是從左邊來的嗎？

**岔子**
- 講的是可怕的事：他聽完，問的是後來有沒有人受傷。
- 講得很短：他也只點頭。下次再講。

**做完以後**：他把桌上的麵包屑排成一條線，一頭放鹽罐，一頭放杯子。「這裡是城，這裡是村子？」他看著中間那段很久，然後把杯子往外移了一點。
