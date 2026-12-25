# Floor 027 核心介面契約（js/core）

本文件說明 `js/core/` 提供給 `js/content/`、`js/visuals/` 與 `models/` 的介面。核心只讀取這些目錄，不修改它們。

## 座標系

- 單位為公尺，Y 軸向上。溪谷沿 +X 延伸，溪流約在 z = 0。
- 世界範圍：x ∈ [-46, 206]，z ∈ [-66, 66]。
- 七個區域（`zones.js` 的 `ZONES`）：

| id | 名稱 | 中心 (x, z) |
|---|---|---|
| plaza | 隆貝爾廣場 | (0, 20) |
| watchtower | 守望台 | (34, 30) |
| thermo | 測溫所 | (50, -26) |
| ravine | 溪谷巡查 | (90, 22) |
| guild | 公會聯絡所 | (14, -30) |
| corridor | 龍眠迴廊 | (130, 0) |
| boss | Boss 房 | (174, 0) |

- 玩家出生點：(0, 地形高度, 14)。主角 `hero_kirito` 身高 1.74 m。
- 地形高度：`getTerrainHeight(x, z)`。

## 內容模組 `js/content/index.js`

核心以 HEAD 探測此檔。不存在（404）時核心以內建的佔位內容獨立運作；存在時依序採用第一個可用的入口：

1. `initContent(ctx)`
2. `initFloor27Content(ctx)`，之後每幀呼叫 `updateFloor27Content(dt, state)`
3. `init(ctx)` 或 `default(ctx)`

模組存在但載入或初始化失敗時會拋出錯誤，不會靜默略過。

### ctx

| 欄位 | 說明 |
|---|---|
| `THREE`, `scene`, `camera`, `renderer` | Three.js 與場景物件 |
| `coreZones` | 核心 `ZONES`（見上表） |
| `zoneById` | id → 區域 |
| `zones` | 內容用區域座標：town、shoal、pine、silver、blackrock、mistwall、hut、corridor、arena |
| `npcPositions` | NPC 座標：shen、awu、tao、bai、lu、gu |
| `objectPositions` | 互動物件座標 |
| `monsterSpawns` | 怪物出生點 `{species, zone, x, z}` |
| `playerSpawn` | `{x, y, z}` |
| `getTerrainHeight` / `terrainHeight` | `(x, z) => y` |
| `collision` | `CollisionWorld`（boxes、cylinders、platforms） |
| `player` | `position`、`yaw`、`object`、`teleport(x, z, yaw?)` |
| `state` | 核心狀態（flags、zone、bossOn、bossHp、snow…） |
| `interact` | `add(item)`、`remove(id)`、`list()`，接入 S14 互動目標 |
| `audio` | `playSfx`、`playAt`、`addEmitter`、`removeEmitter`、`playBgm` |
| `feel` | S32：`landed(opts)`、`emit(name)` |
| `ui` | `say`、`closeDialog`、`toast`、`setObjective` |
| `save` | `world`、`write(patch)`、`persist()`、`setFlag(k, v)`、`markBossCleared()` |
| `savedContent` | 存檔中的 `floor027_world.content`，沒有則為 null |
| `boss` | 核心佔位 Boss：`object`、`position`、`hp`、`setActive(on)` |
| `loadModel(id, path)` | 路徑相對於 `docs/demos/floor-027/`，回傳 `gltf.scene` |
| `models` | 已載入的樓層模型結果 |
| `applyAtmosphere` | 固定為 `false`：核心自行管理天空、霧與曝光 |
| `events` | `on(name, fn)`、`emit(name, data)` |
| `sight` | 視線輔助 |

內容控制器若提供 `interact(id)`、`choose(optionId)`、`closeDialogue()`、`quests.dialogue`、`playerAttack`，核心會把互動、對話選項與攻擊轉交給它，並隱藏核心佔位 Boss。

## 模型清單 `models/MANIFEST.json`

核心會 fetch `models/MANIFEST.json`。格式可為陣列，或 `{ "models": [...] }` / `{ "assets": [...] }`。每筆：

```json
{ "id": "watchtower", "file": "vinish-watchtower.glb", "position": [34, 0, 30], "rotation": [0, 0, 0], "scale": 1, "landmark": "watchtower" }
```

- `file` 相對於 `models/`（也可寫 `models/...` 或絕對路徑）。
- `landmark` 指定要取代的程序化地標。
- 清單不存在時，核心改放 `models/` 內既有的 vinish 模型。注意：瀏覽器仍會對缺少的 MANIFEST.json 記錄一次 HTTP 404。

## 視覺模組 `js/visuals/index.js`（選用）

若存在，核心呼叫 `initFloor27Visuals(ctx)`，每幀呼叫回傳物件的 `update(dt, state)`。傳入 scene、camera、renderer、玩家、`getTerrainHeight`、`lamps`（街燈錨點）。

- PBR 雪石磚與暖光池預設開啟；天穹開啟；視覺模組不改天空與大氣。
- 視覺 HUD 預設關閉，避免與核心面板重疊；`?vhud=1` 可開啟。

## `window.__demo`

```js
window.__demo = { renderer, scene, camera, setView, clearView, views, player, getTerrainHeight, zones, state, collision, sky, nearWeather, audio, visuals, ready }
```

- `setView(name | { camera: { position, target }, name })`：鎖定驗收鏡頭，跟隨鏡頭不會覆寫。
- `clearView()`：回到第三人稱跟隨鏡頭。
- `?view=<name>` 可直接指定視角。
- 視角名稱：plaza、watchtower、thermo、ravine、guild、corridor、boss、overview。

## 網址參數

- 雪景預設開啟；`?snow=0` 關閉近景雪與天空天氣。
- `?shot=1`、`?nolinkstart` 或 webdriver 會略過 LINK START。
- `?dynres=0` 關閉動態解析度。
