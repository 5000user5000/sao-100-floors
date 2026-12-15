---
quest_id: "quest-f011-main-load-and-passage"
floor: 11
strata_act: 2
title_zh: "承重與通行"
title_en: "Load and Passage (Main Campaign)"
quest_type: "主線戰役"
estimated_duration_min: 150
cross_floor_thread: "讀取 flag_f010_caravan_seed_to_f011 作為商隊規模加成（非門票）；測繪種子留給上層，不替第 12 層定稿"
prerequisites:
- "抵達塔夫特轉移門廣場"
- "建議等級 Lv.21–24；Boss 戰攻略隊 24–42 人（推薦 30 人）"
- "flag_f010_caravan_seed_to_f011 為加成條件，非必要門票；無此旗標主線完整成立"
world_flags_set:
- "flag_f011_main_weighing_learned"
- "flag_f011_main_bridge_inspected"
- "flag_f011_main_tax_compromise"
- "flag_f011_main_porters_charter"
- "flag_f011_main_forced_toll"
- "flag_f011_bridge_reopened"
ai_assisted: true
ai_role: "AI 依認領 issue #132 與 Act II 規範原創設計主線三幕，原創逐檔標註；待人類審閱，送交社群審核（🔵社群校對期）"
ai_workflow: "層主定主題「承重與通行」；AI 以秤重檢修教學、橋稅談判三分支、Boss 場地修正串聯三幕並對照 NARRATIVE_CRAFT_STANDARD 自檢；待人類審閱，送交社群審核"
human_curator: "@james941022"
---

# 📜 劇本與任務：承重與通行（主線戰役）

> 橋不會自己站著，總要有人替所有人扛——而扛的人，正在罷工。

## 1. 劇情核心與情感張力

攻略組抵達塔夫特時，鋼鐵橋谷的三段吊橋因橋稅爭議停擺：橋稅所要對過橋貨物加徵「載重稅」，挑夫行會認為稅金從未用在檢修上而集體罷工，商隊的貨堆在橋頭台地進退不得。主線三幕依序教學本層核心規則（秤重與載重）、讓玩家在橋稅談判中選擇「誰來扛這份重量」——談判讓利、親手勞務、或武力強行開橋，三條路各有代價、沒有免費的最優解——最後登塔挑戰守橋巨獸鐵索巨猿・磐負，把通行權真正奪回來。情感核心是 Act II 開幕的轉折：前十層問的是「怎麼活下去」，這一層開始問「誰替所有人扛」。

考據標註：原著錨點只有「第 11 層主城塔夫特」；橋稅、挑夫行會、載重規則與全部 NPC 皆為【本計畫原創】。下層只以一句傳聞提及（「聽說竹海那邊有商隊要北上」），第 10 層 NPC 不登場；本層亦不替第 12 層定義任何內容，測繪師學徒林繪只留種子。

## 2. 觸發條件與感官開場

- **觸發**：踏出塔夫特轉移門廣場，橋頭台地的秤重所鐘聲與挑夫行會方向的爭吵聲同時入耳；與橋監嚴九章、挑夫頭阿蠻、商隊代理人蘇衡任一對話後正式開啟主線。反序觸發（先去橋稅所、挑夫行會或直奔橋頭）皆有對應路徑，見狀態機，不鎖死、不跳過教學旗標。
- **感官開場**：正午 5600K 冷白日光打在橋索與鉚釘上（鋼鐵可見度約 20%，Act II 起始），天穹 390 m 高處是鋼鐵穹頂的淡影；空氣裡是鐵鏽、熱瀝青與挑夫汗巾的氣味，腳下台地石板被貨箱壓出淺痕，遠處三段吊橋的鋼索在峽谷風裡低鳴——風只作背景氛圍，不參與載重與傾角判定。
- **sensory_hooks**（聯動 `environment.yaml` 欄位）：
- 橋頭台地段聯動 `lighting.sunlight_kelvin_noon: 5600` 與 `lighting.steel_castle_visibility`（約 20%），橋索反光與鉚釘高光隨正午光向移動。
- 秤重所／橋稅所段聯動 `sensory_details.olfactory_scents`（鐵鏽、墨水、貨箱木香）與 `sensory_details.soundscape_layers`（秤桿咔噠、算盤聲、行會爭吵聲逐層浮現）。
- 三段吊橋檢修段聯動 `climate.wind` 與 `sensory_details.soundscape_layers`（索鳴音高隨載重張力變化，是載重規則的聽覺教學），以及 `sensory_details.tactile_surfaces`（橋板震動與檢修棧道鐵格柵的腳感）。
- 峽谷段聯動 `mist_system.visibility_m` 與 `climate.weather_cycle`，霧起時遠塔段橋塔只剩索影。
- 塔頂 Boss 段聯動 `sensory_details.soundscape_layers`（索鳴與傾角刻度盤咔噠聲）與 `lighting.sky_dome_ceiling_height_m: 390`。

## 3. 分幕與分支

### 第一幕：秤重與檢修（教學幕）

攻略組在秤重所向橋監嚴九章學習本層載重規則：每橋段承重上限（近橋段 4,000 kg／中索段 2,500 kg／遠塔段 1,800 kg，含玩家＋裝備＋貨物）、單段同側站位超過上限 60% 觸發傾斜警告（傾角 3°→6°→9°，9° 滑落判定）、貨物重量計入背包負重、檢修棧道單人通行且承重 300 kg。玩家親手秤一批商隊貨物並分段配載，完成寫入 `flag_f011_main_weighing_learned`。隨後沿檢修棧道逐段檢查三段吊橋的鋼索與配重井（鉚工師傅鐵花在鉚工坊提供檢修工具與一小筆下層進口的竹鋼維護材），完成寫入 `flag_f011_main_bridge_inspected`；檢修結論是橋本身還能用，缺的是願意維護它的人——這句話把第二幕的罷工從「鬧事」翻轉成「誰在扛」的問題。

兩項教學可反序完成：先上橋檢修的玩家會在中索段被傾斜警告攔下、被迫先學會看索鳴與刻度，檢修完成後回秤重所補秤重教學；先談判現場圍觀的玩家可先開啟第二幕對話，但談判結案前必須補齊 `flag_f011_main_weighing_learned` 與 `flag_f011_main_bridge_inspected` 兩旗標（嚴九章以「不懂秤的人沒資格談稅」擋下結案），不鎖死、只要求補課。

**跨層加成（非門票）**：若已寫入 `flag_f010_caravan_seed_to_f011`，抵達的商隊規模較大，蘇衡的貨量與談判籌碼較足，開啟護衛委託（支線《過橋的貨》大商隊版），且塔夫特物價 -10%（旅店不參與折扣，維持 180／220）；若無此旗標，預設為小商隊、高物價，支線為小商隊版，主線三幕與三分支完整成立，加成只影響規模與價格，不影響能否通行。

### 第二幕：橋稅與罷工（談判幕，三分支互斥）

橋稅所宣布加徵載重稅，挑夫行會罷工封橋，商隊貨物滯留。玩家須在三條解法中擇一結案，三分支互斥、解法多樣（情報／談判、生活技／勞務、武力），每條都有明確代價，沒有嚴格超集的免費最優解：

- **分支 A（情報／談判：稅制妥協）**：蒐集橋稅所歷年稅金流向與檢修支出帳目（蘇衡的商棧帳冊、秤重所的過橋紀錄、林繪的測繪圖可互相印證），在談判桌上促成「稅金專款專用於檢修、挑夫工資入帳」的妥協。寫入 `flag_f011_main_tax_compromise`（與分支 B、C 互斥）。
- **代價**：商隊讓利支付首期檢修基金，塔夫特物價僅小幅回落（無旗標加成時甚至高於戰前）；挑夫工資未全額補足，阿蠻的信任只到「公事公辦」，挑夫行會的勞務服務維持原價；談判耗時最長（需跑完三處帳目蒐集）。
- **收益**：橋稅所提供首輪傾角預報，Boss 戰場地常態＋首輪傾角升檔提前 3 秒預告（見 boss.md 第 2 節場地修正）；三方關係皆不破裂，後續委託全開。
- **分支 B（生活技／勞務：挑夫章程）**：不談稅，親手扛——玩家以生活技與勞務替挑夫行會完成滯留貨物的分段配載與三段吊橋的加固檢修（秤重、配載、鉚接、拉索，依生活技熟練度分工），換取行會簽署章程復工，並預先加固塔頂平台主索。寫入 `flag_f011_main_porters_charter`（與分支 A、C 互斥）。
- **代價**：耗時與裝備耐久消耗最重（檢修勞務磨損工具與防具耐久）；橋稅未動，商隊照付全額稅金，物價不降、蘇衡的護衛委託報酬不加碼；橋稅所對玩家冷淡，稅所相關委託關閉。
- **收益**：挑夫預先加固使 Boss 戰首輪傾斜上限降一檔（首輪最高 6°、不觸發滑落判定）；阿蠻與挑夫行會信任最高，勞務與配載服務折扣。
- **分支 C（武力：強行徵收開橋）**：以攻略組武力接管橋頭、強行徵收並開橋通車，罷工挑夫被驅離、橋稅所被迫配合。寫入 `flag_f011_main_forced_toll`（與分支 A、B 互斥）。
- **代價**：無人維護與加固，Boss 戰開場傾角直接 +3°（進場即警告檔）；阿蠻與挑夫行會敵對，勞務服務關閉、塔夫特物價上漲；蘇衡雖能立刻出貨，但商隊對攻略組的評價轉為畏懼，後續護衛委託報酬打折。
- **收益**：最快——不耗談判與勞務時間，商隊即刻通行，橋稅收入直接充作攻略組補給（一次性補給包）。

三分支對照：A 保關係與情報、付金錢與時間；B 保 Boss 戰地形與行會信任、付勞務與耐久；C 保速度與即時補給、付地形劣勢與人心。任一分支都不能同時拿到另一分支的收益，不存在免費最優解。

### 第三幕：塔頂承重（Boss 幕）

橋面通行恢復後，橋塔內部垂直迷宮（鉚釘柱層→配重井層→塔頂平台）開啟，攻略隊登塔挑戰守橋巨獸鐵索巨猿・磐負（機制、技能表與三分支場地修正詳見 [`../boss.md`](../boss.md)）：分散站位穩橋、配重井機關抵銷傾角、Switch 窗口集火，Phase 3 斷索前搖 1.2 秒雙提示。嚴九章、阿蠻、蘇衡等塔夫特居民只知「塔頂有守橋巨獸」的傳聞層級，不知 Boss 內部機制與 LA 掉落，戰前對話只給氛圍與立場，不給攻略。擊敗磐負後寫入 `flag_f011_bridge_reopened`，三段吊橋全線重開、通往上層的階梯開啟；林繪在橋頭測繪台完成本層測繪圖，留作給上層的種子，不定義第 12 層內容。

```yaml
quest_state_machine:
  quest_id: "quest-f011-main-load-and-passage"
  initial_state: "S0_arrival"
  states:
    - {id: "S0_arrival", note: "抵達塔夫特轉移門廣場"}
    - {id: "S1_weighing", note: "秤重教學：載重規則與分段配載"}
    - {id: "S1_inspection", note: "橋段檢修：三段吊橋鋼索與配重井"}
    - {id: "S1_taught", note: "秤重與檢修皆完成，可談判結案"}
    - {id: "S2_negotiation", note: "橋稅與罷工談判（可先開啟對話，結案需 S1_taught）"}
    - {id: "S2A_tax_compromise", note: "分支A 情報/談判：稅制妥協"}
    - {id: "S2B_porters_charter", note: "分支B 生活技/勞務：挑夫章程"}
    - {id: "S2C_forced_toll", note: "分支C 武力：強行徵收開橋"}
    - {id: "S3_tower_boss", note: "橋塔迷宮與塔頂 Boss 戰"}
    - {id: "S4_reopened", note: "橋全線重開，第 11 層攻略完成"}
  transitions:
    - {from: "S0_arrival", to: "S1_weighing", when: "與嚴九章對話開啟主線（正序）"}
    - {from: "S0_arrival", to: "S1_inspection", when: "反序：先直奔橋頭檢修棧道（傾斜警告攔截後學看索鳴）"}
    - {from: "S0_arrival", to: "S2_negotiation", when: "反序：先去橋稅所或挑夫行會圍觀罷工（僅開啟對話，不可結案）"}
    - {from: "S1_weighing", to: "S1_inspection", when: "秤重配載完成，前往橋段檢修", set_flag: "flag_f011_main_weighing_learned"}
    - {from: "S1_inspection", to: "S1_weighing", when: "反序檢修完成後回秤重所補課", set_flag: "flag_f011_main_bridge_inspected"}
    - {from: "S1_inspection", to: "S1_taught", when: "已學秤重（flag_f011_main_weighing_learned）且檢修完成", set_flag: "flag_f011_main_bridge_inspected"}
    - {from: "S1_weighing", to: "S1_taught", when: "反序已檢修（flag_f011_main_bridge_inspected）且補課完成", set_flag: "flag_f011_main_weighing_learned"}
    - {from: "S2_negotiation", to: "S1_weighing", when: "談判結案被擋：未懂秤，先補秤重教學"}
    - {from: "S2_negotiation", to: "S1_inspection", when: "談判結案被擋：未檢修，先補橋段檢修"}
    - {from: "S1_taught", to: "S2_negotiation", when: "秤重與檢修皆完成，正式談判"}
    - {from: "S2_negotiation", to: "S2A_tax_compromise", when: "分支A：帳目蒐集齊全，談成稅制妥協", set_flag: "flag_f011_main_tax_compromise"}
    - {from: "S2_negotiation", to: "S2B_porters_charter", when: "分支B：勞務加固完成，簽署挑夫章程", set_flag: "flag_f011_main_porters_charter"}
    - {from: "S2_negotiation", to: "S2C_forced_toll", when: "分支C：武力接管橋頭，強行徵收開橋", set_flag: "flag_f011_main_forced_toll"}
    - {from: "S2A_tax_compromise", to: "S3_tower_boss", when: "橋面通行恢復，登橋塔（場地常態＋首輪傾角預報）"}
    - {from: "S2B_porters_charter", to: "S3_tower_boss", when: "橋面通行恢復，登橋塔（挑夫預先加固，首輪傾斜上限降一檔）"}
    - {from: "S2C_forced_toll", to: "S3_tower_boss", when: "強行開橋後登橋塔（無加固，開場傾角 +3°）"}
    - {from: "S3_tower_boss", to: "S4_reopened", when: "擊敗鐵索巨猿・磐負", set_flag: "flag_f011_bridge_reopened"}
  failure_rules:
    - "反序觸發只要求補齊教學旗標，不鎖死主線；三分支互斥，結案後不可改選"
    - "檢修滑落與談判蒐集失敗只消耗補給與時間；Boss 戰滅團依全塔通則處理，分支場地修正保留"
    - "flag_f010_caravan_seed_to_f011 為加成非門票：無旗標時小商隊高物價版完整成立"
```

## 4. 世界狀態、獎勵與伏筆

- **旗標影響**：`flag_f011_main_weighing_learned` 解鎖秤重所配載輔助（橋段載重即時顯示）；`flag_f011_main_bridge_inspected` 使檢修棧道常駐開放、峽谷底採集路線標記；三分支旗標（`flag_f011_main_tax_compromise`／`flag_f011_main_porters_charter`／`flag_f011_main_forced_toll`，互斥）分別決定 Boss 戰場地修正（首輪傾角預報／首輪傾斜上限降一檔／開場傾角 +3°，見 boss.md 第 2 節）、塔夫特物價與 NPC 服務開關；`flag_f011_bridge_reopened` 使三段吊橋全線重開、商隊恢復通行、通往上層的階梯開啟，塔夫特轉為 Act II 前線補給主城。
- **合規獎勵**：主線完成額外獎勵為**每位完成者各得 EXP 4,000、Col 1,200**（個人獎勵、非總池、組隊不瓜分；EXP 約 Lv.22 升級經驗 36,531 的 11%）。Boss 掉落與 LA 見 [`../boss.md`](../boss.md) 第 5 節（EXP 總池 360,000／Col 總池 60,000 依參戰貢獻分配，30 人平均每人 EXP 12,000、Col 2,000；LA 另 +15% 與專屬掉落「磐負的配重心」）。主線個人獎勵與 Boss 平均份額合計約 EXP 16,000，約單級 44%，不超過 progression curve 紅線。
- **伏筆**：林繪的本層測繪圖與商隊去向留作跨層種子，不替第 12 層定稿；橋稅制度的後續（專款專用是否落實／章程是否被推翻／強行徵收的反彈）依分支旗標保留，供上層或回訪事件讀取，本檔不預先定義。
