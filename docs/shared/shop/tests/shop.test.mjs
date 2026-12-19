import test from 'node:test';
import assert from 'node:assert/strict';
import { createShop, DEFAULT_SELL_RATIO } from '../shop.js';

function player(col = 100, items = {}, cap = Infinity) {
  let c = col; const bag = { ...items };
  const total = () => Object.values(bag).reduce((a, b) => a + b, 0);
  return {
    wallet: { col: () => c, add: (n) => { c += n; } },
    inventory: {
      count: (id) => bag[id] || 0,
      add: (id, n) => { bag[id] = (bag[id] || 0) + n; },
      remove: (id, n) => { if ((bag[id] || 0) < n) return false; bag[id] -= n; return true; },
      canAdd: (_id, n) => total() + n <= cap,
    },
    bag,
  };
}
const H = 3600000;

test('#411 兩個攤位搶最後一瓶，連按只成交一次', () => {
  const p = player(100); let t = 0;
  const shelf = { potion: { price: 100, stock: 1 } };
  const a = createShop({ id: 'a', shelf, now: () => t, ...p });
  const b = createShop({ id: 'b', shelf, now: () => t, ...p });
  assert.equal(a.buy('potion', 1, { txId: 'x1' }).ok, true);
  const again = a.buy('potion', 1, { txId: 'x1' });
  assert.equal(again.duplicate, true);
  assert.equal(a.buy('potion').reason, 'out_of_stock');
  assert.equal(b.buy('potion').reason, 'not_enough_col');
  assert.equal(p.wallet.col(), 0);
  assert.equal(p.bag.potion, 1);
});

test('#411 寫檔失敗時錢、背包、庫存都不變', () => {
  const p = player(100);
  const s = createShop({ id: 's', shelf: { potion: { price: 30, stock: 2 } }, now: () => 0,
    persist: () => { throw new Error('disk'); }, ...p });
  assert.equal(s.buy('potion').reason, 'save_failed');
  assert.equal(p.wallet.col(), 100);
  assert.equal(p.inventory.count('potion'), 0);
  assert.equal(s.stock('potion'), 2);
});

test('#411 讀檔不會自動補滿，也不重複成交；跨週期才補貨', () => {
  const p = player(1000); let t = 0;
  const cfg = { id: 's', shelf: { potion: { price: 10, stock: 3 } }, restock: { mode: 'interval', everyMs: 24 * H } };
  const s = createShop({ ...cfg, now: () => t, ...p });
  s.buy('potion', 2, { txId: 't1' });
  const saved = JSON.parse(JSON.stringify(s.toJSON()));
  const s2 = createShop({ ...cfg, now: () => t, ...p });
  assert.equal(s2.load(saved).ok, true);
  assert.equal(s2.stock('potion'), 1);
  assert.equal(s2.buy('potion', 2, { txId: 't1' }).duplicate, true);
  assert.equal(p.wallet.col(), 980);
  t += 24 * H;
  assert.equal(s2.stock('potion'), 3);
});

test('每日補貨依樓層給的日期切換', () => {
  const p = player(1000); let t = 0;
  const s = createShop({ id: 's', shelf: { bread: { price: 5, stock: 1 } }, now: () => t,
    restock: { mode: 'daily', dayOf: (ms) => String(Math.floor((ms + 4 * H) / (24 * H))) }, ...p });
  s.buy('bread');
  t = 19 * H; assert.equal(s.stock('bread'), 0);
  t = 20 * H; assert.equal(s.stock('bread'), 1);
});

test('無限供應、背包已滿、數量不合法', () => {
  const p = player(1000, {}, 2);
  const s = createShop({ id: 's', shelf: { water: { price: 1 } }, now: () => 0, ...p });
  assert.equal(s.stock('water'), Infinity);
  assert.equal(s.buy('water', 2).ok, true);
  assert.equal(s.buy('water').reason, 'bag_full');
  assert.equal(s.buy('water', 0).reason, 'bad_amount');
  assert.equal(s.buy('nothing').reason, 'not_sold');
});

test('#410 基準價 100，倍率 0.4 與 0.6 分別報 40 與 60；詢價不動背包', () => {
  const p = player(0, { ore: 1 });
  const basePrice = (id) => ({ ore: 100 })[id];
  const a = createShop({ id: 'a', sellRatio: 0.4, basePrice, now: () => 0, ...p });
  const b = createShop({ id: 'b', sellRatio: 0.6, basePrice, now: () => 0, ...p });
  assert.equal(a.quote('ore').sell, 40);
  assert.equal(b.quote('ore').sell, 60);
  assert.equal(p.inventory.count('ore'), 1);
  assert.equal(b.sell('ore').gain, 60);
  assert.equal(p.wallet.col(), 60);
});

test('#410 關鍵物品與無基準價拒收，取整規則可設定', () => {
  const p = player(0, { key: 1, junk: 1, gem: 1 });
  const s = createShop({ id: 's', basePrice: (id) => ({ key: 500, gem: 15 })[id], isKey: (id) => id === 'key',
    rounding: 'round', now: () => 0, ...p });
  assert.equal(s.sell('key').reason, 'key_item');
  assert.equal(s.quote('junk').sellReason, 'no_price');
  assert.equal(s.quote('gem').sell, 8);     // 15 × 0.5 = 7.5，四捨五入
  assert.equal(s.quote('gem').ratio, DEFAULT_SELL_RATIO);
});

test('每日收購上限，換週期重置', () => {
  const p = player(0, { ore: 5 }); let t = 0;
  const s = createShop({ id: 's', basePrice: () => 100, buyBackBudget: 120, restock: { mode: 'interval', everyMs: H },
    now: () => t, ...p });
  assert.equal(s.sell('ore', 2).ok, true);
  assert.equal(s.sell('ore').reason, 'budget_exhausted');
  t = H;
  assert.equal(s.sell('ore').ok, true);
});

test('讀檔版本或店名不符時拒絕並保留現狀', () => {
  const p = player(100);
  const s = createShop({ id: 's', shelf: { potion: { price: 10, stock: 2 } }, now: () => 0, ...p });
  s.buy('potion');
  assert.equal(s.load({ version: 99 }).reason, 'unknown_version');
  assert.equal(s.load({ ...s.toJSON(), shop: 'other' }).reason, 'wrong_shop');
  assert.equal(s.stock('potion'), 1);
});
