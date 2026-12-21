# 共用第三人稱鏡頭（follow-camera）

對應 [#486](https://github.com/waterdolphinkiller/sao-100-floors/issues/486)。鏡頭不穿牆、不穿進 Boss 體內。純 ES 模組，只用 `{x,y,z}` 向量運算，不匯入 three.js，可在手機上不做整場網格射線也能用。

## 用法

```js
import { createFollowCamera } from '../../shared/camera/follow-camera.js';

const cam = createFollowCamera({
  distance: 4.5, height: 1.6,
  boxes: [{ min: [x0, y0, z0], max: [x1, y1, z1] }],   // 牆、柱子（軸對齊盒）
  capsules: [{ a: [..], b: [..], radius: 0.4 }],       // 柱子、樹幹
  cast: (origin, dir, far) => distanceOrInfinity,       // 選填：樓層自己的網格射線或碰撞
});
const boss = cam.addBody({ capsules: [{ a: [..], b: [..], radius: 1.2 }] }); // Boss 膠囊體，每幀可直接改 a/b

// 每幀
cam.update(player.position, yaw, pitch, dt);
cam.apply(camera, playerMesh); // 設位置、lookAt；太近時隱藏玩家模型（state.opacity 可自行做淡出）
// Boss 死亡或離場
cam.removeBody(boss);
```

`yaw` 為 0 時鏡頭在玩家 +z 方向，`pitch` 為正時鏡頭在上方往下看。

## 行為

- 擋到時立即拉近並留 `wallGap` 間隙，不會有一幀在牆內；空出後依 `easeOut` 慢慢拉回。
- `probeRadius` 以四條平行射線近似球體掃掠，細柱或門框邊不會漏判。
- Boss 膠囊體外加 `bodyMargin`。射線起點已在形狀內時不算碰撞，避免抖動。
- 最短距離 `minDistance`；`fadeStart`、`fadeEnd` 決定玩家模型的透明度。

全部參數見 `follow-camera.js` 的 `DEFAULTS`。單獨用碰撞函式：`rayBox`、`rayCapsule`、`castShapes`、`clearDistance`、`fadeFor`。

## 不含

- 鏡頭轉向輸入（滑鼠、觸控拖曳、鎖敵），由樓層或 S08 決定。
- 玩家走進 Boss 模型的移動碰撞（#486 提到可另開）。
- 任何樓層資料。Boss 膠囊體欄位尚未與 `systems/bosses` 對齊，待討論。

## 測試

```
node --test "docs/shared/camera/tests/*.test.mjs"
```
