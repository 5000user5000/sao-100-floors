---
rfc_id: "RFC-0006"
title: "統一樓層交給引擎的格式：推送前自檢，合併前用 The Seed SDK 確認"
author: "@HentaiP"
status: "Draft"
created: "2026-12-16"
ai_assisted: true
ai_role: "由作者的 AI 助手依據作者的提案撰寫；作者確認後提交"
human_curator: "@HentaiP"
affects:
  - "floors/"
  - "systems/cardinal/README.md"
  - "systems/cardinal/CONVERSION.md"
  - "systems/cardinal/check_floor.py"
  - ".github/workflows/validate.yml"
---

# RFC-0006：統一樓層交給引擎的格式：推送前自檢，合併前用 The Seed SDK 確認

## 1. 動機與背景（Motivation）

假設你寫好了潮汐時刻表，也標出退潮後才能走的路。
樓層規格檢查通過了。這就代表引擎讀得懂潮汐嗎？

目前還不能這樣判斷。
[`floors/`](../floors/) 已有 56 個樓層目錄。各層有共同的基本規格，但細節寫法不同。
例如[第 15 層](../floors/floor-015/environment.yaml)用 `tide_system` 寫潮汐，
[第 20 層](../floors/floor-020/environment.yaml)用 `solar_cycle_120min` 寫日照。
層主知道這些欄位的意思，第一層的示範轉換器卻不一定知道。

[The Seed](https://github.com/waterdolphinkiller/the-seed) 的
[`ECOSYSTEM.md`](https://github.com/waterdolphinkiller/the-seed/blob/main/ECOSYSTEM.md)
已把本專案登記為 **World-Pack #001**。
整座塔是一個世界包（world-pack），每一層對應其中一個區域（zone）。

![The Seed 提供 SDK，百層世界用唯讀副本稽核第一層的示範世界包](./assets/0006-status-map.png)

*圖 1：目前 CI 會測試第一層的示範轉換器，還沒有逐層稽核世界包。*

現在已有兩種檢查，各自回答不同的問題：

- **這層符合社群規格嗎？**
  [`validate_floors.py`](../scripts/validate_floors.py) 會核對樓層目錄名稱、
  README 必填欄位、樓層索引和環境資料等。
- **轉出來的世界包符合引擎格式嗎？**
  [`convert_floors.py`](../systems/cardinal/convert_floors.py) 示範如何把
  [第一層](../floors/floor-001/)轉成世界包，再用 The Seed SDK 嚴格稽核。
  它只認得第一層的檔案格式。其他層怎麼對應，要由各層層主決定。

本提案希望每位層主都能在推送前回答第二個問題。
若有資料沒接上，層主應該能直接看到該改哪裡。

## 2. 具體方案（Proposal）

### 2.1 每層交付一個區域，原稿寫法由層主決定

每個樓層目錄都要提供一個 Seed 區域。
把這個區域放進世界包後，必須通過 `seed audit --strict`。
層主可以選擇以下任一種做法：

1. **直接寫 Seed 區域。** 在樓層目錄裡放好符合 Seed 格式的區域檔案。
   檢查時直接使用，不必寫轉換器。
2. **保留自己的格式。** 在樓層目錄裡提供原稿和對應的轉換器。
   檢查時由轉換器產生區域，不必再手動維護一份轉換結果。

例如第一層把直徑 `diameter_km` 寫在樓層 README 裡，
轉換器就把它放進 Seed 區域的 `environment.yaml`。
層主只要在原稿裡維護一次直徑。
其他欄位怎麼對應，可以參考[樓層轉換指南](../systems/cardinal/CONVERSION.md)。

兩種做法都要符合原有的樓層規格。
**統一的是引擎收到的資料，不是層主寫作時用的格式。**

### 2.2 推送前，用一行指令自檢

以下是**提議新增**的指令，目前還不能執行。
工具上線後，在專案根目錄執行，把 `floor-0XX` 換成自己的樓層目錄名稱：

```bash
python systems/cardinal/check_floor.py floors/floor-0XX
```

這支工具會依序做三件事：

1. 讀取現成的 Seed 區域，或執行這一層的轉換器。
   兩者都找不到時，提示層主要提供哪一種檔案。
2. 用專案的世界包設定和這一層的區域組成暫存世界包。
   例如檢查第一層時，包裡會有 `world-pack.yaml` 和 `zones/floor-001/`。
   工具不會改寫樓層原稿。
3. 用專案內的 SDK 副本對暫存世界包執行 `seed audit --strict`。
   轉換失敗、沒有產生該層區域，或稽核沒通過，都不算成功。

工具要列出樓層、檔案、欄位和修正方式。
例如，假設直接寫 Seed 區域時漏了氣溫，訊息可以這樣寫：

```text
區域檔案：environment.yaml
缺少欄位：atmosphere.temperature_c
請在 atmosphere 底下填入這個區域的氣溫（攝氏）。
```

如果使用轉換器，報告也要指出對應的原稿位置。
以第一層的對照表為例，先看原稿 `environment.yaml` 的 `climate.base_temp_c.day`。
如果已經填了，請檢查轉換器有沒有把它寫到 `atmosphere.temperature_c`。

工具可以換算單位，不會替層主猜氣溫、編寫 NPC 設定或決定任務條件。
遇到不懂的欄位，要列出來讓層主處理，不能為了通過檢查就偷偷刪掉。

### 2.3 合併前，CI 分兩階段採用同一套檢查

送出合併請求（PR）後，專案的自動檢查（CI）會再跑一次相同流程。
層主不用連其他人的樓層一起修才能開始。

**第一階段：過渡期。**

- PR 新增或修改的樓層都要通過檢查，才能合併。
- 沒動到的既有樓層也會檢查，但只列報告。層主可以先看缺什麼，再安排時間補。
- 例如只改第 15 層時，第 15 層要通過。第 20 層即使缺資料，也不會影響這次合併。

建議從新檢查上線起，先給既有樓層**一個月**的補齊時間。
實際期限請社群討論後決定，上線時一起公告截止日。

**第二階段：期限過後。**

每次 PR 都要檢查全部樓層。只要有一層沒通過，CI 就不允許合併。
這時即使 PR 沒改到那一層，也要先把問題修好。

### 2.4 沿用現有 SDK 和檢查流程

層主自檢和 CI 都使用 [`systems/cardinal/seed/`](../systems/cardinal/seed/) 的 Python SDK 唯讀副本。
[`UPSTREAM.json`](../systems/cardinal/UPSTREAM.json) 記錄來源、指定版本和各檔案的雜湊值。
更新時用 [`sync_seed.py`](../systems/cardinal/sync_seed.py) 從上游同步，不直接修改副本。

保留[現有 CI](../.github/workflows/validate.yml) 的三項工作：
`validate`、`creatures` 和 `cardinal-converter`。
其中 `cardinal-converter` 已經會用 `sync_seed.py --check` 核對副本，
並執行 [`test_convert_floors.py`](../systems/cardinal/test_convert_floors.py)。
逐層稽核是新增的檢查，不取代任何一項。

本 RFC 只提出規則。提案通過後，再另開 PR 實作自檢工具、CI 和使用說明。

## 3. 影響範圍（Impact）

- **所有層主**都要為自己的樓層提供 Seed 區域，推送前先自檢。
- **既有樓層**可以保留原稿。過渡期內，未修改的樓層即使還沒完成轉換，也不影響其他 PR。
- **使用轉換器的層主**新增欄位時，也要確認轉換器讀得懂新寫法。

稽核通過表示送出的世界包符合 SDK 的檢查規則，不代表所有玩法都已實作。
例如要確認退潮時玩家真的能走那條路，仍需要實際試玩。

## 4. 替代方案（Alternatives Considered）

1. **上線當天就要求全層通過。** 現有 56 個樓層目錄會同時受新規則影響。
   只要一層還沒準備好，其他人的 PR 就都不能合併。
2. **保留各層寫法，不做引擎檢查。** 即使樓層規格合格，仍可能到試玩時才發現引擎讀不進去。
3. **要求所有人用同一種格式寫原稿。** 既有樓層得搬動資料。只要轉換器能產生合格區域，就不必限制原稿寫法。

## 5. 開放問題（Open Questions）

1. 過渡期給一個月夠嗎？層主需要多久才能補齊既有樓層？
2. 還在認領或只有初稿的樓層，是否先只列報告？從哪個階段開始要求通過？
3. 檢查報告要直接貼在 PR 留言裡，還是放在 CI 結果頁就好？
4. 層主離開後，這一層的轉換器由誰接手維護？
5. 跨層旗標怎麼處理？例如第 11 層會讀第 10 層寫入的 `flag_f010_caravan_seed_to_f011`。SDK 目前一次執行一個區域，存檔也綁在該區域上，還沒有跨區域傳遞旗標的正式方式。現在的樓層在沒有旗標時也能完整成立，所以不影響稽核；跨區域旗標的格式會另在 The Seed 提出 RFC 討論。
