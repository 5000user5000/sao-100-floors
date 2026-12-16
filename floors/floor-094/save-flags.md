---
floor: 94
doc_type: "save-flags"
ai_assisted: true
ai_role: "依三層主線整理本層讀寫的旗標和型別；經樓主校稿"
---

# 第 94 層存檔旗標與跨層對應（骨架）

> 對應上游 `systems/save-schema.json`（schema 1.0）。`world_flags` 的值只能是 boolean、string 或 number（`additionalProperties: { "type": ["boolean", "string", "number"] }`）；背包是 `inventory.items[]`，每筆只有 `item_id`、`qty`、`durability`、`enhance_level`、`crafted_by`。
> 跨層旗標由第 21、80、94 層的樓主一起定。**上游目前沒有共用存檔程式**，只有 RFC 草稿；各層 demo 各存各的（第 21、80 層 demo 沒有存檔）。這份只定名字、型別和讀寫方。

## 1. 本層寫入

| 旗標 | 型別 | 何時寫 | 誰讀 |
|---|---|---|---|
| `flag_f094_gate_activated` | boolean | 主線步驟 1：碰觸轉移門 | 本層（商隊和第 80 層的人上來的條件） |
| `flag_f094_hometown_recognized` | boolean | 有 `flag_f021_soran_tune_heard` 時，第一次碰到第 21 層選定的家鄉線索 | 本層 |
| `flag_f094_song_recognized` | boolean | 步驟 2：家人認出自家的歌（第一天黃昏玩家說出蘇蘭描述的家鄉，或隔天孫子領唱）。取代舊的 `flag_f094_flute_recognized` | 本層 |
| `flag_f094_home_song_heard` | boolean | 步驟 3 當晚：聽過家裡版 | **第 21 層結局** |
| `flag_f094_caravan_arrived` | boolean | 步驟 4：商隊進城，孫子領唱 | 本層 |
| `flag_f094_workshop_marks_seen` | boolean | 步驟 5：卡蓮看到工具和笛子上的記號跟她的拓片同一套 | 本層 |
| `flag_f094_lookout_seen` | boolean | 步驟 6：去過外緣望台（可選） | 本層 |
| `flag_f094_boss_defeated` | boolean | 步驟 8：打倒鍛場守像 | 本層 |
| `progression.cleared_bosses` 加入 `94` | 整數陣列 | 步驟 8：打倒鍛場守像 | **第 21 層結局** |
| `flag_f094_guiling_obtained` | boolean | 步驟 9：拿到「歸零」 | 本層；長線一的終點 |
| `flag_f094_flute_entrusted` | boolean | 步驟 10：家人把牆上那支笛子和多出的那一段交給玩家。取代舊的 `flag_f094_flute_held_by_family`、`flag_f094_flute_returned` | 本層（黃昏改成用唱的） |
| `flag_f094_main_completed` | boolean | 步驟 10：主線完成 | 只給本層自己用（支線解鎖等），第 21 層不讀 |

**作廢的旗標**（第二版，不要再用）：`flag_f094_flute_recognized`、`flag_f094_flute_held_by_family`、`flag_f094_flute_returned`。

## 2. 本層讀取（全部不是必要條件）

| 旗標 | 寫入方 | 本層怎麼用 | 沒有時 |
|---|---|---|---|
| `flag_f021_soran_tune_heard` | 第 21 層（看過火塘那一幕） | 家鄉線索的提示；步驟 2 黃昏認出笛聲、說出家鄉 | 沒有提示；步驟 2 等隔天孫子領唱；孫子帶萊因哈特的話上來 |
| `flag_f080_caravan_song_heard` | 第 80 層（聽過拉車版） | 步驟 2 黃昏只認得是拉車歌的開頭；步驟 4 提示這是拉車版 | 少這個提示 |
| `flag_f080_smith_clue_linked` | 第 80 層（卡蓮把歌和記號連起來）。取代舊的 `flag_f080_keepsake_identified` | 步驟 5 卡蓮多一句（拓片比對一律都有） | 少這一句 |
| `flag_f090_tuning_clue_found` | 第 90 層（上游已有，`floors/floor-090/quests/quest-f090-zero-degree-resonance.md`） | 步驟 9 葳妲說頻譜拓片上的字跡「很像」工坊舊單子上的字 | 少一段對話 |
| `flag_f021_home_flute_delivered` | 第 21 層（笛子交給蘇蘭了）【提案】 | 回到第 94 層時的反應，只留位置 | 沒有變化 |

## 3. 背包

| `item_id` | 屬於 | 本層 |
|---|---|---|
| `item-f094-wall-flute` | 本層 | 步驟 10 放進背包（`qty: 1`），關鍵物品，不能丟、不能賣。**第 21 層結局讀它** |
| `item-f094-guiling` | 本層 | 步驟 9 放進背包（`qty: 1`） |
| 守像的淬火鉗手甲（LA，id 待定） | 本層 | 打倒 Boss 時給玩家；`progression.last_attack_bonuses` 同時記一筆 |

`item-f021-soran-heirloom-flute` **不再用**：蘇蘭那支笛子一直在他身上，玩家拿不到。

## 4. 共用存檔要做到的事（本層照遵守）

- 換樓層、關掉再開都還在；本層寫的旗標和物品，回到第 21 層讀得到。
- **存檔時原樣保留自己不認得的物品和旗標**。本層存檔不能蓋掉 `world_flags` 或 `inventory.items` 裡別層的東西（上游第 15 層 demo `docs/demos/floor-015/world-data.js` 第 652 行會蓋掉背包，是反例）。
- `item-f094-wall-flute` 只能有一支，不能丟、不能賣：schema 沒有這種欄位，本層在丟棄和販售介面擋下。
- 第 80 層的三個 `roster` 旗標不能動（第 90 層在讀），本層也不讀。

## 5. 還沒有共用存檔時

- 本層照常可以完整玩完（每個讀取旗標都有「沒有時」的寫法）。
- 第 21 層結局演不出來。備案【提案】：第 94 層通關後直接接一段結局過場；本層先不做，等樓主決定。
