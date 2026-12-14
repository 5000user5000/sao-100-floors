# 第 38 層 白盒原型（本地，未上架）

> ⚠️ **狀態：本地白盒，不送 PR。** 依 [`CONTRIBUTING.md`](../../../CONTRIBUTING.md) 3D Demo 上架品質紅線，本原型僅供層主驗證比例、視線與動線；達到展示級品質（接入共用光影、正式素材）後才會開 `docs/demos/floor-038/` PR。

## 執行

瀏覽器不允許 `file://` 讀資料檔，請在 `docs/` 目錄啟動本機伺服器：

```bash
cd docs
python -m http.server 8038
```

開啟 <http://localhost:8038/demos/floor-038/>。

網址參數：`?vp=2`（直接到第 2 個英雄視點）、`?labels=0`（隱藏地名）、`?sun=12`（太陽高度，度）。

## 資料來源

| 檔案 | 來源 |
| :--- | :--- |
| `map.yaml` | 由 `scripts/generate_floor_038_heightmap.py` 自 `floors/floor-038/map.yaml` 複製 |
| `heightmap.png` | 同上腳本產生（16-bit 灰階，0.1 m 精度） |
| `preview-map.webp` | 同上腳本產生（小地圖） |

修改地圖請改 `floors/floor-038/map.yaml`，再執行 `python scripts/generate_floor_038_heightmap.py`。

## 程式

| 檔案 | 內容 |
| :--- | :--- |
| `png16.js` | 零依賴 16-bit PNG 解碼（canvas 只有 8-bit，會讓地形出現 1.6 m 梯田紋） |
| `terrain.js` | 高度場（碰撞與擺放共用）、路線與河床雕刻、地形網格、河道、樹林 |
| `props.js` | 比夫羅斯特（含西端天際淡出）、懸吊索、阿特拉斯神殿、衛星神殿、科里基昂、波羅斯村、轉移門、圓盤外緣 |
| `wanderer.js` | 原創占位角色（1.72 m，純幾何） |
| `controls.js` | 移動、坡度限制（> 55° 爬不上）、第一／第三人稱、飛行檢視 |
| `main.js` | 場景組裝、天空與霧、HUD、小地圖 |

## 已知限制（白盒階段刻意不做）

- 建築與橋無碰撞，只有地形碰撞。
- 科里基昂洞內區只做洞口，洞內街區未建。
- 未接共用光影模組（`aincrad-lighting.js`）與正式素材。
