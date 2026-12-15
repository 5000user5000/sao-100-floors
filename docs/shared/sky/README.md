# 全塔共用天空 · Aincrad Shared Sky（prototype v0.1）

一套給第 1～100 層共用的天空：**時間、太陽、月亮、星星全塔統一**；**天氣、色調、特殊天象由各層用一份 JSON 覆寫**。
示範頁：[`docs/demos/sky-lab/`](../../demos/sky-lab/index.html)

> 世界觀：第 1～99 層頭頂的「天空」是系統投影在上一層底盤的**擬真天幕**；只有第 100 層紅玉宮直接面對真正的蒼穹。站在任一層外緣往外看，看到的都是同一片雲海與虛空，而且永遠跟隨塔鐘。天幕上的血月、極光、永夜都是投影出來的模擬天象，**不是魔法**。

## 檔案

| 檔案 | 內容 |
|---|---|
| `sky-core.js` | 純邏輯（不依賴 three.js）：艾恩葛朗特時鐘、太陽／月亮方位與月相、星表、銀河、十幕幾何（半徑、鋼鐵可見度）、外緣模型、預設合併與驗證、大氣散射的 CPU 版 |
| `sky-render.js` | three.js（WebGLRenderer / WebGL2 GLSL）：天幕 shader、sky-view LUT、星點、月亮、太陽、雲、極光、上下樓層剪影、雨雪粒子、畫質分級、給樓層用的燈光與霧 |
| `sky-preset.schema.json` | 樓層預設的 JSON Schema（draft 2020-12） |
| `presets/*.json` | 範例：F22 晴空、F55 飄雪、F80 雲海之上、F68 永夜血月（範例）、F88 極光（範例）、F100 真正的天空 |

## 三行接入

```js
import { AincradClock } from '../../shared/sky/sky-core.js';
import { AincradSky, loadPreset } from '../../shared/sky/sky-render.js';

const sky = new AincradSky({ renderer, scene, camera, preset: await loadPreset('../../shared/sky/presets/floor-022.json') });
const clock = new AincradClock();                       // 預設跟隨全塔時鐘
// 每幀：
sky.update(clock.tick(dt), dt);
sky.applyLighting({ sun: dirLight, hemi: hemiLight, fog: scene.fog });
```

- 天空本身是一個跟著相機的盒子，`depthWrite: false`、深度在最遠處，所以樓層的任何物件都會自然擋住它。
- 星星是另外兩個 `Points` draw call（天幕上的星、外緣真正的星），每個頂點跑同一套「塔的幾何」判斷，所以鋼樑、底盤、雲都會遮住星星。
- 樓層的地面、建築用 `sky.lighting`／`applyLighting()` 拿到太陽（或月亮）方向、顏色、半球光與霧色，跟天空一致。

## 共用規格（全塔一致，樓層不能改）

- **座標**：map +y＝北，方位角從北順時針（0° 北、90° 東）。three.js 世界：+X 東、+Y 上、−Z 北。樓層中心為原點，地面 y = 0。
- **時鐘**：紀元 2022-11-06 13:00 JST；預設 1 個艾恩葛朗特日＝現實 120 分鐘（第 20 層日晷的長度）。一年 360 日（有季節），朔望月 29.5 日。觀測緯度 35°。
- **天體**：太陽、月亮、星星全部經過同一個 `celestialMatrix()`（赤道座標 → 世界方向），不會彼此對不上。月相由太陽和月亮的實際方向決定，盤面明暗是物理正確的。
- **星表**：mulberry32 固定種子 `0xA1C2AD00`，主體 2600 顆（球面均勻、星等 pdf ∝ 10^(0.5m)、−1.0～6.5 等、B−V 色指數換色溫、暗星降低飽和度），銀河帶 1400 顆（真實銀道北極 RA 192.86°、Dec 27.13°，σ 6°，往銀心加密）。`starStats()` 目前：Clark–Evans R = 1.004、χ²(RA, 35 dof) = 43.8、χ²(z, 19 dof) = 24.6。
- **閃爍**：只有 m < 3 且仰角 < 40° 的星，只閃亮度（不閃大小、不閃顏色），最小點徑 1.6 px（720p 基準）。
- **樓層幾何**：直徑照 `lore/STRATA_BIBLE.md` 各幕區間線性內插（F1 10 km → F100 1 km）；上下樓層的剪影用本層的 `dome.heightM + dome.slabM` 當層距。
- **外緣**：全塔共用兩層雲——第 75／76 層之間的高空雲層（第八幕「衝出雲層」；第 76 層以上看它在腳下，以下看它在頭頂）以及第 1 層底下的雲海；雲隙下是虛空。大氣密度用名目海拔（F1 = 1000 m，每層 +100 m），所以越高層天頂越深藍。

## 樓層預設（每層一份 JSON，只寫要覆寫的欄位）

完整欄位與範圍見 `sky-preset.schema.json`；沒寫的欄位用 `PRESET_DEFAULTS` 和該層所屬大幕的預設。

| 區塊 | 作用 |
|---|---|
| `time.lock` / `offsetHours` | 鎖定天幕時間（`midnight`、`noon`、`dusk`…或 0～1）。**只影響天幕**，外緣真正的天空仍跟隨塔鐘 |
| `dome` | `heightM`（environment.yaml 的 `sky_dome_ceiling_height_m`）、`projection`（1 全投影、0 裸露底盤）、`steel`（鋼樑透出程度）、`seams`（投影面板接縫，第六幕「天穹人工光盤」）、`lightingFrom`（`dome` 或 `real`）、`ceiling: false`（只有第 100 層） |
| `atmosphere` | 濁度、瑞利係數、曝光、整體色調、`gradient`（day/dusk/night 的天頂與地平線色，`mix` 決定和物理天空的比例） |
| `fog` | 地平線霧色（`null` 由天空自動算）、樓層幾何用的 FogExp2 密度、天幕地平線霧量 |
| `clouds` | 覆蓋率、厚度、速度、高度、風向、顏色（這層雲是投影的一部分；外緣只看得到共用雲層） |
| `weather` | `clear` / `rain` / `snow` / `fog` 與強度 |
| `stars`、`sun`、`moon` | 亮度、銀河強度；日月的色調、大小；`moon.forcePhase`（例如血月永遠滿月） |
| `specials.aurora` | 極光強度、兩種顏色、速度、是否只在夜間 |

## 畫質分級

| tier | sky-view LUT | 雲 fbm 層數 | 星 | 雨雪粒子 | 像素比上限 |
|---|---|---|---|---|---|
| high | 256×128，20×8 步 | 5 | 4000 | 9000 | 2 |
| medium | 256×128，16×6 步 | 4 | 4000 | 5000 | 1.5 |
| low | 192×96，12×5 步 | 3 | 只留較亮的 | 2500 | 1 |
| mobile | 128×64，10×4 步 | 3 | 只留較亮的 | 1200 | 1 |

`detectQuality(renderer)` 依裝置自動選；樓層可以傳 `quality` 覆寫，或之後呼叫 `sky.setQuality()`。大氣散射只在 LUT 裡算（每幀 1～2 張小圖），全螢幕像素只做查表、雲和圖樣，RTX 4060 筆電 1600×900 high 約 2 ms/幀。

## 還沒做（見 sky-lab 的 STATUS）

天幕上一層底盤的完整造型規格、星座骨架（位置共用、名字各層自取）、從塔外看整座艾恩葛朗特、WebGPU／TSL 版本、體積雲。
