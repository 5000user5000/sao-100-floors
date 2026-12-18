# 🔁 樓層轉換指南：把你的樓層變成 The Seed 世界包（Floor → Seed World Pack）

> **每一層自己轉換自己。** 這裡的 [`convert_floors.py`](./convert_floors.py) 是 **floor-001 示範轉換器**：它只認得 [`floors/floor-001`](../../floors/floor-001/) 的檔案形狀，示範「一層 sao 樓層 → 一個 Seed 區域（zone）」該怎麼對應。其他樓層不在它的維護範圍內——層主可以把自己的樓層**對齊** floor-001 的格式，或是**複製**這支轉換器、改成符合自己樓層的版本。
>
> **目標與裁判只有一個：The Seed 的格式與 `seed audit --strict`。** 轉出來的世界包通過嚴格稽核，就是轉換成功；沒通過，就是還沒好。轉換器說什麼都不算數，稽核說了才算。

---

## 1. 原則：先驗證，不猜

The Seed 的第一條規則是「先驗證，再執行」：區域裡只要有一處不符合格式，整個區域就拒絕執行，不做部分接受，也不猜測非標準寫法的意思。轉換器照同一條規則做事：

- **機械式對應可以做**：改名、換單位、改形狀（例如機率換成重複次數），以及 Seed 格式本身定義的預設值（例如預設的一日四時段）。
- **編造內容不可以做**：樓層缺少 Seed 需要的東西（例如 NPC 的知識邊界、任務的世界旗標），轉換器不會替你寫，只會拒收並列出缺了什麼、該補在哪個檔案。
- **參考格式以外的內容保留並列出**：樓層裡有 floor-001 沒有的檔案（`map.yaml`、`items/`、`rumors/`、`design-spec.yaml` ……）或欄位（`mist_system`、`sub_zones` ……），轉換器不再拒收：檔案原樣複製進區域目錄、欄位收進 `zones/<floor>/cardinal-extras.yaml`，輸出時逐條列出。Seed 不讀的欄位不會被默默丟掉。
- **NPC 與任務**：`npcs/*.md` 的 `character_id`、`name_zh` 與 persona 區塊轉成 Seed NPC 卡（`persona.knowledge_scope` 的清單對到 `knows`、負面邊界對到 `does_not_know`；`boundaries` 原文保留）；`quests/*.md` 轉成 Seed 任務，`world_flags_set` 逐個宣告成 `world_flag.<name> = true`。缺 Seed 要求的欄位（例如 `persona.daily_routine`、任務沒有任何世界旗標）時照實列出，不代寫。

拒收的樓層一個檔案都不會寫出（不會留下半個區域），結束碼是 1。

## 2. 用法

需要 Python 3.11+ 與 PyYAML；稽核需要 The Seed SDK（the-seed 倉庫裡的 `sdk/python/`）。

```bash
# 轉換 floor-001，寫到一個新的（或空的）目錄，並以 Seed SDK 做嚴格稽核
python systems/cardinal/convert_floors.py --out /path/to/seed-pack --seed-sdk /path/to/the-seed

# 試試看你的樓層和參考格式差在哪裡（不合格就列出差異、什麼都不寫）
python systems/cardinal/convert_floors.py --only floor-007 --out /path/to/seed-pack --seed-sdk /path/to/the-seed

# 用 Seed 自己的工具看第一回合會送出的請求（不需要模型）
cd /path/to/seed-pack && seed preview zones/floor-001
```

- **找 SDK 的順序**：`--seed-sdk PATH` → 環境變數 `SEED_SDK` → `systems/cardinal/` 底下任何一個含有 `sdk/python/theseed-pack/src` 的子目錄（日後放進來的 the-seed 鏡像不用改程式就找得到）。都找不到時結束碼 2；只想看轉出來的檔案可以加 `--no-audit`（但沒有稽核就沒有裁判）。
- **結束碼**：`0` 所有要求的樓層都轉成功、且嚴格稽核通過；`1` 有樓層被拒收，或稽核沒通過；`2` 用法錯誤（參數、找不到 SDK、`--out` 不安全）。
- **輸出安全**：`--out` 必須不存在或是空目錄；非空目錄只有在加了 `--force`、而且目錄裡有轉換器留下的 `.cardinal-converter` 標記檔時才會被清空重寫。`--out` 本身或裡面有任何符號連結就拒絕；`--out` 不能和 `floors/` 重疊。轉換器只讀 `floors/` 與 `world-pack.yaml`，從不修改它們。
- **確定性**：同樣的輸入，輸出逐位元組相同（沒有時間戳記、鍵的順序固定）。

## 3. 對照表：floor-001 的每個欄位去了哪裡

輸出的世界包長這樣（`zones/` 底下的目錄名稱就是樓層目錄名稱）：

```text
<out>/world-pack.yaml
<out>/zones/floor-001/README.md            ← floors/floor-001/README.md
<out>/zones/floor-001/environment.yaml     ← floors/floor-001/environment.yaml（加上 README 的 diameter_km）
<out>/zones/floor-001/boss.md              ← 原樣複製（Seed 目前不讀）
<out>/zones/floor-001/audio.md             ← 原樣複製（Seed 目前不讀）
<out>/.cardinal-converter                  ← 標記檔，讓 --force 認得這是轉換器的輸出
```

每個產出檔案在 `convert_floors.py` 裡都有自己的一個函式（`make_world_pack`、`make_zone_readme`、`make_environment`），要改哪個檔案就改哪個函式。

### 3.1 `world-pack.yaml`（`make_world_pack`）

| Seed 欄位 | 來源 | 說明 |
| :--- | :--- | :--- |
| `schema`、`world_id`、`display_name`、`version`、`license_content`、`license_code`、`non_commercial` | 倉庫根目錄 `world-pack.yaml` 同名欄位 | 原樣 |
| `topology.*`、`ruleset.*`、`nexus_compatibility.*` | 同上 | 原樣；`ruleset.magic_system: none` 讓 Seed 每回合檢查魔法描寫 |
| — | `engine_repo` | Seed 的 manifest 沒有這個欄位，不轉（留在 sao 的檔案裡） |

`world-pack.yaml` 若出現其他 Seed 沒有、也不在丟棄清單裡的鍵，轉換器整個拒絕、什麼都不寫。

### 3.2 區域 `README.md`（`make_zone_readme`）

| Seed 欄位 | 來源（`README.md` frontmatter，除非另註） | 說明 |
| :--- | :--- | :--- |
| `zone_id` | `environment.yaml` 的 `zone_id` | Seed 規定兩處的 `zone_id` 必須相同 |
| `name` | `name_zh` | 區域名稱，會出現在每一個請求裡 |
| `en_name` | `name_en` | |
| `recommended_level` | `recommended_level`（`"1-10"`） | 改成 `[1, 10]` |
| `status` | `status` | |
| `maintainers` | `floor_keeper` | 改成只有一項的清單 |
| 內文 | frontmatter 之後的全文 | **原樣**，前面加一行「由轉換器產生」的 HTML 註解 |

Seed 從內文讀兩樣東西，所以參考格式要求兩者都要有：

- **開場**：第一個以 `>` 開頭的行，第一回合會放在【開場（區域作者撰寫）】。
- **地點**：標題含「空間／地圖／拓撲／Map／Layout」的 `## ` 段落裡，每個以 `**粗體**` 開頭的項目是一個地點（粗體裡「：」之後、「（」之前的字）。每個請求都會列出地點名稱；玩家提到某個地點時，那一項的原文會附進請求，敘事不得與它矛盾。

沒有轉的 frontmatter：`floor`、`canon_anchor`、`biome`、`ai_assisted`、`ai_role`（Seed 的區域 README 不接受這些鍵；`diameter_km` 改放 `environment.yaml`）。

### 3.3 `environment.yaml`（`make_environment`）

| Seed 欄位 | 來源 | 規則 |
| :--- | :--- | :--- |
| `schema` | — | 固定 `the-seed/sensory-bus/v1` |
| `zone_id`、`zone_name` | 同名欄位 | 原樣 |
| `diameter_km` | `README.md` 的 `diameter_km` | 原樣 |
| `gravity_g` | `physics.gravity_m_s2` | 除以標準重力 9.80665，取三位小數 |
| `atmosphere.temperature_c`（Seed 必填） | `climate.base_temp_c.day` | Seed 必填；有 `cycles` 時實際氣溫由下面的週期決定 |
| `atmosphere.humidity_pct` | `climate.humidity_percent` | 原樣 |
| `atmosphere.barometric_hpa` | `physics.atmospheric_pressure_kpa` | kPa × 10 |
| `atmosphere.wind_speed_ms` | `climate.wind.speed_m_s_range` | 範圍的中點 |
| `atmosphere.wind_direction` | `climate.wind.dominant_direction` | 原樣 |
| `atmosphere.weather_cycle` | `climate.weather_cycle[].state` 與 `probability` | 見下方「天氣」 |
| `hearing.layers`（Seed 必填） | `soundscape_layers.ambient_bed` + `midground_events` | 依序合成一個清單 |
| `hearing.acoustic_profile` | `soundscape_layers.spatial_acoustics` | 原樣 |
| `touch.ground_materials`（Seed 必填） | `tactile_surfaces[]` | 每一項寫成「`material`（摩擦係數 `friction`）：`temperature_feel`；`footstep_feedback`」 |
| `touch.air_feel` | `climate.wind.gust_character` | 原樣 |
| `smell.primary_notes`（Seed 必填） | `olfactory_scents[]` | 每一項寫成「`source`：`note`」 |
| `cycles` | `climate.base_temp_c.day`／`night` | 見下方「一天」 |

**天氣**：Seed 每 30 分鐘從 `weather_cycle` 清單裡抽一個（以世界種子決定，抽法對清單每一項一視同仁），所以機率換成重複次數：`0.72／0.20／0.08` 約分成 `18／5／2`，清單裡 `clear_sky` 寫 18 次、`passing_clouds` 5 次、`gentle_shower` 2 次。參考格式因此要求機率是加總為 1 的百分位數（0.01 的倍數），每個 `state` 只出現一次。

**一天**：Seed 沒有 `cycles` 時，一天是預設的四個時段，氣溫照 `temperature_c` 的固定偏移計算，對不上 sao 的日夜溫度。轉換器因此把 **Seed 的預設一日**（`morning` 上午 360 分、`afternoon` 下午 300 分、`evening` 傍晚 180 分、`night` 夜晚 600 分）明確寫成一個 `cycles`，只換上樓層自己的溫度：上午由夜溫升到日溫、下午維持日溫、傍晚降回夜溫、夜晚維持夜溫。時段 id 不變，所以日後 NPC 卡的 `daily_routine` 與任務的 `flag_rules.phases` 都能直接用 `morning`／`afternoon`／`evening`／`night`。

沒有轉的（Seed 沒有對應欄位，資料留在 sao 的檔案裡）：`floor`、`human_curator`、`ai_assisted`、`physics.air_density_kg_m3`、`olfactory_scents[].intensity`、整個 `lighting`（天穹高度、色溫、夜間光源、鋼鐵城能見度）。

### 3.4 原樣複製、不轉的檔案

- `boss.md`、`audio.md`：原樣複製到區域目錄，讓 README 裡的連結仍然有效。Seed 目前不讀它們，所以也不檢查它們。
- `images/`：給人看的美術，不複製。

## 4. 給層主：讓你的樓層轉得過去

先跑一次：

```bash
python systems/cardinal/convert_floors.py --only floor-0XX --out /tmp/seed-0XX --seed-sdk /path/to/the-seed
```

被拒收時，輸出的每一行就是一條差異（「哪個檔案、哪個欄位、差在哪」）。接著二選一：

**A. 對齊參考格式。** 你的樓層只有 `README.md`、`environment.yaml`、`boss.md`、`audio.md`、`images/`，欄位和 floor-001 一樣（也就是 `templates/` 的樓層與環境範本），就照差異清單補齊或改名，直到轉換器接受、稽核通過。

**B. 複製並改寫轉換器。** 你的樓層有更多東西（NPC、任務、潮汐週期、地圖……），就把 `convert_floors.py` 複製一份（例如放在你的樓層目錄或 `systems/cardinal/` 下另取名字），然後：

1. 改 `REFERENCE_README`／`REFERENCE_ENV`（還有允許的檔案清單 `REQUIRED_FILES`、`PASSTHROUGH`、`IGNORED_DIRS`），讓它描述**你的**樓層形狀。
2. 在 `make_environment` 等函式裡加上你的欄位的對應；需要新的 Seed 檔案（例如 `npcs/*.md`、`quests/*.md`）就各寫一個 `make_…` 函式，並在 `build_files` 裡加上它。
3. 對照 The Seed 的格式文件寫：the-seed 倉庫的 `kernel/skills/the-seed-kernel/references/world-pack-format.md`（英文，逐條列出 loader 的規則）與 `kernel/runtime/README.md` 的「資料格式」段（中文），範本在 the-seed 的 `templates/`。
4. 跑 `seed audit --strict`，直到通過。

**Seed 需要、但轉換器絕不會替你寫的東西**（缺了就是你要補的內容，不是轉換器的工作）：

| 你想要的 | Seed 需要你寫的 | 對應的 sao 位置（建議） |
| :--- | :--- | :--- |
| 會說話的 NPC | `npcs/*.md`：`npc_id`、`name`、`persona.speech_style`、`persona.knowledge_scope.knows`／`does_not_know`（都不可為空）、`persona.daily_routine`（鍵是本區的時段 id） | 樓層的 `npcs/`（`templates/character-template.md`） |
| NPC 的出場條件 | `appears_when.requires_flags`（只能用本區任務宣告過的旗標） | 同上，RFC-0002 的 `appears_when` |
| 任務與世界旗標 | `quests/*.md`：每個任務至少宣告一個旗標（內文 `world_flag.<name> = true` 或 `flag_rules` 的鍵） | 樓層的 `quests/`（`templates/quest-template.md`） |
| 旗標的成立條件 | `flag_rules`：`requires_flags`、`excludes_flags`、`phases`、`npc_present`、`trigger`（Seed 沒有 RFC-0002 的 `zones`，規則只在自己的區域生效） | 同上，RFC-0002 的 `flag_rules` |
| 自己的時段 | `cycles`：每個時段 `id`、`duration_min`、`temp_c_range` | `environment.yaml`，RFC-0002 的 `cycles` |

## 5. floor-001 目前的樣子

floor-001 照參考格式轉換、通過嚴格稽核。它沒有 `npcs/` 與 `quests/`，所以第一回合的請求有世界與區域名稱、建議等級、時間與氣溫、天氣、風、氣味、觸感、聲景、層主寫的開場，以及地點清單（起點之鎮、霍倫卡、托爾巴納、迷宮區……），但沒有可登場的 NPC、任務與旗標。要不要替 floor-001 加上 NPC 與任務，是 floor-001 層主的決定；加了之後，這支示範轉換器也要照第 4 節 B 擴充才讀得到。
