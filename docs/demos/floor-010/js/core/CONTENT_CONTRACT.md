# 第 10 層核心 ↔ 內容／視覺模組介面契約（乾淨重寫架構）

核心：`docs/demos/floor-010/js/core/`  
內容：`docs/demos/floor-010/js/content/index.js`（直接靜態匯入，不使用目錄探測，完全相容 GitHub Pages）  
視覺：`docs/demos/floor-010/js/visuals/index.js`（依 `js/visuals/VISUALS_CONTRACT.md` 直接靜態匯入）

## 1. 內容模組匯入契約（`js/core/contentBridge.js`）

核心以靜態 ES import 載入：

```js
import {
  initFloor10Content,
  updateFloor10Content,
  onSave,
  onLoad,
  i18n,
  t,
} from '../content/index.js';
```

### 初始化 `ctx`

```js
{
  THREE, scene, camera, document,
  player, state,            // 主角狀態物件（px, pz, yaw, php, maxHp, iframeT, flags...）
  getPlayerPosition(),      // 回傳 { x, y: 0, z }
  createGroundWarn,         // 共用 S43 預警工廠（docs/shared/ground-warn/ground-warn.js）
  audio: { play(name), playAt(url, [x, y, z], opts) },
  hud: { toast(text), dialog({ title, text, choices }), showClear(text) },
  damagePlayer(amount),
  setFlag(name, value),
  locale: 'zh-TW',
}
```

### 每幀 `updateFloor10Content(dt, state)`

```js
{
  player: { x, z, px, pz, yaw, hp, maxHp, php, iframeT, running },
  hour,        // 遊戲小時（0–24 浮點數）
  weather,     // 天氣 id
  zone,        // 'town' | 'approach' | 'labyrinth' | 'boss_arena'
  paused,      // 系統選單或對話開啟時為 true
  noise,       // 0.15–1.0（待機／步行／奔跑／攻擊）
  iframeT,     // 閃避無敵剩餘秒數
  input: {
    interactPressed,
    attackPressed,
    burstPressed,
    switchPressed,
    feintPressed,
    parryPressed,
    dodgePressed,
  },
}
```

### 存檔與讀檔

- 存檔時核心呼叫 `onSave()`，把結果寫入全塔共用存檔 `aincrad-save` 的 `floor010_world.checkpoint.content`。
- 讀檔時核心讀回 `checkpoint.content` 並呼叫 `onLoad(data)`。

## 2. 視覺模組接線（`js/visuals/index.js`）

- 在 `renderer.compileAsync` 預編譯**之前**呼叫 `initFloor10Visuals`，讓固定 4 盞 PointLight 光源池與主角補光一併編譯。
- 主角補光／輪廓光完全交由 `visuals.bindHero(group)` 管理；核心不再另建主角補光。
- SAO HUD（HP/SP、圓形小地圖、底部技能列、0–9 機位列、全層傳送地圖）由 `js/visuals/sao-hud.js` 負責；核心僅保留共用系統選單（`aincrad-ui`）與輕量對話／提示框。

## 3. `window.__demo` 與機位

- 場景與世界建好後立即暴露 `window.__demo = { renderer, scene, camera, setView }`。
- 支援 `acceptance.json` 全部 5 個機位（`taketori-town`、`torii-approach`、`bamboo-labyrinth`、`boss-arena`、`snow-town`）與 0–9 機位列。
