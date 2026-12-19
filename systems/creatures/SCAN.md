---
ai_assisted: true
ai_role: "Codex 製作本機盤點工具、測試與說明"
human_reviewed: false
---

# ACL 本機盤點與同步

使用 Node 22 以上及 Git，在有完整工作檔案的儲存庫執行。只需本機資料。未修改 CI、未上傳檔案。第一次先執行唯讀檢查。

```sh
node scripts/acl_scan.mjs
node scripts/acl_scan.mjs --base=origin/main --json
node scripts/acl_scan.mjs --check
node --test scripts/acl_scan.test.mjs
```

## 如何判讀

- 預設以 HEAD 比對工作目錄，包含尚未加入 Git 的 GLB。已提交的分支改用 `--base=origin/main`，先確認本機參照的版本正確。摘要各列前五項，`--json` 印出完整結果。
- `changes` 的 `delta` 為新增、修改、刪除或 null。改名呈現為刪除與新增。`drift` 另比對登記表 SHA-256，已提交的檔案仍能發現未同步的摘要。稀疏簽出時缺少的檔案也會顯示為刪除，須先查 Git 樹。
- `models` 含檔案大小、摘要、三角面、材質、關節、內嵌動作、貼圖數及必要擴充。以 GLB 2 的 JSON 區塊為依據，每份網格計一次，未解碼外部資源或量測實機效能。`invalid` 列出標頭或中繼資料讀取失敗的檔案，不涵蓋完整 glTF 規格。
- `unregistered` 是未被 ACL 引用的所有 GLB，包含道具、NPC 與場景，需逐件判斷。`duplicates` 只列完全相同的內容，不能排除不同壓縮或低模版本的關聯。另看 `relatedCandidates`，去除 low、high、near、far、LOD 數字和 v 版號等後綴後比對檔名，跨目錄同名也可能誤判，僅供人工核對。
- `candidates` 只以命名與幾何關鍵字篩選 `docs/demos`、`docs/shared`、`floors` 下的 JS、TS 與 HTML 等來源。檢查 `hits` 的函式或變數以及更新邏輯。`references` 列出同檔既有資產，不能證明命中的每個造型已收錄。範圍不含隱藏目錄、符號連結、依賴及常見打包輸出。非典型命名、跨檔拆分可能漏列。工具不執行樓層程式。
- `missingCredit` 和 `missingLicense` 列出未知作者與授權條款。欄位已填仍須核對來源和人工許可。重複、待分類及權利缺件均僅提示。
- `--check` 遇 GLB 解析錯誤、已登記 GLB 漂移、登記重建不一致、網站模型清單或圖鑑與原稿不同時回傳 1。一般盤點完成回傳 0。引數、Git、讀寫或同步失敗回傳 2。

## 確認後同步

先依[登記說明](registry/README.md)修改來源、補上檔案加入紀錄和必要證據。未確認的候選先留待審。請在獨立工作副本確認生成檔無需保留的手動修改，再執行下列指令。

```sh
node scripts/acl_scan.mjs --sync
node scripts/acl_scan.mjs --check
node --test scripts/acl_registry.test.mjs docs/creature-library/check.test.mjs
git diff -- docs/creature-library/catalog docs/creature-library/registry
```

`--sync` 依序呼叫網站同步及資產登記產生器，更新 `catalog/models.json`、`catalog/monsters.md` 與 `registry/registry.json`。產生器報錯時還原執行前的三份內容，中途強制終止不保證還原。工具不會自行採納候選、變更原模型、核准授權或升級驗收狀態。
