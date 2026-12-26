// Which language the floor speaks · MIT · AI-assisted · @5000user5000
// Keep language separate from the run and the settings panel's audio/quality snapshot.
const key = 'dolvarren-068-lang';
export function readLanguage(search, store) {
  const requested = new URLSearchParams(search).get('lang');
  const explicit = requested === 'en' || requested === 'zh';
  try {
    store ??= globalThis.localStorage;
    if (!explicit) return store.getItem(key) === 'en' ? 'en' : 'zh';
    if (store.getItem(key) !== requested) store.setItem(key, requested);
  } catch { /* A direct language link still works when storage is blocked. */ }
  return explicit ? requested : 'zh';
}

export const en = readLanguage(globalThis.location?.search) === 'en';
export const t = (zh, english) => en ? english : zh;
