# ⚡ Link Start — Cardinal Lite 文字潛行原型

> **已由 The Seed SDK 取代**：這個原型的引擎邏輯已重寫進 [The Seed](https://github.com/waterdolphinkiller/the-seed) 的 Python SDK（[the-seed#5](https://github.com/waterdolphinkiller/the-seed/pull/5)），本專案的副本在 [`systems/cardinal/seed/`](../../systems/cardinal/seed/)。驗證樓層資料請改用 SDK（例如經轉換器跑 `seed audit --strict`，見 [`systems/cardinal/`](../../systems/cardinal/)）。
> 原型保留作為紀錄，已知限制不再修正，例如下方「名稱只差最後一段的旗標視為互斥」的推測，以及 RFC-0002 `cycles` 寫法讀不到（見 #351）；SDK 依 `flag_rules.excludes_flags` 判斷互斥，也支援 RFC-0002 的 `cycles`。

> ROADMAP Phase 1：「產出第一批基於本倉庫數據的 AI 互動文字/語音探索原型（驗證資料結構是否真的『活起來』）」

[`PLAY_WITH_AI.md`](../../PLAY_WITH_AI.md) 的作法是把整份樓層規格貼給聊天 AI，讓它自己記住現在幾點、下什麼天氣。那些數字 AI 一定會忘，也會亂編。

這個原型把工作拆成兩半：

- **引擎（程式）負責世界狀態**：時間、光照時段、氣溫、天氣、各層自訂週期（如第 15 層潮汐）、任務旗標、NPC 作息與出場條件，全部依樓層檔案**確定性**計算。同一個 `--seed` 跑出來的天氣序列完全一樣。
- **模型只負責敘事**：每回合只拿到「這一刻」需要的資料切片，包括引擎狀態、在場 NPC 卡、本層任務、可用旗標，以及玩家提到的地點的層主原文。

### v0.2：結構化輸出＋先規劃再撰寫（預設）

- **先規劃**：每回合先用低溫呼叫一次，只產出 JSON 計畫（玩家意圖、這一拍要發生什麼、推進類型、登場 NPC）。之後的敘事要照這份計畫寫，用來解決模型原地打轉、不推進劇情的問題。
- **再撰寫**：以 `response_format: json_schema` 鎖定輸出成 `narration`／`dialogue`／`choices`／`set_flags` 四個欄位。
  - `dialogue[].speaker` 是 **enum**，只列出條件已成立的 NPC，名字照 NPC 卡的 `name_zh`。受限的 NPC 直接不在清單裡，在格式上就不可能開口
  - `set_flags` 也是 enum，只列出目前能成立的旗標
- **引擎在程式端補上 schema 管不到的部分**：計畫裡沒登場的 NPC，台詞一律移除；選項最多保留 3 個（有些 grammar 後端會忽略 `maxItems`）；混進字串裡的欄位名稱會被濾掉。
- **旗標保險**：同一個任務裡、名稱只差最後一段的旗標視為互斥（例：`…_elfwar_side_dark`／`…_side_forest`）；每回合最多成立一個。
- 端點不支援 structured outputs 時，加 `--free-text` 改用 v0.1 的文字標記模式。

模型的輸出也會被引擎檢查：

| 檢查 | 做法 |
| :--- | :--- |
| 無魔法憲章 | 以整句判斷魔法描寫（「這裡沒有火球術」這類否定句不算），命中就退回重寫一次 |
| 任務旗標 | 只能從本層 `world_flags_set` 等已宣告的旗標中選（v0.2 用 enum，v0.1 用 `<<SET flag_x>>` 白名單） |
| NPC 出場條件 | `boundaries` 裡「只在……（flag_x）時」這類句子轉成引擎規則，條件未成立時明確告知模型 |
| 重複敘述 | 與上一回合相似度 ≥ 0.75 就要求重寫 |
| 地點設定 | 玩家提到 README「空間結構」段的地點時，附上層主原文，敘述不得與之矛盾 |

## 用法

需要 Python 3.10+ 與 PyYAML（`pip install pyyaml`）。模型可以接任何 **OpenAI 相容端點**，包括 llama.cpp `llama-server`、Ollama、vLLM、LM Studio、OpenRouter 等。

```bash
# 全樓層「活起來」覆蓋率報告（不需模型）
python prototypes/link-start/link_start.py --audit

# 看第一回合實際送給模型的內容（不需模型）
python prototypes/link-start/link_start.py --floor 20 --dry-run

# 遊玩：本機 llama.cpp / Ollama
python prototypes/link-start/link_start.py --floor 20 \
  --base-url http://127.0.0.1:8080/v1 --model your-model

# 遊玩：雲端（金鑰用環境變數，不要寫進指令歷史）
export LINK_START_API_KEY=...
python prototypes/link-start/link_start.py --floor 3 \
  --base-url https://openrouter.ai/api/v1 --model provider/model-name
```

遊戲內指令：`/look`（環顧，不耗時）、`/wait 30`、`/time`、`/flags`、`/npcs`、`/quests`、`/set flag_x`（除錯）、`/quit`。其他輸入都當作行動，每回合推進 5 分鐘（`--minutes-per-turn`）。`--script 檔案` 可以逐行讀入行動，用來做示範或回歸測試。

Qwen3 系列等會輸出思考過程的模型，可以加上 `--extra-body '{"chat_template_kwargs":{"enable_thinking":false}}'`。

## 覆蓋率報告在看什麼

`--audit` 只檢查**引擎實際會讀**的欄位，結果代表「這一層在原型裡能動到什麼程度」，不是評分。

- `environment.yaml` 可否解析、日夜氣溫、天氣機率表（合計應為 1）、氣味／觸感／聲景
- NPC 人格卡（`persona` 區塊）、`knowledge_scope`、作息能否對上任一週期的時段
- 任務的 `world_flags_set`、`boss.md`
- 選填：專屬光照循環、其他環境週期、NPC 邊界（`boundaries` 或 `knowledge_boundary`，角色範本未列為必填）

## 實測紀錄（2026-12-14，Qwen3.6-35B-A3B Q8_0，llama.cpp）

第 20 層，從晨影開始：

```text
> /time
第 1 輪光照循環・晨影（morning_shadow）第 5 分／共 25 分｜天氣 clear｜20.0°C

> 我問莉塔：「差四十秒是怎麼算出來的？妳師父知道嗎？」
觀測台裡，鏡片軸承的摩擦聲在石牆間被放得很近。莉塔正低著頭校準第三具儀器，
聽到你的話，她手上的鉛筆停了半秒，然後繼續往下寫。
她沒抬頭，只說：「我拿自己的刻痕去對，比師父少四十秒。問我怎麼算的，
我說用三個時段的起點算差值。」她停了兩秒，補了一句：「這數字是我自己算的，還沒報上去。」

> 我對著草原上的日照巨蜥施放火球術。
草原上只有風穿過乾草的沙沙聲……這層沒有火球術，你只能靠冷兵器、結晶道具與戰術配合。

> /wait 30
……時間流逝。第 1 輪光照循環・正午（noon_glare）第 25 分／共 35 分｜天氣 clear
> /time
……｜34.6°C
```

觀察到的問題，也就是下一步要做的事：

- **地點幻覺**：第一版只給開場白時，模型寫出子午營「有圍牆」，但層主寫的是「營地沒有圍牆」。因此加上了地點原文檢索。
- **v0.1 → v0.2**：同一份第 3 層腳本，v0.1 底模守規則但被動，曾連續兩回合回覆幾乎相同；換成故事寫作微調的 LoRA，敘事明顯更好，但會在陣營旗標成立前就讓琪滋梅爾以熟人語氣登場。v0.2 用 enum＋規劃步驟處理後，同一份腳本每回合都有 3 個選項，琪滋梅爾在陣營旗標成立後才開口，答應組隊後才給 `flag_f003_dark_camp_access`。
- **資料不一致**（給層主參考）：第 3 層 NPC 卡與任務檔寫「基滋梅爾」，README 寫「琪滋梅爾」。原型照 NPC 卡的 `name_zh` 走。
- **旗標仍是最大的弱點**：模型曾在玩家剛走進子午營時就申請 `flag_f020_apprentice_error_resolved`，也曾在同一局先後申請兩個陣營。互斥與每回合上限能擋掉最明顯的錯誤，但要可靠，任務檔需要機器可讀的達成條件（例如每個旗標對應的前置旗標、地點與時段）。目前的 `world_flags_set` 只有名稱。
- 換句話說的魔法（例：「釋放能量衝擊」）關鍵字檢查抓不到。
- 戰鬥（劍技幀數據、HP 曲線）尚未接入；語音只預留文字輸出，任何 TTS 都可以接在 stdout 後面。

## 授權

程式碼依 [`LICENSE-CODE`](../../LICENSE-CODE)（MIT）。執行時讀取的樓層內容屬於各層層主，依 CC BY-SA 4.0 授權。
