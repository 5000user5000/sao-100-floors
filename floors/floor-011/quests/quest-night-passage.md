---
quest_id: "quest-f011-night-passage"
floor: 11
strata_act: 2
title_zh: "夜橋通行證"
title_en: "The Night Passage Permit"
quest_type: "支線任務 / 守夜與追緝"
estimated_duration_min: 45
cross_floor_thread: "無跨層長線；本層夜間橋面管制的支線，結果影響夜橋通行權"
prerequisites:
  - "抵達塔夫特並於入夜後前往遠塔段橋頭小屋"
  - "建議等級 Lv.21–24"
world_flags_set:
  - "flag_f011_night_passage_earned"
  - "flag_f011_night_smuggler_caught"
ai_assisted: true
ai_role: "AI 依認領承諾（issue #132）擴寫劇本與狀態機，原創逐檔標註；待人類審閱，送交社群審核（🔵社群校對期）"
ai_workflow: "層主定主題與分支方向；AI 擴寫三幕/分支/狀態機並對照 NARRATIVE_CRAFT_STANDARD 自檢旗標一致性；待人類審閱，送交社群審核"
human_curator: "@james941022"
---

# 📜 劇本與任務：夜橋通行證

> 老錨說，橋在夜裡是另一座橋。白天扛貨，夜裡扛秘密。

## 1. 劇情核心與情感張力

入夜後橋面封閉，只有持夜橋通行證者可通行——夜間能見度低、峽谷風強，載重判讀全靠守更夫老錨的經驗。玩家因故需夜間過橋（送信、送藥或趕路，依接取對話選擇），老錨不發證，只說「陪我守一夜，橋認了你，證自然是你的」。守夜中玩家發現有人利用夜色私運未秤重貨物過橋逃避橋稅與載重管制——私運者正是看準老錨年邁、巡查有固定空檔。玩家要在「完成守夜取得通行證」與「追緝私運者」之間抉擇，兩者無法兼得：追出去，守夜崗位空了；守到底，私運者就走脫了。

## 2. 觸發條件與感官開場

- **觸發**：入夜後到遠塔段橋頭小屋向老錨申請夜間通行；或白天先在秤重所聽嚴九章提及夜間管制、或在旅店「懸橋亭」聽聞夜橋傳聞後，入夜再前往（反序觸發，見狀態機）。
- **感官開場**：夜橋只有索上的風鳴與老錨的梆子聲，橋頭燈火在峽谷霧氣裡暈成一團；鋼板在夜裡涼得透鞋底，遠處塔夫特的燈火像另一岸的星。
- **sensory_hooks**（聯動 `environment.yaml`）：夜橋段聯動 `lighting.night_ambient_source`（橋頭燈火與城鎮燈火）、`climate.wind`（夜間峽谷風速與索鳴）、`sensory_details.soundscape_layers` 梆子與索鳴聲、`sensory_details.tactile_surfaces` 夜涼鋼板項；小屋段聯動 `sensory_details.olfactory_scents` 煤油燈與粗茶項。

## 3. 分幕與分支

### 第一幕：守一夜

老錨教玩家夜間判讀：聽索鳴辨風速、看燈火晃動辨橋面是否有人、摸鋼板震動辨載重方向。玩家完成三輪巡查（近橋段、中索段、遠塔段各一輪），期間處理小事件：迷路的旅人、被風吹落的貨牌、魔物在橋下盤旋的聲響（不戰鬥，以燈火與梆子聲驅離）。老錨談起他守橋的年歲與「橋認人」的規矩——通行證不是紙，是橋與守橋人對你的信任。

### 第二幕：夜裡的影子

第三輪巡查時，玩家發現中索段燈火異常晃動：有人正推著未秤重的貨車摸黑過橋，貨物以油布遮蓋，重量不明——夜間私運一旦超載，傾斜警告的判讀比白天困難得多。老錨的梆子聲從遠塔段傳來：他那邊也聽見了動靜，但他守著崗位不能離開。私運者察覺被發現，開始加速往近橋段逃。玩家必須立刻抉擇（限時抉擇，逾時預設守崗）：

### 第三幕：守崗或追緝（二分支互斥，各有代價）

- **分支 A（守崗到底，取得通行證）**：玩家守住崗位、敲梆示警並封閉遠塔段閘門，私運者棄車逃入夜色（貨車被扣下，貨物補秤補稅），但人走脫了。老錨認可玩家「先扛住自己的那一段」，發給夜橋通行證，此後玩家可夜間通行橋面並接取夜間委託。代價：私運者未落網，嚴九章對此頗有微詞，私運路線僅被堵住一條；玩家當夜的過橋目的延至天明前才達成。寫入 `flag_f011_night_passage_earned`。
- **分支 B（離崗追緝，逮住私運者）**：玩家追上私運者，在近橋段將其截停（可選擇武力制伏、或以載重警告話術逼停、或先卸貨再談判——多解；戰鬥若發生，私運者為玩家等級相近的被困玩家型對手，不致死，落敗則其走脫並轉入分支 A 的守崗結算但不發證，需重新守夜）。私運者落網，私運網絡被供出，橋稅所加強夜間巡查。代價：守夜崗位空缺期間遠塔段發生小事故（貨牌散落、燈火熄滅一盞），老錨認為玩家「橋還沒認你，你先離了崗」，不發通行證——玩家須日後重新守夜（日常委託）才能取得。寫入 `flag_f011_night_smuggler_caught`。

兩分支皆阻止當夜私運貨物過橋，差異在代價的承擔者：守崗保住信任與通行權、放走私運者；追緝除掉私運網絡、失去當夜的通行證與老錨的認可。無免費最優解。

```yaml
quest_state_machine:
  quest_id: "quest-f011-night-passage"
  initial_state: "S0_available"
  states:
    - {id: "S0_available", note: "入夜後向老錨申請通行"}
    - {id: "S0b_heard_rumor", note: "反序觸發：白天先聽聞夜間管制或夜橋傳聞"}
    - {id: "S1_night_watch", note: "三輪巡查與夜間判讀學習"}
    - {id: "S2_smuggler_spotted", note: "發現私運貨車，限時抉擇"}
    - {id: "S3A_hold_post", note: "守崗示警、扣下貨車"}
    - {id: "S3B_pursue", note: "離崗追緝私運者"}
    - {id: "S4_resolved", note: "依分支寫入旗標"}
  transitions:
    - {from: "S0_available", to: "S1_night_watch", when: "接受老錨守夜條件"}
    - {from: "S0_available", to: "S0b_heard_rumor", when: "白天先聽聞傳聞"}
    - {from: "S0b_heard_rumor", to: "S1_night_watch", when: "入夜持傳聞前往小屋，跳過申請演出"}
    - {from: "S1_night_watch", to: "S2_smuggler_spotted", when: "第三輪巡查發現私運貨車"}
    - {from: "S2_smuggler_spotted", to: "S3A_hold_post", when: "選擇守崗或抉擇逾時"}
    - {from: "S2_smuggler_spotted", to: "S3B_pursue", when: "選擇離崗追緝"}
    - {from: "S3A_hold_post", to: "S4_resolved", when: "天明交班、老錨發證", set_flag: "flag_f011_night_passage_earned"}
    - {from: "S3B_pursue", to: "S4_resolved", when: "私運者落網並供出網絡", set_flag: "flag_f011_night_smuggler_caught"}
    - {from: "S3B_pursue", to: "S1_night_watch", when: "追緝落敗、私運者走脫，須重新守夜且不寫入旗標"}
  failure_rules:
    - "追緝戰落敗不致死，私運者走脫，任務回到守夜階段重來，不寫入任何旗標"
    - "巡查小事件處理失當僅影響老錨評價對話，不阻斷任務"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：`flag_f011_night_passage_earned` 解鎖夜間橋面通行與夜間委託、老錨對話新增守橋往事；`flag_f011_night_smuggler_caught` 使夜間巡查加強、嚴九章態度上升、老錨新增「重新守夜」日常委託以補取得通行證。兩旗標互斥，僅寫入其一。
- **合規獎勵（每位完成玩家各得，個人獎勵、非隊伍總額，組隊不瓜分）**：EXP 5,200（約 Lv.22 升級經驗 36,531 的 14.2%）、Col 1,300。分支 A 另得夜橋通行證（功能道具）；分支 B 另得橋稅所緝私獎金憑證（紀念道具，Col 已計入上述獎勵，不重複發放）。
- **伏筆**：私運網絡與支線《秤上的手》的逃稅手法同源，暗示橋稅制度的壓力是全層共同課題；兩支線旗標互不覆寫，可任意順序完成。
