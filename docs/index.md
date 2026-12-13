# SAO 100 Floors — 刀劍神域 100 層開源共創計畫

> **「必須是真的飛上去的鋼鐵之城。」**
> 在真正的全感官潛行與環境模擬硬體誕生之前，全球玩家與 AI 協作建造艾恩葛朗特 100 層的完整世界觀、劇本、角色、Boss 機制、無魔法劍技、空間地圖、全感官環境規格（`environment.yaml`）與原創音樂藍圖。

- 官方網站（3D 觀測站與百層圖譜）：https://waterdolphinkiller.github.io/sao-100-floors/
- GitHub 開源倉庫：https://github.com/waterdolphinkiller/sao-100-floors
- 開源協議：世界觀與創作內容採用 **CC BY-SA 4.0**，工具程式碼採用 **MIT License**。

## 為什麼不把 `index.html` 做成網頁小遊戲？

本專案的核心理念是將「世界規格與感官數據」與「渲染及硬體載體」解耦。`index.html` 的定位是**艾恩葛朗特 3D 建築觀測站與百層共創入口**，而不是簡陋的網頁打怪遊戲；待未來 3D/XR 與全感官環境模擬引擎成熟時，所有標準化檔案可直接被任何引擎載入。

## 七大開源世界模組

1. 劇本與任務（Stories & Quests）
2. 人物與 AI NPC 人格卡（Characters & AI NPCs）
3. Boss 階段機制與怪物生態鏈（Bosses & Ecosystems）
4. 無魔法劍技與生活技能（Sword & Life Skills）
5. 樓層空間拓撲與建築（Spatial Maps）
6. 全感官物理環境規格（Sensory `environment.yaml`）
7. 原創配樂與聲景藍圖（Music & Soundscapes）

## 四級設定修改與衝突裁決規則

- **Tier 1（無痛優化）**：錯字、排版、翻譯，維護者可直接合併並 `@原作者`。
- **Tier 2（相容擴寫）**：支線、新商店、跨層 NPC 串門，`@原作者` 審查（7 天靜默防卡死）。
- **Tier 3（實質改寫）**：預設尊重原作者否決權，並提供 `rumors/` 酒館傳聞平行收錄出口。
- **Tier 4（憲章與路線圖大改）**：於 `rfcs/` 公開討論 72 小時達成社群共識。
