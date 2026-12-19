# 角色數值與體能系統 · 共用模組（草案 v0.2）

English: [README.en.md](README.en.md)

全塔共用的角色數值計算：屬性、負重、攻速倍率、體力、飢餓與疲勞、裝備耐久、Arms Blast、異常狀態。規格見 RFC [`rfcs/0010-character-stats-and-stamina.md`](../../../rfcs/0010-character-stats-and-stamina.md)，討論在 Issue [#315](https://github.com/waterdolphinkiller/sao-100-floors/issues/315)。

**純邏輯**：不依賴 three.js、不碰 DOM、沒有亂數，所有函式都不修改輸入。瀏覽器、Node、Web Worker 都能用。**選用**：沒接入的樓層照常運作。

## 檔案

| 檔案 | 內容 |
|---|---|
| `stats-core.js` | 主模組：`hpMax`、`deriveStats`、`moveSpeed`、`actionCost`、`explainAction`、`canAct`、`spend`、`staminaTick`、`skillTiming`、`zeroPolicy`、`applyWear`、`repairItem`、`damageMultFromDurability`、`armsBlastWear` |
| `legacy.js` | `fromLegacy()`：讓既有樓層保留自己的數字、一步一步接入（見下面「既有樓層怎麼接」） |
| `stats-rules.json` | **自動產生，不要手改**。來源是 [`systems/stats/stats-rules.yaml`](../../../systems/stats/stats-rules.yaml) |
| `stats-core.d.ts`、`legacy.d.ts` | 型別宣告（手寫；編輯器與 TypeScript 會自動讀取）。`tests/types-sync.test.mjs` 檢查宣告和模組的匯出一致；CI 另用 `tsc --strict` 編譯兩份宣告檔（指令見「改數字」） |
| `tests/*.test.mjs` | `node:test` 測試：`stats-core`（固定數字）、`actions`（動作 ID、狀態鎖定、破防計時、體力耗盡那一幀、損壞武器）、`invariants`（不論數字怎麼調都成立的規則，用固定種子的亂數輸入）、`legacy`（逐幀對照舊程式）、`rules-sync`（JSON 與 YAML 同步）、`types-sync` |

## 改數字

只改 `systems/stats/stats-rules.yaml`，然後在儲存庫根目錄（Python 3.11）：

```sh
python -m pip install -r systems/stats/requirements.txt
python scripts/build_stats_rules.py          # 驗證 YAML（stats.schema.json）並重新產生 stats-rules.json
python scripts/build_stats_rules.py --check  # 只檢查：JSON 不存在或過期時失敗
python scripts/test_build_stats_rules.py -v
node --test "docs/shared/stats/tests/*.test.mjs"   # 目錄參數不能用，要給加引號的 glob
npx --yes --package typescript@7.1.2 tsc --noEmit --strict --module nodenext --moduleResolution nodenext --target es2022 docs/shared/stats/stats-core.d.ts docs/shared/stats/legacy.d.ts   # 改了 .d.ts 時（CI 也會跑）
```

JSON 裡的 `_source.sha256` 是 YAML 的雜湊（換行統一成 LF）。忘了重建時，Python 的 `--check` 和 Node 的 `rules-sync.test.mjs` 都會失敗。

## 接入

```js
import { deriveStats, spend, explainAction, staminaTick, skillTiming, applyWear, repairItem } from '../../shared/stats/stats-core.js';
const rules = await (await fetch('../../shared/stats/stats-rules.json')).json();

// 換裝、吃東西、狀態增減時算一次（不需要每幀）
let d = deriveStats({ level, gear, statuses, needs }, rules);

// 每幀
stamina = staminaTick(stamina, dt, { sprinting, guarding, in_combat, climbing }, d, rules);   // climbing: 'move' | 'hold' | false

// 玩家按下動作（spend 只收一次性動作，其他 ID 會丟錯）
const r = spend(stamina, 'dodge', d, rules);          // 沒有指定方向時用 'backstep'
if (r.ok) { stamina = r.state; playDodge(); }

// HUD：和 spend 用同一套判定，顯示能不能做、為什麼不能、消耗多少、剩多少
const why = explainAction(stamina, 'skill', d, rules, { hits: 4 });   // { ok, reason, cost, sp_after, ... }

// 劍技開始：只縮放作者寫的前搖與收招
const t = skillTiming({ pre_motion_ms: 220, post_motion_delay_ms: 620 }, d, rules);

// 命中、格擋、被打：樓層自己的環境倍率用 env_mult
weapon = applyWear(weapon, { kind: 'weapon_hit', env_mult: 1.0 }, rules, { mode });   // mode: 'explore'（預設）| 'ironman'

// 鐵匠修理：損壞的裝備每修一次耐久上限永久 −10%
const { item, cost_col } = repairItem(weapon, rules);
```

`spend()`／`actionCost()` 只收一次性動作（`SPEND_ACTIONS`：`attack`、`heavy_attack`、`skill`、`guard`、`just_parry`、`dodge`、`backstep`、`jump`）；疾跑和攀爬每秒扣，交給 `staminaTick()`；`move`、`item`、`crystal`、`voice` 不扣 SP。傳其他 ID 會丟錯，SP 不會變成 NaN。`explainAction()`／`canAct()` 收全部 14 種動作 ID（`ACTION_IDS`），拒絕原因是 `locked`（負重或狀態鎖住；鎖格擋也會鎖精準彈反）、`exhausted`、`no_sp`、`not_enough_sp`。只有力竭擋住時回 `exhausted`（不論力竭只記在體力狀態，或照下面的範例放回 `statuses`）；負重或其他狀態也鎖住時回 `locked`，`locked_by` 列出全部來源（例如 `['guard_break', 'exhausted']`、`['load:overloaded', 'exhausted']`；力竭只記在體力狀態、沒放回 `statuses` 時也會列出），來源也在 `deriveStats()` 的 `lock_sources`。能不能做只看 `d.locks`，`lock_sources` 只負責說明：自己組的 `d` 沒有來源或來源是空陣列時，原因寫成 `['locks']`，動作照樣被拒。

**SP 為 0 時的預覽**：`explainAction()` 回答的是「現在能不能開始」。SP 為 0 時，它和接著呼叫的 `spend()`／`staminaTick()` 結果一致（`tests/actions.test.mjs` 對每個動作 ID、戰鬥與非戰鬥、有無回復延遲、暫停幀逐一比對）。開啟力竭時，SP 0 一律當作力竭：新角色、讀檔或從外部把 SP 設成 0 而還沒標 `exhausted` 的狀態，兩個函式都會先補成剛力竭的樣子。SP 只剩一點時，持續動作會預覽成可以開始，但如果這一幀就把 SP 用完，`staminaTick()` 結算後回傳停止；持續動作以 `staminaTick()` 回傳的 `sprinting`／`climbing` 為準。

| 動作 | 開啟力竭（預設）：SP 0 時已力竭 | 關閉力竭（`exhaustion: false`，舊樓層） |
|---|---|---|
| 閃避、後撤、劍技、疾跑、攀爬 | 不行，`exhausted` | 一次性動作不行（`no_sp`）；疾跑、攀爬照舊可以（舊模式 0 SP 不會停） |
| 攻擊、重擊、跳躍、精準彈反 | 不行，`no_sp` | 不行，`no_sp` |
| 格擋 | 可以，擋下後破防 | 可以（沒有力竭，所以不破防） |
| 移動、道具、結晶、說話 | 可以（沒有被狀態鎖住時） | 可以 |

裝備與狀態的 STR／AGI 加成以千分之一點、`carry_kg` 以公克換成整數再加總，負重上限先算成整數毫克再四捨五入一次到公克，所以同一組裝備換順序，容量、負重檔位與負重造成的動作鎖定都一致（例：0.10、2.05、2.15 kg 與 STR +0.15 合計 25.8225 kg，任何順序都是 25.823 kg）。加成比千分之一點或 1 g 更細的部分會先四捨五入。

**不合理的輸入一律丟錯，不會回補 SP**：`ctx.weapon_kg`、`ctx.raw_damage` 要是 ≥ 0 的有限數字，`ctx.hits` 要是 ≥ 1 的整數（只檢查該動作會用到的欄位，省略時照預設）；`staminaTick()` 的 `dt` 要是 ≥ 0 的有限秒數，0 代表暫停的那一幀。太大的 `dt` 不會被截斷，結果仍在 0 到 SP 上限之間；分頁切回時要不要把 `dt` 限在例如 0.1 秒，由樓層的遊戲迴圈決定。注意單次更新跨越回復延遲時，不會把剩下的時間接著拿來回復（3 秒一次更新和 180 次 1/60 秒結果不同）；需要模擬完整經過時間的樓層，請按所需精度切步。`dt` 0 也可能重設疾跑的回復延遲，要完全凍結狀態就不要呼叫 `staminaTick()`。非戰鬥疾跑的費率（`sprint_out_of_combat_per_s`，不論來自常數表或 `input` 覆寫）也要是 ≥ 0 的有限數字，乘上負重與狀態的 `sp_cost_mult` 之後的每秒消耗也必須是有限數字（疾跑與攀爬都檢查），否則 `explainAction()`、`canAct()`、`staminaTick()` 都會丟錯；戰鬥中用不到的覆寫不檢查。

`deriveStats()` 在算出合計值的地方就夾限：負重上限至少 `carry.min_kg`（1 kg；上限再低也不會解除超重）、HP 上限是至少 1 的整數（`hp_max_add` 只收整數）、STR／AGI 至少 0、SP 上限至少 1、移速與 SP 消耗倍率至少 0。所以裝備怎麼疊、加成的裝備損壞後重算，都不會出現負 HP 讓格擋變成回補，或負上限讓超重角色又能閃避。合計值會套用下限；若計算後仍有非有限值（輸入本身是 NaN 或無限大，或有限倍率大到合計溢位，例如兩件 `sp_max_mult: 1e308`），`deriveStats` 會指出欄位並拒絕輸出。重量用整數公克加總，與物品排列順序無關，正好在分界上（例如正好 90%）算較輕的一檔。0 kg 的主手武器在攻速與 Arms Blast 的重量比裡當 1 g 算。自己組 `d` 傳給其他函式時，至少要有 `locks`；格擋要求 `hp_max` > 0，除了精準彈反以外的消耗算出負數會丟錯。

重量照十進位數值四捨五入到整數公克（半公克進位），不受浮點誤差影響：單件 19.3505 kg 和拆成 0.5005 + 18.85 kg 都算 19.351 kg。`load_ratio` 只輸出三位小數（19.349、19.350、19.351 kg 對 21.5 kg 的上限都顯示 0.900），只能拿來顯示；能不能閃避、疾跑要看 `load_tier`、`locks` 和動作 API，不要用 `load_ratio` 自己重算。

`stamina` 的初始值是 `{ sp: d.sp_max, delay: 0, exhausted: false, exhausted_t: 0 }`。樓層自己的量表（寒害、潮位等）留在樓層程式，觸發時把狀態 ID 加進 `statuses` 再呼叫一次 `deriveStats()`。

`sp_cost_mult` 以各倍率的最短十進位表示合併負重、有效裝備和狀態，最後只轉回一次浮點數。同一組倍率不受排列順序影響。

### 破防與狀態計時

`spend()` 在格擋把 SP 打到 0 時回傳 `guard_break: true`。這是**一次性事件**，下一次 `staminaTick()` 就會清掉，所以樓層要在同一幀開始 `guard_break` 狀態，用 `stats-rules.json` 裡的 `duration_s`（1.1 秒）計時。力竭也要放進 `statuses`，`moveSpeed()` 才會套用 ×0.8。以下是最小範例（`tests/actions.test.mjs` 用同一段程式測 0 秒、1.09 秒、剛解除）：

```js
const until = new Map();   // 狀態 ID → 結束時間
let now = 0;
function startStatus(id) {
  const fx = rules.status_effects.find((e) => e.id === id);
  if (!fx || fx.duration_s == null) return;                    // 力竭與需求狀態不在這裡計時
  if (fx.stacking === 'ignore' && until.has(id)) return;       // 破防中再破防不重算
  until.set(id, now + fx.duration_s);
}

// 每幀
const r = spend(stamina, 'guard', d, rules, { raw_damage });   // 只在擋下攻擊的那一幀
if (r.ok) { stamina = r.state; if (stamina.guard_break) startStatus('guard_break'); }
now += dt;
for (const [id, t] of until) if (now >= t - 1e-9) until.delete(id);
stamina = staminaTick(stamina, dt, input, d, rules);
d = deriveStats({ level, gear, needs, statuses: [...until.keys(), ...(stamina.exhausted ? ['exhausted'] : [])] }, rules);
```

破防期間只有說話（`voice`）不鎖；道具、結晶、跳躍、精準彈反都鎖住。破防結束後若還在力竭，仍不能閃避、後撤、劍技、疾跑、攀爬。

### 閃避與疾跑

閃避（`dodge`；沒有方向時 `backstep`）按下時用 `spend()` 扣一次；繼續按住就在閃避結束後把 `sprinting: true` 傳給 `staminaTick()`，不另扣起步消耗。疾跑在戰鬥中每秒扣 `sprint_per_s`（8），非戰鬥時扣 `sprint_out_of_combat_per_s`（0，#315 定案）。`in_combat` 由樓層判定後傳入，沒傳時當作戰鬥中。

重擊用 `spend(stamina, 'heavy_attack', d, rules, { weapon_kg })`（8 + 2.5 × 武器重，約 11–20）。`d.iframe_s` 是閃避無敵秒數（輕裝 0.33、中裝 0.30、重裝至少 0.20；超載不能閃避）。

### 攀爬

攀爬陡壁或機關梯時傳 `climbing: 'move'`（每秒扣 4.5），靜止抓牆傳 `'hold'`（每秒扣 1），攀爬中不回復。體力用完的**那一幀**回傳的 `climbing`（和 `sprinting`）就會是 `false`：**不會瞬死**，由樓層顯示握力警告並讓角色沿牆滑落。

### 移動速度

`moveSpeed('walk' | 'run' | 'sprint', d, rules, { terrain_mult })` 回傳公尺／秒：`base_speed`（參考基準：走路 2.0、跑步 4.5、疾跑 6.5，#315 定案）× `d.move_mult` × 樓層自己的地形係數。疾跑被鎖住時退回跑步，被鎖住移動時為 0（恐懼僵直時按住疾跑也不扣 SP）。樓層要用自己的基準值，就傳 `{ base: { walk_m_s, run_m_s, sprint_m_s } }` 或在舊設定寫 `base_speed`，建議在樓層文件寫明理由。

### 耐久歸零

依遊戲模式（#315 定案）：**探索模式（預設）**損壞失效（`broken: true`，不提供屬性與劍技加成，傷害倍率 0；`deriveStats()` 會自動略過損壞與碎裂裝備的 `modifiers`；主手武器損壞時攻速和 STR 需求都當作空手，重量照算），可找鐵匠用 `repairItem()` 修，每修一次耐久上限永久 −10%；**鐵人模式**（`{ mode: 'ironman' }`）直接碎裂消失（`shattered: true`）：共用模組只標記，**由樓層（或之後的背包系統）把碎裂的物品移出裝備與背包**；移出前重量照算、不提供任何加成。也可以用 `{ zero_policy }` 或 `rules.durability.zero_policy` 直接指定。

## 既有樓層怎麼接（`legacy.js`）

已經有自己數字的 Demo 不用先改數字。用一份「舊設定」包住共用模組，結果跟原本的程式逐幀相同；之後想改用共用規則，就從舊設定刪掉那一欄。

```js
import { fromLegacy, LEGACY_PROFILES } from '../../shared/stats/legacy.js';
const L = fromLegacy(rules, LEGACY_PROFILES.floor056);   // 或自己寫一份 profile
const d = L.derive({ level, gear });          // HP、體力上限等照舊設定
stamina = L.tick(stamina, dt, { grounded, sprinting }, d);
const r = spend(stamina, 'dodge', d, L.rules);
```

| 樓層 | 原本的做法 | 舊設定 | 測試 |
|---|---|---|---|
| 第 1 層 | 固定 HP 1000 | `{ hp_max: 1000 }` | 任何等級 HP 都是 1000，其他照共用規則 |
| 第 15 層 | 耐久存成 0–100 %（取到小數一位），低於 25 % 傷害 ×0.72，最低 5 % | `durability: { low_ratio: 0.25, low_damage_mult: 0.72, min_ratio: 0.05, percent_decimals: 1 }`，再用 `L.percentToItem()`、`L.wearPercent()`、`L.itemToPercent()` | 鹽霧區 40 擊＋一般 80 擊後的百分比與原本相同；傷害倍率相同 |
| 第 56 層 | 體力上限 100、空中衝刺 20（不足 20 不能用）、地面回復 38／秒、空中 7／秒、延遲 0.82 秒、落地立刻回復、地面疾跑免費、沒有力竭 | `LEGACY_PROFILES.floor056` | 衝刺、滑翔、落地、奔跑的腳本逐幀與原本相同 |

## 授權

與本儲存庫相同。
