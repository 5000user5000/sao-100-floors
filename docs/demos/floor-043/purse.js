// 戰利品和帳單怎麼寫進共用存檔。不碰畫面，Node 可以直接測。
import { hpMax } from '../../shared/aincrad-save/save.js';
import { expToNext, loot } from './duel-plan.js';
import { bill, bills } from './story.js';

const { ceil, max, min } = Math;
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
// 要拿走哪些東西才湊得齊一種材料。先用常規的，不夠再用抵得上的好料。湊不齊傳回 null。
export function toTake(have, id, n, due) {
  const own = min(n, have(id)),
    other = due.instead?.[id],
    more = other ? ceil((n - own) / other.worth) : 0;
  if (own === n) return [[id, n]];
  if (!other || have(other.id) < more) return null;
  // 好料一份抵兩份，多出來的不必再拿常規的。
  const least = max(0, n - more * other.worth);
  return [[id, least], [other.id, more]].filter(([, k]) => k > 0);
}
// 湊了幾份，好料照抵得上的數目算。
export const worthOf = (have, id, due) => have(id) + (due.instead?.[id] ? have(due.instead[id].id) * due.instead[id].worth : 0);
export const stocked = (have, due) => Object.entries(due.items).every(([id, n]) => toTake(have, id, n, due));
// 帳單還差什麼。have(id) 是手上有幾個，due 是哪一張帳單，預設是灌油的那張。
export function shortOf(have, col, due = bill) {
  const [id] = Object.entries(due.items).find(([k, n]) => !toTake(have, k, n, due)) ?? [];
  return id ?? (col < due.col ? 'col' : null);
}
// 破境裝備打上工印，賣不掉也不會磨壞。
export function giveGear(w, id) {
  if (!w.hasKeyItem(id)) w.addKeyItem({ item_id: id, ...loot[id], indestructible: true });
}
export const FILLED = 'flag_f043_root_oil_filled';
// 付錢交料和拿到的東西一次寫完，寫過就不再收。name 是帳單的名字，見 story.js 的 bills。
export function payBill(w, name = 'fill-flask') {
  const due = bills[name];
  if (due.gear ? w.hasKeyItem(due.gear) : w.get().world_flags[FILLED]) return;
  const short = shortOf((id) => w.count(id), w.get().player.col ?? 0, due);
  if (short) throw Error(short);
  for (const [k, need] of Object.entries(due.items)) for (const [id, n] of toTake((o) => w.count(o), k, need, due)) if (!w.removeItem(id, n)) throw Error(id);
  if (!w.addCol(-due.col)) throw Error('col');
  if (due.gear) giveGear(w, due.gear);
  else w.setFlag(FILLED, true);
}
