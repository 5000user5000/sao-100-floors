# 全塔共用天空 · Aincrad Shared Sky（prototype v0.3）

一套給第 1～100 層共用的天空，依 RFC [#305](https://github.com/waterdolphinkiller/sao-100-floors/issues/305)：**時間跟現實同步（日本時間、有四季）、太陽、月亮、星星、流星雨、日月蝕全塔一致**；**色調、天氣、特殊天象由各層用一份 JSON 覆寫**。
示範頁：[`docs/demos/sky-lab/`](../../demos/sky-lab/index.html)

> 世界觀：第 1～99 層頭頂的「天空」是系統投影在上一層底盤的**擬真天幕**（`lore/world-charter.md` §1）。第 100 層上方沒有樓層，本提案**建議**它直接面對真正的天空；實際怎麼做由第 100 層共創決定。天幕和外緣看到的是**同一片天空**，各層只多一層自己的色調和天氣，走到外緣不會看到接縫。天幕上的血月、極光、永夜都是投影出來的模擬天象，**不是魔法**。

> ⚠️ **健康提醒（光敏感、癲癇體質、容易暈眩的玩家）**
> 星星閃爍與色彩閃爍可能讓光敏感、癲癇體質或容易暈眩的玩家感到不適。**各樓層務必在設定選單提供關閉選項。**
> 一個開關就能全部關掉：`sky.setReduceFlicker(true)`（或建立天空時傳 `reduceFlicker: true`）。它會關掉的閃動效果如下：
> - **星星閃爍**（亮度）與**色彩閃爍**（地平線附近的亮星閃出不同顏色）：完全關閉。
> - **極光**的光束抖動：放慢到約 1/7，整體的緩慢飄動保留。
> - **流星**：亮度上限壓低，不會出現突然的亮光（大火球）。
> - **畫面抖色**（dither）：改成靜止的圖樣，不再逐幀變化。
>
> 共用天空本身**沒有閃電**。樓層自己做的閃電、爆炸、閃光等效果，也請一起接到同一個開關。設定方式見下方「玩家顯示設定」。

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

### 玩家顯示設定（閃爍、夜視）：放進樓層的設定選單

這些是**玩家**的顯示偏好，不是樓層 preset 的欄位。樓層要把它們放進自己的設定選單；sky-lab 的「顯示與舒適度」面板是示範。

```js
const sky = new AincradSky({ renderer, scene, camera, preset, twinkle: 1, reduceFlicker: false, nightVision: true });
sky.setTwinkle(0.5);           // 星星閃爍強度 0～1（1＝真實，預設；0＝星星不閃）
sky.setReduceFlicker(true);    // 減少閃爍：一次關掉所有閃動（見上方健康提醒），優先於 setTwinkle
sky.setNightVision(false);     // 夜視（浦金野效應），預設開
sky.comfort;                   // 目前的設定 { twinkle, reduceFlicker, nightVision }
```

- **建議**：設定選單預設「星星閃爍：開」，並在旁邊放一個醒目的「減少閃爍」選項；如果遊戲或作業系統有「減少動態效果」的偏好，可以直接拿來決定 `reduceFlicker` 的預設值。
- 夜視效果只套用在天空上。`sky.lighting.scotopic`（0～1）和 `sky.lighting.illuminanceLux` 會提供給樓層，讓樓層自己的後處理也能做同樣的處理。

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
  - **紅玉星**＝HR 6134（Antares，V 0.96、B−V 1.83）放在天北極：全塔看它永遠在正北、仰角 35°，整片星空繞著它轉。程式裡是共用常數 `POLE_STAR`。
  - **空白名板**＝HR 8781、8775、15、39（裡面幾乎沒有亮星的大四邊形）：每年 11/6 21:00 JST 在正南中天，仰角約 31°（四顆星 22°～40°）。
  - 鏡像讓所有星形左右相反。地球的獵戶座、畢宿五、五車二變成永遠不升起；北斗七星還在，但倒過來而且左右相反（見「已知限制」）。
  - `getStarCatalog({ mode: 'earth' })`／`sky.setStarMode('earth')` 可以切回原始地球星空來比較。
- **天極星的名字全塔共用**：天極星 `POLE_STAR`（HR 6134，**紅玉星**）的名字是全塔共用的。樓層不能替它改名，也不能把它收進自己的星座另取名字；在自己的傳說裡寫到它沒問題，但要用共用的名字。**其他的星和星座都由各層自由命名。**（名稱為本專案原創，呼應原作第 100 層「紅玉宮（Ruby Palace）」；待 #305 討論期（12/19 12:00）確認。紅玉宮的出處：fandom〈Ruby Palace〉，引原作第 1 集第 22、24 章，未對照原書。）
- **星座**：位置共用、名字各層自取（天極星除外）。用 `resolveConstellation(cat, { stars: [{ hr, name }], lines })` 以 HR 編號綁定真實星；`starsNear()`、`altAzToEq()` 幫忙找候選星，`constellationAltAz()`、`nextCulminationMs()` 算某時刻的位置和中天時刻。完整教學見下方「樓層星座與傳說：給樓主的教學」。
- **流星雨**：8 個年度流星雨（太陽黃經決定日期，跟真實年份走）＋偶發流星，用時間雜湊決定，每層在同一刻看到同一顆流星。真實頻率（十二月流星雨極大約每小時 70 顆可見）；`meteorRateScale` 只給預覽用。
- **星星閃爍（v0.3，大氣湍流造成的閃爍）**：只有外緣真正天空的星會閃；天幕（上一層的底盤）和觀察者之間沒有大氣，所以不閃。
  - **強度看 airmass X**：人眼這種小口徑，閃爍指數 σ_I² ∝ X³（Reiger 1963, AJ 68, 395；Young 1967, AJ 72, 747 證實），也就是亮度起伏 σ_I ∝ X^1.5。天頂幾乎不閃，越靠近地平線越強；σ_I 超過約 1 就飽和。
    - 再乘上觀測高度的衰減 exp(−h / 8000 m)，用的是 Young 近似式裡的高度項，h 是天空所在的大氣高度。
    - 海平面的天頂取 σ_I = 0.07。第 22 層（3.1 km）是天頂 0.05、仰角 10° 約 0.6；第 100 層（10.9 km）是天頂 0.02、仰角 10° 約 0.24。
  - **統計和波形**：亮度是對數常態分布（Dravins, Lindegren, Mezey & Young 1997, PASP 109, 173）。起伏用四個頻段的雜訊（約 4、8、15、27 Hz），每顆星的相位都不同，不是正弦波。
  - **所有看得到的星都會閃**，接近肉眼極限的暗星會時隱時現。
  - **色彩閃爍**：接近地平線時，大氣色散讓紅光和藍光走不同路徑，三個色頻的起伏漸漸不同步（Dravins et al. 1997, PASP 109, 725），低空亮星會閃出不同顏色。
  - 月亮不閃。目前沒有畫行星。
  - 閃爍強度是**玩家設定**（`setTwinkle`、`setReduceFlicker`），不是 preset 的欄位，預設開；見上方健康提醒。
  - 截圖：`screenshots/twinkle-horizon-vs-zenith.webp`，第 100 層，仰角 6.4° 和 73° 的星，每格間隔 1/15 秒。
- **薄雲與光學現象（v0.3）**：
  - **薄雲下的星**：星不再是被雲「一刀切」地蓋掉。星光先依雲的透光率變暗，再加上一圈被小角度前向散射出來的柔和光暈；雲薄的時候光暈最明顯（佔比 0.6·τ·e^−τ，τ 是雲的光學厚度），雲厚到一定程度就整顆看不見。截圖：`screenshots/thin-cloud-stars.webp`。
  - **月華（corona）**：天幕的雲是水滴雲。薄雲飄到月亮或太陽前面時，水滴的繞射會形成藍白色的內圈和紅褐色的外緣，外面還有較淡的彩環。
    - 原理：Airy 繞射圖形 [2·J1(x)/x]²，x = π·d·sinθ/λ。水滴直徑 d 約 18 µm，所以第一圈紅環在約 2.5°；再對一個範圍的水滴大小取平均（Laven 2003, Applied Optics 42, 436；Gedzelman & Lock 2003, Applied Optics 42）。
    - 截圖：`screenshots/moon-corona.webp`。
  - **22° 暈與幻日、幻月**：第 75／76 層之間的共用雲層是卷層雲（冰晶）。從外緣看出去、雲層夠薄的地方，太陽和月亮周圍會出現 22° 暈。
    - 22° 暈：冰的六角柱是 60° 的稜鏡，最小偏向角從紅光 21.54°（n = 1.306）到藍光 22.37°（n = 1.317），所以內緣銳利偏紅、外側偏藍而模糊、暈內的天空比較暗（Greenler 1980, *Rainbows, Halos, and Glories*；Tape 1994, *Atmospheric Halos*）。
    - 幻日、幻月：由板狀冰晶產生，依 Bravais 定律，斜射光線看到的折射率 n' = sqrt(n² − sin²e) / cos e，所以太陽越高，幻日離太陽越遠，約 60° 以上就消失。
    - 截圖：`screenshots/moon-halo-22.webp`。
  - 暈和月華的亮度都依雲的光學厚度乘上 τ·e^−τ：沒有雲就沒有，雲太厚光線出不來也沒有，只出現在薄雲處。
- **自然夜空（v0.3）**：
  - 各成分依 Leinert et al. 1998（A&AS 127, 1, *The 1997 reference of diffuse night sky brightness*）與 Jensen et al. 2001（SIGGRAPH, *A Physically-Based Night Sky Model*）。
  - **大氣輝光**：約 90 km 高的氧原子發光，呈淡綠色。依 van Rhijn 函數 1/sqrt(1 − (R/(R+h))² sin²z) 往地平線變亮，又被消光壓低，所以最亮的帶在仰角十幾度。消光每 airmass 約 0.23 等（海平面），塔越高消光越少。
  - **黃道光**：太陽系塵埃散射的陽光。天文暮光結束後（太陽低於約 −18°），沿黃道從太陽那一側的地平線升起一道光錐；反日點附近另有淡淡的對日照。亮度依 Leinert 的 S10 表簡化。由於北緯 35° 的黃道角度，春天傍晚的西方和秋天清晨的東方最明顯。截圖：`screenshots/zodiacal-light.webp`。
  - **夜視（浦金野效應）**：暗處由桿細胞接手，桿細胞的感光峰值約在 507 nm，色彩會變淡，暗的部分偏藍灰；月亮和亮星還在明視覺範圍，不受影響（Jensen et al. 2001；Thompson, Shirley & Ferwerda 2002, J. Graphics Tools 7(1), 1）。
    - 適應程度依真實的水平照度：日落約 400 lux、太陽 −6° 約 3 lux、−12° 約 0.008 lux、滿月約 0.25 lux、星光加大氣輝光約 0.0007 lux。高於約 3 lux 是明視覺，低於約 0.01 lux 是暗視覺，滿月的夜晚介於兩者之間（中間視覺）。
    - 可以用 `setNightVision(false)` 關掉。截圖：`screenshots/night-vision-purkinje.webp`。
- **雲的移動（v0.3）**：雲跟著風走，而風只跟塔鐘有關。所以全塔同一刻看到同樣的雲，快轉時間（`setSpeed`）雲也跟著變快，截圖可以重現。
  - 位移是從固定原點（開服那一刻）開始對風速積分。風速由三部分組成：穩定的風、一年的週期（冬天噴流最強）、幾個慢慢變化的擺動（週期幾小時到幾天），全部都有解析解，不必記錄狀態。風向和風速會慢慢飄移。
  - 速度採地球的典型值：中低雲約 5～15 m/s；卷層雲在對流層上部，跟著噴流的西風走，約 30～60 m/s，冬天最強，日本上空冬季常超過 70 m/s（Wallace & Hobbs 2006, *Atmospheric Science*, 2nd ed.）。
  - 實際用的值：
    - 共用的高空雲層：從西南西吹來，平均 45 m/s，冬天約 60 m/s、夏天約 25 m/s。
    - 第 1 層下的雲海：從西北吹來，約 8 m/s。
    - 各層天幕自己的雲：`clouds.speed` × 8 m/s，從 `clouds.windDeg` 吹來。
  - 越高的雲移動越快。
  - v0.2 每幀累加，速度約 720 m/s，太快了，而且每個頁面從開啟那一刻起算，彼此不同步。
  - 雲的雜訊改成有週期的 value noise。風造成的位移在 CPU 端用雙精度算，每個 octave 分別對週期取模，所以多年後也沒有浮點誤差。
  - `sky.wind` 提供各層此刻的風向和風速；API：`windAt()`、`windDisplacementM()`、`WIND_LAYERS`。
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

## 樓層星座與傳說：給樓主的教學

全塔看到的是同一片星空（星的位置、亮度、顏色都是真實資料，再套一個全塔固定的旋轉＋鏡像）。**每一層都可以在這片星空裡畫自己的星座、寫自己的傳說**，這一節說明怎麼做。

### 1. 天極在哪裡（最重要）

- **北天極就是 `POLE_STAR`（紅玉星，HR 6134）**。不管在哪一層、什麼時刻，它都在**正北方、仰角 35°**（＝塔的緯度）。名稱為本專案原創，呼應原作第 100 層「紅玉宮（Ruby Palace）」；待 #305 討論期（12/19 12:00）確認。
- 整片星空以它為中心，每一個恆星日（23 時 56 分 4 秒）轉一圈。面向北方看是**逆時針**：星星從東邊升起，往南邊爬到最高（中天），再從西邊落下。離天極 35° 以內的星（赤緯 +55° 以上）永遠不會落下。
- **「北」在座標裡是哪個方向**：
  - 地圖：map +y＝北。
  - three.js 世界座標：**−Z＝北**、+X＝東、+Y＝上。
  - 方位角：從北順時針量，0°＝北、90°＝東、180°＝南。`constellationAltAz()`、`starInfo(cat, hr, ms)` 回傳的 `az` 都是這個方位角。
- **樓層自己的場景如果用了別的北方**，用 `northDeg`（或 `sky.setNorth()`）告訴天空。北方在樓層世界裡的方向，從 −Z 往 +X 量的角度：0＝−Z 北（預設）、90＝+X 北、180＝+Z 北、270＝−X 北。太陽、月亮、星空、風向和樓層光照會一起轉：

```js
// 例：第 21 層的 demo 把北方放在 +X（從共用天空的 −Z 轉 90°）
const sky = new AincradSky({ renderer, scene, camera, preset, northDeg: 90 });
// 之後要改也可以：sky.setNorth(90);
```

- 直接轉 `sky.group` **沒有用**：天空是用「方向」畫的，不是放在場景裡的一個網格。也**不要改寫 shader 字串**。另一個做法是把自己的整個場景轉成 −Z＝北，再用預設的 `northDeg: 0`。

### 2. 步驟

```js
import { getStarCatalog, starsNear, altAzToEq, resolveConstellation, constellationAltAz,
  nextCulminationMs, starInfo, POLE_STAR, jstToMs, describeTime } from '../../shared/sky/sky-core.js';
import { loadSkyData } from '../../shared/sky/sky-render.js';

await loadSkyData();
const cat = getStarCatalog();                       // 塔的星空（已套用旋轉＋鏡像）

// ① 找候選星：想讓星座在「1 月中旬晚上 9 點、正南方、仰角 50°」附近
const t = jstToMs(2027, 1, 15, 21, 0);
const picks = starsNear(cat, altAzToEq(180, 50, t), 9, 3.6);   // 9° 內、3.6 等以上，亮的排前面
// → HR 99（2.39 等）、HR 322（3.31 等）、HR 429（3.41 等）

// ② 用 HR 編號綁定，取自己的名字
const lantern = resolveConstellation(cat, {
  id: 'f033-lantern', name: { zh: '提燈', en: 'The Lantern' },
  stars: [{ hr: 99, name: '燈芯' }, { hr: 322 }, { hr: 429 }],
  lines: [[0, 1], [1, 2]]
});
if (!lantern.ok) console.warn(lantern.missing, lantern.warnings);

// ③ 確認位置與季節
constellationAltAz(lantern, t);                               // 每顆星此刻的 az/el：約 189°/53°、176°/51°、176°/46°
describeTime(nextCulminationMs(lantern.stars[0].eq, t)).iso;  // 下一次中天（正南、最高）
```

④ 再依據星座的季節和方位寫傳說。例如「提燈」：1 月中旬晚上 9 點在正南方中天，仰角約 50°；11 月到隔年 3 月的晚上都看得到，夏天整晚都在地平線下。

要在遊戲裡畫出連線，用 `sky.setConstellations(defs, { key })`，再用 `sky.showConstellations(key, true)` 顯示；預設不顯示，見前面「星座連線與名稱」。

### 3. 檔案放哪裡、格式

建議把設計放在 `floors/floor-XXX/constellations.json`，傳說寫在 `floors/floor-XXX/constellations.md`。demo 執行時讀的那一份，放在 `docs/demos/floor-XXX/` 底下（GitHub Pages 只發布 `docs/`）。確切位置可以在 #305 約定。

```json
{
  "floor": 33,
  "constellations": [
    {
      "id": "f033-lantern",
      "name": { "zh": "提燈", "en": "The Lantern" },
      "stars": [{ "hr": 99, "name": "燈芯" }, { "hr": 322 }, { "hr": 429 }],
      "lines": [[0, 1], [1, 2]],
      "season": "1 月中旬 21:00 在正南中天（仰角約 50°）；11～3 月晚上可見",
      "legend": "constellations.md#提燈"
    }
  ]
}
```

```markdown
## 提燈（The Lantern）
- 星：燈芯（HR 99）、HR 322、HR 429
- 季節：1 月中旬晚上 9 點在正南方，仰角約 50°；夏天整晚都在地平線下。
- 傳說：……（第 33 層自己的故事）
- 天極：可以寫「提燈總是背對紅玉星」，但紅玉星要用全塔共用的名字。
```

`stars[].name` 可以不寫。要提到天極，用 `{ "ref": "POLE_STAR" }`，不要自己取名，名字會從 `POLE_STAR` 帶進來（見 `constellations/floor-080.sample.json`）。

### 4. 跨樓層的規則

- **星的位置、亮度、顏色是全塔共用的**，任何樓層都不能改。
- **天極的名字也是全塔共用的**：`POLE_STAR`（紅玉星）。樓層不能替它改名，也不能把它收進自己的星座另取名字；在自己的傳說裡寫到它沒問題，但要用共用的名字。用別的名字寫它，`resolveConstellation()` 會在 `warnings` 裡提醒。名稱為本專案原創，呼應原作第 100 層「紅玉宮（Ruby Palace）」；待 #305 討論期（12/19 12:00）確認。
- **其他的星和星座都由各層自由命名**。同一顆星，可以在第 33 層屬於「提燈」，在第 61 層屬於別的星座，各有各的故事，不必統一。
- **避開地球的星座名和星名**，例如獵戶座、北斗七星、天狼星、織女星。這片天空的設定是「真實資料，但不是地球的天空」。

### 5. 看得到的範圍

- **緯度 35°**：一顆星在塔上最高的仰角是 90° − |35° − 赤緯|。赤緯 +55° 以上的星永遠不落下；赤緯 −55° 以下的星永遠不會升起（例如地球的獵戶座在這片天空裡就看不到）。赤緯可以用 `starInfo(cat, hr).decDeg` 查。
- **上一層會擋住**：有天幕的樓層，天幕會投影同一片星空，所以在天幕下看得到所有在地平線以上的星。真正會被擋住的有兩種：
  - 在外緣往外看的真實天空，會被上一層底盤的邊緣擋住。
  - 像第 80 層那樣，頭頂是實體結構、沒有投影。
- 確認方法：算出在那個站點、那個方向，上一層邊緣的仰角，再跟星的仰角比較。

```js
// 第 80 層懸橋南端（y = −1220），離第 81 層邊緣（半徑 1000 m）220 m；
// 第 81 層底盤上緣暫定 285 m（第 80 層草案 D-96），眼睛高 1.7 m
const edgeEl = Math.atan2(285 - 1.7, 220) * 180 / Math.PI;    // ≈ 52.2°
const pole = starInfo(cat, POLE_STAR.hr, t);                   // 永遠在 az 0°、el 35°
const visible = pole.el > edgeEl;                              // false：從懸橋南端往北看，紅玉星被擋住
```

### 6. 怎麼用在故事裡

天空跟著現實時間走，全塔同一刻看到的是同一片星空，所以星星的時間表就是全塔共用的日曆：

- **只在特定晚上開啟的任務**：例如「點燈人」只在提燈中天的晚上（1 月中旬 21:00 前後）出現。可以用 `nextCulminationMs()` 算出下一次。
- **對準地標**：某顆星在某個月的黃昏，正好從我們樓層遺跡的方位升起（用 `constellationAltAz()` 對方位角），可以當作機關或祭典的設計。
- **季節的分界**：一個星座第一次在黎明前從東方出現的那天（日出前剛好看得到），可以當成節日或換季。
- **永不落下的星**：繞著紅玉星轉、整夜都在的星，可以寫成「守望」。從不升起的星，就讓別層的旅人來講。
- **被擋住的星**：像紅玉星從第 80 層懸橋看不到，只有走到某個點才看得到，可以做成探索的獎勵。
- **共用的天象**：流星雨的輻射點和日期、真實的日月蝕（2026-03-03 的月全蝕等），都可以拿來當全塔同時發生的事件。

## 樓層預設（每層一份 JSON，只寫要覆寫的欄位）

| 區塊 | 作用 |
|---|---|
| `dome.areas` | **頭頂哪裡是天幕、哪裡被實體結構擋住**。在 `y = dome.heightM` 的平面上畫 `disk`／`ring`／`rect`，`show` 是 `projection` 或 `blocked`，後面的蓋過前面的；都沒蓋到的地方是外緣真正的天空。不寫＝一整片和上一層一樣大的天幕；`[]`＝全部是真正的天空（例如第 100 層的建議範例）。**實體結構由樓層自己畫**，`createBlockedProxy()` 只是原型用的平板 |
| `dome.edgeFeatherM` | 樓層的覆寫在天幕邊緣多寬的範圍內淡出，讓外緣沒有接縫 |
| `dome.seams` | 投影面板接縫（外觀，例如第六幕的天穹人工光盤） |
| `dome.lightingFrom` | 樓層被天幕的太陽還是外緣真正的太陽照亮 |
| `time.lock` | 鎖定天幕的時刻（`midnight` 等或 0～24 時）。只影響天幕，外緣仍跟塔鐘，交界在 `edgeFeatherM` 內漸變 |
| `atmosphere`、`fog`、`clouds`、`weather` | 色調、漸層、霧、天幕上自己的雲層、雨／雪／霧。`clouds.speed` 是風速倍率（1＝8 m/s，以前的 preset 照樣可用）；`clouds.windDeg` 是風「吹來」的方向（氣象慣例，270＝西風） |
| `stars`、`sun`、`moon` | 天幕上的亮度、銀河強度、日月色調和大小；`moon.forcePhase`（例如永遠滿月的血月）。星星閃爍不在這裡，是玩家設定（見「玩家顯示設定」） |
| `specials.aurora` | 極光 |

**沒有投影區的樓層**（`dome.areas` 只有 `blocked`，或是 `[]`）：外緣的天空是全塔共用的，樓層不能改，所以 `time`、`atmosphere`、`fog.color`、`fog.horizonHaze`、`clouds`、`weather` 的雨雪粒子、`stars`、`sun`、`moon`、`specials`、`dome.edgeFeatherM`／`seams`／`lightingFrom` 都**不起作用**。這時還有作用的只有 `dome.areas`、`dome.heightM`（樓層自己的結構在哪裡）、`fog.density`、`weather`（只會加濃樓層的霧）和 `edge`，樓層一律由真正的太陽照亮。`presets/floor-080.json`、`floor-100.json` 都只寫這些欄位。

## 畫質分級

| tier | sky-view LUT | 雲 fbm 層數 | 星（星等上限） | 雨雪粒子 | 像素比上限 | 環境光照（cube 邊長／更新間隔） | 星星閃爍 | 薄雲光學（`optics`） | 夜空（`nightGlow`） |
|---|---|---|---|---|---|---|---|---|---|
| high | 256×128，20×8 步 | 5 | 全部 9,096 顆 | 9000 | 2 | 128 px／1 秒 | 完整（4 個頻段＋色彩） | 22° 暈＋幻日幻月＋月華（3 種水滴大小） | 大氣輝光＋黃道光＋對日照 |
| medium | 256×128，16×6 步 | 4 | 全部 | 5000 | 1.5 | 64 px／2 秒 | 完整 | 同上 | 同上 |
| low | 192×96，12×5 步 | 3 | ≤ 5.8 等 | 2500 | 1 | 32 px／4 秒 | 簡化（2 個頻段、白光） | 22° 暈＋月華（1 種水滴大小），沒有幻日 | 同上 |
| mobile | 128×64，10×4 步 | 3 | ≤ 5.0 等 | 1200 | 1 | 關閉 | 簡化 | 同 low | 只有大氣輝光 |

每個效果都可以在 tier 裡設成 0 關掉（`twinkle`、`optics`、`nightGlow`），在建立天空之前修改 `SKY_QUALITY`，或之後呼叫 `setQuality()` 重建。

閃爍在星點的 vertex shader 裡計算，每顆星每幀 2～16 次 1D value noise（簡化 2 次、完整 16 次），成本可以忽略。要完全關掉，把 tier 的 `twinkle` 設成 0（例如 `SKY_QUALITY.mobile.twinkle = 0`），或讓玩家用 `setTwinkle(0)`／`setReduceFlicker(true)` 關掉。

大氣散射只在 LUT 裡算（每幀一到兩張小圖；樓層沒有投影區，或天幕和外緣同一刻、大氣也相同時，只畫一張）。RTX 4060 筆電 1600×900 high 約 2 ms／幀。

**v0.3 的畫質改進**：
- **環境光照**：做法參考 #301。#301 用的是一張固定的 HDRI，這裡改成每隔一段時間把即時的天空拍成一張小 cube 貼圖，用 `PMREMGenerator` 預過濾後設成 `scene.environment`。天幕、外緣、日月蝕的光都會自然反映在樓層上，例如背光面會帶天空的藍色。
  - 拍的時候只拍天空（`ENV_LAYER`），下半球換成樓層地面的顏色，不會拍到虛空或雲海。
  - 開啟後，半球光只保留 30%（`envHemiShare`），環境光強度是 `envIntensity` 1.0。
  - 樓層呼叫 `applyLighting({ ..., scene })` 就會啟用，`sky.setEnvironment(false)` 可以關掉。
- **流星**：從 1 px 的線改成沿軌跡的 quad，有亮的頭、會淡出的尾巴和光暈；寬度依亮度而定，越亮的偏綠白色。
- **星星閃爍**：從「只有 3 等以上、仰角 40° 以下的亮星用兩個正弦波 ±18%」，改成上面說明的大氣閃爍模型。
- **日月的大小**：太陽、月亮的視直徑改用真實值，隨距離變化，例如超級月亮。

## 已知限制

- 旋轉加鏡像是剛體變換，**星與星之間的角距不變**：星形會換位置、轉方向、左右相反，但形狀本身還在。最有名的獵戶座被藏到地平線下；北斗七星仍會倒著出現。要不要再進一步處理，在 #305 討論。
- **天極附近可能被上一層擋住**：緯度 35° 時天極在正北、仰角 35°。站在外緣、頭頂有上一層底盤的地方，往北看被擋住的仰角常常比 35° 高。例如從第 80 層懸橋南端（y = −1220，離第 81 層邊緣 220 m）看，第 81 層邊緣的仰角約 52°，紅玉星會被擋住；這是依第 80 層草案 D-96（第 81 層底盤上緣暫定 285 m）估算，數字之後可能變動。
- 星表是 J2000，沒有算歲差（2026 年約差 0.36°）。**刻意不加**：歲差會讓天極慢慢離開紅玉星（每年約 50″），和「紅玉星永遠在天極」的設定衝突。
- 日月蝕表只涵蓋 2001～2100 年。日蝕在塔上的時刻是由表和低精度公式推出來的，跟 NASA 自己算的塔上（35°N 135°E）當地情況（JSEX）比對 35 次：時刻差中位數 17～30 秒，95% 在 1.3 分鐘以內，食分極小的擦邊日蝕最多差 3.5 分鐘；食分差都在 0.012 以內；看得到的日蝕兩邊都是 35 次。月蝕各階段的時長差 2 分鐘以內。
- 本影的亮度（`UMBRA_BRIGHTNESS`）是為了看得見而調的值，實際的月全蝕暗得多。
- 22° 暈只會出現在共用的卷層雲（第 1～75 層，從外緣看出去的方向）；第 76 層以上頭頂沒有雲，所以沒有暈。月華只出現在天幕自己的（水滴）雲。卷層雲的薄厚是固定的雜訊圖樣，還沒有天氣系統去控制。
- 黃道光和大氣輝光的亮度是依文獻的相對比例，再對齊這個模組原本的夜空亮度；絕對亮度沒有校正到 cd/m²。
- 夜視效果只套用在天空；樓層的物件要用 `sky.lighting.scotopic` 自己處理。
- 天幕的投影雲目前還是 2D 的 fbm，不是體積雲。
