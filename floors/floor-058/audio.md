---
floor: 58
audio_pack_id: "audio-floor-058"
composer_or_curator: "@dominickwan1025"
license: "CC-BY-SA-4.0"
ai_assisted: true
---

# 🎵 第 058 層音樂與聲景規格（Audio & Music Spec v0.5）

> ⚠️ 嚴禁上傳官方商業原聲帶（OST）或無授權音檔。請提交**原創音樂檔案（OGG/WAV/MIDI）連結**、**樂理編曲規格**或**可復現的開源/AI 作曲 Prompt**。

## 1. 主城主題曲（Town Theme）
- **情緒關鍵詞**：清冷通透、海上白石神殿群島、時間停滯的宿命感、玻璃倒影
- **BPM / 拍號 / 調性**：78 BPM · 4/4 拍（尾奏融入 58/60 錯拍呼吸感）· D 小調（導音升 C 懸留未解決）
- **主奏樂器**：玻璃琴（Glass Harmonica）、弱音大提琴（Muted Cello）、撥弦低音提琴（Pizzicato Contrabass）、極克制的魯特琴與機械懷錶／鐘樓鐘擺滴答聲
- **宿命感編曲與結構（Loop 0:00–1:50）**：
  - 全曲以機械鐘擺的 `78 BPM` 等速滴答聲貫穿，但每隔 8 小節在第 4 拍故意抽空半拍、留下極微弱的金屬齒輪卡頓聲，暗喻「永遠停在 `11:58`、差兩分鐘無法抵達 `12:00`」的無聲執念。
  - 弱音大提琴反覆拉奏停留在小六度（B♭）與導音（C♯）之間、遲遲不願落回主音（D）的宿命動機，營造「潮水不斷漲落、人卻留在原地守候」的蒼涼感。
  - 進入彩繪玻璃圓頂拍賣行室內時，高頻海風環境音衰減 60%，強化室內拍賣槌木質敲擊回響。
- **AI / 編曲參考 Prompt**：`Cold transparent white-pillar sea-temple archipelago theme, glass harmonica, mournful muted cello lingering on unresolved leading tone, pizzicato contrabass, subtle lute, mechanical pocket-watch ticks with occasional gear stutter, fateful and melancholic yet elegant, loopable, 78 BPM, 4/4 time, D minor`

## 2. 野外與迷宮氛圍（Field & Labyrinth）
- **野外動態變奏（潮汐與鐘樓聲學連動）**：
  - **退潮無霧期**：清澈平靜的玻璃琴泛音與鏡海微浪拍擊白石柱聲。
  - **漲潮起霧期（閥門未校準預設）**：低音長笛與空靈低頻合成墊音隨平流霧漫過群島；視線受限時強化淺水踩踏聲、遠方每 15 分鐘響起一次的 `65 Hz` 低頻潮汐霧角，以及中央鐘樓每 15 秒一次的**失調減五度（Tritone）低頻共鳴**，干擾玩家的聽聲辨位並加重迷失壓迫感。
- **迷宮壓迫感設計**：6/8 拍（92 BPM，C 小調）無旋律低頻水壓脈動 + 生鏽防波鋼堤受高空水風吹拂的金屬摩擦泛音；當紅名玩家或迷宮魔物在濃霧中進入 20 公尺警戒半徑時，無縫疊入高速撥弦中提琴（Tremolo Viola）。
- **個人支線情緒變奏（`flag_f058_kyle_pocket_watch_returned`）**：
  - 當玩家在西礁柱廊哨站將停在 `11:58` 的生鏽黃銅懷錶交還給「灰隼」凱爾時，背景海風聲暫時退去，獨留鋼片琴（Celesta）與弱音大提琴齊奏一段僅 16 小節的八音盒式悲傷變奏（與主城動機同源，但速度放慢至 `62 BPM`），作為角色揭露塵封記憶的專屬情感錨點。

## 3. 守層 Boss 戰配樂（Boss Battle）
- **Phase 1（HP 100% ～ 60%）**：疾走巴洛克弦樂群（Ostinato Strings）+ 重型工業金屬敲擊（Anvil Percussion）與奔騰戰馬蹄聲節奏（148 BPM，C 小調），模擬鏡甲無頭騎士高速衝鋒與水膜偏折的物理壓迫感。
- **Phase 2 & 3（落馬雙手大劍與鏡淵共振）**：
  - 轉調至 D 小調並加入 4/4 與 7/8 變拍段落，疊入低音長號齊奏、冷冽女聲無詞吟唱與高頻玻璃共振泛音，拉高沉沒鏡廳中「鏡淵共振水波環」與多人 `Switch` 連攜決戰的生死張力。
  - **《鏡水》共振彩蛋音效**：當持有第三把試作劍《鏡水》的玩家在 Phase 3 觸發頸甲排氣閥共鳴時，高頻玻璃泛音會短暫轉為清脆的純五度水晶共鳴聲（作為 `0.25 s` 視覺藍光提示的聽覺輔助）。

## 4. 世界狀態旗標聲景覆寫（World Flag Audio Override）
- **觸發旗標**：`flag_f058_bell_valve_calibrated: true`（擊破守層 Boss 並以《裂開的潮汐懷表》校準中央神殿鐘樓排水閥門）
- **聲景變化**：
  - 中空白色神殿石柱與中央鐘樓的失調減五度共鳴永久解除，海風穿柱而過時轉為穩定、遼闊的**D 大調純五度（D–A）和聲共鳴**。
  - 主城主題曲尾奏的「齒輪卡頓停頓感」消失，弱音大提琴旋律首次完整落回主音並轉向明亮的皮卡第終止（Picardy Third），象徵失律多年的觀星潮汐聖殿終於重新對準時間。
