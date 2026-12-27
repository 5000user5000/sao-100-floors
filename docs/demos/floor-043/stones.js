// 轉移門、塔底和營地的路石。規則用共用快捷傳送（S29），對話和黑幕在這裡接上。
import { createTravel, allOpen } from '../../shared/travel/travel.js';
import { charted, stops } from './spire-plan.js';

export const talk = {
  texts: { moving: '正在傳送', closed: '這裡尚未開放', unknown: '還沒走到過這裡', here: '你已經在這裡', lost: '那裡暫時去不了', busy: '現在不能傳送' },
  reasons: { boss: '圓廳裡用不了轉移', combat: '附近還有敵人，不能傳送', down: '倒下時不能傳送' },
};
const english = {
  正在傳送: 'Already on the way',
  這裡尚未開放: 'Not open yet',
  還沒走到過這裡: 'You haven’t reached it on foot yet',
  你已經在這裡: 'You are already here',
  那裡暫時去不了: 'It can’t be reached right now',
  現在不能傳送: 'You can’t travel right now',
  圓廳裡用不了轉移: 'Teleports don’t work in the Crown Hall',
  '附近還有敵人，不能傳送': 'You can’t travel with enemies nearby',
  倒下時不能傳送: 'You can’t travel while down',
};
export const translate = (zh) => english[zh] ?? zh;
// host：at()、move(spot)、prepare()（塔裡搭好才算完）、keep()（孤塔進度）、busy()（代碼或空字串）、search。
export function createStones(host) {
  const travel = createTravel({
    stones: stops.map((o) => ({ id: o.id, name: o.name[0], gate: o.id === 'plaza' ? o.name[0] : undefined, stone: charted(o), arrive: charted(o.spot), open: true })),
    at: () => charted(host.at()),
    move: (place) => host.move(stops.find((o) => o.id === place.id).spot),
    // 進過塔才認得塔底和廣場這一對，營地的要親手點亮。
    unlocked: ({ id }) => (id === 'camp' ? host.keep().camp : host.keep().entered),
    prepare: (id) => (id === 'plaza' ? null : host.prepare?.()),
    busy: host.busy,
    all: allOpen(host.search ?? ''),
    texts: { ...talk.texts, remembered: () => '' },
    reasons: talk.reasons,
  });
  return {
    get moving() {
      return travel.moving;
    },
    usable: travel.usable,
    step: travel.step,
    get dark() {
      return travel.view().dark;
    },
    // 成功傳回空字串，否則是中英文的原因。
    request(id) {
      const why = travel.request(id);
      return why && [why, translate(why)];
    },
    // 站在哪一顆旁邊，還能去哪裡。
    script(id) {
      const to = stops.filter((o) => o.id !== id && travel.usable(o.id)),
        gate = id === 'plaza';
      return {
        start: {
          lines: [gate ? ['轉移門的光在石環裡慢慢轉著。', 'Light turns slowly inside the ring of the teleport gate.'] : ['路石頂上的結晶亮著，裡面映出另外幾處的影子。', 'The crystal on the waystone is lit. Other places show faintly inside it.']],
          choices: [...to.map((o) => ({ text: [`轉移：${o.name[0]}`, `Teleport: ${o.name[1]}`], do: ['warp:' + o.id] })), { text: ['離開。', 'Leave.'] }],
        },
      };
    },
  };
}
