# 任務日誌（quest-log）

討論：Issue #414「全塔任務日誌」 · 存檔：配合 Issue #386 · 生成任務另見 #405（RFC-0007），本模組不處理 · 狀態：**第一版，可選用**

不含畫面的模組：記錄作者手寫任務的接取、步驟進度、完成與一次性獎勵。日誌只讀遊戲判定的結果，對話、演出、何時算完成都留在各層。

## 規則

- 任務以「樓層 + 任務 ID」為鍵，不同樓層的同名任務互不影響。
- 步驟只能照順序前進，不能跳過取件直接交貨。
- `claim()` 是非同步的：在跨分頁互斥區段（`navigator.locks`，沒有時用同頁互斥）內讀最新存檔、確認未領、寫入「已領」，只有成功翻轉的呼叫拿到獎勵，其他分頁或實例得到 `null`。重開、重進、連按都不會再領。
- 存檔不可用時不發獎：毀損 JSON、未知版本、`quests` 不是物件、寫入失敗或沒有 storage，一律保留原值、設定 `warning`、`claim()` 回傳 `null`。只有明確指定 `memoryOnly: true`（測試用）才在記憶體內發獎。
- 步驟可以指定 `floor`（要去哪一層），日誌換層後仍能顯示下一步。
- 步驟或任務需要的世界旗標用 `needs`／`requires` 列出，由樓層傳入的 `flags(name)` 讀取。讀不到（回傳 `undefined`，例如跨層旗標尚未支援）時不前進，並由 `unknownFlags()` 列出待確認的欄位。
- 進度只增不減：接取、推進、領獎的所有寫入都在同一個互斥區段內「讀最新 → 合併 → 寫回」，合併時步驟數與已領都取較前進的一方，舊分頁不會把「已領獎」蓋回去。毀損或未知版本保留原值不覆寫。

## 接入

```js
import { defineQuests, createQuestLog } from '../../shared/quest-log/quest-log.js';
const quests = defineQuests([{ floor: 24, id: 'board-shoelace', title: '鞋帶綁好再走',
  steps: [{ id: 'accept-at-board' }, { id: 'mark-nails' }, { id: 'deliver-harbor' }],
  reward: { id: 'item_f024_board_copy_shoelace' } }]);
const log = createQuestLog({ quests, flags: name => save.world_flags?.[name] });
await log.accept(24, 'board-shoelace');
await log.advance(24, 'board-shoelace', 'accept-at-board');   // 樓層判定完成時呼叫
const reward = await log.claim(24, 'board-shoelace');    // 只給一次，null 表示不發；發獎由樓層處理
log.entries();                                            // 日誌畫面：狀態與下一步
```

| 匯出 | 說明 |
| --- | --- |
| `defineQuests(list)` | 檢查定義（ID、步驟、旗標格式 `flag_fNNN_*`、重複），回傳 Map |
| `createQuestLog({quests, flags, storage, memoryOnly, key, readOnly, lock})` | 預設 `localStorage['aincrad-quest-log.v1']`；`memoryOnly:true` 為記憶體測試模式；`lock` 可換互斥實作 |
| `.accept(floor,id)`、`.advance(floor,id,step)` | 非同步，回傳 `Promise<{ok, missing}>`，`missing` 是讀不到的旗標 |
| `.claim(floor,id)` | 非同步，回傳 `Promise<獎勵物件 \| null>` |
| `.state(floor,id)` | `unknown`／`active`／`ready`／`done` |
| `.next(floor,id)`、`.entries()`、`.unknownFlags(floor,id)` | 查詢 |
| `.status`、`.warning`、`.exportJSON()` | 讀寫狀態與匯出 |

範例資料 `example-floor-024.js`：第 24 層任務板委託「鞋帶綁好再走」（原創補完，步驟拆分與獎勵 ID 為示範用）。

## 待確認

- 跨層旗標的存放與讀取方式（#386、RFC-0006 開放問題 5）。目前由樓層傳入 `flags()`，讀不到就列為待確認。
- 跨層任務由起始樓層維護整條任務（目前做法），還是各層只維護自己的步驟。
- 獎勵實際發放（Col、物品）屬 X04／X05，本模組只保證「只領一次」。

## 測試

```
node --test docs/shared/quest-log/tests/*.test.mjs
```

涵蓋：照順序完成不能跳步；中途重開繼續、交貨後重進只顯示已領獎、連按不重複領獎；分頁交錯不回退；兩個實例先後與交錯競爭只發一份獎勵；毀損 JSON、未知版本、`quests` 為陣列、寫入失敗都不發獎且保留原值；記憶體模式需明確指定；不同樓層同名任務不衝突；甲層接、乙層取件、甲層交貨，缺跨層旗標時列出待確認欄位；前置旗標、毀損存檔與唯讀模式。

_AI 協作聲明：使用 Claude Code 協助撰寫，依第 24 層層主指示提交；內容由作者確認。_
