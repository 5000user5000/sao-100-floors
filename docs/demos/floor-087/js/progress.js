// 迷宮進度：只存在這台裝置的瀏覽器。地點選單與門口的提示也會讀它，所以獨立成一個小模組，不必先載入迷宮。
// MIT. ai_assisted: true, human_reviewed: false
const KEY = 'floor-087:labyrinth';
/**
 * gate：門庭的門已開。step：已生效的承力桿（1、2）與承力核心（3）。blades：五片折板是否受力。done：走完雙脊試煉室。
 * wedges：已從守楔者手上取得的承力楔（low、high）。seats：已插進承力座的數量。
 * mirrors、gates：沉脊層三面折鏡的朝向與已開的門。fold：懸脊層的折橋狀態。seen：去過的樓層。
 * chests：開過的寶箱。slain：打倒過的守衛（掉落只給一次）。bag：道具數量。col：珂爾。sword：a 或 b。
 */
const fresh = () => ({ gate: false, step: 0, blades: [1, 0, 1, 1, 1], done: false, wedges: [], seats: 0, mirrors: [1, 0, 4], gates: [], fold: 0, seen: [], chests: [], slain: [], bag: { crystal: 3 }, col: 0, sword: 'a' });

const words = (a) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string' && /^[\w,:-]{1,24}$/.test(x)))].slice(0, 80) : []);
const whole = (x, lo, hi, d) => (Number.isInteger(x) ? Math.min(hi, Math.max(lo, x)) : d);
/** 存檔可能被改過或只寫到一半：逐項檢查，並補回互相矛盾的部分，免得卡在開不了的門前 */
function clean(o) {
  const s = fresh(), step = whole(o.step, 0, 3, 0);
  s.step = step;
  s.gate = !!o.gate || step > 0;
  s.done = !!o.done && step === 3;
  s.wedges = step === 3 ? ['low', 'high'] : words(o.wedges).filter((x) => x === 'low' || x === 'high');
  s.seats = step === 3 ? 2 : Math.min(s.wedges.length, whole(o.seats, 0, 2, 0));
  if (step === 3) s.blades = [1, 1, 1, 1, 1]; else if (Array.isArray(o.blades) && o.blades.length === 5) s.blades = o.blades.map((x) => (x ? 1 : 0));
  if (Array.isArray(o.mirrors) && o.mirrors.length === 3) s.mirrors = o.mirrors.map((x, i) => whole(x, 0, 5, s.mirrors[i]));
  s.gates = words(o.gates);
  s.fold = o.fold ? 1 : 0;
  s.seen = words(o.seen);
  s.chests = words(o.chests);
  s.slain = words(o.slain);
  if (o.bag && typeof o.bag === 'object') s.bag = Object.fromEntries(Object.entries(o.bag).filter(([k, n]) => /^\w{1,16}$/.test(k) && Number.isInteger(n) && n > 0).map(([k, n]) => [k, Math.min(n, 99)]));
  s.col = whole(o.col, 0, 9999999, 0);
  s.sword = o.sword === 'b' && s.bag.sword ? 'b' : 'a';
  return s;
}

export function createProgress(params) {
  let s = fresh();
  try { const o = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (o && typeof o === 'object') s = clean(o); } catch { /* 無痕模式或資料損壞時從頭開始 */ }
  const open = params.has('unlock');                               // ?unlock：審查或只想看場景時，地點選單全部開放
  const watch = [];
  const api = {
    set(o) { s = { ...s, ...o }; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 無法儲存時只影響本次 */ } watch.forEach((f) => f()); },
    /** 清單加一項；已經有就不動 */
    mark(list, id) { if (!s[list].includes(id)) api.set({ [list]: [...s[list], id] }); },
    /** 道具增減；回傳是否成功（不夠扣時不動） */
    item(id, n) { const c = (s.bag[id] ?? 0) + n; if (c < 0) return false; api.set({ bag: { ...s.bag, [id]: Math.min(c, 99) } }); return true; },
    reset() { api.set(fresh()); },
    get started() { return s.gate || s.chests.length > 0 || s.slain.length > 0; },
    onChange(f) { watch.push(f); },
    /** 地點的 lock 條件是否已達成 */
    open(k) { return !k || open || (k === 'gate' ? s.gate : k === 'heart' ? s.step >= 2 : k === 'core' ? s.step === 3 : k === 'low' || k === 'high' ? s.seen.includes(k) : s.done); }
  };
  for (const k of Object.keys(s)) Object.defineProperty(api, k, { get: () => s[k], enumerable: true });
  return api;
}
