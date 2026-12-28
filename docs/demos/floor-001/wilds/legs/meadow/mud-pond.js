// 泥塘是野豬的地盤：狼追著人跑到大野豬旁邊就停住，兩邊對著一會兒，狼退回去。只是對峙，互相不扣血，不給東西，不出字。
// 沿路經過的人也看得到一次：一隻狼小跑到塘邊，兩邊對著，狼退回去（show）。
// 塘的外側固定住兩隻灰狼。怎麼追、怎麼咬照舊（beasts/loners.js、fighting-wolf.js），這裡只管停下來的那一段；四處走動的狼追到這裡也一樣。
import { distance, wrapAngle } from '../../lib/math.js';
import { SPOTS, STOP_AT, pointOnRoad } from '../../terrain/land.js';
import { LoneWolves } from '../../beasts/lone-wolves.js';
import { HELPS_WITHIN } from '../../beasts/roam-table.js';
import { isNight } from '../../beasts/roam.js';

// Cardinal 定的在上面，沒寫到、先試的在下面。公尺、秒
export const POND = {
  homes: [{ far: 34, turn: -0.06 }, { far: 36, turn: 0.05 }], // 離泥塘多遠、偏幾弧度；0 是正背著路。都在 30～40 之間
  near: 8, // 狼離大野豬這麼近就停
  mud: 12.5, // 人踩進泥裡（和 map.js 的 mud 一樣大），追他的狼到塘邊也停
  paws: 0.5, // 野豬站起來、轉過去刨地
  faces: 2.5, // 兩邊對著
  spares: 60, // 狼退走以後，這麼多秒不再追
  // 演給沿路經過的人看：還有 from 公尺，狼先出發；剩 starts 公尺開始對峙（再遠，直拿的手機上狼只有二十點寬；再近，跑著的人看不滿兩秒）；ends 以內就過頭了。front：在塘心的前面（順著人走的方向）幾公尺
  passing: { from: 100, starts: 45, ends: 25, front: 9, every: 240 },

  again: 180, // 同一隻狼這麼多秒內只停一次，不然繞著泥塘跑就永遠沒事
  waits: 2, // 野豬正在衝人：等牠衝完才開始算，最多等這麼多秒
  within: 4, // 平常走動的範圍
  comesBack: 360, // 打倒以後多久再有，和四處走動的一樣
  edge: 1.5, // 泥的外緣再出去這麼多，就算到了塘邊
  offRoad: 25, // 離路這麼近算沿路走
  hurries: { least: 4.4, most: 6.5 }, // 演的那隻趕過去，每秒幾公尺
  leans: 0.8, // 演的地方再往路這邊偏幾弧度：直拿跑回程時，畫面裡才看得滿兩秒
  lingers: 40, // 人停在半路，狼最多等這麼多秒
  step: { from: 1.3, to: 1.9, speed: 1.9 }, // 野豬往前頂一步：對峙開始後第幾秒到第幾秒
  backs: { seconds: 1.1, speed: -1.6 }, // 狼先看著野豬倒退
  trots: { speed: 4.4, most: 9, until: 8 }, // 再轉身小跑回去：最多幾秒，離家多近就慢下來
  unseen: 45, // 不在人面前出現、不見
  asleep: 200, // 人離泥塘這麼遠，什麼都不用算
};
const HOLDS = POND.paws + POND.faces;

const headingTo = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);

function homesBeyond(pond) {
  const road = pointOnRoad(STOP_AT.wallow);
  const out = headingTo(road, pond);
  return POND.homes.map(({ far, turn }, i) => ({ x: pond.x + Math.cos(out + turn) * far, y: pond.y + Math.sin(out + turn) * far, within: POND.within, seed: 1889 + i }));
}

export class MudPond {
  // herds：野豬（beasts/boars.js）
  constructor(shared, herds) {
    Object.assign(this, { herds, sound: shared.sound, at: SPOTS.wallow, drawnWithin: Math.min(POND.asleep - 40, shared.quality.beasts.simulateWithin) }); // 整群睡著的時候什麼都不畫
    this.den = new LoneWolves(shared, POND.homes.length, 'meadow');
    homesBeyond(this.at).forEach((home, i) => Object.assign(this.den.wolves[i], { roams: false, isBold: true, home, pool: 'wolf', troop: 'mud-pond', comesBack: POND.comesBack, mayCome: () => false })); // 可不可以過來由 roam.js 說，見 Roam.adopt
    this.roamers = []; // 四處走動的狼
    this.standoffs = new Map(); // 哪一頭野豬 → { seconds 對著幾秒了, waited 等牠幾秒了, wolves }
    this.leaving = new Map(); // 哪一隻狼 → { seconds, boar }
    this.rested = new WeakMap(); // 哪一隻狼 → 第幾秒以後才會再停
    this.clock = 0;
    this.stars = [];
    this.show = null; // 正要演的：{ wolf, spot, at 走到了沒有, seconds }
    this.shownAt = -Infinity;
    this.isShowNext = true; // 第一次一定演，之後兩次演一次
    this.wasAlong = null;
    this.isDecided = false; // 這一趟走過來，演不演決定了
    this.moodFor = wolf => this.#moodOf(wolf);
  }

  get wolves() {
    return this.den.wolves;
  }

  get targets() {
    return this.den.targets;
  }

  get isChasing() {
    return this.den.isChasing;
  }

  // 正在對峙的那一幕在哪（野豬和最近那隻狼的中間）；沒有是 null。不搶鏡頭，按「看牠」才轉過去（play/fight-watch.js）
  get sight() {
    return this.#sceneOf(false);
  }

  // 演給路過的人看的那一次：「看一眼」用（glance.js）。人已經走到旁邊、或畫面上沒有畫出那兩隻，就沒有了
  get passing() {
    const scene = this.untilPond > POND.passing.ends ? this.#sceneOf(true) : null;
    return scene?.stars.every(({ body }) => body.mesh.visible) ? scene : null;
  }

  #sceneOf(isShow) {
    for (const [boar, standoff] of this.standoffs) {
      if (standoff.isShow !== isShow) continue;
      let foe = null;
      for (const wolf of standoff.wolves) if (!foe || distance(wolf, boar) < distance(foe, boar)) foe = wolf;
      if (foe) return { x: (boar.x + foe.x) / 2, y: (boar.y + foe.y) / 2, seconds: standoff.seconds, stars: [boar, foe] };
    }
    return null;
  }

  // now：{ hour, snap }；groups：每一群現在在哪（作息表）
  update(dt, player, clock, groups, { hour, snap }) {
    this.clock += dt;
    this.#comeAndGo(dt, player, groups, hour, snap);
    if (distance(this.at, player) > POND.asleep) {
      this.#forgetAll();
      for (const wolf of this.wolves) {
        if (wolf.isHunting) wolf.calmDown();
        Object.assign(wolf, { awake: false, anger: 0 });
        wolf.body.mesh.visible = false;
      }
      return;
    }
    this.#passBy(dt, player, groups);
    this.den.update(dt, player, clock, this.moodFor);
    for (const wolf of this.wolves) this.#watch(wolf, groups, player);
    for (const wolf of this.roamers) this.#watch(wolf, groups, player);
    for (const [boar, standoff] of this.standoffs) this.#hold(boar, standoff, dt);
    this.#setStage();
    for (const wolf of [...this.wolves, ...this.roamers]) wolf.hasLetGo = !wolf.isAngry && this.#isHeld(wolf); // 剛挨過打，但是已經不打了
    for (const [wolf, state] of this.leaving) this.#leave(wolf, state, dt);
  }

  // 白天和傍晚、野豬在泥塘的時候才有。剛進場直接站好，之後不在人眼前出現或不見
  #comeAndGo(dt, player, groups, hour, snap) {
    const isTheirs = !isNight(hour) && Object.values(groups).some(({ kind, at, doing }) => kind === 'boar' && at === 'wallow' && doing !== 'travel');
    for (const wolf of this.wolves) {
      if (wolf.isGone && wolf.stayAway(dt, player)) continue;
      if (wolf.isOut === isTheirs || wolf.isAngry || this.#isHeld(wolf)) continue;
      const spot = wolf.isOut ? wolf : wolf.home;
      if (!snap && (this.#isInSight(spot, player))) continue;
      wolf.calmDown();
      Object.assign(wolf, { isOut: isTheirs, awake: false, life: wolf.fullLife, sinceHit: Infinity });
    }
  }

  // 在人眼前，或轉個頭就看得到。遠到根本畫不出來的不算，不然天亮的時候走過來，狼永遠等不到出場
  #isInSight(spot, player) {
    const away = distance(spot, player);
    return away < POND.unseen || (away < this.drawnWithin && Boolean(player.sees?.(spot)));
  }

  // 正在對峙的那兩隻，手機上也一定畫得到，到狼退回去為止（beasts/stage-places.js）
  #setStage() {
    for (const star of this.stars) star.onStage = false;
    this.stars = [...((this.#sceneOf(true) ?? this.#sceneOf(false))?.stars ?? [])];
    for (const [wolf, { boar, isStar }] of this.leaving) if (isStar) this.stars.push(boar, wolf);
    for (const star of this.stars) star.onStage = true;
  }

  // 有人沿路走過來：演不演、狼出發、等人走近
  #passBy(dt, player, groups) {
    const { from, starts, ends, front, every } = POND.passing;
    const ahead = STOP_AT.wallow - player.along;
    const isComing = this.wasAlong !== null && (player.along - this.wasAlong) * ahead > 0;
    this.wasAlong = player.along;
    this.untilPond = Math.abs(ahead);
    if (this.untilPond > from) this.isDecided = false;
    const isBusy = Boolean(player.isHunted || player.seat || player.isDown);
    const { show } = this;
    if (!show) {
      if (this.isDecided || !isComing || isBusy || this.untilPond > from || this.untilPond <= starts || player.offRoad > POND.offRoad || this.clock - this.shownAt < every) return;
      const wolf = this.wolves.find(one => one.isOut && !one.isGone && one.awake && !one.isAngry && !this.#isHeld(one));
      if (!wolf || !this.#nearestAdult(this.at, groups)) return;
      this.isDecided = true;
      const isNow = this.isShowNext;
      this.isShowNext = !isNow || this.shownAt === -Infinity;
      if (!isNow) return;
      const road = pointOnRoad(STOP_AT.wallow);
      const along = Math.atan2(road.ty, road.tx) + (ahead > 0 ? 0 : Math.PI);
      const toRoad = headingTo(this.at, road);
      const way = along + Math.sign(wrapAngle(toRoad - along)) * POND.leans;
      this.show = { wolf, spot: { x: this.at.x + Math.cos(way) * front, y: this.at.y + Math.sin(way) * front }, isThere: false, seconds: 0, pace: Math.max(2, player.speed) };
      return;
    }
    const { wolf, spot } = show;
    if (wolf.isAngry || wolf.isGone || !wolf.isOut) return void (this.show = null); // 人先砍了牠：照平常打
    show.seconds += dt;
    show.pace = Math.max(2, player.speed);
    show.isThere ||= distance(wolf, spot) < 1;
    const { mother } = this.herds;
    const boar = this.#nearestAdult(mother, groups) === mother ? mother : this.#nearestAdult(spot, groups); // 說的是母豬，就由牠來
    if (isBusy || !boar || this.untilPond <= ends || show.seconds > POND.lingers) this.#sendHome(wolf, boar);
    else if (show.isThere && this.untilPond <= starts) {
      this.show = null;
      this.shownAt = this.clock;
      this.isShowNext = false;
      this.#stop(wolf, boar, true);
    }
  }

  #sendHome(wolf, boar) {
    this.show = null;
    this.leaving.set(wolf, { seconds: POND.backs.seconds, boar: boar ?? this.herds.mother });
    wolf.tired = POND.spares;
  }

  // 在泥塘裡、醒著的大野豬，離 spot 最近的那一頭
  #nearestAdult(spot, groups, within = Infinity) {
    let nearest = null;
    let near = within;
    for (const boar of this.herds.boars) {
      const group = groups[boar.groupId];
      if (boar.young || boar.isGone || !boar.awake || group?.at !== 'wallow' || group.doing === 'travel') continue;
      const away = distance(boar, spot);
      if (away < near) [nearest, near] = [boar, away];
    }
    return nearest;
  }

  // 追著人的這一隻，要不要停下來。正在壓低、撲、咬的先撲完；縮著、倒著的先站穩
  #watch(wolf, groups, player) {
    if (!wolf.isOut || wolf.isGone) {
      if (wolf.isGone) this.rested.delete(wolf);
      return this.#drop(wolf);
    }
    if (this.#isHeld(wolf)) {
      if (wolf.isAngry) this.#breakOff(wolf); // 人砍了牠：照平常打
      return;
    }
    if (!wolf.isHunting || !wolf.isAngry || wolf.bite || wolf.hurtFor || wolf.liesFor || this.rested.get(wolf) > this.clock) return;
    const boar = this.#hostFor(wolf, groups, player);
    if (boar) this.#stop(wolf, boar);
  }

  // 旁邊的大野豬；人踩在泥裡、狼追到塘邊，遠一點的那頭也站起來。同一群的已經停下來了，就跟著停
  #hostFor(wolf, groups, player) {
    for (const [boar, { wolves }] of this.standoffs)
      for (const mate of wolves) if (mate.troop === wolf.troop && distance(mate, wolf) < HELPS_WITHIN) return boar;
    const beside = this.#nearestAdult(wolf, groups, POND.near);
    if (beside || distance(player, this.at) > POND.mud || distance(wolf, this.at) > POND.mud + POND.edge) return beside;
    return this.#nearestAdult(wolf, groups);
  }

  // isShow：演給路過的人看的，不算停過一次
  #stop(wolf, boar, isShow = false) {
    wolf.calmDown();
    Object.assign(wolf, { anger: 0, isStruck: false });
    if (!isShow) this.rested.set(wolf, this.clock + POND.again);
    const standoff = this.standoffs.get(boar);
    if (standoff) {
      standoff.isShow &&= isShow;
      return void standoff.wolves.add(wolf);
    }
    this.standoffs.set(boar, { seconds: 0, waited: 0, wolves: new Set([wolf]), isShow });
    if (boar.mood === 'threat' && !boar.isAngry) boar.calmDown(); // 正要趕人，狼來了：先顧狼
    this.sound.at('snort', boar);
    this.sound.at('growl', wolf);
  }

  #hold(boar, standoff, dt) {
    const { step } = POND;
    const before = standoff.seconds;
    if (boar.canFaceOff || standoff.waited > POND.waits) standoff.seconds += dt;
    else standoff.waited += dt;
    const now = standoff.seconds;
    if (now >= HOLDS || boar.isGone || !boar.awake) return this.#end(boar, standoff);
    let foe = null;
    for (const wolf of standoff.wolves) if (!foe || distance(wolf, boar) < distance(foe, boar)) foe = wolf;
    const isPawing = now < POND.paws;
    const isStepping = now >= step.from && now < step.to;
    if (isStepping && before < step.from) this.sound.at('huff', boar);
    boar.faces = { heading: headingTo(boar, foe), pose: isPawing ? 'threat' : 'charge', turnRate: isPawing ? 7 : 3, speed: isStepping ? step.speed : 0, paws: isPawing };
  }

  #end(boar, { wolves }) {
    this.standoffs.delete(boar);
    boar.faces = null;
    for (const wolf of wolves) {
      this.leaving.set(wolf, { seconds: 0, boar, isStar: wolf.onStage });
      wolf.tired = POND.spares;
    }
  }

  #leave(wolf, state, dt) {
    state.seconds += dt;
    if (state.seconds > POND.backs.seconds + POND.trots.most || (state.seconds > POND.backs.seconds && distance(wolf, wolf.home) < POND.trots.until)) this.leaving.delete(wolf);
  }

  #isHeld(wolf) {
    if (this.leaving.has(wolf) || this.show?.wolf === wolf) return true;
    for (const { wolves } of this.standoffs.values()) if (wolves.has(wolf)) return true;
    return false;
  }

  // 這一隻不算了；沒有別隻就散了
  #drop(wolf) {
    this.leaving.delete(wolf);
    for (const [boar, { wolves }] of this.standoffs) {
      if (!wolves.delete(wolf) || wolves.size) continue;
      this.standoffs.delete(boar);
      boar.faces = null;
    }
  }

  // 對峙馬上結束，一起停下來的也是
  #breakOff(wolf) {
    this.leaving.delete(wolf);
    for (const [boar, { wolves }] of this.standoffs) {
      if (!wolves.has(wolf)) continue;
      this.standoffs.delete(boar);
      boar.faces = null;
    }
  }

  #forgetAll() {
    for (const wolf of [...this.wolves, ...this.roamers]) wolf.hasLetGo = false;
    for (const star of this.stars) star.onStage = false;
    this.stars = [];
    this.show = null;
    for (const boar of this.standoffs.keys()) boar.faces = null;
    this.standoffs.clear();
    this.leaving.clear();
  }

  // 狼這一格怎麼站（beasts/loners.js 的 mood）；沒事是 null
  #moodOf(wolf) {
    if (this.show?.wolf === wolf) {
      const { spot, isThere, pace } = this.show;
      if (isThere) return { heading: headingTo(wolf, this.at), speed: 0, pose: null };
      const left = distance(wolf, spot);
      const time = Math.max(0.5, (this.untilPond - POND.passing.starts) / pace); // 人走到那裡之前趕到
      return { heading: headingTo(wolf, spot), speed: Math.min(1 + left * 2, Math.max(POND.hurries.least, Math.min(POND.hurries.most, left / time))), pose: null };
    }
    const state = this.leaving.get(wolf);
    if (state) {
      if (state.seconds < POND.backs.seconds) return { heading: headingTo(wolf, state.boar), speed: POND.backs.speed, pose: 'growl' };
      return { heading: headingTo(wolf, wolf.home), speed: POND.trots.speed, pose: null };
    }
    for (const [boar, { wolves }] of this.standoffs) if (wolves.has(wolf)) return { heading: headingTo(wolf, boar), speed: 0, pose: 'growl' };
    return null;
  }
}
