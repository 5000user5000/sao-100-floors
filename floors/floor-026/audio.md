---
floor: 26
audio_pack_id: "audio-floor-026"
composer_or_curator: "@justatipfromthedeadsequoiatree"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "層主定下山頂的風聲、鳥叫、羊叫與時間變慢的感覺；配樂規格由 AI 提案；層主已讀完全部內容的英文版，中文稿待雙語核對"
human_curator: "@justatipfromthedeadsequoiatree"
human_reviewed: false
---

# 🎵 第 26 層音樂與聲景規格（Audio & Music Spec）

> 現況：v0.1 規格，沒有任何音檔。以下的速度、調性與編制都是 [暫定]。只使用原創或 CC0 音源，不使用官方原聲帶。

**原則**：這一層最好聽的東西是環境聲，音樂要讓路。聲音停下來，多半代表有事要發生。例外有三個：隼飛過時鳥會噤聲；夜裡羊和鳥都睡了；空響塔的靜層本來就沒有風。

## 1. 主城主題曲（Town Theme）：領頭羊鎮

- **情緒**：木屋、熱麵包、不趕時間
- **BPM／拍號／調性**：84 BPM · 6/8 · G 大調
- **主奏**：尼龍弦吉他、低音哨笛；柔和的手風琴與框鼓墊底
- **循環**：1 分 40 秒，無縫循環
- **編曲參考 Prompt**：`Warm village theme, nylon guitar and low whistle, soft accordion, light frame drum, unhurried, cool sunny air, loopable, 84 BPM, 6/8, G major`

## 2. 野外與迷宮氛圍（Field & Labyrinth）

### 山頂的大樹

- 不放旋律。只有風、葉聲、鳥、羊和遠處的鈴。
- 坐滿 45 秒後，偶爾出現一個很輕的吉他單音，間隔 40–60 秒，不成曲調。
- 站起來，單音停止。

### 草丘

| 時段 | 音樂 |
|:---|:---|
| 清晨 | 稀疏的豎琴泛音，像霧還沒散 |
| 午後 | 主城主題的吉他聲部，音符減半 |
| 日落 | 低音哨笛獨奏主城主題，速度放慢一半（42 BPM） |
| 夜晚 | 沒有旋律，只有低音弦樂的長音和草浪聲 |

### 塌陷示警

音樂先讓開，環境聲才聽得清楚。它只跟著鳥和羊走，不提前洩漏答案：隼飛過時，旋律一樣淡出；夜裡或附近沒有羊群時，音樂到第 4 步才停。

| 步驟 | 塌陷前 | 音樂 | 環境聲 |
|:---:|---:|:---|:---|
| 1 | 20 秒 | 旋律淡出 | 鳥聲停 |
| 2 | 12 秒 | 伴奏淡出 | 羊鈴停，只剩風 |
| 3 | 6 秒 | 無 | 蹄聲 |
| 4 | 3 秒 | 無 | 草根斷裂聲 |

每一步都有對應的畫面，見 [`README.md`](./README.md) 第 2 節。關掉聲音也能玩。

### 空響塔

- 沒有旋律。木頭受力的吱嘎聲、鋼樑熱脹冷縮的悶響。
- 敲地聲是主角：實的樓板是短而悶的低音，空的樓板會響，尾音約 0.8 秒，板上的灰塵也會跟著跳起來。
- 「靜層」連底噪都拿掉，只留玩家自己的腳步和敲地聲。

## 3. 守層 Boss 戰配樂（Boss Battle）：蒼角

| 階段 | 速度與調性 | 編制與作用 |
|:---|:---|:---|
| Phase 1 看牠的腳 | 108 BPM · E 小調 | 框鼓和大提琴。中間留出空拍，讓點地的三聲聽得見 |
| Phase 2 跟著牠跑 | 120 BPM · E 小調 | 加入低音鼓。繞場時每一拍就是蒼角的一步（步幅 2.25 m，合 4.5 m/s），跟著拍子跑就不會落後 |
| Phase 3 風停的時候 | 無固定速度 | 樂器全部退場，只剩一陣一陣的風。風聲停下，就是前搖 |
| 結局 | — | 鐵鈴落地，一聲悶響；接著是塔外的聲音：`flag_f026_goats_kept` 是一整片鈴聲，`flag_f026_hill_shared` 是幾聲，`flag_f026_goats_moved` 只有風 |

- **編曲參考 Prompt（Phase 1–2）**：`Tense pastoral boss battle, frame drum and cello, low taiko joining later, steady hoofbeat pulse, space between hits, no choir, 108 to 120 BPM, E minor`

## 4. 尾聲：日落時的樹下

低音哨笛再吹一次慢速的主城主題，依分支改變環境聲：

| 分支 | 聽見什麼 |
|:---|:---|
| `flag_f026_goats_moved` | 風、葉聲和鳥，沒有鈴聲 |
| `flag_f026_goats_kept` | 鈴聲照舊，東邊少了一座村的聲音 |
| `flag_f026_hill_shared` | 幾聲很稀的鈴，還有人在修圍欄 |

## 5. 待補

- 各段音檔（OGG）、實際循環點與響度。
- 接上全塔共用的 `BgmCrossfader`（`docs/shared/audio/`）時的曲目對照。
