// 手機和平板：左手按在哪裡，搖桿就在哪裡，推到底是跑；順手的事在右手拇指的地方；其他空白處轉鏡頭。
// 手指怎麼算、鈕排在哪在 play/touch/，這裡只把它接上這一層。
import { STICK, createTouchControls } from './touch/touch-controls.js';

// 右上角的時鐘和坐下、左上角「試作」那一塊，佔到多低
function cornerOf(isLeft) {
  const [clock, about] = ['#dial-open', '#about'].map(name => document.querySelector(name)?.getBoundingClientRect?.().bottom ?? 0);
  return isLeft ? { near: about, far: clock } : { near: clock, far: about };
}
// 設定展開著：這時候按的都是設定，不是攻擊、走路、轉鏡頭
const isChoosing = () => Boolean(document.body?.classList.contains('choosing'));

export class Thumbs {
  // canPlay()：現在能不能走。buttons：{ main, acts }，見 fight/buttons.js；shows()：要不要看得到它們；knowsSkills()：三顆劍技鈕出現了沒有。safe()：瀏海與底部橫條；null 就用頁面自己量的
  constructor({ controls, buttons, canPlay, shows, knowsSkills = () => true, safe }) {
    Object.assign(this, { shows, knowsSkills });
    this.offers = [];
    this.lit = null;
    this.pad = createTouchControls({
      canvas: document.querySelector('#view'),
      root: document.querySelector('#thumbs'),
      ...buttons,
      move: ({ x, y, push, run }) => {
        // 走的那一段拉滿：快到「跑」之前就是平常的速度
        const share = push > 0 ? Math.min(1, run ? 1 : push / STICK.run) / push : 0;
        controls.push({ x: x * share, y: y * share, runs: run });
      },
      look: (dx, dy) => controls.look(dx, dy),
      can: () => canPlay() && !isChoosing(),
      corner: cornerOf,
      at: () => this.offers,
      safe,
      words: { group: '戰鬥', near: '順手的事' },
    });
    this.#tellSides();
  }

  // offers：現在可以做的事，{ key, text, go }；沒有的是 null
  update(dt, offers) {
    this.offers = offers;
    this.pad.el.classList.toggle('calm', !this.shows()); // 只藏打鬥的鈕：在城裡走近人，「跟誰說話」那顆還是要在
    this.pad.el.classList.toggle('unskilled', !this.knowsSkills());
    this.pad.frame(dt);
    this.#light(offers.find(offer => offer?.calls)?.text ?? null);
  }

  // 有一顆要亮一下的（塘邊有戲看的「看牠」）。共用的鈕沒有這個樣子，照字找
  #light(text) {
    if (text === this.lit) return;
    this.lit = text;
    for (const node of this.pad.el.querySelectorAll('.tc-pill')) node.classList.toggle('calls', Boolean(text) && node.textContent.trim() === text);
  }

  // 手指正拖著鏡頭
  get isTurning() {
    return this.pad.turning;
  }

  letGo() {
    this.pad.letGo();
  }

  // 左右對調：右手走路、左手做事。直接打開時記在這個瀏覽器；在外殼裡由外殼記
  get isSwapped() {
    return this.pad.left;
  }
  set isSwapped(isOn) {
    this.pad.left = isOn;
    this.#tellSides();
  }

  // 進場說明裡的「左半邊」「右半邊」
  #tellSides() {
    const sides = this.isSwapped ? ['右', '左'] : ['左', '右'];
    document.querySelector('#walk-side').textContent = sides[0];
    document.querySelector('#look-side').textContent = sides[1];
  }
}
