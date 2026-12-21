---
floor: 69
audio_pack_id: "audio-floor-069"
composer_or_curator: "@luckystar7810"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "Claude 依層主 #739 的「冰冷、孤獨」方向草擬編曲規格與 Prompt，待層主審校"
human_reviewed: false
---

# 🎵 第 069 層音樂與聲景規格（Audio & Music Spec）

> ⚠️ 嚴禁上傳官方商業原聲帶（OST）或無授權音檔。本檔目前只有**樂理編曲規格**與**可復現的作曲 Prompt**，原創音檔於後續版本補上。
>
> 天空、天氣與基礎音樂播放沿用全塔共用模組（見 [Discussion #340](https://github.com/waterdolphinkiller/sao-100-floors/discussions/340)），本層不另寫音樂引擎。

## 0. 全層動機（Leitmotif）

- **「凪的旋律」**：一段只有 8 小節、音域很窄的簡單旋律，像是有人隨口哼的歌。它會以不同形式貫穿全層：主城是八音盒，野外是被風吹響的鐵鍊音高，直到終章在通往第 70 層的大門前，才第一次完整演奏。
- **音色原則**：以金屬打擊（鐵鍊、鐘片、八音盒）與低音弦樂為主，少用銅管，不用合唱，讓整層聽起來空曠而冷。

## 1. 主城主題曲（Town Theme：鍊錨鎮）

- **情緒關鍵詞**：冷、安靜、有一點點暖意，像一間快要打烊的酒館
- **BPM / 拍號 / 調性**：72 BPM · 3/4 拍 · E 小調
- **主奏樂器**：八音盒主奏「凪的旋律」、大提琴長音鋪底、遠處鐵鍊輕響當作節拍
- **結構與循環點（Loop）**：0:00–2:00 無縫循環；夜間版拿掉大提琴，只剩八音盒與風聲
- **AI / 編曲參考 Prompt**：`Cold and lonely fantasy frontier town theme, solo music box melody, sustained low cello, distant soft metallic chain chimes as rhythm, sparse and quiet, a little warmth like a tavern about to close, loopable, 72 BPM, 3/4 time, E minor`

## 2. 野外與迷宮氛圍（Field & Labyrinth）

- **鍊鳴冰原（野外）**：
  - 白天：幾乎沒有旋律，只有風聲與鐵鍊互撞的隨機音高；這些音高刻意取自「凪的旋律」的音階，讓玩家聽久了會隱約覺得熟悉。
  - 暴風雪：加入低頻弦樂的持續長音與冰層碎裂聲，壓迫感上升。
  - 四柱決鬥場：每根柱子有自己的主奏音色（刀柱尺八、槍柱低音提琴撥弦、劍柱鋼琴、斧柱定音鼓），決鬥開始時才加入。
- **敗兵殿（迷宮）**：無旋律的低頻脈動，加上冰晶牆內兵器的金屬共鳴。越往上層，共鳴裡越常混進「凪的旋律」的片段，但每次都不完整。

## 3. 守層 Boss 戰配樂（四柱守層遺響）

四場 Boss 戰共用同一套結構，主奏樂器依柱子而換：

| Boss | 主奏 | 調性 | 色彩 |
| :--- | :--- | :--- | :--- |
| 刀之遺響・陽炎 | 尺八 | D 小調 | 留白多、出手快，像居合前的靜止 |
| 槍之遺響・千里 | 低音提琴撥弦 | G 小調 | 沉穩、帶一點溫柔的搖擺 |
| 劍之遺響・灰燕 | 鋼琴 | A 小調 | 樸素、反覆，像一直用同一把劍 |
| 斧之遺響・巖 | 定音鼓 | C 小調 | 沉重、話少，鼓點代替旋律 |

- **Phase 1**：幾乎沒有配樂，只有該柱主奏樂器的零星單音與兵器震動聲。Boss 的說話聲是這段的主角，配樂不可蓋過人聲。（64 BPM）
- **停滯姿態（對話中）**：所有打擊樂停止，只留一個八音盒音符反覆。
- **Phase 2**：加入緊湊的弦樂切分與金屬打擊，主奏樂器開始演奏該 Boss 自己的短動機。（132 BPM）
- **Phase 3・對話路線**：戰鬥音樂淡出，主奏樂器把 Boss 的短動機完整演奏一次，最後一個音落在同主音大調。
- **Phase 3・碾壓路線**：全編制金屬打擊與弦樂齊奏，Boss 的短動機被打碎成不協和的片段，結尾直接切斷。
- **AI / 編曲參考 Prompt（Phase 1）**：`Near-silent boss intro on a frozen pillar top, sparse single notes of shakuhachi over a low sustained string drone, metallic vibration of frozen weapons, leaves space for spoken dialogue, cold and lonely, 64 BPM, D minor`

## 4. 終章：門前

- 四把冰鑰插進大門後，所有配樂停止，只剩風聲與鐵鍊聲。
- **解開冰封結局**：「凪的旋律」第一次由完整的八音盒加大提琴演奏到結尾，最後一個音落在 E 大調。中段依序疊入四名遺響的主奏樂器（尺八、低音提琴、鋼琴、定音鼓）各一句。
- **冰封延續結局**：只有八音盒演奏前四小節，然後停在半途。
- **AI / 編曲參考 Prompt（解開冰封結局）**：`Bittersweet farewell, music box and solo cello playing a simple 8-bar folk-like melody in full for the first time, shakuhachi, pizzicato double bass, piano and timpani each join for one phrase, slow, cold reverb of an ice hall, ending gently resolving from E minor to E major, 60 BPM`
