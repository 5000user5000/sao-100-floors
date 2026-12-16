---
floor: 34
strata_act: 4
doc_type: "art-direction-and-prompts"
art_bible_ref: "ART_DIRECTION_BIBLE.md"
magic_allowed: false
ai_assisted: true
ai_role: "人類層主定哨站鎮與五獵區視覺方向；AI 協助美術提示詞與 PBR 規格撰寫，經考據／紅隊／五感三視角審查修訂，待層主逐字審校"
human_curator: "@jacky013579"
---

# 🎨 第 34 層美術風格與 AI 概念／3D 提示詞包（Floor 34 Art Direction）

> 遵循全塔視覺聖經 [`ART_DIRECTION_BIBLE.md`](../../ART_DIRECTION_BIBLE.md) 與 Act IV「深林險峰與公會版圖」美學基準：鋼鐵可見度約 30%（獵場外緣鋼鐵護欄與鉚接哨塔，其餘為原木、粗石、獸皮與森林）、正午日光 5500K、黃昏 2700K（對齊 [`environment.yaml`](./environment.yaml)）、無魔法、無弓（弓屬 ALO）、無現代熱兵器。空間尺規對齊 [`map.yaml`](./map.yaml)：直徑 6,700 m、天花板 340 m、哨站鎮半徑 450 m、哨塔高 48 m、Boss 房直徑 60 m。

## 資產規格上限（硬性）

- 壓縮後 GLB 單檔 **≤3 MB**；貼圖圖片單檔 **≤500 KB**。
- 禁用官方素材 rip；共用資產庫的 CC0 PBR 貼圖與中世紀建築模型優先，哨站鎮以共用資產拼裝為原則。
- 角色比例 7.2–7.5 頭身，日系半寫實電影級 3D；環境 100% 物理寫實 PBR。

## PBR 材質調色盤（節錄）

| 材質 | 表面類型 | 用途 | BaseColor (sRGB) | Metallic | Roughness |
| :--- | :---: | :--- | :--- | :---: | :---: |
| 踏實獸道泥土 | 非金屬 | 獸道、鎮廣場 | `#6B5B47` | 0.00 | 0.92 |
| 原木梁柱（松木） | 非金屬 | 哨站鎮建築、告示板 | `#8A6F52` | 0.00 | 0.85 |
| 鞣製獸皮 | 非金屬 | 帳篷、獵照皮牌、工坊 | `#7A5A3E` | 0.00 | 0.78 |
| 粗石砌體 | 非金屬 | 秤重所、競標所基座 | `#73777C` | 0.00 | 0.88 |
| 鉚接鋼鐵（護欄／哨塔） | 裸金屬 | 鋼鐵護欄環、哨塔 | `#B0B6BC` | 0.88 | 0.50–0.68 |
| 高地秘銀（原礦） | 裸金屬 | D 區露頭、鍛造素材 | `#C9CDD4` | 0.92 | 0.38 |
| 古森琥珀樹脂 | 非金屬 | E 區滲出處、刃脊包覆 | `#C47B2B` | 0.00 | 0.35 |
| 溪谷濕泥 | 非金屬 | C 區溪岸 | `#4A4038` | 0.00 | 0.65 |

## 核心場景概念圖 Prompt

### 場景一：哨站鎮與獵場告示板（Waystation Town & Notice Board）
```text
Wide cinematic establishing shot of a timber-and-stone hunting waystation town at the crossing of packed-earth beast roads inside a floating iron castle, log buildings with hide tents, a tall riveted steel watchtower (48m) to the northwest, a large wooden notice board in the plaza covered in chalk population indices and downward arrows, hunters checking throwing blades and leather gear at dawn, thin pine-resin haze, teleport gate plaza, upper floor underside shadow visible beyond the forest canopy, warm 2700K dawn light, steel limited to the fence line and watchtower (roughly 30% of built structures), photorealistic PBR environment, anime semi-realistic characters, no magic, no bows
```
告示板特寫（UI 參考）：
```text
Close-up of a weathered wooden hunting notice board, chalk marks and arrows suggesting five hunting zones with population indices and guild ownership (illegible chalk marks, text to be composited later), one zone marked with a heavy downward chalk arrow and yellow warning paint, morning dew on the board edge, a warden's chalk-dusted hand mid-stroke, shallow depth of field, photorealistic
```

### 場景二：A 區・疏林（Zone A Sparse Forest）
```text
Sparse pine forest hunting ground, thick pine-needle carpet swallowing footsteps, a small herd of deer-like herbivores grazing between widely spaced pines, a grey lynx silhouette flattened in undergrowth downwind, resin-scented haze, steel fence line faintly visible at the far edge, cool morning light through canopy gaps, photorealistic PBR, no magic
```

### 場景三：B 區・獸道草原（Zone B Beast Road Grassland）
```text
Vast grassland crossed by a wide packed-earth beast road, a herd of long-horned antelope moving along the road raising dust, hyena-like predators trailing at the flank, a massive aurochs about 4 meters long walking with the herd, hoofprint pools reflecting sky, wind-bent grass, distant steel watchtower, photorealistic PBR, cinematic wide shot
```

### 場景四：C 區・溪谷（Zone C Stream Valley）
```text
Cool stream valley three degrees colder than town, water deer drinking at a misty creek at dawn, wet mud banks with sharp hoofprints, otter-wolf ripples moving against the current, valley mist, muted blue-green palette, photorealistic PBR
```
月光變體（銀背水鹿）：
```text
The same stream valley at night under moonlight, a silver-backed rare deer standing at the creek edge, its silver-grey back catching the moonlight as a bright line on dark water, the herd frozen mid-drink with heads raised, wet mud and sharp hoofprints, muted blue palette, photorealistic PBR
```
崩落變體（同一場景，情緒對照）：
```text
The same stream valley emptied of animals, only stream sound and pine wind, abandoned hoofprints filling with water, a chalk-yellow warning marker on the beast road, oppressive quiet, desaturated palette, photorealistic PBR
```

### 場景五：D 區・岩脊（Zone D Rock Ridge）
```text
Sun-baked rocky ridge with exposed silver mithril outcrops glinting at noon, mountain goats on near-vertical rock faces, a rock-colored earth dragon basking on a ledge beside the ore vein, scales indistinguishable from stone until it breathes, heat shimmer, sliding gravel, old ruined waystation behind the ridge, photorealistic PBR
```

### 場景六：E 區・古森邊緣（Zone E Ancient Forest Edge）
```text
Ancient forest edge with canopy blotting out the sky, gnarled roots and deep leaf litter, amber resin seeping from old trunks catching faint reflected light in shadow, root deer unafraid of humans stepping back into darkness, warden apes silhouetted in the canopy, the underside shadow of the floor above pressing on the treetops, photorealistic PBR, hushed
```

### 場景七：獸道之王・裂蹄加爾姆（Boss: Garm, the Split-Hoof）
```text
Colossal 9-meter-long beast king in a circular rock cavern arena 60 meters wide, dark brown mane matted with amber resin, a cracked right forehoof with an old scar, five beast-road tunnel mouths around the arena, a shallow puddle at the center reflecting faint light from the tunnel mouths, the beast lowering its head to scent the air before attacking, dust falling from the cavern roof, cinematic boss keyframe, photorealistic PBR creature, no magic effects
```

## 負面提示（Negative Prompt，全場景共通）

```text
magic, spell effects, glowing runes, elemental auras, bows, arrows, firearms, modern clothing, neon, cyberpunk, sci-fi machinery, cute chibi style, flat cartoon shading, official anime screenshot, watermark
```
註：告示板兩張圖的正向提示已改為不可讀粉筆痕（文字後製），與負面提示不衝突；其餘場景另加 `text artifacts`。

## 3D Demo 拼裝備註

哨站鎮 greybox 以共用資產庫中世紀建築模型拼裝，地標座標見 [`map.yaml`](./map.yaml) 的 `landmarks`（轉移門廣場、告示板、競標所、秤重所、皮革工坊、旅店、紀錄所、獵場監辦公室、哨塔）；生態告示板 UI 的互動邏輯已由 `docs/demos/floor-034/` 的 2D demo 定義，3D 版直接讀同一套狀態機參數（[`environment.yaml`](./environment.yaml) 的 `ecology` 段），不另發明數字。
