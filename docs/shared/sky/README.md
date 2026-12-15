# 全塔共用天空 · Aincrad Shared Sky（prototype v0.3）

一套給第 1～100 層共用的天空，依 RFC [#305](https://github.com/waterdolphinkiller/sao-100-floors/issues/305)：**時間跟現實同步（日本時間、有四季）、太陽、月亮、星星、流星雨、日月蝕全塔一致**；**色調、天氣、特殊天象由各層用一份 JSON 覆寫**。
示範頁：[`docs/demos/sky-lab/`](../../demos/sky-lab/index.html)

> 世界觀：第 1～99 層頭頂的「天空」是系統投影在上一層底盤的**擬真天幕**（`lore/world-charter.md` §1）。第 100 層上方沒有樓層，本提案**建議**它直接面對真正的天空；實際怎麼做由第 100 層共創決定。天幕和外緣看到的是**同一片天空**，各層只多一層自己的色調和天氣，走到外緣不會看到接縫。天幕上的血月、極光、永夜都是投影出來的模擬天象，**不是魔法**。

## 檔案

| 檔案 | 內容 |
|---|---|
| `sky-core.js` | 純邏輯（不依賴 three.js）：塔鐘（現實時間、JST）、真實太陽和月亮（真實月相、月球視差）、日月蝕（NASA 表）、真實星表載入與「旋轉＋鏡像」、用 HR 編號定義星座、流星雨、層高與外緣模型、預設合併與驗證、大氣散射的 CPU 版 |
| `sky-render.js` | three.js（WebGLRenderer、WebGL2 GLSL）：天空 shader、sky-view LUT、星點、月亮、太陽、日月蝕、雲、極光、流星、雨雪、星座線、畫質分級、給樓層的燈光與霧、天空的環境光照（PMREM）、遮擋區的占位網格 |
| `sky-preset.schema.json` | 樓層預設的 JSON Schema（draft 2020-12） |
| `presets/*.json` | 範例：F22 晴空、F55 飄雪、F80 雲海之上、F68 永夜血月（範例）、F88 極光（範例）、F100 真正的天空（本提案的建議，範例） |
| `data/bsc5.bin` | Yale Bright Star Catalogue 5（9,096 顆，91 KB，真實、未旋轉的 J2000 資料），見 `CREDITS.md` |
| `data/eclipses.json` | NASA 2001～2100 年日蝕 224 次、月蝕 228 次（33 KB），見 `CREDITS.md` |
| `data/dome-heights.json` | 各層 `environment.yaml` 的天幕高度，由 `scripts/build_sky_dome_heights.py` 產生（樓層改了天幕高度後要重跑） |
| `constellations/` | `floor-080.sample.json`（第 80 層用 HR 編號綁定紅玉星和空白名板的範例）、`earth-reference.json`（地球星座，只用來比對「認不出來」） |

## 接入

```js
import { AincradClock } from '../../shared/sky/sky-core.js';
import { AincradSky, loadSkyData, loadPreset } from '../../shared/sky/sky-render.js';

await loadSkyData();                                    // 一次就好：星表、日月蝕表、各層天幕高度
const sky = new AincradSky({ renderer, scene, camera, preset: await loadPreset('../../shared/sky/presets/floor-022.json') });
const clock = new AincradClock();                       // 就是現實時間（JST）
// 每幀：
sky.update(clock.tick(dt), dt);
sky.applyLighting({ sun: dirLight, hemi: hemiLight, fog: scene.fog, scene });   // 傳 scene 才有環境光照
```

天空是跟著相機的盒子（深度在最遠處，不寫深度），樓層的任何物件都會自然擋住它；星星、流星、星座線也一樣。

### 樓層光照什麼時候更新

`applyLighting()` 用的光照（`sky.lighting`）不會每幀重算：
- **平常**：每隔 `lightingInterval` 秒（真實時間，預設 0.1）重算一次。
- **塔鐘一次跳超過 5 分鐘**（例如 `clock.setMs()` 跳到別的時刻）：下一次 `update()` 會立刻重算，環境光照也會一起重拍。
- 要在同一幀拿到某個時刻的光照，先 `update()` 再 `refreshLighting()`。例如測試時把時鐘固定在參考時刻，或時間只差幾分鐘、不會觸發自動重算時。

```js
clock.setMs(refMs);
sky.update(refMs, 0);
sky.refreshLighting();           // 現在就依 refMs 重算；{ environment: false } 則不重拍環境光照
sky.applyLighting({ sun, hemi, fog: scene.fog, scene });

sky.setLightingInterval(0);      // 每幀都重算（秒；預設 0.1）
```

不要再直接改 `_lightTimer` 等私有欄位，之後的版本可能會改名。

### 星座連線與名稱：遊戲預設不顯示

天空只畫星星本身。**星座連線和名稱不屬於天空，遊戲預設一律不顯示**；由各層自己決定什麼時候顯示（例如打開星圖、某段劇情），樓層名稱也由各層的 UI 負責：

```js
sky.setConstellations(myFloorConstellations, { key: 'f080' });   // 先登記，預設隱藏
sky.showConstellations('f080', true);                             // 星圖打開時才顯示
```

示範頁的星座線與名稱是對照用的輔助線，預設關閉，面板上可以打開（或網址加 `?lines=1`）。

## 全塔共用（樓層不能改）

- **座標**：map +y＝北，方位角從北順時針。three.js：+X 東、+Y 上、−Z 北。
- **時鐘**：現實時間，以 JST 為準；觀測點在北緯 35°、東經 135°（日本標準時子午線，平均正午＝12:00）。艾恩葛朗特曆從 2022-11-06 算第 1 天。展示和開發可以預覽任意時刻與倍速（`AincradClock.setMs / setHours / setDate / setSpeed`）。
- **太陽、月亮**：Meeus 低精度公式，太陽約 0.01°、月亮約 0.3°，**月相就是今天真實的月相**。
- **星表**：真實的 BSC5（位置、亮度、顏色都是真實數據）。再套一個固定的全域「旋轉＋鏡像」（`SKY_TRANSFORM_SPEC`），讓它不像地球的天空：
  - **紅玉星**＝HR 6134（Antares，V 0.96、B−V 1.83）放在天北極：全塔看它永遠在正北、仰角 35°，整片星空繞著它轉。
  - **空白名板**＝HR 8781、8775、15、39（裡面幾乎沒有亮星的大四邊形）：每年 11/6 21:00 JST 在正南中天，仰角約 31°（四顆星 22°～40°）。
  - 鏡像讓所有星形左右相反。地球的獵戶座、畢宿五、五車二變成永遠不升起；北斗七星還在，但倒過來而且左右相反（見「已知限制」）。
  - `getStarCatalog({ mode: 'earth' })`／`sky.setStarMode('earth')` 可以切回原始地球星空來比較。
- **星座**：位置共用、名字各層自取。用 `resolveConstellation(cat, { stars: [{ hr, name }], lines })` 以 HR 編號綁定真實星；`starsNear()` 幫忙找候選星，`constellationAltAz()`、`nextCulminationMs()` 算某時刻的位置和中天時刻。
- **流星雨**：8 個年度流星雨（太陽黃經決定日期，跟真實年份走）＋偶發流星，用時間雜湊決定，每層在同一刻看到同一顆流星。真實頻率（十二月流星雨極大約每小時 70 顆可見）；`meteorRateScale` 只給預覽用。
- **外緣**：第 75／76 層之間的高空雲層、第 1 層底下的雲海、雲隙下的虛空，全塔共用。高空雲層的位置出自 upstream `lore/STRATA_BIBLE.md` 第 VIII 幕（第 76 層起「衝出雲層頂端」），不是原作設定。
- **日月蝕（v0.3）**：
  - 依 NASA 公開的 2001～2100 年日月蝕表（`data/eclipses.json`，見 `CREDITS.md`），到時刻全塔一起看到。
  - 月蝕：月面上的地影（半影、銅紅色的本影）跟真實的一樣，因為地影的幾何跟觀測者在哪裡無關。月全蝕時，月光、夜空、樓層的月光照明也跟著變暗。
  - 日蝕：依塔的位置（北緯 35°、東經 135°）加上月球視差，算出塔上實際看到的偏食、環食或全食；天空、雲和樓層的光也跟著變暗。為了接近人眼的適應，變暗的程度用「剩下的日光^0.6」；全食時會出現日冕和星星。
  - 原理：低精度月亮公式有約 0.3° 的誤差，對日月蝕來說太大。所以在每次日月蝕食甚前後 4 小時，月亮相對太陽（或地影）的位置改用表上的 gamma 和時刻，4～6 小時之間漸變回公式。表上沒有的日月蝕不會出現。
  - 實際算出來的例子：
    - 2026-03-03 月全蝕：全食 20:04–21:03 JST。
    - 2035-09-02 日蝕：塔上是遮蔽 92% 的深偏食，食甚 09:59。
    - 2001～2100 年，塔上看不到日全食或日環食。
  - API：`eclipseCircumstances()`（初虧、食甚、復圓、食分）、`nextEclipse()`、`eclipsesBetween()`，以及 `skyState().real.eclipse`。
- **層高（v0.3，暫定）**：每層高度＝該層的天幕高度＋底盤厚度（`setFloorStack()`、`floorBaseM()`）。
  - 天幕高度用各層 `environment.yaml` 的值；沒有寫的樓層，用上下最近兩層有寫的值內插。
  - 底盤厚度還沒定案，預設 25 m，取自第 80 層草案（`floors/floor-080/map.yaml` 的 `slab_bottom_z_m`），可以設定。
  - 外緣雲層和雲海的位置都依這個規則計算。例如第 80 層地面在第 1 層地面上方約 28.6 km；第 75／76 層之間的雲層在第 80 層下方約 1.43 km（v0.2 是 450 m）。
  - preset 不寫 `dome.heightM` 時，用該層自己的天幕高度。
  - 這個規則沒有照原作：二手資料（pixiv 百科，出處可能是第 2 集〈朝露的少女〉，未對照原書）稱原作外緣柱高約 100 m。
- **大氣的高度（待決定）**：天空顏色和日照仍照 v0.2 的高度計算（1000 m＋每層 100 m），各層天空的樣子不變。如果大氣也跟著新的層高，第 80 層在約 29.6 km 高，白天天頂會暗約 13 倍，接近平流層的深藍；第 50 層以上的天幕也會明顯變暗。要不要跟，留在 #305 討論。`setFloorStack({ atmosphereFollowsStack: true })` 可以預覽。

## 樓層預設（每層一份 JSON，只寫要覆寫的欄位）

| 區塊 | 作用 |
|---|---|
| `dome.areas` | **頭頂哪裡是天幕、哪裡被實體結構擋住**。在 `y = dome.heightM` 的平面上畫 `disk`／`ring`／`rect`，`show` 是 `projection` 或 `blocked`，後面的蓋過前面的；都沒蓋到的地方是外緣真正的天空。不寫＝一整片和上一層一樣大的天幕；`[]`＝全部是真正的天空（例如第 100 層的建議範例）。**實體結構由樓層自己畫**，`createBlockedProxy()` 只是原型用的平板 |
| `dome.edgeFeatherM` | 樓層的覆寫在天幕邊緣多寬的範圍內淡出，讓外緣沒有接縫 |
| `dome.seams` | 投影面板接縫（外觀，例如第六幕的天穹人工光盤） |
| `dome.lightingFrom` | 樓層被天幕的太陽還是外緣真正的太陽照亮 |
| `time.lock` | 鎖定天幕的時刻（`midnight` 等或 0～24 時）。只影響天幕，外緣仍跟塔鐘，交界在 `edgeFeatherM` 內漸變 |
| `atmosphere`、`fog`、`clouds`、`weather` | 色調、漸層、霧、天幕上自己的雲層、雨／雪／霧 |
| `stars`、`sun`、`moon` | 天幕上的亮度、銀河強度、日月色調和大小；`moon.forcePhase`（例如永遠滿月的血月） |
| `specials.aurora` | 極光 |

**沒有投影區的樓層**（`dome.areas` 只有 `blocked`，或是 `[]`）：外緣的天空是全塔共用的，樓層不能改，所以 `time`、`atmosphere`、`fog.color`、`fog.horizonHaze`、`clouds`、`weather` 的雨雪粒子、`stars`、`sun`、`moon`、`specials`、`dome.edgeFeatherM`／`seams`／`lightingFrom` 都**不起作用**。這時還有作用的只有 `dome.areas`、`dome.heightM`（樓層自己的結構在哪裡）、`fog.density`、`weather`（只會加濃樓層的霧）和 `edge`，樓層一律由真正的太陽照亮。`presets/floor-080.json`、`floor-100.json` 都只寫這些欄位。

## 畫質分級

| tier | sky-view LUT | 雲 fbm 層數 | 星（星等上限） | 雨雪粒子 | 像素比上限 | 環境光照（cube 邊長／更新間隔） |
|---|---|---|---|---|---|---|
| high | 256×128，20×8 步 | 5 | 全部 9,096 顆 | 9000 | 2 | 128 px／1 秒 |
| medium | 256×128，16×6 步 | 4 | 全部 | 5000 | 1.5 | 64 px／2 秒 |
| low | 192×96，12×5 步 | 3 | ≤ 5.8 等 | 2500 | 1 | 32 px／4 秒 |
| mobile | 128×64，10×4 步 | 3 | ≤ 5.0 等 | 1200 | 1 | 關閉 |

大氣散射只在 LUT 裡算（每幀一到兩張小圖；樓層沒有投影區，或天幕和外緣同一刻、大氣也相同時，只畫一張）。RTX 4060 筆電 1600×900 high 約 2 ms／幀。

**v0.3 的畫質改進**：
- **環境光照**：做法參考 #301。#301 用的是一張固定的 HDRI，這裡改成每隔一段時間把即時的天空拍成一張小 cube 貼圖，用 `PMREMGenerator` 預過濾後設成 `scene.environment`。天幕、外緣、日月蝕的光都會自然反映在樓層上，例如背光面會帶天空的藍色。
  - 拍的時候只拍天空（`ENV_LAYER`），下半球換成樓層地面的顏色，不會拍到虛空或雲海。
  - 開啟後，半球光只保留 30%（`envHemiShare`），環境光強度是 `envIntensity` 1.0。
  - 樓層呼叫 `applyLighting({ ..., scene })` 就會啟用，`sky.setEnvironment(false)` 可以關掉。
- **流星**：從 1 px 的線改成沿軌跡的 quad，有亮的頭、會淡出的尾巴和光暈；寬度依亮度而定，越亮的偏綠白色。
- **日月的大小**：太陽、月亮的視直徑改用真實值，隨距離變化，例如超級月亮。

## 已知限制

- 旋轉加鏡像是剛體變換，**星與星之間的角距不變**：星形會換位置、轉方向、左右相反，但形狀本身還在。最有名的獵戶座被藏到地平線下；北斗七星仍會倒著出現。要不要再進一步處理，在 #305 討論。
- **天極附近可能被上一層擋住**：緯度 35° 時天極在正北、仰角 35°。站在外緣、頭頂有上一層底盤的地方，往北看被擋住的仰角常常比 35° 高。例如從第 80 層懸橋南端（y = −1220，離第 81 層邊緣 220 m）看，第 81 層邊緣的仰角約 52°，紅玉星會被擋住；這是依第 80 層草案 D-96（第 81 層底盤上緣暫定 285 m）估算，數字之後可能變動。
- 星表是 J2000，沒有算歲差（2026 年約差 0.36°）。**刻意不加**：歲差會讓天極慢慢離開紅玉星（每年約 50″），和「紅玉星永遠在天極」的設定衝突。
- 日月蝕表只涵蓋 2001～2100 年。日蝕在塔上的時刻是由表和低精度公式推出來的，跟 NASA 自己算的塔上（35°N 135°E）當地情況（JSEX）比對 35 次：時刻差中位數 17～30 秒，95% 在 1.3 分鐘以內，食分極小的擦邊日蝕最多差 3.5 分鐘；食分差都在 0.012 以內；看得到的日蝕兩邊都是 35 次。月蝕各階段的時長差 2 分鐘以內。
- 本影的亮度（`UMBRA_BRIGHTNESS`）是為了看得見而調的值，實際的月全蝕暗得多。
- 天幕的投影雲目前還是 2D 的 fbm，不是體積雲。
