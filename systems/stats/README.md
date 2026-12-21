# 角色數值與體能系統：資料（草案 v0.2）

規格見 RFC [`rfcs/0010-character-stats-and-stamina.md`](../../rfcs/0010-character-stats-and-stamina.md)，討論在 Issue [#315](https://github.com/waterdolphinkiller/sao-100-floors/issues/315)。程式在 [`docs/shared/stats/`](../../docs/shared/stats/README.md)。

| 檔案 | 內容 |
|---|---|
| `stats-rules.yaml` | 全塔共用常數表（含選填的 `base_speed` 基準移動速度）。**唯一要手動編輯的檔案** |
| `stats.schema.json` | JSON Schema（draft 2020-12）。頂層驗證常數表；`$defs` 另外提供 `item_stats`（物品 frontmatter 選填欄位）、`character_stats`、`derived_stats`、`status_effect`、`save_extension` |
| `requirements.txt` | 建置與測試用的 Python 套件（與 `systems/creatures/` 相同版本） |

改完 YAML 後，在儲存庫根目錄執行：

```sh
python -m pip install -r systems/stats/requirements.txt
python scripts/build_stats_rules.py
```

它會先用 schema 驗證，再產生 `docs/shared/stats/stats-rules.json`。CI 用 `--check` 確認兩者同步。

## 物品欄位檢查（只發警告）

```sh
python scripts/validate_item_stats.py            # 印出警告，一律回傳 0，不會擋 PR
python scripts/validate_item_stats.py --strict   # 有警告就回傳 1（本機自查用）
```

用 `stats.schema.json` 的 `$defs/item_stats` 檢查 `floors/*/items/*.md` 的 frontmatter。警告代碼：`S001` 不符合 schema、`S002` 素材／消耗品／工具的 `durability_max` 寫成 0 或 1（照字面是「一碰就壞」，建議不寫或改用 `indestructible: true`；`indestructible` 只管耐久，能不能賣、丟、合成由 `key_item: true`／`key_items[]` 決定）、`S003` 裝備沒有 `durability_max`、`S004` 舊欄位名稱（`weight`、`durability`、`weapon_type`）、`S005` 非裝備卻有 `enhance_slots`。一檔多件的目錄式檔案會略過。要不要改由各層層主決定。

English: [README.en.md](README.en.md)
