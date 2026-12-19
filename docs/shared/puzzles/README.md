# 共用解謎小遊戲

任務或生活技能需要「解開機關」時用的小遊戲。只管規則，不含畫面；要現成畫面可另外載入 `puzzle-panel.js`。各樓層用同一套操作，玩家不必每層重學。

## 四種遊戲

| 類型 | 建立 | 輸入 | 用途舉例 |
|---|---|---|---|
| `bulls-cows` 1A2B | `createBullsCows({length,unique,maxTries})` | `input('0123')` → `{a,b}` | 密碼鎖、暗號 |
| `lights-out` 燈陣 | `createLightsOut({size,presses,maxMoves})` | `input(x,y)` | 機關板、符文陣 |
| `sequence` 順序記憶 | `createSequence({length,symbols,maxFails})` | `input(symbol)` | 鐘聲順序、儀式步驟 |
| `timing-bar` 時機條 | `createTimingBar({speed,zone,target,attempts})` | `input()` | 調製火候、釣魚收線 |

- 長度 3–6；燈陣以隨機按壓產生，一定有解。
- 時機條回傳 `quality`：`poor`、`normal`、`good`、`perfect`，可直接當生活技能（S17）配方成品的品質。`qualityOf(distance, zone)` 可單獨使用。
- 也可用 `createPuzzle(type, opts)` 依類型建立。

## 共通介面

- `state`：目前狀態；`result()` → `{done,status,fails,skipped}`，`status` 為 `playing`、`solved`、`failed`、`skipped`。
- 輸入錯誤回傳 `{ok:false, reason}`，不丟錯。
- 亂數 `rng` 與時間 `now` 由呼叫端注入，測試可重現。

## 提示與跳過

避免玩家卡關：
- `hintAfter: N`：失敗 N 次後 `canHint()` 為真，`hint()` 給一步提示。
- `skipAfter: N`、`skipCost`：失敗 N 次後可 `skip()`，回傳 `{ok:true, cost}`。費用由樓層自己扣，模組不扣。
- 0 表示不開放。

## 存檔

`toJSON()` 存成一般物件，含版本 `v`。讀回用 `loadPuzzle(data, {rng, now})`，版本或類型不符回傳 `{ok:false}`。存檔內含答案，畫面不要直接顯示。共用存檔定案（#386）前由樓層自行保存。

## 畫面（可選）

`mountPuzzlePanel(parent, game, {onDone, labels})` 建立簡單面板，按鈕至少 56px，方便觸控。用 CSS 變數 `--pz-bg`、`--pz-fg`、`--pz-accent`、`--pz-on`、`--pz-tap` 換配色與按鈕大小。

## 測試

```
node --test docs/shared/puzzles/tests/
```
