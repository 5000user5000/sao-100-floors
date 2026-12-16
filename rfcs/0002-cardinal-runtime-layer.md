---
rfc_id: "RFC-0002"
title: "Cardinal 執行層：引擎握有世界狀態、模型只負責敘事，以及支撐它的資料契約"
author: "@HentaiP"
status: "Draft" # Draft | Under Review | Accepted | Rejected | Superseded
created: "2026-12-14"
ai_assisted: true
ai_role: "由作者的 AI 助手依據 prototypes/link-start（PR #136）的實作與實測結果撰寫；作者已於 2026-12-14 人工通讀全文並確認"
human_curator: "@HentaiP"
affects:
  - "systems/cardinal/README.md"
  - "TECH_STACK_AND_ENGINE_MANUAL.md"
  - "templates/quest-template.md"
  - "templates/character-template.md"
  - "templates/environment-template.yaml"
  - "ROADMAP.md"
---

# RFC-0002：Cardinal 執行層：引擎握有世界狀態、模型只負責敘事

> 本提案延伸 [RFC-0001〈避免 Cardinal System 被 AI 控制〉](./0001-cardinal-authority.md)：RFC-0001 提出「AI 只能送出調整請求，由守門程式決定」。本提案把同一個原則套用到**劇情、NPC 對話與任務旗標**，並列出要做到這點，樓層資料還缺哪些欄位。

## 1. 動機與背景（Motivation）

1. **架構裡缺一層**。[`TECH_STACK_AND_ENGINE_MANUAL.md`](../TECH_STACK_AND_ENGINE_MANUAL.md) 規劃了瀏覽器 3D 客戶端；NPC 智慧那一欄只寫了「Structured Persona YAML + LLM」。至於誰握有世界狀態（時間、天氣、旗標、NPC 是否在場）、LLM 的輸出由誰把關，目前沒有任何文件定義。
2. **現行的「貼提示詞給聊天 AI」撐不住長時間遊玩**。[`PLAY_WITH_AI.md`](../PLAY_WITH_AI.md) 把整份規格交給模型自己記，時間、天氣、旗標都會漂移。
3. **原型已經驗證這個問題確實存在**。[`prototypes/link-start`](https://github.com/waterdolphinkiller/sao-100-floors/pull/136)（PR #136）以本機模型實測：
   - 只給開場白時，模型寫出子午營「有圍牆」，層主原文是「營地沒有圍牆」。
   - 旗標交給模型判斷時，它曾在玩家剛走進子午營時就申請 `flag_f020_apprentice_error_resolved`，也曾在同一局先後申請兩個陣營旗標。
   - 改成由引擎計算狀態、以 JSON schema 鎖定輸出之後，這些問題大多消失；剩下的都卡在**資料本身沒有機器可讀的條件**。
4. **樓層資料的結構分歧正在擴大**。以 2026-12-14 的 main 為例：
   - 時間週期至少有四種寫法：`lighting.solar_cycle_120min`（`duration_min`）、`tide_system.phases`（`duration_hours`）、`geothermal_cycle.phases`（字串陣列，沒有時長）、`water_schedule_system.periods`（沒有時長）。
   - NPC 出場條件只寫在 `boundaries` 的自然語言裡，例如「只在玩家選擇黑暗精靈陣營（flag_f003_elfwar_side_dark）時作為友方出現」。
   - 同一個角色在同一層有兩種譯名：F003 的 NPC 卡寫「基滋梅爾」，README 寫「琪滋梅爾」。
   - 任務的 `world_flags_set` 只列出名稱，沒有寫成立條件，也沒有標出哪些旗標互斥。

## 2. 具體方案（Proposal）

### 2.1 執行層原則（延伸 RFC-0001）

| 角色 | 負責 | 不可以做 |
| :--- | :--- | :--- |
| **Cardinal 引擎（程式）** | 依樓層檔案**確定性**計算時間、光照與各種週期、氣溫、天氣（可重現的 seed）、NPC 作息與出場條件、旗標狀態、存檔 | — |
| **規劃者（LLM，低溫）** | 決定這一回合要發生什麼、誰登場（JSON） | 直接改世界狀態 |
| **敘事者（LLM）** | 照規劃寫出敘述、台詞、選項（JSON schema 鎖定） | 自行推進時間、改天氣、宣稱旗標已成立 |
| **守門（程式）** | 驗證輸出：無魔法憲章、發言者必須是已登場且條件成立的 NPC、旗標必須在白名單且符合條件與互斥規則；不合格就退回重寫或丟棄 | — |

LLM 只能**提案**（例如 `set_flags: ["flag_x"]`），是否生效永遠由守門依資料決定。這就是 RFC-0001 的 gatekeeper，套用在敘事上。

### 2.2 每回合流程

```text
玩家輸入
  → 引擎組出「此刻狀態」切片（只含這個場景需要的欄位）
  → 規劃者（JSON：意圖／這一拍／推進類型／登場 NPC）
  → 敘事者（JSON schema：narration / dialogue[speaker∈enum] / choices / set_flags[∈enum]）
  → 守門驗證（憲章、登場、旗標條件與互斥、重複）→ 不合格就退回一次
  → 引擎提交狀態變更、推進時間 → 回傳給客戶端
```

`speaker` 與 `set_flags` 用 enum 限定，是讓「不該開口的 NPC」與「不該成立的旗標」**在格式上就不可能出現**，而不是事後抓錯。PR #136 的 v0.2 已經實作這個流程，可以直接參考。

### 2.3 執行層與客戶端分開（建議，非本 RFC 必要條件）

長期建議把 Cardinal 做成**無畫面的獨立服務**（HTTP／WebSocket），讓文字介面、網頁、Three.js 樓層 demo、聊天機器人都接同一個權威來源：

```text
POST /sessions                 {floor, seed}            → session_id
GET  /sessions/{id}/state                               → 時間、天氣、旗標、在場 NPC
POST /sessions/{id}/act        {input}                  → 敘事結果（可用 WebSocket 串流）
POST /sessions/{id}/wait       {minutes}
GET  /sessions/{id}/save                                → 符合 systems/save-schema.json
```

模型端只要求 OpenAI 相容介面，本機（llama.cpp、Ollama、vLLM）或雲端都可以接，專案不綁定任何供應商。

### 2.4 資料契約補強（全部選填、向下相容）

**(a) 任務旗標的成立條件**：`templates/quest-template.md` 新增選填的 `flag_rules`

```yaml
flag_rules:
  flag_f003_elfwar_side_dark:
    requires_flags: []
    excludes_flags: ["flag_f003_elfwar_side_forest"]   # 互斥
    zones: ["floor-003-wavering-mists"]                 # 只能在這些區域成立（沿用 environment.yaml 的 zone_id）
    phases: []                                           # 空陣列＝任何時段
    npc_present: ["char-f003-kizmel"]                    # 需要在場的 NPC
    trigger: "玩家在精靈戰爭事件中明確表態支持黑暗精靈"     # 給敘事者與審稿者看的自然語言
```

守門只放行符合 `requires_flags`／`excludes_flags`／`zones`／`phases`／`npc_present` 的提案；`trigger` 交給規劃者判斷。沒寫 `flag_rules` 的任務照現行方式運作。

**(b) NPC 的正式識別與出場條件**：`templates/character-template.md`

```yaml
character_id: "char-f003-kizmel"   # 已存在，作為唯一識別
name_zh: "基滋梅爾"                 # 正式顯示名（由層主決定）
aliases: ["琪滋梅爾", "Kizmel"]     # 新增：其他譯名，引擎會正規化成 name_zh
appears_when:                       # 新增：取代 boundaries 裡的自然語言條件
  requires_flags: ["flag_f003_elfwar_side_dark"]
  as: "ally"                         # ally / neutral / hostile
```

`boundaries` 保留給知識與行為上的限制；**出場條件**改成機器可讀的 `appears_when`。

**(c) 統一的時間週期寫法**：`environment.yaml` 新增選填的 `cycles`

```yaml
cycles:
  - id: "solar"
    phases:
      - {id: "morning_shadow", duration_min: 25}
      - {id: "noon_glare", duration_min: 35}
  - id: "tide"
    phases:
      - {id: "low_tide", duration_min: 240}
      - {id: "rising_surge", duration_min: 60}
```

既有的 `solar_cycle_120min`、`tide_system` 等欄位保留不動。`cycles` 只是給引擎讀的索引，NPC 的 `daily_routine` 鍵名對應其中的 `phases[].id`。

**(d) 檢查**

- `validate_floors.py` 目前以字串比對為主，沒有真的解析 YAML（F013／F018 的 `environment.yaml` 曾經縮排全失卻通過檢查，後來由層主在 #128／#118 修正）。建議 CI 安裝 PyYAML，做真正的解析。
- `prototypes/link-start/link_start.py --audit` 可以作為 CI 的參考報告，列出每一層哪些欄位還沒接上引擎。

## 3. 影響範圍（Impact）

- **不改動任何既有樓層**；新欄位全部選填，引擎遇到沒寫的層就退回現行的啟發式做法（PR #136 已實作這些退路）。
- 需要修改的是三份範本與 `systems/cardinal/README.md`、`TECH_STACK_AND_ENGINE_MANUAL.md` 的說明，以及 `ROADMAP.md` Phase 1 的「AI 互動原型」項目（可以標註參考實作）。
- 3D 客戶端不受影響；未來它可以改向 Cardinal 服務查詢狀態，而不是自己記。

## 4. 替代方案（Alternatives Considered）

1. **維持純提示詞（現行 `PLAY_WITH_AI.md`）**：零成本，但時間、天氣、旗標必然漂移，也無法保證無魔法憲章。適合當「試玩」入口，不適合當系統。
2. **全部在瀏覽器裡跑（WebGPU 小模型＋客戶端狀態）**：不需要伺服器；但客戶端握有狀態等於任何人都能改，小模型也撐不起長篇敘事。可以作為離線模式，不適合當權威來源。
3. **直接採用完整遊戲伺服器框架**（如 Colyseus、Nakama）：之後做多人連線時值得評估；現階段只有單人文字與 demo，太早。
4. **只用提示詞約束、不用 JSON schema**：PR #136 的 v0.1 就是這樣做的。實測模型會寫錯人名、讓不該出場的 NPC 開口、把欄位名稱寫進選項，所以改用 schema 加上守門。

## 5. 開放問題（Open Questions）

1. `flag_rules` 要放在任務檔的 frontmatter，還是每層另開一個 `flags.yaml`？
2. `zones` 需要一份全層的區域 ID 登記表。要沿用各層 `environment.yaml` 已有的 `zone_id`，還是另外建立？
3. F003 的正式譯名用「基滋梅爾」還是「琪滋梅爾」？這要由層主決定，`aliases` 只負責讓兩者都能被辨識。
4. Cardinal 服務要放在這個 repo（例如把 `prototypes/` 升級成 `engine/`），還是另開 repo？
5. 戰鬥（劍技幀數據、`progression-curve.yaml` 的 HP 曲線）要不要納入同一個守門流程，還是留給 3D 客戶端？
6. 依 CONTRIBUTING 的 Tier 4 規則，本 RFC 開放討論至少 72 小時。
