# 📐 SAO 核心數值、經驗／血量、招式開發技術、NPC 與地圖系統總規範

> 本文件補齊一款完整艾恩葛朗特遊戲最底層的 **6 大核心系統精密規格**，讓所有數值策劃、3D 工程師與 AI 代理能直接寫出完全對齊原著細節、彼此嚴絲合縫的可玩系統。

---

## 1. 📈 經驗值、等級與雙屬性系統（EXP, Level & STR/AGI）

**有經驗與等級系統**，且嚴格還原 SAO 原著最具特色的「無魔法雙屬性制」：

- **升級經驗曲線**：
  - 單級所需經驗參考公式：`EXP_to_Next(Lv) = Math.round(120 * Math.pow(Lv, 1.85))`
  - **等級差衰減（防低層刷怪漏洞）**：怪物等級低於玩家 `8 級` 以上時經驗大幅衰減至 10%，低於 `12 級` 降至 0，迫使玩家隨攻略進度推進更高樓層。
  - **組隊分配與尾刀**：隊伍成員依參戰貢獻分配經驗；打出 **Last Attack（最後一擊）** 的玩家獲得額外 `+15% EXP` 與專屬 LA 掉落。
- **原著雙屬性配點（每升 1 級獲 3 點自由屬性，無 INT 智力／無 MP！）**：
  - **STR（力量）**：提升物理攻擊力、決定重兵器裝備門檻、提升**負重上限（Equipment Weight Capacity）**。
  - **AGI（敏捷）**：提升移動速度、攻擊與收招流暢度、翻滾距離、以及細劍／匕首等高速劍技的連擊爆發。

---

## 2. ❤️ 血量（HP）與體能系統（無 MP 藍條！）

- **原著基準血量成長曲線**（精準對標原著第 74 層前線玩家約 `14,500 HP`）：
  - `HP_Max(Lv) = Math.round(250 + (Lv - 1) * 140 + Math.pow(Lv - 1, 1.52) * 5.8)`
  - 參考錨點：`Lv.1 ≈ 250 HP`、`Lv.15 ≈ 2,530 HP`、`Lv.50 ≈ 9,200 HP`、`Lv.75 ≈ 14,600 HP`、`Lv.100 ≈ 20,400 HP`。
- **SAO 標誌三段變色血條（Green / Yellow / Red）**：
  - `100% – 50%` 翠綠（安全）→ `49% – 20%` 琥珀黃（警戒，AI 隊友準備 Switch）→ `< 20%` 猩紅（瀕危，觸發心跳暗角與低通音效）。
- **回復規則（無治癒魔法！）**：
  - 裝備「戰鬥回復（Battle Healing）」技能可於戰鬥中每 10 秒微量自然回血（隨熟練度提升）；
  - 即時大量回血完全依賴**回復藥水（緩慢回血）**與**回復結晶（瞬間爆發回血，極珍貴）**。

---

## 3. ⚡ 技能與「招式（Sword Skills）」引擎開發技術（Data-Driven Frame Data）

為避免每寫一個劍技都要手寫一堆硬編碼邏輯，**所有劍技招式一律採「幀數據驅動（Frame Data JSON）＋ 統一動畫狀態機」開發**：

```json
{
  "skill_id": "sword-vertical-square",
  "weapon_type": "one_handed_sword",
  "required_proficiency": 200,
  "trail_color": "#60C8FF",
  "pre_motion_ms": 220,
  "post_motion_delay_ms": 620,
  "hits": [
    { "at_ms": 260, "damage_mult": 1.15, "damage_type": "slash", "root_impulse": [0, 0, 1.8], "hitbox": "arc_vertical_up",   "hitstop_ms": 35 },
    { "at_ms": 430, "damage_mult": 1.15, "damage_type": "slash", "root_impulse": [0, 0, 1.2], "hitbox": "arc_horizontal_r", "hitstop_ms": 35 },
    { "at_ms": 610, "damage_mult": 1.25, "damage_type": "slash", "root_impulse": [0, 0, 1.2], "hitbox": "arc_vertical_dn",  "hitstop_ms": 40 },
    { "at_ms": 820, "damage_mult": 1.65, "damage_type": "slash", "root_impulse": [0, 0, 2.4], "hitbox": "arc_horizontal_l", "hitstop_ms": 65 }
  ]
}
```

- **技術落地 4 步驟**：
  1. **動作捕捉／標準骨架**：基於 Mixamo 人形骨架，將揮劍動畫拆為 `Charge`（預備）→ `Active`（系統加速連擊）→ `Recovery`（硬直）；
  2. **武器掃掠碰撞（Swept Capsule Raycast）**：用 Rapier3D 在連續兩幀的劍柄到劍尖之間做膠囊掃掠檢測，絕不因高幀速漏判；
  3. **光軌與回饋同步**：依 `trail_color` 動態生成 TSL 劍技光帶，命中瞬間觸發 `hitstop_ms` 頓幀＋火星粒子＋金屬音效；
  4. **熟練度自動累計**：每完整施放一次劍技命中敵怪，對應武器熟練度 `+1 ～ +3`（滿值 `1000`）。

---

## 4. 🧑‍🤝‍🧑 NPC 系統（5 大功能類型與統一互動協議）

除了共用角色（`systems/characters/`）與單層常駐 NPC（`floors/floor-XXX/npcs/`）的檔案劃分，引擎將所有 NPC 統一歸類為 5 種互動介面：

| NPC 類型 | 核心互動能力 | 數據對接 |
| :--- | :--- | :--- |
| **1. 商人／鐵匠／裁縫** | 買賣物資、修補裝備耐久度、鍛造強化（含銘刻工匠名與強化風險） | `systems/items/` + `progression-curve.yaml` |
| **2. 情報商（如阿爾戈系）** | 出售「區域測繪地圖（解開戰爭迷霧）」、「Boss 階段弱點」與隱藏支線線索 | 寫入玩家 `unlocked_map_chunks` 與情報日誌 |
| **3. 任務與日常居民 NPC** | 根據 `daily_routine` 在城鎮移動，對話與支線讀寫持久化 `world_flags` | `floors/floor-XXX/quests/` + `save-schema.json` |
| **4. 城鎮衛兵 NPC** | 駐守主城安全圈；若偵測到**橘名／紅名玩家**立刻啟動追捕與禁入攔截 | `player.cursor_color` |
| **5. AI 攻略夥伴** | 單人模式可組隊出戰，負責仇恨表輪替、喊 `Switch!` 補位與丟回復結晶 | 仇恨值表（Aggro Table）＋ 行為樹 |

---

## 5. 🗺️ 地圖與空間導航系統（Fog of War & Zone Attributes）

原著中玩家不會一開始就看到全層上帝視角地圖！每個樓層的地圖由以下 4 層規格構成：

1. **戰爭迷霧（Fog of War）**：
   - 剛踏入新樓層時，小地圖只亮起「轉移門主城」；野外與迷宮區必須靠玩家親自踏足繪製，或花費 Col 向**情報商購買測繪圖**解鎖！
2. **四大區域屬性標籤（Zone Tags）**：
   - `safe_zone`（主城／村莊安全圈：啟用防犯罪代碼，不可造成玩家傷害）
   - `field`（野外生態區：正常刷怪、天氣與資源採集）
   - `labyrinth`（高壓迷宮塔：狹窄通道、機關與高階巡邏怪）
   - `anti_crystal_zone`（反轉移水晶領域：極端陷阱房與部分守層 Boss 房，**禁用轉移結晶**！）
3. **分區環境掛載（Sub-Zone Binding）**：
   - 每個地圖區塊直接綁定該層 `environment.yaml` 的 `sub_zones`（例如跨出第 3 層樹洞城踏入迷霧森林，濕度瞬間從 70% 跳到 97%，能見度收縮至 15 公尺、聲音衰減加倍！）。
4. **樓層轉移門網（Teleport Gate Network）**：
   - 擊破第 N 層守層 Boss → 自動解鎖第 `N+1` 層轉移門並寫入 `progression.unlocked_floors`；玩家可隨時於主城轉移門廣場在所有已解鎖樓層之間自由往返（引擎自動串流卸載舊層、載入新層）。
