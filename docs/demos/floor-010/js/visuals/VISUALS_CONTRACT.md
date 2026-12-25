# 第 10 層視覺模組整合契約（js/visuals/）

版本：1.0.0　｜　對齊 `/workspace/VISUAL_BENCHMARK_SPEC.md`（第 90 層《守燈廊》＋第 74 層 `world/`）

## 1. 檔案

| 檔案 | 內容 |
|---|---|
| `index.js` | 統一入口：`initFloor10Visuals(ctx)`、`updateFloor10Visuals(dt, state)`、`disposeFloor10Visuals()`，並 re-export 各子模組 |
| `pbr-materials.js` | 濕潤和風石板 PBR（含方向性燈影高光）、深橘燈籠／障子窗 emissive、竹林斑駁光影、主角補光／輪廓光、固定 4 盞 PointLight 池 |
| `combat-vfx.js` | `#5ab8ff` 劍技刀光弧與拖尾、雙語技能名、彈跳傷害數字、多邊形碎片＋EXP/Col、S43 預警 |
| `sao-hud.js` | 左上 HP/SP、右上圓形小地圖、底部弧形技能列（conic-gradient 冷卻）、底部 0–9 機位列、全層傳送地圖（NPC／任務／怪物篩選） |

## 2. Three.js 匯入約定

- 模組**不 import `three`**，一律由 `ctx.THREE`（或 `ctx.T`）注入，與 `js/core/runtime.js` 的做法一致，避免雙實例。
- 頁面 importmap：`"three": "../floor-041/three.module.min.js"`（r170）。
- 不引用、不複製任何 `docs/shared/` 引擎檔；所有貼圖皆為程式產生的 CanvasTexture（磁碟 0 KB，無外部貼圖檔）。

## 3. 接入方式

```js
import { initFloor10Visuals } from '../visuals/index.js';

const visuals = initFloor10Visuals({
  THREE: rt.THREE, scene: rt.scene, camera: rt.camera, renderer: rt.renderer,
  hero: rt.avatar?.group || rt.playerMesh,
  quality: 'desktop',            // 'phone' 會用 512 貼圖與較少碎片
  locale: 'zh-TW',
  materialsOptions: { addDapple: true, dapple: { center: [0, -24], width: 60, depth: 50 },
                      lanternAnchors: [{ x, y, z, intensity }] },
  hudOptions: {
    onCameraPreset: (preset, key) => { /* 套用固定機位，例如 setView(preset.id) */ },
    onTeleport: (target) => { /* 傳送玩家到 target.x / target.z */ },
    onSkill: (id, index) => { /* 觸發技能 */ },
  },
});
// 每幀
visuals.update(dt, state);
// 或
updateFloor10Visuals(dt, state);
```

建議在 `renderer.compileAsync` 預編譯**之前**呼叫 `initFloor10Visuals`，讓固定光源池（4 盞 PointLight）與主角補光一起被編譯。光源池永遠 `visible = true`，閒置時 `intensity = 0`，不會造成 shader 重編譯。

## 4. ctx（全部可省略，缺漏不會拋錯）

| 欄位 | 說明 |
|---|---|
| `THREE` / `T` | three 命名空間。缺少時材質與 VFX 變成 no-op，HUD 仍可運作 |
| `scene` | 缺少時 3D 部分為 no-op |
| `camera` | 用於主角輪廓光方向、光源池挑選 |
| `hero` / `avatar.group` / `playerMesh` / `player.mesh` | 主角物件；之後載入可用 `visuals.bindHero(obj)` |
| `quality` | `'desktop'`（預設）或 `'phone'` |
| `locale` | `'zh-TW'` 或 `'en'` |
| `document` / `hudRoot` | HUD 掛載文件與父節點（預設 `document.body`） |
| `visuals` | `{ materials: bool, vfx: bool, hud: bool }` 可個別關閉 |
| `materialsOptions` / `vfxOptions` / `hudOptions` | 各子模組選項 |
| `onVisualsEvent(type, payload)` | HUD 事件：`skill`、`cameraPreset`、`teleport`、`mapToggle`、`mapFilter`；同時會在 document 派送 `floor10visuals:<type>` CustomEvent |

## 5. state（每幀，全部可省略）

| 欄位 | 用途 |
|---|---|
| `player: {x,z,yaw}` 或 `{px,pz}` 或 `state` 本身含 `px,pz` | 主角位置（光源跟隨、小地圖、地圖） |
| `player.php` / `hp: {now,max}` 或數字 | HP（≤50% 轉黃、≤25% 轉紅，受傷有拖尾條） |
| `sp: {now,max}` 或數字 | SP |
| `level`、`playerName` | 名稱與等級（預設 桐人 / Lv.19） |
| `skills: [{id, cooldown}]` | 冷卻剩餘比例 0–1；或 `{left,total}`、`{remaining,duration}` 秒；`burst` 也會讀 `player.burstT`（/6s） |
| `wetness` 或 `weather.wet` | 0–1，石板濕潤度（細雨 .9、濃霧 .55、陰天 .25） |
| `lanternAnchors: [{x,y,z,intensity,distance,decay,color,priorityBoost}]` | 燈籠位置，供光源池與地面方向性反光 |
| `lanternGlow` | 時段燈籠強度係數（第 90 層 evening 1.92 / night 1.48） |
| `wind` | 斑駁光影擺動幅度 |
| `darkness` | 0–1，越暗主角補光越強 |
| `dappleIntensity` | 斑駁光強度 |
| `npcs` / `quests` / `monsters` / `teleports` | 標記陣列，元素 `{id, x, z, name: [zh,en] \| {zh,en} \| string}`（也接受 `position:{x,z}`） |
| `activeCameraKey` | 由外部同步目前機位高亮 |
| `locale` | 切換 HUD 語言 |
| `paused` | true 時跳過本幀更新 |
| `camera` | 覆寫 ctx.camera |

## 6. 回傳控制器

```
visuals.materials   // createFloor10Materials 結果
visuals.vfx         // createCombatVfx 結果
visuals.hud         // createSaoHud 結果
visuals.update(dt, state)
visuals.bindHero(obj)
visuals.dispose()
```

### materials
- `materials.materials.{wetCobblestone, lantern, shojiWindow, woodInteriorGlow}`
- `applyCobblestoneTo(mesh | mesh[])`、`setWetness(w)`、`registerEmissive(mat, 'lantern'|'window')`
- `enableDapple({center:[x,z], width, depth})`、`dapple`（含 `gobo` 貼圖，可指定給 SpotLight.map）
- `heroRig`、`bindHero(obj)`
- `lightPool`（固定 4 盞）、`setLanternAnchors(list)`、`setSheenLamps(list)`

### vfx 觸發方法
| 方法 | 參數 |
|---|---|
| `vfx.slash({position, yaw, radius=2.2, arc, width, tilt=-1.05, color='#5ab8ff', duration=0.28, heavy})` | 劍技刀光弧 |
| `vfx.trailSample(hilt, tip, {hand:0\|1, color, inner=0.35})` / `vfx.trailEnd(hand)` | 揮劍期間每幀餵劍柄／劍尖世界座標；緞帶壽命 **0.16 s** |
| `vfx.skillName({name:[zh,en] \| {zh,en}, position, lang, duration=1.3})` | 3D 雙語技能名浮字，1.3 s |
| `vfx.damage({value, position, crit, heal, player, duration=0.9})` | 彈跳傷害數字，最多 14 個，0.9 s；crit 金色加大並標 CRITICAL |
| `vfx.shatter({position, count, size, exp, col, duration=1.2})` | 藍白多邊形碎片；給 exp/col 時同時跳出獎勵浮字 |
| `vfx.reward({position, exp, col, extra, duration=1.8})` | EXP / Col 浮字 |
| `vfx.warning.show(area, {duration, auto})` | S43 範圍：圓 `{x,y,z,radius}`、扇形加 `{facing,halfAngle}`、環加 `{shape:'ring',innerRadius}`、直線 `{x,y,z,facing,length,width}`；facing 0 朝 +z。回傳 handle |
| `vfx.warning.progress(h, 0..1)` / `follow(h, area)` / `land(h)` / `cancel(h)` / `hide(h)` / `covers(h, x, z)` | 與共用 ground-warn 相同語意；auto 時依 duration 自動推進 |
| `vfx.clear()` | 清空所有特效 |

### hud
- `hud.toggleMap(force?)`、`hud.mapOpen`、`hud.selectView(key)`
- `hud.setVisible(v)`、`hud.setLocale('en')`、`hud.setSkills(list)`、`hud.setCameraPresets(list)`、`hud.setMarkers({npcs,quests,monsters,teleports})`、`hud.setFilters({npc,quest,monster})`
- 按鍵：`M` 開關地圖、`Esc` 關閉地圖、`Digit0–9` 選機位。技能鍵 1/2/3 預設**不攔截**（第 10 層數字鍵保留給機位），需要時設 `hudOptions.skillKeys = true`；`cameraKeys:false` 可關閉數字鍵機位。
- 預設機位 0–9 只有標籤（竹林鳥瞰、竹取町、鳥居參道、石燈籠街、町屋暖窗、道場、茶屋、竹海迷宮、演武場、結構俯視），座標由整合端在 `onCameraPreset` 決定；可用 `hudOptions.cameraPresets = [{key,id,label,pos,target,fov}]` 覆寫。
- CSS 以 `.f10v-` 前綴注入一次（`<style id="f10v-hud-style">`），`dispose()` 會移除節點、樣式與所有事件監聽。

## 7. 標竿對齊數值

- 濕石板：乾燥石面粗糙度 0.46–0.68；水窪釉面 0.15–0.27，燈下 `mix(0.27, 0.15, clamp(lamp*1.45))`；clearcoat 水膜隨 wetness 增加。
- 方向性燈影：各向異性 GGX aT 0.44 / aB 0.24，Fresnel `0.08 + 0.92*pow(1-NdotV, 3.4)`，40–92 m 淡出；暖琥珀色 `mix(vec3(1.0,0.54,0.16), vec3(1.0,0.78,0.38))`。
- 燈籠 emissive `0xff5208 × 1.15`，障子窗 `0xff5e14 × 1.05`（深橘，避免 ACES 後洗白）。
- 光源池：4 盞 `PointLight(0xff8424, 0, 24, 1.58)`，30 m 內挑選，已綁定 +140 黏著，相機移動 ≥3 m 或強度變化 ≥0.04 才重排，先以 dt*3.6 淡出再搬位、dt*3.0 淡入。
- 主角：沿用第 10 層 `emissive 0x2b5588 × 0.38`，補光 `0xffe2b8`、輪廓光 `0xaaddff`，另加 Fresnel 邊緣光注入。
- 劍技拖尾 `#5ab8ff`，壽命 0.16 s；技能名 1.3 s；傷害數字 0.9 s。

## 8. 效能預算

- 外部貼圖：0 個檔案。程序貼圖：石板 albedo/normal/roughness 各 1024²（手機 512²）、燈籠／障子 256²、竹影 gobo 512²（手機 256²）。
- 額外 Draw Call：光源池 0（光源不算 DC）、斑駁光 1、刀光弧每個 1、拖尾每條 1、每個浮字 1、每次碎片 1、每個預警 1。
- 光源數固定：池 4 盞＋主角補光（hemi 1、directional 2、point 1），初始化後不再增減。
