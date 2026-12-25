---
floor: 59
ai_assisted: true
ai_role: "Claude 整理來源、量測資料與測試紀錄"
human_reviewed: false
---

# 第 59 層 ACL 交件單（草稿）

依 [`HANDOFF.md`](../../systems/creatures/guides/templates/HANDOFF.md) 填寫，供 PR 說明引用。尺寸為公尺，摘要為 SHA-256 前 12 碼。以下全部**尚未人工審閱**。權利欄只記錄已取得的同意，其餘列為待核對，核准欄位未代填。

![四件作品與 1.72 公尺人形的同框圖](./assets/creatures-lineup.webp)

同框圖由左至右：黑曜甲蟲（上方為灰羽剪風鷹）、1.72 公尺人形、風蝕鐵骨狼、斷風鐵翼・風脊調律者。人形是比例參考。

## 一覽

| 作品 | 性質 | 既有登記 | 本次要處理的事 |
| --- | --- | --- | --- |
| 風蝕鐵骨狼 | **沿用改造**共用模型蘆影狼 | 模型 `monster_reedshade_wolf`（L2），本層變體未登記 | 登記為既有模型的本層變體，不另立模型 |
| 灰羽剪風鷹（峽谷） | 本層程式造型 | 未登記，與 `proc_059_hawk` 是不同造型 | 新登記 |
| 黑曜甲蟲 | 本層程式造型 | 未登記 | 新登記 |
| 斷風鐵翼・風脊調律者（守層 Boss） | 本層程式造型 | 未登記，規格檢查也沒有列為候選 | 新登記 |
| 盤旋鷹（城鎮上空） | 本層程式造型 | `proc_059_hawk`（L2） | 造型未改，但所在檔案 `danac-nature.js` 已修改，登記的行號與摘要需重建 |

正式登記要改 `docs/creature-library/` 與 `systems/creatures/registry/`，不在本層寫入範圍，本次只交件，**請維護者決定由誰登記**。

## 1. 風蝕鐵骨狼（Gale-Worn Ironwolf）

- **來源**：身體、骨架與動作引用 `docs/shared/models/monsters/monster_reedshade_wolf.glb`（`1673358bdb63`，919,004 位元組），由 @YiShan8787 在 #456（`7af6fae3`）提交，登記備註為「由 Claude Code 以 Blender 腳本製作」。沒有複製或修改原檔。
- **本層修改**（`wolf-pack.js`，`23b99b08fc8e`，首次提交 `12d30bd7`）：放大 1.22 倍、隱藏蘆葦、改毛色與粗糙度、在骨頭上加冷鋼背甲；吼聲以程式合成。
- **權利**：共用清單標示 CC BY-SA 4.0。**作者未明示、逐件授權與跨層使用在 ACL 登記中仍為「待核對」。**
- **交付**：GLB，執行時載入，不需要解碼器。未使用遠距版 `monster_reedshade_wolf_low.glb`。
- **空間**：高 1.70（含背甲與耳）、長 1.97、寬 0.67。Y 軸向上，朝 +Z，支點在腳底。沒有實體碰撞，撲倒距離 1.5。
- **表現**：每隻 20,407 面、11 個網格、2 種材質、39 個關節；同場 3 隻。

| 能力 | 檔案、函式或片段 | 觸發與結束 | 測試結果或缺件 |
| --- | --- | --- | --- |
| 骨架或部件 | 沿用 39 個關節；背甲固定在 `chest`、`spine`、`hips` | — | 靜止與行走圖已看過；極限姿勢的穿插未測 |
| 動作 | `idle`、`walk`、`run`、`growl`、`leap`，依速度與狀態混合；`bite`、`hit`、`death` 未使用 | 循環；`leap` 只在撲倒玩家時播放 | 步幅與地面打滑未量測 |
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

## 試接與採用

| 來源層 | 宣告適用 | 試接紀錄 | 實際採用與證據 |
| --- | --- | --- | --- |
| 共用（蘆影狼） | 第 1～75 層 | 第 59 層，Three.js 0.170 | `road.html` 三隻、`spire.html` 迷宮塔巡邏道三隻 |
| 第 59 層（鷹、甲蟲） | 未宣告跨層適用 | 只在本層 | `canyon.html` 各三隻 |
| 第 59 層（Boss） | 未宣告跨層適用 | 只在本層 | `boss.html` |

## 測試與重現

```sh
cd docs/demos/floor-059
node --test tests/wolf-rules.test.mjs tests/road-rules.test.mjs tests/canyon-rules.test.mjs tests/gale-fight.test.mjs
```

- 2026-12-26，Node 24：上列 19 項全數通過。
- 面數、網格數與尺寸是在 Chromium（SwiftShader 軟體繪圖）載入實際模組量得，尺寸取待機姿勢。
- `node scripts/acl_scan.mjs --check --review=…`：`wolf-pack.js`、`canyon-beasts.js` 列為「未登記」；`gale-knight.js` 不在工具的候選內。
- `node scripts/build_acl_registry.mjs --check` 在 `main`（`70411819`）本身就失敗：第 27 層的登記位置 `const bossGeo=new T.DodecahedronGeometry` 已對不上。與本層無關，但修好之前無法重建登記表。

**未測**：真實顯示卡與手機的幀時間、遠景數量、短片、多人同場、其他樓層試接、在同一頁面反覆進出後的資源釋放（目前靠換頁釋放）。

## 確認

- [ ] 已核對原始來源、授權、作者與受影響的舊版本
- [x] 已附校驗命令、結果、未測項目與重現方式
- [ ] 已列出可證明的等級、尚缺能力、負責者與下一步（等級與登記負責者待維護者決定）
- [ ] 本人已審閱（@andyy0216）
