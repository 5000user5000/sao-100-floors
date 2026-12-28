// 青野豬的頭、耳、鼻怎麼動，和牠會擺的姿勢。身體和腿見 quadruped.js。
// 不管牠想去哪裡，那是 boars.js 的事。
import { JOINTS, LEGS, boarGeometries, elderGeometry } from './boar-model.js';
import { LOOK } from './nerve.js';
import { PANT, Quadruped, isWinded } from './quadruped.js';
import { TAU, smoothstep } from '../lib/math.js';

const YOUNG_SCALE = 0.40;

// 角度是弧度。neck、head 正值低頭；roll 側躺；drop 身體下沉；fold 把腿收起來；dip 前身壓低
const POSES = {
  stand: { neck: 0.10, head: 0.05 },
  look: { neck: -0.30, head: -0.02, ear: -0.35 },
  graze: { neck: 0.62, head: 0.42, ear: 0.15, dip: 0.015 },
  root: { neck: 0.66, head: 0.30, ear: 0.2, dip: 0.03 },
  drink: { neck: 0.60, head: 0.30, ear: 0.1, dip: 0.07 },
  threat: { neck: 0.5, head: 0.34, ear: 0.7, dip: 0.1 }, // 前腳壓低、鼻子貼地：不看驚嘆號也知道要衝了
  charge: { neck: 0.34, head: 0.16, ear: 0.7 },
  spent: { neck: 0.72, head: 0.2, ear: 0.55, dip: 0.05, roll: 0.2 }, // 露出破綻：頭垂到地上喘，身體歪一邊
  lie: { neck: 0.12, head: 0.05, ear: 0.3, roll: 1.30, drop: 0.36, fold: 1 },
  sit: { neck: 0.1, head: 0.05, drop: 0.40, fold: 1 },
  dazed: { neck: 0.55, head: 0.35, ear: 0.8, drop: 0.38, lean: -0.55, slack: 1 }, // 撞上樹、石頭：一屁股坐下，頭歪一邊甩兩下
};
const DESIGN = {
  joints: JOINTS, legs: LEGS, poses: POSES, moves: 'wolf', supple: 0.4,
  slack: { Front: { ahead: 0.02, aside: 0.22 }, near: { ahead: 0.1, aside: 0.22 }, Hind: { ahead: 0.4, aside: 0.75, flat: 0.6 } },
};
const DAZED = { tilt: 0.7, turn: 0.35, from: 0.5, shakes: 2, lasts: 0.8, swing: 0.55 }; // 頭歪幾弧度、轉幾弧度；坐下以後第幾秒開始甩、甩幾下、甩多久、多大

export class BoarBody extends Quadruped {
  constructor({ simple, elder, material, young = false, size = 1, seed = 0 }) {
    super({
      geometry: elder ? elderGeometry(elder) : boarGeometries(simple)[young ? 'young' : 'adult'],
      material, design: DESIGN, size: young ? size * YOUNG_SCALE : size, seed, name: young ? 'piglet' : 'boar',
    });
    if (elder) {
      this.mesh.name = 'tusk';
      this.mesh.userData.keepsShape = true;
      this.close = this.mesh.geometry;
      this.sizeAtHome = size;
      this.far = elderGeometry('distant');
    }
    if (young) this.bones.head.scale.setScalar(1.22); // 小豬頭大
  }

  setSilhouette(factor) {
    this.mesh.scale.setScalar(this.sizeAtHome * factor);
  }

  update(dt, speed, poseName, ground) {
    this.dazedFor = poseName === 'dazed' ? (this.dazedFor ?? 0) + dt : 0;
    if (!this.close) return super.update(dt, speed, poseName, ground);
    this.mesh.geometry = this.distant ? this.far : this.close;
    super.update(dt, speed, poseName, ground);
    const { head, jaw, chest, hips, FrontLowerR } = this.bones;
    // 半血後白眼上方的眉骨垂得更低。只在跨過半血時更動這一頭的頂點。
    if (Boolean(this.squints) !== Boolean(this.limps)) {
      this.squints = this.limps;
      const { position } = this.close.attributes;
      for (const { from, size, drop } of this.close.userData.brows) {
        for (let i = from; i < from + size; i++) position.setY(i, position.getY(i) + (this.limps ? -drop : drop));
      }
      position.needsUpdate = true;
    }
    if (this.falling) {
      // 前膝先著地，試著撐起來，才整個翻向一側。
      const drop = smoothstep(0, 1, this.roll);
      const fold = (smoothstep(0, .28, this.falling) - .32 * smoothstep(.32, .62, this.falling)) * (1 - drop);
      hips.rotation.z = drop * 1.44;
      hips.position.y = this.hipsRestHeight - .34 * drop - .08 * fold;
      chest.rotation.x += .32 * fold;
      for (const side of ['L', 'R']) {
        this.bones['FrontUpper' + side].rotation.x += .86 * fold;
        this.bones['FrontLower' + side].rotation.x -= 1.65 * fold;
      }
      head.rotation.x -= .22 * fold;
    } else if (this.roar != null) {
      const lift = Math.sin(this.roar * Math.PI);
      const toss = Math.sin(this.roar * TAU * 1.6) * lift;
      this.bones.neck.rotation.y += .67 * toss;
      head.rotation.z += .38 * toss;
      head.rotation.x -= .35 * lift;
      jaw.rotation.x += .46 * lift;
    } else if (this.winds != null) {
      chest.rotation.x += .11 * smoothstep(.46, .09, this.winds);
      head.rotation.z -= this.braces ? .36 : .12;
      if (this.braces) chest.rotation.x += .12;
    } else if (poseName === 'grind') {
      head.rotation.z = -.27;
      jaw.rotation.y = Math.sin(this.time * 12) * .09;
    }
    if (poseName !== 'grind') jaw.rotation.y = 0;
    if (this.limps && !this.falling) {
      const hitch = Math.max(0, Math.sin(this.stride * TAU));
      FrontLowerR.rotation.x += .39 * hitch;
      chest.rotation.z += .1 * hitch;
      head.rotation.z += .14;
      head.rotation.x -= .085;
      jaw.rotation.x += .14 + .09 * Math.sin(this.time * 6);
    }
  }

  smallMotions(poseName) {
    const t = this.time;
    const { seed } = this;
    this.push = poseName === 'root' ? Math.max(0, Math.sin(t * 2.1 + seed)) ** 3 : 0;
    return {
      breath: isWinded(poseName) ? PANT.lift * (this.pantLift ?? Math.sin(t * PANT.pace)) : this.limps ? .023 * Math.sin(t * 6) : Math.sin(t * (poseName === 'charge' ? 9 : 1.9)) * 0.008,
      nibble: poseName === 'graze' ? Math.sin(t * 6.3) * 0.03 + Math.sin(t * 0.9 + seed * 5) * 0.10 : 0,
      lap: poseName === 'drink' ? Math.sin(t * 7) * 0.022 : 0,
    };
  }

  showNerve(share) {
    const { bones, bracedFor: held } = this;
    if (this.manner === 'old-boar') {
      const { up, down, hips, chest, neck, head } = LOOK.stamp;
      const rises = held < up ? smoothstep(0, up, held) : 1 - smoothstep(up, down, held);
      bones.hips.rotation.x -= rises * hips;
      bones.chest.rotation.x -= rises * chest;
      bones.neck.rotation.x += share * (1 - 2 * rises) * neck;
      bones.head.rotation.x += share * (1 - rises) * head;
      return;
    }
    const { seconds, turn, tilt, beats } = LOOK.shake;
    if (held > seconds) return;
    const swing = Math.sin(held * beats * TAU) * Math.sqrt(1 - held / seconds);
    bones.neck.rotation.y += swing * turn * 0.6;
    bones.head.rotation.y += swing * turn * 0.4;
    bones.head.rotation.z += swing * tilt;
  }

  // 撞昏了：頭歪向一邊，甩兩下
  #reel(share) {
    const { neck, head } = this.bones;
    const { tilt, turn, from, shakes, lasts, swing } = DAZED;
    const at = (this.dazedFor - from) / lasts;
    const shake = at > 0 && at < 1 ? swing * Math.sin(at * shakes * TAU) * Math.sqrt(1 - at) : 0;
    neck.rotation.y += this.looksTo * share * turn * 0.5 + shake * 0.6;
    head.rotation.y += this.looksTo * share * turn * 0.5 + shake * 0.5;
    head.rotation.z -= this.looksTo * share * tilt + shake * 0.5;
  }

  placeHead(gait, motion, poseName) {
    const { bones, pose, time, seed, push } = this;
    const nod = gait.nod - (isWinded(poseName) ? PANT.nod * (this.pantLift ?? Math.sin(time * PANT.pace)) : 0);
    const lookAround = poseName === 'root'
      ? Math.sin(time * 0.8 + seed) * 0.28
      : Math.sin(time * 0.37 + seed * 9) * (poseName === 'stand' ? 0.22 : 0.06);
    bones.neck.rotation.set(pose.neck + motion.nibble * 0.5 - push * 0.20 - nod, lookAround, 0);
    bones.head.rotation.set(
      pose.head + motion.nibble + motion.lap - push * 0.30,
      lookAround * 0.6,
      poseName === 'graze' ? Math.sin(time * 3.1) * 0.05 : 0,
    );
    if (pose.lean < -0.02) this.#reel(pose.lean / POSES.dazed.lean);
    if (poseName === 'graze') bones.jaw.rotation.x = 0.06 + 0.06 * Math.sin(time * 9);
    else bones.jaw.rotation.x = isWinded(poseName) ? 0.34 + 0.14 * (this.pantLift ?? Math.sin(time * PANT.pace)) : poseName === 'charge' ? 0.28 : 0;

    const twitch = (rate, offset) => Math.max(0, Math.sin(time * rate + seed * offset) - 0.93) * 4.5 * Math.sin(time * 29);
    bones.earL.rotation.set(pose.ear, 0, twitch(0.83, 11));
    bones.earR.rotation.set(pose.ear, 0, -twitch(0.61, 4));
    bones.tail.rotation.set(gait.gallop * -1.9, 0, Math.sin(time * (poseName === 'graze' ? 5 : 2) + seed) * 0.4);
  }
}
