---
ai_assisted: true
ai_role: "Codex 協助整理資產證據、分級、來源與檢查"
human_reviewed: false
---

# ACL 資產登記草案

[機讀清單](../../../docs/creature-library/registry/registry.json)按一份資產實作登記。主模型與遠距版共用一筆，樓層程式按造型或配置分組，芽角兔試接包單獨登記。物種仍依[正式資料草案](../README.md)校驗。不得把此處的資產 ID 直接當成有效的物種 model_id。

## 從專案根目錄操作

使用 Node 22 以上版本。核對時只執行後兩行，不須網路或 Git 歷史。

```sh
node docs/creature-library/sync.mjs
node scripts/build_acl_registry.mjs
node scripts/build_acl_registry.mjs --check
node --test scripts/acl_registry.test.mjs
```

1. 先修改既有共用清單或 [GLB 盤點器](../../../docs/creature-library/inventory.mjs)、[樓層程式來源](../../../docs/creature-library/procedural.mjs)。不要直接編輯生成的 JSON。
2. 新增主檔路徑時，在 [provenance.mjs](provenance.mjs) 登記這條路徑首次加入的提交與該提交的 Git 作者。完整歷史可用 `git log --diff-filter=A --format='%H %an' -- docs/相對路徑` 核對最早一筆。若為淺複製，先用主倉檔案歷史核對新增事件，避免把截斷點當成新增提交。新檔尚未提交時先提交原檔，再登記。不要把提交者或層主直接當作原作者。
3. 核對個別署名、程式驅動與授權來源，在[產生器](../../../scripts/build_acl_registry.mjs)對應表補充證據，執行以上四行並審查差異。若要新增另一款試接包，須先擴充產生器的試接包讀取與測試。
4. 新增正式物種仍須按照既有物種規格提交獨立資料並通過 `python3 scripts/validate_creatures.py`。本登記表不新增正式物種、不變更既有 schema 或網站上架狀態。

## 欄位與證據

- `asset_id` 為本登記表唯一識別碼，來源 ID 的連字號轉底線。芽角兔使用 `f032_bud_hare`。改名需另行處理舊 ID，碰撞時停止。原始網站鍵保留在 `catalog_id`。
- `source_version` 是各來源路徑與 SHA-256 配對清單的 JSON 摘要。文字統一 LF，GLB 使用原始位元組，包含遠距版或試接包檔案。多個程式角色可能共用整份來源檔，所以摘要不作為身分。它不涵蓋未列入的間接依賴。正式版號未知時 `release_version` 為 null。
- `species_ref` 只記有證據的圖鑑引用，無對應時保留 null。試接包引用不代表該物種已完成正式登記。
- `sources` 與 `credit_source` 相對於 docs。程式卡保留錨點與行號。`file_addition` 記錄路徑加入歷史，`submission` 補錄已核對的投稿，`author` 僅收錄明確署名。`license` 和 `license_note` 保留來源說法，未知為 null，授權審查獨立處理。
- `origin_floor` 是來源層，`applicable_floors` 限已宣告範圍，`trial_floors` 是試接工具支援層，`used_by_floors` 需另有實際採用證據。空陣列只表示尚未登記證據。共用清單未載明來源層時保留 null。

GLB 來源的 `glb` 欄逐檔記錄主檔或遠距版、摘要、位元組、三角面、材質數、圖片格式、必要擴充、關節數與動作。三角面依每份網格的 primitive 計一次，不含場景重複實例。實機負載和貼圖尺寸仍需另測。

## 開發等級

| 等級 | 判斷依據 |
| --- | --- |
| L0 | 僅有設計，保留於[圖鑑](../../../docs/creature-library/catalog/entries.json)，本表不重複收錄 |
| L1 | 有 GLB 網格，尚未確認動作 |
| L2 | 有內嵌動作或可定位的程式動作 |
| L3 | 找到互動、感知或戰鬥程式 |
| L4 | 需另行提交單層實機驗收 |
| L5 | 需跨層驗收與授權核可 |

`level` 是目前能定位的最高證據，不能推定所有前序能力都已完成。通用替身保留 null。主檔的關節、動畫、行為與驗收欄位分開，`capabilities` 中 null 表示未知，空動畫清單只表示該 GLB 沒有內嵌片段。尚無核可資料來源，產生器不授予 L4 或 L5。驗收布林值 false 表示本表未確認。整體仍待人工審閱。

## 來源與版本稽核（0.2.0）

每筆的 `review` 分列署名依據、尚缺證據與核對方法。先查 `file_addition` 指向的提交，再按 `submission.pr` 回查主倉的公開投稿。這份快照追溯主檔所在路徑首次加入時的投稿，該檔後來新增的角色可能來自別次提交。未找到對應 PR 時保留 null。新增來源時在 [provenance.mjs](provenance.mjs) 的 submissions 以提交前八碼登記 PR 編號、投稿帳號與範本雙授權欄的勾選狀態。未見明確勾選時填 false。

- `dual_license_checked` 僅代表該投稿範本明確勾選專案雙授權。即使該欄為 true，仍須核對每件素材的創作人、第三方例外及再散布條件。程式碼參照倉庫 [LICENSE](../../../LICENSE) 第 2 節，不因此推論匯出網格或貼圖的權利。
- `lod` 依共用清單記錄主檔與遠距版。`rig_layout` 將每個 skin 的關節名稱和最近上層關節索引依序做摘要，僅供辨認相同配置，不檢查綁定矩陣、縮放或動作相容。沒有佐證時不推定不同物種共用骨架。
- `revision` 對照 [#495](https://github.com/waterdolphinkiller/sao-100-floors/pull/495)（`db5a7420`，已併入主倉）的六個修訂檔及來源提交。`matches` 表示兩個檔案的位元摘要均與該修訂相同，本身不推論 PR 是否合併。改版後依據公開提交重新核對並更新 [evidence.mjs](evidence.mjs)。
- `floor032_proxies` 讀第 032 層 Cloudrise 的 species 及地表、地下棲地 JSON，稽核 ID、中文名稱及圖鑑版本。代理的 `rig_label` 只記原始分派標籤，與 GLB 關節無關。`related_assets` 以既有物種引用對照，不新增管理筆數或驗收狀態。
