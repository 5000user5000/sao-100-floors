---
ai_assisted: true
human_reviewed: true
reviewed_revision: "8611442"
human_curator: "@CyberNovaPixelPulse"
---

# 虹瀑群峰與藏風谷 · 全層離線探索版

從轉移門穿過晨市，沿東橋上塔，再由檢修梯下到地下水門，循螢溪回到地表。這條環線可以用同一個角色全程走完。地表直徑 6.9 公里，包含 85 座山峰、主城、三村和五處野外據點。

## 建置與試玩

請使用完整專案工作目錄。建置會讀取本專案的 [晨市](../../../docs/demos/floor-032/) 和 [共用角色與貼圖](../../../docs/demos/floor-001/)。從專案根目錄執行下列指令，已在 Node.js 24 和 npm 11 環境建置。

```sh
cd floors/floor-032/cloudfall
npm install --prefix tools/.deps --no-save --no-package-lock --ignore-scripts --no-audit --no-fund esbuild@0.28.2 three@0.187.0
node tools/build.mjs
```

用支援 WebGL 2 的桌面 Chrome 開啟 `dist/11-cloudfall/index.html`。建置後可單獨複製這個 HTML 離線試玩，無需伺服器。保留相同瀏覽器及檔案位置可延續本機進度。此版使用獨立存檔，不連線到帳號。既有晨市頁面仍可照常使用。

| 操作 | 按鍵 |
|---|---|
| 移動、跑步、慢步、跳躍 | WASD、Shift、Q、空白鍵 |
| 看四周、調整距離 | 拖曳或方向鍵、滾輪 |
| 地圖與山徑 | F |
| 攀索或搭索道 | 端點按 E，攀索時 W 前進、S 折返 |
| 第一人稱、自由鏡頭、隱藏介面 | C、V、H |
| 操作說明、返回轉移門 | M、R |

初次試走可從晨市循天瀑環廊往住宅橋，約兩三分鐘。想看水岸可從東水車往漁村。一般住宅以外觀為主，主城與村莊合計開放 12 間公共建築首層。迷宮塔可抵達集水庭，通往下一層的閘門關閉。此版聚焦探索，未接入任務、戰鬥或居民作息。

## 原始碼與資料

- [建置器](tools/build.mjs) 將地形、場景、Three.js 與既有素材打包，並產生同目錄的 manifest.json。建置工具的依賴只裝在忽略的 tools/.deps 內，首次安裝需要網路或 npm 快取。
- [素材介接](market/assets.mjs) 讀取模型清單與素材。離線程式固定採用 [0637add](https://github.com/waterdolphinkiller/sao-100-floors/tree/0637addfb7f65d3d703b933820782d870c8f06ca/docs/demos) 的實作，建置時不再擷取上游 JS 字串。market/actor.mjs 改編自 floor-001 的 glb-rig-loader、town-player 和 floor-032 的 avatar，motion.mjs 源自 app，valley.mjs 源自 world、surfaces、understory、sky。升級時需手動同步這三個模組。
- [場景入口](src/main.mjs) 串連地表、聚落、地底和塔。[地形取樣](terrain/height.mjs) 使用 4 公尺間距，[解碼器](tools/terrain.mjs) 從 height.br 還原相鄰格差分，從 land.br 解壓地表分類，逐檔核對 SHA-256。還原後 height.bin 為 1793 × 1793 小端序有號 16 位公分值，land.bin 為同格點的單位元組分類資料。重編時以 `node tools/terrain.mjs 原始資料夾` 讀取這兩份 .bin，更新 .br 與 sha256.json。
- atlas、plans 和 design 保存執行時使用的地標、聚落、林地、洞室與山徑資料。atlas 中早期設計檔的指紋只供溯源，建置不依賴那些檔案。
- 原創地圖與程式由層主和 Codex 協作。晨市沿用 [#407](https://github.com/waterdolphinkiller/sao-100-floors/pull/407)，動作、模型及材質沿用專案既有來源與授權標示。層主已試玩並確認完成 8611442 版本的人工審閱。此紀錄僅涵蓋該版本，後續變更另行核對。
