# Cardinal System · Discord 通知

[開啟工作流](https://github.com/waterdolphinkiller/sao-100-floors/actions/workflows/discord.yml) · [新增 Actions Secret](https://github.com/waterdolphinkiller/sao-100-floors/settings/secrets/actions/new) · [認領標籤](https://github.com/waterdolphinkiller/sao-100-floors/labels)

由 GitHub Actions 產生繁中通知卡片。不需要安裝 Bot、提供個人 Token 或部署伺服器。可只啟用一個頻道。

## 第一次設定

1. 在 Discord 目標文字頻道點齒輪 → 整合（Integrations）→ Webhooks → 新增 Webhook。確認頻道、設定名稱、儲存並複製 Webhook URL。需要管理 Webhook 的權限。
2. 在本倉庫 Settings → Secrets and variables → Actions → New repository secret，依下表填寫 Name。Secret 欄貼上 Discord 原始網址（`https://discord.com/api/webhooks/…/…`），**不要加 `/github`**。網址可用來發文，請勿貼在 Issue、聊天或程式碼中。外洩時刪除該 Webhook，重建並更新 Secret。
3. 開啟上方工作流 → Run workflow → 選 `main`、`mode = test`、`channel = demo`（依實際選擇）→ Run workflow。指定頻道應收到一張連線測試卡。選 `all` 會對每個已設的 Secret 各發一張測試卡。測試也會為首次使用的頻道建立基準。
4. 之後自動同步。`preview` 只讀取資料和顯示候選筆數，不傳送、不驗證網址、不改基準。`sync` 會傳送基準之後尚未通知的項目。首次同步或快取被清除時只建立基準，避免補發歷史。

| channel | Repository secret 名稱 | 建議文字頻道 | 推送條件 |
| --- | --- | --- | --- |
| `claims` | `DISCORD_CLAIMS_WEBHOOK` | 🗺️ 樓層認領與組隊 | 新認領、維護者核准、重新開放 |
| `review` | `DISCORD_REVIEW_WEBHOOK` | 💻 開發心得與 PR 審核 | 正式 PR 待審、建立滿 48 小時仍未見他人審核、衝突、驗證失敗或需人工處理 |
| `monument` | `DISCORD_MONUMENT_WEBHOOK` | 🏛️ 生命之碑動態 | 新建造者與玩家卡、首次取得稱號、首次進入建設階段 |
| `demo` | `DISCORD_DEMO_WEBHOOK` | 📸 3D 實機與截圖展示 | 已部署的可玩樓層新增或檔案更新，附試玩連結 |
| `assets` | `DISCORD_ASSETS_WEBHOOK` | 💻 3D 技術與資產交流 | 共用模型、角色動畫或音訊資產有變更；或 Hugging Face 資產倉出現尚未寫入 README「樓層索引」的樓層目錄 |
| `seed` | `DISCORD_SEED_WEBHOOK` | 🌱 the-seed 引擎區 | The Seed 正式 Release 或主線 feat、fix、perf、refactor、BREAKING CHANGE |
| `weekly` | `DISCORD_WEEKLY_WEBHOOK` | 🏛️ 生命之碑動態或排行榜 | 每週日 21:00（UTC+8）起彙整本週一至公開快照的合併 PR 數與四榜領先者，週一補送 |

週報可與生命之碑共用同一個 URL，分別存為兩個 Secret。停用某一類時刪除相應 Secret。沒有預設轉發頻道，也不會向官方公告或社群媒體轉發。此流程使用 Discord 原生 JSON，**不用在 GitHub Settings → Webhooks 再建立連線**。

## 維護者操作

- 使用既有 Floor Claim 表單，保留 `floor-claim`。正式核准時加 `claim-approved`，重新開放時移除核准標籤並加 `claim-released`。兩者並存時以重新開放為準。關閉、留言或通過自動檢查本身都不代表核准。新一輪認領請另開 Issue。
- 認領事件、PR 驗證申請或完成、Pages 部署成功會觸發同步。每小時第 13、43 分再檢查，另設週日 21:00 排程。GitHub 可能延遲排程。只讀取最新狀態，兩次同步之間已消失的短暫狀態可能不會通知。
- PR 只看目標為 main 的開放非草稿，採用目前提交對應的最近驗證。取最近 100 次 PR 驗證、每個 PR 最近 30 筆審核、最近更新 100 張認領單、引擎最近 30 筆提交與 20 筆發行。相同 PR 同一狀態只提示一次，後續請直接查看 GitHub。
- 實機依最近成功的 Pages 版本及公開樓層資料判定，忽略 Markdown。共用素材追蹤 `docs/shared/{models,avatar,audio}` 內的模型、音訊和貼圖，按目錄合併。週報沿用 [公開帳本](https://waterdolphinkiller.github.io/sao-100-floors/leaderboard/) 的實得分，並列最多列出五人，未另外計分。
- Actions Cache 每類保留最近 4,000 個通知識別碼，不存 Webhook 或 Token。部分失敗會繼續其他頻道，並儲存成功進度。傳送後若執行被強制中止或快取寫入失敗，重跑可能重複。快取被清除後可用 `test` 重新確認。
- 查看工作流內「Read public records and route messages」。若出現 HTTP 401、403、404，檢查 Webhook 是否仍有效、屬於正確頻道且有發送權限。429 會短暫等待再試。測試成功後若沒有新事件，頻道保持安靜屬正常。

## 驗證

在倉庫根目錄使用 Node.js 22 或以上執行 `node --test tools/discord/*.test.mjs`。工作流的 `preview` 可驗證即時資料來源。工作流只讀 main 上的工具，不執行 Fork 或 PR 程式碼，不下載其產物。GitHub Token 只傳給 GitHub API。Discord 訊息停用所有提及。
