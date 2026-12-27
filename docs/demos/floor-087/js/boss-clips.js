// 巨鯨維爾坎的姿勢：不存動作檔，由少數幾個控制量即時算出每一節的轉角，游動、轉彎、出招可以自由疊加。
// 控制量先各自平滑地追向目標，再換算成骨骼。軸向同 rig.js：x 正往下點（尾巴那一側則是抬起）、y 正往左轉、z 正往左倒。
// 機械件（風扇、尾噴瓣、齒輪、排氣口、油壓缸、羽刃）也在這裡帶動：thrust 管引擎、heat 管散熱。
// MIT. ai_assisted: true, human_reviewed: false
const { sin, cos, min, max, abs, atan2, sign, PI } = Math;
export const clamp = (x, a, b) => min(b, max(a, x));
export const smooth = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };

/** 每個控制量的靜止值與追趕速度（每秒）。amp 擺幅、freq 擺動快慢、arch 弓背、bend 側彎、jaw 張嘴、gill 鰓板、fin 舉鰭、sweep 鰭往後收、blade 背刃豎起、slap 拍鰭、tail 尾巴掃向哪一側、roll 側傾、heat 散熱（排氣口與頭冠張開）、thrust 引擎推力 */
const DRIVE = { amp: [.16, 1.8], freq: [.42, 1.6], arch: [0, 2.2], bend: [0, 1.8], jaw: [0, 5], gill: [0, 4], fin: [.05, 2.2], sweep: [0, 2.4], blade: [0, 5], slapL: [0, 16], slapR: [0, 16], tail: [0, 9], tailUp: [0, 6], roll: [0, 2], head: [0, 2.4], nod: [0, 3], heat: [0, 2.2], thrust: [.3, 1.6], lie: [0, 3.2] };
/** 波由頭傳到尾：越後面的節越慢、擺得越大。drop：倒地時尾巴一節一節垂到地上 */
const CHAIN = [['waist', .20, .5, 0], ['loin', .50, 1.15, -.10], ['tail1', .85, 1.8, -.10], ['tail2', 1.10, 2.4, -.05], ['tail3', 1.25, 3.0, .05]];
/** 倒地時鰭最多垂到這個角度，再低就插進地裡 */
const FIN_LOW = -.045;
/** 羽刃收起時的轉角：鰭往後收，外側的跟著往後、內側的往回轉，全部疊成一束 */
const FOLD = [.42, .16, -.14, -.42, -.68];
/** 排氣口、頭冠以外，外甲脫落的順序：shed(1) 掉前兩片，shed(2) 全掉 */
const SHED = [1, 1, 2, 2];

export function createSwim(rig, actor) {
  const id = rig.id, p = actor.pose, v = {}, want = {}, gone = new Float32Array(7), up0 = [0, 0], flex = [0, 0], bare = new Float32Array(4);
  const at = (b) => rig.bones[id[b]].at, spin = { fan: 0, gear: 0, core: 0 };
  // 油壓缸：外筒掛在頭上、活塞桿掛在下顎，兩端永遠對準
  const J = at('jaw'), A = at('jsleeve'), B = at('jrod'), aim0 = atan2(-(B[1] - A[1]), B[2] - A[2]);
  let phase = 0, stroke = 0, breath = 0, level = 0;
  for (const [k, [x]] of Object.entries(DRIVE)) v[k] = want[k] = x;
  const turn = (bone, x, y = 0, z = 0) => { const o = id[bone] * 7; p[o] = x; p[o + 1] = y; p[o + 2] = z; };
  const size = (bone, k) => { p[id[bone] * 7 + 6] = max(.001, k); };
  const swim = {
    v, gone,
    /** 改變目標；沒提到的控制量回到靜止值 */
    aim(o) {
      for (const [k, [x]] of Object.entries(DRIVE)) if (k !== 'lie') want[k] = o[k] ?? x;
      // 倒地（鰓開、鰭垂）或準備掙脫時身體貼著地面：頭尾只能往上抬
      want.lie = ((o.gill ?? 0) >= .4 && (o.fin ?? 0) < 0) || (want.lie && (o.arch ?? 0) < -1) ? 1 : 0;
    },
    /** 外甲脫落的程度：0 完整、1 掉肩甲與背甲、2 連額甲與肩背主甲也掉，露出底下燒紅的骨架 */
    shed(k) { level = k; },
    get worn() { return level; },
    reset() { for (const k of Object.keys(v)) v[k] = want[k] = DRIVE[k][0]; gone.fill(0); bare.fill(0); level = 0; },
    /** 下一次拍尾往下的時間點可以用來配聲音 */
    get beat() { return sin(phase); },
    update(dt) {
      for (const [k, [, rate]] of Object.entries(DRIVE)) v[k] += (want[k] - v[k]) * -Math.expm1(-(k === 'lie' && !want.lie ? .9 : rate) * dt);           // 離地時慢慢放開，尾巴才不會甩進地裡
      phase = (phase + dt * v.freq * 2 * PI) % (2 * PI);
      stroke = (stroke + dt * v.freq * PI) % (2 * PI);              // 鰭划得比尾巴慢一倍
      breath = (breath + dt * 1.1) % (2 * PI);
      const a = v.amp, L = v.lie, arch = v.arch * (1 - L) + abs(v.arch) * .55 * L, hot = clamp(v.heat + level * .12, 0, 1), jaw = v.jaw * .58 * (1 - .45 * L) + .012 * sin(breath), skim = max(0, actor.tilt) * smooth(v.sweep * 1.4 - .4), quake = v.lie * abs(v.arch) * .012 * sin(breath * 40);
      // skim：俯衝時身體往下斜，頸子反過來抬平，衝角才會貼著地面掠過而不是插進去
      turn('root', -arch * .10 * (1 - L) - skim * .6, 0, v.roll + quake);
      p[id.root * 7 + 4] = a * .55 * sin(phase + 1.2) * (1 - L);    // 每拍一次尾巴，整個身體微微沉浮
      turn('chest', -a * .15 * sin(phase + .3) - arch * .08 - skim * .25, v.bend * .20, 0);
      turn('head', a * .16 * sin(phase + .6) + v.nod - jaw * .22 - jaw * .62 * L - arch * .06 * L - .02 * L - skim * .35, v.bend * .28 + v.head, 0);
      turn('jaw', jaw);
      // 顎的油壓缸
      const c = cos(jaw), s0 = sin(jaw), ry = B[1] - J[1], rz = B[2] - J[2], by = J[1] + ry * c - rz * s0, bz = J[2] + ry * s0 + rz * c, d = atan2(-(by - A[1]), bz - A[2]) - aim0;
      turn('jsleeve', d); turn('jrod', d - jaw);
      for (const [b, w, lag, drop] of CHAIN) turn(b, a * w * sin(phase - lag) * (1 - .7 * L) + arch * .15 + drop * L * (1 - .55 * abs(v.arch)) + v.tailUp * (L ? .035 : -.12) * w, -v.bend * .26 * w + v.tail * .30 * w, 0);
      for (const [k, s, i] of [['L', 1, 0], ['R', -1, 1]]) {
        const slap = v[`slap${k}`], row = sin(stroke + (s > 0 ? 0 : .3)), low = -.7 + (FIN_LOW + .7) * min(1, L * 1.6);
        const up = max(low, (v.fin < 0 ? v.fin * .6 : v.fin) + slap * .85 + a * .55 * row);
        if (dt) flex[i] += (clamp((up - up0[i]) / dt * .11, -.5, .5) - flex[i]) * -Math.expm1(-7 * dt);      // 羽刃比手臂慢半拍，揮得快就往回彎
        up0[i] = up;
        const f = flex[i], wide = clamp(v.fin * .5 + slap * .5 + max(0, a - .2) + .12 * row * (1 - L), -.4, 1);
        turn(`fin${k}0`, -a * .5 * cos(stroke) * (1 - L), s * v.sweep * .55, s * up);
        turn(`fin${k}1`, 0, s * v.sweep * .34, s * max(low * .4, up * .30 + a * .45 * sin(stroke - .7) - f * .3));
        turn(`fin${k}2`, 0, s * v.sweep * .22, s * max(low * .3, up * .22 + a * .55 * sin(stroke - 1.3) - f * .5));
        for (let n = 0; n < 5; n++) turn(`feat${k}${n}`, 0, s * (FOLD[n] * v.sweep + (n - 1.5) * .085 * wide), s * max(low * .4, -f * (.55 + .06 * n) + a * .12 * sin(stroke - 1.8 - n * .3)));
        for (let n = 0; n < 3; n++) turn(`gill${k}${n}`, 0, -s * (v.gill * (1.55 + .10 * n) * (1 + .05 * sin(breath * 3 + n)) + (.02 + .05 * hot) * (1 + sin(breath + n * .5))), 0);
        turn(`fluke${k}`, a * 1.0 * sin(phase - 3.7) * (1 - L), s * .08 * sin(phase - 3.2), s * (.12 * cos(phase - 3.4) * (1 - L) - .10 * L));
        turn(`stab${k}`, a * .6 * sin(phase - 1.4) - arch * .2, s * v.sweep * .4, s * (.10 * sin(stroke - 1) * (1 - L) + v.roll * .3 + .16 * L));
        // 引擎：吊艙跟著轉彎與推力偏轉，尾噴瓣隨推力張開
        turn(`nac${k}`, -.10 * v.thrust + arch * .06, s * .04 * v.thrust, s * (.05 * v.thrust - s * v.bend * .10));
        turn(`fan${k}`, 0, 0, s * spin.fan);
        for (let n = 0; n < 3; n++) { const q = n * 2 * PI / 3, o = -.16 + .52 * v.thrust + .02 * sin(breath * 9 + n * 2) * v.thrust; turn(`noz${k}${n}`, cos(q) * o, -s * sin(q) * o, 0); }
      }
      spin.fan = (spin.fan + dt * (1.5 + 24 * v.thrust)) % (2 * PI);
      spin.gear = (spin.gear + dt * (.35 + 2.2 * hot + .9 * v.thrust)) % (4 * PI);
      spin.core = (spin.core + dt * (.5 + 3.5 * hot)) % (2 * PI);
      turn('gear0', 0, 0, spin.gear); turn('gear1', 0, 0, -spin.gear * 1.5); turn('cogL', 0, 0, -spin.gear * 3.5); turn('cogR', 0, 0, -spin.gear * 3.5); turn('core', 0, 0, spin.core);
      for (let i = 0; i < 4; i++) turn(`vent${i}`, max(0, 1.05 * smooth(hot * 1.5 - i * .12) + .03 * hot * sin(breath * 13 + i * 1.7)));
      turn('crown', -.20 + .34 * max(v.blade, hot) + .02 * sin(breath + 1) - .12 * L);
      for (let i = 0; i < 7; i++) {
        turn(`blade${i}`, -.14 + .32 * v.blade - .26 * L * (1 - v.blade) + (.03 + .10 * a) * sin(phase - 1 - i * .5));
        gone[i] = max(0, gone[i] - dt * .22);                       // 射出去的背刃約四秒後重新摺出來
        size(`blade${i}`, smooth((1 - gone[i]) * 1.6));
      }
      for (let i = 0; i < 4; i++) { const on = level >= SHED[i] ? 1 : 0; bare[i] += clamp(on - bare[i], -dt * 1.5, dt * 5); size(`shed${i}`, 1 - bare[i]); }
    }
  };
  actor.swim = swim;                                               // 測試時由 __demo.court.whale.actor 直接看外甲與控制量
  return swim;
}
