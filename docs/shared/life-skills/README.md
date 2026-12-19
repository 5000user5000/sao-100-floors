# 生活技能（life-skills）

討論：Issue #413「生活技能」 · 互動：配合 #416 · 效果：交給 #315 角色系統 · 狀態：**第一版，可選用**

不含畫面的模組，做「採集 → 調製 → 使用」這一條。各層的小遊戲玩法、模型和數值由各層自訂，這裡只管規則。

## 規則

- **採集**：採集點有重生時間，也可以只在某些時段開放（可跨午夜）。開始採集會有讀條；被打斷就取消，不給物品、不加熟練度、採集點不進冷卻。
- **配方**：材料夠才扣料產出，不夠就整筆拒絕，一樣都不扣。成品帶 `quality` 欄位。
- **熟練度**：按種類分開累計（`gather`、`brew` 等），各自有等級。
- **使用**：每次使用扣一個物品，並只發一次效果事件給角色系統。每次使用有 `useId`，已套用的會存檔；讀檔不重送，同一 `useId` 再送會被拒。

## 接入

```js
import { createLifeSkills } from '../../shared/life-skills/life-skills.js';
const skills = createLifeSkills({
  now: () => performance.now(),          // 毫秒；可換成遊戲時鐘
  hour: () => clock.hour,                // 遊戲內時數 0–24
  nodes:   [{ id: 'bush-1', item: 'wild-berry', respawnMs: 60000, durationMs: 2000, xp: 1, hours: [6, 18] }],
  recipes: [{ id: 'fruit-soup', kind: 'brew', inputs: { 'wild-berry': 2 }, output: { item: 'fruit-soup' }, xp: 1 }],
  effects: { 'fruit-soup': { status: 'well_fed' } },
  onEffect: (e) => character.applyItemEffect(e),   // 角色系統依 e.effect 套用
});
skills.gather.start('bush-1');   // 互動鍵按下
skills.gather.cancel();          // 被攻擊、走開
skills.gather.complete();        // 讀條結束
skills.recipes.craft('fruit-soup');
skills.use.use('fruit-soup');
save(skills.toJSON()); skills.load(loadSaved());
```

| 匯出 | 說明 |
| --- | --- |
| `createLifeSkills(opts)` | 組合下列四項，共用背包與熟練度；`toJSON()`／`load(data)` 整體存讀，版本不符時 `load` 回傳 `false` 且不改動 |
| `createGathering` | `status(id)`：`ready`／`respawning`／`closed`／`unknown`；`start`、`progress`、`cancel`、`complete` |
| `createRecipes` | `canCraft`、`missing`、`craft`；`quality(level)` 可選，預設 `normal` |
| `createProficiency` | `add`、`xp`、`level`；`levelXp(level)` 可自訂升級所需經驗 |
| `createItemUse` | `use(item, useId?)`、`wasApplied(useId)`；事件為 `{type:'item-effect', useId, item, effect}` |
| `createInventory` | `count`、`add`、`remove`；樓層已有背包時可只拿規則自己接 |

失敗時回傳 `{ok:false, reason}`，不丟錯。模組不自己寫入儲存空間，由樓層把 `toJSON()` 放進自己的存檔；#386 定案前不寫入共用存檔。

## 驗證

```
node --test docs/shared/life-skills/tests/*.test.mjs
```

涵蓋：兩份野果煮一碗果湯、使用只扣一碗、取消不加熟練度、讀檔不重複套用、材料不足不扣料、重生時間、時段限定。
