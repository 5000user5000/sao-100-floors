// 招式的份量：每一劍落下時，劍痕、石板、霜、花瓣、鏡頭與聲音怎麼反應。每一招的數字在 blows.mjs，這裡只管播。
// 她的沉重有設定可循：背後拖著主根、未央的「不退」會把人推開（boss.md §5）、腳下是結霜的石板。所以份量都落在她碰得到的東西上，
// 刀光只到劍摸得到的地方，不會飛出去變成投射物。判定與時間在 combat.mjs，這裡只讀。十三劍另有一套（thirteen-fx.mjs），不經過這裡。
import * as THREE from 'three';
import { CFG } from '../rules/config.mjs';
import { PALE, PINK, TEAL, WEIGHT, angleOf } from './blows.mjs';
import { createScars } from './scars.mjs';
import { sin, cos, atan2, hypot, min, max, abs, exp, PI, clamp } from '../../core/math.mjs';

const SPRING = 13, // 鏡頭沉下去再浮回來的快慢
  // 鏡頭拉遠之後，同樣大的東西在畫面上小了三成，特效跟著放大（層主 2026-12-25）。刀光不放大：它畫的就是劍摸得到的地方
  BIG = 1.3;
// 出劍前纏上劍身的光，照階段換顏色：霜、花、極光、鋼（層主 2026-12-25：其他技能的效果要再加強）
const AURA = [
  { tone: ['#c4f7ff', '#2fa7b8'], motes: 'light' },
  { tone: ['#ffc4d8', '#ff6f9f'], motes: 'petal' },
  { tone: ['#a6ffe6', '#7a5bff'], motes: 'light' },
  { tone: ['#f2f6ff', '#8fa6c8'], motes: 'light' },
];
// petals()：揮劍帶起的花瓣畫幾成，照選單的花瓣密度
// roll：震波與地裂（shockwave.mjs）；bloom：炸開的花；aura：纏在劍上的光（blade-aura.mjs）。由 court.mjs 更新與收掉
export function createWeight({ root, camera, strikes, roll, bloom, aura, gust, sfx, flash, slow, petals = () => 1 }) {
  const scars = createScars({ root, flash, count: 6 }),
    cam = { y: 0, v: 0 },
    here = new THREE.Vector3(),
    there = new THREE.Vector3(),
    // fall：幾秒後，疊著的劍痕一起碎
    S = { flare: 0, stepId: -1, launchId: -1, rings: new WeakSet(), fall: 0 };
  const nearby = (g, q) => clamp(1.35 - hypot(g.player.x - q.x, g.player.z - q.z) / 13); // 打在遠處的隊友身上時，鏡頭不用跟著沉
  const sink = (metres, g, at) => {
    if (!flash.calm) cam.v -= metres * SPRING * Math.E * nearby(g, at);
  };
  const play = (list, k = 1) => {
    for (const [name, gain, rate] of list ?? []) sfx(name, { gain: gain * k, rate });
  };
  const foot = (x, z, f, power) => {
    strikes.dust({ x: x + sin(f) * 0.3, z: z + cos(f) * 0.3, size: 1.1 + 0.5 * power, power: 0.7 });
    sfx('thud', { gain: 0.35 + 0.35 * power, rate: 1.12 - 0.16 * power });
  };

  // 落櫻斬照花瓣讓開的縫揮。直劈的弧稍微歪一點，不然從玩家背後看只剩一條線
  const alongSlit = angle => {
    const t = atan2(sin(angle), cos(angle)),
      back = cos(t) < 0,
      tilt = back ? t - Math.sign(t) * PI : t;
    return { tilt: Math.sign(tilt) * min(1.12, abs(tilt)), dir: back ? -1 : 1 };
  };
  // 從 a 到 b 這條線，在畫面上是幾度、多長、中點在哪（換算成平行於畫面的一段）。衝到鏡頭後面的只算到鏡頭前 2.2 公尺
  const across = (a, b) => {
    here.set(a.x, 1, a.z).applyMatrix4(camera.matrixWorldInverse);
    there.set(b.x, 1, b.z).applyMatrix4(camera.matrixWorldInverse);
    if (-there.z < 2.2 && -here.z > 2.2) there.lerp(here, 1 - (-here.z - 2.2) / (there.z - here.z));
    const far = -(here.z + there.z) / 2;
    for (const v of [here, there]) v.multiplyScalar(far / max(0.5, -v.z));
    const [x, y] = [there.x - here.x, there.y - here.y];
    return { deg: deg(atan2(y, x)), span: hypot(x, y), mid: here.lerp(there, 0.5).applyMatrix4(camera.matrixWorld) };
  };
  const deg = r => (r * 180) / PI;
  // 一劍留在空中的痕跡。突刺沿著她衝過來的線；落櫻斬沿著花瓣讓開的那道縫；其他的照她揮劍的弧
  function score(w, { k, b, m, me, run, spot, at, lean, color }) {
    const [long, wide, { lane, ...o } = {}] = w.scar,
      from = run ? b.from : b.goal,
      to = run ? b.goal : me,
      gap = hypot(me.x - b.goal.x, me.z - b.goal.z),
      slit = k === 'petal',
      path = lane && across(from, to),
      q = path?.mid ?? spot ?? at(slit ? 0.2 : clamp(gap * 0.55, 0.8, 2.2));
    scars.cut({
      x: q.x, z: q.z,
      y: path?.mid.y ?? 1.2,
      deg: lane ? path.deg : slit ? deg(b.petal?.ang ?? 0) : angleOf(lean),
      long: lane ? long * path.span : long * BIG,
      wide: wide * BIG,
      color,
      flare: 1.5,
      power: b.parried ? 0.8 : 1,
      // 連斬的前幾劍留在空中等最後一劍，單招的很快就散
      keep: m.then ? 0.42 : 0.12,
      stay: m.then ? 2.4 : 0.3,
      ...o,
    });
    // 最後一劍：疊著的整朵再亮一次，然後一起碎
    if (m.of && !m.then) {
      scars.flash();
      S.fall = 0.14;
    }
  }
  // 一劍落下
  function land(g, k, echoes) {
    const w = WEIGHT[k],
      b = g.boss,
      m = CFG.moves[k];
    if (!w) return;
    const run = w.thrust?.run,
      from = run ? b.from : b.goal,
      far = hypot(b.goal.x - b.from.x, b.goal.z - b.from.z),
      f = run && far > 0.5 ? atan2(b.goal.x - b.from.x, b.goal.z - b.from.z) : b.f,
      spot = k === 'fall' ? b.mark : null;
    const at = (d = 0) => (spot ? { x: spot.x, z: spot.z, f } : { x: b.goal.x + sin(f) * d, z: b.goal.z + cos(f) * d, f }),
      color = w.color ?? (b.bar > 2 ? PALE : TEAL),
      ground = !b.parried,
      k1 = b.parried ? 0.6 : 1,
      me = g[b.target] ?? g.player,
      // 被擋住的一劍，弧光也只畫到碰到的地方
      cut = b.parried ? 0.56 : b.met ? 0.6 : 2,
      stop = b.parried ? clamp(hypot(me.x - from.x, me.z - from.z) / (run ? far + 1.4 : m.reach || 4)) : 2,
      calm = flash.calm ? 0.55 : 1;
    const lean = k === 'petal' ? alongSlit(b.petal?.ang ?? 0) : { tilt: w.cut?.tilt, dir: w.cut?.dir ?? 1 };
    if (w.cut)
      strikes.slash({
        ...at(),
        f,
        y: 1.05,
        reach: w.cut.reach ?? m.reach,
        half: w.cut.half,
        ...lean,
        inner: w.cut.inner ?? 0.34,
        color,
        ink: 0.8, power: k1 * calm,
        cut,
      });
    // 劍壓：刀光外緣晚一步推開的一圈，比較淡；橫斬還會在石板上刮出一道弧
    if (w.cut && ground) {
      const reach = w.cut.reach ?? m.reach;
      strikes.slash({
        ...at(),
        f,
        y: 1.05, delay: 0.045, reach: reach * 1.24, half: w.cut.half * 0.94,
        ...lean,
        inner: 0.72,
        color: AURA[min(b.bar, 3)].tone[1],
        ink: 0.25, power: 0.75 * calm,
      });
      if (abs(lean.tilt ?? 0) < 0.6) roll.arc({ ...at(), reach: reach * 1.02, half: w.cut.half, color, power: 0.75 * calm });
    }
    // 被彈開的重劍：碰不到地，力道從接劍的人腳下往外散
    if (b.parried && w.sag >= 0.1)
      roll.roll({ x: me.x, z: me.z, from: 0.5, reach: 4 + 12 * min(0.2, w.sag), speed: 20, tall: 0.9, color, power: 0.55 });
    for (const c of echoes ?? [])
      if (!c.dead)
        strikes.slash({
          x: c.x, z: c.z, f: c.f, y: 1.05, reach: 3.6, half: 1.2, tilt: w.cut.tilt, color: PINK, ink: 0.6, power: 0.75 * calm,
        });
    if (w.thrust)
      strikes.lance({
        x: from.x, z: from.z,
        f,
        y: 1.12,
        reach: run ? far + 1.4 : m.reach,
        width: w.thrust.width * BIG,
        color,
        ink: 0.85, power: k1 * calm, cut: stop,
      });
    if (w.scar) score(w, { k, b, m, me, run, spot, at, lean, color });
    if (w.slab) {
      // 彈開她的重劍，力道是接劍的人扛下來的：石板裂在他腳下，小一號
      const [size, long, d] = w.slab,
        o = { bold: true, speed: 30, color, power: calm };
      if (ground) roll.crater({ ...at(d), size: min(8.6, size * 1.2), long, stay: 2.4, ...o });
      else roll.crater({ x: me.x, z: me.z, size: size * 0.62, stay: 1.5, ...o });
    }
    if (w.wave && ground) {
      const [far_, tall, slabs] = w.wave;
      roll.roll({
        ...at(w.slab?.[2] ?? 0),
        from: 0.5, reach: far_ * BIG, speed: 24, tall: tall * BIG,
        color,
        power: 0.85,
        slabs,
      });
    }
    for (const reach of w.arcs ?? []) if (ground) roll.arc({ ...at(), reach, half: 0.42, color, power: 0.8 });
    if (w.burst && ground) bloom.burst({ ...at(w.slab?.[2] ?? 1), y: 0.7, size: w.burst });
    if (w.lane) for (const [i, d] of [1.6, 3.6, 5.6].entries()) strikes.dust({ ...at(d), size: 2.1 + i * 0.3, delay: i * 0.06 });
    if (ground) {
      // 被彈開的劍碰不到地
      if (w.crack) strikes.crack({ ...at(w.crack[2]), size: w.crack[0], long: w.crack[1], color, power: calm });
      if (w.dust) strikes.dust({ ...at(w.dust[1]), size: w.dust[0] * 1.2 });
      if (w.stone) strikes.chips({ ...at(w.stone[1]), kind: 'stone', size: w.stone[0] * BIG, spread: w.stone[2] });
      if (w.stop && nearby(g, b.goal) > 0.4) slow(w.stop);
    }
    // 第二階段多花瓣，第三階段多極光：她把天上的光織進了雙翼（boss.md §6）
    if (b.bar === 1 && (w.cut || w.thrust))
      strikes.chips({
        ...at(0.6),
        y: 0.8, kind: 'petal', size: 3.4 * BIG,
        spread: w.cut?.half ?? 0.7,
        up: 0.8, color: '#f6cfda', power: k1, some: petals(),
      });
    for (const [far_, tall, delay, bright] of w.veil ??
      (b.bar === 2 && w.sag >= 0.08 && w.cut ? [[(w.cut.reach ?? m.reach) * 0.9, 2.2, 0, 0.8]] : []))
      if (ground) strikes.curtain({ ...at(), reach: far_, half: w.cut.half, tall, delay, color, power: bright * k1 * calm });
    if (w.frost && ground)
      strikes.chips({
        ...at(w.frost[1]),
        y: 0.5, kind: 'frost', size: w.frost[0] * BIG, spread: w.frost[2], up: 0.7,
        color: b.bar > 2 ? PALE : '#dff6ff',
        power: k1,
      });
    if (w.wind && ground)
      gust.blow({ ...at(), half: w.wind[1], reach: (m.reach || 5) * (run ? 0.4 : 1) + 1.5, power: w.wind[0] * 1.5 });
    if (ground) sink(w.sag, g, b.goal);
    S.flare = max(S.flare, clamp(w.sag * 7) * k1);
    play(ground ? w.sound : w.sound?.filter(q => q[0] === 'heavy'), ground ? 1 : 0.4);
  }
  return {
    WEIGHT,
    land,
    foot,
    sink,
    get dip() {
      return cam.y;
    },
    get flare() {
      return flash.calm ? 0 : S.flare;
    },
    update(dt, g) {
      const e = exp(-SPRING * dt),
        j = cam.v + SPRING * cam.y;
      cam.y = (cam.y + j * dt) * e;
      cam.v = (cam.v - SPRING * j * dt) * e;
      S.flare = max(0, S.flare - dt * 5);
      gust.update(dt);
      scars.update(dt);
      if (S.fall > 0 && (S.fall -= dt) <= 0) scars.shatter(0.02);
      const b = g.boss,
        w = WEIGHT[b.move];
      // 前兆走到三成開始纏上來，落劍那一刻最亮；越重的招燒得越旺。十三劍另有一套
      if ((w?.cut || w?.thrust) && ['tele', 'strike'].includes(b.state) && b.fin?.phase !== 'swords' && !g.over)
        aura.burn({
          want: b.state === 'strike' ? 1 : clamp((b.t / b.dur - 0.3) / 0.6),
          power: 0.85 + 3 * min(0.2, w.sag),
          wide: 0.26 + 0.9 * min(0.2, w.sag),
          over: 0.12 + 1.3 * min(0.2, w.sag),
          ...AURA[min(b.bar, 3)],
        });
      if (b.state === 'tele' && w) {
        // 落劍前：踏下重步，或蹬地衝出去
        const left = b.dur - b.t;
        if (w.step && left <= w.step && S.stepId !== b.teleId) {
          S.stepId = b.teleId;
          foot(b.x, b.z, b.f, clamp(w.sag * 6));
          sink(w.sag * 0.25, g, b);
        }
        if (w.launch && left <= w.launch && S.launchId !== b.teleId) {
          S.launchId = b.teleId;
          strikes.crack({ x: b.x, z: b.z, f: b.f, size: 1.2 });
          strikes.dust({ x: b.x, z: b.z, size: 2.4 });
          strikes.chips({ x: b.x, z: b.z, f: b.f + PI, kind: 'stone', size: 2.2, spread: 0.9 });
          sfx('thud', { gain: 0.8, rate: 0.85 });
        }
        if (b.move === 'fall' && b.t > CFG.moves.fall.up && S.launchId !== b.teleId) {
          S.launchId = b.teleId;
          strikes.crack({ ...b.veil, f: b.f, size: 1.5 });
          strikes.dust({ ...b.veil, size: 3 });
          sfx('thud', { gain: 0.9, rate: 0.8 });
          sink(0.06, g, b);
        }
      }
      for (const r of b.rings ?? [])
        // 花眠之擁：樹根竄出
        if (r.done && !S.rings.has(r)) {
          S.rings.add(r);
          strikes.crack({ x: r.x, z: r.z, size: 2.3, color: TEAL });
          strikes.dust({ x: r.x, z: r.z, size: 3 });
          sink(WEIGHT.embrace.sag, g, r);
          sfx('slab', { gain: 0.5, rate: 1.15 });
        }
    },
    clear() {
      cam.y = cam.v = S.flare = 0;
      S.stepId = S.launchId = -1;
      S.fall = 0;
      scars.clear();
      gust.clear();
    },
    dispose: () => scars.dispose(),
  };
}
