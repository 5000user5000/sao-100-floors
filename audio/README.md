# 🎵 全服音樂、音效與聲景總庫（Audio & Soundscape）

聲音是讓「鋼鐵之城」活起來的第二隻眼睛。本專案將全部音訊資產嚴格分為 **三大層級**：

1. **[`audio/sfx/`](./sfx/README.md) — 全服通用音效（SFX）**：NerveGear UI 滑動／點擊音、劍技發光預備音、金屬彈反、結晶碎裂、不同材質腳步聲、多邊形死亡碎裂音。
2. **[`audio/bgm/`](./bgm/README.md) — 全塔通用主題曲（Global BGM）**：Link Start 登入主題、轉移門、黑鐵宮鐘聲與大廳、Boss 擊破結算、公會據點等跨層曲目。
3. **`floors/floor-XXX/audio.md` — 單層專屬配樂與環境聲景**：每層獨有的城鎮、野外、迷宮與守層 Boss 戰編曲藍圖。

---

## 📦 允許提交的音訊資產形式與體積紅線

- **編曲規格書 + DAW / AI 復現 Prompt**（Markdown，直接放倉庫）
- **開源樂譜與 MIDI 檔案**（`.mid` / `.musicxml`，體積極小，CC BY-SA 4.0）
- **原創輕量 Demo 音訊**：單檔建議 ≤ **2 MB（OGG Vorbis / Opus）**；無損 WAV / 大型音軌包請託管於 Internet Archive / HuggingFace / GitHub Releases，並在對應目錄以清單連結登記。
- **跨層即時音訊資產＆淡入淡出播放器**：已實裝於 [`docs/demos/floor-001/audio/`](../docs/demos/floor-001/audio/) 的第 1 層 4 首立體聲 Ogg Vorbis 曲目（`town` / `plains` / `combat` / `boss`）與共用交叉淡化模組 [`docs/shared/audio/bgm-player.js`](../docs/shared/audio/bgm-player.js) 可由第 2～100 層透過相對路徑直接複用，詳細範例見 [`audio/bgm/README.md`](./bgm/README.md) 與 [`docs/shared/audio/README.md`](../docs/shared/audio/README.md)。

> ⚠️ **版權紅線**：嚴禁上傳任何官方動畫、遊戲的原聲帶（OST）、拆包音效或未獲授權的商業翻唱檔案。
