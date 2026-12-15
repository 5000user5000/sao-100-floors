# Credits · 資料來源與授權

## 星表：Yale Bright Star Catalogue, 5th Revised Edition（BSC5）

- **檔案**：`data/bsc5.bin`（90,968 bytes，9,096 顆星）
- **來源**：Hoffleit, D. & Warren, W. H. Jr. (1991), *The Bright Star Catalogue, 5th Revised Ed.*, Yale University Observatory。經由 Harvard–Smithsonian Center for Astrophysics 的 Telescope Data Center 取得：`http://tdc-www.harvard.edu/catalogs/bsc5.dat.gz`（2026-12-15 下載）。同一份資料也由 CDS／NASA ADC 以 V/50 發布。
- **授權**：公有領域（天文目錄的事實資料，無著作權限制）。保留以上出處，方便查核。
- **我們做了什麼**：只保留每顆星的 HR 編號、J2000 赤經赤緯、V 星等、B−V 色指數；捨棄其他欄位。原始 9,110 筆中有 14 筆沒有座標或星等（新星、已刪除的天體），沒有收錄；310 顆沒有 B−V，畫面上當作 0.6（白偏黃）。
- **格式**（little-endian）：`'BSC1'`、`uint32` 筆數，接著每顆星 10 bytes：`uint16` HR、`uint16` RA×65536/360、`int16` Dec×32767/90、`int16` V×100、`int16` (B−V)×1000（−32768＝未知）。精度約 20″，肉眼看不出差別。
- **檔案內是真實、未旋轉的地球天空**。全塔共用的「旋轉＋鏡像」在 `sky-core.js` 的 `SKY_TRANSFORM_SPEC` 執行，原始資料不改，方便查核和切回地球星空比較。
- 轉檔程式邏輯：讀 BSC5 固定欄寬（HR 1–4、RA 76–83、Dec 84–90、V 103–107、B−V 110–114），寫成上述格式。

## 其他

- 流星雨的輻射點、極大日（以太陽黃經表示）和 ZHR：取整後的公開天文常識數值（International Meteor Organization 年度流星雨表的常用值），只用來排程與決定方向。
- 太陽、月亮位置：Meeus《Astronomical Algorithms》第 25、47 章的低精度公式（截斷到主要項）。
- 大氣散射：Nishita 等人（1993）的單次散射模型，參數取自 Hillaire（2020）。
- 色溫換算：Ballesteros（2012）B−V → 溫度公式；溫度 → RGB 用 Tanner Helland 的近似式。
