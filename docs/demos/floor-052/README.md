# 第 52 層網頁展示：懸穀城與逆秤糧廊

狀態：**可玩的 3D 世界**（主線從頭到守層 Boss 都能完成，兩種結局）
`ai_assisted: true`・`human_reviewed: true`・`human_curator: @dick12339-arch`

程式、場景、文字由 AI 依層主方向製作，層主玩過 v0.10.0 的主線，並看過 v0.13.0 試玩版。層主已審閱 v0.15.0 本次變更。規格在 `floors/floor-052/`，兩邊的數值以這裡的程式為準。

帳上寫著九批冬糧全部送達，灶上的湯卻是稀的。跟著灰雀找到掛在城底的糧，把它們拉上來，決定最後一袋的去處，再進司秤塔打守層 Boss「司秤獸・鐵頷」。
## v0.15.0 糧路簿

選單可切換實景地圖與平面圖。選「拓印」或「料箱」後點圖示追蹤。每條委託集齊三枚拓印就會結算。補料箱每次給兩份，遊戲內經過 150 秒後補貨。打開糧路簿查看材料，向希格強化長劍、護胸、短靴或腕帶。


## 秤的規則

指針指著哪邊，哪邊就重。扛著糧袋走得慢、不能揮劍，但陣風比較推不動。陣風每 13 秒一次，麥田會先倒下來。

## 操作

| 桌面 | 手機 | 動作 |
| --- | --- | --- |
| WASD／方向鍵 | 左半邊拖曳 | 移動 |
| Shift | 拖曳到最外圈 | 全速跑 |
| C | 輕推 | 走路 |
| 滑鼠 | 右半邊拖曳 | 轉視角 |
| 左鍵／J | 大紅鈕 | 攻擊，連按三下是一套連擊 |
| 右鍵／Q | 盾牌 | 格擋，抓準時機會彈反 |
| 空白鍵 | 旋轉箭頭 | 翻滾 |
| K／1、L／2 | 劍技鈕 | 斷秤斬、落斗突刺 |
| F | 左右箭頭 | 換手（Switch） |
| R | 藥水鈕 | 喝藥水 |
| Tab／T | 鎖定鈕 | 鎖定敵人 |
| E | 提示鈕 | 對話、扛起、放下、互動 |
| M／Esc | 小地圖 | 地圖、選單 |

網址參數：`?weather=clear|cloud|haze` 固定天氣、`?fps=1` 顯示幀率、`?dynres=0` 關閉動態解析度。

## 直接引用的檔案

- `docs/shared/`：主角模型（`models/players/hero_kirito`，手機用 `_low`）、`aincrad-save`、`avatar/expression`、`camera/see-through`、`dynres`、`feel`、`fps-meter`、`phone`、`sky`、`sword-trail`、`link-start-login`。
- `docs/demos/floor-029/`（同一位層主）：`assets/motion.glb` 動作、`vendor/smooth/` 順暢度、`vendor/link-start/` 起始畫面版型。改第 29 層這些檔案時要一起測第 52 層。

## 上下層銜接

`js/link5x.js` 只讀 `flag_f051_boss_cleared`，只寫本層的 `flag_f052_*` 和 Boss 擊破紀錄。約定寫在 `floors/floor-052/interfaces.md`。第 51 層還沒有可玩的頁面，樓梯口目前只能看木牌。

## 尚未驗證

- 實體手機、手把、聲音與真機幀率。
- 每格繪製次數（模擬環境量的，不是幀率）：省電畫質 105–149 次，精細畫質 149–210 次，城內最高。

素材出處與授權在 `assets/CREDITS-art.txt`、`assets/CREDITS-motion.txt`。程式 MIT，內容 CC BY-SA 4.0。
