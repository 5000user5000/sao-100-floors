# 🏅 榮譽體系、個人狀態卡與社群互動指南（Rewards & Community Loop）

這是一個完全非營利的開源同人計畫——我們沒有金錢獎金，但我們要把 **艾恩葛朗特最具儀式感的榮譽、冠名權與視覺回饋**，送給每一位添磚加瓦的玩家！

---

## 1. 🎖️ 象徵性榮譽與限定稱號

| 徽章 / 稱號 | 解鎖條件 | 專屬特權 |
| :--- | :--- | :--- |
| **⚔️ 封測者（Beater）** | 本倉庫前 50 名成功合併 PR 的早期拓荒者 | 永久限定絕版稱號，寫入黑鐵宮名錄與個人狀態卡 |
| **🏰 層主（Floor Keeper）** | 認領並主導建成 1～100 層中任意一層 | 該層永久冠名權 + **可將自己的原創角色設為該層主城的常駐 NPC** |
| **🏆 LA 終結者（Last Attack Bonus）** | 提交讓某樓層從建設中正式變為 `🟢 已完工` 的最後一個關鍵 PR | 致敬 SAO 尾刀機制！登上黑鐵宮 LA 榮譽牆，全層唯一 |
| **📜 世界建築師（World Architect）** | 在 `rfcs/` 提出改進方案並獲社群共識合併 | 列入專案治理顧問名錄，參與重大方向討論 |
| **🎵 吟遊詩人（Bard of Aincrad）** | 貢獻原創城鎮／迷宮／Boss 配樂、MIDI 或完整聲景規格 | 作品直接掛載至互動塔圖網頁與各層音訊頁署名 |
| **🔨 傳說鍛造師（Master Smith）** | 貢獻劍技／生活技能體系、校驗腳本、AI 工具或網頁互動功能 | 技術核心貢獻者專屬徽章 |

---

## 2. 🪪 四階稀有度「SAO 玩家狀態卡（SVG）」—— 自動進階升級！

任何合併過 PR 的玩家，系統都會在 PR 合併後 **30 秒內全自動生成** 對應稀有度的 **NerveGear 狀態卡（SVG）** 並直接推送到你的 PR 評論區！卡片會隨著你的貢獻自動原地進階升級：

| 卡面稀有度 | 視覺外觀 | 獲得條件 |
| :--- | :--- | :--- |
| **👑 創世建築師尊享卡（Founder）** | 曜石黑鐵 × 雙層香檳真金雕花框 × 紅玉深緋徽印 × 浮游城暗紋 | 計畫創始人專屬（全服唯一） |
| **🏆 LA 終結者鎏金卡（Gold Tier）** | 暗金鍛造雙線框 × 鎏金星芒徽章與金色進度條 | 拿下任意樓層 `🟢 已完工` 的最後一擊（Last Attack Bonus） |
| **🏰 開拓層主星銀青卡（Silver-Cyan）** | 星穹深藍 × 銀青金屬角標框 × 專屬樓層徽章（`F002 KEEPER`） | 認領並建出任意樓層的層主 |
| **⚔️ 前線拓荒鍛鐵卡（Iron Tier）** | 冷峻鍛鐵銀灰框（未來認領樓層或拿下 LA 後**自動進階換卡面**！） | 合併首個 PR（劇本、翻譯、Boss、配樂或程式碼皆可） |

直接複製下方 Markdown 貼到**你自己的 GitHub Profile README** 裡展示：

```markdown
[![SAO 100 Floors Player Card](https://waterdolphinkiller.github.io/sao-100-floors/cards/你的GitHub帳號.svg)](https://waterdolphinkiller.github.io/sao-100-floors/)
```

範例預覽：

![Founder Player Card](./cards/waterdolphinkiller.svg)

---

## 3. 🔥 四大社群互動回饋循環

1. **🏰 100 層艾恩葛朗特即時點亮塔圖**：每次 PR 合併點亮一個新樓層，專案的互動塔圖網頁（GitHub Pages）就會真的亮起那一層的燈，點擊即可看到層主署名、Boss 血條與五感參數。
2. **⚡ SAO 系統公告機器人（System Notice Bot）**：開啟 Issue、提交 PR 或 PR 合併瞬間，GitHub Action 會自動發出 NerveGear 風格系統播報與歡迎指引。
3. **🗣️ 托爾巴納攻略組圓桌會議（Discussions 投票）**：定期在 [GitHub Discussions](https://github.com/waterdolphinkiller/sao-100-floors/discussions) 發起樓層生態投票、Boss 機制共創徵集——不會寫 Git PR 的玩家也能用投票和留言直接決定艾恩葛朗特的樣貌！
4. **🔗 跨層 NPC 串門接力**：鼓勵不同樓層的層主互埋伏筆與連續任務，並在 PR 裡 `@鄰層層主` 聯動討論（規則見 [`lore/CONFLICT_AND_EDIT_POLICY.md`](../lore/CONFLICT_AND_EDIT_POLICY.md)）。
