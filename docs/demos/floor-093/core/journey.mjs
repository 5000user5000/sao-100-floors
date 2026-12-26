// 在地圖上轉移。能不能去、變黑多久、全黑時換一次，都交給共用的路石傳送（接入索引 S29，docs/shared/travel/）；地點由外面交進來，這裡不認識任何一張地圖。
// 城外的路石走到旁邊才亮（S29 的 visit），亮過才去得了。只記在這次遊玩，和其他進度一樣，重新整理就重來，所以沒有用共用的探索紀錄（S13）。
// 文字一律傳代號，換語言時才翻得到。
import { createTravel, TIMING } from '../../../shared/travel/travel.js';
import { hypot } from './math.mjs';

const TEXTS = {
  moving: 'map.moving', closed: 'map.sealed', unknown: 'map.unlit', here: 'map.same', lost: 'map.lost', busy: 'map.act',
  remembered: () => '',
};
const REASONS = { combat: 'map.fight', down: 'map.down', act: 'map.act' };

// stops：轉移點 [{ id, x, z, sealed }]，sealed 的看得到、去不了；at() → 玩家的 { x, z }；busy() → 現在不能走的原因（REASONS 的代號）或空字串
// lit：亮著的有哪些（代號的 Set），由這裡填，場景與地圖照著畫；light(stop)：走到旁邊、剛亮起來的那一刻；all：全部一開始就亮，測試用
// prepare(stop)：先把那張地圖要用的檔抓好，抓不到就留在原地；move(stop)：畫面全黑時換過去，可以回傳 Promise，做完才會變亮
export function createJourney({ stops, at, busy, prepare, move, tell, lit = new Set(), light = () => {}, all = false }) {
  const of = id => stops.find(s => s.id === id);
  let swap = null,
    told = '';
  const trip = createTravel({
    // 共用模組用樓層座標：y 朝北
    stones: stops.map(s => ({ ...s, stone: [s.x, -s.z], arrive: [s.x, -s.z], open: !s.sealed, always: !s.sealed && !s.visit })),
    all,
    at: () => {
      const p = at();
      return [p.x, -p.z];
    },
    busy,
    prepare: id => prepare(of(id)),
    move: s => {
      swap = Promise.resolve(move(s)).finally(() => (swap = null));
    },
    texts: TEXTS, reasons: REASONS,
    // remember：走到幾公尺內就亮。並木道左右各寬 9 公尺，貼著路邊走也要算走到過
    timing: { patience: 25, remember: 10 },
  });
  const open = s => !s.sealed && trip.usable(s.id);
  for (const s of stops) if (open(s)) lit.add(s.id);
  // 已經站在那裡。共用模組只看距離、不看是哪一張地圖：每個轉移點離隔壁地圖都超過 10 公尺，不會誤判
  const here = id => {
    const s = of(id),
      p = at();
    return hypot(s.x - p.x, s.z - p.z) < TIMING.close;
  };
  return {
    here,
    lit,
    get moving() {
      return trip.moving || !!swap;
    },
    // 空字串代表出發了，否則是不能走的原因（文字的代號）
    request: id => trip.request(id),
    // 現在為什麼不能走。sealed 的地點固定回同一個原因
    why: id =>
      of(id)?.sealed ? TEXTS.closed : trip.view().blocked || (!lit.has(id) ? TEXTS.unknown : here(id) ? TEXTS.here : ''),
    // 每格呼叫。回傳畫面要多黑（0–1）與是不是正在等檔案
    step(dt) {
      if (!swap) trip.step(dt);
      for (const s of stops)
        if (!lit.has(s.id) && open(s)) {
          lit.add(s.id);
          light(s);
        }
      const v = trip.view();
      if (v.notice !== told) {
        told = v.notice;
        if (told) tell(told);
      }
      return { dark: swap ? 1 : v.dark, wait: !!swap || v.phase === 'hold' };
    },
  };
}
