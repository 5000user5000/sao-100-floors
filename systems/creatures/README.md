---
ai_assisted: true
ai_role: "Codex 協助草擬規格、範例、校驗器與測試，已由作者逐字審校"
human_curator: "@CyberNovaPixelPulse"
human_reviewed: true
---

# ACL 物種資料草案 0.1

[討論 #286](https://github.com/waterdolphinkiller/sao-100-floors/issues/286#issuecomment-7724732268) 的第一步。每份 JSON 描述一種野外或迷宮生物。現有樓層可繼續使用自己的資料。這份規格不啟用生成、不修改守層 Boss，也不接管 Cardinal 的生態調整。

## 試填與校驗

在儲存庫根目錄執行。使用 Python 3、jsonschema 4.18 以上與 PyYAML 6。已有依賴時可直接執行兩條 python3 指令。

```sh
uv run --with 'jsonschema>=4.18' --with 'pyyaml>=6' python3 scripts/validate_creatures.py
uv run --with 'jsonschema>=4.18' --with 'pyyaml>=6' python3 scripts/test_validate_creatures.py -v
```

複製 [範例](examples/test_ruin_sentinel.json)，修改後把檔案路徑接在 validate_creatures.py 後面，可一次傳入多個路徑。成功顯示 OK，失敗會列出第一個問題並以非零狀態結束。標準 [JSON Schema 2020-12](creature.schema.json) 檢查欄位與型別，Python 另查重複鍵、非有限數值、狀態連通與模型索引。

## 欄位

檔名採 `<creature_id>.json`。範例放在 `examples/`，正式物種的目錄配置待維護者確認。同批檔案的 ID 與版本組合須唯一，允許同物種多版本。

選填 name_en、ai_role、human_curator 及 human_reviewed。名稱須含文字或數字。下表欄位必填。ID 以小寫英文字母開頭，後續限小寫英文字母、數字與底線。

| 欄位 | 語意 |
| --- | --- |
| ai_assisted | 布林值，揭露是否使用 AI。審校進度另以 human_reviewed 表示。 |
| schema_version | 固定字串 `0.1`，識別檔案格式。 |
| creature_id、creature_version、name_zh | 穩定物種 ID、三段數字版本字串與中文顯示名。引用時保留 ID 和版本。 |
| body | plan 為 biped、quadruped 或 other。height_m 是自然站姿或靜止時的垂直高度，單位公尺，須大於零。 |
| base_hp | 未套用樓層調整前的正整數 HP（上限為 JavaScript 安全整數 9007199254740991，等級換算待定）。示例 80 僅供測試。[全服曲線](../progression-curve.yaml) 另規範等級帶和 Boss 血條。 |
| magic_allowed、behavior | 前者固定 false。後者指定 initial 起始狀態和 states 狀態表，規則見下。 |
| drops | 可用空陣列。item_id 不可重複。每列按 chance（大於 0 至 1）獨立抽一次，成功給予 count 個 item_id。實際掉落由樓層決定。 |
| habitats | 至少一組不重複的 floor（整數 1–100）與 zone（field 野外或 labyrinth 迷宮）。實際區名、等級、數量、刷新和任務條件由樓層提供。 |
| model_id | 填 [模型索引](../../assets/models/manifest.yaml) 中 characters_and_monsters 的唯一 ID，role 接受 minion，另預留 creature 和 wildlife（待維護者確認），待建模可填 null。各棲息層須落在 floors_usable 的三位數單層或遞增閉區間內，例如 ["001", "002-010"]。 |

## 狀態如何切換

states 的鍵是狀態 ID。每個狀態只執行一個 action，限待機、行走、休息、覓食、觀察、追逐、逃離或返回。on 把單一事件映射到一個已定義的狀態。由場景依序送入受傷（damaged）、看見目標、聽見聲音、失去目標、逾時或抵達事件。沒有對應事件時維持原狀。起點限 idle、walk、rest 或 forage。每個狀態須能從起點到達，也須存在回到起點的路徑。

chase 收到 lose_target、return 收到 arrive、watch 收到 timeout 時，必須轉到別的狀態。flee 至少須能透過 timeout 或 lose_target 其中一個事件轉到別的狀態。校驗只證明路徑存在，場景仍須實際送出事件。

範例從巡邏開始。聽到聲音後停下觀察，逾時就繼續巡邏。若看見目標則追逐，失去目標後回到巡邏。若將 alert 的 see_target 改成 missing，校驗會指出 `behavior.states.alert.on.see_target`。

## 範例邊界

測試物種借用既有 minion_kobold_sentinel 的 ID 與 2.65 公尺高度。它的掉落、血量與行為均為示意，沒有登錄正式物種。模型來源、授權及路徑沿用索引。新增模型另循共用資產流程（1K WebP、Meshopt、上限 3 MB）。

本工具只查索引與適用樓層。模型與物種的美術相容性、素材授權及數值平衡須人工確認。未檢查 GLB 內容、道具是否已登錄或未傳入的其他檔案，也未實作感知、計時、移動或戰鬥。
