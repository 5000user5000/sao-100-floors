---
floor: 48
audio_pack_id: "audio-floor-048"
composer_or_curator: "@roblox01011"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "AI 原創音樂與聲景規格，待人類層主審校；原作未描寫本層配樂"
human_curator: "@roblox01011"
---

# 🎵 第 48 層音樂與聲景規格（Audio & Music Spec）

> ⚠️ 嚴禁上傳官方商業原聲帶（OST）或無授權音檔。本檔為編曲規格與可復現 Prompt；原作未描寫本層配樂規格；本檔全部音樂與聲景規格均為【本計畫原創】，不得引述為原作音樂設定。聲景母題：水聲托著錘聲——「水聲與錘聲」是本層的聲音簽名。

## 1. 主城主題曲《琳達斯的水車》（Town Theme）

- **情緒關鍵詞**：溫暖、日常、工匠街的節奏感；讓人想住下來，而不是想打怪
- **BPM / 拍號 / 調性**：84 BPM · 6/8 拍 · D 大調（水車轉動的搖擺感）
- **主奏樂器**：木吉他指彈、愛爾蘭哨笛、大提琴鋪底；打擊聲部不用鼓，用錄製的水車吱呀、遠處鐵錘敲擊與織機節奏作節奏層（環境音入樂）
- **結構與循環點（Loop）**：0:00–2:10 無縫循環；南區（工匠街）錘聲層加重，北區（織品街）織機層加重，同一首曲子依位置混音——玩家用耳朵就知道自己在哪一區
- **水量排程聯動**：優先供水區的節奏層全速，非優先區節奏層自動降速、音量退後；低水位事件期間全曲只剩水聲與單一哨笛
- **AI / 編曲參考 Prompt**：`Warm medieval artisan town theme, fingerstyle acoustic guitar, tin whistle, gentle cello pad, waterwheel creaks and distant blacksmith hammer as percussion, canal water ambience, cozy daily-life atmosphere, loopable, 84 BPM, 6/8 time`

## 2. 野外與迷宮氛圍（Field & Labyrinth）

- **野外動態變奏**：緩丘草地以哨笛與弦樂長音為主，河灘加入水聲與蟹鉗獸的甲殼敲擊；上游水源林水聲漸強、音樂漸退，暗示接近機關區
- **淬火場**：蒸汽嘶聲、鋼材入水的爆裂聲作不規則打擊，音樂只留低音弦樂——工匠的專注感
- **迷宮塔壓迫感設計**：無旋律。水道流水聲隨水位檔位改變音高與流速（高水位低沉湍急、低水位滴答空洞），閘門鈴聲是唯一的「旋律」——它同時是水位切換的 5 秒前兆，聲音即情報

## 3. 守層 Boss 戰配樂《水閘騎士》（Boss Battle）

- **Phase 1**：主城主題的錘聲節奏層加速至 132 BPM、轉 D 小調，弦樂切分＋定音鼓；水輪轉動聲作持續低頻脈動
- **Phase 2**：水位循環打亂，音樂加入不規則拍號段落（6/8 與 5/8 交替），但閘門鈴聲永遠準時出現——混亂中唯一可信的聲音
- **Phase 3**：水聲消失（低水位鎖死），只剩齒輪過載的金屬摩擦與弦樂齊奏；Boss 硬直時音樂短暫抽空，只留一聲鐵錘敲擊——Switch 的聽覺信號
- **勝利**：回到主城主題的哨笛旋律，水聲緩緩回來——攻略的終點是讓整條街的水重新流動

## 4. 環境聲景層（Soundscape Layers）

- **底床**：運河流水、水車群吱呀（每座水車音高略有不同，構成不和諧但溫暖的合唱）
- **中景事件**：鐵錘、織機、磨石、麵包坊烤爐門、廣場市集人聲、教堂鐘聲（整點）
- **空間聲學**：運河兩岸有水面反射的明亮回聲；工匠街巷弄狹窄，錘聲帶石牆短殘響；傳送門廣場開闊，鐘聲傳得最遠

## 5. 既有 bgm/sfx ID 引用與觸發點【本計畫原創規格】

> 正典感官錨：巨大水車穩定轉動、水聲充盈全店令人平靜（《心之溫度》開篇，短篇題名《水音、槌音》）；以下 ID、混音與觸發條件為原創規格。

| ID | 用途 | BPM／觸發點 |
|:--- |:--- |:--- |
| `bgm-teleport-plaza` | 傳送門廣場／主城主題《琳達斯的水車》 | 84 BPM 6/8 D 大調；進 safe_zone 觸發，南北區依水量排程混音錘聲／織機層 |
| `bgm-lindarth-field` | 緩丘／河灘野外變奏 | 72 BPM；離開 safe_zone 觸發，戰鬥時加弦樂短弓層 |
| `bgm-sluice-labyrinth` | 水閘迷宮塔氛圍 | 無旋律；水位檔位改變流水音高，閘門鈴＝5s 切換前兆 |
| `bgm-boss-sluice-knight` | Boss 戰三階段 | Phase1 132 BPM D 小調／Phase2 6/8 與 5/8 交替／Phase3 抽空水聲；階段切換與硬直抽空為觸發點 |
| `bgm-boss-cleared` | 勝利回主城主題 | Boss HP 歸零觸發，水聲緩緩回來 |
| `combat-switch-dash` | Switch 輪替 | Switch 判定成功觸發 |
| `craft-anvil-strike` | 鍛造鐵錘 | 南區工坊／莉茲店，依午水全速加密 |
| `craft-quench-steam` | 淬火蒸汽 | 淬火場鋼材入水觸發 |
| `sfx-waterwheel-creak` | 水車吱呀群 | 每座音高略異，依排程轉速 |
| `sfx-sluice-bell` | 閘門鈴 | 水位切換前 5s，迷宮與 Boss 房共用情報音 |

腳步聲對接 environment.yaml `tactile_surfaces`（石板清脆、草地悶、石橋空響），Web Audio HRTF 空間化；晝夜變奏：夜間主城主題只留哨笛＋水聲，市集人聲層關閉。
