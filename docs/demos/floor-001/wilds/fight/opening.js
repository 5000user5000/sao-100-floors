// 破綻：牠的大招沒打到人，或正在準備大招就被垂直斬打倒，那一段時間砍下去比較痛。
// 打到人了不算；小招落空、平常被打倒也不算。開了就開到底，挨刀不會關掉，到牠下一次開始準備為止。
// 什麼時候開寫在各自的檔（beasts/boars.js、fighting-wolf.js、brawler.js、legs/meadow/tusk.js），計時在 beasts/foe.js。
// 這裡是數字，和人看得到、聽得到的部分：牠喘氣，嘴前一團白氣。垂頭、趴下、坐下的樣子在各自的身體裡（姿勢叫 spent，撞上東西的叫 dazed）。
import { winded } from './winded.js';
import { distance } from '../lib/math.js';

export const OPENING = {
  share: 1.3, // 砍下去幾倍
  readShare: 1.5, // 閃開過 readsAfter 次大招以後
  readsAfter: 5,
  boar: 1.4, // 野豬衝過頭，喘幾秒
  lesson: 2, // 第二課那一頭的第一次：讓人一定砍得到一刀（play/lessons.js）
  crash: 2, // 撞上樹、大石頭、舊石牆
  wolf: 0.9, // 狼撲空，站穩幾秒。咬中的照舊
  headOn: 0.7, // 正面撞上才算：衝的方向和障礙物的方向，cos 大於這個。擦過去的照樣滑開
  crashSpeed: 2.5, // 至少衝這麼快，每秒幾公尺
};
const CUE = { within: 30 }; // 多近才有
const BREATH = { puffs: 5, onPhone: 1.3, atNight: 4 }; // 一口幾團；手機的畫面小，團要大；夜裡要亮幾倍
// 四隻腳的，嘴在哪、往哪冒：reach 身體前面、up 離地（身高的幾倍）；aside 頭歪的那一邊幾公尺；rises 往上多快、faster 後一團比前一團快多少、ahead 往前、out 往頭歪的那一邊，每秒幾公尺
const MOUTHS = {
  stands: { reach: 0.95, up: 0.55, aside: 0, rises: 0.7, faster: 0.32, ahead: 0.45, out: 0 },
  lies: { reach: 0.55, up: 0.2, aside: 0.34, rises: 1, faster: 0.42, ahead: 0.1, out: 0.3 }, // 狼趴著：從嘴側冒，高過背
  sits: { reach: 0.75, up: 0.7, aside: 0.12, rises: 0.65, faster: 0.3, ahead: 0.75, out: 0.2 }, // 野豬撞樹坐下：往樹幹外側散
};
const mouthOf = ({ kind, openedBy }) => MOUTHS[openedBy === 'crashed' ? 'sits' : kind === 'wolf' && openedBy === 'missed' ? 'lies' : 'stands'];
const UPRIGHT = { kobold: 0.45, weed: 0.3, wasp: 0.2 }; // 站著的，嘴在身體前面幾公尺
const DODGED = { ago: 1.7, within: 12 }; // 大招落空以前這麼多秒內閃過、離牠這麼近，才算是閃開的
const READS = 'reads'; // 記住「看得懂了」的代號；一到四次是 reads-1～reads-4
export const READS_LINE = '你看得懂牠了。';

export class Openings {
  // learned：play/learned.js；say(字)：旁邊那一行字，說不出來就回傳 false，下一格再試；night()：天多黑，0～1
  constructor({ player, sound, puffs, learned = null, say = () => true, isPhone = false, night = () => 0 }) {
    Object.assign(this, { player, sound, puffs, learned, say, isPhone, night });
    this.winded = new Set();
    this.own = 0; // 還不知道他學過什麼的時候，先數著
    this.sinceSlide = Infinity;
    this.strikes = new WeakMap(); // 哪一隻：這一招從預備到現在幾秒了
  }

  // 閃開過幾次大招了
  get dodged() {
    const { learned, own } = this;
    if (learned?.has(READS)) return OPENING.readsAfter;
    let kept = 0;
    while (kept < OPENING.readsAfter - 1 && learned?.has(`${READS}-${kept + 1}`)) kept++;
    return Math.max(own, kept);
  }

  get share() {
    return this.dodged >= OPENING.readsAfter ? OPENING.readShare : OPENING.share;
  }

  // 每一格。foes：打得到的；isSliding：人正在閃
  update(dt, foes, isSliding) {
    this.sinceSlide = isSliding ? 0 : this.sinceSlide + dt;
    if (this.hasToSay && this.say(READS_LINE) !== false) this.hasToSay = false;
    // 倒下的怪物可能直接退出名單。清掉最後一口，不帶到下一次出場。
    for (const foe of this.winded) {
      if (foe.isOpen && foes.includes(foe)) continue;
      this.sound.stopBreath?.(foe);
      foe.breath = undefined;
      if (foe.body) foe.body.pantLift = undefined;
      this.winded.delete(foe);
    }
    for (const foe of foes) {
      if (!foe.isOpen) {
        const isStriking = Number.isFinite(foe.chargesIn) || foe.mood === 'charge' || Boolean(foe.bite);
        if (isStriking) this.strikes.set(foe, (this.strikes.get(foe) ?? 0) + dt);
        else this.strikes.delete(foe);
        continue;
      }
      const away = distance(foe, this.player);
      if (!foe.breath) {
        this.winded.add(foe);
        foe.breath = winded(foe);
        if (foe.openedBy !== 'floored' && this.sinceSlide < Math.min(DODGED.ago, this.strikes.get(foe) ?? Infinity) && away < DODGED.within) this.#dodge(); // 閃完牠才開始出招的不算
        this.strikes.delete(foe);
      }
      const out = foe.breath.update(dt, foe.openFor);
      if (foe.body) foe.body.pantLift = foe.breath.lift;
      if (out && away < CUE.within) this.#pant(foe);
    }
  }

  #pant(foe) {
    this.sound.at('pant', foe, foe.kind);
    this.#breathe(foe);
  }

  // 一口白氣，從嘴邊往上冒。牠背對著人也看得到：冒得比背高
  #breathe(foe) {
    const { kind, x, y, height, tall } = foe;
    const mouth = mouthOf(foe);
    const heading = foe.openedBy === 'crashed' ? foe.reelsTo : foe.heading; // 還在歪過去的時候也往外吹，不然會蓋在牠自己身上
    const outward = foe.body?.looksTo ?? 1; // 頭歪向自己的左邊是 1
    const size = Math.sqrt(tall) * (this.isPhone ? BREATH.onPhone : 1);
    const [dx, dy] = [Math.cos(heading), Math.sin(heading)];
    const color = [0.96, 0.97, 0.98].map(one => one * (1 + BREATH.atNight * this.night())); // 煙塵的明暗跟著天色，夜裡白氣會變成黑的
    for (let i = 0; i < BREATH.puffs; i++) {
      const [away, side] = [(UPRIGHT[kind] ?? tall * mouth.reach) + i * 0.05, (Math.random() - 0.5) * 0.16 + outward * mouth.aside];
      const [ahead, out] = [mouth.ahead, (Math.random() - 0.5) * 0.16 + outward * mouth.out];
      this.puffs.emit({ x: x + dx * away - dy * side, y: height + tall * mouth.up, z: -(y + dy * away + dx * side) }, {
        vx: dx * ahead - dy * out, vy: mouth.rises + mouth.faster * i, vz: -(dy * ahead + dx * out),
        radius: 0.07 * size, grow: 0.22 * size, opacity: 0.72, color, life: 0.62,
      });
    }
  }

  #dodge() {
    const { learned } = this;
    if (this.dodged >= OPENING.readsAfter) return;
    this.own = this.dodged + 1;
    if (this.own >= OPENING.readsAfter) this.hasToSay = true; // 一輩子一次
    learned?.add(this.own >= OPENING.readsAfter ? READS : `${READS}-${this.own}`);
  }
}

// 衝著障礙物去，是不是正面撞上。to：從牠指向障礙物的方向，長度是 1
export const isHeadOn = ({ heading, speed }, to) => speed > OPENING.crashSpeed && Math.cos(heading) * to.x + Math.sin(heading) * to.y > OPENING.headOn;
