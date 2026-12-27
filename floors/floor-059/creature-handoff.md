---
floor: 59
ai_assisted: true
ai_role: "Claude 整理來源、量測資料與測試紀錄"
human_reviewed: true
human_curator: "@andyy0216"
---

# 第 59 層 ACL 交件單

依 [`HANDOFF.md`](../../systems/creatures/guides/templates/HANDOFF.md) 填寫，供 PR 說明引用。尺寸為公尺，摘要為 SHA-256 前 12 碼。本文件已由層主 @andyy0216 於 2026-12-26 閱讀；程式碼未逐行審閱。權利欄只記錄已取得的同意，其餘列為待核對，核准欄位未代填。

![四件作品與 1.72 公尺人形的同框圖](./assets/creatures-lineup.webp)

同框圖由左至右：黑曜甲蟲（上方為灰羽剪風鷹）、1.72 公尺人形、風蝕鐵骨狼、斷風鐵翼・風脊調律者。人形是比例參考。

## 一覽

| 作品 | 性質 | 既有登記 | 本次要處理的事 |
| --- | --- | --- | --- |
| 風蝕鐵骨狼 | 本層程式造型 | 本次新增 `proc_059_ironwolf` | 核對登記內容 |
| 灰羽剪風鷹（峽谷） | 本層程式造型 | 本次新增 `proc_059_galehawk`，與 `proc_059_hawk` 是不同造型 | 核對登記內容 |
| 黑曜甲蟲 | 本層程式造型 | 本次新增 `proc_059_beetle` | 核對登記內容 |
| 斷風鐵翼・風脊調律者（守層 Boss） | 本層程式造型 | 本次新增 `proc_059_galeknight` | 核對登記內容 |
| 草脊滑翔鼬（傘狀島） | 本層程式造型 | 2026-12-27 新增 `proc_059_ferret` | 核對登記內容 |
| 盤旋鷹（城鎮上空） | 本層程式造型 | `proc_059_hawk`（L2） | 造型未改，但所在檔案 `danac-nature.js` 已修改，登記的行號與摘要已重建 |

登記資料由層主授權，與本層內容放在同一個 PR：`docs/creature-library/procedural.mjs`、`systems/creatures/registry/provenance.mjs`，以及由工具重建的 `models.json` 與 `registry.json`。登記只記錄來源與程式證據，不代表已核准授權、跨層使用或人工驗收。

## 1. 風蝕鐵骨狼（Gale-Worn Ironwolf）

- **來源**：`wolf-body.js` 的 `createWolfBody` 與 `wolf-gait.js` 的 `createGait`，以程式產生網格、骨架與動作，沒有外部模型或貼圖。早期版本沿用共用模型蘆影狼（`monster_reedshade_wolf`），已完全移除，新造型沒有取用它的網格、骨架或動畫。
- **權利**：本層原創，AI 協助製作。造型與輸出網格以 CC BY-SA 4.0 釋出，由層主 @andyy0216 於 2026-12-26 同意；程式碼依專案 LICENSE。
- **空間**：高 1.51（含耳）、長 2.26（含尾）、寬 0.54。Y 軸向上，朝 +Z，支點在腳底。沒有實體碰撞，撲倒距離 1.5。
- **表現**：每隻 20,680 面、3 個蒙皮網格、3 種材質、30 個骨頭；同場 3 隻，共用同一份網格。首次建立約 0.25 秒（桌機 CPU，Chromium）。

| 能力 | 檔案、函式或片段 | 觸發與結束 | 測試結果或缺件 |
| --- | --- | --- | --- |
| 骨架或部件 | 根（`hips`）、軀幹（`spine`、`chest`）、頭（`neck`、`head`、`jaw`、雙耳）、左右前後肢各四至五節、尾四節 | — | 靜止、行走、奔跑、齜牙、撲躍圖已看過 |
| 動作 | `createGait().step`：待機、走、小跑、奔跑、齜牙壓低、撲躍，依速度連續混合 | 循環；撲躍只在撲倒玩家時播放 | `wolf-gait.test.mjs`：支撐腳不打滑（誤差小於 2%）、腳不入地、姿勢不跳變；沒有受擊與死亡動作（本層沒有戰鬥） |
| 行為 | `wolf-rules.js` 的 `createPack`：`patrol`、`listen`、`hunt`、`lured` | 靠氣味（順風）、腳步聲、視線察覺；失去目標後回到巡邏；玩家被撲倒會退回避風處 | `wolf-rules.test.mjs`、`road-rules.test.mjs` 通過 |

## 2. 灰羽剪風鷹（Shear-Wing Hawk）

- **來源**：`canyon-beasts.js` 的 `createHawk`（首次提交 `22e64830`），由基本幾何體組成，沒有外部模型或貼圖。
- **權利**：本層原創，AI 協助製作；造型與輸出網格以 CC BY-SA 4.0 釋出，由層主 @andyy0216 於 2026-12-26 同意；程式碼依專案 LICENSE。
- **空間**：翼展 5.96、長 2.32。朝 +Z，支點在身體中央。沒有實體碰撞。
- **表現**：每隻 406 面、14 個網格、4 種材質；同場 3 隻。

| 能力 | 檔案、函式或片段 | 觸發與結束 | 測試結果或缺件 |
| --- | --- | --- | --- |
| 骨架或部件 | 左右翼各兩節，沒有骨架 | 滑翔到收翼 | 只看過圖片 |
| 動作 | `pose(t, tuck, beat)` 程式動作 | 拍翼循環；收翼俯衝 | 未逐格檢查 |
| 行為 | `canyon-rules.js` 的 `createCanyon`、`HAWK` | 風停且玩家帶著銅管、未在岩簷下，1.5 秒後俯衝；躲進岩簷或起風就放棄；叼走的銅管會放回谷底 | `canyon-rules.test.mjs` 通過 |

## 3. 黑曜甲蟲（Obsidian Carapace）

- **來源**：`canyon-beasts.js` 的 `createBeetle`（首次提交 `22e64830`），由基本幾何體組成，沒有外部模型或貼圖。
- **權利**：同剪風鷹。
- **空間**：長 4.50（含角）、寬 3.64（含腳）、高 1.64。朝 +Z，支點在地面。以谷道位置擋路（前後 1.75），沒有網格碰撞。
- **表現**：每隻 2,286 面、35 個網格、5 種材質；同場 3 隻。網格數偏多，可再合併。

| 能力 | 檔案、函式或片段 | 觸發與結束 | 測試結果或缺件 |
| --- | --- | --- | --- |
| 骨架或部件 | 兩片翅鞘、頭、六隻兩節腳，沒有骨架 | 趴低到翻身 | 只看過圖片 |
| 動作 | `update(dt, t, b, wind)` 程式動作 | 抬身、翻倒掙扎、鑽地離開 | 未逐格檢查 |
| 行為 | `createCanyon`、`BEETLE`：`low`、`up`、`over`、`gone` | 9 公尺內敲岩壁會抬身，陣風中被掀翻，9 秒後鑽地讓路；沒等到陣風就趴回去 | `canyon-rules.test.mjs` 通過 |

與設定的差異：README 寫「以打擊武器翻掀」，Demo 沒有戰鬥，改由陣風掀翻。

## 4. 斷風鐵翼・風脊調律者（Gale-Breaker Vane-Arbiter）

- **來源**：`gale-knight.js` 的 `createGaleKnight`（`8f86209ffccd`，首次提交 `832df22f`），以程式產生網格與骨架，沒有外部模型。裝甲貼圖引用 `docs/demos/floor-001/textures/pbr/dark_iron_*.webp`。
- **權利**：造型為本層原創，AI 協助製作；造型與輸出網格以 CC BY-SA 4.0 釋出，由層主 @andyy0216 於 2026-12-26 同意，程式碼依專案 LICENSE。貼圖不在此同意範圍：第 1 層的 [`CREDITS_CC0.json`](../../docs/demos/floor-001/textures/pbr/CREDITS_CC0.json) 登記為 Poly Haven `metal_plate`，CC0。
- **空間**：設計身高 17.6，含頭頂風標 17.98；待機時含雙翼與雙劍寬 24.10、深 17.11。朝 +Z，支點在地面。腳部碰撞由 `gale-room.js` 處理。
- **表現**：22,860 面、15 個蒙皮網格、7 種材質、29 個骨頭；同場 1 隻。

| 能力 | 檔案、函式或片段 | 觸發與結束 | 測試結果或缺件 |
| --- | --- | --- | --- |
| 骨架或部件 | 本層自訂的 29 個骨頭，未對照共用骨架 | — | 不能直接套用共用動作 |
| 動作 | `POSES` 的 12 個姿勢，加上程式步伐與漸變 | 待機、揮斬、掃擊、升空、落地、反擊、跪倒等 | 姿勢圖已看過；劍、翼穿插未逐格檢查 |
| 行為 | `gale-fight.js` 的 `createFight`，**只有第一階段的單人原型** | 四種招式，斬斷腳踝後跪倒，露出飛輪；7 條血條剩 4 條時結束 | `gale-fight.test.mjs` 通過，只驗規則，**未驗證平衡** |

玩家的攻擊、閃避與血量是暫時做法，等共用戰鬥系統推出後替換。

## 5. 草脊滑翔鼬（Wind-Glider Ferret）

> 本節於 2026-12-27 新增，由層主 @andyy0216 於同日審閱；程式碼未逐行審閱。

- **來源**：`ferret-body.js` 的 `createFerretBody`，以程式產生網格、骨架與動作，沒有外部模型或貼圖。皮膚的產生方法與毛髮材質沿用本層 `wolf-body.js`，造型、骨架與動作另做。製作前以「鼬、貂、松鼠、滑翔、ferret、weasel、glider」查過 ACL，沒有可沿用的作品（松鼠只有共用人形替身）。
- **權利**：本層原創，AI 協助製作。造型與輸出網格以 CC BY-SA 4.0 釋出，由層主 @andyy0216 於 2026-12-27 同意；程式碼依專案 LICENSE。
- **登記**：`proc_059_ferret`，由層主授權，2026-12-27 登記，清單現為 81 筆。登記表原本因第 58 層改版後圍巾貓的定位字串失效而無法重建，本次把 `proc_058_cat` 的定位由 `n.catTail` 改為 `n.catRig`，沒有修改第 58 層的遊戲。
- **空間**：高 0.71（含耳）、長 2.44（含尾）、寬 0.50；張開皮膜時寬 1.75。Y 軸向上，朝 +Z，支點在腳底。沒有實體碰撞，咬中距離 0.95。
- **表現**：每隻 11,100 面（身體 10,940、皮膜 160）、2 個網格、2 種材質、17 個骨頭；同場 6 隻，身體共用同一份網格，皮膜每幀在 CPU 計算。首次建立約 0.11–0.19 秒（桌機 CPU，Chromium）。

| 能力 | 檔案、函式或片段 | 觸發與結束 | 測試結果或缺件 |
| --- | --- | --- | --- |
| 骨架或部件 | 軀幹三節、頸、頭、四肢各兩節、尾四節，加上腕到踝的皮膜 | — | 站立、奔跑、伏低、滑翔、落地圖已看過 |
| 動作 | `createFerretBody().update`：張望、奔跑、伏低、滑翔、落地攤平，連續混合 | 依狀態切換 | 各姿勢與奔跑一輪量過，最低點不低於地面；腳步打滑**未檢查**；沒有受擊與死亡動作（本層沒有戰鬥） |
| 行為 | `ferret-rules.js` 的 `createFerrets`：`graze`、`alert`、`stalk`、`crouch`、`glide`、`rest` | 25 公尺內或聽到奔跑會察覺；鎖定方向後起飛，撲空或撞樹會停頓；玩家進安全處或走遠就放棄 | `ferret-rules.test.mjs` 8 項通過。閃避與直走都是模擬玩家，**未驗證真人難度** |

## 試接與採用

| 來源層 | 宣告適用 | 試接紀錄 | 實際採用與證據 |
| --- | --- | --- | --- |
| 第 59 層（鐵骨狼） | 未宣告跨層適用 | 只在本層，Three.js 0.170 | `road.html` 三隻、`spire.html` 迷宮塔巡邏道三隻 |
| 第 59 層（滑翔鼬） | 未宣告跨層適用 | 只在本層 | `island.html` 六隻 |
| 第 59 層（鷹、甲蟲） | 未宣告跨層適用 | 只在本層 | `canyon.html` 各三隻 |
| 第 59 層（Boss） | 未宣告跨層適用 | 只在本層 | `boss.html` |

## 測試與重現

```sh
cd docs/demos/floor-059
node --test tests/wolf-gait.test.mjs tests/wolf-rules.test.mjs tests/road-rules.test.mjs tests/canyon-rules.test.mjs tests/gale-fight.test.mjs
```

- 2026-12-26，Node 24：上列 23 項全數通過。
- 面數、網格數與尺寸是在 Chromium（SwiftShader 軟體繪圖）載入實際模組量得，尺寸取待機姿勢。
- `node scripts/build_acl_registry.mjs --check`：80 筆，通過。原本會因第 27 層改版後登記位置失效而中止，本次把 `proc_027_pantong` 指到 `js/content/boss-pantong.js`，沒有修改第 27 層的遊戲。該層外觀另以 GLB 顯示，那份 GLB 尚未登記。
- 重建時另有 28 筆既有登記更新行號或檔案摘要，內容欄位不變。
- `node --test scripts/acl_*.test.mjs` 全數通過。`docs/creature-library/check.test.mjs` 18 項中有 1 項失敗：它在第 34 層找 `town.update(dt);`，該層在 `main` 上已改成 `town.update(dt, player.pos);`，與本次登記無關，未修改。
- `acl_scan.mjs --check --review`：`wolf-body.js`、`canyon-beasts.js`、`gale-knight.js` 已對到登記，只剩人工核對項目。`wolf-pack.js` 仍提示未登記，它只負責擺放與更新狼群，造型登記在 `wolf-body.js`。

**未測**：真實顯示卡與手機的幀時間、遠景數量、短片、多人同場、其他樓層試接、在同一頁面反覆進出後的資源釋放（目前靠換頁釋放）。

## 確認

- [ ] 已核對原始來源、授權、作者與受影響的舊版本
- [x] 已附校驗命令、結果、未測項目與重現方式
- [ ] 已列出可證明的等級、尚缺能力、負責者與下一步（等級由登記工具依程式證據推定，待維護者核對）
- [x] 本人已審閱（@andyy0216，2026-12-26，限本文件內容）
