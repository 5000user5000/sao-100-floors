---
floor: 1
audio_pack_id: "audio-floor-001"
composer_or_curator: "community-starter"
license: "CC-BY-SA-4.0"
ai_assisted: true
---

# 🎵 第 1 層音樂與聲景規格（Floor 1 Audio Spec）

> 本檔案定義第 1 層原創配樂的風格藍圖。歡迎音樂創作者提交原創 MIDI / OGG 連結或改進編曲方案！

## 1. 主城主題曲《陽光下的石板街》（Town of Beginnings — Day）
- **情緒關鍵詞**：懷舊、溫柔的希望、中世紀市集微風、略帶一絲未知的不安
- **BPM / 拍號 / 調性**：98 BPM · 3/4 拍 · D 大調
- **核心配器**：古典吉他分解和弦、愛爾蘭長笛主旋律、小提琴高音呼應、低音大提琴長音
- **AI / 編曲參考 Prompt**：`Original medieval fantasy town theme, nylon acoustic guitar arpeggios, warm Celtic flute melody, gentle strings, bright hopeful daylight with subtle bittersweet nostalgia, seamless loop, 98 BPM, 3/4 time`

## 2. 翡翠草原野外主題《鋼鐵穹頂下的風》（Emerald Plains）
- **情緒關鍵詞**：開闊、奔跑感、冒險啟程
- **BPM / 拍號 / 調性**：118 BPM · 4/4 拍 · G 大調
- **動態變奏**：靠近外環雲崖望見鋼鐵骨架時，加入空靈的豎琴泛音與金屬風鈴聲。

## 3. 迷宮塔與 Boss 戰《最初的試煉》（Illfang Encounter）
- **迷宮探索**：72 BPM，極簡低音大提琴震音 + 遠處火把劈啪聲與空洞石壁回聲。
- **Boss Phase 1**：140 BPM · D 小調，快速弦樂八分音符驅動 + 戰鼓重拍。
- **Boss Phase 2（拔出野太刀轉折）**：驟停 1 秒接銳利金屬拔刀聲，隨後轉升 E 小調、加入銅管齊奏與莊嚴拉丁風格無詞合唱，把生死一線的緊張感推至頂點。

---

## 4. 已壓縮並實裝於第 1 層實機世界的音軌與淡入淡出對接

四首實機壓縮音軌（44.1 kHz 立體聲 **Ogg Vorbis**、已修剪尾端靜音並預留 `-1.0 dB` 峰值餘裕與 `40 ms` 防爆音起頭）統一收錄於 [`docs/demos/floor-001/audio/`](../../docs/demos/floor-001/audio/)，並透過共用跨層控制器 [`docs/shared/audio/bgm-player.js`](../../docs/shared/audio/bgm-player.js)（`BgmCrossfader`）接管淡入／淡出：

| 曲目 ID | 壓縮檔路徑（相對倉庫根目錄） | 時長 / 體積 | 對應原始素材 | 遊戲內觸發與淡入淡出時序 |
| :--- | :--- | :---: | :--- | :--- |
| `town` | `docs/demos/floor-001/audio/floor-001-town-beginnings.ogg` | `169.1 s` / `1.59 MB` | `进入游戏在城镇内` | `LINK START` 降臨轉移門廣場時由 `startAmbience()` **淡入 `2200 ms`**；從城外走回南門內安全區（`zone === 'town' \| 'palace'`）**交叉淡入 `1800 ms`／淡出 `1400 ms`**，並立即結束戰鬥曲。 |
| `plains` | `docs/demos/floor-001/audio/floor-001-emerald-plains.ogg` | `170.0 s` / `1.58 MB` | `出了城镇范围` | 踏出起點之鎮南門（`z > 27.5` -> `zone === 'plains'`）進入翡翠草原或迷宮門前時，**淡入 `1800 ms`／同時將城鎮曲淡出 `1400 ms`**。 |
| `combat` | `docs/demos/floor-001/audio/floor-001-field-combat.ogg` | `172.0 s` / `1.67 MB` | `打怪音效` | 在城外（`zone === 'plains'`）施放劍技 `1/2/3` 或呼叫 `audio.enterCombat()` 時，**淡入 `900 ms`／前曲淡出 `1100 ms`**；戰鬥停止 `18 s` 無動作或返抵城內後平滑淡回探索曲（`1800 ms`）。 |
| `boss` | `docs/demos/floor-001/audio/floor-001-boss-illfang.ogg` | `64.1 s` / `0.85 MB` | `打boss音效` | 於 `boss.html` 點擊「推開青銅巨門」（`startFight()`）自 `0:00` **淡入 `1200 ms`**；Boss 二階段 `setPhase(2)` 於 `1200 ms` 內拉升音量倍率（`0.86 -> 1.08`）；Boss 擊破或陣亡 `stopBgm()` **淡出 `1200 ms`** 讓位給多邊形碎裂與勝利和弦。 |

