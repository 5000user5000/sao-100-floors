# RFC-0003：於 `validate_floors.py` 引入 `progression-curve.yaml` 數值曲線漸進式校驗

- **提案人**：`@Complexcattt-1105`
- **狀態**：Draft（意見徵求中）
- **關聯模組**：`scripts/validate_floors.py`、`systems/progression-curve.yaml`、`ROADMAP.md`（Phase 1）

## 1. 背景與修改原因（Motivation）
隨著 1～100 層的共創加速，各幕（Act 1–10）的樓層檔案快速增加。雖然 `systems/progression-curve.yaml` 已明確定義每一幕的玩家等級區間（`player_level_range`）、Boss 血條數（`boss_hp_bars`）與建議攻略人數（`recommended_raid_size`），但目前的 `validate_floors.py` 僅檢查格式與基本欄位存在性，尚未與該數值曲線連動。

若缺乏自動化比對，前線低層可能無意間出現高幕等級或過高血條的 Boss，導致跨層體驗與鍛造階梯失衡；同時這也對應 `ROADMAP.md` Phase 1 尚未完成的「建立自動化一致性檢驗腳本（檢查樓層數值曲線…）」。

## 2. 建議方案（Proposal）
為了兼顧數值把關與**不阻擋既有樓層／進行中 PR**，建議採「漸進式、非阻斷」兩階段導入：

1. **預設僅輸出 Warning（不回傳 Exit Code 1）**：
   - `validate_floors.py` 以零依賴方式讀取 `systems/progression-curve.yaml`，比對各層 `README.md` 的 `recommended_level` 與 `boss.md` 的 `hp_bars`、`recommended_raid_size`。
   - 若超出該幕區間，僅在終端機與 CI log 印出 `[WARN]` 提示作者與審核者參考，**不使 CI 失敗**。
2. **提供 `--strict-progression` 參數**：
   - 供作者本地測試或未來社群共識成熟後，選擇性開啟嚴格錯誤模式。
3. **既有樓層豁免機制**：
   - 若已合併的歷史樓層因劇情需要刻意打破曲線，可比照 `LEGACY_KEEPER_CAPS` 設計顯式豁免清單（或在 frontmatter 標註原因）。

## 3. 影響評估（Impact & Compatibility）
- **對現有建造者**：CI 不會因既有或進行中的樓層數值微調而突然變紅燈。
- **對維護者**：Review PR 時能一眼從 log 看出數值是否偏離 `progression-curve.yaml`，大幅降低人工對照成本。
