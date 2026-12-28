---
quest_id: "quest-f026-walk-where-they-walk"
floor: 26
strata_act: 3
title_zh: "走牠們走的地方"
title_en: "Walk Where They Walk"
quest_type: "主線戰役"
estimated_duration_min: 180
cross_floor_thread: ""
prerequisites:
  - "從第 25 層的樓梯或領頭羊鎮的轉移門抵達本層"
  - "建議等級 Lv.40–43。第一、四、六幕沒有戰鬥，第三幕可以不戰鬥"
world_flags_set:
  - "flag_f026_sat_under_tree"
  - "flag_f026_lamb_returned"
  - "flag_f026_lamb_name" # 字串：玩家替小羊取的名字
  - "flag_f026_trust_longfold"
  - "flag_f026_dead_root_found"
  - "flag_f026_stripped_bark_seen"
  - "flag_f026_halden_shown_root"
  - "flag_f026_goats_moved"
  - "flag_f026_goats_kept"
  - "flag_f026_hill_shared"
  - "flag_f026_crook_received"
  - "flag_f026_old_ram_defeated"
  - "flag_f026_seed_received"
flag_rules:
  flag_f026_lamb_name:
    requires_flags: ["flag_f026_lamb_returned"]
  flag_f026_trust_longfold:
    requires_flags: ["flag_f026_lamb_returned"]
  flag_f026_halden_shown_root:
    requires_flags: ["flag_f026_dead_root_found", "flag_f026_stripped_bark_seen", "flag_f026_trust_longfold", "flag_f026_trust_eastfallow", "flag_f026_trust_beamwright"]
  flag_f026_goats_moved:
    requires_flags: ["flag_f026_dead_root_found", "flag_f026_stripped_bark_seen"]
    excludes_flags: ["flag_f026_goats_kept", "flag_f026_hill_shared"]
  flag_f026_goats_kept:
    requires_flags: ["flag_f026_dead_root_found", "flag_f026_stripped_bark_seen"]
    excludes_flags: ["flag_f026_goats_moved", "flag_f026_hill_shared"]
  flag_f026_hill_shared:
    requires_flags: ["flag_f026_dead_root_found", "flag_f026_stripped_bark_seen", "flag_f026_halden_shown_root"]
    excludes_flags: ["flag_f026_goats_moved", "flag_f026_goats_kept"]
  flag_f026_crook_received:
    trigger: "樹下會議結束以後，不論結果是哪一個"
  flag_f026_old_ram_defeated:
    requires_flags: ["flag_f026_crook_received"]
  flag_f026_seed_received:
    requires_flags: ["flag_f026_old_ram_defeated"]
    phases: ["evening"]
    trigger: "日落時，在大樹底下坐著"
ai_assisted: true
ai_role: "層主定下大樹、羊群、牧羊人與斥候的基調，並選定由玩家替小羊取名；分幕、台詞與規則由 AI 補寫，層主已讀完英文版，中文稿待雙語核對"
ai_workflow: "依 README.md 第 2、3 節與三張人物卡擴寫，再逐條核對旗標、時段與樹下的規矩"
human_curator: "@justatipfromthedeadsequoiatree"
human_reviewed: false
---

# 📜 劇本與任務：走牠們走的地方

> 霍登知道，卻沒說。芮恩說了，說的卻是別人改過的話。現在換你知道了。

## 1. 劇情核心與情感張力（Synopsis & Stakes）

這條主線從一句話開始：「走牠們走的地方。」走在前面的羊，正在啃死抓住土地的那棵樹。三座村各拿著一塊真相，都拼錯了，只有霍登看得最清楚，也只有他不說。

證據最後到了玩家手上。說不說、由誰來說，都由玩家決定。三條路都走得通，每一條都有人付出代價。

## 2. 觸發條件與感官開場（Trigger & Sensory Opening）

- **觸發**：第一次上山，在山頂附近遇見霍登。他看一眼玩家的靴子，再看看前面的草地，說：「走牠們走的地方。」任務記錄就只有這一行。
- **感官**：第一次抵達時，畫面從午後開始。太陽是暖的，空氣是冷的，羊鈴忽近忽遠。快到山頂時，地面忽然平了，整層在腳下打開。
- **樹下的規矩**：樹冠底下（半徑 60 m）不出現任務提示，任務記錄也不更新。第一次坐下，寫入 `flag_f026_sat_under_tree`。沒有人叫玩家坐，所以這一步可以略過，不影響後面的主線。
- **答案一直在眼前**：從樹下往東看，東側的枝是空的；同一個方向的麥田裡，有幾塊圓形的暗影。第一次看只覺得漂亮，查清楚以後再回來看，才會發現它們連成一條線。

## 3. 分幕劇本與有代價的分支矩陣（Scenes & Meaningful Branches）

### 第一幕：坐一會兒（沒有戰鬥）

1. 上山，遇見霍登，走到樹下。想坐多久都可以。
2. 進領頭羊鎮。芮恩坐在旅店門口打招呼，有人問路，芮恩就講一個笑話。
3. 鎮外的矮石牆上有一道新的裂縫，離最近的屋子還有 40 m [暫定]。

### 第二幕：少了一隻

- **起頭**：霍登在數羊。數完，他沒有看玩家，只說：「刺果，少了一隻。」要不要去找，由玩家自己決定。
- **尋找**：小羊走離了羊群的路，往東坡外圍去了。三隻丘狐（Lv.41）跟在後面。可以打，也可以丟石頭或大喊把牠們趕開，60 秒內不會回來 [暫定]。
- **第一次塌陷**：霍登的羊群就在 60 m 內吃草，四步示警第一次完整出現。跟著羊跑就沒事，但小羊不懂，會掉下去。
- **坑底**：鉚接鋼板、斷掉的枯根，和一隻發抖的小羊。這時候，還沒有人知道枯根代表什麼。
- **爬出去**：抱著小羊的人兩手都沒空，不能拔武器，爬上去約 25 秒。掘坑獾（Lv.43，菁英）聞到新坑，會在半路挖進坑底，其他人要擋住牠。單人時，牠會晚 15 秒才到 [暫定]。
- **帶回來**：霍登蹲下來看了看小羊的腳，說：「刺果，小的回來了。我還以為找不回來了。」停了一下，又說：「誰找回來的，誰取名。」
  - 玩家輸入名字，存進 `flag_f026_lamb_name`。不想取也可以，牠就一直叫「小的」。
  - 寫入 `flag_f026_lamb_returned` 與 `flag_f026_trust_longfold`。
  - 從此以後，在樹下坐滿 45 秒時，走過來趴下的就是這隻小羊。

### 第三幕：三座村（順序不限）

每座村都知道一件對的事，也都弄錯了一件事。

| 地方 | 誰 | 知道的 | 以為的 |
|:---|:---|:---|:---|
| 東麥村 | 艾妲 | 哪塊田先沉，沉得最快的都離羊最近 | 是羊踩沉的 |
| 梁木村 | 布蘭姆（補地隊工頭） | 每個坑裡都有枯根，乾得可以當柴燒 | 是坑把根弄斷了 |
| 牧鈴村 | 村裡的人 | 今年山羊特別愛往東坡跑 | 那邊的草比較好 |
| 山丘上 | 霍登 | 山羊在啃樹皮 | 會死的只有那棵樹。他不說 |

- **枯根**：在任何一個坑裡拿起一截枯根，掰斷它，斷口全是粉，一點水氣都沒有。坑是昨天才開的，根早就枯了。寫入 `flag_f026_dead_root_found`。
- **東坡**：樹幹這一側的皮被啃掉了一大片，露在地面上的根有新的齒印。幾隻山羊站在低枝上，還在啃。寫入 `flag_f026_stripped_bark_seen`。
- **霍登旁邊**：看過樹皮以後，在他身邊安靜站一會兒，會聽見他說：「又在啃了。……別這麼看我。」玩家由此知道，他早就知道了。
- **拼起來**：兩樣東西都看過以後，離開樹冠範圍，任務記錄會多一行：「根先枯，地才空。」回到山頂再看一次，枯枝、齒印和田裡的暗影都在同一個方向。
- 支線《[會下沉的田](./quest-f026-the-sinking-field.md)》和《[每天早上的坑](./quest-f026-the-holes-every-morning.md)》在這一幕開放，分別得到東麥村與梁木村的信任。

**帶霍登去看（可選，要先有三座村的信任）**：帶他到一個還沒填的坑邊，把枯根遞給他。他掰斷它，看了很久，然後說：「刺果，不只是樹。」寫入 `flag_f026_halden_shown_root`。他到這時才明白，會垮的不只是那棵樹。

### 第四幕：樹下會議

枯根和樹皮都看過以後的某個夜裡，東麥村的穀倉沉了一半，沒有人受傷。隔天，艾妲走到牧鈴村村口，要三座村開會。地點選在大樹底下：離三座村差不多遠，而且那裡的地從來不沉。

從這天起，大家每天午後都在樹下等玩家。想先做完支線，或先帶霍登去看枯根，晚幾天再來也可以。

玩家走到樹下，會議才開始。羊就在附近吃草，鈴聲沒有停。霍登站在樹冠邊上，沒有走進來。

> **艾妲**：「不是羊走，就是我們走。我量過了。」
> **牧鈴村的老人**：「羊走了，牧鈴村還剩什麼？」
> **布蘭姆**：「先看證據。我這裡有四百多個坑。」

玩家把枯根放在草地上。做過《[每天早上的坑](./quest-f026-the-holes-every-morning.md)》的話，布蘭姆會依約拉來一整車枯根。他掰斷一截，說：「坑是昨天開的，根早就乾了。是根先枯，地才空。」（沒做過這個支線的話，他會先愣一下，再補一句：「所以我搞反了，四百多次。」）羊沒有踩沉任何一塊田。

艾妲看看霍登，再看看你：「根是怎麼枯的？」

樹下沒有選單，也沒有倒數。玩家用動作回答：

| | 你說出來 | 你也不說 | 等霍登自己說 |
|:---|:---|:---|:---|
| **動作** | 往東坡走，大家會跟過來 | 在草地上坐下 | 走到霍登身邊，陪他站著 |
| **條件** | 無 | 無 | `flag_f026_halden_shown_root` |
| **接下來** | 大家看見被啃光的樹皮。艾妲摸了摸齒印：「原來是啃的。我還以為是踩的。」霍登看著你，一句話也沒說 | 艾妲等了很久，說：「根不會自己枯。」沒有人接話。散會以後，霍登向你點了一下頭 | 霍登第一次走到樹冠底下，一路走到樹幹旁，看著艾妲說：「山羊啃的。我早就看見了。」艾妲說：「怪羊沒錯。說是踩的，我錯了。」 |
| **結果** | 羊群遷往北緣石脊 | 羊群留下 | 三座村各讓一步 |
| **旗標** | `flag_f026_goats_moved` | `flag_f026_goats_kept` | `flag_f026_hill_shared` |

各讓一步時，布蘭姆拍了拍快蓋好的會館樑柱：「好木頭。做圍欄也很好。」

三條路的代價、物價與野外變化，見 [`README.md`](../README.md) §3。

羊群遷走以後才做的支線，聽不到羊鈴，也遇不到霍登和他的羊。只有《[夜裡的燈籠](./quest-f026-the-lantern-at-night.md)》最後一幕例外。

**反悔**：走到樹皮前折返、坐下後 10 秒內站起來，或從霍登身邊走開，都不算數 [暫定]。坐下的人，艾妲會再問一次。

**無障礙**：每個動作都有對應的互動鍵。字幕會寫出艾妲正看著誰；看不見畫面的玩家，也能從字幕知道輪到自己回答。

### 第五幕：空響塔

1. 會議以後，霍登把牧杖交給玩家，寫入 `flag_f026_crook_received`。三條路的交法不同，見 [`npc-halden.md`](../npcs/npc-halden.md)。
2. 塔門前，芮恩已經在那裡等了。這一次沒有笑話，只說：「跟我來。」
3. 四個節點見 [`README.md`](../README.md) §1。枯根階上的粉筆記號：在《[夜裡的燈籠](./quest-f026-the-lantern-at-night.md)》裡學過記號的人（`flag_f026_chalk_marks_learned`），看得懂哪裡能踩；沒學過的人，會先注意到芮恩手指上的白粉。
4. 靜層沒有風，芮恩壓低聲音：「這裡連講話都有回音。用敲的。」
5. 塔頂是守塔公羊・蒼角，見 [`boss.md`](../boss.md)。擊敗後寫入 `flag_f026_old_ram_defeated`。
6. 回到塔下，霍登和芮恩的反應，見兩人的人物卡。

### 第六幕：回到樹下

日落前走回山頂，坐在第一次坐的地方。第一次沒坐過也沒關係，坐哪裡都可以。這裡一樣沒有提示。

| 坐著的時候 | 羊群遷走 | 羊群留下 | 各讓一步 |
|:---|:---|:---|:---|
| 看見 | 東側冒出新葉 | 東側是枯枝 | 新葉，和一圈圍欄 |
| 聽見 | 只有風 | 一整片羊鈴 | 稀稀落落幾聲鈴 |
| 誰來了 | 沒有人 | 你取名的那隻小羊 | 那隻小羊。霍登坐在樹幹的另一邊，背對著你，一句話也沒說。刺果趴在你們中間 |
| 天黑以後 | 西邊少一座村的燈 | 東邊少一座村的燈 | 三座村都亮著 |

最後一點光離開樹冠的時候，一顆種子落進手裡，寫入 `flag_f026_seed_received`。它的樣子跟著選擇變，見 [`README.md`](../README.md) §3。

站起來，介面回來。任務記錄裡沒有「完成」兩個字，只剩下第一天的那一行：

> 走牠們走的地方。

## 4. 世界狀態變更、獎勵與跨層伏筆（World Flags & Ripple Effects）

- **三選一互斥**：`flag_f026_goats_moved`、`flag_f026_goats_kept`、`flag_f026_hill_shared` 只會寫入一個，決定野外、物價、聲音與尾聲，不改變 Boss 強度。
- **本任務新增的旗標**：`flag_f026_lamb_name`（字串）與 `flag_f026_halden_shown_root`。其餘旗標與 [`README.md`](../README.md) §3 相同。
- **獎勵**：霍登的牧杖（劇情工具）與大樹的種子（`key_item: true`），都沒有戰鬥數值。經驗值與 Col 依第三幕標準 [暫定]，不另外發裝備；Last Attack 獎勵見 [`boss.md`](../boss.md)。
- **跨層伏筆**：空響塔的樓梯口飄下第 27 層的暖霧。種子可以種到其他樓層的構想，要各層層主同意，另案處理，見 [`README.md`](../README.md) §8。
