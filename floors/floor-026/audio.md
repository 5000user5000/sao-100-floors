---
floor: 26
audio_pack_id: "audio-floor-026"
composer_or_curator: "@justatipfromthedeadsequoiatree"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "層主定下山頂的風聲、鳥叫、羊叫與時間變慢的感覺，從三段試聽稿選出主旋律，並聽過七首成品後認可；配樂規格、作曲與演奏程式由 AI 完成；層主已讀完全部內容的英文版，中文稿待雙語核對"
human_curator: "@justatipfromthedeadsequoiatree"
human_reviewed: false
---

# 🎵 第 26 層音樂與聲景規格（Audio & Music Spec）

> 現況：七首原創配樂已經完成，檔案見第 5 節。環境音效還沒做，列在第 7 節。只使用原創或 CC0 音源，不使用官方原聲帶。

**原則**：這一層最好聽的東西是環境聲，音樂要讓路。聲音停下來，多半代表有事要發生。例外有三個：隼飛過時鳥會噤聲；夜裡羊和鳥都睡了；空響塔的靜層本來就沒有風。

**主旋律**：除了沒有旋律的夜晚，全層的音樂都從同一段旋律變化而來，叫〈從山頂望出去〉（The View）。開頭從音階的第 2 個音跳到第 6 個音，對應第 26 層：先往上跳一個開闊的五度，再慢慢落下來，像坐在山頂望出去，視線一路落回谷底。

## 1. 主城主題曲（Town Theme）：領頭羊鎮〈從山頂望出去〉

- **情緒**：木屋、熱麵包、不趕時間
- **BPM／拍號／調性**：84 BPM（一拍是附點四分音符）· 6/8 · G 大調
- **主奏**：低音哨笛、尼龍弦吉他；柔和的手風琴與框鼓墊底
- **段落**：哨笛先吹主旋律。中段換成吉他，把同一段旋律上下顛倒，像從樹根往上看，再交還給哨笛。接著哨笛和吉他隔著山丘一問一答，最後兩支哨笛合奏
- **鼓**：輕輕兩下，再重重一下，是山羊先試地面、才踩實的步子
- **循環**：1 分 43 秒，無縫循環
- **編曲參考 Prompt**：`Warm village theme, nylon guitar and low whistle, soft accordion, light frame drum, unhurried, cool sunny air, loopable, 84 BPM, 6/8, G major`

## 2. 野外與迷宮氛圍（Field & Labyrinth）

### 山頂的大樹

- 不放旋律。只有風、葉聲、鳥、羊和遠處的鈴。
- 坐滿 45 秒後，偶爾出現一個很輕的吉他單音，間隔 40–60 秒，不成曲調。
- 站起來，單音停止。

### 草丘

| 時段 | 曲名 | 音樂 |
|:---|:---|:---|
| 清晨 | 〈霧還沒散〉 | 稀疏的豎琴泛音。主旋律拆成零散的幾個音，像霧裡的輪廓 |
| 午後 | 〈長長的午後〉 | 主城主題的吉他聲部，音符減半，偶爾輕輕帶到主旋律 |
| 日落 | 〈回村的路〉 | 低音哨笛獨奏主旋律，速度放慢一半（42 BPM） |
| 夜晚 | 〈一盞燈〉 | 沒有旋律，只有低音弦樂的長音和草浪聲 |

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
| Phase 1 看牠的腳 | 108 BPM · E 小調 | 框鼓和大提琴。每四小節的最後一小節，第一拍之後全部安靜，讓點地的三聲聽得見 |
| Phase 2 跟著牠跑 | 120 BPM · E 小調 | 加入低音鼓，每拍敲一下。繞場時每一拍就是蒼角的一步（步幅 2.25 m，合 4.5 m/s），跟著拍子跑就不會落後 |
| Phase 3 風停的時候 | 無固定速度 | 樂器全部退場，只剩一陣一陣的風。風聲停下，就是前搖 |
| 結局 | — | 鐵鈴落地，一聲悶響；接著是塔外的聲音：`flag_f026_goats_kept` 是一整片鈴聲，`flag_f026_hill_shared` 是幾聲，`flag_f026_goats_moved` 只有風 |

- **主旋律的變化**：鎮上的曲子和蒼角的曲子是同一段旋律。換成 E 小調以後，開頭那個開闊的五度變成了不安的減五度。
- **編曲參考 Prompt（Phase 1–2）**：`Tense pastoral boss battle, frame drum and cello, low taiko joining later, steady hoofbeat pulse, space between hits, no choir, 108 to 120 BPM, E minor`

## 4. 尾聲：日落時的樹下

低音哨笛再吹一次慢速的主旋律，用的是〈回村的路〉，只播一次，不循環。環境聲依分支改變：

| 分支 | 聽見什麼 |
|:---|:---|
| `flag_f026_goats_moved` | 風、葉聲和鳥，沒有鈴聲 |
| `flag_f026_goats_kept` | 鈴聲照舊，東邊少了一座村的聲音 |
| `flag_f026_hill_shared` | 幾聲很稀的鈴，還有人在修圍欄 |

## 5. 音檔

每首都有 OGG 音檔和 MIDI 樂譜，放在 [`audio/`](./audio/)。

| 曲名 | 用在哪裡 | 長度 | 響度 | 檔案 |
|:---|:---|---:|---:|:---|
| 〈從山頂望出去〉（The View） | 領頭羊鎮 | 1:43 | −18 LUFS | [OGG](./audio/01-the-view-town.ogg)・[MIDI](./audio/01-the-view-town.mid) |
| 〈霧還沒散〉（Before the Mist Lifts） | 草丘，清晨 | 1:05 | −20 LUFS | [OGG](./audio/02-before-the-mist-lifts-morning.ogg)・[MIDI](./audio/02-before-the-mist-lifts-morning.mid) |
| 〈長長的午後〉（Long Afternoon） | 草丘，午後 | 1:09 | −20 LUFS | [OGG](./audio/03-long-afternoon.ogg)・[MIDI](./audio/03-long-afternoon.mid) |
| 〈回村的路〉（The Way Home） | 草丘，日落；尾聲 | 0:51 | −19 LUFS | [OGG](./audio/04-the-way-home-sunset.ogg)・[MIDI](./audio/04-the-way-home-sunset.mid) |
| 〈一盞燈〉（One Lantern） | 草丘，夜晚 | 1:04 | −21 LUFS | [OGG](./audio/05-one-lantern-night.ogg)・[MIDI](./audio/05-one-lantern-night.mid) |
| 〈看牠的腳〉（Watch His Feet） | 蒼角 Phase 1 | 0:53 | −17 LUFS | [OGG](./audio/06-watch-his-feet-boss-1.ogg)・[MIDI](./audio/06-watch-his-feet-boss-1.mid) |
| 〈跟著牠跑〉（Run With Him） | 蒼角 Phase 2 | 1:04 | −16 LUFS | [OGG](./audio/07-run-with-him-boss-2.ogg)・[MIDI](./audio/07-run-with-him-boss-2.mid) |

## 6. 製作方式與接入

- **製作**：聲音全部由 [`audio/compose_floor026.py`](./audio/compose_floor026.py) 計算出來，沒有取樣，也沒有現成素材。執行它可以重做全部 MIDI 與 WAV（需要 numpy）。音樂採 CC BY-SA 4.0，程式採 MIT。
- **格式**：Ogg Opus，48 kHz 立體聲，七首共 4.4 MB。
- **循環**：整個檔案就是一圈，從頭播到尾再接回開頭。尾音已經折回開頭，接點是連續的。
- **接上共用播放器**：七個檔案都能在 Chromium 裡由共用的 [`BgmCrossfader`](../../docs/shared/audio/README.md) 載入。實測 `<audio>` 每次循環會停大約 0.04 秒，如果 Boss 的拍子不能斷，改用 `AudioBufferSourceNode`，把 `loop` 設成 `true`。

## 7. 待補

- **環境音效**：山頂的風聲、葉聲、鳥叫、羊叫與鈴聲，坐滿 45 秒後的吉他單音，塌陷示警的四個步驟，空響塔的吱嘎聲與敲地聲，蒼角 Phase 3 的陣風，以及鐵鈴落地的聲音。
- **切換**：3D 場景完成後，依時段與 Boss 階段切換曲目。
