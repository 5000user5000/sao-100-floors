# 共用觸控 HUD（aincrad-hud）

[試驗頁 Demo](index.html) · 討論：Issue #355 · 動作識別碼：[RFC-0004](../../../rfcs/0004-unified-desktop-input.md) · 事件約定：#355「共用動作事件對照表 v0.1 · Draft」

> 狀態：**第一版**，依 #355 站長定案製作：獨立模組（跟 `aincrad-ui` 分開）、橫向為建議預設並有直向版面、遵守 safe-area、搖桿常駐半透明且按下處即起點、動作一律用 RFC-0004 識別碼、不為單一樓層加按鈕、互動提示不擋右下拇指區、玩家可自訂位置／大小／透明度並可恢復預設。還沒有樓層接入；本模組不修改 `aincrad-ui`。

## 檔案

| 檔案 | 內容 |
| --- | --- |
| `hud.js`／`hud.css` | HUD：畫出觸控按鈕、追蹤每根手指、編輯模式。只呼叫 `bridge.send`。 |
| `action-bridge.js` | 橋接器：把手指與按鍵轉成 RFC-0004 動作，同步呼叫樓層的 adapter。 |
| `layout-prefs.js` | 玩家自訂版面的讀寫與檢查（不碰 DOM）。 |
| `index.html`／`demo.js`／`demo.css` | 試驗頁：一個小場景加測試清單，只驗證操作手感，沒有戰鬥。 |
| `tests/` | Node 單元測試：`node --test "docs/shared/aincrad-hud/tests/*.test.mjs"` |

## 分工

```
手指 ─▶ hud.js ───────┐                    ┌─▶ adapter.dispatch({id, phase, time, …}) → 'accepted'|'rejected'|'unsupported'
                      ├─ bridge.send(訊息) ─┤
鍵盤 ─▶ bindKeyboard ─┘  action-bridge.js   └─▶ adapter.reset(reason)
```

- **HUD** 畫出所有觸控按鈕，處理命中區與滑出，只呼叫 `bridge.send`。
- **橋接器**處理八向、短長按、多來源合併與單一來源取消。
- **樓層**只實作 adapter，並透過 HUD 登記內容（互動目標、技能圖示、輪盤、隊伍、小地圖）。3D 場景仍由樓層自己畫。
- 戰鬥不暫停、不減速：輪盤或面板開著時，搖桿照常移動。

## 接入方式

```html
<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no, viewport-fit=cover">
<link rel="stylesheet" href="../../shared/aincrad-hud/hud.css">
```

```js
import { createTouchHud } from '../../shared/aincrad-hud/hud.js';
import { createActionBridge, bindKeyboard } from '../../shared/aincrad-hud/action-bridge.js';

const bridge = createActionBridge({
  dispatch(e) {                       // 同步回傳一個字串，不重送、不借鍵
    if (e.id === 'move.forward') { /* start / stop */ return 'accepted'; }
    if (e.id === 'camera.look') { yaw -= e.dx * k; pitch += e.dy * k; return 'accepted'; }
    if (e.id === 'world.interact') return canUse(e.target) ? (use(e.target), 'accepted') : 'rejected';
    return 'unsupported';
  },
  reset(reason) { /* 結算到重設當下，停止移動與疾跑 */ },
}, { scheme:'b', holdMs:180, deadzone:.18 });

const hud = createTouchHud({ bridge, trapBack:true });
const keyboard = bindKeyboard(bridge, {   // 桌面：WASD、F、左 Shift、Space、Esc
  getInteractTarget:() => hud.firstInteract,
  isEnabled:() => !hud.editing && !menuOpen,   // 編輯按鍵配置或模態面板開著時停用遊戲鍵與 Esc（面板自己處理 Esc）
});
// 開啟模態面板時：menuOpen = true; keyboard.release();   // 立刻取消按著的鍵（含左 Shift 的長按計時）

hud.registerInteract({ id:'ladder', label:['攀爬','Climb'], icon:'up' });
hud.setSkills([{ id:'slash', label:['劍技','Skill'] }, { id:'nova', label:['爆發','Burst'] }]);
hud.setWheel([{ dir:'up', id:'combat.parry', label:['彈反','Parry'] }]);
hud.setParty([{ slot:1, id:'p1', label:['劍士','Fencer'], active:true }, { slot:2, id:'p2', label:['槍兵','Lancer'] }]);
hud.setMinimap(myRadarCanvas); hud.showMinimap(prefs.radar);
hud.setAnchor(px, py);                // 每幀：角色在畫面上的位置，互動提示貼在旁邊
```

`createTouchHud` 選項：`bridge`（必填）、`root`、`stickRadius`（56）、`idleMs`（3500）、`debug`、`trapBack`、`minimapSize`（96）、`storage`（預設 `localStorage`；`null` 不存）、`onEditEnd`。

`hud.destroy()`：先取消這個 HUD 持有的所有輸入（以 `reset('destroy')` 通知橋接器，不補送 `stop`），再解除全域監聽、`onDispatch` 訂閱與每幀排程；之後同一根手指放開不會再送任何事件。可重複呼叫。

**鍵盤焦點規則（RFC-0004「同鍵與輸入優先順序」第 2、4、6 點）**：瀏覽器組合鍵（Ctrl／Meta／Alt＋鍵）不攔截、不送動作，已按住的移動保留。`bindKeyboard` 遇到輸入法組字中（`isComposing`、`keyCode` 229）、焦點在文字輸入類控制項（文字型 `input`、`textarea`、`select`、`contenteditable`、`role=textbox／combobox／slider` 等），或 `isEnabled()` 回 `false`（模態面板、HUD 編輯模式）時完全不處理：不 `preventDefault`、不送動作，全域選單鍵 Esc 也不送，並放開所有按著的遊戲鍵。焦點在場景內的非模態按鈕類（`button`、`a[href]`、`summary`、`role=button／menuitem／tab` 等）時不打斷移動，WASD 照常；只有 Space、Enter、Tab 與方向鍵留給控制項。模態面板自己的 Esc 由面板處理：HUD 編輯模式按 Esc＝完成編輯，不送 `ui.back`。停用時不等下一個按鍵：模態面板開啟時呼叫 `bindKeyboard` 回傳值的 `release()`，立刻取消鍵盤持有的來源（含左 Shift 的長按計時），之後放開不送 tap／hold；沒呼叫的面板，有鍵按著時每幀檢查一次 `isEnabled()`，下一幀內取消；停用期間放開的鍵一律送 `cancel`。只取消鍵盤自己的來源，同時按著的觸控鍵保留。

## 動作約定（對照表 v0.1）

| 動作 | 觸控 | 派送 |
| --- | --- | --- |
| `move.forward/left/back/right` | 左半邊浮動搖桿 | 各軸除以半徑並夾在 [−1,1]（右正、下正），長度 ≤ 0.18 歸零，正規化後分量 ≥ sin(π/8) 即啟用該軸，八向。方向改變時依 forward、left、back、right 順序先送所有 `stop` 再送 `start`。多個來源（觸控、WASD）同一方向時，第一個來源送 `start`、最後一個離開才送 `stop`。被拒的 `start` 不送孤立 `stop`。 |
| `camera.look` | 右半邊空白處拖曳 | 按下只記起點；每筆非零位移送 `fire`，附 `dx`、`dy`（CSS px，右正下正，不乘裝置像素比或幀時間）；放開不送。 |
| `world.interact` | 角色旁的提示 | 只認第一個來源。觸控在同一顆按鈕內放開才送一次 `fire`（附 `target`）；滑出即作廢，滑回不復活；放開時再用放開座標和按鈕當下的範圍核對一次，在外面放開（包括手指沒動、提示跟著角色移走）同樣作廢。鍵盤 F 按下立即送 `fire`。按著的目標消失時 HUD 先撤銷這根手指。 |
| `move.sprint` | 閃避鍵 | 首按到最後放開共用計時。**B**（預設）：按下送 `tap`，達 180 ms 送 `hold`，最後放開時若 `hold` 已受理送 `stop`。**A**：達 180 ms 送 `hold`、放開送 `stop`；未達門檻放開才送 `tap`。滑出按鈕即取消該來源。 |

- 沒有 `cancel` 階段。旋轉、切到背景、失焦時送 `{type:'reset', reason}`（`orientation`／`hidden`／`blur`），橋接器清空所有來源後呼叫 `adapter.reset(reason)`，不再派送 `stop`。
- 單一手指的系統取消（`pointercancel`）只釋放這根手指持有的操作。
- 手指「滑出」以按鈕外框再加 12 px 判定；閃避鍵在外面放開等同滑出。
- `move.sprint` 的 `hold` 附 `thresholdMs`（判定門檻）、`graceMs`（這次多等的時間）、`heldMs`（送出當下距按下的時間），判定門檻和實際派送延遲分開記錄。`grace` 只用在觸控來源：只有鍵盤 Shift 按著時不延後。
- **與對照表的差異（待討論）**：低階手機主執行緒忙時，放開事件可能晚 30–100 ms 才送到。HUD 量測最近 16 筆按下／放開的送達延遲，`tick` 附上 `grace`（上限 150 ms），橋接器等到 `180 + grace` ms 才主動送 `hold`；短長按仍只依事件時間戳判定。

### 表外的動作（依 RFC-0004，還沒進 v0.1 對照表）

- **跳躍** `move.jump`：按下送 `start`，最後一個來源放開才送 `stop`（只在 `start` 被受理時）；觸控鍵與 Space 共用來源。按住期間滑出不中斷，讓支援飛行的樓層可以「按住上升」。
- **攻擊** `combat.attack`：按下送 `fire`。
- **技能鍵 2 顆，對齊 RFC-0004 的 E／Q**：劍技 `combat.skill`、爆發 `combat.burst`，按下各送 `fire`。樓層用 `setSkills([劍技, 爆發])` 登記圖示與名稱；沒登記的鍵半透明。三格以上的快捷欄不佔觸控鍵，由輪盤或樓層自己處理。
- **輪盤** `ui.wheel`：按住輪盤鍵就在畫面中央展開；超過 22 px 死區後只看相對按下點的角度（四個 90° 扇區）。按下送 `start`；放開時用放開座標再算一次方向（上滑後直接回中心放開＝取消），送 `stop`（附 `dir`、`select`，沒選到時為 `null`＝取消），選到時再對該動作送 `fire`（附 `via:'wheel'`）。`start` 被回 `rejected` 或 `unsupported` 時不展開、不提交任何選項。
- **隊友** `party.select`：只有樓層用 `setParty([{slot, id, label, active}])` 登記了隊伍才出現。最多 4＋特殊第 5 位，點頭像送 `fire`（附 `slot`、`member`）。
- **選單與返回** `ui.back`：左上角選單鍵與 Esc 送 `fire`。`trapBack:true` 時，Android 系統返回手勢也改送 `ui.back`（附 `via:'system-back'`）：使用者觸控時 `history.pushState` 多放一層，樓層回 `accepted` 就留在頁面，回其他值才照瀏覽器原本行為離開。限制：Chrome 會略過沒有使用者操作就加入的歷史紀錄，所以連按兩次返回、中間沒碰螢幕時，第二次會直接離開；iOS 邊緣滑動不保證觸發。

## 版面

- **橫向（建議預設）**：HP 與選單鍵在左上；搖桿在左下（常駐半透明，閒置降到 35% 但不消失，按下處即起點）；右下拇指區採常見的手機動作遊戲配置：攻擊最大、偏右下，閃避在最角落，跳躍在攻擊右上，輪盤在攻擊上方偏左，劍技與爆發在攻擊左側；小地圖槽在右上，隊友頭像排在小地圖左邊一橫排；互動提示貼在角色右側。
- **直向**：同一組按鍵依畫面寬度等比縮小（不小於 0.36 倍草圖比例），所有觸控目標仍 ≥ 48 CSS px；若碰到搖桿待機位置就把待機位置往上移。隊友頭像改成右側一欄（排在小地圖下方）；互動提示改到角色正下方，並夾在拇指區與搖桿上方。HP 條寬度限制在畫面 44%。
- 隊友頭像的排法由程式判斷：右側放得下一欄就一欄，放不下就右上一橫排（實測橫向 941×415 一欄只有 167 px，4 位要 216 px）。
- **safe-area**：所有位置都避開 `env(safe-area-inset-*)`。實機量測：ROG Phone 6D 全螢幕直向 411×932、橫向 932×411，四邊都是 0（無瀏海、全螢幕時手勢條隱藏）；有瀏海或打孔鏡頭的手機還沒在實機量過。
- 按鍵外層只用 `transform: translate3d` 定位（合成層、不重排）；按下時只有內層 `.th-face` 變色與微縮，位置不動。
- **小地圖槽**：HUD 不畫地圖，只在右上角提供圓形容器。樓層用 `setMinimap(el)` 放入自己的小地圖，再依自己的設定（例如共用選單的 `prefs.radar`）呼叫 `showMinimap(true／false)`。容器不接觸控，在上面拖曳照樣轉鏡頭。

## 玩家自訂（位置、大小、透明度）

- `hud.editLayout(true)` 進入編輯模式：遊戲輸入暫停（先送 `reset`，放開所有按著的鍵），拖曳任何按鍵即可移動；點一下選取後可調大小（60–160%）、透明度（20–100%）或「重設這一項」；「全部恢復預設」重設目前方向；「完成」離開。拖出畫面時會夾回 safe-area 內。
- 可調項目：搖桿、攻擊、劍技、爆發、閃避、跳躍、輪盤、選單、隊友頭像（整組）、小地圖槽。
- **直向、橫向各存一份**，因為兩種方向的預設位置完全不同。
- 存在瀏覽器 `localStorage` 的 **`aincrad-hud.layout.v1`**，跨樓層共用，跟樓層存檔（例如 `sao_save_state`）分開，只存版面。格式：`{ v:1, portrait:{ 項目:{dx,dy,scale,opacity} }, landscape:{…} }`，`dx`／`dy` 是相對預設位置的 CSS px。資料壞掉或版本不符時回到預設；跟預設相同的項目不存，全部是預設時刪掉這個鍵。
- 其他 API：`hud.resetLayout('portrait'|'landscape')`（不給參數＝兩個方向都重設）、`hud.editing`、`hud.layoutPrefs`。
- **入口**：試驗頁放在「測試清單」裡（`?edit=1` 可直接進入）。如果站長覺得合適，或許可以在 `aincrad-ui` 的設定頁加一個「調整觸控按鍵」項目，按下時呼叫 `hud.editLayout(true)`；本模組不會去改 `aincrad-ui`，這只是建議。

## 測試

- 測試（不需要安裝套件，Node 22 以上；HUD 與鍵盤的測試會用本機的 Chrome 無頭模式跑，找不到 Chrome 時自動略過，可用 `CHROME_PATH` 指定）：`node --test "docs/shared/aincrad-hud/tests/*.test.mjs"`。涵蓋橋接器（八向、多來源、短長按 A／B、grace、滑出、跳躍、互動、`ui.back`、重設、adapter 例外）、版面偏好（讀寫、壞資料、範圍、直橫分開、恢復預設、夾在畫面內），以及 HUD 與鍵盤（放開座標核對、輪盤開啟被拒、輪盤放開時重算方向、按住時銷毀再重建、組合鍵／組字、文字輸入類與按鈕類焦點、編輯模式停用遊戲鍵與 Esc、停用時取消鍵盤閃避來源但保留觸控來源、焦點切換不卡鍵）。
- 試驗頁：`?debug=1` 顯示指標、派送紀錄、safe-area、重設次數；`?party=0` 單人樓層；`?radar=0` 關閉小地圖；`?dodge=a` 切換閃避方案；`?edit=1` 直接進入編輯模式。

## 尚未包含

攻擊、技能、輪盤的實際戰鬥；長按頭像切換並放爆發（`party.burst`）；雙指縮放鏡頭；落下鍵（`move.drop`）；改鍵；滑鼠右鍵疾跑與鎖鼠轉鏡；樓層接入（第 1 層的左下雷達還沒搬進小地圖槽）；有瀏海手機的實機 safe-area 量測。

## 授權

程式碼依本專案 [`LICENSE-CODE`](../../../LICENSE-CODE)，文件與說明文字依 [`LICENSE-CONTENT`](../../../LICENSE-CONTENT)（CC BY-SA 4.0）。

---

**English summary.** `aincrad-hud` is a shared touch HUD kept apart from `aincrad-ui`. The HUD draws every touch control and only calls `bridge.send(msg)`; `createActionBridge(adapter)` turns finger and key sources into RFC-0004 actions per the #355 mapping table v0.1 (8-way `move.*` start/stop, `camera.look` fire with CSS-px deltas, `world.interact` on release inside, `move.sprint` with a shared 180 ms timer and schemes A/B). Outside the table: `move.jump` start/stop, `combat.attack`, `combat.skill`/`combat.burst` (E/Q), the `ui.wheel` direction wheel, `party.select` avatars (only when a floor registers a party) and `ui.back` from the top-left menu button, Esc and, with `trapBack`, the Android back gesture. Landscape is the recommended default; portrait scales the thumb cluster, stacks party avatars in a column and moves the interaction prompt below the character. Safe-area insets are respected. A floor-provided minimap goes into a top-right slot. Players can drag, resize and fade every control in an edit mode (`hud.editLayout(true)`), with per-item and full reset; the layout is stored per orientation in `localStorage` under `aincrad-hud.layout.v1`, separate from floor saves. Unit tests: `node --test "docs/shared/aincrad-hud/tests/*.test.mjs"`.
