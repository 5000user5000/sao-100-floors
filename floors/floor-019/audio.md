---
floor: 19
audio_pack_id: "audio-floor-019"
composer_or_curator: "@ben-tang-hk"
license: "CC-BY-SA-4.0"
ai_assisted: true
ai_role: "人類層主定全感官環境與音樂方向；AI 協助整理 v0.1 聲景骨架與格式修訂，經人工審校"
human_curator: "@ben-tang-hk"
---

# 第 19 層音樂與聲景規格（Floor 19 Audio Spec，v0.1 骨架）

> 本檔案定義第 19 層原創配樂與聲景的風格藍圖，不使用官方原聲帶或未授權素材。全程無魔法：聲音只來自樂器、環境、物理陷阱與機關。

## 1. 陷阱鎮主題

- **情緒關鍵詞**：滑稽、熱鬧、表裡不一；表面是人類前哨站，實際大半商舖由偽裝哥布林經營。
- **核心配器**：滑稽的撥弦樂加木魚。
- **聲景**：商舖人聲與貨物碰撞聲之下，偶爾漏出哥布林尖笑，呼應出售假地圖的黑店與「假地圖事件」。

## 2. 陷阱森林

- **情緒關鍵詞**：警戒、步步為營、不可以橫衝直撞。
- **核心配器**：低沉鼓點。
- **聲景**：腳下枯葉聲、遠處哥布林敲擊聲與尖笑；踩中捕獸夾、落穴或毒箭機關前，細微金屬聲必須清楚可辨，作為物理提示。

## 3. 地下巢穴三層

- **第一層（雜兵）**：敲擊聲與尖笑較近，隧道回聲明顯。
- **第二層（薩滿）**：鼓點更密；「薩滿」只屬部落階級稱謂，不使用魔法音效。
- **第三層（哥布林王）**：鼓點收束至機關競技場方向，預告格羅布・陷阱大師。
- **環境底噪**：潮濕泥土與腐木的氣味對應滴水、泥濘腳步與木材摩擦聲。

## 4. Boss 戰：格羅布・陷阱大師

- **核心配器**：加速版部落鼓加尖銳管樂。
- **機關聲**：地面陷阱格、吊籠、滾石與召喚門的金屬／木材／石材聲必須可分辨，方便玩家判斷先拆機關、封召喚門的時機。
- **追擊戰**：格羅布血量低於三成逃入隧道後，鼓點保持加速，加入隧道回聲。

## 5. 終極陷阱「群巢警戒號角」

- 觸發時以號角聲作為群巢警戒的聲音標記，隨後加入 19 位哥布林之王與哥布林戰神追殺的鼓點與尖笑。
- 號角只是物理警戒訊號，不含魔法效果；觸發與解除條件見 [boss.md](./boss.md)，本檔案不更改規則。

## 6. 聲音設計原則

- 陷阱前的細微金屬聲是玩法資訊，不是裝飾，音量不可被音樂完全蓋過。
- 所有危險提示只來自物理來源：陷阱、機關、伏擊與數量；不加入魔法音效設定。
- 林間光線斑駁的視覺節奏，對應鼓點與枯葉聲的疏密變化。

## 7. 全服共用 BGM 接入（四區映射）

本層長期引用全服共用 BGM 音軌（見 [docs/shared/audio/README.md](../../docs/shared/audio/README.md) 與 [credits](../../docs/shared/audio/credits.md)），**不複製任何音檔到本層目錄**，亦不新增二進位資產；上文第 1–6 節的原創配樂與聲景方向保留作本層風格藍圖。四區映射如下（路徑相對 `docs/demos/floor-019/` 頁面）：

| 區域 | 共用槽位 | 音軌（相對路徑引用） |
| --- | --- | --- |
| 陷阱鎮 | `town` | `../floor-001/audio/floor-001-town-beginnings.ogg` |
| 陷阱森林 | `plains` | `../floor-001/audio/floor-001-emerald-plains.ogg` |
| 地下巢穴 | `combat` | `../floor-001/audio/floor-001-field-combat.ogg` |
| 機關競技場 | `boss` | `../floor-001/audio/floor-001-boss-illfang.ogg` |

接入範例（`docs/demos/floor-019/` 頁面；瀏覽器自動播放限制下，須待使用者互動後才 `unlock()`）：

```js
import { BgmCrossfader } from '../../shared/audio/bgm-player.js';

const bgm = new BgmCrossfader({
  tracks: {
    town: '../floor-001/audio/floor-001-town-beginnings.ogg',   // 陷阱鎮
    plains: '../floor-001/audio/floor-001-emerald-plains.ogg',  // 陷阱森林
    combat: '../floor-001/audio/floor-001-field-combat.ogg',    // 地下巢穴
    boss: '../floor-001/audio/floor-001-boss-illfang.ogg',      // 機關競技場
  },
  crossfadeMs: 2000,
});

// 首次使用者互動後解鎖播放，再依所在區域切換（同區重複呼叫不會重播）
bgm.unlock();
bgm.play('town');
// 進入陷阱森林：bgm.play('plains');
// 進入地下巢穴：bgm.play('combat');
// 進入機關競技場：bgm.play('boss');
```
