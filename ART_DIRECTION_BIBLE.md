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
| **怪物與守層 Boss** | **3D 資產可採寫實或動漫風**。寫實風強調毛髮、鱗片等自然肌理，動漫風可採用風格化造型與卡通著色（cel shading）。兩種風格都須保有清楚的生物結構、鮮明的剪影、可辨識的材質與奇幻壓迫感 | ❌ 禁止卡通可愛 Q 版化、❌ 禁止無結構的 AI 融化亂肉 |
| **UI 介面（NerveGear HUD）** | **極簡建築美學半透明磨砂介面**：曜石黑半透底＋象牙白字＋香檳金／星銀青 1px 細線，典雅克制 | ❌ 禁止傳統頁遊大粗金邊、滿屏紅點與浮誇彈窗 |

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
3. **紋理密度一致（Texel Density）**：所有貼圖採用 **Metallic-Roughness PBR 標準**（BaseColor + Normal + ORM 合通道貼圖），經 KTX2 / WebP 壓縮。

---

## 4. 🤖 AI 生成 3D 資產與概念圖「統一畫風鎖定 Prompt」

使用 **Tripo3D / Meshy / Rodin / 圖像生成模型** 時，請依資產類型選用下方的畫風鎖定詞，加在提示詞末尾。怪物與守層 Boss 可依樓層美術方向選擇寫實或動漫風。

### 怪物與守層 Boss 3D 資產鎖定詞（擇一）

**寫實風**

```text
, realistic fantasy creature 3D game asset, believable creature anatomy, detailed fur, scales or hide as appropriate, physically based materials, crisp recognizable silhouette, imposing fantasy presence, clean topology, muted cinematic palette, neutral studio lighting for PBR baking, no chibi proportions, no melted anatomy
```

**動漫風**

```text
, anime-style fantasy creature 3D game asset, stylized shapes, clear creature anatomy, cel shading, distinct PBR-ready material details, crisp recognizable silhouette, imposing fantasy presence, clean topology, muted cinematic palette, no chibi proportions, no melted anatomy
```

### 武器／防具／場景 3D 資產鎖定詞（英文效果最佳）
```text
, stylized photorealistic Japanese RPG 3D game asset, Final Fantasy VII Remake and Sword Art Online Progressive film material quality, physically based realistic weathered metal, carved limestone, worn leather and organic textures, crisp silhouette, clean topology, muted cinematic natural palette, no cartoon cel-shading, no low-poly, no neon cyberpunk glow, neutral studio lighting for PBR baking
```

### 角色與人形 NPC 3D 資產鎖定詞
```text
, stylized semi-realistic anime 3D character model, 7.3 heads tall elegant proportions, Sword Art Online Progressive theatrical film aesthetic meets Final Fantasy VII Remake PBR realism, clean refined Japanese anime facial features with soft subsurface skin shading, realistic woven fabric leather and brushed steel armor textures, T-pose or A-pose ready for Mixamo humanoid rigging, no chibi, no photorealistic western uncanny face
```
