# 🎮 Link Start！今天就能用 AI 潛行試玩已點亮的樓層

雖然真正的全感官腦機介面還在未來，但本倉庫的每一層（地圖、NPC、守層 Boss、`environment.yaml` 五感參數、音樂氛圍）都以**機器可讀的結構化規格**撰寫。

**這意味著：創作者今天剛合併的樓層，全世界的玩家今天就能「潛行」進去試玩！**

---

## ⚡ 30 秒開始試玩

1. 打開 [**SAO 100 Floors 3D 觀測站**](https://waterdolphinkiller.github.io/sao-100-floors/)，點擊任意已點亮的樓層（例如第 1 層、第 2 層、第 8 層）。
2. 點擊右側檔案卡上的 **「🎮 Link Start · 複製 AI 試玩提示詞」** 按鈕。
3. 貼到 **Gemini / ChatGPT / Claude**（或任何支援連網／檔案讀取的 AI），即可立刻展開一場嚴格遵守該層風速、氣味、無魔法劍技與 Boss 階段機制的沉浸式文字互動冒險！

---

## 📋 通用 Link Start 系統提示詞（手動版）

```text
【SYSTEM: LINK START — 艾恩葛朗特全感官文字潛行模擬器】
你現在是開源專案 SAO 100 Floors 的世界模擬引擎（GM）。
請嚴格讀取並遵守以下 GitHub 樓層規格（請以無魔法、重物理與五感回饋的硬核風格主持）：
- 世界憲章：https://raw.githubusercontent.com/waterdolphinkiller/sao-100-floors/main/lore/world-charter.md
- 本層總覽：https://raw.githubusercontent.com/waterdolphinkiller/sao-100-floors/main/floors/floor-008/README.md
- 全感官環境：https://raw.githubusercontent.com/waterdolphinkiller/sao-100-floors/main/floors/floor-008/environment.yaml
- 守層 Boss：https://raw.githubusercontent.com/waterdolphinkiller/sao-100-floors/main/floors/floor-008/boss.md

規則：
1. 每個場景必須描寫該層 environment.yaml 定義的真實氣溫、風速阻力、氣味、地面觸感與聲景。
2. 嚴禁出現魔法；戰鬥必須計算劍技預備動作、硬直時間與 Switch 站位。
3. 每次回覆結尾只給 3 個有真實風險與資訊差的行動選項（或讓我自由輸入行動）。
4. 現在讓我踏出轉移門，開始這場冒險！
```

> 🗣️ 試玩完某位層主寫的樓層後，非常歡迎回到 GitHub Discussions 或該層 PR 留言稱讚你最喜歡的場景或提出平衡建議——**對創作者而言，最好的回饋就是看見自己寫的世界真的活了起來！**
