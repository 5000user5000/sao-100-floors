# 🎨 全塔統一 3D 美術風格與寫實 PBR 聖經（ART_DIRECTION_BIBLE.md）

> **解決 100 層多人／多 AI 共創的最大視覺災難：確保從第 1 層走到第 100 層，畫風、比例、材質與光影始終屬於「同一部頂級電影級作品」。**

---

## 1. 🏆 核心視覺定位：3D 日系半寫實電影質感（Stylized Photorealistic Anime 3D）

為了**同時兼顧「頂級逼真的真實世界感」與「忠實還原《刀劍神域》原著靈魂」**，全塔鎖定唯一視覺標準——對標 **《Final Fantasy VII Remake / FF16》的寫實環境材質 × 《SAO 劇場版 Progressive / 序列之爭》的角色比例與建築美學**：

| 視覺對象 | 強制畫風標準 | 嚴格禁止（違反將退回 PR） |
| :--- | :--- | :--- |
| **環境、建築、地形、鋼鐵桁架** | **100% 物理寫實 PBR**：真實石材風化裂縫、潮濕青苔、拉絲鍛鐵與鉚釘氧化痕、物理大氣散射天空與體積雲霧 | ❌ 禁止塑膠感低多邊形（Low-Poly 卡通）、❌ 禁止體素／方塊像素風、❌ 禁止螢光高飽和廉價草地 |
| **武器、鎧甲、大衣與道具** | **電影級寫實工藝 PBR**：鍛造紋理、皮革壓痕、布料針腳、磨損刮痕與真實金屬各向異性高光 | ❌ 禁止純色平塗貼紙、❌ 禁止賽博霓虹發光塑膠武器 |
| **角色與人形 NPC** | **精緻日系半寫實 3D（7.2–7.5 頭身）**：保留 SAO 劇場版修長清秀的日系五官與髮絲層次，搭配柔潤皮膚次表面散射（SSS）與真實環境眼部高光 | ❌ 禁止歐美真人掃描恐怖谷大叔臉、❌ 禁止 Q 版大頭二頭身、❌ 禁止純黑粗描邊平面三渲二 |
| **怪物與守層 Boss** | **日系半寫實動畫 3D（B+）**：與角色共用同一套日系造型語言，保留清楚的生物或構造體結構、鮮明剪影與材質辨識度。毛皮、甲殼、鱗片、木材、金屬依各自特性處理，雙色階卡通著色與柔和分層明暗皆可選用。物種與生態由各層自由設計 | ❌ 禁止照片級真實動物外觀、❌ 禁止 Q 版大頭可愛比例、❌ 禁止純黑粗描邊、❌ 禁止結構錯亂的 AI 融化亂肉 |
| **UI 介面（NerveGear HUD）** | **極簡建築美學半透明磨砂介面**：曜石黑半透底＋象牙白字＋香檳金／星銀青 1px 細線，典雅克制 | ❌ 禁止傳統頁遊大粗金邊、滿屏紅點與浮誇彈窗 |

> 怪物與守層 Boss 的方向依 [Issue #464 維護者決議（B+）](https://github.com/waterdolphinkiller/sao-100-floors/issues/464)。環境、裝備、角色與 UI 的既有方向不變。

### 怪物 B+ 圖例：第 24 層共用怪物

| 蘆影狼 | 鋸額澤蟹 | 裂帆鱸 | 鏽閘衛 |
| :---: | :---: | :---: | :---: |
| <img src="./docs/shared/models/previews/monster_reedshade_wolf.webp" width="160" alt="蘆影狼，成束的深色鬃毛、眼下舊疤與肩頸蘆葦"> | <img src="./docs/shared/models/previews/monster_crab.webp" width="160" alt="鋸額澤蟹的鋸齒殼緣、分節腳與雙螯"> | <img src="./docs/shared/models/previews/monster_perch.webp" width="160" alt="裂帆鱸高聳的破帆狀背鰭"> | <img src="./docs/shared/models/previews/monster_lockguard.webp" width="160" alt="鏽閘衛的閘門盾、木板、鐵箍與閥輪"> |
| 鬃毛成束、不逐根刻畫；肩頸蘆葦與眼下舊疤交代棲地與個性 | 雙色階讓殼面分面俐落；鋸齒殼緣與雙螯撐起剪影 | 只看背鰭與魚身輪廓就認得出 | 構造體：玩家要分得出哪裡是木頭、哪裡是鐵 |

- **全塔統一**：與角色同框時的日系造型語言、清楚的結構與剪影、主要色塊不過飽和、材質看得出種類。
- **各層自由**：物種與生態設計、棲地細節、明暗手法（雙色階或柔和分層）、每種材質要不要加貼圖。
- 圖源為[共用模型庫](./docs/shared/models/README.md)的原始預覽，打光、比例與背景各不相同，只用來對照設計；同框效果仍以進遊戲驗收為準（見第 5 節）。

---

## 2. 📐 全塔統一空間尺規與比例標準（1 Unit = 1 Meter）

防止「第 1 層城門高 4 公尺、第 3 層城門只有 1.5 公尺」的尺度崩壞：

- **世界單位**：嚴格 `1.0 Three.js / glTF Unit = 1.0 公尺（Meter）`，Y 軸朝上（Right-Handed Y-Up）。
- **角色基準身高**：標準成年男性 `1.72 m`、標準成年女性 `1.62 m`（眼高約 `1.58 m`）。
- **建築標準尺規**：
  - 民宅門框高 `2.3 m` × 寬 `1.3 m`；
  - 迷宮標準走廊寬 `≥ 3.6 m`（確保可容納多人 `Switch` 交錯與鏡頭不穿牆！）；
  - 守層 Boss 房直徑 **`≥ 40 m`**、挑高 **`≥ 18 m`**（確保巨型 Boss 與鎖敵拉遠鏡頭有充裕空間）。

---

## 3. 🎨 色彩與 PBR 材質統一基準（防「各層色調割裂」）

1. **電影感克制飽和度**：所有漫反射貼圖（Albedo / BaseColor）禁止使用純黑 `#000000`（最低建議 `#14161A`）或純白 `#FFFFFF`（最高建議 `#EBE7DF`），避免在 ACES Filmic 色調映射下死黑或過曝。
2. **十幕色溫平緩過渡**：依 [`lore/STRATA_BIBLE.md`](./lore/STRATA_BIBLE.md) 從下層溫潤日光（`5400–5800K`）一路過渡到高層清冽蒼穹與紅玉晨曦，不允許單一樓層突然跳成刺眼螢光紫／賽博霓虹。
3. **紋理密度一致（Texel Density）**：環境、建築、武器、鎧甲與角色的貼圖採用 **Metallic-Roughness PBR 標準**（BaseColor + Normal + ORM 合通道貼圖），經 KTX2 / WebP 壓縮。
4. **怪物材質依需求組合**：怪物與守層 Boss 同樣走 Metallic-Roughness PBR，但可依材質需求選用 BaseColor 底色圖、金屬度與粗糙度參數（glTF `metallicFactor`／`roughnessFactor`）、Normal 及 ORM 貼圖。整片毛皮或甲殼能共用一組參數時，一張底色圖加數值即可（例如蘆影狼：金屬度 0、粗糙度 0.92）；同一材質要分出濕木與鏽鐵等不同反光時，再加分區貼圖。**以實際受光效果驗收**，遠距版（`_low`）允許簡化材質與貼圖。

---

## 4. 🤖 AI 生成 3D 資產與概念圖「統一畫風鎖定 Prompt」

使用 **Tripo3D / Meshy / Rodin / 圖像生成模型** 時，請依資產類型選用下方的畫風鎖定詞，加在提示詞末尾。怪物與守層 Boss 共用同一套鎖定詞，再視需要加上物種或 Boss 補充描述。

### 怪物與守層 Boss 3D 資產鎖定詞（B+ 統一）

```text
, semi-realistic anime-style fantasy creature 3D game asset, Japanese anime design language that sits with Sword Art Online Progressive characters, clear creature or construct anatomy, crisp recognizable silhouette, readable materials with distinct surface response for fur, shell, scales, wood or metal, cel shading or soft layered shading, PBR-ready materials, imposing fantasy presence, clean topology, muted cinematic palette, no photorealistic animal look, no chibi proportions, no thick black outlines, no melted anatomy
```

**物種補充**（擇需要的接在鎖定詞後，可自行改寫）

- 走獸：`, fur grouped into designed clumps instead of individual strands, habitat details worn on the body`
- 甲殼類：`, faceted shell planes, segmented legs, serrated shell rim`
- 魚類與水生：`, fin and body outline recognizable from a distance`
- 構造體：`, clearly separated wood, iron and brass parts with different roughness`

**Boss 補充**

```text
, floor boss scale, heavy readable center of mass, layered armor or shell plates where the design has them, wind-up poses readable at normal combat distance, highlights and fine detail never hide the attack wind-up
```

### 武器／防具／場景 3D 資產鎖定詞（英文效果最佳）
```text
, stylized photorealistic Japanese RPG 3D game asset, Final Fantasy VII Remake and Sword Art Online Progressive film material quality, physically based realistic weathered metal, carved limestone, worn leather and organic textures, crisp silhouette, clean topology, muted cinematic natural palette, no cartoon cel-shading, no low-poly, no neon cyberpunk glow, neutral studio lighting for PBR baking
```

### 角色與人形 NPC 3D 資產鎖定詞
```text
, stylized semi-realistic anime 3D character model, 7.3 heads tall elegant proportions, Sword Art Online Progressive theatrical film aesthetic meets Final Fantasy VII Remake PBR realism, clean refined Japanese anime facial features with soft subsurface skin shading, realistic woven fabric leather and brushed steel armor textures, T-pose or A-pose ready for Mixamo humanoid rigging, no chibi, no photorealistic western uncanny face
```

---

## 5. ✅ 怪物與守層 Boss 驗收與過渡

1. **角色同框畫面**：新作或大幅重製的怪物，請附與角色同框的**日照**與**暗處**畫面各一，固定鏡頭距離、曝光與光源條件，與既有怪物或角色比較。
2. **Boss 起手短片**：守層 Boss 另附玩家同框、從**起手到命中**的戰鬥短片。正常戰鬥距離下要分得出伏低前撲、抬爪、轉身橫甩等起手；肩背輪廓與重心交代力量，金屬高光與毛髮細節不得遮住起手動作。
3. **建議流程**：先定 2D 造型（三面圖、剪影與主要色塊），通過後再做 3D 模型，最後才決定哪些部位需要額外貼圖或細節。第 24 層的五款共用怪物即依此流程製作。
4. **既有資產過渡**：已合併的怪物與 Boss 照常使用，**不要求重做或下架**。常見怪物在下次改版時優先對齊本節方向。
