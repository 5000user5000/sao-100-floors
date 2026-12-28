# 第 38 層 Demo（開發中）

> AI-assisted（Claude Code），由層主 @hozircon 規劃並審看畫面。`human_reviewed: false`。

本目錄有兩個入口：

| 入口 | 內容 |
| :--- | :--- |
| `play.html` | **科里基昂主城試走版**：下山道、城外農牧區、平原城區與洞內七層，可在同一個世界內步行。轉址到 `m3.html` 並帶上試走參數。 |
| `index.html` | **全層白盒原型**（舊版 v0.4 地形）：看整層比例、巨橋與神殿的視線，頁內有連到試走版的連結。 |

## 執行

瀏覽器不允許 `file://` 讀資料檔，請從儲存庫根目錄啟動本機伺服器：

```bash
python -m http.server 8038 --bind 127.0.0.1 --directory docs
```

開啟 <http://127.0.0.1:8038/demos/floor-038/play.html>（試走版）或 <http://127.0.0.1:8038/demos/floor-038/>（全層白盒）。

## 試走版

- 操作：WASD 行走、拖曳轉頭、Shift 跑步、R 重置；面板可切換視點與導覽路線。
- 程式：`m3.html`／`m3.js` 為主程式，其餘 `mNN-*.js` 依開發階段分檔（地形、下山道、城外、城區、民房、重要建築、石紋與鋪面），由 `m3.js` 依網址參數載入。
- 素材：`assets/corycion-house.glb`、`assets/m18/mouth.glb` 為本層以程式產生的模型；`assets/m18/` 的三組地面／岩石貼圖取自 Poly Haven（CC0），來源見 `assets/m18/CREDITS_CC0.json`。其餘貼圖沿用第 1 層共用 PBR 貼圖或由程式產生，樹木沿用第 41、74 層素材，天空與水面使用 `docs/shared/`。

### 已知限制

- 高畫質最高約 136 draw calls、291 萬面，開頁約 22 秒（RTX 3080 Ti、1920×1080）；中低畫質與手機尚未調整，也沒有在手機上測過。
- 沒有戰鬥、NPC 與任務；建築不能進入；15 號特殊建物仍是佔位。
- 面板保留開發用的切換項（美術版本、規模等）。
- 尚未接入共用登入／HUD 等跨層系統。

## 全層白盒

網址參數：`?vp=2`（直接到第 2 個英雄視點）、`?labels=0`（隱藏地名）、`?sun=12`（太陽高度，度）。

| 檔案 | 內容 |
| :--- | :--- |
| `map.yaml`、`heightmap.png`、`preview-map.webp` | 由 `scripts/generate_floor_038_heightmap.py` 自 `floors/floor-038/map.yaml` 產生；修改地圖請改來源檔後重跑腳本 |
| `png16.js` | 零依賴 16-bit PNG 解碼 |
| `terrain.js`、`props.js`、`wanderer.js`、`controls.js`、`main.js` | 高度場與地形、地標白模、占位角色、操作、場景組裝 |

白盒只有地形碰撞，未接共用光影模組與正式素材。

## 測試

本層的純世界驗證（不需瀏覽器）：

```bash
for t in m10 m22 m24 m26 m31 m32 m33; do node docs/demos/floor-038/$t-verify.mjs; done
```

`m22-verify.mjs` 會拿程式內的城外規劃與定案稿 `m22-plan-03.svg` 逐點比對。瀏覽器內的檢查以 `m3.html?qa=1`、`?qa=8`、`?qa=10` 等參數執行。`m1.html?qa=1`、`m2.html?qa=1` 是下山道與初見視野兩組模組的回歸檢查頁。
