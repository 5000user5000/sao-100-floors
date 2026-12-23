---
ai_assisted: true
ai_role: "接續第 68 層聚落、雙鐘及北線實測，整理重現方式與未驗項目"
human_curator: "@5000user5000"
human_reviewed: false
---

# 第 68 層接手進度　2026-12-23

本輪以 `afb26cd8e` 為基礎，僅修改本層，依層主指示僅在本機提交，勿推送。詳細設計見本機 `.floor068-notes/`。保留永夜、日出和通關後共用時鐘。**接下來做第 12 項第 4 段**，從機室搭配重進前廳，驗白線、守層戰與三結局。可先從下方 `works` 的起點分支。第 13 項正式登入、共用通關存檔及完整觸控流程仍待驗。

## 這輪實測

- 聚落（新局 8667）。倒下後撿回 2 塊銘牌，回到奧倫桌前 (10.87, 6, 50.98)，等到 `talk:oren` 才按 E。原先停在 2.88 m 外，超過 2.75 m 的範圍，本次只修測試走位。11 塊銘牌歸還 5 塊，生命上限 100 → 112。再買暖石 1 個，餘 2 塊。驗本層快照及離開後能移動。行商只有購買入口。
- 櫃台（隔離測試，**傳送並提供 9 塊銘牌**）。中文桌機 800×450 和英文觸控模擬 390×844 都驗了對話鏡頭、操作隔離、歸還與購買。各模擬一次存檔失敗再重試。觸控版原本放開互動鈕後的 click 會落在新對話框，曾使行商立即關閉。現在只接受從框內開始的指標點擊，保留鍵盤。另驗 99 個物品上限、重送交易、舊圖交付。舊圖以本層唯一一份售罄紀錄為憑，重讀時可向探索模組補登，沒有解鎖傳送。
- 雙鐘（新局 8692）。先西後東，中間由鐘繩回聚落爐火休息。同一局擊敗掘墓人（餘 66 HP）、白塔石像（餘 47 HP），跳過鐘過場後搭配重下白塔，點火、開兩道門、回廣場。確認橋面落下，站在 (0.05, 0.02, −54.56)，yaw 4.33，餘 79 HP。
- 北線（**另一局預置雙鐘** 8629）。聚落 → 年祭橋 → 宿館樓梯 → 鉛頂 → 扶壁梯 → 高窗梯 → 機室 → 鐘冠吊籃 → 時針 → 月背火盆提示 → 原路上時針 → 油桶纜車。回到 (9.4, 7, 35.4)，yaw 0.08，餘 45 HP，看到 `car:1`。有繞過追兵，沒打倒守鐘隊長，也沒點月背火盆。橋上十一座石像有積灰，活守衛的基座留空，已驗場景資料，辨識度待真人確認。
- 扶壁原本斜坡與高窗平台重疊 0.6 m，高差約 0.63 m，大於 STEP 0.55 m。四組步行、跑步測試都卡在 x 約 15.6–15.73。改讓坡頂與平台邊緣相接，並補扶壁梯出口北側短欄，防止剛上梯就被擊退落崖。雙向測試檢查平臺 x=22.4，因 plan.ramp 的碰撞面兩端各延伸 0.02 m，x=22.2 仍在斜面，高 19.723，並非平臺高 19.7。

以上用臨時 Chrome 設定檔、靜音與開發模式。軟體渲染 SwiftShader 全幀行走逾時，改用稀疏繪圖，雙鐘與北線另用加速更新。鍵鼠路線以遊戲狀態協助轉向、格擋及使用熱餅，沒有傳送或修改數值。戰鬥、掉落與走位有隨機性，曾在弩手、石獸及機室守衛處失敗。以上僅證明分段可走通，未驗平衡、效能或真人通關。

## 本機重跑

從倉庫根目錄開 `python3 -m http.server 8000 --bind 127.0.0.1 --directory docs`。另開終端機，使用已安裝的 playwright-core 和 Chrome。可用 CHANNEL=msedge 改瀏覽器。每次開新設定檔，截圖放系統暫存目錄。預設完整繪圖，以下是軟體渲染的跑法。

```bash
export NODE_PATH="$PWD/.floor068-notes/tools/node_modules"
node floors/floor-068/play.mjs village --sparse
node floors/floor-068/play.mjs counters --sparse
node floors/floor-068/play.mjs counters --sparse --touch --en
node floors/floor-068/play.mjs bells --sparse --step
node floors/floor-068/play.mjs north --sparse --step
node floors/floor-068/play.mjs works --sparse --step
node --test floors/floor-068/*.test.mjs docs/shared/{shop,interact,exploration}/tests/*.test.mjs
```

`dev=1` 改用 `dolvarren-068-v06-dev`，不讀寫正式進度 `dolvarren-068-v06`，不送共用進度更新。正式鍵原值保留。舊 run.mjs 的 STATE 只會寫正式鍵，需預置進度請使用本層 play.mjs。north 預置雙鐘，works 另預置機室火盆。舊 runner 即使失敗也可能回傳 0，以下保留舊紀錄供比對。

以本層 play.mjs 最後重跑英文 counters、bells 及 north，均回報 PASS。雙鐘回到橋面時 100 HP，北線回聚落時 46 HP。以上個別紀錄保留前次成功的 HP，方便比較不同走位。

本輪 60 項 Node 測試及 validate_floors、validate_demos、validate_integration 通過，全開 flood 無不可達地點。舊 world.js 匯入不存在的 stoneSurface（主入口不可達），prototype.test.mjs 在 Node 找不到 three，這兩個既有問題仍留給第 19、21 項。未改共用碼、怪物或授權紀錄。效能超標、舊模型授權、名冊庫升降籠實機、連續追兵回聚落與全幀鏡頭驗收仍待查。

### 本輪紀錄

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
