// 打鬥鏡頭看得到、按得到的部分：畫面邊緣的光、換一隻、看牠、開關。看誰、怎麼轉在 fight-eye.js。
import { distance } from '../lib/math.js';

const KEEPS = 'wilds-fight-eye'; // 外殼的框裡只到離開場景為止
const SHOWN = 0.02;
const CALLS = 2; // 塘邊的狼停下來的那一刻，「看牠」亮幾秒
const SIGHT_WITHIN = 32; // 沒在打，但這麼近有戲看（泥塘對峙）：「看牠」也轉得過去。對峙三秒，一路往前跑也還在這個範圍

function readChoice() {
  try {
    return localStorage.getItem(KEEPS);
  } catch {
    return null;
  }
}

export class FightWatch {
  // canPlay()：現在能不能打；say(字)：沒在說別的才說；isLearning()：正在上課，先不說別的；sight()：不是在打人、可是值得回頭看的，{ x, y }，沒有是 null
  constructor({ eye, player, fight, canvas, isTouch, canPlay, say, isLearning = () => false, sight = () => null }) {
    Object.assign(this, { eye, player, fight, isTouch, say, isLearning, sight });
    const choice = readChoice();
    eye.isOn = choice ? choice === 'on' : !matchMedia('(prefers-reduced-motion: reduce)').matches; // 容易暈的人先關著
    this.lights = document.createElement('div');
    this.lights.id = 'peril';
    this.lights.setAttribute('aria-hidden', 'true');
    this.sides = Object.keys(eye.threats).map(side => {
      const node = document.createElement('i');
      node.className = side;
      this.lights.append(node);
      return { side, node, shown: 0 };
    });
    document.body.append(this.lights);
    const next = () => canPlay() && this.next();
    addEventListener('keydown', event => {
      if (event.code === 'KeyR' && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey) next();
    });
    canvas.addEventListener('mousedown', event => {
      if (event.button !== 1) return;
      event.preventDefault(); // 不要變成自動捲動
      next();
    });
    this.offer = { key: 'next-foe', go: next };
  }

  // 只剩一隻：轉過去看牠。關掉「看著對手」的人也能按，只轉這一次
  next() {
    if (!this.canSwitch) this.eye.look(this.player, this.sightNear);
    else if (this.eye.next(this.player, this.fight)) this.hasSwitched = true;
  }

  get canSwitch() {
    return this.eye.foes.length > 1;
  }

  get sightNear() {
    const sight = this.sight();
    return sight && distance(sight, this.player) < SIGHT_WITHIN ? sight : null;
  }

  // 「看牠」要不要亮一下
  get calls() {
    return !this.canSwitch && this.sightNear?.seconds < CALLS;
  }

  // 手機右手那一邊的鈕；沒有在打、也沒有戲看就沒有
  get pill() {
    const text = this.canSwitch ? '換一隻' : this.eye.foes.length || this.eye.target || this.sightNear ? '看牠' : null;
    return text && Object.assign(this.offer, { text, calls: this.calls });
  }

  set isOn(isOn) {
    this.eye.isOn = isOn;
    try {
      localStorage.setItem(KEEPS, isOn ? 'on' : 'off');
    } catch {
      // 不能存就只管這一次
    }
  }
  get isOn() {
    return this.eye.isOn;
  }

  update() {
    for (const light of this.sides) {
      const share = Math.round(this.eye.threats[light.side] / SHOWN) * SHOWN;
      if (share === light.shown) continue;
      light.shown = share;
      light.node.style.opacity = share;
    }
    // 驚嘆號留給手機和還沒打過幾隻的人
    const reads = !this.isTouch && this.eye.knowsThem;
    if (reads !== this.reads) document.body.classList.toggle('reads-beasts', (this.reads = reads));
    if (!this.isTouch && this.eye.isOn && this.canSwitch && !this.hasSwitched && !this.hasSaid && !this.isLearning()) {
      this.hasSaid = true;
      this.say('按 R 看另一隻。');
    }
  }
}
