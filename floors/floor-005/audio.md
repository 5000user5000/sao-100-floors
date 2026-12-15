---
floor: 5
audio_pack_id: "audio-floor-005"
composer_or_curator: "@Dawnowo1101"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "AI 協助整理配器、BPM、調性與可復現作曲 Prompt，經層主審校；本輪尚無音檔"
---

# 🎵 第 5 層音樂與聲景規格（Audio & Music Spec）

> ⚠️ 全部為**原創規格**：不使用任何官方商業原聲帶或無授權音檔。本輪僅提交規格與可復現 Prompt，**未附音檔**；後續音檔請以原創 OGG／WAV／MIDI 補上，單檔建議 ≤ 4 MB。
> 設計原則：整層聲音要讓玩家聽出「無菌／濕潤」的對比，以及菌毯週期（退縮→蔓延→盛放→噴孢）的情緒起伏。

## 1. 主城主題曲（Town Theme）：〈無菌圈的靜音〉

- **情緒關鍵詞**：乾燥、安靜、略帶警戒的溫暖；像在手術室旁喝一杯熱麥茶。
- **BPM / 拍號 / 調性**：72 BPM · 4/4 · D 多利安（Dorian）
- **主奏樂器**：木笛（低音 alto flute 風格）、輕擊的木魚與刮片、低音大提琴撥奏、毛氈鎚擊的音磚（glockenspiel 弱奏）
- **混音**：偏乾（無混響），強調近距離細節；圈內停止任何高頻刺耳音；圈外過熏蒸門時切到濕潤版本（加入低頻水滴與混響）
- **結構與循環點**：0:00–2:08 無縫循環；0:00–0:16 僅有呼吸般的長音與氈毯腳步
- **AI / 編曲參考 Prompt**：`Dry, hushed medieval-fantasy town theme, alto flute and felted glockenspiel, pizzicato double bass, soft wood-block pulse, no reverb, intimate and slightly cautious, loopable, 72 BPM, 4/4, D dorian`

## 2. 野外與迷宮氛圍（Field & Labyrinth）

- **螢光菌毯外環（日／夜變奏）**
  - 白天：72–80 BPM，木管與豎琴撥奏、輕微打擊；菌毯發光弱，音樂乾淨輕巧
  - 夜晚：長弦樂音墊 + 水滴式音磚 + 緩慢低頻脈動，營造冷藍燈海感；採集點加入輕微的『啵啵』音效層
- **菌毯週期聯動**
  - 退縮期：稀疏、旋律線清晰
  - 蔓延期：加入第二層持續低音，節奏逐漸密集
  - 盛放期：高頻弦樂震音 + 木琴快速音型，焦慮感上升
  - 噴孢期：近乎無旋律，只有寬頻噪音（模擬孢子霧）、低頻共鳴與壓縮的呼吸聲
- **孢子霧迷宮**：無旋律；低頻脈動 + 遠處的長音（巨大肺葉感）+ 看不見的豆莢爆裂聲；音場刻意狹窄、方向感模糊
- **遺物挖掘場**：深度越深，整體音高越低；D1 輕快鎬聲節奏、D2 加入金屬回音、D3 加入遠處低沉的石磨聲、D4 靜到只剩自己的呼吸與鋼梁的細微金屬共鳴
- **迷宮塔**：石室回音 + 滴水聲；越接近 Boss 房，長音越明顯

## 3. 守層 Boss 戰配樂（Boss Battle）：〈呼吸廳〉

- **整體設計**：配樂的節奏與 Boss 的 12 秒呼吸週期同步——吸氣時音樂向內收（音量與頻寬壓縮），吐息時向外擴（弦樂與銅管漲開）。
- **Phase 1（100%～60%）**：96 BPM · 6/8 · E 小調；低音大鼓 + 大提琴切分，木管上行長音模擬吸氣。每 12 秒一個大呼吸小節。
- **Phase 2（60%～25%）**：108 BPM；加入合唱母音（Ah／Oo）與銅管短音階；雙重吐息時鼓點暫停半拍。
- **Phase 3（25%～0%）**：132 BPM · 4/4 · E 弗里吉安；壓縮感強烈，高頻弦樂顫音、定音鼓密集；絕望吐息前 2 秒全樂團靜音只剩低頻長音，然後爆發。
- **勝利 Jingle**：5 秒，木管與弦樂以主城主題動機重現，帶著濕氣散去的乾淨尾音。
- **AI / 編曲參考 Prompt**：`Dark fantasy boss battle, rhythm synchronized to a 12-second breathing cycle, low taiko and cellos, contracting then expanding orchestral swells, wordless choir, E minor to E phrygian, 96 to 132 BPM, no vocals with lyrics`

## 4. 登出石碑聲景與系統音（Logout Monolith & System Sounds）

- **按下按鈕與安全登出**：一聲短促、輕快的木製『咔』+ 系統公告式的三音提示（約 0.8 秒，原創音色，不模仿任何商業 UI 音），隨後接一段溫和淡出的安全登出收尾和弦（約 1.5 秒，帶玩家回到 LINK START 標題）。
- **稱號獲得**：三音上行，木琴與音磚輕快收尾，約 1.2 秒。
- **安全登出／休息圈**：進入半徑 12 公尺時背景音樂淡入『茶爐與紙頁翻動』的暖色聲景，離開時淡出。

## 5. 無障礙與音量建議

- 噴孢期與 Boss P3 的寬頻噪音需提供降噪選項（音量 -6 dB）。
- 所有搞笑系統訊息配音（若未來配音）必須避開尖銳高頻，維持圈內「安靜」的設定。
- 不得出現以現實歌曲或網路流行音效為梗的片段。
