---
floor: 34
audio_pack_id: "audio-floor-034"
composer_or_curator: "@jacky013579"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "人類層主定聲景方向（哨號動機＋生態連動動態層）；AI 協助編曲規格與 Prompt 撰寫，經三視角審查修訂，待層主逐字審校"
human_curator: "@jacky013579"
---

# 🎵 第 34 層音樂與聲景規格（Audio & Music Spec）

> ⚠️ 嚴禁上傳官方商業原聲帶（OST）或無授權音檔。本檔為原創編曲規格與可復現的 AI 作曲 Prompt，依 CC BY-SA 4.0 釋出。

全層的聲音母題是**哨號動機：上行五度＋下行三度（D–A–F#）**。城鎮主題以法國號原樣呈現；Boss Phase 1 變形為 D–A–Ab 的警告句——玩家在鎮上聽了一整週的聲音，在巢穴裡變了調。需區分兩層：哨塔整點號角是世界內音效（diegetic，見 `environment.yaml` 的 `soundscape_layers.midground_events`），配樂只是引用同一動機，實作時不要疊兩次；整點號角的音量經距離衰減，不會誤觸獸群，驅獸哨是近距離道具，兩者不混淆。

## 1. 主城主題曲（Town Theme）《哨站鎮的早晨》
- **場景錨點**：清晨競標所開門前，獵人在旅店門口檢查投擲刃與獵照皮牌的那十分鐘。
- **BPM / 拍號 / 調性**：92 BPM · 6/8 拍 · D 大調
- **主奏樂器**：木吉他、英國管、大提琴鋪底、輕手鼓；法國號以哨號動機（D–A–F#）短句點綴
- **結構與循環點（Loop）**：0:00–1:36 無縫循環
- **AI / 編曲參考 Prompt**：`Pre-dawn hunting lodge town theme, acoustic guitar, english horn, gentle cello pad, soft frame drum, throwing blades and hunting licenses being checked, distant french horn call motif D-A-F#, loopable, 92 BPM, 6/8 time, D major`

## 2. 野外與迷宮氛圍（Field & Labyrinth）
- **野外動態變奏（與生態狀態機連動）**：音樂層數依所在區族群分帶切換，規格見 `environment.yaml` 的 `sensory_details.soundscape_by_band`（繁盛 3 層／穩定 2 層／枯竭 1 層／崩落 0 層）；跨區移動以 5 秒淡入淡出過渡，只作用於所在區。崩落時音樂層歸零，`soundscape_layers.ambient_bed` 同步移除獸鳴子層，只剩松濤與水聲——玩家聽到的「安靜」是兩層一起抽掉的結果。告示板本來就公開族群指數，所以用耳朵判斷族群狀態是設計意圖，不是情報漏洞。
- **迷宮壓迫感設計（獸王巢穴）**：無旋律低頻脈動＋岩窟滴水與遠處蹄聲迴響；越深入，蹄聲越近。
- **AI / 編曲參考 Prompt**：`Sparse forest ambience underscore, low strings, solo woodwind, distant animal calls, wind through pine trees, tense but natural, loopable, no percussion`

## 3. 守層 Boss 戰配樂（Boss Battle）《裂蹄》
- **Phase 1（試探）**：緊湊弦樂切分＋定音鼓踏震節奏（138 BPM，D 小調，4/4），法國號哨號動機變形為 D–A–Ab 警告句。
- **Phase 2（舊傷與狂怒）**：加入銅管與低音合唱，拍號由 4/4 轉為 7/8，重拍落在第 1、4 拍——對應加爾姆舊傷裂開後三步一拖的步態；玩家聽節奏就知道牠的衝鋒前搖變了。
- **Phase 3（獸王的最後一課）**：樂器驟減，只剩大提琴獨奏與蹄聲鼓點，節奏「快、快、停」對應招式間隔與硬直窗口；最後一擊後哨號動機以 D 大調原樣回歸，收束全層母題。
- **AI / 編曲參考 Prompt**：`Epic boss battle orchestral, driving string ostinato, timpani stomps, french horn hunting call motif deformed to minor, low choir, D minor, 138 BPM, three-phase intensity, final phase solo cello`
