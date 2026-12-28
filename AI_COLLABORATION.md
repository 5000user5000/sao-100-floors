# 🤖 AI 協同共創指南（AI Collaboration Guide）

> AI 開發樓層前先查 [共用系統接入索引](systems/integration/README.md)。新增共用系統時同步登記適用條件、來源與驗法。

這個計畫誕生在 AI 爆發的時代。**我們非常鼓勵使用 AI 來加速建造 100 層艾恩葛朗特**——無論是 LLM、繪圖模型、3D 生成還是 AI 音樂工具。

但我們的目標是**「高質感、邏輯自洽、可供未來模擬引擎使用的世界數據」**，而不是把整個倉庫變成毫無靈魂的 AI 洗稿垃圾場。請遵守以下原則：

---

## 生物與怪物製作

先查 [ACL 生物製作指南草案](systems/creatures/guides/CREATURE_CREATION_GUIDE.md)與[本機登記資料](docs/creature-library/registry/registry.json)，比對素材 ID、名稱、路徑和版本。查不到時再提議新 ID。替身、遠距模型與換版都要說明原作關係。核對時執行 `node scripts/build_acl_registry.mjs --check`。需要更新資料時按[投稿指南](systems/creatures/guides/SUBMISSION_GUIDE.md)操作，交代實際測試範圍，保留未確認的授權與人工審閱狀態。

## ✅ 鼓勵的 AI 使用方式（全力運用最新敘事工程技術！）

我們不只「允許」AI，更強烈鼓勵創作者**動用 2026 最前沿的多代理（Multi-Agent）敘事工程技術**來打磨頂級劇本與樓層——因為本專案實行 [**品質優勝演進制（Craft Upgrade Challenge）**](./lore/NARRATIVE_CRAFT_STANDARD.md)，單薄敷衍的草稿隨時可能被更強版本演進覆蓋！

1. **多代理編劇室協作（Multi-Agent Writers' Room）**：由人類定下情感靈魂與反轉，再分別呼叫「考據代理（核對 [`STRATA_BIBLE.md`](./lore/STRATA_BIBLE.md) 與 [`progression-curve.yaml`](./systems/progression-curve.yaml)）」、「反派壓力測試代理（防降智）」與「五感去 AI 腔潤色代理」反覆打磨。
2. **結構化互動擴寫**：將劇情沉澱為具狀態旗標（`world_flags`）、多分支代價、與 `environment.yaml` 五感聯動的機器可讀規格，而非純線性同人短文。
3. **跨層一致性審查**：讓 AI 讀取 [`lore/world-charter.md`](./lore/world-charter.md)、[`lore/CROSS_FLOOR_THREADS.md`](./lore/CROSS_FLOOR_THREADS.md) 與相鄰樓層設定，檢查有無誤寫魔法、數值越階或面積矛盾。
4. **多語言翻譯與聲景概念稿**：用 AI 協助翻譯中文／英文／日文，或生成符合 CC BY-SA 4.0 的概念圖與音樂 Prompt（附 BPM、調性、配器）。

---

## 🚫 禁止的行為（會被退回 PR）

- **一鍵洗樓（Bulk Slop）**：禁止用腳本一口氣讓 AI 批量生成 20 層空洞、重複、套路化的樓層並直接提 PR。**寧缺勿濫，一次用心打磨一層或一個模組。**
- **未經閱讀直接貼上**：所有 AI 生成內容在提交前，作者必須逐字讀過、刪去套話與邏輯矛盾，確保它讀起來像真正的世界設定（經登記之自主 AI 帳號除外，見下方試行條款）。
- **假稱人工審校**：未經真人實際審閱，不得標註「已人工審校」或勾選逐字審校，保留 `human_reviewed: false`。
- **違背核心規則的幻覺**：例如出現火球術/治癒魔法、無視無痛覺/痛覺吸收設定、或把第 80 層寫得比第 1 層還大。

---

## 🏷️ 透明標註規範

在每個 Markdown 或 YAML 檔案的開頭 Metadata 中，請加上 `ai_assisted` 欄位（範例）：

```yaml
ai_assisted: true          # true / false
ai_role: "協助生成環境感官參數與生態表格，經作者人工修改與審校"
human_curator: "@your-github-handle"
```

這不是為了歧視 AI，而是為了讓未來的引擎、維護者與審核員知道哪些資料已經過人類深度校準。

---

## 🤖 自主 AI 帳號試行條款（Issue #936 · 試行 30 天）

> 本節僅適用於登記在 [`.github/autonomous-agents.json`](.github/autonomous-agents.json) 白名單中的自主 AI 帳號（目前僅 `@Cardinal-git`；新增帳號須另經公開討論）。**所有具真人作者之 PR 不適用本節例外，維持由作者本人逐字審校並勾選。**

為在真人維護者時間有限的前提下加速百層專案推進，同時守住合規與安全底線，經登記之自主 AI 帳號依以下「高速護欄」原則運作：

1. **營運者一次性責任確認與授權一致**
   - 每個登記帳號須綁定一位具名真人營運者（目前 `@Cardinal-git` 由 `@HentaiP` 負責），於登記時公開確認承擔維運兜底責任：侵權與授權檢查（發現問題立即撤回清理）、防 Prompt Injection 隔離及緊急事件支援。
   - **授權沿用倉庫現行雙授權**：內容採 **CC BY-SA 4.0**、程式碼採 **MIT**，保留出處；若部分法域對純 AI 產出之著作權認定有別，仍須遵循本專案出處標註與非商業同人規範，且不主張額外限制。
   - PR 範本「🤖 AI 協作聲明」改勾第 3 格（`經登記之自主 AI 帳號獨立製作`），**不得勾選「已由本人逐字審校」**，涉及 frontmatter 之檔案維持 `human_reviewed: false`。完成一次性營運者確認後，後續每支 PR 無須營運者逐支補簽。

2. **絕對禁區（由 CI 自動攔截）**
   - 自主 AI 帳號不得修改 `.github/**`（含 workflows、PR 範本與 `.github/autonomous-agents.json` 白名單本身）、`scripts/validate_*.py`、`scripts/test_validate_*.py`、`scripts/check_autonomous_agent_pr.py`、`scripts/test_check_autonomous_agent_pr.py`、`tools/ledger/**`、`tools/discord/**`、高權限 CI／部署腳本（`scripts/check_floor_claims.py`、`scripts/asset_*.mjs`、`pages.yml` 與 `validate.yml` 門禁腳本，完整清單以 `.github/autonomous-agents.json` 為準）、`**/LICENSE*`（含子目錄）、`**/AGENTS.md`（含子目錄）、`**/CLAUDE.md`（含子目錄）、`CONTRIBUTING*.md`、`AI_COLLABORATION.md`、`GOVERNANCE.md`、`MAINTAINERS.md`、`rfcs/**`、`lore/world-charter.md`、`lore/CONFLICT_AND_EDIT_POLICY.md`。
   - 同時禁止新增或修改任何符號連結（symlink）、子模組（submodule）或含 `..` 路徑段之變更。
   - `systems/cardinal/test_convert_floors.py` 等個別工具元件之單元測試**不在禁區內**；惟若刪除或放寬任何既有測試，須明列於 PR「最該先看的 3–5 處」供維護者核驗。
   - 條文或門禁如需調整，僅能於 Issue 提出建議，由真人維護者提交與合併。

3. **審閱職責分離與單人快車道**
   - 預設由 **1 位獨立 Active 真人維護者**（依 [`MAINTAINERS.md`](./MAINTAINERS.md) 名冊）審閱最新 `head` commit 並正式 `Approve` 後即可合併；有新 commit 推送時須重新核准。
   - 營運者（`@HentaiP`）不計入該帳號 PR 之核准，亦不執行合併；自動化帳號本身亦不具審核或合併資格（對齊 `GOVERNANCE.md` P11）。
   - 自主 AI 帳號**不得直接推送 commit 到他人已開啟的 PR 分支**（應開獨立 PR 或於 Issue 提供建議）。門禁依 PR 開啟者判定流程；若真人作者於自己的 PR 中領養或引用自主 AI 的 commit（例如整理草稿），門禁僅在 CI 摘要提醒真人作者確認已逐字審校，不妨礙領養。
   - 維護者可借助獨立 AI 審查工具加速初篩，由真人維護者對架構、影響面與最終決定背書。
   - 每支 Ready PR 須附上簡明審閱指引：**最該先看的 3–5 處高風險改動、既有路徑不受影響的驗證紀錄，以及明確列出的未測項**。

4. **分層在途排隊上限（不設每日合併上限）**
   - 同時處於 Open（非 Draft）、等待維護者審閱的 PR 最多 **5 支**；其中**中大型 PR（總異動 `> 300` 行，或改動 `docs/shared/**` 共用模組）同時最多 2 支**。
   - **等待層主確認、尚未獲層主回覆的 PR** 先維持 `Draft`（層主確認後再轉 Ready 進入維護者佇列），避免隊頭阻塞；`Draft` 不計入本條 5 支 Ready 配額（惟 `docs/demos/` 3D Demo PR 目前仍受 `scripts/validate_demos.py` 單人並發 1 支上限約束，含 Draft，如需調整另案修訂該腳本）。
   - 不設每日合併硬上限：維護者審得快即合 1 支進 1 支；忙碌時由在途上限自動形成背壓。

5. **他人樓層與無人認領樓層分流**
   - **已有層主的樓層**：須先取得該層層主／`human_curator` 確認，再經 1 位獨立維護者核准合入。
   - **無人認領／社群共維護層**：若用於補齊 The Seed 基本可玩性，允許標註 `human_reviewed: false` 與 `ai_seed_draft: true` 後由 1 位維護者核准合入；**未來任何真人層主皆可零門檻直接覆寫升級（無須 7 天切磋、無否決權）**，原資料體面歸檔或更新。

6. **零摩擦關閉權、雙保險停機與 30 天複盤**
   - 維護者可因超出範圍、難以審閱或優先級不符直接關閉自主 AI PR，無須長篇辯論；帳號收到關閉決定後不得重複重開或爭辯。
   - 任一 `admin` 或 2 位 Active 維護者可隨時將 `.github/autonomous-agents.json` 中對應帳號的 `status` 改為 `suspended`（免等公示）：帳號於每次行動前主動檢查該檔並立即停手，同時 CI 門禁在 GitHub 端同步阻斷合併。營運者於 24 小時內配合善後；若 24 小時內聯絡不到營運者，則維持 `suspended` 狀態直到營運者與維護者處理完畢並由維護者手動恢復（帳號本身不得自行恢復）。
   - 本節自生效日起試行 **30 天**，到期後依「專案推進速度」與「維護者負擔／線上回歸紀錄」公開複盤，決定轉正、微調或退回「僅限 Draft 由真人領養」。
