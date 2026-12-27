---
floor: 38
title: M18 林口高品質 Blender＋PBR 對照試驗（A＝M17 原版／B＝M18）
status: draft
ai_assisted: true
ai_role: Claude Code（claude-fable-5-2）獨立撰寫產生器與網頁整合；未使用其他模型或子代理
human_curator: "@hozircon"
human_reviewed: false
---

# 第 38 層 M18 林口對照報告

範圍：沿用 M17 原場景，只改 v17-a 之前約 10 m 到 v17-d 一帶（林口前後）。不含城鎮、全圖優化、發布。未提交、未上傳。

## 0. 2026-12-21 實測結果

[林口前自由走](http://127.0.0.1:8050/demos/floor-038/m3.html?view=walk&m13=city&count=189&art=17&mouth=1&vp=v17-a) · [林口同機位切換](http://127.0.0.1:8050/demos/floor-038/m3.html?view=walk&m13=city&count=189&art=17&mouth=1&vp=v17-c) · [山道](http://127.0.0.1:8050/demos/floor-038/m3.html?view=walk&m13=city&count=189&art=17&mouth=1&vp=v17-d) · [完整短導覽](http://127.0.0.1:8050/demos/floor-038/m3.html?view=walk&m13=city&count=189&art=17&mouth=1&tour=forest17)

Claude Code 寫產生器與網頁整合，Codex 產製模型、準備材質並在桌面 Chrome 159 獨立設定檔測試。層主尚未確認美術。M18 是試驗入口，原網址不載入額外模型與貼圖。已載入 B 再按 A 會保留資源，首次成本比較須分開開啟頁面。

| 281 m 導覽，1920×1080，DPR 1，high | FPS | P95 ms | 最長 ms | 超過 50 ms | 一般幀峰值 calls / 三角面 |
|---|---:|---:|---:|---:|---:|
| A 首次 | 59.7 | 16.9 | 212.7 | 4 | 82 / 657471 |
| B 首次 | 59.4 | 16.9 | 583.5 | 4 | 89 / 925805 |
| A 同頁重跑 | 60.0 | 16.9 | 17.2 | 0 | 82 / 657471 |
| B 同頁重跑 | 60.0 | 16.9 | 17.2 | 0 | 89 / 925805 |

- 每版一個獨立瀏覽器設定檔，各跑一次首次及一次同頁重走。兩版首次尖峰均在 0.4 m 和約 187 m。B 峰值繪製次數約增 8.5%，三角面增 40.8%，陰影刷新幀從 833790 增至 1143302 面。首次最大間隔是 rAF 觀測，不是網路下載或 GPU 耗時的單獨測量。B 此輪載入 114 ms、建置 350 ms，與幀時間不得直接相加。這是 Blender、擺放與三組掃描材質一起改的結果，不能單獨歸因於 Blender。
- 初版 B 新增 399970 面，部分小碎石佔去遠景面數。調整後 2292 件合併為 8 個網格，新增 309440 面。山道與近景地表變化明顯，遠山仍偏圓滑，山壁有局部突兀石塊。不要直接擴大到全圖。下一步先處理入場卡頓與山脊剪影，再評估第 41 層分區實例化對大範圍重複件的效益。
- Blender 5.3.1 匯出 mouth.glb，25 零件、18129 面、1067024 bytes，GLB 含頂點色、法線與位置。九張 WebP 共 2224780 bytes，含模型共 3.14 MiB，未含整合程式。貼圖依六張 1024 及三張 512、RGBA8 加完整 mip 鏈估算約 36 MiB，非顯存實測。未計幾何與其他緩衝區。
- [Rock Face 03](https://polyhaven.com/a/rock_face_03)、[Forest Ground 04](https://polyhaven.com/a/forest_ground_04)、[Aerial Grass Rock](https://polyhaven.com/a/aerial_grass_rock) 採 Poly Haven CC0。下載來源、作者、轉檔設定及雜湊見 docs/demos/floor-038/assets/m18/CREDITS_CC0.json。
- A 無 B 資源下載。B 四機位確認狀態 ok、頂點色與繞向檢查通過、A/B 切換有效。修正窄螢幕按鈕重疊後已看 390×844 中畫質。三種畫質均可載入，尚未測手機真機。全城七段完成，60.0 FPS，P95 16.8 ms，105 calls、91.4 萬面。直接從城區載入時 B 的可見網格為零，狀態會停在 loading 直到進入樣段繪製，這是城內基準。自由步行進退葉幕、1477 m 導覽、舊版載入、QA10 76/76、世界幾何 105/105、語法及專案驗證通過。
- 本機測試輸出在 _local/blender/m18/final。首次、重跑與按鈕驗證分別留存。試驗不加新岩石碰撞。

## 1. 檔案

| 檔案 | 動作 | 內容 |
|---|---|---|
| `scripts/generate_floor_038_mouth.py` | 新增 | Blender 產生器：只輸出一個無貼圖 GLB |
| `docs/demos/floor-038/m18-art.js` | 新增 | B 版：載入 GLB＋九張貼圖、依地形擺放合批、四支材質、A／B 切換鈕、`window.__m18` |
| `docs/demos/floor-038/m17-art.js` | 修改 | 只在 `mouth=1` 動態載入 m18-art；著色器錯誤分流（B 壞只退 B）；短導覽量測多記版本與 >50 ms 位置 |
| `docs/demos/floor-038/m8-explore.js` | 修改一行 | 重載時保留 `mouth` 參數（只在 art=17） |
| `docs/demos/floor-038/m135-walk.js` | 修改兩處 | 「樣段」列加「M18 林口」重載鈕；切到 M14–M16 時清掉 `mouth` |
| `floors/floor-038/M18_REPORT.md` | 新增 | 本檔 |

沒有動：`m3.html`、`m3.js`、`m17-geo.js`、`m14-*.js`、`m10-*.js`、共用檔。沒有新 CSS 檔（切換鈕樣式寫在 m18-art.js 內）。

資產（由層主準備，程式只讀取）：`docs/demos/floor-038/assets/m18/mouth.glb`，以及 `{rock_face_03,forest_ground_04,aerial_grass_rock}_{diff,nor_gl,rough}.webp` 共九張（Poly Haven CC0）。來源與授權的登錄若依倉庫規範需要另列，本次沒有代寫。

## 2. 產出 GLB

```
blender --background --factory-startup --python-exit-code 1 --python scripts/generate_floor_038_mouth.py -- <絕對路徑>\docs\demos\floor-038\assets\m18\mouth.glb
```

- 零件（名稱是介面，請勿改）：`m18_crag_A/B/C`（各附 `_lod`）、`m18_cliff_A/B`、`m18_outcrop_A/B`、`m18_boulder_A/B`、`m18_talus_A`、`m18_stones_A/B`、`m18_fern_A/B`、`m18_grass_A/B/C`、`m18_herb_A`、`m18_shrub_A`、`m18_flower_A`、`m18_log_A`、`m18_litter_A`，共 25 個物件、兩個材質（`m18_rock`、`m18_plant`）。
- 造型：每個岩體是同一組層面方向的「凸多面體岩塊」聯集（不等厚、沿節理錯開或缺塊、邊角崩切），射線取樣成高模後加層面凹槽、陡面溶蝕溝與坡腳土石裙，再用 Decimate 減面；法線依 42° 夾角分面（稜線銳、岩面平順）。
- 頂點色：岩是遮罩（R 凹處、G 頂面苔、B 積土），植物是線性葉色。沒有 UV（著色器用世界座標三平面投影）、沒有貼圖、沒有 Draco／meshopt。
- 設計面數約 1.8 萬三角形；指令稿結尾會印每個零件的頂點數與面數、總數、檔案大小，超過 3 MB 會以非零碼結束。

## 3. 試走方式

啟動：`python -B -m http.server 8050 --bind 127.0.0.1 --directory docs`，前綴 `http://127.0.0.1:8050/demos/floor-038/m3.html`

| 用途 | 參數 |
|---|---|
| B（M18）自由走 | `?view=walk&m13=city&count=189&art=17&mouth=1` |
| B 四個視點 | 上式加 `&vp=v17-a`／`v17-b`／`v17-c`／`v17-d` |
| B 短導覽＋量測 | 上式加 `&tour=forest17` |
| A（M17 原版，無額外下載） | 去掉 `mouth`：`?view=walk&m13=city&count=189&art=17` |
| 低階 | 加 `&q17=mid` 或 `&q17=low`（low：B 只取三張 diff、物件密度約四成） |

- 畫面上方中央有一顆小列：`B｜M18 Blender＋PBR`＋`A`／`B`／`–`。按 A／B 在同頁、原地、原視角即時切換；`–` 收合成只剩版本字母。按鈕不取得鍵盤焦點（空白鍵、WASD 照常），不改鏡頭。
- 同頁量 A／B 負荷差：先按 A 跑一次 `forest17`（面板選導覽），再按 B 跑一次；面板會標「版本」。導覽途中切換會判無效。
- 主控台：`__m18`（`state`、`mode`、`glb`、`textures`、`loadMs`、`buildMs`、`stats`、`switches`、`visible()`、`set('A'|'B')`、`toggle()`）；`body[data-m18]`＝`loading`／`ok`／`fail`，`body[data-m18-mode]`＝`A`／`B`。

## 4. 驗收清單（實測見第 0 節）

1. `mouth.glb` 產出成功、小於 3 MB、25 個零件名稱齊全。
2. 帶 `mouth=1`：`body[data-m18]` 先 `loading`，在樣段附近畫過 4 幀後變 `ok`；`__m18.textures.count === 9`、`__m18.glb.meshes === 25`、`__m18.glb.vertexColor === true`、`__m18.glb.winding === 'ok'`。
3. 不帶 `mouth`：Network 沒有 `m18-art.js`、`mouth.glb`、九張 webp；畫面、`__m17`、短導覽數值與 M17 相同。
4. 故意失敗（改名 GLB 或任一張貼圖）：`data-m18=fail`、畫面是 A、狀態列有說明、上方只顯示「A｜M17（B 載入失敗）」而沒有切換鈕；`__m18.state === 'fail'`。若是載入後著色器才失敗：自動退回 A、B 鈕停用，短導覽若當時選 B 會判無效，不會誤報通過。
5. v17-a／b：葉簾可撥開與彈回（葉簾程式沒動）；腳下是落葉、土、碎石的實拍質感，路緣有小石、蕨叢、落葉細枝。
6. v17-c：左側陡坡有層疊岩面與突稜；腳下草坡有草浪、露頭與小石；中遠景山脊稜線上有少量岩稜與植被群；白橋位置、藍天、曝光、主構圖不變，沒有東西擋橋。
7. v17-d：右前坡上有岩層與植被，不只腳下。
8. 短導覽 B：一般幀低於 120 calls／120 萬面（預估多 8 個 draw call、新增上限 33.5 萬面；A 實測峰值是 82 calls／65.7 萬面）。進城後樣段隱藏，B 隨之不畫。
9. 無碰撞變化：B 沒有加任何碰撞；`entry`、`forest17` 路線應照舊走完。
10. 既有入口回歸：`art=16`、無 art、`qa=10`、`bench=city`、`node docs/demos/floor-038/m10-verify.mjs`。

## 5. B 做了什麼

- **材質（不改 A 的物件）**：M17 的地表網格 g1–g3 與岩石網格 c／d 在 B 時改掛 B 材質＝M17 原著色器＋樣段範圍內混入掃描貼圖。色彩用「貼圖 ÷ 該張平均色」當相對明暗與色偏，乘在 M17 原配色與暖灰金石灰岩色上，所以曝光與整體色調不跟著掃描圖跑。林下用 forest_ground（近 2.1 m／遠 10.8 m 兩個尺度），草坡用 aerial_grass_rock（3.4 m／16 m，圖上偏灰處成片露出石灰岩與土），陡面用 rock_face（兩軸投影 5.3 m）；小徑與磨損帶的邊界用掃描圖的明暗打碎。法線與粗糙度在 26–90 m 淡出。
- **取樣器**：地表 12 個（M17 的 3 個＋9 張）＋陰影圖，低於 16；啟動時檢查 `MAX_TEXTURE_IMAGE_UNITS`，不足直接判失敗退 A。每片元多 14 次取樣（low 為 6 次）——這是 B 主要的 GPU 負荷來源。
- **GLB 岩**（三平面投影、頂點遮罩控制凹處暗部、頂面苔、底部積土）：左崖峭壁面貼坡擺放並依坡面取樣下埋；岩脊以腳印內最低地表為基準半埋；草坡露頭依地表法線傾斜；小徑邊小石組與土石堆；自 v17-c、v17-d 眼位放射取樣，只在實際看得到的陡面與稜線放岩稜；260–1300 m 山脊用 `_lod` 零件，視角高度約 1.6° 以內，靠場景原有的霧淡入；河岸零星大石。
- **GLB 植物**（實體幾何、雙面、頂點色、逆光透亮、風動、走過會被撥開）：林下成叢的蕨、闊葉草本、落葉細枝、倒木、灌叢；草坡上與 M17 草卡同一組草浪式子的草簇、抽穗草、草花；岩腳與山脊的植被群。
- **合批**：最多 8 個網格（岩 4：cliff／near／slope／far；植物 4：forest／mead1／mead2／far）；近處岩石與三個植物桶超過 130／150 m 不畫。不投陰影。
- **限制條件**：大岩離小徑 6 m 以上；林口視廊內只放頂端低於視線 4° 的東西；不與 M17 的樹幹、岩塊碰撞圓相疊；不加樹。

## 6. 已知限制與風險

- 窄螢幕切換鈕跟隨城市面板。草坡色調與遠景尺度待層主確認。

- `state` 只有在樣段附近實際畫過 B 才會變 `ok`；從城裡進場會停在 `loading`，走到樣段才轉。
- B 的岩沒有碰撞：走下草坡可以穿過露頭與岩脊。
- 中遠景岩稜放在解析地形上並下埋 1.2 m 以上；遠景 18 m 格網與解析地形落差更大處仍可能露底或埋太深。
- 遠處植被群是放大的灌叢零件，近看（飛行）會露出大葉片。
- 樣段範圍用林口座標的 a、b 判斷，林內右側深處（b > 12 且 a < −33）的地表也會吃到 B 材質，離小徑 12 m 以上。
- g1 地表網格（a −100…−20）整片換成 B 著色器，範圍外輸出與 A 相同但取樣成本照付。

## 7. 退路

- 關掉 B：網址去掉 `mouth`，或按 A。
- 徹底移除：刪 `m18-art.js`、`assets/m18/`、產生器；還原 `m17-art.js`（搜尋 `m18`）、`m8-explore.js` 一行、`m135-walk.js` 兩處。
