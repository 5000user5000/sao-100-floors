---
floor: 68
ai_assisted: true
ai_role: "盤點本層實際載入的素材，對照共用清冊與生物庫登記"
human_curator: "@5000user5000"
human_reviewed: true
---

# 第 68 層素材來源與待確認權利

2026-12-24 依 `props.js`、`cast.js`、`traveler.js`、`level/stuff.js` 盤點。本層以相對路徑引用其他樓層和共用庫的檔案，沒有複製模型或貼圖。第 15、90 層的檔案經共用資產載入器讀取，可能來自主倉外的資產倉，見[開發計畫](./development-plan.md#放在主倉外的素材)。**標為待查的項目都還沒有人確認，本頁不代表核准。**

## 模型

| 來源 | 數量 | 紀錄上的授權 | 待查 |
| --- | ---: | --- | --- |
| [共用模型庫](../../docs/shared/models/README.md)的人物、怪物、武器、地標與寶箱 | 17 | 清冊標為 CC BY-SA 4.0 | 清冊未列素材作者 |
| 第 90 層的建築、雕像與道具 | 29 | 找不到逐檔紀錄 | 作者、生成工具與條款 |
| 第 1 層的火盆 | 1 | 找不到逐檔紀錄 | 同上 |
| 第 15 層的纜車籠 | 1 | 找不到逐檔紀錄 | 同上 |
| 共用玩家角色 `hero_kirito.glb`，經 `docs/shared/avatar/` 載入 | 1 | 清冊標為 CC BY-SA 4.0 | 清冊未列素材作者 |

其中五個是生物庫已登記的怪物。登記中的跨層使用與作者欄位都未完成。

| 生物庫 ID | 本層用在 |
| --- | --- |
| `monster_ancient_gargoyle` | 鐘樓石像、滴水石獸與石像裝飾 |
| `monster_living_heavy_knight` | 守鐘人與盔甲 |
| `monster_labyrinth_skeleton_swordsman` | 沒有名字的骨頭 |
| `monster_reedshade_wolf` | 灰犬 |
| `monster_armored_cave_spider` | 寶箱怪的腿 |

`docs/demos/floor-068/lod/` 是從上述模型算出的減面索引，不含頂點或貼圖，權利隨原模型。

## 來源複查　2026-12-25

逐檔讀取本層引用的 31 個跨層 GLB 檔頭。以下版本可回查倉庫內資料，工具名稱只能確認匯出流程。這些檔案的 `asset.copyright` 都是空的，作者、原始素材條款及跨層使用許可仍需確認。

| 資料 | 倉庫版本 | GLB 的 `asset.generator` |
| --- | --- | --- |
| 第 90 層 29 個模型及四張 `fortress_*` 漫反射圖 | `f1aa49e88` | Khronos glTF Blender I/O v5.3.43 |
| 第 1 層 `env_gothic_brazier.glb` | `58cbc0f76` | glTF-Transform v4.5.1 |
| 第 15 層 `cable_cage.glb` | `ce3a79cb5` | glTF-Transform v4.5.1 |
| 第 15 層 `floor15_resin_timber_*` 與 `floor15_basalt_cliff_*` 的六張貼圖 | `32bd216c2` | 不適用 |

這次修整沒有加入模型、貼圖或音檔。送葬者的銘牌貼圖在材質卸載時一併釋放，未改造型與招式。以「送葬」查 ACL 無登記，指定 `shroud.js` 複查仍未列為候選。

## 跨層模型更新與貼圖補查 2026-12-26

**第 90 層的 29 個模型已換版。** 上一節記錄的 `f1aa49e88` 是舊版。模型在 `ca8d9f4c5`（#779）重新打包，其中一個後來在 `8601005c6` 再次更新。現行檔案需要 KTX2、Meshopt 與量化格式才能讀取。作者、生成工具與條款仍然待查。每個模型的倉庫版本、雜湊與所需格式記在 [models.json](./models.json)，核對方式見[開發計畫](./development-plan.md#跨層模型)。

**三張貼圖找到原圖。** 清單只列原圖，沒有列出調色版。維護者指出對應關係後，以圖片細節的相關係數逐張比對，1 為完全相同，不相干的配對接近 0。

| 清單中的原圖 | Poly Haven ID | 本層引用的調色版 | 相關係數 |
| --- | --- | --- | ---: |
| `castle_stone` | `castle_brick_01` | `fortress_stone` | 0.993 |
| `roof` | `clay_roof_tiles` | `fortress_slate` | 0.991 |
| `oak_wood` | `dark_wood` | `fortress_timber` | 0.988 |

`fortress_plaster` 與最接近的 `plaster`（`beige_wall_001`）只有 0.545，不足以認定來源，維持待查。

**減面索引。** 第 90 層模型的頂點順序改變，因此按原有面數上限重算 `lod/` 中的 38 個 `.idx`。

**替身造型。** 模型載入失敗時顯示的簡單造型由 [standin.js](../../docs/demos/floor-068/standin.js) 以程式產生，AI 協助製作，採 MIT。

**第三方解碼程式。** 放在 `docs/demos/floor-068/vendor/`，取自 npm `three@0.170.0`，內容未改，授權全文在同一目錄。

| 檔案 | 用途 | 授權 |
| --- | --- | --- |
| `KTX2Loader.js`、`WorkerPool.js`、`ColorSpaces.js` | Three.js 的 KTX2 載入器 | MIT |
| `basis_transcoder.js`、`basis_transcoder.wasm` | Basis Universal 轉碼器 | Apache-2.0 |
| `ktx-parse.module.js` | 讀取 KTX2 容器 | MIT |
| `zstddec.module.js` | Zstandard 解壓 | MIT 與 BSD-3-Clause |

## 程式造型

最後的送葬者（`shroud.js`）、跪著的人群（`puppet.js`）、爐後的孩子（`small.js`）、鐘、月亮與橋由本層程式產生，AI 協助製作，程式碼採 MIT。

- 以「送葬」與「孩子」查生物庫沒有命中。指定這些檔案執行 `acl_scan.mjs --check --review`，工具都回報未列為候選。
- 送葬者與孩子是否要登記，由樓主依 S10 決定。本次沒有改動 `systems/creatures/`。
- `encounter.js` 與 `hound.js` 已停用，但生物庫的登記指向它們，因此保留。

## 貼圖

| 來源 | 紀錄 |
| --- | --- |
| 第 1 層 `textures/pbr/` | [CREDITS_CC0.json](../../docs/demos/floor-001/textures/pbr/CREDITS_CC0.json) |
| 第 90 層 `textures/` | [CREDITS_CC0.json](../../docs/demos/floor-090/textures/CREDITS_CC0.json)，標為 Poly Haven CC0，涵蓋本層用到的石面與雪面 |
| 第 90 層 `textures/pbr_2k/` 的 `fortress_stone`、`fortress_slate`、`fortress_timber` | 同目錄 [CREDITS_CC0.json](../../docs/demos/floor-090/textures/pbr_2k/CREDITS_CC0.json) 所列 Poly Haven CC0 原圖的調色版，對照見[2026-12-26 補查](#跨層模型更新與貼圖補查-2026-12-26) |
| 第 90 層 `textures/pbr_2k/` 的 `fortress_plaster` | **清單沒有列出，來源待查** |
| 第 15 層 `assets/textures/pbr/` | 只有倉庫層級的授權，沒有逐檔出處，待查 |

## 音樂與音效

十首樂譜為本層原創，AI 協助作曲。樂譜及音效均已由樓主審聽。詳見[聲景規格](./audio.md)。

| 檔案 | 來源與處理 | 授權與審查 |
| --- | --- | --- |
| [foley.ogg](../../docs/demos/floor-068/foley.ogg) | 以 OpenAI Sound 為本層生成六組擬音，剪成 61 段，調整音量與淡化後編為單聲道 32 kHz Ogg Vorbis，約 445 KiB。包含兵器、腳步、絞盤、銅鐘、柴火、水滴與繩索等聲音。 | 本層原創內容擬依 CC BY-SA 4.0 提交，待作者確認。 |
| [footstep-snow-ice-01 至 03](../../docs/demos/floor-001/audio/sfx/global/manifest.json) | 以相對路徑直接引用 @waterdolphinkiller 的[全塔共用腳步音效](../../audio/sfx/README.md)，用作積灰表面的碎冰聲。 | CC BY-SA 4.0 |
