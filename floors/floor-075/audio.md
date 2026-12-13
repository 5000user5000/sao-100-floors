---
floor: 75
audio_pack_id: "audio-floor-075"
composer_or_curator: "@roblox01011"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "AI 協助編寫原創編曲規格與生成 Prompt，待人類逐字審校"
human_curator: "@roblox01011"
---

# 🎵 第 75 層音樂與聲景規格（Audio & Music Spec）

> ⚠️ 嚴禁上傳官方商業原聲帶（OST）或無授權音檔。本檔案僅提交**原創編曲規格**與可復現的 AI 作曲 Prompt，歡迎以 CC BY-SA 4.0 提交原創 MIDI / OGG 實現。
>
> 本層聲音設計的底層是**對比**：哥林尼亞是原作最後解鎖的主城，喧鬧、擁擠、充滿生活氣息；Boss 房則是封閉、結晶無效、門會消失的死地。音樂要讓玩家用耳朵先經歷這條落差——從水聲與人聲，一路走到只剩骨節摩擦聲。
>
> **骨節動機（全層統一，本計畫原創）**：一組不規則的骨質敲擊聲——短、短、長——先在主城配樂裡以市集木魚／石磬的無害形式出現，野外變成遠處的風吹枯骨，迷宮裡拉長間隔，Boss 戰則成為前搖提示本身。玩家在城裡聽慣的聲音，在房間裡會救他的命。

## 1. 主城主題曲《最後開幕的城市》（Collinia）

- **情緒關鍵詞**：喧鬧、陽光曬不熱的白石、商隊與戰士混雜的活力、底下壓著一層說不出口的緊張
- **BPM / 拍號 / 調性**：104 BPM · 4/4 拍 · C 大調（副歌段短暫轉 A 小調）
- **核心配器**：魯特琴與手鼓的市集節奏、木笛主旋律、弦樂鋪底；背景層混入水道水聲、人群雜談、競技場遠處的驚呼。骨節動機以石磬輕敲藏在樂句尾巴，第一次聽只覺得是報時聲
- **動態變奏**：白天完整編制；黃昏抽掉手鼓、木笛改低八度，血色暮光下城市安靜一格；夜晚只剩水聲、石燈火盆的噼啪與魯特琴單音——喧鬧退潮後，人才聽得見自己在想什麼
- **結構與循環點（Loop）**：0:00–1:40 無縫循環
- **AI / 編曲參考 Prompt**：`Original bustling Roman-style fantasy city theme, white limestone plaza and aqueducts, lute and hand drum market rhythm, recorder melody, warm strings, crowd and water ambience, a faint stone chime motif hidden at phrase endings, lively but with quiet tension underneath, seamless loop, 104 BPM, 4/4 time, C major`

## 2. 野外與迷宮氛圍（Field & Labyrinth）

- **野外《台地冷風》**：72 BPM · 3/4 拍 · D 小調。獨奏大提琴長音、稀疏魯特琴，冷風與乾草聲作持續背景；骨節動機以遠處枯骨被風吹動的偶然敲擊出現，間隔不規則——它同時是生態提示：聽見骨聲變密，代表骨甲型怪物在接近（聯動 README 生態鏈，原創設計）。
- **迷宮《黑石迴廊》**：無旋律。低頻脈動（約 50 BPM 的心跳式鼓點）、配重門與落閘的金屬擬音、腳步在磨光黑石上的回音被刻意放大；骨節動機拉長為每 8 小節一次，第三下永遠遲到半拍——製造「門後有什麼」的懸置感。
- **Boss 房前迴廊**：音樂完全停止，只剩環境聲。這是全層最重要的一段「配樂」：讓玩家在進門前聽見裝備摩擦、呼吸與遠處水聲的最後一點尾巴。門關上之後，水聲也消失。

## 3. 守層 Boss 戰配樂《奈落之淵》（The Skull Reaper）

> 標題取自原作動畫第 13 話標題意象，音樂本身為全原創規格，不引用任何官方旋律。

- **Phase 1（天降與立威）**：開場無音樂，只有骨節摩擦的空間音效與天花板落灰聲；Boss 落地瞬間才進樂——緊湊弦樂切分＋定音鼓，132 BPM，D 小調。骨節動機轉為打擊樂主體，每次鐮刀高舉前，動機的「長」音先響起，作為聽覺前搖（≥0.8 秒，遵守計畫紅線）。
- **Phase 2（體節壓制）**：加入低音銅管與男聲合唱的短促呼喊（無歌詞），節奏型改為不規則重音，呼應不規則索敵——玩家無法靠節拍預判轉火，必須看頭骨轉向。尾掃前搖以步足刮地聲＋低頻滑音提示。
- **Phase 3（最後一條血）**：配器逐件抽離，只剩弦樂震音、定音鼓與骨節敲擊；骨節音高隨 HP 下降逐漸升高。Boss 倒下時音樂不收尾、不給勝利樂句——直接切回寂靜。因為史實上，戰鬥結束不是解脫，是揭露的開始。
- **決鬥段落**：不配樂。希茲克利夫身分揭露與最終決鬥是正典結局，本計畫不為其創作可重玩的戰鬥配樂；若未來實作史實再演，此段僅保留環境聲與劍刃聲，以示尊重。
- **AI / 編曲參考 Prompt**：`Original boss battle music for a skeletal centipede reaper in a sealed stone arena, tense string ostinato, timpani, bone percussion motif as attack telegraph, irregular accents, low brass and wordless male choir shouts in phase two, stripping down to tremolo strings and rising bone clicks in the final phase, abrupt silence instead of victory fanfare, 132 BPM, D minor`

## 深化 v2：觸發點與自適應音樂規格【本計畫原創】

| 觸發 | 音樂狀態 | 規格 |
| :--- | :--- | :--- |
| 進入哥林尼亞 safe_zone | 主城主題 | 交叉淡入 2 秒；水道聲景墊底 |
| 跨入 field | 野外主題 | 配器抽離，風聲與低弦 |
| 進入 labyrinth | 迷宮層 | 無旋律脈動；能見度與音樂密度同步收縮 |
| Boss 房封鎖（room_sealed） | 靜默 3 秒 → Boss 主題 | 封鎖瞬間全靜默，骨節聲先行，音樂後入 |
| Boss HP 跨條（5 條逐條） | 階段加層 | 每掉一條加一層敲擊；最後一條只剩弦樂震音 |
| 攻略結束 | 回聲鐘式收束 | 單音＋廣場環境聲，不做凱旋式高潮（對應正典的沉重結局） |

- 引擎：TSL 音訊無關，音樂以 WebAudio 分軌 stem 交叉淡入；hitstop 頓幀同步金屬音效。
