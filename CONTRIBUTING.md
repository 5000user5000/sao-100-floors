# 🤝 貢獻指南（Contributing Guide）

歡迎加入 **SAO 100 Floors**！無論你是寫劇本的、畫地圖的、設計 Boss 機制的、寫音樂的、懂 AI Prompt 工程的，還是單純熱愛艾恩葛朗特、想為某一層添磚加瓦的玩家，這裡都有你的位置。

*English contributors are also warmly welcome! You can submit PRs in English or bilingual format.*

---

## 🧭 四種參與方式

### 1. 認領一個樓層（成為層主 / Floor Keeper）
1. 打開 [`floors/INDEX.md`](./floors/INDEX.md)，找到狀態為 `⬜ 待認領` 的樓層。
2. 到 GitHub Issues 點擊 **New Issue → 🏰 認領樓層（Claim a Floor）**，寫下你想建設的主題構想。
3. 複製 [`templates/`](./templates/) 中的模板，在 `floors/floor-XXX/` 下建立該層資料夾（可參考 [`floors/floor-001/`](./floors/floor-001/)）。
4. 樓層建設不必一次寫完！可以先提交 **v0.1 骨架（主題 + 地圖概覽 + Boss 概念）**，後續由你與其他玩家一起迭代。

### 2. 貢獻單一模組（零門檻微貢獻）
不想管一整層也沒關係！你可以只做你最擅長的事：
- 給某層寫一個支線任務或隱藏事件
- 設計一名有血有肉的 NPC（例如 37 層的古怪武器鑑定師）
- 設計一套劍技動作拆解與前後搖數值
- 幫某層補完 `environment.yaml`（氣溫、風速、氣味、地面材質觸感、聲景）
- 寫一首城鎮或迷宮的原創配樂 / 編曲規格

### 3. 修改開發計畫或世界觀憲章（RFC）
覺得現有架構不夠好？
- 在 [`rfcs/`](./rfcs/) 複製 [`rfcs/0000-template.md`](./rfcs/0000-template.md)，提出你的改革方案並發起 PR。
- 社群討論達成共識後，我們就會把你的方案寫進 [`ROADMAP.md`](./ROADMAP.md) 或核心規範！

### 4. 協助工具、校驗與多語言翻譯
- 改進 [`scripts/validate_floors.py`](./scripts/validate_floors.py) 或開發視覺化工具（例如自動生成 100 層進度圖、地圖關係圖）。
- 將中文設定翻譯成英文 / 日文，讓更多海外玩家參與。

---

## ✅ 提交 Pull Request 前的檢查清單

1. **命名規範**：
   - 樓層資料夾統一使用三位數編號：`floors/floor-001/` ～ `floors/floor-100/`。
   - 檔名使用小寫英文與連字號（kebab-case），例如 `boss.md`、`environment.yaml`、`quest-midnight-bell.md`。
2. **結構化優先**：
   - 盡量保留模板中的 YAML Frontmatter 或結構化欄位，讓未來程式與 AI 引擎能夠直接讀取。
3. **世界觀自洽**：
   - 遵循艾恩葛朗特核心前提（例如：**無魔法系統**、以劍技與物理技巧為主；每層空間直徑隨樓層升高逐步縮小；尊重原著已確立的重大錨點）。
4. **版權乾淨**：
   - 嚴禁上傳官方遊戲解包資源、動畫截圖、商業音樂檔或未獲授權的他人作品。
5. **AI 協作標註**：
   - 若使用了 AI 工具輔助創作，請在檔案頭部或 PR 中如實標註，並完成人工審校（詳見 [`AI_COLLABORATION.md`](./AI_COLLABORATION.md)）。
6. **執行校驗腳本**：
   ```bash
   python scripts/validate_floors.py
   ```

---

## 🌱 社群行為準則

- 尊重每一份創意的熱情，評論請對事不對人，提供建設性建議。
- 這是百人乃至萬人接力的長跑，寧可先有一份「簡短但扎實」的 PR，也不要追求一步到位而永遠不提交。
- 當兩個人的同人設定發生衝突時，優先透過 Issue 友好協商融合（艾恩葛朗特每層都很大，往往能同時容納多個城鎮、支線與傳說！）。
