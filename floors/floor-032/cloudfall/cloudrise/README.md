---
ai_assisted: true
human_reviewed: false
human_curator: "@CyberNovaPixelPulse"
---

# 虹瀑群峰與藏風谷 · M11 離線探索與行旅圖

春花山谷的溪岸有粉色櫻花，越過稜線，秋色山林以橘紅糖楓為主。兩邊都混有雲杉。景觀色幫助認路，危險程度另依安全圈、棲地與所在高度判斷。

本版延續 [M10 全層探索版](../README.md)。兩版可分開建置、各自存讀，線上晨市與帳號資料維持原狀。

## 從原始碼建置

需要含 `docs/demos/floor-001` 和 `docs/demos/floor-032` 共用素材的專案工作目錄。以 Node.js **24.21.0**、npm 11 測試。從專案根目錄執行下列指令。

```sh
cd floors/floor-032/cloudfall
npm install --prefix tools/.deps --no-save --no-package-lock --ignore-scripts --no-audit --no-fund esbuild@0.28.2 three@0.187.0 pngjs@7.0.0
node tools/cloudrise-trees.mjs
node tools/build.mjs --cloudrise
node tools/build-atlas.mjs
```

用支援 WebGL 2 的桌面 Chrome 直接開啟 `dist/11-cloudrise/index.html` 遊玩，或開啟同目錄的 `atlas.html` 查圖。兩個 HTML 各自可單檔離線使用。遊戲會在本機記錄位置，請固定使用同一個瀏覽器及檔案位置，避免同時開兩份遊戲。

- 首次安裝依賴及取得八個 GLB 需要網路。樹木工具在記憶體處理下載的 GLB，只把通過驗證的樹包存入 `tools/.deps/tevy/`。日後可用 `node tools/cloudrise-trees.mjs --offline` 檢查快取。若已另備原檔，可用 `node tools/cloudrise-trees.mjs --offline 素材目錄` 離線重建，目錄結構依[清單](trees.json)的 `<slug>/lodN.glb`。遊戲建置會再次核對樹包，並把輸入與成品指紋寫入 `manifest.json`。
- 只查地圖時，安裝依賴後直接執行 `node tools/build-atlas.mjs`。預設包含八個主題及 2,129 筆資料。若有自己的實景截圖，可指定 `node tools/build-atlas.mjs 相片目錄`，用主區或山峰編號命名，例如 `blossom.png`、`amber.jpg`、`P42.jpg`。相片會嵌入該次輸出的 HTML。
- 執行 `node tools/build.mjs` 可重建原有的 `dist/11-cloudfall/index.html`。M10 無需下載樹木。

## 試走三段

1. **從晨市到花谷。** 用 WASD 移動，按 F 看路線，按 G 開行旅簿。選「春花山谷」或「秋色山林」後按「羅盤指引」可看直線方向。想直接比較景色，可選「開發定位」再按「確認試走」。確認後會改變本版存檔位置。
2. **從香草到春蜜。** 在行旅圖搜尋 `G001` 住宅橋公用香草或 `G018` 花谷春蜜。走到遊戲中對應的同層乾地，按 G 開行旅簿，在「現場資訊」點選「試採」或「撤回」。樣本只保留到本次遊戲結束。索道、礦車和攀索請依現場的 E 鍵提示操作。
3. **從地下水門到集水庭。** 在行旅圖切換地表、地底與塔內高度。搜尋 `P42` 看山徑，再查 `L182` 看塔內路段。上塔可走水渠或檢修梯。集水庭北閘封閉，請由南橋回程。受困時按 M，選「返回上次安全點」，落腳處可能仍在野外。

## 這版的範圍

- 6 大區下有 19 個主區、118 個次區。近中景新樹用於春花山谷和秋色山林，最遠約 68 公尺。遠景及古樹沿用原場景，切換時可能看見輪廓變化。
- 依 [67 種生物圖鑑](../../monsters.md) 記錄 134 處棲地、430 個候選位置與 106 處場地演練。實際出現數量依生成規則與周邊環境而定。生物使用簡化外觀和行為，尚未結算傷害與掉落。
- 可查 24 處採集點、聚落與物資路線，探索 85 峰和 34 處發現。可進入 12 處公共建築首層，多數民宅只開放外觀。居民、物資與試採資料供探索使用，尚未接入正式經濟或任務系統。

## 維護與素材

[建置器](../tools/build.mjs) 共用 M10 的地形、晨市素材、控制器與場景模組。啟用 `--cloudrise` 後優先載入本目錄同路徑的 `src/` 和 `market/` 模組，再安裝 M11 的 13 個擴充模組。[資料表](records/) 中的版本與來源雜湊記錄製作時的輸入，重新建置所需資料已隨原始碼提供。[行旅圖建置器](../tools/build-atlas.mjs) 從同一套地形與紀錄重建地表、地底及各高度的塔路，並核對分類數量與塔路高度。

- [樹木清單](trees.json) 收錄 tevy 的 [櫻花樹](https://tevy.dev/models/cherry-blossom-tree)、[糖楓](https://tevy.dev/models/sugar-maple)和[挪威雲杉](https://tevy.dev/models/norway-spruce)。三款來源皆標示 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。[建置工具](../tools/cloudrise-trees.mjs) 核對固定 v1 網址、長度及 SHA-256，使用 Three.js 隨附的 Basis 轉碼器把貼圖轉為 PNG，糖楓選用原有秋葉節點。
- 沿用 [晨市地景](../../../../docs/demos/floor-032/README.md)、[第一層角色及武器](../../../../docs/demos/floor-001/models/manifest.json)與[共用材質](../../../../docs/demos/floor-001/textures/pbr/CREDITS_CC0.json)。遊戲 HTML 保留 Three.js 和 meshoptimizer 解碼器的 MIT 聲明。
- 依賴、下載快取和建置產物均在 Git 忽略的目錄內。AI 協作涵蓋場景、資料、工具及說明。M10 的審閱紀錄僅適用其原版本，M11 待人工審閱。

## 手機全圖與靜態網站

備好上述樹包與依賴後，在 cloudfall 目錄執行 `node tools/build.mjs --pages`。將 dist/pages/index.html 和同目錄 manifest.json 的 assets 所列兩個 .bin 原樣放在 docs/demos/floor-032/mobile/，由 HTTP 供應整個 docs。這兩個檔案是應用程式自行解壓的 gzip 資料，伺服器不可額外標記 Content-Encoding 為 gzip。網站沿用相對路徑下的晨市、角色、武器與共用 PBR，樹木沿用原授權及幾何，單張超過 500 KB 的 PNG 逐次減半。春花山谷和秋色山林接近時才讀取樹包，等候時保留基礎森林。存檔按網站來源隔離，本機試玩紀錄不會自動上傳。

- 橫向開啟，左手移動，右手轉向。放開停步。右下跳躍、互動，空中檢視時點互動返回。右上開地圖和行旅簿。可加 `?touch=1` 強制觸控或 `?touch=0` 關閉。保留原鍵鼠操作。
- 驗收用全新隔離瀏覽器並靜音。雙指同時前進與轉向，放手、取消、按住時開圖再關閉都應停步。點選春花山谷及羅盤指引，再到主城站月台試按互動。確認開發定位到春花山谷、秋色山林後出現櫻花、糖楓，重整可續行。開發定位會修改當前存檔。
- `node tools/build.mjs --mobile` 是同網測試版，dist/mobile 自帶晨市，伺服器需原樣提供清單內的 .gz 位元組。離線單檔仍使用 --cloudrise。
