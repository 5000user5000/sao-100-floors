---
rfc_id: "RFC-0003"
title: "全塔 3D 客戶端鍵鼠操作標準修訂與統一提案"
author: "@CyberNovaPixelPulse"
status: "Draft"
created: "2026-12-15"
ai_assisted: true
ai_role: "Codex 協助盤點、隔離測試與撰寫，Claude Code 協助審稿。提案人已閱讀並確認 v0.7。"
human_curator: "@CyberNovaPixelPulse"
affects:
  - "TECH_STACK_AND_ENGINE_MANUAL.md"
  - "docs/shared/"
  - "docs/demos/"
---

# RFC-0003 全塔 3D 客戶端鍵鼠操作標準修訂與統一提案

**草案 v0.7**　請評議共同鍵義、各層如何接收動作，以及閃避與飛行方案。正式接入與試玩另案進行。

## 1. 動機與背景（Motivation）

本提案接續 [Issue #297](https://github.com/waterdolphinkiller/sao-100-floors/issues/297)，請社群決定是否修訂技術手冊 §9，以及舊操作必須通過哪些測試才能切換。

在第 1 層，玩家於[城鎮](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-001/town-world.js#L2084-L2097)按 E 互動、Space 跳躍，走進 [Boss 房](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-001/game.js#L1469-L1481)就變成 E 劍技、Space 閃避。換到第 55 層，按 [Q 會要求回復](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-055/js/systems/input.js#L81-L91)，[符合條件時會消耗道具](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-055/js/systems/interaction.js#L76-L84)。

**提議以《原神》PC 鍵鼠配置作為全塔起點。** 城鎮、野外與獨立 Boss 房共用同一份設定。預設 F 互動、Q 爆發技，改鍵後所有場景一起生效。沒有互動目標或未裝備該技能時，不借鍵給別的動作。

## 2. 具體方案（Proposal）

### 技術手冊 §9 現行標準與修訂對照

[現行 §9](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/TECH_STACK_AND_ENGINE_MANUAL.md#L532-L534) 已規定跨端操作。下表提議修訂鍵鼠部分，採納前仍依現行手冊。各層程式差異另見第 3 節。

| 現行官方規範 | 提議預設 | 原功能去向 | 驗收 |
| --- | --- | --- | --- |
| WASD 移動 | 維持 | 同一移動動作 | 持續移動進出戰鬥，方向不變，放開即停 |
| 左鍵斬擊／蓄力劍技 | 維持 | 原短擊及蓄力判定 | 單次與蓄力不重複出招，取消不補發 |
| 右鍵彈反 | 衝刺／疾跑 | 彈反改用輪盤或專用入口 | 右鍵不彈反，另驗原彈反判定 |
| Space 閃避 | 跳躍 | 左 Shift 或右鍵閃避，時機待議 | Space 不翻滾，兩入口沿用原消耗及無敵判定 |
| Q 呼叫 Switch! | 爆發劍技 | 換手改用輪盤或隊友列 | Q 不換手，換手不切換可控角色、不施放爆發 |
| Tab 鎖敵 | 快捷輪盤 | 鎖敵改為輪盤選項或目標控制 | 只開輪盤不改目標，明確選取才切換鎖定 |
| F 捏結晶 | 互動 | 結晶改用輪盤、道具格或主動裝入 Z | F 不使用結晶，合法使用只生效一次 |

### 共用輸入如何接到各層（提議）

鍵鼠事件只進入一個客戶端入口。共用模組依玩家設定把按鍵轉成動作，樓層依當下狀態判定能否執行。例如按 F 產生 `world.interact`，在市集交由原互動程式找目標，王房沒有互動功能就提示未支援。不得再把同一事件交給舊 F 的回復邏輯。鍵碼不寫入世界包，不要求 The Seed 核心處理按鍵。

| 介面草案 | 責任與驗收 |
| --- | --- |
| `actions` | 列出場景能接收的動作。依動作及階段判斷是否支援，例如衝刺短按可翻滾，長按是否能疾跑另判。 |
| `dispatch({id, phase, time, …})` | 只傳動作、階段、單調毫秒時間及必要參數。單次用 `fire`，短按用 `tap`，持續操作用 `start` 或 `hold`，結束用 `stop`。待選、取消、停用和遊標顯示由輸入端處理。 |
| `accepted`、`rejected`、`unsupported` | 分別代表已受理、條件不符、無此功能或階段。每次派送只回傳一種結果。已受理仍要另外驗證生效、命中、消耗和時限，禁止自動重送。 |
| `reset(reason)` | 清除持續輸入及未確認的意圖。遊戲已受理的緩衝、動作、庫存與冷卻仍依原場景規則結算。 |

依[共用選單說明](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/shared/aincrad-ui/README.md#L16-L22)，樓層自行處理快捷鍵與存檔。建議由樓層通知登入中、場景就緒、面板開關、換人及換場，狀態改變時立即同步，不等下一個按鍵。[略過登入](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/shared/link-start-login.js#L368-L383)也要完成場景準備。按鍵計時由客戶端逐幀推進，遊戲判定沿用原時鐘。

**新舊入口互斥。** 能卸載舊監聽時先卸載、清空暫態再接入。切回舊版也要忽略尚未放開的重複鍵，必須重新按下才動作。像第 1 層[建構時](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-001/game.js#L746-L753)即綁定[匿名監聽](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-001/game.js#L1450-L1467)的頁面，應在註冊前選擇版本，回退時重載原版。不能只靠 `preventDefault()`。保留手把、觸控及原技能控制項。故障時停止新入口、顯示原因及回退方式，避免重播可能已扣資源的指令。

**隔離驗證的界線。** 以第 1、40 層原有判定片段及第 32 層本機探索原型，確認同一組動作可分別接入。第 1 層彈反入列後在第 140 ms 恢復可行動仍能啟動，141 ms 已逾期。第 40 層[允許硬直中換手](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-040/encounter.mjs#L95-L102)。另做一組換手比較，指令送達時前搖剩 30 ms，僅改隊友起點。玩家在 (0,8)、敵人在 (0,5) 朝向零，原地推進 50 ms。隊友從 (1,9) 出發能攔截，從 (9,9) 出發則玩家受傷。輪盤選取時間未計入比較。以上是指定條件下的合成事件，未測實際跨頁、瀏覽器或真人操作，無法據此決定上線。

### 即時動作試行條件（提議）

先測不增加預設鍵的入口，另測玩家自行改綁的直按鍵。以下方向是輪盤內的選項，沒有全域方向鍵捷徑。輪盤位置固定，功能缺席時留空。戰鬥中不暫停、不減速，也不延長判定時間。

| 動作 | 候選入口 | 實戰時限及成功判定 |
| --- | --- | --- |
| 彈反 `combat.parry` | 輪盤 ↑ 或防禦按鈕 | 可辨識前搖後、可彈的攻擊命中前啟動，命中時觸發成功判定。第 1 層[入列最多等 0.14 秒](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-001/game.js#L1483-L1498)，[啟動後有效 0.28 秒](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-001/game.js#L1526-L1530)，兩者都不能當成玩家的反應時限 |
| 換手 `party.switch` | 輪盤 ← 或隊友列 | 以實際可受理為起點，換手窗關閉前送達，指定攻擊結算前或當下確認接手。第 1 層驗[仇恨轉移](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-001/game.js#L1539-L1547)，第 40 層驗[攔截事件 `block`](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-040/encounter.mjs#L146-L152)，單有 `swap` 不算 |
| 鎖敵 `combat.lock` | 輪盤 → 或目標控制 | 下一次指定攻擊取樣前鎖定或解除，核對鎖定狀態、準星與鏡頭。多目標另驗選敵。第 1 層解鎖後仍可自動面向唯一敵人 |
| 結晶 `item.crystal` | 輪盤 ↓、道具格或玩家選配 Z | 從允許使用到預定致命傷前回復一次。有庫存者減一，第 30 層的[結晶回復不計庫存](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-030/game.js#L96-L110)，另驗效果。禁用、取消及 Z 已占用時不得誤耗 |
| 閃避 `move.sprint` | 左 Shift 或右鍵，分測 A、B | 以原本會命中的攻擊校準，命中前執行，該幀由原迴避機制成功避開。另測單純疾跑的消耗及冷卻 |

**閃避的兩個候選方案**　按鍵相同，全塔只採一種判定。以下暫用 180 ms 區分短長按，未決定採哪一種。

| 方案 | 操作 | 分開驗收 |
| --- | --- | --- |
| A 放開判定 | 未達門檻就放開才嘗試閃避。達門檻只疾跑。 | 驗證放開是否趕得上命中。長按不得閃避或扣除閃避資源。 |
| B 按下判定 | 首次按下立即嘗試閃避。按住達門檻再依原規則接續疾跑，放開不補閃避。 | 驗證提前提交能否救回誤時的操作。若只想疾跑卻觸發非預期閃避、消耗閃避資源或進入閃避冷卻，記為失敗，不能直接採用。 |

**已知風險**　用第 1 層[原有判定](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-001/game.js#L2015-L2025)做隔離測試。固定位置，假設按下後 100 ms 命中，舊版按下即閃避能避開。A 在 80 ms 放開有效，預定 120 ms 放開時已來不及。B 在兩組都能避開，但在只想疾跑的案例也立即[進入閃避動作](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-001/game.js#L1531-L1535)，未通過單純疾跑檢查。輪盤彈反在 80 ms 確認成功，120 ms 確認則已受傷。這是指定時序的反例，未測真人成功率、實際接跑與體力。兩方案目前都不宜直接上線。

**重現條件**　腳本未隨本 PR 提交。玩家在 (0, 0)，HP 500，初始可行動，敵人在 (1, 2)，皆為地面 x、z 座標。敵方攻擊設為第一階段的 `strike`、`cleave`，`boss.timer = 0.32`。從 0 ms 按下，每 10 ms 先送指定輸入，再依序推進玩家計時與敵方判定，到首次命中為止。輪盤組於 20 ms 選 ↑。另以無敵時間與動作狀態確認長按是否先觸發閃避。

**疾跑時要彈反**　按著左 Shift 再按 Tab 會交給瀏覽器，無法開啟輪盤。分測兩條路徑。第一條先鬆開已進入疾跑的左 Shift，再按 Tab 選 ↑。第二條按住右鍵疾跑時直接按 Tab 選 ↑。兩條都從同一個敵方前搖開始計時，包含鬆鍵、選取和放開 Tab 的時間。各自核對是否保留前進及趕上命中。另測純鍵盤與畫面按鈕，不能用滑鼠成績替代純鍵盤。其餘三個輪盤動作也依各自時限分測。

**怎麼測**　先用原操作確認情境可重現，記錄提示、合法起點、輸入、受理、生效與截止。保留各場景的原始計時方式，對齊同一取樣時間軸後才比較。缺提示、時鐘不明或結果無法辨別就列待驗。每個場景、動作、裝置、候選入口分開記錄，固定存檔、敵方動作及幀率範圍。

**建議門檻**　原版、新預設、玩家自訂各做 10 次，兩個新配置各至少成功 9 次且不低於原版。兩個新配置均須零誤耗、零雙觸發。原版缺少可比入口時列待驗。另測持續移動、鎖鼠及純鍵盤。必要操作不可達就不能移植，改鍵的成績不能代替預設成績。

**補鍵條件**　先修正事件或介面缺陷再複測。閃避 A、B 若都失敗，先保留舊版並回提判定方式，不強制二選一。若所有無新增鍵候選仍未達標，保留舊版入口、暫停該頁移植，附失敗紀錄、候選直按鍵及衝突檢查回提社群。決議後才更新共用鍵表，探索與戰鬥同步套用並重測。

### 預設鍵位

參照 [KeyBindr PC 操作表](https://keybindr.app/templates/genshin-impact) 和 [鍵鼠與鏡頭操作說明](https://ntgame.com/en/genshin/controls/)。這兩份是第三方整理。輪盤方向、按壓門檻與舊檔處理都是本案試行建議。只啟用場景已支援的功能，沒有對應系統就保留位置，不為配鍵新增玩法。

| 類別 | 預設輸入 | 動作識別碼 | 操作與提示 |
| --- | --- | --- | --- |
| 移動 | W | `move.forward` | 按住前進 |
| 移動 | A | `move.left` | 按住左移 |
| 移動 | S | `move.back` | 按住後退 |
| 移動 | D | `move.right` | 按住右移 |
| 移動 | 左 Ctrl | `move.pace` | 單按或按住 WASD 再點按，切換走跑 |
| 移動 | 左 Shift／滑鼠右鍵 | `move.sprint` | 衝刺閃避、長按疾跑，分測 A／B |
| 移動 | Space | `move.jump` | 向上跳躍，支援二段跳時再按。飛行候選為按住上升 |
| 移動 | X | `move.drop` | 攀爬中鬆手落下。飛行候選為按住下降 |
| 鏡頭 | 移動滑鼠 | `camera.look` | 轉動視角 |
| 鏡頭 | 滾輪 | `camera.zoom` | 調整視距 |
| 鏡頭 | 滑鼠中鍵 | `camera.focus` | 點按重置鏡頭，長按進入觀察，放開結束 |
| 戰鬥 | 滑鼠左鍵 | `combat.attack` | 普攻沿用原操作的按下或放開時點，支援蓄力時長按蓄力、放開出招 |
| 戰鬥 | E | `combat.skill` | 一般劍技，支援時可長按 |
| 戰鬥 | Q | `combat.burst` | 爆發劍技，未達條件不發動 |
| 戰鬥 | R | `combat.aim` | 切換瞄準模式，無對應功能時停用 |
| 互動 | F | `world.interact` | 拾取、交談、操作提示目標或確認選項 |
| 互動 | Z | `item.gadget` | 點按使用已裝備的快捷道具，長按選擇道具 |
| 互動 | T | `world.special` | 使用畫面提示的特殊機關操作 |
| 互動 | V | `quest.navigate` | 任務導航，長按查看當前目標 |
| 互動 | P | `challenge.exit` | 提出放棄挑戰，確認後才離開 |
| 隊伍 | 1／2／3／4 | `party.select` | 切換至對應位置的可控角色 |
| 隊伍 | 5 | `party.guest` | 特殊隊伍才啟用第五位 |
| 隊伍 | 左 Alt+1／左 Alt+2／左 Alt+3／左 Alt+4 | `party.burst` | 切換可控角色並發動其爆發技 |
| 介面 | 左 Alt | `ui.cursor` | 按住顯示游標，鎖鼠時用虛擬游標 |
| 介面 | Tab | `ui.wheel` | 按住開快捷輪盤，放開確認選取，未選取則取消 |
| 介面 | Esc | `ui.back` | 一般狀態返回一層，無面板時開主選單。鎖鼠時先解除鎖定 |
| 介面 | B | `ui.inventory` | 背包 |
| 介面 | C | `ui.character` | 角色、裝備與技能 |
| 介面 | M | `ui.map` | 地圖 |
| 介面 | J | `ui.quests` | 任務 |
| 介面 | L | `ui.party` | 隊伍配置 |
| 介面 | O | `ui.friends` | 好友，線上功能限第 100 層 |
| 介面 | Enter | `ui.chat` | 開啟聊天，線上功能限第 100 層 |
| 介面 | G | `ui.tutorial` | 查看教學 |
| 介面 | Y | `ui.notice` | 查看通知 |
| 介面 | U | `ui.environment` | 特殊環境資訊 |
| 介面 | F1 | `ui.handbook` | 冒險手冊，環境允許才啟用，另可從選單進入 |
| 介面 | F2 | `ui.coop` | 多人連線，限第 100 層支援且環境允許時，另可從選單進入 |

**沒有對應功能的鍵先留空。** 祈願、紀行、特定住宅與活動等專屬功能不移植。F3–F8 暫不另派用途。第一版不為彈反、手動鎖敵、隊友 Switch! 或回復結晶指定額外鍵。保留可直接操作的畫面按鈕與自訂綁定，結晶也可由玩家主動裝入 Z。無法保留即時操作的樓層先維持原版並列出缺口，經試玩再提增鍵。

### 同鍵與輸入優先順序

1. **同一份鍵表**　拔劍、遇敵、解除鎖定、換層不改鍵。只由可用條件決定能否執行。提示讀取實際設定。按下時不可用不排隊，放開前失去條件不補發。保留遊戲已合法受理的原生連段判定。
2. **焦點**　系統與瀏覽器快捷鍵優先。登入、聊天、組字、表單、改鍵及面板由最上層控制項獨占，連全域選單鍵也停用。場景內的非模態按鈕取焦不打斷移動。Space、Enter 及 Tab 留給這些控制項，雷達上的 Enter 只操作雷達。畫布取得遊戲焦點時，單按 Space 即使未支援跳躍也不捲頁。首次點入遊戲或關閉面板不出招。滑鼠須在場景內有效按下。需放開才生效的動作，另驗同一指標在場景內放開同一按鈕。
3. **取消**　失焦、切頁、離開鎖鼠、換場、進入文字或模態面板、切換玩家設定檔或指標取消，立即清空移動、蓄力、輪盤及尚未送出的動作。放開再按才能重啟。單次動作忽略自動重複。未鎖鼠時 Esc 一次只退出一層。鎖鼠時 Esc 優先解鎖，按鍵和失鎖通知只清理一次，不另開選單、不再退一層。若仍要開選單，解除鎖定後再操作。
4. **鎖鼠與游標**　左 Alt 游標和 Tab 輪盤各自操作，開輪盤不必按 Alt。按下左 Alt 即顯示游標，保留已按住的水平移動與飛行升降，放開移動鍵照常停止。取消未提交的蓄力與短按、停止疾跑。左 Alt 期間不新增移動，組合技見第 7 點。顯示游標或輪盤時停止轉鏡，鎖鼠中用滑鼠相對位移控制虛擬游標或選取方向，維持 Pointer Lock。點介面不出招。放開 Alt 後，場景仍有焦點且未失鎖才恢復原先的鏡頭操作。若失鎖，依第 3 點取消，提示玩家點擊重新鎖鼠，這次點擊不出招。重新鎖鼠若遭拒，明示原因或狀態，保留一般指標和鍵盤替代操作。
5. **輪盤**　遊戲取得焦點時按住 Tab，以滑鼠位移或方向鍵選取，放開 Tab 確認一次。最後一次選取為準，游標移回中心或離開、未選、禁用、Esc 或失焦一律取消。開輪盤時保留 WASD 移動，停止疾跑，取消尚未提交的短按。輪盤期間方向鍵只用來選取。面板內 Tab 正常導覽。Shift+Tab 交給瀏覽器並停止遊戲輸入，不開輪盤。B 方案可能在按下左 Shift 時就已閃避，之後按 Tab 也無法撤回。若只想導覽卻已出招或誤耗，該次驗收失敗。
6. **走跑**　左 Ctrl 放開時切換一次。按下左 Ctrl 前，只能是沒有按鍵或僅按住水平移動鍵（預設 WASD）。原移動鍵的自動重複不影響判定，放開移動鍵照常停步。Ctrl 期間移鼠取消切換，仍按住的移動鍵繼續生效。Ctrl 先按再加新鍵、滑鼠按鈕或滾輪時讓系統優先，取消切換，不觸發該組合的遊戲動作。留意 Ctrl+W 及 Ctrl+點擊等平台快捷鍵。
7. **其他修飾鍵**　採實體鍵碼。左 Alt 先按再按 1–4 時只派發對應組合，不支援時不改送裸數字。先按數字再加 Alt 不追溯。右 Alt、AltGraph、系統攔截的組合不觸發角色動作。
8. **短長按**　建議用單調時間。左 Shift 與右鍵共用一次計時，從首個按下至最後放開。依候選 A 或 B 判定，一次按住期間最多嘗試閃避一次、啟動疾跑一次，最後放開停止。各動作分別檢查原有能力、資源與冷卻，缺少其中一項能力不借用另一動作。Z、V、中鍵先試 350 ms，少於門檻放開才短按，達門檻只長按。Z 長按只選擇不消耗。左鍵及 E 的蓄力沿用各技能規則。主鍵按下即出招的操作不等待放開。需區分短點與拖曳的操作沿用原位移與時限。每次按放至多送出一次起手，不改遊戲內連段。

### 鍵盤替代與改鍵

- **飛行升降候選**　全塔共用向上 `move.jump` 與向下 `move.drop` 的鍵義。步行、攀爬沿用跳躍、鬆手判定。已有自由飛行的場景才測持續升降，不依探索或戰鬥換鍵。兩鍵同按時升降輸入相消，放開一鍵後保留另一方向。改鍵一併生效，E／Q 不兼任升降。尚未驗證前保留原版供回退。
- **舊方向鍵與右 Shift**　至少[第 1 層王房](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-001/game.js#L1750-L1755)、[第 40 層](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-040/interior.js#L130-L136)、第 41、45 層使用方向鍵。前三者可平移，第 45 層原以 ↑↓ 前後移動、←→ 轉向。第 41、45 層都能用右 Shift 加速。調整後由 WASD 與左 Shift 提供移動及疾跑。純鍵盤轉向先試玩家可選的相機左右轉綁定，既有方向鍵別名與右 Shift 可在相容設定中選用，需檢查衝突、顯示提示並全塔一致。輪盤取得方向鍵前先停掉其移動或轉向，關閉後須放開再按。若預設無法用純鍵盤邊飛邊轉向，不能只靠自訂放行，須保留原版並依補鍵條件回提。
- 飛行升降、急攀、普攻和舊技能保留可聚焦的控制項。候選路徑為 Esc → 操作 → 顯示非模態控制列，Tab 導覽，Enter 按下／放開操作，Esc 返回遊戲。維持原先可同時完成的操作，若需邊移動邊操作而焦點互斥，須另找入口並實測。系統攔截功能鍵或無法鎖鼠時亦需有替代途徑。
- 儲存動作識別碼、必要的欄位參數及實體鍵碼。左側修飾鍵採 `ShiftLeft`、`ControlLeft`、`AltLeft`。數字列 `DigitN` 為新預設，數字鍵盤 `NumpadN` 不自動切人。匯入舊數字鍵連同兩個別名一起檢查。改鍵時連禁用動作也保留位置，衝突需明示雙方用途，可另選、交換或取消。Esc 保留退出，恢復預設需確認。
- 第 1 層三格快捷欄以 `skill.slot` 加位置 1–3 保存，原生 E 劍技獨立。將[舊版允許的 23 個鍵](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-001/palette.js#L7-L10)與本案未搭配修飾鍵的預設輸入取交集，共 17 個（1–5、Z、X、C、V、B、R、T、Y、U、G、L、P）。先列出技能、舊鍵、別名與衝突。未解決的鍵只供預覽，保留技能及操作入口，絕不自動覆蓋新預設。空欄也檢查。切人停用不等於把數字還給技能。
- 同瀏覽器、同網站來源下採玩家主動選取的獨立設定檔。暱稱、共用登入識別值或略過登入均不足以決定舊檔歸屬。只在預覽及確認後另存新版，禁止回寫 `f001.palette.v1`。損毀或未知版本停止匯入，寫入失敗明示本次暫用。訪客不持久化。

## 3. 影響範圍（Impact）

本次只提交 RFC。通過後另案更新[技術手冊 §9](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/TECH_STACK_AND_ENGINE_MANUAL.md#L532-L534)及共用輸入模組。限桌面 3D，保留既有手把、觸控和獨立 2D 介面，不改 The Seed 核心、世界內手勢、技能槽位、裝備資格、戰鬥數值或正式存檔格式。

### 各層實作差異（盤點摘錄）

| 既有操作 | 移植要求 |
| --- | --- |
| 第 1 層城鎮 E 互動，王房 E 劍技、F 結晶 | 互動移至 F，原生劍技保留 E。結晶保留明確按鈕，不預設裝入 Z |
| 第 1 層[三格技能欄](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-001/palette.js#L7-L30)已滿 | 保留技能順序，分別驗證 keys、slots。玩家確認後才套用已解決衝突的設定，取消不寫入 |
| 第 7 層 Space 在[探索時跳躍](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-007/index.html#L685-L690)，[龍戰時翻滾](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-007/index.html#L1003-L1009) | 保留 Space 跳躍，不能跳時停用。翻滾移至衝刺閃避，驗證切入龍戰時不誤觸 |
| 第 15 層 Space 攀爬或閃避，C 急攀，F 回復 | 保留原階段、高度及半徑判定。可攀時提示 F，急攀保留獨立入口，衝刺閃避改用 Shift 或右鍵 |
| 第 30 層 B 購藥、R 喝藥、C 回復 | 移至商店及道具操作。藥水驗庫存，結晶驗回復次數，避免打字或長按就消耗 |
| 第 40 層的連擊與展示 | 每次[入場或重試](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-040/interior.js#L44-L76)先解除前一場輸入，再綁定新戰鬥。持續短擊與蓄力分開，展示模式保留介面操作 |
| [第 41 層](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-041/world.js#L2744-L2754) E 或 Space 上升、[第 45 層](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/docs/demos/floor-045/world.js#L168-L183) E 上升，兩層均用 Q 下降 | 保留地圖地標與升降按鈕。方向鍵和右 Shift 依「鍵盤替代與改鍵」驗收。試按住 W 同時以 Space／X 升降，放開升降鍵只停止對應的垂直輸入，水平移動不中斷 |
| 第 47、55、56、76 層的特殊移動及滑鼠短點 | 保留空中位移技與攻擊入口。右鍵只衝刺，不能同時攻擊 |

### 採納、版本及接入

依 [Tier 4](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/lore/CONFLICT_AND_EDIT_POLICY.md) 與 [路線圖](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/ROADMAP.md)，本案在 `rfcs/` 公開評議至少 72 小時。請維護者確認起算時點及 Draft 階段是否計入，並記錄時間。確認無強烈反對且取得社群共識。若有爭議，由維護者確認投票過半程序的適用及結論。Issue #297 僅先收集意見，不自行抵扣評議時間。時間屆滿不自動通過。

**建議順序**　社群可以先核准試行範圍，尚未定案的候選只供隔離測試或經同意的試行。實測後再提決議，正式預設全塔一致，試行未過的入口維持原版。分開送 RFC、正式規範、共用模組、032 試行、戰鬥試行及後續各層 PR。依 [貢獻指南](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/CONTRIBUTING.md)，同一作者同時最多一份 3D Demo PR。

維護者確認 §9、唯一機器可讀鍵表及模組的正式路徑後，文件與提示由同表產生或核對。規範版本記錄鍵義，模組版本記錄程式介面，設定格式版本決定讀取及遷移。各版附相容組合和可回退版本。

**現行專案要求**　依技術手冊及 CONTRIBUTING，共用程式用相對路徑引用，新增程式採 MIT，UI 提供中英文字串，保留手把與觸控。第 1–99 層純本機單機，禁止 L10 網路同步庫、WebSocket、同步封包及後端依賴。線上聊天、連線等功能停用，AI 隊友換手仍可用。共用模組須在瀏覽器實測，零 Console Error、零 WebGL Error，禁止吞錯或靜默失效。後續 AI 協作的樓層程式 PR 須逐項通過[技術手冊 §12](https://github.com/waterdolphinkiller/sao-100-floors/blob/ca04d69528c212bb9743a9c3cd29afc0ab288bdc/TECH_STACK_AND_ENGINE_MANUAL.md#L597-L616) 八項自檢。

### 試行驗收（提議）

- 依變更範圍執行 `python3 scripts/validate_floors.py` 與 `python3 scripts/validate_demos.py`。另測載入失敗明示、切回舊版讀取原檔及中英提示，靜態檢查不能取代實機。
- 城鎮、野外、王房、返回城鎮逐一比對預設與自訂設定。自訂依實際動作驗證。以下按鍵例子限預設。按 F 不回血，按 Q 不換手，右鍵不彈反。無可控隊友時按 1 不出招。
- 左 Shift 與右鍵交疊只起步一次。分測 A／B 在 179、180、181 ms 的結果、純疾跑的實際消耗與兩條疾跑轉輪盤路徑。Shift+Tab 保留瀏覽器導覽。
- 左 Ctrl 單按、按住 W 或 W+D 再點左 Ctrl，均切換一次，原移動不中斷。移鼠取消切換但不停步。以模擬事件驗證先按 Ctrl 再按 W、點擊或捲動滾輪，應無步態切換及誤觸。左 Alt+1 不重複觸發 1。
- 鎖鼠時分測左 Alt 游標及 Tab 輪盤，確認不轉鏡、不主動解鎖。失鎖或失焦後放開按鍵不補發，重新鎖鼠的首次點擊不攻擊。按住 W 加左 Alt+1 不能停步或重複切人。檢查鎖鼠 Esc、失鎖事件及重鎖被拒的順序。F1／F2 被攔截時，已有功能須可由選單進入。
- 裝入測試道具後按住 Z 選擇不消耗。短按使用只生效一次，禁用時零消耗。選單、蓄力、輪盤、組字期間失焦再返回，沒有誤動作。
- 測試舊技能三格全滿、空欄仍有綁鍵、Z 已綁技能、損毀設定及兩人輪流登入。確認能取消、重開、回退及換層，不丟失原技能。
- 驗證舊版必要操作全部仍可達，特別是彈反、鎖敵、換手、急攀、飛行。依五項即時動作分別附原版、預設與自訂紀錄。

## 4. 替代方案（Alternatives Considered）

- 直接統一回手冊 §9，能保留既有王房習慣，但須另安排跳躍、互動與輪盤，仍需調整探索頁。
- 各層自行配置可減少改動，但同一鍵在不同頁面可能觸發消耗品。
- 先替所有專用動作加鍵會占用舊快捷欄及玩家自訂位置。先保留操作入口，依實測補足。

## 5. 開放問題（Open Questions）

1. 右鍵改衝刺後，輪盤彈反是否趕得上？哪些動作需要獨立直按鍵？請附樓層、場景、原按法和失敗時點。
2. 要如何兼顧即時閃避與單純疾跑？若改成按下立即閃避、長按接疾跑，哪些場景會誤扣體力或進入冷卻？
3. 飛行採用同一組向上、向下動作能否保留各層原有控制？請提供需要同時跳躍與升降的例子。
4. 哪些裝置、瀏覽器或輔助輸入方式會攔下上述操作？移鼠取消走跑切換是否影響手感？有哪些樓層可參與試行？
5. 哪些樓層無法在建構前選擇鍵鼠入口，或仍依賴按住連擊、拖曳、觸控與鍵盤共用的監聽器？請列出須保留的操作與接入位置。
