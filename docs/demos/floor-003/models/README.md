# 第 3 層 Demo 試接用模型（減面版）

這十個檔案都是從全塔共用模型減面而來，只供第 3 層 Demo 試接。生物、居民與劍士載入失敗時，遊戲會回退程序模型；寶箱、任務板與石門載入失敗時就不顯示，互動點還在，任務照樣能做。

## 生物

| 本層檔案 | 來源（ACL ID） | 來源路徑 | 原檔 → 本檔 | 授權 |
|---|---|---|---|---|
| `spider_f003.glb` | `monster_armored_cave_spider`（迷宮洞窟鎧甲巨蛛） | `docs/shared/models/monsters/monster_armored_cave_spider.glb`（sha256 `2b5e7ff2…`） | 95,000 面／1,964 KB → 9,000 面／245 KB | CC BY-SA 4.0，作者待查（見 `docs/shared/models/README.md`） |
| `dark_elf_f003.glb` | `monster_dark_elf_swordswoman`（暗黑精靈女劍士） | `docs/shared/models/monsters/monster_dark_elf_swordswoman.glb`（sha256 `7befc976…`） | 95,000 面／1,816 KB → 20,000 面／287 KB | CC BY-SA 4.0，作者待查（同上） |

## 居民與劍士

| 本層檔案 | 來源 ID | 來源路徑 | 原檔 → 本檔 | 本層角色 |
|---|---|---|---|---|
| `npc_guard_f003.glb` | `npc_town_gate_guard` | `docs/shared/models/npcs/`（sha256 `22cc26d3…`） | 45,960 面／700 KB → 14,000 面／254 KB | 公會書記官、拉姆、托爾 |
| `npc_smith_f003.glb` | `npc_female_blacksmith_classic` | `docs/shared/models/npcs/`（sha256 `419f08c5…`） | 195,218 面／2,528 KB → 14,000 面／242 KB | 工匠之樹的鐵匠、瑪蒂達 |
| `npc_merchant_f003.glb` | `npc_potion_crystal_merchant` | `docs/shared/models/npcs/`（sha256 `c52ef1ea…`） | 196,810 面／2,525 KB → 14,000 面／227 KB | 結晶商人、歐文 |
| `npc_ranger_f003.glb` | `npc_intel_ranger` | `docs/shared/models/npcs/`（sha256 `a60191ce…`） | 147,534 面／2,378 KB → 13,000 面／262 KB | 斥候 |
| `npc_light_knight_f003.glb` | `npc_assault_light_knight` | `docs/shared/models/npcs/`（sha256 `9f2ef154…`） | 180,528 面／2,621 KB → 14,000 面／256 KB | 兩大公會的路人、同行的隊員、森林精靈騎士 |

## 道具與建物

| 本層檔案 | 來源 ID | 來源路徑 | 原檔 → 本檔 | 本層位置 |
|---|---|---|---|---|
| `prop_chest_f003.glb` | `prop_labyrinth_iron_chest_closed` | `docs/shared/models/props/`（sha256 `bdb4e1dc…`） | 94,998 面／1,808 KB → 4,000 面／134 KB | 女王巢穴的寶箱 |
| `prop_quest_board_f003.glb` | `prop_guild_quest_board` | `docs/shared/models/props/`（sha256 `afe577f4…`） | 95,000 面／1,999 KB → 5,000 面／144 KB | 茲姆福特的公會任務板 |
| `landmark_ruins_f003.glb` | `landmark_labyrinth_ruins_entrance` | `docs/shared/models/landmarks/`（sha256 `005eb4ee…`） | 95,000 面／1,984 KB → 9,000 面／270 KB | 石化巨樹根部的迷宮入口 |

以上八個檔案同樣是 CC BY-SA 4.0，作者待查，依 `docs/shared/models/README.md` 的條款以相同授權再散布。

## 修改內容

- 用二次誤差邊收縮減面（保留 UV），基底色貼圖縮成 1024 以下，法線和金屬粗糙度貼圖縮成 512 以下。之後轉成 WebP，並做 meshopt 壓縮。
- 檔案本身沒有重新設計外形。遊戲執行時另外做了這些改動：
  - 居民與劍士依角色調整身高、體型與布料顏色，並加一點柔和補光。
  - 女王蜘蛛沿用同一隻蜘蛛，放大後改成黑金色，再加上程序製作的腹囊與金冠。

## 本層怎麼用

- 蜘蛛：在 `art.js` 載入時切出 8 條腿，依方位綁到髖骨，再用交替步態擺動。`foes.js` 的女王蜘蛛也用這一份。
- 黑暗精靈騎士、居民與劍士：用共用的 `docs/shared/models/rig-loader.js`（S03 `buildAutoSkinnedHumanoid`）自動綁 11 骨。會戰鬥的角色在右手插槽掛上劍。居民的載入與動作在 `people.js`。
- 森林精靈騎士改用 `npc_light_knight_f003.glb` 換色，不再是純程序模型；載入失敗時才退回程序模型。
- 守層 Boss、野外 Boss 和場景仍是程序模型。
- 所有角色都是通用造型，沒有對應或重現原作角色的外貌。

## 待確認

- 原作者署名待查。ACL 對兩隻生物都註記「未確認跨層可用」，所以這只是試接，沒有改動全塔登記。
- 正式採用前需要真人審校。human_reviewed: false
