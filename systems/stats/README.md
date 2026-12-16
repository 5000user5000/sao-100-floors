# 角色數值與體能系統：資料（草案 v0.1）

規格見 RFC [`rfcs/XXXX-character-stats-and-stamina.md`](../../rfcs/XXXX-character-stats-and-stamina.md)，討論在 Issue [#315](https://github.com/waterdolphinkiller/sao-100-floors/issues/315)。程式在 [`docs/shared/stats/`](../../docs/shared/stats/README.md)。

| 檔案 | 內容 |
|---|---|
| `stats-rules.yaml` | 全塔共用常數表。**唯一要手動編輯的檔案** |
| `stats.schema.json` | JSON Schema（draft 2020-12）。頂層驗證常數表；`$defs` 另外提供 `item_stats`（物品 frontmatter 選填欄位）、`character_stats`、`derived_stats`、`status_effect`、`save_extension` |
| `requirements.txt` | 建置與測試用的 Python 套件（與 `systems/creatures/` 相同版本） |

改完 YAML 後，在儲存庫根目錄執行：

```sh
python -m pip install -r systems/stats/requirements.txt
python scripts/build_stats_rules.py
```

它會先用 schema 驗證，再產生 `docs/shared/stats/stats-rules.json`。CI 用 `--check` 確認兩者同步。
