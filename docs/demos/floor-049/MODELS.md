---
ai_assisted: true
ai_role: "AI 協助彙整候選模型與授權條件；共用素材庫的既有結論由層主人工核對後標註，未下載任何外部素材"
human_curator: "@dimon-kee"
---

# Floor 049 — model shortlist (for the floor keeper to decide; nothing downloaded)

[第 49 層環境模型製作清單](#environment-plan)（草案）

> **SUPERSEDED IN PART, 2026-12-20.** The repo already ships a shared model library at
> `docs/shared/models/` (45 models in `manifest.json`, 82.29 MB of `.glb`, 53 `.glb` on disk,
> **CC BY-SA 4.0, "original non-commercial fan creation"**). Reference it with the manifest's own
> `relative_base: "../../shared/models/"` and load it with `getSmartGltfLoader()` from
> `../floor-001/glb-rig-loader.js`. Referencing a file already in the repo adds no binary and is
> not redistribution, so **the outside-source hunt below, and the Quaternius redistribution
> problem, do not apply to anything that library already covers.**
>
> Verified against the manifest on disk, not from a summary. For this floor it holds
> `monster_armored_cave_spider` (1964 KB, 95k tris, 1.9 m) — a plausible stand-in for the truss
> spider, whose behaviour is already written — and `prop_polyhedron_crystal` (964 KB, 0.45 m).
> Note `all_models_include_full_pbr_color_textures: false`: not every model carries full PBR.
> Nothing in it matches the lamp moths, the lamp-snuffing weasel, the giant columns, the night
> trusses, the hand lanterns or the carts; those still have to be made. **Check that library
> first; read the rest of this file only for what it does not cover.**

Status: the repo ships **zero** models for this floor. `modelloader.js` is wired up; scenes fall back to procedural geometry until a model is listed in `models/manifest.json` (`{"enabled": ["name.glb"]}`).

Caveat: sizes below are from memory, **not re-verified** (no downloads, no per-asset license check). Open each page and confirm the license line before picking.

The site-level licenses were checked on 2026-12-17 against third-party write-ups, **not against each site's own license page**. Kenney, Poly Haven and ambientCG are CC0. Quaternius has moved off CC0 and is ruled out (see the table). Poly Pizza and Sketchfab are per-model. Re-read the license file shipped inside any pack before committing it.

## Hard limits (read from `scripts/validate_demos.py`)
- Image (png/jpg/jpeg/webp) under `docs/demos`: **<= 500 KB** each (`MAX_IMAGE_BYTES = 500*1024`)
- `.glb` under `docs/demos`: **<= 3 MB** each (`MAX_GLB_BYTES = 3*1024*1024`)
- Floor-001's own models are meshopt + 1K WebP; match that. Raw glTF from the sites below usually exceeds 3 MB, so budget a `gltfpack -cc -tc` / meshopt pass (a conversion tool, not an asset).
- `CONTRIBUTING.md`: no official game unpacked assets, no unlicensed third-party work. `docs/shared/models/` already labels repo-made assets CC BY-SA 4.0; third-party CC0 files would need their own credit line, so decide where they live.

## Sources (outside libraries — only for what `docs/shared/models/` does not cover)
 | Source | License | Link |
|---|---|---|
| Poly Haven models | CC0 | https://polyhaven.com/models |
| Kenney | CC0 | https://kenney.nl/assets |
| Quaternius | **NOT usable here.** Newer packs ship the Quaternius Asset License v1.0 (updated 2026-08-28), which forbids redistributing the assets themselves. Committing a file into this public repo *is* redistribution. | https://quaternius.com |
| ambientCG (textures only) | CC0 | https://ambientcg.com |
| Sketchfab, filter "Downloadable" + license CC0 | per model; CC-BY needs credit | https://sketchfab.com/features/free-3d-models |
| Poly Pizza (aggregator) | mixed CC0 / CC-BY, shown per model | https://poly.pizza |

## Needs, by item
| Item (from README / environment.yaml) | Best candidate | License | Rough size (raw -> after meshopt) | Verdict |
|---|---|---|---|---|
| Lamp shop / stall (燈鋪) | Kenney "Fantasy Town Kit" / "Medieval Town"-style market stall pieces (Quaternius ruled out: license) | CC0 | tiny, <200 KB each | Partial: generic stall exists, lantern-filter signage must be made ourselves |
| Hand lanterns, filtered lamps | Poly Haven lantern/oil-lamp props (Quaternius ruled out: license) | CC0 | 0.3-3 MB raw -> <500 KB | Base mesh OK; colored filter plates = our own emissive material |
| Cargo cart / wagon (貨車) | Poly Haven wooden cart if present (Quaternius ruled out: license) | CC0 | 0.2-2 MB | Likely available |
| Crates, barrels, sacks (cargo) | Kenney / Poly Haven (wooden crate, barrel) | CC0 | <300 KB each | Available |
| Caravan figures (商隊), porters | Kenney characters (Quaternius ruled out: license) | CC0 | 0.2-1 MB | Generic OK; "unlit porter" look is a material choice |
| Pack beasts (Trench Plodder is original) | Poly Haven / Poly Pizza CC0 animals as stand-in only (Quaternius ruled out: license) | CC0 | 0.3-1 MB | Stand-in; plodder itself must be custom |
| Shrine (神龕) | Kenney small shrine or Poly Haven stone altar | CC0 | <1 MB | Generic only; this floor's shrine is original design -> custom |
| Milestone / distance stone (里程石) | Poly Haven rock/stone pillar + our own numerals | CC0 | <1 MB | Make: simple box + engraved texture is cheaper |
| Riveted steel pillar detail (鉚接鋼柱, 1.9 m rivets) | ambientCG metal/rivet plates (Metal, MetalPlates series) for texture; Poly Haven metal props | CC0 | 1K texture ~0.5-1.5 MB raw -> WebP <500 KB | Texture: yes. The 46 m pillar and Night Beam truss: **must be procedural/own** |
| Dome Market steel ribs and stained glass | none useful | - | - | **Own** (procedural, already the plan) |
| Terrace hills, flax fields | ambientCG ground/grass textures | CC0 | 1K WebP <500 KB | Texture only; terrain stays procedural |
| Valley walls, cliffs | Poly Haven rock scans (cliff/rock face) | CC0 | heavy raw (5-50 MB) -> must be cut hard | Use textures, not scan meshes |
| Boss (Light-breaker, bankruptcy-by-light concept) | none | - | - | **Own** |
| Monsters: Lampmoth, Truss Weaver, Snuffer Marten, Trench Plodder | none matching | - | - | **Own** (no usable third-party creature source) |
| Key NPCs, ledger/record objects, lantern-register station | generic buildings only | CC0 | - | NPC visuals **own**; building shells could borrow Kenney kit |
| HDR environment (like floor-001 sunlit sky) | Poly Haven HDRIs (dusk / golden hour / night) | CC0 | 1K .hdr ~1-2 MB | Available; floor-049 needs an amber dusk and a cold night sky, so two files |

## Not found / must be made ourselves
Boss, all four named monsters, the four giant riveted pillars and Night Beam truss, Dome Market, the shrine design, lamp-filter plates, caravan "unlit porter" look. Treat everything else as generic filler on top of procedural scenes.

## Suggested pick order (smallest risk first)
1. ambientCG metal/rivet + ground textures (CC0, textures only, no mesh conversion)
2. Poly Haven dusk + night HDRIs
3. Kenney crates, barrels, stalls, lanterns (CC0, small). Quaternius is out: its license forbids redistribution.
Everything beyond that: decide per item after license page check.

<a id="environment-plan"></a>

## 第 49 層環境模型製作清單

<!-- ai_assisted: true · human_reviewed: true -->

以下為候選項目。款數指造型變體，場景中的放置數量另定。製作前先核對現有場景和共用素材，已有地標優先沿用原位置與玩法。

### 第一優先　自然環境

首批建議先做岩石、植被、河岸三組。用瀑布兩側、暗夜交易道沿線和迷宮塔前河段比較近景與俯視效果。

| 組別 | 模型 | 建議款數 | 放置與造型 |
| --- | --- | ---: | --- |
| 岩石 | 大型斷層岩石 | 12 | 主谷用灰褐岩，瀑布附近用暖紅岩。岩根嵌入山體，錯開裂面、傾角與凸出深度，避開等距石柱和層層平臺。 |
| 岩石 | 苔蘚巨石 | 8 | 分布於瀑底、林下和河灣，苔蘚集中在潮濕裂縫與背光面。 |
| 植被 | 懸崖灌木與垂藤 | 12 | 從岩縫和凹槽成簇生長，保留裸岩和水簾輪廓。 |
| 植被 | 百年老樹 | 5 | 作為林間岔路與空地的辨識點。 |
| 植被 | 枯木、倒木與樹根 | 8 | 沿林緣、坡腳散置，留出步道。 |
| 河岸 | 河灘碎石群 | 10 | 在內彎與淺灘形成疏密不同的礫石帶，留出踏石和水門。 |
| 河岸 | 蘆葦與水草 | 6 | 集中在湖岸與緩流區，避免沿整條河等距排列。 |

### 第二優先　山谷特色建築

- 懸崖棧道沿岩壁轉折，通往隱蔽區域。
- 廢棄吊橋以缺損橋板表現荒廢感，候選位置為峽谷支流。
- 古代石拱橋可替換部分簡易木橋，保留原有渡點。
- 山壁礦洞補上礦車、軌道與木支撐。
- 河畔水車磨坊增設隨水流轉動的水輪。
- 瀑布後遺跡入口以藤蔓和岩石半遮古石門，保留進洞路線。
- 廢棄商隊營地以破損馬車、貨箱和熄滅的篝火組成。

### 第三優先　遠景地標

候選項目包括斷裂的巨型石拱門、山頂瞭望塔、半埋進山體的古建築、懸崖邊的廢棄村落，以及強化現有迷宮塔的外牆與塔頂輪廓。從高橋和谷底主幹道檢查地標彼此是否遮擋。

## 暗夜交易道行進商隊（本層初版，ACL 交件草稿）

本節 `ai_assisted: true`，`human_reviewed: true`。Codex 依層主需求編寫 Three.js 程序模型與動作，沿用本層材質、路線和燈色。未匯入外部模型或貼圖。挽馬按馬、horse、馱獸及來源路徑查無相符 ID，ACL 共用登記另案同步。

層主 @dimon-kee 已審閱本次提交的最終版（含提燈光暈與路面光斑），確認本次非營利原創同人內容及素材使用權，並同意內容依 CC BY-SA 4.0、程式碼依 MIT 授權釋出。

- [caravan-models.js](scenes/caravan-models.js) 的 `caravanModels` 建立五組共用實例，`buildHorse` 組裝挽馬。以公尺為單位，+X 前進，+Y 向上，支點在各單位中心下方的路面。沒有獨立 GLB 或骨架依賴。
- [roadside.js](scenes/roadside.js) 每幀更新 48 支雙向商隊。馬夫持燈牽馬，挽馬拉篷車，後接貨車與背包挑夫。步行循環每輪人走 1.26 公尺、馬走 1.54 公尺，車輪依行程和半徑轉動。車轅與牽繩取兩端的世界座標。沿用原有五個碰撞框。
- 90 公尺外簡化服飾、馬具與輪輻，520 公尺外只保留燈光。Chrome 臨時跟拍檢查了側面與斜前方，39 項相關檢查通過。尚未量測同屏幀率或驗收完整日夜循環。
- `acl_scan.mjs --check --review=docs/demos/floor-049/scenes/caravan-models.js` 偵測到未登記的挽馬，且共用登記表與來源不同步。未修改全塔登記表，待維護者同步並審閱。
