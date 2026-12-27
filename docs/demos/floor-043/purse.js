// 戰利品和帳單怎麼寫進共用存檔。不碰畫面，Node 可以直接測。
import { hpMax } from '../../shared/aincrad-save/save.js';
import { expToNext, loot } from './duel-plan.js';
import { bill } from './story.js';

// 在 patch 裡呼叫。經驗存的是這一級累積多少，滿了就升級，多的留到下一級。
export function takeLoot(w, { exp = 0, col = 0, items = [] }) {
  if (col && !w.addCol(col)) throw Error('col');
  if (exp && !w.addExp(exp)) throw Error('exp');
  for (const { id, qty } of items) w.addItem(id, qty, { category: 'material', ...loot[id] });
  let up = false;
  for (;;) {
    const p = w.get().player,
      need = expToNext(p.level);
    if (p.exp < need || p.level >= 150) break;
    w.addExp(-need);
    w.raiseLevel(p.level + 1);
    up = true;
  }
  if (up) w.setPlayer({ hp_max: hpMax(w.get().player.level) });
}
// 瑪拉的帳單還差什麼。have(id) 是手上有幾個。
export function shortOf(have, col) {
  const [id] = Object.entries(bill.items).find(([k, n]) => have(k) < n) ?? [];
  return id ?? (col < bill.col ? 'col' : null);
}
export const FILLED = 'flag_f043_root_oil_filled';
// 付錢交料和灌好油的旗標一次寫完，寫過就不再收。
export function payBill(w) {
  if (w.get().world_flags[FILLED]) return;
  const short = shortOf((id) => w.count(id), w.get().player.col ?? 0);
  if (short) throw Error(short);
  for (const [id, n] of Object.entries(bill.items)) if (!w.removeItem(id, n)) throw Error(id);
  if (!w.addCol(-bill.col)) throw Error('col');
  w.setFlag(FILLED, true);
}
