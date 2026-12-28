# Floor 27 視覺模組整合契約（js/visuals）

給隊長：把本目錄接進 `js/core/` 的說明。本目錄只新增檔案，沒有修改 `index.html`、`js/core/`、`js/content/`、`models/`、`acceptance.json`。

## 檔案

| 檔案 | 內容 |
|---|---|
| `index.js` | 進入點：`initFloor27Visuals(ctx)`、`updateFloor27Visuals(dt, state)`、`getFloor27Visuals()`、`disposeFloor27Visuals()`，並重新匯出下列三個模組的所有匯出 |
| `snow-cobble-pbr.js` | 雪地濕石磚 PBR、屋頂積雪、深橙暖窗、暮夜微紫地平線天空、艾恩葛朗特上層鋼骨天穹、固定暖光 PointLight 池、主角輪廓補光 |
| `combat-vfx.js` | 亮藍刀光拖尾、雙語技能名浮字、彈跳傷害數字、多邊形碎片消散＋溶解、EXP/Col 浮字、S43 地面預警、磐瞳 Boss 結算演出 |
| `sao-hud.js` | SAO HUD：左上 HP/SP＋環境感測條、右上圓形小地圖、底部弧形技能列、底部 0–9 機位列、全層傳送地圖（含篩選） |

Three.js 不在本目錄內 import 靜態路徑：各模組都由參數 `THREE` 注入。`index.js` 先用 `ctx.THREE`，沒有時才 `await import('three')`，會經由 `floor-027/index.html` 的 importmap 解析到 `../floor-041/three.module.min.js`（與 `js/core/main.js` 的 `import * as THREE from 'three'` 相同）。

## 1. 掛載

```js
import { initFloor27Visuals, updateFloor27Visuals } from '../visuals/index.js';

const visuals = await initFloor27Visuals({
  THREE,                 // 建議傳入；省略時自動 import('three')
  scene, camera, renderer,
  player,                // 主角：Object3D，或 {x,y,z,yaw}，或 {pos:{x,y,z}}
  playerObject,          // 可選：要套輪廓 emissive 的主角 Object3D（預設若 player 是 Object3D 就用它）
  getTerrainHeight,      // 可選：S43 預警與光柱貼地用 (x,z)=>y
  lamps,                 // 可選：街燈錨點 [{x, y, z, intensity, radius, distance, decay, color, priorityBoost}]
  lang: 'zh-TW',         // 或 'en'
  snow: true,            // 可選；省略時讀 ?snow=0
  modules: { pbr: true, vfx: true, hud: true },
  pbr: {
    materials: true,
    lamps: [...],
    cobble: { repeat: 1, texScale: 0.25, snowAmount: 1, lampGain: 1 },
    roof: {}, window: {},
    sky: false,          // 預設 false：保留 floor-027 預設雪夜天空與降雪
    canopy: true,        // 上層鋼骨天穹（線框＋薄殼，2–3 draw calls）
    canopyOptions: { center: [80, 0, 0], radius: 300, height: 150, shell: true },
    heroLight: true,
    lightPool: true,     // 固定 4 盞暖光 PointLight
    applyAtmosphere: false, // true 時把 scene.fog 顏色往 0x162647 靠 35%，dispose 還原
  },
  hud: {
    points, cameraPresets, skills, world,
    onSkillTrigger(skill, id) {},
    onCameraPreset(preset, key) {},   // 隊長在這裡呼叫 setView / 套用 preset.pos/target/fov
    onTeleport(point, id) {},
    keyboard: true,      // M 開關地圖、Digit0–9 選機位
    cameraKeys: true,
  },
});

// 主迴圈
visuals.update(dt, state);      // 或 updateFloor27Visuals(dt, state)
```

回傳 handle：`{ THREE, pbr, vfx, hud, snow, update, setLang, setLamps, handleEvent, dispose }`。
重複呼叫 `initFloor27Visuals` 會先 dispose 前一個實例（除非 `ctx.allowMultiple`）。

## 2. update 的 state

所有欄位都可省略。

```js
{
  player: Object3D | {x,y,z,yaw} | {pos:{x,y,z}} | {position:{x,y,z}},
  playerYaw: 0,               // 弧度，0 朝 +z；給輪廓光與小地圖箭頭
  timeScale: 1,               // 乘到 VFX 的 dt（Boss 結算慢動作由 VFX 內部處理，可讀 vfx.timeScale）
  events: [ {type:'hit', position, damage, crit}, ... ],  // 可選，見 §3.2

  // HUD
  name: 'Kirito', level: 27,
  hp: { now, max },  sp: { now, max },
  zone: '隆貝爾廣場' | { zh, en },
  env: { temperature, snowfall, visibility, lanternResonance, breath, zone },
  enemies: [ { x, z, alive, boss } ],
  boss: { x, z },
  pois: [ { x, z, category } ],
  teleportPoints: [ ... ],
  skills: [ { id, key, zh, en, sp, cooldown, cdLeft, active } ],
  activeSkill: 'main',
  activeCamera: '1',
  minimapScale: 1,
  hud: { ... },               // 可選：只給 HUD 的覆寫欄位
}
```

座標：使用 `js/core/zones.js` 的公尺座標（隆貝爾廣場 x 0, z 20；Boss 房 x 174, z 0）。

## 3. combat-vfx.js

### 3.1 API（`visuals.vfx`）

| 呼叫 | 說明 |
|---|---|
| `slashTrail({ position, yaw, radius=1.6, arc, tilt, color='kirito', life=0.16 })` | 程序弧形揮砍；`color` 可為 `'kirito'`/`'blue'`（#5ab8ff）、`'pale'`、`'asuna'`、`'yuuki'`、`'red'` 或 `'#rrggbb'`。回傳 trail |
| `slashTrail({ color })` 後逐幀 `trailSample(trail, hilt, tip)`，結束 `trailEnd(trail)` | 依真實劍柄／劍尖取樣的緞帶 |
| `hitSpark(position, { heavy })` | 命中火花 0xffdf9e |
| `skillCallout(name, position, { lang, life=1.3, offsetY=2.4 })` | `name` 為字串或 `{ zh, en }`；主行顯示目前語言，副行顯示另一語言 |
| `damageNumber(position, value, { kind })` | `kind`: `'normal'`（24px 白）、`'crit'`/`'heavy'`（36px 金）、`'heal'`（綠 +）、`'block'`（淡藍，值為 0 時顯示「格擋 / BLOCK」）、`'hurt'`（紅）。最多 14 個，0.9 s，彈跳弧線 |
| `polygonShatter(position, { count=36, exp, col, target, life=1.2, dissolveDelay, dissolveDuration=0.9 })` | SAO 多邊形碎片（單一 InstancedMesh）；給 `target` 時同時做第 74 層噪聲溶解；給 exp/col 時同時出浮字 |
| `dissolveTarget(target, { delay=0, duration=0.9 })` | 只做溶解 |
| `rewardText(position, { exp, col, life=1.8 })` | 「+8120 EXP   +1000 Col」浮字 |
| `telegraph(area, { color, elite, duration, id })` | S43 預警。`area`：圓 `{x,z,radius,y?}`、扇形 `{x,z,radius,facing,halfAngle}`、直線 `{x,z,facing,length,width}`，與 `js/content/combat.js` 的 `coversArea` 相同（facing 0 → +z，π/2 → +x）。回傳 `{ progress(0..1), follow({x,z,y,facing}), land(), cancel(), hide(), covers(x,z), mesh }`。給 `duration` 時自動依時間填滿並在結束時 land |
| `bossSettlement(position, { title, banner='CONGRATULATIONS', exp, col, target, pillars=6, shards=120, slowmo=0.25, slowmoTime=0.9, life=5.5 })` | 磐瞳結算：慢動作、白閃、碎片爆散、光柱環、CONGRATULATIONS／擊破橫幅 |
| `endSettlement()`、`clear()`、`dispose()`、`setLang(l)`、`stats()` | |

`js/content/combat.js` 已經有自己的 S43 telegraph（`createTelegraph`）。若不想重複顯示，二擇一：沿用 combat.js 的，或在建立 CombatSystem 時不讓它畫、改由這裡畫。

### 3.2 事件轉接

`visuals.handleEvent(ev)` 或 `state.events = [...]`：

| ev.type | 使用欄位 |
|---|---|
| `hit` | position/at/{x,y,z}, damage, crit, heavy |
| `playerHurt` | position, damage |
| `parried` / `block` | position, damage |
| `heal` | position, amount |
| `skill` | position, name {zh,en}, trail {...} |
| `kill` | position, exp, col, target |
| `telegraph` | area, windup |
| `bossDefeated` / `bossClear` | position, 其餘同 bossSettlement 選項 |

## 4. snow-cobble-pbr.js

`visuals.pbr` 提供：

- `materials.snowCobble`：濕雪石磚。MeshStandardMaterial（與守燈廊相同，不用 clearcoat），roughness 0.86、metalness 0.04、envMapIntensity 0.82。貼圖為執行期程序 canvas（512²）：albedo、法線、粗糙度、AO、高度。
  - 石縫嵌雪用高度混合 `f027HeightLerpSnow`；雪與石交界濕暗邊乘 `vec3(0.76,0.80,0.88)`。
  - 裸露石磚頂面薄冰釉面粗糙度 `mix(0.27, 0.15, clamp(warmLamp*1.45, 0, 1))`，燈下更滑；釉面 metalness 加 0.075。
  - 雪的粗糙度不低於 0.88。
  - 暖街燈反射：以最多 8 個燈錨點 uniform 計算燈下暖光池、石頂高光（pow 16）與方向性各向異性光條（aT 0.44、aB 0.24、Fresnel 3.4、40–92 m 淡出），不加 Draw Call、不加燈。
  - 雪的冷藍次表面散射 `vec3(0.048,0.062,0.088)` 與近景雪晶閃光。
- `materials.roofSnow`：朝上法線積雪，雪色 `vec3(0.885,0.915,0.955)`，雪處 roughness 0.80、metalness 0.03。
- `materials.warmWindow`：深橙暖窗，emissive `(1.0, 0.22, 0.016)`，強度 = base × (0.42 + 1.92 × 1.48)，避免 ACES/Bloom 洗白。
- `lightPool`：固定 4 盞 `PointLight(0xff8424, 0, 24, 1.58)`，永遠 visible；30 m 內挑最近錨點，先淡出（×3.6）再搬位再淡入（×3.0）；強度 `(anchor.intensity||12) * (0.32 + lanternStrength*1.05) * 0.62 * weight * distEnv * flicker`。
- `heroRig`：`PointLight(0xaaddff, 1.5, 5)` 跟隨主角後方 ` (0, 1.7, -1.4)`；另有暖色補光（預設強度 0）。主角材質套 `emissive 0x2b5588 × .38`（dispose 還原）。
- `canopy`：上層鋼骨天穹。`sky`：暮夜天空（預設不加入）。

套用方式：

```js
visuals.pbr.applyCobbleTo(groundMesh);          // 換材質並補 uv1（AO）
roofMesh.material = visuals.pbr.createRoofSnowMaterial({ base: roofMesh.material });
windowMesh.material = visuals.pbr.materials.warmWindow;
PBR.applyDeepOrangeWindowGlow(THREE, existingWindowMaterial); // 原地改色，回傳還原函式
const cap = visuals.pbr.createRoofSnowCap(roofMesh, { thickness: 0.08 });
const pool = visuals.pbr.createWarmGlowDecal({ radius: 3.7 });
visuals.setLamps([{ x: 4, y: 2.6, z: 18, intensity: 0.85, radius: 12.6 }]);
```

其他匯出：`generateSnowCobbleCanvases`、`createSnowCobbleMaterial`、`setCobbleLamps`、`ensureAoUv1`、`createRoofSnowMaterial`、`createRoofSnowCap`、`createWarmWindowMaterial`、`applyDeepOrangeWindowGlow`、`createWarmGlowDecal`、`createWarmLightPool`、`createTwilightSkyDome`、`createAincradCanopy`、`createHeroRimLight`、`applyHeroRimEmissive`、`createSnowPbrRig`、`F027_PALETTE`、`F027_EVENING`。

注意：固定光源池會增加場景中的點光源數量（+4，若開補光再 +1～2），材質會重新編譯一次。若核心已有效能疑慮，可設 `pbr.lightPool: false`。

## 5. sao-hud.js

- `visuals.hud`：`update(dt, state)`、`setState(state)`、`toggleMap()/openMap()/closeMap()`、`selectCamera(key)`、`triggerSkill(id)`、`setSkillCooldown(id, s)`、`setLang(l)`、`dispose()`。
- 回呼：`hud.onSkillTrigger(skill, id)`、`hud.onCameraPreset(preset, key)`（點擊或按 0–9）、`hud.onTeleport(point, id)`。HUD 本身不移動鏡頭或玩家。
- 預設資料：`DEFAULT_POINTS`（zones.js 七區）、`DEFAULT_CAMERA_PRESETS`（0–9，標籤依規格 §9.5，座標取自 zones.js VIEWS／acceptance 視角，未實測的可覆寫）、`DEFAULT_SKILLS`、`HUD_CATEGORIES`（全部／地標／城鎮／迷宮／Boss／傳送點）。
- DOM：根節點 `#f027v-hud`（z-index 32，pointer-events:none），樣式 `#f027v-hud-style`。`dispose()` 會移除兩者與所有監聽器。
- 若核心已有 aincrad-hud，可能重疊；可用 `modules.hud: false` 關閉。

## 6. 資源

- 沒有圖檔；所有貼圖都是執行期 canvas（最大 512²）。
- 沒有複製共用引擎程式。
