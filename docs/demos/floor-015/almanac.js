// S45 曆書（草案）：天氣、季節與節日改由全塔共用的曆書決定，同一時刻每個玩家看到的都一樣。
// 本層只認 services.almanac 的介面（docs/shared/shell/INTERFACE.md 4.7）。這一頁是單層頁，沒有主程式可以給服務，
// 所以由 hostAlmanac() 代替主程式組一份相同的服務；日後掛進主程式時，把它給的 services.almanac 傳進 bindAlmanac() 即可。
// 計算規則不在這裡，也不改寫共用的資料。
// ai_assisted: true · human_reviewed: false
export const FLOOR = 15;

/** 節日、劇情給的是分類（kind），不是本層的天氣名；雷雨歸到驟雨。本層沒有雪：雪不在表內，見 weatherIdOf。 */
const BY_KIND = { clear: 'crisp_fjord_sun', rain: 'squall_showers', storm: 'squall_showers', fog: 'brine_valley_fog', overcast: 'gale_overcast' };

export const HOLIDAY_NAMES = {
  'new-year': ['跨年', 'New Year'], 'lunar-new-year': ['春節', 'Lunar New Year'], qingming: ['清明', 'Qingming'], 'april-fools': ['愚人節', 'April Fools'],
  'dragon-boat': ['端午', 'Dragon Boat Festival'], qixi: ['七夕', 'Qixi'], 'mid-autumn': ['中秋', 'Mid-Autumn'], halloween: ['萬聖節', 'Halloween'], christmas: ['聖誕節', 'Christmas']
};
export const SEASON_NAMES = { spring: ['春', 'Spring'], plum: ['梅雨', 'Rainy season'], summer: ['夏', 'Summer'], autumn: ['秋', 'Autumn'], winter: ['冬', 'Winter'] };

/** 快照 → 本層的天氣 id；本層畫不出來的（雪、不認得的名稱）回傳 null */
export function weatherIdOf(weather, known) {
  if (!weather) return null;
  if (weather.shown && known.has(weather.shown)) return weather.shown;
  const id = weather.kind && Object.hasOwn(BY_KIND, weather.kind) ? BY_KIND[weather.kind] : null;
  return id && known.has(id) ? id : null;
}

/** 代替主程式：回傳兩份掛載。main 是正常的曆書；own 不套節日天氣，只給本層畫不出的節日天氣備用。 */
export async function hostAlmanac({ search = '', doc, clock, log = console } = {}) {
  const [service, compose, weather] = await Promise.all([
    import('../../shared/shell/services/almanac.js'), import('../../shared/almanac/compose.js'), import('../../shared/almanac/weather.js')
  ]);
  const now = clock || service.resolveTowerClock({ search, log });
  const host = service.createAlmanacService({
    compose: compose.composeSnapshot, forecast: compose.forecast, checkConfig: compose.checkConfig, lightning: weather.lightningBetween, clock: now, log, doc
  });
  const undo = [], scope = { defer: (fn) => undo.push(fn) };
  return {
    main: host.forMount({ floor: FLOOR, scope }),
    own: host.forMount({ floor: FLOOR, config: { holidays: false }, scope }),
    now,
    dispose: () => undo.splice(0).forEach((fn) => fn())
  };
}

/**
 * 接上曆書。onChange({ id, holidays, season, snap }) 在接上時呼叫一次，之後有變才呼叫；id 是 null 表示維持現在的天氣。
 * @param {{ main: object, own?: object, now?: () => number, dispose?: () => void }} mounts
 */
export function bindAlmanac(mounts, known, onChange) {
  const { main, own, now = Date.now } = mounts, undo = [];
  const pick = (seg, ownSeg) => weatherIdOf(seg, known) || weatherIdOf(ownSeg, known);
  let key = null;
  const tell = () => {
    const snap = main.now();
    if (!snap) return;
    const id = pick(snap.weather, own?.now()?.weather), holidays = snap.holidays.map((h) => h.id), k = `${id}|${snap.season}|${holidays}`;
    if (k === key) return;
    key = k;
    onChange({ id, holidays, season: snap.season, snap });
  };
  if (main.enabled) {
    undo.push(main.subscribe(tell));
    if (own?.enabled) undo.push(own.subscribe(tell)); // 節日蓋住清單的期間，本層自己的清單仍會換
  }
  return {
    get enabled() { return !!main.enabled; },
    now,
    /** 從現在起第一段符合 test(id) 的天氣在幾分鐘後開始；hours 內沒有就回傳 null，已經符合是 0 */
    minutesUntil(test, hours = 6) {
      const t = now(), alt = own?.forecast({ hours }) || [];
      const cuts = main.forecast({ hours }).flatMap((s) => {
        const id = weatherIdOf(s, known);
        return id ? [{ id, at: s.startMs }] : alt.filter((o) => o.endMs > s.startMs && o.startMs < s.endMs).map((o) => ({ id: weatherIdOf(o, known), at: Math.max(o.startMs, s.startMs) }));
      });
      const hit = cuts.find((c) => c.id && test(c.id));
      return hit ? Math.max(0, Math.ceil((hit.at - t) / 60000)) : null;
    },
    dispose() { undo.splice(0).forEach((fn) => fn()); mounts.dispose?.(); }
  };
}
