---
floor: 3
audio_pack_id: "audio-floor-003"
composer_or_curator: "@BearTechnician"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "人類層主定聲音核心（霧吞掉聲音）；AI 編寫配樂規格、作曲並以 FluidSynth 渲染 MIDI／OGG，經層主試聽審校"
human_curator: "@BearTechnician"
---

# 🎵 第 3 層音樂與聲景規格（Floor 3 Audio Spec）

> 原著未描述第 3 層的配樂，本檔全部為本專案原創規格。**請勿使用或模仿官方配樂的旋律**。
> 核心概念：**霧吞掉聲音**。整層配樂的動態設計都圍繞「聲音被吸走、又被找回來」。

## 1. 主城主題曲《樹的心跳》（Zumfut — Day）
- **情緒關鍵詞**：溫暖、被包覆的安全感、木頭的呼吸
- **BPM / 拍號 / 調性**：76 BPM · 3/4 拍 · F 大調
- **核心配器**：木笛主旋律、豎琴分解和弦、低音提琴撥弦、木質打擊（模擬樹幹內的空洞共鳴）
- **空間處理**：短而溫暖的木質殘響；玩家搭升降籃往上時，混音逐步加入高頻空氣感，到頂層時加入遠處的風聲
- **AI / 編曲參考 Prompt**：`Original fantasy town theme inside giant hollow baobab trees, warm wooden flute melody, harp arpeggios, plucked double bass, soft hollow wood percussion, cozy sheltered feeling, warm short wooden reverb, seamless loop, 76 BPM, 3/4 time, F major`

## 2. 迷霧森林野外主題《霧在聽》（Forest of Wavering Mists）
- **情緒關鍵詞**：迷失、屏息、被注視
- **BPM / 拍號 / 調性**：無固定節拍（自由節奏）· D 弗里吉亞
- **核心配器**：弦樂泛音長音、低音單簧管、極輕的鐘琴點綴
- **動態設計（與 `environment.yaml` 的 `mist_system` 聯動）**：
  - 霧越濃，高頻越少，整首曲子像被一塊布蓋住。
  - 戰鬥時霧被攪散，音樂短暫恢復清晰；戰鬥結束後約 20 秒、霧回流時，音樂再次被「吞回去」。
  - 若 `flag_f003_mist_bells_hung` 成立，鐘琴點綴會與森林中真實鈴聲對齊調性。

## 3. 精靈戰爭主題《黑與白》（Elf War）
- **情緒關鍵詞**：古老、肅穆、選擇的重量
- **BPM / 拍號 / 調性**：88 BPM · 4/4 拍 · C 小調 ↔ C 大調
- **編曲設計**：兩個動機對位進行——黑暗精靈動機用中提琴與低音長笛，森林精靈動機用雙簧管與豎琴。玩家選邊之後，屬於對方陣營的動機在後續樓層只會以殘響的形式出現。

## 4. 迷宮區與 Boss 戰《枯根之廳》（Nerius Encounter）
- **迷宮探索**：68 BPM，低音提琴弓背擊弦 + 樹根摩擦般的低頻噪音 + 遠處滴水。
- **Phase 1**：128 BPM · G 小調，弦樂斷奏與低音大鼓，節奏穩定，給封測玩家「一切在掌握中」的感覺。
- **Phase 2（毒霧出現）**：第一次毒霧蓄力的 1.5 秒「吸氣聲」期間，所有樂器同步漸弱到幾乎無聲；毒霧爆開時，以失諧的木管群與不協和弦樂重新進入，象徵封測情報失效。
- **Phase 3（枯萎狂暴）**：提速至 140 BPM，主城《樹的心跳》的動機以小調變形出現在銅管上。
- **勝利**：所有樂器停止，只剩一聲木笛長音與迷霧森林的滴水聲。

## 5. 可試聽的原創實作（MIDI／OGG）

依上述規格作曲並以 General MIDI 音源（FluidR3_GM）渲染。全部為本專案原創，以 CC BY-SA 4.0 釋出；作曲腳本 [`audio/compose_floor003.py`](./audio/compose_floor003.py) 以 MIT 授權，可完整重現 MIDI。

| 曲目 | MIDI | OGG 試聽 | 實作重點 |
| :--- | :--- | :--- | :--- |
| 《樹的心跳》主城主題 | [`audio/01-zumfut-heartbeat.mid`](./audio/01-zumfut-heartbeat.mid) | [`audio/01-zumfut-heartbeat.ogg`](./audio/01-zumfut-heartbeat.ogg) | 76 BPM · 3/4 · F 大調 · 34 小節；低音木魚每小節「咚、咚」兩下模擬樹的心跳 |
| 《霧在聽》迷霧森林 | [`audio/02-mist-listens.mid`](./audio/02-mist-listens.mid) | [`audio/02-mist-listens.ogg`](./audio/02-mist-listens.ogg) | 52 BPM · D 弗里吉亞 · 弦樂以表情控制（CC11）週期性「被霧吞掉」；中段第 9～11 小節模擬戰鬥攪散霧，聲部變寬、鐘琴變亮，之後再被吞回去 |
| 《黑與白》精靈戰爭 | [`audio/03-black-and-white.mid`](./audio/03-black-and-white.mid) | [`audio/03-black-and-white.ogg`](./audio/03-black-and-white.ogg) | 88 BPM · 4/4 · 黑暗精靈動機（中提琴，C 小調）→ 森林精靈動機（雙簧管＋豎琴，C 大調）→ 兩者對位；結尾停在沒有三音的空五度，不替玩家選邊 |
| 《枯根之廳》Boss 戰 | [`audio/04-withered-root-hall.mid`](./audio/04-withered-root-hall.mid) | [`audio/04-withered-root-hall.ogg`](./audio/04-withered-root-hall.ogg) | Phase 1 128 BPM G 小調弦樂頑固音型 → 毒霧「吸氣」：全曲淡出並留約 1.5 秒近乎無聲 → Phase 2 失諧木管與半音叢集 → Phase 3 140 BPM 銅管以小調奏出《樹的心跳》動機 → 勝利：只剩一支長笛與滴水聲 |

