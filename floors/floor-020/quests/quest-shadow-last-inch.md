---
quest_id: "quest-f020-shadow-last-inch"
floor: 20
strata_act: 2
title_zh: "影子走完最後一寸"
title_en: "The Shadow's Last Inch"
quest_type: "主線戰役"
estimated_duration_min: 90
cross_floor_thread: "雲帆商隊（水晶砂貿易與情報價格，僅建議接力點）"
prerequisites:
  - "抵達第 20 層並與子午營或測繪公會分會任一 NPC 對話"
  - "建議等級 Lv.32–35"
world_flags_set:
  - "flag_f020_calibration_data_obtained"
  - "flag_f020_silas_alignment_witnessed"
  - "flag_f020_silas_let_go"
  - "flag_f020_gate_first_opened"
ai_assisted: true
ai_workflow: "多代理編劇室：人類層主定情感核心（等待與錯過）與解謎取向；編劇代理寫狀態機與分支；考據代理核對 STRATA_BIBLE Act II、progression-curve 與 v0.1 定稿數值；NPC 壓力測試代理檢查賽拉斯/莉塔動機；五感潤色代理對齊 environment.yaml 光照循環與熱壓參數"
human_curator: "@SYZBZ"
---

# 📜 劇本與任務：影子走完最後一寸

> 攻略組進不了迷宮塔，不是因為打不過守衛怪，是因為門只認時間——而守著那組時間的人，等了半輩子。

## 1. 劇情核心與情感張力（Synopsis & Stakes）

校準石門每個 120 分鐘循環只在昏影時段開啟約 6 分鐘，且影線覆蓋三道刻痕槽的精確時刻每循環漂移數十秒。沒有即時校準數據，隊伍只能在門前乾等，錯過就再等兩小時。數據在首席測繪師賽拉斯·墨恩手裡——但他記錄影線三十年，等的是鋼柱的影子精確壓上影鐘廣場最長校準線的那一刻，那是他與已故搭檔約定「影子對齊就一起退休」的日子；漂移誤差讓那一刻每年都差一點。玩家要的數據，正是他不肯輕易交出的那組數字。資訊差在於：賽拉斯不是藏私，他是怕交出數據後，自己就沒有理由再等下去了。兩種解法都能拿到數據，代價不同——幫他算出對齊的循環，要耗掉一個石門窗口；勸他放下，要先完成學徒莉塔的支線《學徒的誤差》，讓他知道自己的紀錄缺了正午熱膨脹修正項，等待的對象從一開始就偏移了四十秒。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）

- **觸發**：玩家首次進入子午營或影鐘鎮測繪公會分會，聽見攻略組的情報員在告示板前爭執「窗口又漂了」；或直接與賽拉斯對話，他會先問玩家：「你看得懂影子嗎？看不懂的人，我給你數字也沒用。」
- **感官開場（聯動 `environment.yaml`）**：建議在晨影時段觸發——長影向西、影線銳利（色溫 3400–4300K，19–24°C），觀測台的測影儀棘輪聲與角度儀刻度在涼空氣裡格外清楚；賽拉斯的單片遮光鏡反射著低角度暖光。石鐘敲一聲，代表晨影開始。若玩家在正午觸發，賽拉斯躲在帳篷裡整理數據，只肯隔著帆布說話，熱浪（31–36°C）與蟲鳴把對話壓得很短——設計上鼓勵玩家挑時段來，但不鎖死進度。
- **教學承諾**：本任務不給玩家「任務道具鑰匙」，只教讀影。所有機關均為溫差石板（影線覆蓋→表面驟冷收縮→卡榫退開）、光學投影與建築配重，無魔法。

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）

### 第一幕：對錶（學會讀影子）

賽拉斯不直接給數據，先考玩家：在子午營觀測台旁的三處刻痕點，依當前時段判斷影尖將在幾分鐘後壓上哪一道刻痕。答錯不失敗，莉塔會在旁邊用測影尺示範一次——她操作儀器的速度比師父快，這個細節是後段支線的伏筆。通過後賽拉斯交出本循環漂移量測值的「粗值」，並明說：「精確值要等我把那一刻算完。」玩家在此學會用影向、影長與石鐘聲反推時段剩餘量。

### 第二幕：賽拉斯的條件（分支抉擇）

玩家提出需要精確校準數據趕石門窗口。賽拉斯沉默後給出兩個選項，選項的可用性由旗標決定：

- **分支 A（幫他算出對齊的循環）**：玩家陪賽拉斯完成一次完整循環的觀測與演算，親眼見證鋼柱影子壓上廣場最長校準線。代價：演算與見證佔用當下這個循環，石門窗口隨之錯過，隊伍必須等下一個循環才能推進「搶時」階段——時間就是代價，沒有捷徑。收穫：賽拉斯心願得償，交出最精確的校準數據（窗口估計誤差 ±5 秒），並在見證後宣布退休，子午營的日常觀測改由莉塔主持。
- **分支 B（勸他放下）**：僅在 `flag_f020_apprentice_error_resolved: true` 時解鎖。玩家把莉塔的實測結果攤開：漂移量隨時段變化，賽拉斯的紀錄缺了正午熱膨脹修正項，他等的那一刻其實四十秒前就發生過了——不是影子遲到，是他的錶慢了。賽拉斯的反應不是崩潰，是長時間的沉默，然後把單片遮光鏡摘下來擦了擦：「……她算得比我準。」代價：玩家必須先完成學徒支線（跨三個時段實測），且賽拉斯交出的數據精度略遜分支 A（誤差 ±15 秒），「校準」階段的容錯較小。收穫：不耗窗口，本循環即可搶時；賽拉斯不退休，改為與莉塔共同署名發布新的影線時刻表。
- **未解鎖 B 時硬勸**：賽拉斯拒絕，對話回到分支 A 或暫時離開。系統不懲罰，但 NPC 態度旗標記錄玩家曾試圖跳過他的等待，之後購買影線時刻表（500 Col／循環）時他會多說一句：「年輕人，影子不會因為你趕時間就走快一點。」

### 第三幕：搶時（沿影線推進）

取得校準數據後，玩家要在昏影時段（長影向東，色溫 2700–3400K）從子午營或影鐘鎮推進到東側 3.1 km 的校準石門。路線二選一，途中可切換：

- **陰影走廊（繞路）**：沿巨石長影走，熱壓不累積，但影線邊緣是逐影狼（Lv.33–34）的獵道，遭遇戰機率高；耗時較長，窗口餘裕被吃掉。
- **開闊地抄近路**：切過正午餘熱未散的草原，路程短，但熱壓依 `environment.yaml` 累積（昏影開闊地每 30 秒 +1 層，上限 5 層；3 層起索敵距離 -20%），且曬背未退的日照巨蜥可能擋路。
- 遲到不是任務失敗：錯過窗口則進入等待狀態，下一個循環的昏影重新搶時；但賽拉斯的數據只對「本循環」精確，跨循環後漂移再累積，窗口估計誤差擴大，玩家可回子午營重新對錶（免費，但要跑一趟）。

### 第四幕：校準（守住三道刻痕槽）

抵達石門後進入約 6 分鐘的窗口事件：東側巨石的長影緩慢掃過門面，三道刻痕槽依序被影線覆蓋，溫差石板逐格驟冷收縮、卡榫退開。干擾源是校準守衛獸（Lv.35 菁英）與被光影驚動的小型怪物——牠們不是被命令守門，是領地行為加上背甲溫差石板碎片對影線的本能反應，會擋在刻痕槽前遮住影線。玩家分工：守槽者確保影線不被遮擋（遮擋超過 20 秒，該槽卡榫回彈，需等影線重新覆蓋）、輸出者驅趕或擊退守衛獸、報時者盯影尖位置喊節奏。影線走完最後一寸、三槽全開，配重機關釋放，石門升起。窗口內未完成則石門保持關閉，進入等待狀態，下循環重試；守衛獸不刷新成更強版本，失敗的代價只有時間與補給。

### 狀態機規格（State Machine）

```yaml
quest_state_machine:
  quest_id: "quest-f020-shadow-last-inch"
  initial_state: "S0_available"
  variables:
    calibration_precision_sec: null   # 分支A: 5 / 分支B: 15
    window_estimate_error_sec: null   # 跨循環未重新對錶時每循環 +10
  states:
    - id: "S0_available"
      on_enter: "子午營/測繪公會告示板爭執事件可觸發"
    - id: "S1_sync_test"
      note: "對錶教學：三處刻痕點判讀影尖；答錯由莉塔示範，不失敗"
    - id: "S2_silas_condition"
      note: "分支抉擇點"
    - id: "S3A_compute_alignment"
      note: "陪賽拉斯觀測演算一完整循環，見證影子壓上校準線"
      cost: "耗掉當下循環的石門窗口"
    - id: "S3B_persuade_let_go"
      requires_flag: "flag_f020_apprentice_error_resolved"
      note: "以熱膨脹修正項證據勸賽拉斯放下"
    - id: "S4_calibration_obtained"
      note: "取得校準數據，等待/進入昏影搶時"
    - id: "S5_rush_east"
      note: "沿影線推進至校準石門（陰影走廊/開闊地可切換）"
      sensory_hooks: ["evening_shadow 色溫 2700-3400K", "熱壓累積規則見 environment.yaml"]
    - id: "S6_gate_calibration"
      note: "6 分鐘窗口事件：守三道刻痕槽，遮擋>20秒卡榫回彈"
    - id: "S7_wait_next_cycle"
      note: "錯過窗口的等待狀態，非失敗"
    - id: "S8_complete"
      note: "石門升起，迷宮塔入口解鎖"
  transitions:
    - {from: "S0_available", to: "S1_sync_test", when: "與賽拉斯對話或觸發告示板事件"}
    - {from: "S1_sync_test", to: "S2_silas_condition", when: "通過判讀（或莉塔示範後通過）"}
    - {from: "S2_silas_condition", to: "S3A_compute_alignment", when: "選擇分支A"}
    - {from: "S2_silas_condition", to: "S3B_persuade_let_go", when: "選擇分支B 且 flag_f020_apprentice_error_resolved == true"}
    - {from: "S2_silas_condition", to: "S2_silas_condition", when: "未解鎖B時硬勸：賽拉斯拒絕，記錄態度旗標"}
    - {from: "S3A_compute_alignment", to: "S4_calibration_obtained", when: "見證對齊完成", set_flag: "flag_f020_silas_alignment_witnessed", set: "calibration_precision_sec = 5"}
    - {from: "S3B_persuade_let_go", to: "S4_calibration_obtained", when: "賽拉斯接受修正項證據", set_flag: "flag_f020_silas_let_go", set: "calibration_precision_sec = 15"}
    - {from: "S4_calibration_obtained", to: "S5_rush_east", when: "進入昏影時段或玩家主動出發", set_flag: "flag_f020_calibration_data_obtained"}
    - {from: "S5_rush_east", to: "S6_gate_calibration", when: "抵達石門且窗口開啟中（約6分鐘）"}
    - {from: "S5_rush_east", to: "S7_wait_next_cycle", when: "抵達時窗口已關閉"}
    - {from: "S6_gate_calibration", to: "S8_complete", when: "三道刻痕槽依序全開", set_flag: "flag_f020_gate_first_opened"}
    - {from: "S6_gate_calibration", to: "S7_wait_next_cycle", when: "窗口結束未全開"}
    - {from: "S7_wait_next_cycle", to: "S5_rush_east", when: "下一循環昏影開始", note: "未重新對錶則 window_estimate_error_sec 每循環 +10"}
    - {from: "S7_wait_next_cycle", to: "S4_calibration_obtained", when: "回子午營重新對錶（免費）", note: "誤差重置為 calibration_precision_sec"}
  failure_rules:
    - "本任務無永久失敗狀態；代價一律以時間、補給與窗口誤差支付"
    - "玩家死亡依全域規則處理，任務狀態保留在當前節點"
```

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）

- **寫入狀態旗標**：
  - `flag_f020_calibration_data_obtained: true`——測繪公會告示板開始張貼玩家所屬攻略組的窗口估計，子午營 NPC 對玩家改稱「讀影的人」。
  - `flag_f020_silas_alignment_witnessed: true`（分支 A）——賽拉斯退休，觀測台主持換成莉塔；影鐘廣場最長校準線旁多一塊他刻的木牌，寫著對齊的循環編號。賽拉斯本人搬到涼排旅店長住，仍可聊天，不再售時刻表。
  - `flag_f020_silas_let_go: true`（分支 B）——賽拉斯與莉塔共同署名的新版影線時刻表上架，含正午熱膨脹修正項；兩人吵架的頻率明顯下降，莉塔的帳篷還是搭在離觀測台最近的位置。
  - `flag_f020_gate_first_opened: true`——迷宮塔入口對全層玩家開放（石門窗口機制保留，後續隊伍仍須挑昏影時段或走維修豎井）；影鐘鎮市集出現「石門窗口倒數」的攤位，賣乾糧與中階回復結晶。
- **合規獎勵**：本任務不給裝備獎勵（避免與 Boss 的 LA「子午線」競爭）。獎勵為校準數據本身、迷宮塔入口解鎖、賽拉斯/莉塔的窗口估計服務（精度依分支 ±5／±15 秒）、以及攻略組聲望。素材與經濟均在 Act II 階梯內（高碳鋼／峽谷精鋼、風蝕精鋼、高空水晶砂）。
- **跨層伏筆（建議接力點，不替他層定稿）**：石門開啟後，水晶砂的跨層運輸量上升，雲帆商隊長線可在此埋一個節點——商隊開始以「窗口時刻表」而非距離計價收購水晶砂，情報價格波動傳到第 22 層碧湖森林的木材市場或第 48–50 層工藝貿易走廊；接力與否由該層層主決定。
