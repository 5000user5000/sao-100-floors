// 聖誕點燈是哪幾天。沒有依賴，Node 測試直接讀。
// 每年 12/24 0 時到 12/26 24 時，照全塔時間（UTC+9），和共用天空的聖誕雪橇同一段（docs/shared/sky/sky-core.js 的 isSleighDay）。
const TOWER = 9 * 3600000,
  MONTH = 11,
  DAYS = [24, 26];
// search：網址參數。?xmas=1 不管日期都開，?xmas=0 關掉；?dev=1 的檢查預設不開，結果才不會跟著日期變
export function xmasOn(ms = Date.now(), search = '') {
  const q = new URLSearchParams(search),
    want = q.get('xmas');
  if (want !== null) return want !== '0';
  if (q.has('dev') && q.get('dev') !== '0') return false;
  const d = new Date(ms + TOWER);
  return d.getUTCMonth() === MONTH && d.getUTCDate() >= DAYS[0] && d.getUTCDate() <= DAYS[1];
}
