// 羅夫門口的小櫃檯。平常空著；第一次把野豬皮拿給他看：他接過去，翻面，拇指沿著刀口摸一遍，再把青銅劍放上來。
// 只管看得到什麼。看過皮沒有、買了沒有，見 deeds.js 的 #offerTrade。
import { looseSword } from '../../people/person.js';
import { distance, smoothstep } from '../../lib/math.js';
import { SEATED } from '../../people/sitting.js';
import { SHOPS, atDoorOf } from '../../places/horunka-plan.js';
import { floorHeight } from '../../places/floors.js';
import { LOOKS_AT_HIDE } from './loop-table.js';

const SELLS = 'bronze';
const HEARD = 8;
export const COUNTER = { ...atDoorOf(SHOPS.weapons, 1.6, -0.2), height: 0.76, width: 1.15, depth: 0.5 };

export class Counter {
  constructor({ scene, sound }) {
    this.sound = sound;
    this.wasShown = null; // 上一格看過皮沒有；外殼還沒說是 null
    this.time = null; // 看皮看到第幾秒；沒在看是 null
    this.sword = looseSword(SELLS);
    this.sword.visible = false;
    const { x, y, heading, height } = COUNTER;
    // 平放、順著桌面的長邊，微微斜著；劍在手裡本來往下偏（held.js），先扳平
    const along = heading + Math.PI + 0.12;
    this.sword.rotation.set(0, along, 0);
    this.sword.rotateZ(Math.PI / 2).rotateX(-0.42);
    this.sword.position.set(x - Math.sin(along) * 0.4, floorHeight(x, y) + height + 0.02, -y - Math.cos(along) * 0.4);
    scene.add(this.sword);
  }

  // rolf：他在不在；isShown：看過皮了，還不知道是 null；wields：玩家手上那把。rolf.shows：說話的鏡頭把櫃檯也框進來
  update(dt, player, rolf, isShown, wields, canShow = false) {
    this.#notice(dt, player, rolf, canShow && isShown === false);
    const isNear = distance(player, COUNTER) < HEARD;
    if (isShown && this.wasShown === false && isNear && !rolf.isHome) this.time = 0; // 就是現在給他看的
    this.wasShown = isShown;
    this.#lookAtHide(dt, rolf);
    const { sword } = this;
    const isOut = Boolean(isShown) && this.time === null && wields !== SELLS && !rolf.isHome;
    if (isOut !== sword.visible && isOut && isNear) this.sound.at('thud', COUNTER);
    sword.visible = isOut;
    rolf.shows = isOut && !rolf.peeks ? COUNTER : null; // 從窗縫說話的時候，看他
  }

  // 每次走近只看一眼。只收自己的動作，不能打斷接皮或說話。
  #notice(dt, player, rolf, canShow) {
    const ours = rolf.gesture === 'pausewhet' || rolf.gesture === 'atpouch';
    if (ours) rolf.gesture = null;
    if (this.pouch && rolf.looksAt === this.pouch) rolf.looksAt = null;
    const away = canShow && !rolf.isHome && !rolf.peeks ? distance(player, rolf) : Infinity;
    if (away > 5) {
      this.noticed = undefined;
      return;
    }
    if (rolf.gesture || rolf.pose !== 'whet' || !rolf.isSettled) return;
    if (this.noticed === undefined && away <= 3.6) this.noticed = 0;
    if (this.noticed === undefined || this.noticed >= 1.45) return;
    this.noticed += dt;
    if (this.noticed < 0.28 || this.noticed > 1.2) {
      rolf.gesture = 'pausewhet';
      return;
    }
    rolf.gesture = 'atpouch';
    // 腰袋在腰側、稍微靠前；沿用居民本來的轉頭速度和限度。
    const a = player.heading;
    this.pouch ??= {};
    this.pouch.x = player.x + 0.13 * Math.sin(a) + 0.12 * Math.cos(a);
    this.pouch.y = player.y - 0.13 * Math.cos(a) + 0.12 * Math.sin(a);
    rolf.looksAt = this.pouch;
  }

  #lookAtHide(dt, rolf) {
    if (this.time === null) return;
    const { takes, turns, turned, ends } = LOOKS_AT_HIDE;
    this.time += dt;
    if (this.time > ends || rolf.isHome) {
      this.time = rolf.gesture = null;
      return;
    }
    rolf.gesture = `${SEATED.has(rolf.pose) ? 'sit' : ''}${this.time < takes ? 'takes' : this.time < turned ? 'holdhide' : 'feelhide'}`;
    if (rolf.body) rolf.body.spin = Math.PI * smoothstep(turns, turned, this.time);
  }
}
