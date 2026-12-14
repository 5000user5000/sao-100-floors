---
quest_id: "quest-f010-lost-blade-pattern"
floor: 10
strata_act: 1
title_zh: "鍛冶師的失傳刀紋"
title_en: "The Lost Blade Pattern"
quest_type: "支線任務 / 鍛造與傳承"
estimated_duration_min: 50
cross_floor_thread: "無名鍛造大師的五把試作劍（lore/CROSS_FLOOR_THREADS.md 長線一的氛圍節點，非正式試作劍本體）"
prerequisites:
  - "抵達竹取町鍛冶町並與鍛冶師鐵屋源三對話"
  - "建議等級 Lv.18–21；具備採集或鍛造生活技者有額外解法"
world_flags_set:
  - "flag_f010_blade_pattern_restored"
  - "flag_f010_blade_pattern_sealed"
  - "flag_f010_bamboo_steel_learned"
ai_assisted: true
ai_role: "AI 依認領承諾（issue #72）擴寫劇本與狀態機，原創逐檔標註；待人類審閱，送交社群審核（🔵社群校對期）"
ai_workflow: "層主定主題與分支方向；AI 擴寫三幕/分支/狀態機並對照 NARRATIVE_CRAFT_STANDARD 自檢旗標一致性；待人類審閱，送交社群審核"
human_curator: "@james941022"
---

# 📜 劇本與任務：鍛冶師的失傳刀紋

> 【本計畫原創】源三的師父臨終前燒掉了刀紋拓本，只留一句話：「紋路不在紙上，在竹子的年輪裡。」源三打了二十年鐵（現實經歷與系統預設背景合計），還是沒看懂。

## 1. 劇情核心與情感張力

鍛冶町的竹鋼工法傳到鐵屋源三這一代，缺了最後一道「刀紋」工序：成品耐用卻無紋，賣不上價，也過不了他自己那關。師父燒掉拓本的理由成謎——是怕工法外流，還是刀紋本身有缺陷？玩家要從竹海的老竹、鍛冶町的舊爐與茶屋的傳聞中拼湊真相，並決定復原、封存或改良這道工序。情感核心是手藝人的傳承焦慮：失傳的到底是技術，還是師父沒說出口的那句話。

## 2. 觸發條件與感官開場

- **觸發**：鍛冶町工坊與源三對話，他正在把一把無紋的刀回爐重打——這是他本月回爐的第七把。
- **感官開場**：竹炭火的熱浪、淬火蒸氣的嘶聲、水車的規律吱呀；源三的手背全是舊燙傷，說話時眼睛盯著爐火不看人。
- **sensory_hooks**（聯動 `environment.yaml`）：鍛冶町段聯動 `sensory_details.olfactory_scents` 鍛冶町項（intensity 0.7）與 `soundscape_layers.midground_events` 水車打鐵聲；老竹線索段聯動 `tactile_surfaces` 竹節表面。

## 3. 分幕與分支

### 第一幕：無紋的刀

源三說明竹鋼工法：竹炭滲碳、折疊鍛打、溪水淬火，前三道他都會，唯獨刀紋——師父的刀出爐時刃面有竹節狀紋路，他的刀只有一片死灰。玩家接下調查：老竹、舊爐、傳聞三條線索。

### 第二幕：三條線索

- **老竹**：竹海深處百年老竹的竹節間距與師父刀紋的節距完全吻合——紋路來自淬火時包覆刀身的竹皮纖維。
- **舊爐**：師父舊爐的爐壁夾層藏著半張拓本，邊緣焦黑，上面寫著「紋美而脆，慎用」。
- **傳聞**：茶屋老闆娘阿千代記得，師父晚年只接農具與菜刀的單，不再打武器。

真相：刀紋工序讓刃面美觀卻降低韌性，師父燒掉拓本，是不願自己的刀在戰場上斷給別人看。

- **分支 A（復原並改良）**：玩家與源三以較厚的竹皮與二次回火改良工序，紋路較淡但韌性不減。寫入 `flag_f010_blade_pattern_restored`，鍛冶町開始販售改良竹紋刀（Act I 階梯內），源三的工坊聲望上升。
- **分支 B（封存真相）**：玩家把半張拓本交給源三，由他親手燒掉剩下的半張。工坊改走「無紋實用」路線，價格親民。寫入 `flag_f010_blade_pattern_sealed`，鍛冶町物價小幅下降。
- **分支 C（生活技解法）**：具備鍛造生活技（熟練度 ≥150）並自備竹鋼錠 ×2、粗鐵礦 ×3 的玩家可親自參與試打，學會竹鋼工法（生活技配方，鍛造熟練度門檻 150）。代價：素材全數消耗、試打耗時一個遊戲日，且首把試作品紋路品質隨機（可能需回爐）；成功後寫入 `flag_f010_bamboo_steel_learned` 與 `flag_f010_blade_pattern_restored`，走分支 A 的改良路線。

### 第三幕：爐火邊的話

源三第一次看著爐火說出師父的名字。結語依分支落在新刀的淡紋、燒掉的拓本、或玩家自己打出的第一把竹紋刀。

```yaml
quest_state_machine:
  quest_id: "quest-f010-lost-blade-pattern"
  initial_state: "S0_available"
  states:
    - {id: "S0_available", note: "鍛冶町接取"}
    - {id: "S1_three_clues", note: "老竹／舊爐／傳聞三線索"}
    - {id: "S2_truth", note: "紋美而脆的真相"}
    - {id: "S3A_restore", note: "改良工序"}
    - {id: "S3B_seal", note: "燒掉拓本"}
    - {id: "S3C_forge", note: "玩家親自試打"}
    - {id: "S4_resolved", note: "依分支寫入旗標"}
  transitions:
    - {from: "S0_available", to: "S1_three_clues", when: "接受調查"}
    - {from: "S1_three_clues", to: "S2_truth", when: "三線索齊備"}
    - {from: "S2_truth", to: "S3A_restore", when: "選擇改良"}
    - {from: "S2_truth", to: "S3B_seal", when: "選擇封存"}
    - {from: "S2_truth", to: "S3C_forge", when: "具備鍛造生活技並試打"}
    - {from: "S3A_restore", to: "S4_resolved", when: "改良刀出爐", set_flag: "flag_f010_blade_pattern_restored"}
    - {from: "S3B_seal", to: "S4_resolved", when: "拓本燒毀", set_flag: "flag_f010_blade_pattern_sealed"}
    - {from: "S3C_forge", to: "S4_resolved", when: "試打完成", set_flags: ["flag_f010_bamboo_steel_learned", "flag_f010_blade_pattern_restored"]}
  failure_rules:
    - "線索可任意順序蒐集；竹海老竹處有竹甲武者巡邏，戰敗代價為撤退重來，不鎖死任務"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：restored 使鍛冶町販售改良竹紋刀、源三情報解鎖；sealed 使鍛冶町維護價格下降 10%；bamboo_steel_learned 解鎖生活技配方（竹鋼錠鍛造，Act I 階梯內）。
- **合規獎勵（每位完成玩家各得，個人獎勵、非隊伍總額，組隊不瓜分）**：1,500 Col、EXP 5,000（約 Lv.19 升級經驗 27,853 的 18%）、竹鋼錠 ×2、初級結晶碎片 ×1（Act I 標準內）；改良竹紋刀（單手曲刀／太刀類）售價 1,800 Col（武器價帶 800–2,400 內），裝備槽 `main_hand`，規格 weight_kg 0.9、durability_max 450、強化上限 +8（強化側重：耐久，次為鋒利），鍛造師銘刻「鐵屋源三」；重心偏向前重，劈砍沉穩、連斬需預留收招，體感為竹皮包覆握柄防滑、刃面竹紋在揮斬時帶輕微風聲，韌性改良後震手感低於原工序。
- **伏筆**：竹鋼工法作為通往 Act II 高碳鋼的技術種子；與跨層長線「無名鍛造大師的五把試作劍」僅氛圍呼應，本任務的刀紋不是試作劍銘文，不替長線定稿。
