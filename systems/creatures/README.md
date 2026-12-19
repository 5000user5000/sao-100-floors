---
ai_assisted: true
ai_role: "Codex 協助補充新舊模型索引的引用規則與校驗方式，新增素材庫導引待人工審閱"
human_reviewed: false
---

# ACL 物種資料草案 0.1

[ACL 生物素材庫](https://waterdolphinkiller.github.io/sao-100-floors/creature-library/)（[操作與同步說明](../../docs/creature-library/README.md)）提供圖鑑、模型預覽與 032／034 試接包。共用物種規格與正式紀錄以 `systems/creatures/` 為準。試接成功不代表已核准授權或完成人工驗收。


一份 JSON 描述一種野外或迷宮生物。物種記錄體型、基準 HP、習性和物理行為，模型沿用[共用索引](../../assets/models/manifest.yaml)。各層自行決定等級、數量、出現地點、刷新及任務條件。既有樓層可繼續使用原資料，Cardinal 仍負責全局生態調整。[討論 #286](https://github.com/waterdolphinkiller/sao-100-floors/issues/286#issuecomment-7724732268)

## 製作與登記（草案）

準備新增生物時，先按[生物製作指南](guides/CREATURE_CREATION_GUIDE.md)查同名作品與可重用素材。現有模型可從[遷移指南](guides/MIGRATION_GUIDE.md)開始。只有模型或程式時，依[資產登記說明](registry/README.md)保留來源和缺件。物種數據足夠時再依下方格式送驗。模型登記本身不會核准物種、授權或跨層使用。

## 試填一筆

在儲存庫根目錄用 Python 3.11 的虛擬環境執行。以下指令不需要模型檔、瀏覽器或網站。

```sh
python -m pip install -r systems/creatures/requirements.txt
python scripts/validate_creatures.py
python scripts/test_validate_creatures.py -v
```

1. 複製[遺跡巡守員](examples/test_ruin_sentinel.json)到自己的暫存目錄，例如 `my_hare.json`。改 `creature_id` 為 `my_hare`，填自己的名稱、資料及 AI 聲明。保留 `"human_reviewed": false`，尚未指定審校者就省略 `human_curator`。本人逐字讀完後才能填自己的審校者資訊並改為 `true`。
2. 沒有模型先填 `"model_id": null`。沒有掉落用 `"drops": []`。未知的血量與行為先留在草稿，請勿為了通過校驗猜數字。
3. 用 `python scripts/validate_creatures.py 路徑/my_hare.json` 檢查。可一次傳入多檔。出錯時列出各檔第一項問題並以非零代碼結束。無參數時掃描本目錄內所有物種 JSON，包含範例，不允許符號連結。
4. 從儲存庫根目錄起，將資料放入 `systems/creatures/records/1.0.0/my_hare.json`（版本請配合檔案內容），補上 `credit`。再跑無參數校驗，確認成功清單列出新檔。`systems/creatures/` 以外的路徑只供個別試填，CI 不會掃描。通過只表示資料符合規格，不會核准授權、上架或生成生物。

### 版本與檔名

- `schema_version` 為格式版本 `"0.1"`。`creature_version` 是物種的三段數字版本，例如 `"1.0.0"`。同批檔案的物種 ID 和物種版本組合須唯一，引用時保留兩者。
- 檔名用 `<creature_id>.json`。以下路徑相對於 `systems/creatures/`。教學檔放 `examples/`。建議收錄路徑為 `records/<creature_version>/<creature_id>.json`，例如 `records/1.0.0/my_hare.json` 與 `records/1.0.1/my_hare.json` 可並存。舊版本維持原內容。
- 物種格式仍為 `0.1`。模型索引沒有逐模型版本。改動模型 ID 或適用樓層前，請先檢查引用它的各版物種。

## 必填欄位

| 欄位 | 填寫規則 |
| --- | --- |
| `ai_assisted` | 布林值，揭露是否有 AI 參與。 |
| `schema_version`、`creature_id`、`creature_version`、`name_zh` | 版本如上。ID 以小寫英文字母開頭，後續限小寫英文字母、數字與底線。ID 和版本各限 64 字元。名稱須含可見文字或數字。 |
| `body` | `plan` 選 `biped`、`quadruped`、`other`。至少填一項公尺量測。`height_m` 為站高，`length_m` 為身長，`wingspan_m` 為翼展。48 公分身長填 `"length_m": 0.48`。 |
| `base_hp` | 未套用樓層調整前的正整數。等級換算留給樓層與[全服曲線](../progression-curve.yaml)。 |
| `magic_allowed`、`behavior` | 前者固定 `false`。後者記錄起始狀態 `initial` 及狀態表 `states`。 |
| `drops` | 各 `item_id` 不重複，各自獨立擲一次。`chance` 大於 0 且不超過 1，成功時給予正整數 `count`。 |
| `habitats` | 至少一組不重複的 `floor`（整數 1–100）與 `zone`（野外 `field` 或迷宮 `labyrinth`）。 |
| `model_id` | 填 `null` 或符合[模型引用規則](#模型引用)的唯一 ID。每個棲息層都要在 `floors_usable` 內。 |

體型、血量及掉落數量的正值上限為 9007199254740991，以便跨工具傳遞。這是數值表達限制，實際尺度與數值平衡仍須人工核對。

## 模型引用

在[共用索引](../../assets/models/manifest.yaml)找模型。校驗器每次執行都讀取這份 YAML。可以只有下列一區，也可以兩區並存。

| 位置 | 可引用條件 | 範例 |
| --- | --- | --- |
| `characters_and_monsters` | `role` 等於 `minion` | `minion_kobold_sentinel` |
| `shared_3d_library_v2.models` | `category` 等於 `monsters` | `monster_frenzied_boar` |

物種檔只填 ID。分類取決於所在區段的指定欄位，與名稱前綴無關。兩區內及跨區的 ID 都必須唯一。怪物 ID 遵循物種 ID 的字元及長度限制。每個可引用的模型都要列出適用樓層，即使還沒有物種引用。其他分類只檢查索引結構、ID 和分類欄位。

YAML 中的樓層用引號包住三位數字串，範圍包含兩端，例如 `["001","003-015"]` 不含第 2 層。

### 用暫存檔試一次引用

在上面的暫存副本中，將 `model_id` 改為 `"monster_frenzied_boar"`，將 `habitats` 改為 `[{"floor": 1, "zone": "field"}]`。按現行索引，校驗會通過。再把 `floor` 改成 32，會看到 `habitats[0].floor`、`032` 及允許範圍 `001-015`。這只測引用，範例的體型與數值不能當成野豬設定。

### 新增模型或排查錯誤

依[共用資產流程](../../assets/README.md)更新索引。同格式的新模型不需要修改 ACL 名單或程式。單獨放入 GLB 或只更新[展示清冊](../../docs/shared/models/manifest.json)不會加入可引用清單。可先用 `python scripts/validate_creatures.py --manifest 路徑/manifest.yaml 路徑/my_hare.json` 試驗。若自訂清冊只有新版區段，請明確指定物種檔。省略檔名會掃描所有收錄資料和引用舊模型的教學範例。提交前再用預設索引跑完整校驗。CI 會執行同一套校驗，校驗器不讀取 GLB。

若收到 `not found`，請核對兩區的 ID 與清冊版本。若收到 `unsupported role` 或 `unsupported category`，請改選支援的模型。重複 ID 會列出兩個位置，索引從 0 開始。同一層 YAML 的重複字串鍵及重複合併鍵（`<<`）會指出行號，包含被合併的巢狀資料。單次合併可用本層欄位覆寫預設值。舊清冊若有缺少 `role` 的非怪物列，也需補上分類。

通過校驗不會建立物種、認定模型已有動作或將生物列為完整可用。

## 選填描述與來源

- 可加 `name_en`、`description` 及 `ecology`。生態可記錄分類 `group`、活動時段清單 `activity`、食性 `diet`、群居性 `social`、習性 `habits` 及移動方式清單 `movement`。移動方式見 [Schema](creature.schema.json)。生態描述不會執行動作。
- `ai_role` 記錄 AI 的工作，`human_curator` 記錄審校者。`human_reviewed` 若為 `true` 必須填審校者。這是作者的審校聲明。實際投稿仍須遵循 [AI 協作規範](../../AI_COLLABORATION.md)。
- `records/` 必填 `credit`。試填與範例可省略。填原作者與修改者清單、可追溯來源及來源資料的授權代碼。原創可填 `original`。以下為格式示意，請換成實際資料。`@example` 是佔位字，直接複製會被拒絕。署名及審校者請勿填入 TODO、N/A、example 或「請填投稿者」等佔位文字。文字可使用由右至左書寫的語言，但不可插入改變顯示方向的控制字元。

```json
{"credit": {"authors": ["@example"], "source": "original", "license": "CC-BY-SA-4.0"}}
```

目前草案辨識 `CC-BY-SA-4.0`、`CC-BY-4.0`、`CC0-1.0` 三種來源代碼，其他來源請先問維護者。校驗器無法證明權利歸屬。物種設定與工具依[專案授權](../../LICENSE)分屬 CC BY-SA 4.0 內容與 MIT 程式／Schema。模型另依索引、素材來源與[共用資產流程](../../assets/README.md)確認。

## 狀態如何切換

每個狀態有一個 `action`。`on` 將單一事件導向已定義的狀態，沒有對應事件就維持原狀。起點限 `idle`、`walk`、`rest` 或 `forage`。所有狀態都要從起點可達且有路徑返回。

| 動作 | 必須能轉到其他狀態的事件 |
| --- | --- |
| `watch`、`attack` | `timeout` |
| `chase` | `lose_target` |
| `return` | `arrive` |
| `flee` | `timeout` 或 `lose_target` 至少一項 |

範例聽到聲音後停下觀察，看見目標後追逐，失去目標時返回巡邏。若要加入物理攻擊，可把 `pursuit` 改成下列第一列，並把 `strike` 一併加入 `states`。

```json
{
  "pursuit": {"action": "chase", "on": {"lose_target": "patrol", "arrive": "strike"}},
  "strike": {"action": "attack", "on": {"timeout": "patrol"}}
}
```

校驗只證明路徑存在。感知、計時、移動與戰鬥由場景執行。範例借用索引的 `minion_kobold_sentinel` 及 2.65 公尺高度，HP、掉落與行為僅供測試。工具檢查模型引用，不檢查 GLB 內容、實際動作相容性或道具登錄。
