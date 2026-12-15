---
floor: 90
audio_pack_id: "audio-floor-090"
composer_or_curator: "@tommykm"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "依層主 @tommykm 指定之 Valheim 蒼涼又溫暖配樂靈魂，結合 12 秒 × 38 Hz 遠景巨擺心跳與零版權 WebAudio 合成設計編寫"
---

# 🎵 第 90 層音樂與聲景規格（Audio & Acoustic Spec v2.2）

> ⚠️ 嚴禁使用官方商業原聲帶或《Valheim》等任何外部受版權保護音檔。本層全部配樂均為**原創編曲規格與瀏覽器 WebAudio 即時程序化合成腳本**，僅於美學氣質上致敬「北歐孤寂蒼涼 × 暖爐安心歸屬」的情感張力，採 `CC BY-SA 4.0`（規格）與 `MIT`（程式碼）釋出。

---

## 0. 核心聽覺靈魂：蒼涼與溫暖的極致呼吸（*Valheim*-Inspired Frontier Soul）

第 90 層的聽覺設計追求一種**「站上高空荒原時靜得能聽見自己心跳、推開酒館暖門時瞬間卸下兩年半防備」**的雙層反差：

- **全層結構心跳（`12.0s × 38 Hz` 非樂音衝擊）**：頭頂壓頂冷白鋼巨鐘與低垂巨擺每隔 12 秒發出一聲極克制的 `38 Hz` 超低頻機械共鳴——實作時以低通濾波（`LPF ≤ 95 Hz`）疊加微弱非諧波金屬悶響，壓制成**不帶明確音高感（Atonal）的純打擊衝擊心跳**並安排於樂句留白處觸發，既完整保留全層招牌 `38 Hz` 頻率，又徹底避免與 `D 小調` 主和聲產生半音摩擦。
- **結霜欄出征青銅名牌（`A5 / B5 / C#6 / E6` 五聲泛音）**：高空微風掠過 B 區鐵欄時響起稀疏清冷的青銅碰擊聲；陣風前 `1.2 秒` 齊聲變密預警。

---

## 1. 主城與觀景長廊主題曲：《八十九層燈火之上（Above Eighty-Nine Lanterns）》

- **美學基調**：蒼涼又溫暖（北歐極簡原聲撥弦與孤獨大提琴的微涼底色，疊加星火大酒館壁爐般的寬厚木質和聲，克制不煽情、後勁悠長）。
- **BPM / 拍號 / 調性**：`68 BPM` · `6/8 拍` · `D 小調 ↔ F 大調` 緩慢呼吸交替（刻意留白大量呼吸空隙，讓環境風聲與非樂音化處理的遠方 `38 Hz` 機械心跳於休止間隙自然融入樂曲，不與低音大提琴長音重疊打架）。
- **主奏配器**：
  - 鋼弦木吉他／低音魯特琴（極簡分解和弦，帶真實指腹擦弦暖意）
  - 獨奏大提琴（帶松香質感，拉出蒼涼而堅定的長音旋律）
  - 遠景弱音法國號／低音長號（偶爾如遠方號角般低鳴，提醒玩家這裡仍是決戰前線）
  - 玻璃豎琴點綴高音（象徵雲海下 89 層萬家燈火）
- **狀態旗標即時變奏（Adaptive Audio）**：
  - `flag_f090_lantern_rim_preserved`（保留萬家燈火）：解鎖完整溫暖大調弦樂鋪底與星點玻璃豎琴，進入星火大酒館時木吉他與暖爐劈啪聲前移。
  - `flag_f090_lantern_rim_cannibalized`（拆鏡改盾）：永久抽離玻璃豎琴與大調溫暖弦樂，僅剩冷冽孤獨的獨奏大提琴、低音號角與高空寒風，讓玩家用耳朵切身承受「萬家燈火熄滅」的重量。
- **AI / 原創編曲參考 Prompt**：
  `Desolate yet deeply comforting Nordic-inspired fantasy outpost theme high above the clouds, intimate acoustic folk guitar and low lute arpeggios, melancholic solo cello with warm rosin texture, distant muted French horn swells, subtle crystalline celesta notes evoking city lights far below, sparse breathing space for thin cold mountain wind and a faint deep 38Hz mechanical heartbeat every twelve seconds, 68 BPM, 6/8 time, D minor lifting softly to F major, bittersweet sanctuary before final battle, seamless loop`

---

## 2. 北門外《無銘試劍原》氛圍（The Nameless Crucible）

- **極致淒涼靜默感**：跨出星樞北門防風重門，城內的木吉他暖意在 `1.5 秒` 內徹底淡出，世界轉為近乎真空的高空寂靜——僅留靴底踩碎薄霜的細碎喀嚓聲、高風刮過數千柄覆霜古劍刃口發出的極低沉金屬長嘆，以及偶爾響起的一段無伴奏冰冷低音提琴長弓。
- **AI / 編曲參考 Prompt**：
  `Hauntingly quiet desolate high-altitude stone plain filled with ancient frosted swords, sparse solo contrabass bowed drones, subtle metallic wind singing across steel blades, distant deep bell-like 38Hz structural resonance every twelve seconds, stark solemn atmosphere, minimalist cinematic ambient, loopable`

---

## 3. 守層 Boss 戰配樂：《萬劍巡禮（Pilgrimage of a Hundred Blades）》

- **Phase 1（單手直劍＋重盾｜莊嚴騎士對決）**：`116 BPM` · `4/4 拍` · `D 小調` — 沉重定音鼓、低音銅管莊嚴宣示與俐落弦樂切分，搭配清脆真鐵劍交鋒敲擊。
- **Phase 2（棄盾拔雙劍／細劍｜高速壓迫與反制 Switch）**：提速至 **`138 BPM`**，加入急促獨奏小提琴十六分音符與鋼板擊打節奏，營造神經緊繃的極限彈反壓迫。
- **Phase 3（拔出 89 層巨型白鋼大劍｜悲壯終極試煉）**：轉為 **`146 BPM` 宏大史詩合唱＋全編制低音銅管與高亢大提琴齊奏**，把兩年半全服劍士的重量推向高潮；在 Boss 單膝跪地插劍致敬的瞬間，全樂團驟停，只留一聲極清越悠長的高空青銅餘韻散入星海。
- **AI / 編曲參考 Prompt**：
  `Tragic epic JRPG boss battle orchestral score on an unroofed starlight sword cairn, 116 BPM escalating to 146 BPM, D minor, solemn low brass fanfare, razor-sharp solo violin and relentless cello ostinato, realistic steel anvil strikes, soaring wordless choir in final phase, heroic bittersweet weight, no electronic dubstep, cinematic orchestral realism`

---

## 4. Phase 2 瀏覽器 WebAudio 程序化聲景規格（零侵權實機合成）

供後續 `docs/demos/floor-090/` 無外部音檔即時合成 6 軌空間音場：
1. **38 Hz 遠景巨擺心跳（非樂音低通脈衝）**：每 `12.0s` 觸發低通濾波（`LPF 88 Hz`）脈衝（`38 Hz` 鈍擊起振＋短暫非諧波金屬胸腔共振，衰減 `2.4s`）模擬遠處鋼構傳導；弱化明顯半音音高並與背景和弦進行閃避（Sidechain Ducking `-2.5 dB`），與 `D 小調` 和聲零衝突。
2. **平流層風床**：雙 LFO 帶通濾波風噪，主城與星火酒館內自動衰減 `-14 dB`。
3. **出征青銅名牌風鈴**：非整數金屬泛音比（`1 : 2.76`）五聲清冷合成，陣風前 `1.2s` 密度 ×4。
4. ***Valheim* 風格暖廳撥弦與低音長音（Warm Sanctuary Pad）**：以柔和 Karplus-Strong / 低通三角波模擬木質撥弦五度空靈和聲（拆鏡旗標成立時自動抽離高音暖層）。
5. **白鋼鑄鐘坊打鐵與高壓湯爐排氣**：依玩家與工坊／星火酒館距離動態空間衰減。
6. **總控與 6 軌獨立混音推桿**。
