// 直接打開這一頁、沒有登入的人身上有什麼：一張野豬皮、給羅夫看過了沒有、換了青銅劍沒有。
// 只有這三件事，記在做過的事裡，跟著網址走（play/place-in-address.js），不存在裝置上，也不送到遊戲伺服器。
// 其他掉下來的東西、柯爾和背包要登入才有，這裡不裝作有。放在別人的網站裡時不會建立，由外面說（site.js 的 host）。
import { POWER } from '../fight/moves.js';
import { isBoar } from './lessons.js';

const HIDE = 'hide';
const SHOWN = 'hide-shown';
const BRONZE = 'bronze';
const BRONZE_POWER = 62; // 起始那把是 40

export class OwnBag {
  // deeds：做過的事（townsfolk.deeds），一個 Set
  constructor(deeds) {
    this.deeds = deeds;
  }

  // 打倒了一隻。第一次拿到皮才回傳 true
  beaten(foe) {
    if (!isBoar(foe) || this.hasHide) return false;
    this.deeds.add(HIDE);
    return true;
  }

  get hasHide() {
    return this.deeds.has(HIDE);
  }

  // 給這個人看過他要看的東西了
  hasShown(id) {
    return id === 'rolf' && this.deeds.has(SHOWN);
  }

  showHide() {
    if (this.hasHide) this.deeds.add(SHOWN);
  }

  buyBronze() {
    if (this.hasShown('rolf')) this.deeds.add(BRONZE);
  }

  get hasBronze() {
    return this.deeds.has(BRONZE);
  }

  // 手上是哪一把（people/swords.js）
  get sword() {
    return this.hasBronze ? 'bronze' : 'starter';
  }

  get power() {
    return this.hasBronze ? BRONZE_POWER : POWER;
  }
}
