// 玩家走到哪、做過什麼，只記在網址和這一頁的記憶裡，不存在裝置上。
// 重新整理、切出去太久被系統收回、畫面中斷、換畫質，都從網址接回來。
let latest = {};
let isLeaving = false;
let startsNew = false; // 下一次寫網址，另開一筆歷史，不改原本那一筆

// 網址寫的那段路現在沒開（以前開過、之後會再開）：位置、手上提的、倒在哪裡都是那段路的，拿到別段路不對，全部不用。
// 劍、學會的、認識的人和路段無關，照舊。回傳 { params, closed: 哪一段，都開著是 null }
const OF_LEG = ['leg', 'spot', 'at', 'carries', 'down', 'fell', 'way', 'enter'];
export function readAddress(search, isOpen) {
  const params = new URLSearchParams(search);
  const leg = params.get('leg');
  if (!leg || isOpen(leg)) return { params, closed: null };
  if (params.has('down')) params.delete('life'); // 躺著的人在這裡是站著的，血不能只剩一
  for (const name of OF_LEG) params.delete(name);
  // 在門口關過聲音：記在那一筆歷史裡，網址不動（rememberMute）
  const isMuted = globalThis.history?.state?.muted;
  if (isMuted !== undefined) isMuted ? params.set('muted', '') : params.delete('muted');
  startsNew = true;
  addEventListener('popstate', () => { // 按上一頁回到那一筆：重新開，不再寫它
    isLeaving = true;
    location.reload();
  });
  return { params, closed: leg };
}

export function rememberPlace(place) {
  latest = place;
}

// changes 裡值是 null 的參數會拿掉。只換問號後面，路徑不動
export function addressWith(changes = {}) {
  const params = new URLSearchParams(location.search);
  const muted = startsNew ? history.state?.muted : undefined; // 在舊網址的門口關過聲音：換一頁也帶著
  const kept = muted === undefined ? {} : { muted: muted ? '' : null };
  for (const [key, value] of Object.entries({ ...kept, ...latest, ...changes })) {
    if (value === null) params.delete(key);
    else params.set(key, value);
  }
  return `?${params}`;
}

// 換一頁。之後就不再改寫網址，免得和換頁搶
export function goTo(changes) {
  isLeaving = true;
  if (!Object.keys(changes).length && !Object.keys(latest).length) location.reload(); // 單純重試：網址一個字都不動
  else if (startsNew) location.assign(addressWith(changes)); // 還沒走進去：原本那一筆不換掉
  else location.replace(addressWith(changes));
}

// 關聲音、開聲音的當下就記。還在舊網址的門口時，不改它的網址
export function rememberMute(isMuted) {
  if (startsNew) history.replaceState({ ...history.state, muted: isMuted }, '');
  else writeAddress({ muted: isMuted ? '' : null });
}

export function writeAddress(changes) {
  if (isLeaving) return;
  if (startsNew) history.pushState(null, '', addressWith(changes));
  else history.replaceState(null, '', addressWith(changes));
  startsNew = false;
}
