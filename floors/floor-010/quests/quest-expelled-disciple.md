---
quest_id: "quest-f010-expelled-disciple"
floor: 10
strata_act: 1
title_zh: "道場破門弟子"
title_en: "The Expelled Disciple"
quest_type: "支線任務 / 人物與抉擇"
estimated_duration_min: 45
cross_floor_thread: "青葉上層客串種子（非正式長線，不替上層定稿）"
prerequisites:
  - "抵達竹取町；與師範對話或先於聽風崖遇見青葉，兩種順序皆可觸發"
  - "建議等級 Lv.17–20"
world_flags_set:
  - "flag_f010_disciple_reconciled"
  - "flag_f010_disciple_departed"
  - "flag_f010_sword_grave_known"
ai_assisted: true
ai_role: "AI 依認領承諾（issue #72）擴寫劇本與狀態機，原創逐檔標註；待人類審閱，送交社群審核（🔵社群校對期）"
ai_workflow: "層主定主題與分支方向；AI 擴寫三幕/分支/狀態機並對照 NARRATIVE_CRAFT_STANDARD 自檢旗標一致性；待人類審閱，送交社群審核"
human_curator: "@james941022"
---

# 📜 劇本與任務：道場破門弟子

> 【本計畫原創】師範逐他出門那天，只說了一句話：「你的劍太急。」（此為系統預設的城鎮歷史背景，非開服後時間）三年後，他在竹海邊的無名劍塚前，替一個素未謀面的人守墓。

## 1. 劇情核心與情感張力

神無月道場的大弟子青葉（原創 NPC）因在切磋中傷人被逐出道場，此後住在竹海東側聽風崖的無名劍塚旁，以護送採集者出入竹林維生。師範宗一郎表面絕口不提他，實際上每逢月初都派人送米到崖邊——送米的人從不露面。玩家要在兩人之間傳話，並決定這段師徒關係以何種方式收尾：和解、訣別，或維持現狀的沉默。核心問題與 Boss 戰同構：急於求成的一劍，會傷到自己想保護的人。

## 2. 觸發條件與感官開場

- **觸發**：道場演武場觀摩切磋後與師範對話，他問玩家「剛才那一劍，你看見什麼」；或先在聽風崖遇見青葉再回道場，兩種順序對話不同。
- **感官開場**：道場的木劍聲規律如鐘，師範的喝聲短促；聽風崖只有風與竹葉，劍塚前一碗清水與一束野花，清水每日更換——有人天天來。
- **sensory_hooks**（聯動 `environment.yaml`）：`soundscape_layers.midground_events` 道場木劍聲（第一幕）→ `climate.wind.gust_character` 竹葉聲浪（第二幕聽風崖）；劍塚清水對應 `sensory_details.olfactory_scents` 竹海潮味。
- **公平伏筆台詞**：師範在第一幕以泛用劍理提醒「急著出劍的人，先把自己的破綻遞給對手」——這是道場劍理與町內傳說層級的暗示，不指名守層 Boss、更不透露看破範圍；玩家在 Boss 戰後回想才會對上，呼應 boss.md 情報差殺機第三層伏筆。

## 3. 分幕與分支

### 第一幕：太急的劍

師範講述逐出經過：青葉天賦最高，卻在切磋中收不住劍，傷了師弟。師範說「逐他不是罰他，是救他」。玩家可追問送米之事，師範否認，但耳根發紅（NPC 表演細節）。

### 第二幕：劍塚前的人

玩家穿越近郊竹林抵達聽風崖，青葉正在教採集者辨竹節刻痕。他坦承傷人是自己的錯，但拒絕回道場：「回去，就是承認我只需要被原諒。」劍塚是他逐出後在竹海救人時沒能救下的一名採集者（系統預設背景人物）——他守的不是墓，是自己的那一劍。

- **分支 A（傳話和解）**：玩家分別取得兩人的真心話（需完成對話檢定：先聽完青葉的故事再回道場），安排兩人在劍塚前見面。師範不收他回道場，而是請他擔任「竹海嚮導」的正式職位——破門弟子成為町的守護者。寫入 `flag_f010_disciple_reconciled`。
- **分支 B（尊重訣別）**：玩家替青葉把他的木劍送回道場，劍上刻著「不急」二字。師範收下木劍掛在演武場，青葉離開竹取町前往上層。寫入 `flag_f010_disciple_departed`，道場演武場多一把木劍的場景變化。
- **分支 C（維持沉默）**：玩家什麼都不傳，只替師範把這次的米送到崖邊，並在劍塚前放下清水。兩人的關係不變，但玩家成為少數知道送米真相的人（阿千代早已知情、從不說破）。寫入 `flag_f010_sword_grave_known`，後續茶屋情報解鎖隱藏對話。

### 第三幕：收劍

依分支不同，結語分別落在道場的新匾、演武場的木劍、或劍塚前多出來的一碗清水。共通點：沒有人說「原諒」這個詞。

```yaml
quest_state_machine:
  quest_id: "quest-f010-expelled-disciple"
  initial_state: "S0_available"
  states:
    - {id: "S0_available", note: "道場或聽風崖接取"}
    - {id: "S1_master_story", note: "聽師範講述逐出經過"}
    - {id: "S2_disciple_story", note: "聽風崖與青葉對話"}
    - {id: "S3A_reconcile", note: "安排劍塚前見面"}
    - {id: "S3B_farewell", note: "送回木劍"}
    - {id: "S3C_silence", note: "送米與清水"}
    - {id: "S4_resolved", note: "依分支寫入旗標"}
  transitions:
    - {from: "S0_available", to: "S1_master_story", when: "先與師範對話"}
    - {from: "S0_available", to: "S2_disciple_story", when: "先於聽風崖遇見青葉（反序觸發）"}
    - {from: "S2_disciple_story", to: "S1_master_story", when: "反序時回道場聽師範講述", guard: "尚未聽過師範版本"}
    - {from: "S1_master_story", to: "S2_disciple_story", when: "抵達聽風崖"}
    - {from: "S2_disciple_story", to: "S3A_reconcile", when: "取得雙方真心話"}
    - {from: "S2_disciple_story", to: "S3B_farewell", when: "接受送劍委託"}
    - {from: "S2_disciple_story", to: "S3C_silence", when: "選擇不傳話"}
    - {from: "S3A_reconcile", to: "S4_resolved", when: "見面完成", set_flag: "flag_f010_disciple_reconciled"}
    - {from: "S3B_farewell", to: "S4_resolved", when: "木劍送達", set_flag: "flag_f010_disciple_departed"}
    - {from: "S3C_silence", to: "S4_resolved", when: "清水放下", set_flag: "flag_f010_sword_grave_known"}
  failure_rules:
    - "對話選錯不鎖死任務，代價為多跑一趟竹海；青葉不會因玩家選擇而死亡"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：reconciled 使竹海嚮導服務解鎖（竹海迷宮導航輔助）；departed 使道場演武場場景變化、師範對話更新；sword_grave_known 解鎖茶屋隱藏情報。
- **合規獎勵（每位完成玩家各得，個人獎勵、非隊伍總額，組隊不瓜分）**：1,200 Col、EXP 4,500（約 Lv.19 升級經驗 27,853 的 16%）、竹鋼錠 ×1、道場木劍（練習用道具，Act I 標準內；裝備槽 `main_hand`；規格 weight_kg 0.5、durability_max 200、不可強化故無強化側重，鍛造師銘刻「神無月道場」；重心偏向後重（近柄），揮動靈活、收招快，體感為竹木溫潤不震手，專為練習收劍而非殺傷）。
- **伏筆**：青葉若離開竹取町，可作為上層客串 NPC 的種子；不替上層定稿。
