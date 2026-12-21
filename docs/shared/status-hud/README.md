# 共用狀態顯示層（status-hud）

畫面上「看的部分」：血條、等級與經驗、狀態效果圖示、快捷欄與金錢、怪物血條與名牌、連擊數、傷害數字、劍技名稱、地名、目前目標、訊息、按鍵說明，以及選單裡的背包頁和任務記錄頁。來源：第 24 層。

觸控操作（搖桿、技能鍵、輪盤、互動鍵）由 [aincrad-hud](../aincrad-hud/README.md) 負責，本模組不改它、不碰 `.th-*` 元素。兩者可以同時使用：

| | aincrad-hud | status-hud |
| --- | --- | --- |
| 內容 | 觸控按鈕與手指追蹤 | 狀態顯示與選單頁 |
| 輸入 | `bridge.send` 動作事件 | 只送 `item.use` 與 `menu.*`，另有一個收合說明的按鍵 |
| 圖層 | `.th-root`，z-index 40 | `.sh-root`，z-index 30 |
| 樓層資料 | 不讀 | 不讀，全部由設定物件和 `render(state)` 傳入 |

`<html data-hud="shared">` 時，`status-hud.css` 會讓出觸控 HUD 左上角的按鈕，並隱藏重複的血條（觸控 HUD 有自己的血條）。

## 檔案

| 檔案 | 內容 |
| --- | --- |
| `status-hud.js` | `createStatusHud(config)`：建立或接手各部分，`render(state)`、`tick(dt)`。 |
| `pages.js` | `createMenuPages({send,icon,labels})`：回傳 `bag(view)`、`log(view)` 兩個頁面節點。 |
| `status-hud.css` | 模組自己建立的 `.sh-*` 元素的外觀。顏色用 `--sh-*` 變數。 |
| `example.html` | 不載入任何樓層的示範頁。 |
| `tests/` | `node --test "docs/shared/status-hud/tests/*.test.mjs"` |

## 用法

```html
<link rel="stylesheet" href="../../shared/status-hud/status-hud.css">
```

```js
import { createStatusHud } from '../../shared/status-hud/status-hud.js';

const status = createStatusHud({
  name: '85F',                                  // 寫在 .sh-root 的 data-floor
  labels: { currency: 'Col', combo: '連擊' },   // 覆寫 DEFAULT_LABELS
  colors: { accent: '#ffda92', hp: '#7fdc8f' }, // 覆寫 DEFAULT_COLORS，成為 --sh-accent 等變數
  icon: id => null,                             // 物品圖示，回傳節點或 null
  send: event => bridge.dispatch(event),        // 快捷欄按下時收到 {id:'item.use',item}
});
// 每幀
status.tick(dt);
status.render({
  place, objective, warning, message, hints: ['WASD 行走'], ready, status: '',
  hp: { now, max }, growth: { level, exp, need }, wallet,
  effects: [{ id, name, glyph, left, share, text }],
  quick: [{ id, name, count, left, slot }],
  combat: { count, left, title: { name, x, y, age }, numbers: [{ id, value, heavy, x, y, age }],
            foes: [{ id, name, level, share, weak, named, x, y }] },
});
```

所有欄位都可以省略；省略的部分會隱藏。座標 `x`、`y` 是 0 到 1 的畫面比例。

### 沿用樓層自己的版面

已經有自己 HTML 與 CSS 的樓層，可以把節點交給模組，模組就不建立那一部分，外觀維持原樣：

```js
createStatusHud({ nodes: { hp: document.querySelector('#hp'), place: document.querySelector('h1'), /* … */ } });
```

節點內部結構需要和模組建立的一致：`hp` 為 `span,i,b`，`level` 為 `b,i,small`，`combo` 為 `b,文字,i`，`quick` 第一個子元素為 `b`。第 24 層就是這樣接入的。

### 選單頁

```js
import { createMenuPages } from '../../shared/status-hud/pages.js';
const pages = createMenuPages({ send, icon });
panel.replaceChildren(pages.bag(view.bag));   // 或 pages.log(view.log)
```

## 不在這裡

- 觸控按鈕與動作橋接：aincrad-hud。
- 選單外框：`docs/shared/aincrad-ui/menu.js`。
- 裝備、存檔、教學、技能書、地圖等頁面內容：仍由各樓層自己畫。
