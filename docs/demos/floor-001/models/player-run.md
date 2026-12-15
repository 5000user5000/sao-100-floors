---
ai_assisted: true
ai_role: "Blender 骨架、蒙皮、動作轉移及 Three.js 整合"
human_curator: "@CyberNovaPixelPulse"
---

# 第 001 層城鎮玩家動作

`player-run.glb` 沿用 [player_swordsman.glb](./player_swordsman.glb) 的網格和貼圖，沿襲[共用資產庫](../../../../assets/README.md)列出的 CC BY-SA 4.0。新增 46 根骨骼，包含控制大衣的 18 根骨骼。WebGL 匯出保留每頂點權重最高的四根骨骼，重新正規化，以 Meshopt 和 1K WebP 壓縮。

跑步以 [CMU Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu/) 的 [09-01](https://mocap.cs.cmu.edu/search.php?subjectnumber=9) 為參考，經 [BVH 轉換版](https://github.com/una-dinosauria/cmu-mocap/blob/09a07f54f3bbb58797325f009282d0b2048a2871/data/009/09_01.bvh) 取樣、重定向、調整足部接地及衣襬。資料收集獲 NSF Grant 0196217 支持。CMU 允許用於產品，禁止直接轉售動捕資料，包括轉換格式後的資料。此處只提供角色動畫，未附原始動捕檔。

## 驗收與回退

1. 開啟第 001 層城鎮，觀察待機，按 W 前進、Shift 加速、A 或 D 轉向，再放開按鍵。確認衣襬隨動、停止後回到待機。
2. 在瀏覽器阻擋 `*player-run.glb*` 並重載，確認仍能透過原模型移動。也可以從 manifest.json 的 enabled 移除此項以停用新版。
3. Boss 場景仍直接載入原模型，不依賴新版動作。
