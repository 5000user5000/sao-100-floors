---
ai_assisted: true
human_reviewed: false
---

# 芽角兔 035 · 0.3.0-rc.1

這是開發中的觀察用生物。請在場景副本試接。模型以公尺為單位，Y 朝上，預設朝 +Z。接收端提供同一份 Three.js、`three/addons/` 和 WebGL 2。本輪測 r187 與 r170。透過 localhost 或 HTTPS 供檔，讓瀏覽器可以核對 SHA-256。

## 從空場開始

保留網站下載的 ZIP 原樣，在該層空場景按「匯入試接包」。轉到「接進現有專案」時才解壓。請從可信來源檢查程式後再加入自己的專案。

將整包展開在入口模組旁的 `acl035/`，沿用原場景的 import map。在地面完成載入後掛入一次。以下是沒有障礙物的平坦測試區範例，請依實際地面替換兩個查詢。

```js
import { attach } from './acl035/install.mjs'

const rabbits = await attach({
  scene, x: 0, z: 0, yaw: 0, count: 1, respawn: 5,
  ground: (x, z) => 0,
  clear: (x, z, radius) => Math.hypot(x, z) + radius < 3
})

// 放在現有的更新迴圈。dt 用秒，觀察者提供世界座標 x、z。
function updateRabbits(dt, playerPosition) {
  rabbits.update(Math.min(dt, 0.25), playerPosition)
}

// 暫離一隻用 rabbits.leave(0)，離開場景呼叫 rabbits.dispose()。
```

`scene` 須為未縮放、未旋轉、未平移的場景根節點。`ground(x,z)` 回傳頂面高度。`clear(x,z,radius)` 檢查靜態淨空。每隻沿指定方向可前進兩段各 0.78 m，橫向相隔 0.94 m，沒有自由尋路。4 m 內警戒，1.7 m 內且前方有空間時跳離。退到 4.35 m 外可逐漸放鬆。重生倒數結束時，觀察者距出生點至少 4.5 m 才回場。`respawn: 0` 表示不自動回場。倒數以場景更新秒數計。

## 按需要取用

- `bud-hare.glb` 包含中景網格、內嵌材質、29 根骨骼與七段 24 fps 動作。用 GLTFLoader 並設定 MeshoptDecoder。保留骨架的跳躍位移，勿再疊加相同步幅。
- `senses.mjs` 可獨立執行。`actor.mjs`、`pose.mjs` 及 `mount.mjs` 處理動作、個體及群組。`install.mjs` 負責掛載與釋放。
- `placement.json` 由匯出頁依當時選項產生。032、034 的 `usePlacement` 會核對樓層、版本、參數及引擎。`terrain.mjs` 只有這兩個場景的轉接範例。請勿將示範座標直接套到其他地圖。
- 這個版本沒有戰鬥、掉落、帳號、天候判斷或正式採用紀錄。5 秒與 12 秒是試接用數值。

## 來源及使用

原作 @CyberNovaPixelPulse，[第 032 層螢溪圖鑑 035](https://github.com/waterdolphinkiller/sao-100-floors/blob/2f5d753fb21d8b6f200aacc350ac6d882580bcdf/floors/floor-032/monsters.md#L446-L455)。SAO 100 Floors Contributors 自製網格、骨架、材質與動作。這版合併中景網格與七段近景動作，新增距離反應與試接工具。AI 協作，待人工審閱。

設定和美術沿用專案 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)，程式見 [MIT](LICENSE-CODE)。整包或分拆使用時請保留相應署名、來源、改動說明與授權。Three.js、場景及共用環境素材由宿主提供，未包入 ZIP。
