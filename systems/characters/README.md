# 🧑‍🎨 人物、標準骨架與 AI NPC 檔案庫（Characters & AI NPCs）

> **黃金分類界線：角色該放這裡，還是放某個樓層裡面？**
> - **🌐 放這裡（`systems/characters/`）**：
>   1. 跨多層活躍的核心人物（原著主角團、跨層情報商、雲帆商隊總領、紅名通緝犯）；
>   2. 全服共用的玩家素體、人形標準骨架與換裝掛載規範（見下方）。
> - **🏰 放單層目錄（`floors/floor-XXX/npcs/`）**：
>   - 只常駐在某一層的土著 NPC（如第 2 層老牧人巴魯、第 8 層風台管制員）以及該層層主的個人化身 NPC。
>   - 單層場景載入時只讀取本層 `npcs/`，需要跨層人物串門時透過 `character_id` 引用本目錄，絕不重複造人！

---

## 🦴 全服通用 3D 人形骨架與換裝規範（供 Tripo3D / Blender / AI 使用）

為了讓全塔數百位玩家與 NPC **共用同一套劍技動作庫與披風物理**，所有 3D 人形模型必須遵守：

1. **標準骨架**：對齊 **Mixamo Standard Humanoid Rig**（含 `Hips / Spine / Chest / Neck / Head / LeftArm..Hand / RightArm..Hand / LeftUpLeg..Foot / RightUpLeg..Foot`）。
2. **標準物理掛載點（Sockets）**：
   - `socket_weapon_r` / `socket_weapon_l`：左右手武器握柄原點（決定劍技光軌起點）；
   - `socket_back_sheath` / `socket_hip_sheath`：背部與腰間刀鞘掛載點；
   - `socket_cape_root`：披風／大衣下擺布料物理掛載骨骼（對接 `uGlobalWind` 風場！）。
3. **面數預算**：主角與核心 NPC `15k–30k` 三角面、普通城鎮群眾 NPC `5k–10k` 三角面，經 `gltf-transform` 壓縮成 `.glb`。

---

## 🧠 AI NPC 人格卡規範

為了讓未來的大語言模型與模擬引擎能夠直接驅動城鎮裡的「活居民」，每個主要 NPC 請附上 **YAML 人格卡（見模板 [`../../templates/character-template.md`](../../templates/character-template.md)）**：
- 說話風格、口頭禪與心理動機
- **嚴格知識邊界**（第 3 層工匠不知道第 50 層的秘密，絕不破壞沉浸感！）
- 每日作息（`daily_routine`）與會觸發或讀取的 `world_flags`
