# SAO 100 Floors — 刀劍神域 100 層開源共創計畫

> **「必須是真的飛上去的鋼鐵之城。」**
> 在真正的全感官潛行與環境模擬硬體誕生之前，全球玩家與 AI 協作建造艾恩葛朗特 100 層的完整世界觀、劇本、角色、Boss 機制、無魔法劍技、空間地圖、全感官環境規格（`environment.yaml`）與原創音樂藍圖。

- 官方網站（繁體中文）：https://waterdolphinkiller.github.io/sao-100-floors/
- 英文版網站（English）：https://waterdolphinkiller.github.io/sao-100-floors/en/
- 日文版網站（日本語）：https://waterdolphinkiller.github.io/sao-100-floors/ja/
- [ACL 生物素材庫](./creature-library/)（圖鑑、預覽與跨樓層試接）
- GitHub 開源倉庫：https://github.com/waterdolphinkiller/sao-100-floors
- 解耦底層引擎（The Seed）：https://github.com/waterdolphinkiller/the-seed
- 開源協議：世界觀與創作內容採用 **CC BY-SA 4.0**，工具程式碼採用 **MIT License**。

## 目前開發進度

- **已建檔樓層資料夾**：62 / 100 層
- **瀏覽器免安裝實機可玩**：28 座（26 座 Three.js WebGL／WebGPU 3D 世界與原型＋2 座資料驅動 2D 原型）
- **跨層共用資源**：61 款共用 3D 模型（含 40 款跨層全彩／動畫擴充 PBR 模型）、71 動作 Kirito Avatar v2.0.0、Sky Lab 共用天空、共用選單與雙指觸控 HUD。

## 八大開源世界模組

1. 劇本與任務（Stories & Quests）
2. 人物與 AI NPC 人格卡（Characters & AI NPCs）
3. Boss 階段機制與怪物生態鏈（Bosses & Ecosystems）
4. 無魔法劍技與生活技能（Sword & Life Skills）
5. 樓層空間拓撲與建築（Spatial Maps）
6. 全感官物理環境規格（Sensory `environment.yaml`）
7. 原創配樂與聲景藍圖（Music & Soundscapes）
8. The Seed 引擎與共用 3D 資產實驗室（`shared/models/`, `shared/avatar/`, `demos/sky-lab/`）

## 四級設定修改與衝突裁決規則

- **Tier 1（無痛優化）**：錯字、排版、翻譯，維護者可直接合併並 `@原作者`。
- **Tier 2（相容擴寫）**：支線、新商店、跨層 NPC 串門，`@原作者` 審查（7 天靜默防卡死）。
- **Tier 3（實質改寫）**：預設尊重原作者否決權，並提供 `rumors/` 酒館傳聞平行收錄出口。
- **Tier 4（憲章與路線圖大改）**：於 `rfcs/` 公開討論 72 小時達成社群共識。
