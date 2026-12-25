---
ai_assisted: true
ai_role: "第 68 層流程、登入、觸控、存檔與守層戰實測，修正結局、獎勵、攻擊前兆和停戰判定"
human_curator: "@5000user5000"
human_reviewed: false
---

# 第 68 層接手進度　2026-12-24

**工作清單第 1–23 項都做過一輪。下一步是真人試玩。** 所有提交都在本機分支 `feat/floor-068-v0.5`，沒有推送。只改第 68 層的兩個目錄。

## 2026-12-25 發布前修整

進場後先用共用存檔恢復已完成的機關與守層戰，再建立場景。共用存檔可恢復旗標，本機的背包、銘牌、補劍、火盆位置仍屬於本輪快照。確認重玩會重置本輪，保留全塔通關、首次結局及獎勵。鍵盤以 C 吃餅，F、Q 保留。雙鐘和進入灰幕仍用 E。

- 本層回歸可用 `node --test docs/demos/floor-068/prototype.test.mjs floors/floor-068/*.test.mjs`。瀏覽器沿用下方的本機服務及 Playwright 設定。新增 `node floors/floor-068/release.browser.mjs`，驗登入取消、焦點、只剩共用存檔後在火旁休息。使用獨立合成紀錄，略過大部分繪製。
- 用 `node floors/floor-068/session.browser.mjs --sparse` 及加上 `--retry` 的版本驗結算。開發入口的 `play.mjs morning --sparse --step` 預置前置進度，沒有驗真人平衡。
- 世界包從倉庫根目錄執行 `python3 systems/cardinal/convert_floors.py --only floor-068 --out "$(mktemp -d)/pack"`。源頭是 README 的 22 個地點、六張 NPC 卡和三條支線。單層入口尚未嵌入 The Seed 的網站。
- 舊井街及育幼庭重測數字見[畫面抽測](v06-render-check.md)，素材來源複查見[清冊](assets.md)。

## 待真人處理

1. **真人試玩。** 迷路、伏擊是否公平、守層戰難度都沒有真人紀錄。砸杖與鐘波曾在約 0.23 秒內連扣 54 HP，優先看這一段。
2. **實機幀率。** 繪製次數與三角面已達 E02 上限內，但只在軟體渲染量過。桌機與手機都要重測。
3. **素材權利。** 第 90 層道具、第 15 層貼圖與四張 `fortress_*` 貼圖查不到逐檔出處。清單見 [assets.md](./assets.md)。
4. **爐後的孩子**造型比其他人物簡單，請確認是否合用。
5. **本層以外的檔案**未改，只提建議。根目錄 README（中、英、日）與 `floors/INDEX.md` 對本層仍寫 v0.2。

## 第 15–23 項　2026-12-24

- **第 15 項，上鎖的箱子。** 接共用 `puzzles` 的撬鎖。成功才領取，重讀不能重領。另修觸控版剛開啟的面板被同一次點擊關閉。
- **第 16、18 項，補景與畫面。** 加入爐後的孩子與廣場的小木鞋，補亮暗處，屋簷下的木桶不再積雪。舊井街的藍色塊查明是截圖鏡頭切進牆內，不是破圖。
- **第 17 項。** 橋上十一尊石像有積灰，活的那尊沒有。
- **效能。** 石牆、家具陰影與人群各自合併繪製，遠處、倒影與陰影改用輕量模型。數字見[畫面抽測](./v06-render-check.md)。載入時主執行緒多約 0.45–0.6 秒。
- **第 19 項，測試。** `prototype.test.mjs` 依 v0.6 改寫為 28 條，檔頭列出移除的舊測試與理由。改寫時發現一個真缺陷：從屋脊街摔進下方巷子會活著，卻沒有路出來。已補上鐵梯與提燈，並用按鍵爬出來驗證。
- **第 20 項，規格文件。** README、地圖、環境、聲音與開發計畫改為 v0.6，新增霍倫、行商與提歐的人物卡。`map.test.mjs` 會核對地圖座標與存檔旗標。
- **第 21 項，清理。** 刪除十個沒有任何檔案載入的舊模組。`encounter.js` 與 `hound.js` 因生物庫登記指向它們而保留。
- **第 22 項，登記與授權。** 見 [assets.md](./assets.md)。`shroud.js`、`small.js`、`puppet.js`、`cast.js`、`foes.js`、`kinds.js`、`mourner.js` 的 ACL 個別檢查都退出 2，工具未列為候選。

- **樓主試走發現的卡死。** 白塔頂螺旋梯口靠左走，頭會卡進上層樓板，之後哪個方向都動不了。原因是 `walk.js` 踏上一階時只查舊高度的頭頂空間。現在改查新高度，摔落後嵌在牆裡也會移到最近的空位。用玩家的身體尺寸試走全城，同一組參數下卡死由 124 處降到 0，21 萬次一般步行與舊版 99.95% 相同。另修兩處回不來的地方：塔基外緣與巷底的高差從 0.6 m 降到 0.54 m，鉛頂走道北端的欄杆開了缺口。八處扶壁肩台仍只能跳下去重生。
- **樓主第二輪試走的修正。** 鉛頂走道旁的隱形長牆改成只擋敵人（`foes: true`），玩家可以隨處走回走道。整道拿掉時弓手會退上瓦片，北線 0/5；改後新舊版各跑八次都是 4/8。宿館：儲藏室門口的護牆板斷開，石階側面填實，二樓陽台開通。扶壁梯平台上的柱身與尖頂截到平台下，石階起點露出。爬梯時面向梯子，途中不再切換拔劍收劍。露臺的「望向南岸」移到看得到廣場的西南角，並加上真的看得到跪者的鏡頭。聖堂正門門檻補上 60 公分漏畫的石階。碰撞由 `leads.test.mjs` 把關，外觀待真人確認。
- **瀏覽器路線會偶發失敗。** `bells`、`west`、`north` 的角色可能在戰鬥中倒下，新舊版 `walk.js` 都會發生。最近一輪每條路線都至少完整通過一次，`bells` 失敗最多，不要只憑單次結果判斷。`bells` 與 `west` 原本會走進名冊台，已改路點繞過桌子。

### 第 23 項　檢查結果

| 檢查 | 結果 |
| --- | --- |
| 本層 Node 測試 | 76 項通過 |
| 本層接入的 11 個共用模組測試，Node 20.19.5 加 `--experimental-websocket` | 617 項通過 |
| `validate_floors`、`validate_demos`、`validate_integration`、`validate_creatures` | 通過 |
| 上述驗證器與 `integration_impact`、`integration_adoption`、`check_floor_claims` 的自測，`test_validate_creatures` 90 項 | 通過 |
| Cardinal `sync_seed.py --check` 與 `test_convert_floors.py` | 通過 |
| `play.mjs` 全部 12 條路線，其中 `counters` 與 `lock` 另跑英文觸控版 | 通過 |
| `session.browser.mjs`，含 `--retry` | 通過 |
| `build_acl_registry.mjs --check`、`acl_scan.mjs --check`、`acl_review.test.mjs` 第 4 項 | **失敗**。第 15 層寄居蟹的登記行號過期，與本層無關，本層改動前後結果相同 |

瀏覽器路線用桌面 Chrome、靜音、開發模式與稀疏繪圖，走路類另用加速更新，由程式讀取狀態協助操作。`combat` 與 `counters` 含傳送或預置物品，三個結局與 `north`、`works` 有預置進度。這些結果只證明流程走得通，不能說明平衡或畫面。

`integration_impact.py` 另提醒 `daybreak.js` 直接取用 `sky-core.js` 的四個未列入索引的函式。目前正常，共用天空改版時要先查這裡。

未驗：真人操作、手機實機、真實幀率、掛卸三輪的記憶體釋放（X03）、E01 與 E03–E08 的完整驗收、十首樂譜的審聽。

## 第 14 項　最後的送葬者

基於本機提交 `44a76a64f`。保留雙方 HP、七條血、傷害、體力和回復量。單人版與團隊版原案分列在 [boss.md](boss.md)。本層原案的 0.6 秒是這輪檢查前兆的下限。技術手冊所述 0.8 秒針對秒殺技。

- 原本連招跳過前 0.1 秒，回掃剩 0.49–0.55 秒。現在從起手算完整時間，第三階段杖擊加速也保留至少 0.64 秒。第二次敲鐘提前抬杖，兩道鐘波間隔仍為 0.8 秒。
- 已站在廳底時，點名鐘波原本在 1 幀內發出。現在回到廳底轉身後另有 0.85 秒舉杖。暗處突刺的亮帶預告從 0.74 秒調至 0.85 秒。原先失衡累積較高時，彈開突刺會重複倒下兩次，現統一由格開處理，保留 3.8 秒反擊時間。
- 剩 1 HP 跪下後，殘留鐘波原先仍能扣 20 HP。修正後鐘波、隊列及回飛銘牌都不再傷人。指定鐘波的對照組扣到 80 HP，跪下組保持 100 HP。隊列與銘牌只核對程式條件，尚未獨立重現碰撞。

### 按鍵路線

桌面 Chrome，起點與預置條件同第 12 項第 4 段。從白線過場結束、取得控制後計到跪下，用遊戲時間，HP 與熱餅記在結局回滿前。使用遊戲狀態輔助走位、攻擊、格開與吃熱餅，未強制招式、修改數值或傳送。

| 局別 | 秒數 | 剩餘 HP | 剩餘熱餅 |
| --- | ---: | ---: | ---: |
| 修正前 cut | 41.07 | 91 | 1 |
| 調整前兆後 cut | 48.01 | 69 | 0 |
| 調整前兆後 relieved | 41.49 | 71 | 0 |
| 調整前兆後 morning | 40.98 | 71 | 0 |
| 再修停戰判定後 morning 英文 | 45.27 | 100 | 0 |

砸杖曾在約 0.23 秒內造成 38 加 16 點傷害，最險一局剩 17 HP，之後成功回復。各局招式隨機，樣本少且採加速更新，不能由這些結果判斷真人勝率。真人辨識動作、全幀鏡頭、觸控實機，以及砸杖連續受傷是否過重仍待確認。

### 隔離檢查

- `mourner.test.mjs` 以測試替身代替披風與群眾，指定階段和連招，驗 20、60、120 Hz 的時序、傷害、彈反和熱餅。原先的 16 項失敗已修正，含新增案例共 23 項通過。`play.mjs combat --sparse` **有傳送、重設血量、指定招式及強制最後一擊**，只驗互動位置、預告取消、鎖定和停戰。
- Node 22.22.1 執行本層及下方共用測試，299 項全過。ACL 查送葬者、mourner 及兩個 JS 來源都沒有對應登記。無模型變更，未確認舊素材權利。指定 `mourner.js` 和 `foes.js` 的 ACL 個別檢查均退出 2，掃描器未列為候選。全庫 `acl_scan.mjs --check` 與 `build_acl_registry.mjs --check` 仍退出 1，第 15 層寄居蟹登記行號不符。另跑 `node --test scripts/acl_review.test.mjs`，6 項中 5 項通過。第 4 項預期退出 0，實得 1。重跑該項的螃蟹模型命令，唯一錯誤為同一筆 registry 差異。未改其他樓層、共用程式或登記。

## 第 13 項　正式登入、觸控及共用進度

以 `3a3c22074` 加上第 12 項修正為基礎。測試使用全新的 Chrome 暫存設定檔與本機 HTTP 伺服器，直接開 `/demos/floor-068/`。未加 dev、cut 或 nologin。為了單獨測試結算，預置雙鐘、前廳火盆、身高刻痕、名冊及送葬者等候進度。起點 (0, 0, −117.6)，yaw 0。未操作玩家既有資料。

- **存檔拒收。** 五扇門的本層 ID 含大寫字母，原先共用交易在 `flag_f068_door_towerFoot` 被拒絕，連通關與獎勵也沒寫入。`progress.js` 現在只在送往共用模組時轉為 `tower_foot`、`white_gate`、`ambush_door`、`granary_gate`、`false_wall`，舊本機鍵保持原樣。
- **補登。** 正式結局才在本機快照留下 `pendingClear`。共用寫入失敗或僅存於記憶體時 HUD 會提醒。若本機快照成功留下，重進本層會重試，確認持久寫入後清除標記。沒有標記的歷史通關快照不會自動補發，開門或開發模式也不發獎。兩處儲存同時無法寫入時，無法保證下次可恢復。
- **玩家 ID。** 原先選單取用不存在的 `playerName` 欄位，總是顯示「旅人」。改讀 LINK START 回傳的 ID，未顯示登入時可用已載入的角色名稱。僅作文字顯示，不改寫既有角色。
- **正式模式測試。** `session.browser.mjs` 的 `--sparse` 在測試瀏覽器攔截本層 stage.js，略過 3D 繪圖。使用實際登入動畫、遊戲更新、DOM、IndexedDB。直向 390×844 輸入 WATCH68、確認遮罩移除、焦點回到畫布、開關選單、拖搖桿走進安息廳、點選回應和交班、點畫面跳過結局。重載按 SKIP，再核對名稱與背包。轉橫向 844×390 開地圖，普通攻擊、重擊、格開、閃避各從 100 體力扣到 82、62、86、76。
- **故障測試。** `--retry` 主動中止首次通關的 IndexedDB 寫入交易，檢查 HUD 提醒、本機標記和共用主檔仍空。重載後只讀主檔，不讀舊鍵鏡像。確認記錄第 68 層擊破、第 69 層解鎖、交班和 1 塊空白銘牌，再次重載時版本與背包不變。沒有切換到其他樓層。快速連續重載曾中斷背景人群資源載入，正式重測在最後一次重載前先等網路閒置，卸載時的非同步清理仍待查。
- **驗證。** Node 20.19.5 加 `--experimental-websocket`，共 276 項通過，無略過。樓層、Demo、整合索引、生物規格驗證和 90 項生物測試退出 0。Node 22.22.1 重查 ACL 仍有第 15 層既有登記行號差異，範圍與下節相同。本次未修改模型或戰鬥行為。

## 第 12 項第 4 段　守層戰和結局

接在本機提交 `3a3c22074` 後，與第 13 項一併提交。三局各預置雙鐘與機室火盆，起點 (4.4, 31.2, −125)，yaw 0.6。從南面繞過護欄登上鐘錘，落到前廳點火，走到 (0.13, 0, −124.59) 按 E 越過白線。用鍵盤跑完 980 HP 的三階段，送葬者剩 1 HP 時解除鎖定。每局都核對本層存檔、出口門和通關標題，關閉後往回走。

- `cut` 沒有名字和鈴。只有「去找她的名字」。Esc 退出後，第一擊仍等候，隔開第二擊進入「無人應聲」。跳過結局過場。
- `relieved --en` 另預置身高刻痕與名冊。戰後重新載入，在前廳 (0, 0, −117.6)，yaw 0，走回等候者前面，替伊芙應聲。跳過過場，出口顯示 The Watch Relieved。
- `morning` 再預置喚名鈴、告知、日記、遇見提歐和約定。核對三個選項，搖鈴，讓過場跑完，出口顯示「天亮之前」。

Chrome 開發模式、靜音、稀疏繪圖與加速更新。程式讀狀態協助操作，沒有傳送、改血或改攻擊力。有預置任務旗標，未驗從新局取得全部線索、真人平衡或全幀表現。重跑指令見下節。

### 修正與驗證

- 原本在離場鏡頭前按空白鍵，角色消失後仍有 `answer` 提示。現於跳過時檢查是否仍在等候，若是就補做離場。三條路線都檢查角色和提示消失。
- 兩份待回應快照先後結算，原本共用背包收到 2 塊空白銘牌。改依同一交易內 `addLastAttackBonus` 的回傳值發放。用真實對話和共用 `memoryAdapter` 模擬舊快照重送，確認只發 1 塊，消耗後也不補發，保留第 68 層擊破及第 69 層解鎖紀錄。測試替代了鏡頭與儲存環境，未操作正式玩家資料。
- Node 165 項、`validate_floors.py`、`validate_demos.py`、`validate_integration.py`、`validate_creatures.py` 和 `test_validate_creatures.py`（90 項）皆退出 0。
- 送葬者、mourner、來源路徑查無 ACL 登記。僅修改結算與過場，沒有新增或變更模型、攻擊或動作素材，舊素材權利未核。指定 `acl_scan.mjs --check --review=docs/demos/floor-068/mourner.js` 退出 2，掃描器未列為候選。全庫 `acl_scan.mjs --check` 與 `build_acl_registry.mjs --check` 退出 1，已在改結算前確認第 15 層 brine_hermit 登記行號 3663 和來源 4519 不一致，未同步全塔資料。

### 第 12 至 14 項驗收範圍

```json
{
  "floor":"068",
  "scope":"前廳到通關門、正式交班與失敗重試、送葬者出招與停戰",
  "base":"3a3c22074d7fc249ed552ae73ad1aa3a8015dd97",
  "target_sha":null,
  "entries":["docs/demos/floor-068/index.html?dev=1&cut=1","docs/demos/floor-068/index.html"],
  "checks":[
    {"ids":["S07","S08","S11","S14","X02","X06"],"status":"PASS","method":"隔離執行","evidence":["finale.browser.mjs 的三階段、結局選項、跳過或播完過場、雙語出口標題與關閉後移動。正式版另驗直橫向觸控模擬，第 14 項另驗連招、鐘波、格開與熱餅"]},
    {"ids":["S06","X04"],"status":"PASS","method":"隔離執行","evidence":["開發版重讀本層快照，finale.test.mjs 對共用記憶體存檔重送獎勵，正式版 session.browser.mjs 驗交班、交易中止與重載補登"]},
    {"ids":["S01","S02"],"status":"PASS","method":"隔離執行","evidence":["正式版自訂 ID、SKIP 重入、焦點、觸控選單與地圖"]},
    {"ids":["X03"],"status":"PENDING","next":"連續卸載三輪，核對背景載入與記憶體釋放"},
    {"ids":["S10","S12"],"status":"PENDING","next":"查既有素材來源及 ACL 登記差異"},
    {"ids":["S03","S04","S05","S09","S13","S15","S16","S17","S18","S19","S20","S21","S22","S23","S24","S25","S26","S27","S28","S29","S30","S31","S32","S33","S34","S35","S36","S37","S38","X01","X05","X07","X08"],"status":"PENDING","next":"未逐一複驗其他項目，保留此前紀錄"},
    {"ids":["X09"],"status":"N/A","reason":"只在第 68 層"}
  ],
  "E":{"applies":true,"results":["E02 既有超標，未重測","E01、E03–E08 未完整驗收"]},
  "G":{"applies":false,"reason":"未申請 Gold"},
  "human_reviewed":false
}
```

## 上一輪聚落、雙鐘與北線（本機 3a3c22074）

- 聚落（新局 8667）。倒下後撿回 2 塊銘牌，回到奧倫桌前 (10.87, 6, 50.98)，等到 `talk:oren` 才按 E。原先停在 2.88 m 外，超過 2.75 m 的範圍，本次只修測試走位。11 塊銘牌歸還 5 塊，生命上限 100 → 112。再買暖石 1 個，餘 2 塊。驗本層快照及離開後能移動。行商只有購買入口。
- 櫃台（隔離測試，**傳送並提供 9 塊銘牌**）。中文桌機 800×450 和英文觸控模擬 390×844 都驗了對話鏡頭、操作隔離、歸還與購買。各模擬一次存檔失敗再重試。觸控版原本放開互動鈕後的 click 會落在新對話框，曾使行商立即關閉。現在只接受從框內開始的指標點擊，保留鍵盤。另驗 99 個物品上限、重送交易、舊圖交付。舊圖以本層唯一一份售罄紀錄為憑，重讀時可向探索模組補登，沒有解鎖傳送。
- 雙鐘（新局 8692）。先西後東，中間由鐘繩回聚落爐火休息。同一局擊敗掘墓人（餘 66 HP）、白塔石像（餘 47 HP），跳過鐘過場後搭配重下白塔，點火、開兩道門、回廣場。確認橋面落下，站在 (0.05, 0.02, −54.56)，yaw 4.33，餘 79 HP。
- 北線（**另一局預置雙鐘** 8629）。聚落 → 年祭橋 → 宿館樓梯 → 鉛頂 → 扶壁梯 → 高窗梯 → 機室 → 鐘冠吊籃 → 時針 → 月背火盆提示 → 原路上時針 → 油桶纜車。回到 (9.4, 7, 35.4)，yaw 0.08，餘 45 HP，看到 `car:1`。有繞過追兵，沒打倒守鐘隊長，也沒點月背火盆。橋上十一座石像有積灰，活守衛的基座留空，已驗場景資料，辨識度待真人確認。
- 扶壁原本斜坡與高窗平台重疊 0.6 m，高差約 0.63 m，大於 STEP 0.55 m。四組步行、跑步測試都卡在 x 約 15.6–15.73。改讓坡頂與平台邊緣相接，並補扶壁梯出口北側短欄，防止剛上梯就被擊退落崖。雙向測試檢查平臺 x=22.4，因 plan.ramp 的碰撞面兩端各延伸 0.02 m，x=22.2 仍在斜面，高 19.723，並非平臺高 19.7。

以上用臨時 Chrome 設定檔、靜音與開發模式。軟體渲染 SwiftShader 全幀行走逾時，改用稀疏繪圖，雙鐘與北線另用加速更新。鍵鼠路線以遊戲狀態協助轉向、格擋及使用熱餅，沒有傳送或修改數值。戰鬥、掉落與走位有隨機性，曾在弩手、石獸及機室守衛處失敗。以上僅證明分段可走通，未驗平衡、效能或真人通關。

## 本機重跑

從倉庫根目錄開 `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs`。另開終端機，使用 Node 22、已安裝的 playwright-core 和 Chrome。若僅有 Node 20.19.5，跑共用 HUD 測試時加 `--experimental-websocket`。可用 CHANNEL=msedge 改瀏覽器。每次開新設定檔，截圖放系統暫存目錄。預設完整繪圖，以下是軟體渲染的跑法。

```bash
export NODE_PATH="$PWD/.floor068-notes/tools/node_modules"
node floors/floor-068/play.mjs village --sparse
node floors/floor-068/play.mjs counters --sparse
node floors/floor-068/play.mjs counters --sparse --touch --en
node floors/floor-068/play.mjs lock --sparse
node floors/floor-068/play.mjs lock --sparse --touch --en
node floors/floor-068/play.mjs west --sparse --step
node floors/floor-068/play.mjs east --sparse --step
node floors/floor-068/play.mjs bells --sparse --step
node floors/floor-068/play.mjs north --sparse --step
node floors/floor-068/play.mjs works --sparse --step
node floors/floor-068/play.mjs combat --sparse
node floors/floor-068/play.mjs cut --sparse --step
node floors/floor-068/play.mjs relieved --sparse --step --en
node floors/floor-068/play.mjs morning --sparse --step
node floors/floor-068/session.browser.mjs --sparse
node floors/floor-068/session.browser.mjs --sparse --retry
node --test docs/demos/floor-068/prototype.test.mjs floors/floor-068/*.test.mjs docs/shared/{shop,interact,exploration,aincrad-save,aincrad-hud,status-hud,quest-log}/tests/*.test.mjs
```

看地圖時用 `?dev=1&calm=1`：敵人與守喪者都不會醒來，打也打不醒。`calm` 只在 `dev=1` 時有效，進度與 `dev=1` 共用。這個模式不能用來驗證戰鬥或平衡。

`dev=1` 改用 `dolvarren-068-v06-dev`，不讀寫正式進度 `dolvarren-068-v06`，不送共用進度更新。正式鍵原值保留。舊 run.mjs 的 STATE 只會寫正式鍵，需預置進度請使用本層 play.mjs。north 預置雙鐘，works 另預置機室火盆。舊 runner 即使失敗也可能回傳 0，以下保留舊紀錄供比對。

以本層 play.mjs 最後重跑英文 counters、bells 及 north，均回報 PASS。雙鐘回到橋面時 100 HP，北線回聚落時 46 HP。以上個別紀錄保留前次成功的 HP，方便比較不同走位。

本輪 60 項 Node 測試及 validate_floors、validate_demos、validate_integration 通過，全開 flood 無不可達地點。舊 world.js 匯入不存在的 stoneSurface（主入口不可達），prototype.test.mjs 在 Node 找不到 three，這兩個既有問題仍留給第 19、21 項。未改共用碼、怪物或授權紀錄。效能超標（2026-12-24 已處理）、舊模型授權、名冊庫升降籠實機、連續追兵回聚落與全幀鏡頭驗收仍待查。

### 3a3c22074 提交時的紀錄

```json
{
  "floor": "068",
  "entry": "docs/demos/floor-068/index.html?dev=1&cut=1",
  "base": "afb26cd8ec020dd1c6fe731c1c75f20539656c01",
  "target_sha": null,
  "upstream_sha": "7eb974872d4825bc89fcdf425b23de58ad201375",
  "scope": "公開試玩的聚落交易、雙鐘與北線",
  "runtime_sources": ["本機 docs 的本層模組、共用模組與既有跨層素材，未合併上游差異"],
  "checks": [
    {"ids":["S08","S14","S19","X04","X05","X06"],"rule":"建議","status":"PASS","method":"轉接","evidence_kind":"隔離執行","evidence":["counters.browser.mjs 的歸還、購買、儲存失敗與重試","village.test.mjs 的容量及重送測試"]},
    {"ids":["S13"],"rule":"建議","status":"PASS","method":"轉接","evidence_kind":"隔離執行","evidence":["village.test.mjs 的購圖重讀與傳送資格"]},
    {"ids":["X02"],"rule":"現行","status":"PASS","method":"自訂","evidence_kind":"隔離執行","evidence":["leads.test.mjs 的扶壁往返","walk.browser.mjs 的 bells 和 north 分段走位"]},
    {"ids":["S01","S06"],"rule":"現行","status":"PENDING","method":"轉接","evidence_kind":"未驗","next":"正式登入、守層戰通關與共用存檔重讀"}
  ],
  "E":{"applies":true,"results":["E02 既有超標，未重新量測","E01、E03–E08 尚未完整驗收"]},
  "G":{"applies":false,"results":["本輪未申請 Gold"]},
  "human_reviewed":false
}
```

## 上次交接（afb26cd8e）

以下是修改前的基準紀錄。後續進度與本輪層主指示見頁首。

第 1–11 項已做，效能仍超標，見 v06-render-check.md。提交為 54c84bd5、92cf40d6、414dc2a9。上次停在第 12 項中途。

- 東線 8661 通過。聚落 → 廣場 → 育幼庭 → 屋脊街 → 白塔，擊敗 760 HP 石像剩 64 HP。敲初誕鐘，搭配重平台下塔，點火回滿血，開塔底門及白塔側門回廣場。屋頂先到 (78.4,-3.3) 再向北上窄板，側面會卡。塔頂樓梯欄杆曾擋住鏡頭，待複查。
- 西線 8659 擊敗掘墓人、敲鐘後，站在 (12.58,-40,42.01) 等 15 秒吊台沒動。原因是等高地板攔截乘客判定。30dd5da6 修復 walk.js，另修 level/under.js 的名冊庫升降井穿過聖堂地板及天花板。node --test floors/floor-068/lifts.test.mjs 五座往返全過，使用模擬渲染群組。全開 flood 無不可達地點，syntax 仍有舊 world.js 匯入 stoneSurface 問題。
- 西線 8662 重跑通過。聚落 → 廣場 → 舊井街 → 老井爬梯下井 → 井下聖堂點火 → 名冊庫 → 墓廊 → 掘墓人 → 長眠之鐘 → 鐘繩吊台由 -40 升到 6 回聚落，剩 66 HP。名冊庫開孔是這輪啟動後才修的，尚未實機搭名冊庫升降籠。
- 東西線各用獨立新進度，沒有雙鐘存檔。開發模式用鍵鼠，不傳送、不改數值，讀取遊戲狀態協助走位與彈反，使用正常熱餅，Esc 跳過鐘過場。非真人平衡驗證。戰鬥與走位可能需重試。地圖、行囊、選單開關通過。
- village 8664 刻意倒下掉 2 塊銘牌，重生後按 E 撿回 2 塊，lost 清空。回聚落在 (10.47,6,50.97) 沒有 talk:oren 提示，點對話按鈕逾時。先查 folk.js near() 和桌邊碰撞，調整測試走位，等 prompt 再按 E。歸還、行商購買未驗，trade.js 只看到購買入口。聚落追敵與鏡頭未完整驗收。

在 .floor068-notes/tools/play 內執行，輸出目錄及埠號自行分開。截圖在本機 TEMP/f068-8661、8662、8664。腳本為進行中的測試，請看 FAIL 訊息，不能只看退出碼。

~~~powershell
$env:SIZE='800x450'
node run.mjs ../../../floors/floor-068/walk.browser.mjs "$env:TEMP/f068-8665" 8665 "dev=1&cut=1" village
~~~

最後參數換成 west 跑西線，省略跑東線。後續仍須在同一局敲雙鐘、年祭橋、宿館、機室、時針、月亮、纜車、前廳與 Boss 三結局。第 13–23 項見原交接。保留授權及 ACL 待查，不代填審核。
