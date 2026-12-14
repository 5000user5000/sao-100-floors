---
quest_id: "quest-f020-apprentice-error"
floor: 20
strata_act: 2
title_zh: "學徒的誤差"
title_en: "The Apprentice's Error"
quest_type: "支線任務"
estimated_duration_min: 60
cross_floor_thread: ""
prerequisites:
  - "與測繪學徒莉塔·汀對話（子午營；建議先完成主線第一幕「對錶」）"
  - "建議等級 Lv.32–35"
world_flags_set:
  - "flag_f020_drift_thermal_correction_known"
  - "flag_f020_apprentice_error_resolved"
ai_assisted: true
ai_workflow: "多代理編劇室：人類層主定情感核心；編劇代理寫三時段實測狀態機；考據代理核對漂移/熱膨脹物理自洽與 v0.1 定稿；NPC 壓力測試代理檢查莉塔/賽拉斯動機；五感潤色代理對齊 environment.yaml 三時段色溫與溫度"
human_curator: "@SYZBZ"
---

# 📜 劇本與任務：學徒的誤差

> 學徒算出的數字和師父差了四十秒。她不敢說，怕自己錯；更怕的是，自己沒錯。

## 1. 劇情核心與情感張力（Synopsis & Stakes）

測繪學徒莉塔·汀偷偷用自己的方法重算了石門窗口的漂移量，結果與師父賽拉斯的紀錄差了四十秒。她不敢當面質疑——賽拉斯記錄影線三十年，權威不容挑戰，且她清楚那組數字牽著師父半輩子的等待。玩家受託在晨影、正午、昏影三個時段各到一處刻痕點實測影線位置，驗證誰的數字對。資訊差反轉在於：兩個人都對。漂移量本身隨時段變化，賽拉斯的紀錄缺了正午熱膨脹的修正項——石材與鋼柱在正午受熱膨脹，影線的實際位置比純幾何推算偏移，誤差累積成那四十秒。情感代價不在「誰算錯」，而在莉塔必須決定：把真相告訴師父，等於告訴他等待的對象從一開始就偏移了；不說，她就得看著攻略組用錯的數字去搶窗口。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）

- **觸發**：子午營，莉塔在觀測台下攔住玩家，聲音壓得很低，測影尺在手裡轉個不停。她先問玩家主線對錶時「有沒有覺得影子比時刻表快一點」——玩家若已完成主線第一幕，這句話會勾起實測記憶；若未完成，她改口請玩家「幫我量三個點，就當練習」。
- **感官開場（聯動 `environment.yaml`）**：任務橫跨三個時段，感官本身就是證據鏈——晨影（3400–4300K，19–24°C）影線銳利、石面冰涼，實測與賽拉斯紀錄完全吻合；正午（5600–5900K，31–36°C）向陽石面燙腳、空氣熱擾動，影尖位置開始偏離紀錄，熱壓累積逼玩家速戰速決；昏影（2700–3400K，24–29°C）長影向東，偏移量達到完整的四十秒，石鐘敲三聲時莉塔的臉色比色溫還難看。玩家用身體量完這條證據鏈，不需要任何人講解熱膨脹。
- **物理前提**：熱脹冷縮是本層機關的共同原理（溫差石板、維修夾層皆然），修正項的存在與全層物理自洽，無魔法、無「系統出錯」的廉價解釋。

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）

### 第一幕：四十秒

莉塔攤開兩份紀錄：師父的、她的，差四十秒。她說明不敢質疑的理由，也明說自己的私心——她想證明「等影子對齊」建立在錯誤數據上，好讓師父早點放下。玩家在此可追問她的動機，她不迴避：「我嘴上嫌他固執，帳篷搭得離觀測台最近。你說我到底想怎樣？」NPC 動機在此立住：她要的不是贏師父，是把師父從等待裡撈出來。

### 第二幕：三時段實測（解謎探索）

玩家依序前往三處刻痕點實測，每處都是一道讀影小謎題，難度與時段壓力疊加：

- **晨影點（石陣西側刻痕）**：長影向西，影線清晰。謎題是基礎判讀——在影尖壓上刻痕的時刻記錄讀數。結果與賽拉斯紀錄吻合，莉塔鬆一口氣，又立刻皺眉：「晨影對，不代表全天對。」
- **正午點（影鐘廣場校準線）**：短影、眩光、熱壓快速累積（強光區每 10 秒 +1 層）。謎題是頂著熱壓完成精確讀數，或先找陰影等熱壓消退再量——等，影子就走過了刻痕。實測開始偏離紀錄，偏移量約二十秒。
- **昏影點（校準石門方向觀測點）**：長影向東，逐影狼在影線邊緣巡獵，實測要邊讀影邊戒備。偏移量達到完整四十秒，與莉塔的演算吻合。
- **錯過時段**：任一時段未完成實測，任務進入等待狀態，下一個循環的同一時段再量；已完成時段的數據保留。代價只有時間——但玩家若同時在推進主線，等待會與石門窗口排程互相擠壓，這正是本支線與主線的節奏張力。

### 第三幕：攤牌的選擇

三份數據齊備，真相成立：漂移量隨時段變化，缺的是正午熱膨脹修正項。莉塔面臨選擇，玩家可影響但不能代決：

- **分支 A（陪她當面說）**：玩家陪莉塔去找賽拉斯，把三份實測攤在觀測台上。賽拉斯先看晨影數據（吻合），再看正午（沉默），最後看昏影，問了一句：「……量了幾個循環？」莉塔說三個時段各一次、她自己先量過兩輪。老人摘下單片遮光鏡擦了擦，沒說原諒或不原諒，只說：「把修正項寫進時刻表。署名寫兩個人的。」此分支直接解鎖主線分支 B「勸他放下」的對話選項，且賽拉斯態度最軟化。
- **分支 B（先寫進時刻表，不點名）**：莉塔把修正項以「觀測補遺」形式匿名寫進公會時刻表，賽拉斯遲早會看到，但不必當面承受。代價：主線分支 B 仍解鎖，但賽拉斯在主線對話中會先問玩家「補遺是誰寫的」，玩家需決定是否說出莉塔；說出則回到分支 A 的攤牌場面（延遲版），不說則賽拉斯自己查出來——他查得出來，字跡瞞不過三十年的師父。設計上 B 不是逃避的免費選項，只是把攤牌延後並加利息。
- **分支 C（暫時不說）**：玩家建議先瞞著。莉塔拒絕——她的動機從第一幕就立住了，她要撈師父出來，不是陪他等。任務不失敗，但莉塔會自己去說，玩家只能跟上，回到分支 A 且失去「陪她」的態度加成。此分支存在的意義是讓玩家看見 NPC 有自己的意志，不是任務發布機。

### 狀態機規格（State Machine）

```yaml
quest_state_machine:
  quest_id: "quest-f020-apprentice-error"
  initial_state: "S0_available"
  variables:
    measured_morning: false
    measured_noon: false
    measured_evening: false
    drift_offset_sec: 0        # 正午約20，昏影累積至40
  states:
    - id: "S0_available"
      note: "莉塔在觀測台下攔人，聲音壓低"
    - id: "S1_confession"
      note: "攤開兩份紀錄，差四十秒；動機揭露"
    - id: "S2_measure_morning"
      requires_phase: "morning_shadow"
      note: "石陣西側刻痕實測，結果與賽拉斯紀錄吻合"
    - id: "S3_measure_noon"
      requires_phase: "noon_glare"
      note: "影鐘廣場校準線實測，熱壓快速累積，偏移約20秒"
      sensory_hooks: ["5600-5900K", "熱壓每10秒+1層"]
    - id: "S4_measure_evening"
      requires_phase: "evening_shadow"
      note: "石門方向觀測點實測，逐影狼巡獵，偏移累積至40秒"
    - id: "S5_wait_phase"
      note: "錯過時段的等待狀態，已測數據保留"
    - id: "S6_truth"
      note: "真相成立：漂移隨時段變化，缺正午熱膨脹修正項"
      set_flag: "flag_f020_drift_thermal_correction_known"
    - id: "S7A_tell_together"
      note: "陪莉塔當面攤牌"
    - id: "S7B_anonymous_addendum"
      note: "匿名寫入時刻表補遺，攤牌延後"
    - id: "S8_resolved"
      note: "修正項寫入時刻表，解鎖主線分支B"
      set_flag: "flag_f020_apprentice_error_resolved"
  transitions:
    - {from: "S0_available", to: "S1_confession", when: "與莉塔對話並接受委託"}
    - {from: "S1_confession", to: "S2_measure_morning", when: "進入晨影時段"}
    - {from: "S1_confession", to: "S5_wait_phase", when: "當前非晨影時段"}
    - {from: "S2_measure_morning", to: "S3_measure_noon", when: "晨影實測完成且進入正午", set: "measured_morning = true"}
    - {from: "S3_measure_noon", to: "S4_measure_evening", when: "正午實測完成且進入昏影", set: "measured_noon = true, drift_offset_sec = 20"}
    - {from: "S4_measure_evening", to: "S6_truth", when: "昏影實測完成", set: "measured_evening = true, drift_offset_sec = 40"}
    - {from: "S2_measure_morning", to: "S5_wait_phase", when: "晨影結束未完成實測"}
    - {from: "S3_measure_noon", to: "S5_wait_phase", when: "正午結束未完成實測"}
    - {from: "S4_measure_evening", to: "S5_wait_phase", when: "昏影結束未完成實測"}
    - {from: "S5_wait_phase", to: "S2_measure_morning", when: "下一晨影且 measured_morning == false"}
    - {from: "S5_wait_phase", to: "S3_measure_noon", when: "下一正午且 measured_morning && !measured_noon"}
    - {from: "S5_wait_phase", to: "S4_measure_evening", when: "下一昏影且 measured_noon && !measured_evening"}
    - {from: "S6_truth", to: "S7A_tell_together", when: "選擇陪她當面說"}
    - {from: "S6_truth", to: "S7B_anonymous_addendum", when: "選擇匿名補遺"}
    - {from: "S6_truth", to: "S7A_tell_together", when: "選擇暫時不說：莉塔拒絕並自己去說，玩家跟上（無態度加成）"}
    - {from: "S7A_tell_together", to: "S8_resolved", when: "賽拉斯接受修正項，時刻表雙署名"}
    - {from: "S7B_anonymous_addendum", to: "S8_resolved", when: "補遺寫入時刻表；主線對話將觸發延遲攤牌"}
  failure_rules:
    - "無永久失敗；錯過時段只付時間，已測數據不遺失"
    - "實測讀數錯誤可重測同一時段，不消耗道具"
```

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）

- **寫入狀態旗標**：
  - `flag_f020_drift_thermal_correction_known: true`——玩家與莉塔掌握熱膨脹修正項；測影透鏡（見獎勵）的窗口估計精度提升。
  - `flag_f020_apprentice_error_resolved: true`——解鎖主線《影子走完最後一寸》分支 B「勸賽拉斯放下」；測繪公會時刻表更新為含修正項版本，子午營 NPC 對話出現「四十秒」這個全營都知道但沒人明說的數字。
- **合規獎勵**：4,000 Col、測影透鏡（道具，可查看當前時段剩餘時間與下一石門窗口的估計時刻；估計值含誤差，精確判斷仍靠玩家讀影——它給的是估計，不是答案）。無裝備獎勵，不觸碰 Act II 鍛造階梯。
- **連動小節：《曬不乾的信》**——本任務完成後，莉塔會隨口提到料理人瑪蒂「每天正午在曬排屋頂晾醃菜，晾了三十年」，作為獨立支線 `quest-undried-letter.md` 的引導鉤子；兩任務無硬性前置關係，順序可互換，諾艾爾情報漲/降價的抵銷邏輯在該任務內結算。
- **跨層伏筆**：熱膨脹修正項是「建造者留下的校準紀錄不完整」的證據之一，與晷針維修夾層的校準刻痕互相呼應；更高樓層若出現同型機關，可沿用「紀錄缺修正項」的母題，由該層層主決定是否接力。
