---
ai_assisted: true
ai_role: "比對實機音效、整理事件清單，並以 SoundForge 輔助原創合成與驗證"
human_reviewed: false
---

# 🔊 全服通用音效設計清單（Global SFX Library）

這裡收錄各樓層可重用的短音效。艾恩葛朗特的戰鬥聲以兵器、護具、腳步與環境碰撞為基礎；劍技啟動、結晶多邊形碎裂與 NerveGear 介面則保留系統音色。素材採原創合成、Foley 錄音或 CC0／CC BY-SA 4.0 開源素材。各層的怪物叫聲、招式材質與環境聲景可寫在本層 `audio.md`。[世界觀憲章](../../lore/world-charter.md) · [音訊提交準則](../README.md)

## 可下載的全塔共用音效

本套件包含 31 個事件音效、24 個腳步變體與 2 個落地音，共 **57 個 Ogg Vorbis** 檔案，48 kHz、單聲道，合計 **389 KB**。以 SoundForge 4.5.0 離線程序合成，AI 協助設計及驗證，貢獻者為 [@waterdolphinkiller](https://github.com/waterdolphinkiller)。音檔依 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 釋出。

[音檔目錄](../../docs/demos/floor-001/audio/sfx/global/) · [事件與變體索引](../../docs/demos/floor-001/audio/sfx/global/manifest.json)

各樓層 Demo 可用 `../floor-001/audio/sfx/global/` 相對路徑引用音檔。事件表中的連結可逐一開啟音軌；腳步每種材質提供三個可輪播的變體。

## 1. 介面、系統與進度

| 事件 ID | 觸發與聲音方向 |
| :--- | :--- |
| [`ui-menu-swipe`](../../docs/demos/floor-001/audio/sfx/global/ui-menu-swipe.ogg)、[`ui-button-click`](../../docs/demos/floor-001/audio/sfx/global/ui-button-click.ogg)、[`ui-confirm`](../../docs/demos/floor-001/audio/sfx/global/ui-confirm.ogg)、[`ui-cancel`](../../docs/demos/floor-001/audio/sfx/global/ui-cancel.ogg) | 選單滑出、選取、確認與返回。以短玻璃／金屬音區分操作；開啟與關閉可共用一組音色。 |
| [`ui-action-denied`](../../docs/demos/floor-001/audio/sfx/global/ui-action-denied.ogg) | 操作已被明確拒絕時短促提示，例如門仍上鎖、金額不足、道具用完或結晶受區域規則限制。原因由畫面顯示，同一拒絕音可跨場景共用。 |
| [`ui-hp-warning`](../../docs/demos/floor-001/audio/sfx/global/ui-hp-warning.ogg) | 進入 HP 紅區（低於 20%）時，以低沉心跳或短脈動提醒，恢復後停止。 |
| [`sys-level-up`](../../docs/demos/floor-001/audio/sfx/global/sys-level-up.ogg)、[`sys-skill-unlock`](../../docs/demos/floor-001/audio/sfx/global/sys-skill-unlock.ogg)、[`quest-update`](../../docs/demos/floor-001/audio/sfx/global/quest-update.ogg) | 以同一家族的短音分辨升級、劍技解鎖與任務進度。任務提示只在狀態實際推進時播放，打開日誌或讀檔不重播。 |
| [`sys-safe-zone-block`](../../docs/demos/floor-001/audio/sfx/global/sys-safe-zone-block.ogg) | 安全圈判定阻擋攻擊時的低鳴與硬質共振，聽感可和命中、彈反分開。 |
| [`sys-teleport-gate`](../../docs/demos/floor-001/audio/sfx/global/sys-teleport-gate.ogg)、[`sys-polygon-shatter`](../../docs/demos/floor-001/audio/sfx/global/sys-polygon-shatter.ogg) | 轉移門成功啟動／穿越的空間震鳴，以及角色或怪物消散的多邊形碎裂聲。Boss 擊破的音樂段落見[全塔配樂索引](../bgm/README.md)。 |

## 2. 戰鬥與劍技

| 事件 ID | 觸發與聲音方向 |
| :--- | :--- |
| [`combat-skill-charge`](../../docs/demos/floor-001/audio/sfx/global/combat-skill-charge.ogg) | 劍技進入預備姿勢時，使用短而明確的系統啟動音，與兵器破空聲分開。 |
| [`combat-attack-tell`](../../docs/demos/floor-001/audio/sfx/global/combat-attack-tell.ogg) | 需要玩家及時反應的危險招式，在可辨識的前搖開始時發聲。各層可用拖斧、收緊鎖鏈或吸氣等符合動作的聲源，與動畫／地面提示指向同一階段。[試玩回報 #213](https://github.com/waterdolphinkiller/sao-100-floors/issues/213) |
| [`combat-slash-steel`](../../docs/demos/floor-001/audio/sfx/global/combat-slash-steel.ogg)、[`combat-thrust-rapier`](../../docs/demos/floor-001/audio/sfx/global/combat-thrust-rapier.ogg)、[`combat-impact-blunt`](../../docs/demos/floor-001/audio/sfx/global/combat-impact-blunt.ogg)、[`combat-hit`](../../docs/demos/floor-001/audio/sfx/global/combat-hit.ogg) | 用不同的冷兵器動作聲表現斬擊、刺擊與鈍擊。空揮只有破空聲；判定命中時才播放對應護甲、武器或目標的撞擊。可用音量與音高區分普通及較重命中。 |
| [`combat-parry-clang`](../../docs/demos/floor-001/audio/sfx/global/combat-parry-clang.ogg)、[`combat-guard-break`](../../docs/demos/floor-001/audio/sfx/global/combat-guard-break.ogg)、[`combat-weapon-break`](../../docs/demos/floor-001/audio/sfx/global/combat-weapon-break.ogg) | 成功彈反用清亮短金屬音；失衡破防用沉重撞響；耐久歸零才播放武器斷裂。三種結果可辨識。 |
| [`combat-dodge`](../../docs/demos/floor-001/audio/sfx/global/combat-dodge.ogg)、[`combat-switch-dash`](../../docs/demos/floor-001/audio/sfx/global/combat-switch-dash.ogg) | 用衣擺、腳步與急煞表現迴避／換位。Switch 的隊友喊聲或提示由有隊友接替的場景按需使用。 |

## 3. 探索、互動與生活技能

| 事件 ID | 觸發與聲音方向 |
| :--- | :--- |
| [`world-door-open`](../../docs/demos/floor-001/audio/sfx/global/world-door-open.ogg)、[`world-chest-open`](../../docs/demos/floor-001/audio/sfx/global/world-chest-open.ogg) | 門、機關或寶箱確實打開時，取木板、門閂或金屬扣件其中合適的聲音。可共用材質素材，靠節奏區分普通開門與開箱。 |
| [`item-pickup`](../../docs/demos/floor-001/audio/sfx/global/item-pickup.ogg)、[`gather-complete`](../../docs/demos/floor-001/audio/sfx/global/gather-complete.ogg) | 道具真正入袋，或採集成功時才發聲。拾取、領取獎勵及買賣成功可先共用一個短入袋音；採集動作另按材質配草葉或礦石聲。 |
| [`item-crystal-shatter`](../../docs/demos/floor-001/audio/sfx/global/item-crystal-shatter.ogg) | 回復、解毒、轉移結晶共用晶脆碎裂基底，需要區分效果時再加短尾音。受限時播放拒絕音並顯示原因，是否允許使用由遊戲判定。採用結晶語音指令的場景，可將喊聲作為附近角色聽得見的聲源。[結晶限制討論 #448](https://github.com/waterdolphinkiller/sao-100-floors/issues/448) |
| [`craft-anvil-strike`](../../docs/demos/floor-001/audio/sfx/global/craft-anvil-strike.ogg)、[`craft-quench-steam`](../../docs/demos/floor-001/audio/sfx/global/craft-quench-steam.ogg)、[`craft-cooking-sizzle`](../../docs/demos/floor-001/audio/sfx/global/craft-cooking-sizzle.ogg) | 打鐵、淬火與料理的基本擬音。工序成功產出時可沿用入袋音。 |

門、寶箱、採集與任務的提示和聲音應對應同一個實際事件。連按或讀檔時避免重播已完成的開箱、採集或發獎音。[互動物件 #416](https://github.com/waterdolphinkiller/sao-100-floors/issues/416) · [任務日誌 #414](https://github.com/waterdolphinkiller/sao-100-floors/issues/414)

### 材質腳步與落地

依各層 `environment.yaml` 的 `tactile_surfaces` 選用材質。跑步可先調整步頻與力度。

| 材質 | 腳步音檔 |
| :--- | :--- |
| 石板 | [01](../../docs/demos/floor-001/audio/sfx/global/footstep-stone-01.ogg) · [02](../../docs/demos/floor-001/audio/sfx/global/footstep-stone-02.ogg) · [03](../../docs/demos/floor-001/audio/sfx/global/footstep-stone-03.ogg) |
| 大理石 | [01](../../docs/demos/floor-001/audio/sfx/global/footstep-marble-01.ogg) · [02](../../docs/demos/floor-001/audio/sfx/global/footstep-marble-02.ogg) · [03](../../docs/demos/floor-001/audio/sfx/global/footstep-marble-03.ogg) |
| 木板／棧橋 | [01](../../docs/demos/floor-001/audio/sfx/global/footstep-wood-01.ogg) · [02](../../docs/demos/floor-001/audio/sfx/global/footstep-wood-02.ogg) · [03](../../docs/demos/floor-001/audio/sfx/global/footstep-wood-03.ogg) |
| 草地 | [01](../../docs/demos/floor-001/audio/sfx/global/footstep-grass-01.ogg) · [02](../../docs/demos/floor-001/audio/sfx/global/footstep-grass-02.ogg) · [03](../../docs/demos/floor-001/audio/sfx/global/footstep-grass-03.ogg) |
| 淺水 | [01](../../docs/demos/floor-001/audio/sfx/global/footstep-shallow-water-01.ogg) · [02](../../docs/demos/floor-001/audio/sfx/global/footstep-shallow-water-02.ogg) · [03](../../docs/demos/floor-001/audio/sfx/global/footstep-shallow-water-03.ogg) |
| 泥地／腐葉 | [01](../../docs/demos/floor-001/audio/sfx/global/footstep-mud-leaf-01.ogg) · [02](../../docs/demos/floor-001/audio/sfx/global/footstep-mud-leaf-02.ogg) · [03](../../docs/demos/floor-001/audio/sfx/global/footstep-mud-leaf-03.ogg) |
| 冰雪 | [01](../../docs/demos/floor-001/audio/sfx/global/footstep-snow-ice-01.ogg) · [02](../../docs/demos/floor-001/audio/sfx/global/footstep-snow-ice-02.ogg) · [03](../../docs/demos/floor-001/audio/sfx/global/footstep-snow-ice-03.ogg) |
| 空心金屬 | [01](../../docs/demos/floor-001/audio/sfx/global/footstep-metal-01.ogg) · [02](../../docs/demos/floor-001/audio/sfx/global/footstep-metal-02.ogg) · [03](../../docs/demos/floor-001/audio/sfx/global/footstep-metal-03.ogg) |
| 落地 | [草地](../../docs/demos/floor-001/audio/sfx/global/land-grass.ogg) · [石面](../../docs/demos/floor-001/audio/sfx/global/land-stone.ogg) |

## 4. 既有素材與遊戲接入

第 1 層的 [OGG 音效目錄](../../docs/demos/floor-001/audio/sfx/) 與 [SFX Bank](../../docs/demos/floor-001/sfx-bank.js) 可查到選單、NPC 提示、裝備、傳送、開門、迴避、揮擊與腳步。命中、成功彈反、回復結晶與多邊形碎裂也有[遊戲內合成實例](../../docs/demos/floor-001/audio-engine.js)。既有 Demo 可沿用原音效，新套件可按事件選用上表音檔。

接入時可優先試用 **危險前搖、操作拒絕、開箱／拾取結果**。任務、交易與生活技能接入各層時，再按實際事件補用。驗收時比對畫面與聲音的觸發時機，確認前搖不被配樂蓋過、彈反不會與普通命中混淆、被拒絕的操作不會播出成功聲。接入方式見[共用系統指引 S09](../../systems/integration/README.md#s09音效音樂與空間聲景)。
