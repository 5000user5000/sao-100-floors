---
floor: 56
audio_pack_id: "audio-floor-056"
composer_or_curator: "@jimmy77733"
license: "CC-BY-SA-4.0"
ai_assisted: true
---

# 🎵 第 56 層音樂與聲景規格（Audio & Music Spec）

> ⚠️ 嚴禁上傳官方商業原聲帶（OST）或無授權音檔。本規格為原創編曲規格與
> 可復現的開源／AI 作曲 Prompt；搖籃曲旋律為原創，不使用官方旋律。

**核心動機：露露的搖籃曲。** 一段簡單的五聲音階旋律，貫穿村莊夜晚、
主線事件與 Boss 戰三處變奏——玩家聽見它，就想起「不能犧牲 NPC」的抉擇。

## 1. 主城主題曲（Town Theme）

- **情緒關鍵詞**：高山村莊的日常、冷風中的暖意、生活感
- **BPM / 拍號 / 調性**：84 BPM · 3/4 拍 · D 大調
- **主奏樂器**：木管（長笛／雙簧管）、手鼓、撥弦、遠處女聲哼唱（搖籃曲動機碎片）
- **結構與循環點（Loop）**：0:00–1:30 無縫循環；入夜後自動切換為搖籃曲獨奏版
  （單一女聲＋木吉他，村莊燈火亮起時淡入）
- **AI / 編曲參考 Prompt**：`Warm mountain village theme, woodwinds and hand drum, cold wind outside wooden gate, cozy rock-carved houses, gentle lullaby motif on female hum, loopable, 84 BPM, 3/4 time`

## 2. 野外與迷宮氛圍（Field & Labyrinth）

- **野外動態變奏**：白天（弦樂長音＋風聲）→ 黃昏（木管獨奏，搖籃曲動機變奏）→
  夜晚（低頻環境音、蟲鳴、遠處犬吠）
- **峽谷巢穴**：無旋律。蟲鳴與風聲在接近 Geocrawler 時逐步抽掉，
  只剩地面細震的低頻與岩縫落灰聲——寂靜本身就是警告
- **迷宮壓迫感設計**：巨樹棧道的木頭吱呀被節奏化，鋼柱熱脹冷縮的金屬呻吟，
  低頻脈動如巨像心跳

## 3. 守層 Boss 戰配樂（Boss Battle）

- **Phase 1（守門）**：低弦切分＋懸鐘鐘聲（138 BPM，D 小調），
  鐘聲與敲鐘機制同步，玩家聽聲辨位
- **Phase 2（拔閂）**：加入銅管與鐵鏈打擊樂，搖籃曲動機以小調變奏藏在弦樂底層
- **Phase 3（開門）**：冷風聲浪混入配樂，搖籃曲動機轉回大調由女聲哼唱浮現——
  巨像停頓望向村莊時只剩搖籃曲，演奏互動可延長此段
- **Geocrawler 討伐**：搖籃曲完整版由樂器技能演奏觸發，
  伴奏隨 Boss 沉睡逐層抽掉，最後只剩單音與呼吸聲，Switch 輸出時全奏爆發
