---
floor: 8
audio_pack_id: "audio-floor-008"
composer_or_curator: "@tsengpo"
license: "CC-BY-SA-4.0"
ai_assisted: true
---

# 🎵 第 8 層音樂與聲景規格（Floor 8 Audio Spec）

> 本檔案定義第 8 層原創配樂的風格藍圖。嚴禁官方 OST 或無授權音檔；歡迎提交原創 MIDI / OGG 連結或改進編曲方案。整層聲音設計的底層是風：音樂要讓位給風聲，風速變化本身就是動態配樂。

## 1. 主城主題曲《風向旗下的市集》（Arashi Terrace Town — Day）
- **情緒關鍵詞**：明亮、忙碌的生活感、被風推著走的輕快
- **BPM / 拍號 / 調性**：104 BPM · 6/8 拍 · G 大調
- **核心配器**：木吉他刷弦、愛爾蘭哨笛主旋律、手風琴和弦墊、輕手鼓；背景層混入真實風聲與遠處風車低鳴，風聲隨遊戲內風速（6–10 m/s）微幅升降音高
- **結構與循環點（Loop）**：0:00–1:36 無縫循環
- **AI / 編曲參考 Prompt**：`Original medieval fantasy hilltop town theme, acoustic guitar strumming, tin whistle melody, accordion chords, light hand drum, constant gentle wind ambience and distant windmill creaks, bright busy daylight, seamless loop, 104 BPM, 6/8 time`

## 2. 野外與棧道氛圍《雲海棧道》（Suspended Windwalk）
- **情緒關鍵詞**：高空的開闊與不安、腳下木板的晃動感
- **BPM / 拍號 / 調性**：白天 92 BPM · 4/4 拍 · A 小調；黃昏弦樂拉長、速度感放慢；夜晚抽掉旋律，只剩低頻環境音、風鈴與遠處嵐翼獸鳴叫
- **動態變奏**：進入強風區（陣風 14 m/s）時音樂自動壓低音量讓位給風哨與棧道吱嘎；退入背風凹地（2–4 m/s）時旋律才完整浮回來——用音樂本身告訴玩家「這裡安全」。
- **AI / 編曲參考 Prompt**：`Sparse high-altitude adventure ambience, solo cello and felt piano, wooden plank creaks, rope bridge hum, strong wind gusts swallowing the melody, sea of clouds below, loopable, 92 BPM, A minor`

## 3. 迷宮氛圍《千帆塔內》（Thousand-Sail Towers — Interior）
- **情緒關鍵詞**：機械的呼吸、氣壓閥的等待、齒輪與主軸的壓迫
- **BPM / 拍號 / 調性**：66 BPM · 4/4 拍 · D 小調，節奏鎖定主軸轉速（Phase 2 基準 8 秒一圈的低頻脈動）
- **核心配器**：低音大提琴震音、木製齒輪與吊鏈的擬音打擊、遠處氣流穿過進風口的管風琴式低鳴；無主旋律
- **AI / 編曲參考 Prompt**：`Dark mechanical labyrinth ambience inside a giant windmill tower, slow rotating shaft pulse, wooden gear clicks, chain rattles, air pressure hisses, deep cello tremolo, no melody, loopable, 66 BPM, D minor`

## 4. 守層 Boss 戰《蒼嵐守望者》（Azure Tempest Sentinel）
- **Phase 1（塔外平台）**：132 BPM · D 小調。緊湊弦樂切分＋戰鼓，鼓點週期對應葉片 12 秒一圈的掃掠節奏（每 3 秒一次重拍提示葉片通過）；Boss 俯衝前 1.5 秒音樂抽空，只剩下滑尖嘯，讓玩家用耳朵讀前搖。
- **Phase 2（塔內軸心）**：轉 120 BPM，主軸 8 秒一圈的低頻脈動接管節奏，加入金屬打擊對應輻架轉動；揚塵招式時高頻全切，只剩爪刮聲定位。
- **Phase 3（狂暴）**：升至 144 BPM 並轉 E 小調，主軸反向的節奏錯位感寫進鼓組（重拍提前半拍）；垂死墜擊前全曲驟停 0.8 秒，只剩空氣呼嘯，落地後 3 秒喘息期以單一弦樂長音收尾。
- **AI / 編曲參考 Prompt**：`Epic boss battle against a giant raptor on a windmill tower, driving string ostinato, war drums synced to rotating windmill blades, howling wind, sudden silence before dive attacks, no choir, no magic sparkle, 132 BPM, D minor`
