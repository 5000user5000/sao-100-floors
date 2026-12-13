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

## 2. 🪪 專屬「SAO 玩家狀態卡（SVG）」—— 可貼到你的 GitHub 主頁！

任何合併過 PR 的玩家，都可以透過 `scripts/generate_player_cards.py` 自動生成一張 **NerveGear 風格動態視覺狀態卡（SVG）**，直接複製下方 Markdown 貼到**你自己的 GitHub Profile README** 裡展示：

```markdown
[![SAO 100 Floors Player Card](https://raw.githubusercontent.com/waterdolphinkiller/sao-100-floors/main/docs/cards/你的GitHub帳號.svg)](https://github.com/waterdolphinkiller/sao-100-floors)
```

範例預覽：

![Founder Player Card](./cards/waterdolphinkiller.svg)

---

## 3. 🔥 四大社群互動回饋循環

1. **🏰 100 層艾恩葛朗特即時點亮塔圖**：每次 PR 合併點亮一個新樓層，專案的互動塔圖網頁（GitHub Pages）就會真的亮起那一層的燈，點擊即可看到層主署名、Boss 血條與五感參數。
2. **⚡ SAO 系統公告機器人（System Notice Bot）**：開啟 Issue、提交 PR 或 PR 合併瞬間，GitHub Action 會自動發出 NerveGear 風格系統播報與歡迎指引。
3. **🗣️ 托爾巴納攻略組圓桌會議（Discussions 投票）**：定期在 [GitHub Discussions](https://github.com/waterdolphinkiller/sao-100-floors/discussions) 發起樓層生態投票、Boss 機制共創徵集——不會寫 Git PR 的玩家也能用投票和留言直接決定艾恩葛朗特的樣貌！
4. **🔗 跨層 NPC 串門接力**：鼓勵不同樓層的層主互埋伏筆與連續任務，並在 PR 裡 `@鄰層層主` 聯動討論（規則見 [`lore/CONFLICT_AND_EDIT_POLICY.md`](../lore/CONFLICT_AND_EDIT_POLICY.md)）。
