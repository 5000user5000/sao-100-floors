---
quest_id: "quest-f011-cable-inspection"
floor: 11
strata_act: 2
title_zh: "鋼索的聲音"
title_en: "The Sound of the Steel Cables"
quest_type: "支線任務 / 檢修與護衛"
estimated_duration_min: 50
cross_floor_thread: "無跨層長線；本層吊橋檢修的支線，結果影響中索段通行狀態"
prerequisites:
  - "抵達塔夫特並進入鉚工坊"
  - "建議等級 Lv.21–24"
  - "建議已理解載重規則（檢修棧道單人通行、承重 300kg）"
world_flags_set:
  - "flag_f011_cable_repaired"
  - "flag_f011_cable_patchwork"
ai_assisted: true
ai_role: "AI 依認領承諾（issue #132）擴寫劇本與狀態機，原創逐檔標註；待人類審閱，送交社群審核（🔵社群校對期）"
ai_workflow: "層主定主題與分支方向；AI 擴寫三幕/分支/狀態機並對照 NARRATIVE_CRAFT_STANDARD 自檢旗標一致性；待人類審閱，送交社群審核"
human_curator: "@james941022"
---

# 📜 劇本與任務：鋼索的聲音

> 鐵花說，橋每天都在唱歌。音準對了，是風；音準偏了，是索在求救。

## 1. 劇情核心與情感張力

鉚工師傅鐵花每天清晨以敲擊聽音檢查橋索，今早中索段的一根主索回音「悶了半個音」。橋監嚴九章要求先有證據再封橋——封橋一天，塔夫特的貨運就停一天；挑夫頭阿蠻則說挑夫的腳比耳朵先知道，近來中索段的晃動確實變了。玩家要陪鐵花上檢修棧道查明索況，並在「徹底換索」與「夾板補強」之間抉擇：前者安全但封橋耗材，後者快速但把風險留給未來。

## 2. 觸發條件與感官開場

- **觸發**：清晨在鉚工坊聽見鐵花敲擊樣索比對音高；或先在橋頭聽阿蠻談中索段晃動、或在測繪台看林繪的橋面傾角紀錄後，再到鉚工坊接取（反序觸發，見狀態機）。
- **感官開場**：鉚工坊裡是焦炭與淬火油的氣味，鐵花的敲擊聲清亮規律；走到橋頭，峽谷風把鋼索的低鳴送上來，腳下鋼板傳來細微的震動。
- **sensory_hooks**（聯動 `environment.yaml`）：鉚工坊段聯動 `sensory_details.olfactory_scents` 焦炭與淬火油項、`sensory_details.soundscape_layers` 敲擊聽音聲；棧道段聯動 `climate.wind`（峽谷風速影響索鳴音高與棧道穩定）、`sensory_details.tactile_surfaces` 鋼索與棧道鋼板項、`lighting.sunlight_kelvin_noon`（5600K，正午光下鏽斑與斷絲最易辨識）。

## 3. 分幕與分支

### 第一幕：悶了半個音

鐵花示範聽音法：完好的索回音清亮，內部斷絲的索聲音發悶。玩家在近橋段練習敲擊三根索分辨音高（聽覺小遊戲，失敗可重試，鐵花會以視覺化的振動波形輔助，不以聽力為唯一門檻）。嚴九章批准檢修棧道的通行許可，條件是查明前不封橋、不驚動商隊。

### 第二幕：棧道之上

檢修棧道單人通行、承重 300kg（含玩家與裝備），玩家與鐵花一前一後、間隔一段棧道前進至中索段。中途遭遇峽谷棲息的飛行魔物騷擾（圈外戰鬥；棧道狹窄，劍技硬直期間有墜落風險，硬直下限 0.4s 不變），可選擇擊退、或以道具／聲響驅趕、或等待魔物離去（耗時但省補給）——多解。抵達異常索段後查明：主索內部有數股鋼絲鏽蝕斷裂，源於多年峽谷濕氣與一處排水不良的索夾。鐵花判斷：不處理，載重上限須下修；處理方式有二。

### 第三幕：換索或補強（二分支互斥，各有代價）

- **分支 A（徹底換索）**：封閉中索段半日，換上新索段（需峽谷精鋼原礦或高碳鋼材，玩家可至峽谷底採集、向商棧購買，或以生活技能協助鍛打索夾）。代價：封橋期間貨運改走檢修棧道分批運送，塔夫特物價短期微漲；玩家須護衛施工中的鐵花抵禦魔物一波，並承擔材料成本或採集時間。完成後中索段恢復常態載重上限 2,500kg。寫入 `flag_f011_cable_repaired`。
- **分支 B（夾板補強）**：以鉚接夾板包覆斷絲處、重新張拉，當日即可完工、不封橋。代價：補強段成為長期監測點，中索段同側站位觸發傾斜警告的門檻維持但警告提前一檔（傾角提示更早出現）；鐵花明言這是「把帳記在未來頭上」，此後她對玩家的對話會定期提醒複檢，且補強夾板需玩家定期（任務後以日常委託形式）回報聽音結果。寫入 `flag_f011_cable_patchwork`。

兩分支皆排除立即危險，差異在代價的時間分布：換索把成本付在今天（封橋、材料、護衛戰），補強把成本攤到未來（監測負擔、提前警告）。無免費最優解。

```yaml
quest_state_machine:
  quest_id: "quest-f011-cable-inspection"
  initial_state: "S0_available"
  states:
    - {id: "S0_available", note: "鉚工坊聽音觸發"}
    - {id: "S0b_heard_rumor", note: "反序觸發：先聽阿蠻談晃動或看林繪傾角紀錄"}
    - {id: "S1_listen_training", note: "近橋段聽音練習"}
    - {id: "S2_walkway", note: "檢修棧道前進與魔物騷擾"}
    - {id: "S3_diagnosed", note: "查明主索斷絲與鏽蝕"}
    - {id: "S4A_replace", note: "封橋換索與護衛施工"}
    - {id: "S4B_patch", note: "夾板補強與重新張拉"}
    - {id: "S5_resolved", note: "依分支寫入旗標"}
  transitions:
    - {from: "S0_available", to: "S1_listen_training", when: "接受鐵花委託"}
    - {from: "S0_available", to: "S0b_heard_rumor", when: "先在橋頭或測繪台得知異常"}
    - {from: "S0b_heard_rumor", to: "S1_listen_training", when: "持線索到鉚工坊接取，聽音練習縮短"}
    - {from: "S1_listen_training", to: "S2_walkway", when: "取得嚴九章棧道許可並出發"}
    - {from: "S2_walkway", to: "S3_diagnosed", when: "抵達異常索段完成檢查"}
    - {from: "S3_diagnosed", to: "S4A_replace", when: "選擇徹底換索"}
    - {from: "S3_diagnosed", to: "S4B_patch", when: "選擇夾板補強"}
    - {from: "S4A_replace", to: "S5_resolved", when: "新索段張拉完成、橋段重開", set_flag: "flag_f011_cable_repaired"}
    - {from: "S4B_patch", to: "S5_resolved", when: "夾板鉚接完成、複檢通過", set_flag: "flag_f011_cable_patchwork"}
  failure_rules:
    - "棧道墜落不致死：安全索將玩家吊回棧道，代價為 HP 損耗與返回上一平台重走該段"
    - "護衛施工戰失敗則施工中止一日，可重新挑戰，不寫入旗標"
    - "聽音練習無失敗結局，輔助波形確保可完成"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：`flag_f011_cable_repaired` 使中索段恢復常態、鐵花開放高碳鋼武器強化諮詢對話；`flag_f011_cable_patchwork` 使中索段傾斜警告提前一檔、鐵花新增定期複檢日常委託。兩旗標互斥，僅寫入其一。
- **合規獎勵（每位完成玩家各得，個人獎勵、非隊伍總額，組隊不瓜分）**：EXP 5,600（約 Lv.22 升級經驗 36,531 的 15.3%）、Col 1,500。分支 A 另得鉚工坊材料折扣；分支 B 另得聽音錘（紀念道具，無戰鬥數值）。
- **伏筆**：索夾排水不良的鏽蝕暗示橋塔內部維護同樣積欠，與主線橋塔迷宮的檢修主題相呼應；本支線不預設主線進度。
