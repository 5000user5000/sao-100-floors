---
floor: 54
audio_pack_id: "audio-floor-054"
composer_or_curator: "Codex"
license_proposal: "CC-BY-SA-4.0"
license_status: "待作者確認"
ai_assisted: true
ai_role: "Codex 原創作曲、合成器配器、編排循環與場景聲音設計"
human_curator: "@jerry860416-del"
human_reviewed: true
---

# 對街有人接了下半句

月桂城的花冠鋪前，左邊傳來一句短短的簧管聲。吹到第二小節，那人就停了。隔著整條街，右邊有人接了下去。等到第三輪，兩人每走一小節就換一次手。

進了王冠迴廊，開頭的四個音低了八度，第三個音又降了半音。第二個音和第三個音只差半步。隔著花壇，另一雙腳追了上來。

## 候鯨舞會

《候鯨圓舞曲》（Starfin Waltz）是為湖畔舞廳與 Sound 協作的原創器樂。四分音符每分鐘 130 拍，3/4 拍，32 小節，每輪約 44.31 秒。

入場時暫停區域音樂。[舞廳播放器](../../docs/demos/floor-054/ball-music.js)沿用共用 `BgmCrossfader`，依瀏覽器支援選擇同一錄音的 Ogg 或 MP3。舞伴跟著樂曲走，靜音時也能看腳步。離場後恢復原區域音樂。

## 四份原創合成譜

每首從第 1 小節起循環。速度以四分音符為一拍。

| 地點 | 曲名 | 調式 | BPM · 拍號 | 小節 · 每輪 |
| --- | --- | --- | --- | --- |
| 月桂城 | [對街的第一支舞](./music/town.json) | D 多利安 | 90 · 6/8 | 24 · 48 秒 |
| 雲崖花徑 | [白尾領航](./music/field.json) | G 混合利底亞 | 75 · 5/4 | 16 · 64 秒 |
| 王冠迴廊 | [琥珀窗下](./music/tower.json) | D 小調 | 96 · 7/8 | 16 · 35 秒 |
| 月桂宮正殿 | [王街槍騎・阿斯特](./music/boss.json) | D 小調 | 128 · 4/4 | 32 · 60 秒 |

**月桂城**　從桂花攤走到掛燈亭，第 9 小節換右側起句。第 17 小節開始，兩邊各留出一整小節給對方。十七號長衣支線沿用城裡的曲子。

**雲崖花徑**　主旋律把第一音延長到將近一拍半。隔了四分之三拍，另一聲從左方傳來。第 9 小節到達高音，再慢慢降回星降湖的水面。

**王冠迴廊**　低音把七個八分音符分成三、二、二。第 9 至 12 小節，腳步換成二、二、三。每四小節的最後一小節，腳步只響一下。

**月桂宮正殿**　低音從第 9 小節接過主旋律，第 17 小節兩聲部並肩。第 25、26 小節，腳步忽然停住。三個階段共用這首曲子，跨階段連續播放。

## 聽見與看見

[守層戰](./boss.md)的提示音由戰況觸發。回應隊友時響起換手聲。若還擋在正面，隊友會收劍，畫面提示再試一次。讓出劍路後，格擋聲和破防倒數一起出現。長槍和短鉤出招時另有預警聲。靜音時看地上的金圈、青色斜退箭頭、紅色攻擊範圍和隊友動作就能判斷，不必跟著樂曲數拍。

## 接入與試聽

[試玩版聲音模組](../../docs/demos/floor-054/sound.js)用[共用合成器](../../docs/shared/audio/synth/README.md)的 `createSceneMusic` 載入四份樂譜。玩家操作後解鎖播放。主城、野外、迷宮和守層戰依序使用 `town`、`field`、`tower`、`boss`，換曲淡化 1.25 秒。普通遭遇保留當區曲。曲目 ID 維持 `f054-town`、`f054-field`、`f054-tower`、`f054-boss`。

四份 JSON 採合成波形與雜訊，沒有外部取樣。腳步、選單和戰鬥音效透過 [createSharedSfx](../../docs/shared/audio/README.md) 讀取第 1 層共用音效，沿用 CC BY-SA 4.0。程式沿用 MIT。

在倉庫根目錄執行以下指令可校驗樂譜並輸出四首單聲道 WAV。聲像與戰鬥提示由瀏覽器處理，試聽檔只含各曲的一輪。

```sh
node docs/shared/audio/synth/cli.mjs check floors/floor-054/music
node docs/shared/audio/synth/cli.mjs render --out .omc/preview/f054 --target-lufs -20 floors/floor-054/music
```
