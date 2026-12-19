# 商店共用核心

依 [#411](https://github.com/waterdolphinkiller/sao-100-floors/issues/411)（商店買賣、庫存與補貨）與 [#410](https://github.com/waterdolphinkiller/sao-100-floors/issues/410)（物價與收購）製作的第一版。可選用，不含畫面、台詞與樓層資料。

## 用法

```js
import { createShop } from '../../shared/shop/shop.js';

const shop = createShop({
  id: 'harbor-stall',                       // 樓層內唯一
  shelf: { potion: { price: 100, stock: 3 }, water: { price: 5 } },   // 不寫 stock 為無限供應
  restock: { mode: 'daily' },               // 或 { mode: 'interval', everyMs }；省略則不補貨
  sellRatio: 0.4,                           // 收購倍率，預設 0.5
  basePrice: (id) => index[id]?.base_price_col,   // 建議接 #409 物品索引
  isKey: (id) => index[id]?.key === true,   // 關鍵物品拒收
  buyBackBudget: 500,                       // 每個補貨週期的收購上限，可省略
  now: () => Date.now(), wallet, inventory, persist: (state) => save(state),
});
```

- `wallet`：`col()`、`add(n)`（n 可為負）。`inventory`：`count`、`add`、`remove`，可選 `canAdd(id,n)` 判斷背包空間。
- `quote(id)`：回傳 `buy`、`sell`、`base`、`ratio`、`rounding`、`stock` 與拒絕原因 `buyReason`／`sellReason`，不更動背包。
- `buy(id,n,{txId})`、`sell(id,n,{txId})`：成交回 `{ok:true}`；失敗回 `{ok:false,reason}`，原因有 `not_sold`、`out_of_stock`、`not_enough_col`、`bag_full`、`not_enough_items`、`key_item`、`no_price`、`budget_exhausted`、`bad_amount`、`save_failed`。檢查全部通過才一次扣款、給物、扣庫存。
- `txId`：畫面每次按下產生一個編號。同一編號重送只回傳先前結果，連按與讀檔後重送都不會重複成交。
- `persist(state)`：成交後呼叫，丟出錯誤或回傳 `false` 時，錢、背包、庫存全部還原。
- `toJSON()`／`load(data)`：存讀庫存、補貨週期、收購額與最近交易編號。版本或店名不符時回報並保留現狀。讀檔不會補滿，進入新週期才補。
- `rounding`：收購價取整方式，`floor`（預設）、`round`、`ceil`。

## 未定事項

- 每日補貨預設以 UTC 日期切換，樓層可用 `restock.dayOf(ms)` 換成塔鐘或本地時間。
- #386 定案前不寫入共用存檔，由樓層自己保存 `toJSON()`。
- 物品基準價來源待 #409 物品索引，暫由樓層的 `basePrice` 提供。
- 預設收購倍率 0.5 取 #410 例子 0.4 與 0.6 的中間值，可討論。

## 測試

```
node --test docs/shared/shop/tests/*.test.mjs
```
