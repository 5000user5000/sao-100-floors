// 主線第 1 章在北城門的那一段：艾芮的對話、立誓、三劍（floors/floor-093/quests/quest-main-bloom-day.md 第 1 章）。
// 她的樣子與動作在 airi.mjs，三劍的規則在 lesson.mjs，進度在 main.mjs，對話框在 ui/talk.mjs。這裡只排順序。
import { createAiri, POST, BAR, TALK, SHOW, GUARD, SALUTE } from './airi.mjs';
import { createLesson } from './lesson.mjs';
import { createMark } from './mark.mjs';
import { createSlit } from '../core/petal-slit.mjs';
import { createSweep } from '../core/sweep.mjs';
import { leadOf } from '../ui/lead.mjs';
import { canSwear } from '../core/oath.mjs';
import { pose } from '../core/env.mjs';
import { SAFE } from '../rules/config.mjs';
import { VOWS } from '../scene/castle-map.mjs';
import { STAND } from '../models/squire.mjs';
import { sin, cos, atan2, hypot, clamp, wrap, max, PI } from '../core/math.mjs';

const NEAR = 2.7, // 走到幾公尺內可以交談
  APART = 1.7, // 說話時兩人隔多遠
  // 三劍在城門前的空地：她站的位置、玩家站的位置
  RING = { x: 0.6, z: 132.4 },
  START = { x: 0.2, z: 135.6 },
  BLADE = 0.76;
const CUT = Symbol('對話被打斷');
// 玩家聽人說話的站姿：劍收在背上，兩手垂著
const LISTEN = pose({
  hy: -0.02, lean: 0.02, lx: 0.26, ly: 0.83, lz: 0.03, rx: -0.27, ry: 0.84, rz: 0.04, dx: 0, dy: -0.1, dz: 1, nod: 0.06,
});

export function createGate({ zone, env, scene, stage, ctx, low }) {
  const { S, U, say: tell, sfx, num } = zone,
    { t, story, talk: ui, camera, world: w } = ctx,
    H = (x, z) => zone.height(x, z),
    airi = createAiri({ env, scene, stand: stage.stand, low }),
    lesson = createLesson({ home: RING }),
    her = Object.assign(lesson.her, { lens: 7 }),
    mark = createMark({ parent: scene, calm: () => ctx.flash.calm }),
    slit = createSlit({ U, camera }),
    sweep = createSweep(zone.arc),
    lead = leadOf({ t, camera });
  let run = 0, // 每一段對話一個編號，被打斷就換號，舊的那一段自己停下來
    busy = false,
    more = false, // 這次是之後再來的練習
    asked = false,
    scold = -9;
  const me = () => zone.game.player,
    gap = () => hypot(me().x - airi.at.x, me().z - airi.at.z);

  /* ---------- 說話 ---------- */
  const say = async key => {
      if ((await ui.say('airi', key)) === null) throw CUT;
    },
    ask = async (key, picks) => {
      const i = await ui.ask('airi', key, picks);
      if (i === null) throw CUT;
      return picks[i];
    },
    wait = sec =>
      new Promise((ok, no) => {
        const id = run;
        setTimeout(() => (id === run && !zone.dead ? ok() : no(CUT)), sec * 1000);
      });
  // 玩家走到她面前站好。鏡頭有兩個：both 從旁邊看兩個人，her 在他身旁看著她；直式手機太窄，都用 her
  // cut：人直接站好、鏡頭直接換過去，不從背後推
  let shots = null;
  function meet({ cut = false, base = null, shot = 'her' } = {}) {
    const p = me(),
      a0 = atan2(p.x - airi.at.x, p.z - airi.at.z),
      a = base === null ? a0 : base + clamp(wrap(a0 - base), -0.6, 0.6),
      to = { x: airi.at.x + sin(a) * APART, z: airi.at.z + cos(a) * APART },
      far = hypot(p.x - to.x, p.z - to.z),
      walk = max(0.3, far / 2.6),
      // 鏡頭在他背後、靠路中央的那一側，才不會卡進牆裡
      side = airi.at.x > 1 ? -1 : 1,
      tall = camera.aspect < 1,
      y = H(airi.at.x, airi.at.z),
      // 從她站的地方算：往他那邊幾公尺、往旁邊幾公尺、多高
      spot = (u, v, h) => [airi.at.x + sin(a) * u + side * cos(a) * v, y + h, airi.at.z + cos(a) * u - side * sin(a) * v],
      her1 = tall ? [spot(2.15, 0.5, 1.5), spot(0, 0, 0.98), 46] : [spot(1.95, 0.72, 1.46), spot(0, 0.05, 1.17), 37];
    shots = { her: her1, both: tall ? her1 : [spot(1.15, 2.75, 1.42), spot(0.78, 0, 1.02), 40] };
    airi.face(p, cut);
    zone.perform({
      ...(cut ? { from: to } : {}), to: { ...to, f: wrap(a + PI) }, walk: cut ? 0.01 : walk, dur: Infinity, bare: true, cut,
      pose: () => [LISTEN, 7], view: shots[shot], at: [],
    });
    return walk;
  }
  const look = shot => {
    if (S.act && shots) Object.assign(S.act, { view: shots[shot], cut: true });
  };
  // 鏡頭慢慢回到背後，把操作還給玩家
  const part = () => {
    ui.close();
    if (S.act && S.act.dur === Infinity) S.act.dur = S.act.t + 0.8;
  };
  // 一段對話從頭到尾。中途換地圖、重新開始，或任何一句出錯，都要把操作還回來
  async function play(f) {
    const id = ++run;
    busy = true;
    try {
      await f();
    } catch (e) {
      if (e !== CUT) console.error(e);
    } finally {
      if (id === run) {
        busy = false;
        part();
      }
    }
  }

  /* ---------- 第 1 章 ---------- */
  async function chat() {
    const near = meet({ base: POST.face, shot: story.next === 'take-oath' ? 'both' : 'her' });
    airi.act(TALK);
    await wait(near * 0.8);
    if (story.next === 'take-oath') {
      await ask('q.airi.gate', ['q.me.fire']);
      look('her');
      await say('q.airi.fire');
      // 自己先立過誓的人，不用再問一次
      if (!w.oath.id || w.oath.broken) await vow(true);
      story.done('take-oath');
    }
    if (story.next === 'read-petals') return teach(false);
    return menu();
  }
  // 選一條誓約，或不立誓
  async function vow(first) {
    airi.act(SHOW);
    if (first && (await ask('q.airi.hand', ['q.me.choose', 'oath.no'])) === 'oath.no') return none();
    ui.close();
    const id = await new Promise(r => ctx.vows.show({ take: r }));
    if (!id) return first ? none() : undefined;
    const go = run;
    await new Promise(r => zone.vow.swear(id, null, { at: VOWS[1], end: r }));
    if (go !== run) throw CUT;
    airi.act(TALK);
    meet({ cut: true, base: POST.face });
    await wait(0.3);
    if (!first) return;
    await ask('q.airi.vow', ['q.me.rest']);
    await say('q.airi.all');
    if (id === 'resolve') await ask('q.airi.sure', ['q.me.nod']);
    if (id === 'retreat') await say('q.airi.count');
    // 不背擊：她用木劍示範一次舉劍禮
    if (id === 'back') {
      ui.close();
      airi.draw(true);
      airi.act(SALUTE, 5);
      sfx('salute', { gain: 0.35, rate: 1.15 });
      await wait(1.7);
    }
  }
  // 說完像是後悔了，轉頭去看門閂
  async function none() {
    w.vowSeen = true;
    airi.act(TALK);
    await say('q.airi.none');
    ui.close();
    airi.act(STAND);
    airi.face(BAR);
    await wait(1.1);
    airi.face(me());
    await wait(0.5);
  }
  async function menu() {
    for (;;) {
      airi.act(TALK);
      const oath = w.oath.id ? 'q.me.vowAgain' : 'oath.ask',
        pick = await ask('q.airi.petals', [
          'q.me.drill', ...(asked ? [] : ['q.me.glove']), ...(canSwear(w.oath) ? [oath] : []), 'q.me.bye',
        ]);
      if (pick === 'q.me.drill') return teach(true);
      if (pick === 'q.me.glove') {
        asked = true;
        await say('q.airi.glove');
      } else if (pick === oath) await vow(false);
      else return airi.rest();
    }
  }
  // 三劍。兩個人走到城門前的空地，她拔出木劍
  async function teach(again) {
    more = again;
    airi.draw(true);
    airi.act(GUARD, 5);
    if (!again) await say('q.airi.petals');
    ui.close();
    const act = S.act,
      p = me(),
      walk = max(0.6, hypot(p.x - START.x, p.z - START.z) / 3.4);
    airi.face(p);
    airi.go(RING);
    zone.perform({
      to: { ...START, f: PI }, walk, dur: walk + 0.45, bare: true, view: act?.view, cut: true, leave: 1.1,
      at: [
        [
          walk + 0.3,
          () => {
            lesson.start(zone.game, { x: airi.at.x, z: airi.at.z, f: airi.turn }, more);
            tell(t('q.how'), t(ctx.touch ? 'q.howTouch' : 'q.howKeys'), 5.5);
          },
        ],
      ],
    });
  }
  // 三劍都閃過了
  function passed(misses) {
    if (more || story.next !== 'read-petals') {
      tell(t('q.drill'), misses ? t('q.drillMiss', { n: misses }) : t('q.drillClean'), 3.4);
      airi.rest();
      return;
    }
    play(async () => {
      airi.act(STAND);
      const near = meet();
      await wait(near * 0.8 + 0.2);
      airi.draw(false);
      airi.act(TALK);
      await say('q.airi.lamp');
      story.done('read-petals');
      airi.rest();
      sfx('wake', { gain: 0.6 });
      tell(t('q.ch1'), t('q.ch1Done'), 6.5);
    });
  }
  // 練習中的事件（lesson.mjs）
  function taught(e) {
    const p = me(),
      y = H(p.x, p.z);
    if (e.step === 'tele') sfx('petal', { gain: 0.55 });
    else if (e.step === 'cut') {
      sweep.arm(airi.figure);
      sfx('swing', { gain: 0.6, rate: 0.82 });
      if (e.ok) {
        num(t('num.evade'), p.x, y + 2, p.z, '#6fe3d2');
      } else {
        num(t('q.again'), p.x, y + 2, p.z, '#ffd0a0');
        sfx('guard', { gain: 0.28, rate: 1.5 });
        zone.me.jolt?.(1.2, 0.6, 0.8);
      }
    } else if (e.step === 'struck' && S.clock - scold > 3) {
      scold = S.clock;
      tell(t('q.airi.petals'), t('airi.name'), 2.2);
    } else if (e.step === 'far') tell(t('q.near'), '', 2.6);
    else if (e.step === 'left') {
      airi.rest();
      tell(t('q.left'), t('q.leftSub'), 3.4);
    } else if (e.step === 'done') passed(e.misses);
  }

  return {
    airi,
    lesson,
    get busy() {
      return busy;
    },
    get near() {
      if (!S.on || S.act || busy || lesson.on || airi.walking || w.cleared || me().state !== 'free') return false;
      const d = gap();
      return d < NEAR && d < zone.vow.gap;
    },
    talk() {
      if (!busy && !lesson.on) play(chat);
    },
    // 小地圖上的人。下一步要找她時換成金色
    get marks() {
      return { x: airi.at.x, z: airi.at.z, kind: story.next && !w.cleared ? 'goal' : 'folk' };
    },
    // 畫面上方的那一行：練習中寫閃過幾劍
    goal: () => (lesson.on ? t('q.goal.count', { n: her.n, of: her.of }) : null),
    event(e) {
      if (e.type === 'teach') taught(e);
    },
    // 不會從她身上、從靠在牆邊的門閂穿過去
    push(p) {
      for (const [o, r] of [[airi.at, 0.55], [BAR, 0.4]]) {
        const d = hypot(p.x - o.x, p.z - o.z);
        if (d >= r || d < 1e-4) continue;
        p.x = o.x + ((p.x - o.x) * r) / d;
        p.z = o.z + ((p.z - o.z) * r) / d;
      }
    },
    // 重新開始這張地圖
    reset() {
      run++;
      busy = false;
      ui.close();
      lead.hide();
      slit.reset();
      if (lesson.on) lesson.stop(zone.game);
      airi.draw(false);
      // 花落之後，她站在門邊往北看，等人走回來。那時不再帶人立誓（npc-squire.md），第 1 章的話也不說了
      airi.face(w.cleared ? { x: 0, z: 60 } : null, true);
      airi.act(STAND);
      airi.put(POST);
    },
    petals: (dt, n) =>
      slit.step(dt, n, {
        who: lesson.on ? her : null,
        cut:
          her.state === 'tele'
            ? { ang: her.ang, open: her.t / 0.45 }
            : her.state === 'strike'
              ? { ang: her.ang, open: 1, fade: max(0, 1 - her.t / 0.3) }
              : null,
        many: lesson.on, density: ctx.prefs.density, quick: 1.5, more: 1.6,
      }),
    update(dt, clock, p) {
      airi.update(dt, clock, p, lesson.on ? her : null);
      sweep.step(airi.figure, { f: airi.turn }, BLADE, { color: '#f3c9d8', power: 0.6, ink: 0.15, half: 1.15 });
      const d = gap();
      mark.update(dt, clock, !!story.next && !w.cleared && !busy && !lesson.on, airi.at, H(airi.at.x, airi.at.z), d);
      // 連續兩次沒閃開才標方向，和團長那一招一樣
      if (her.state === 'tele' && her.row >= 2 && !(p.dodge && p.dodge.at >= her.teleAt)) lead.show(p, SAFE[her.k], H(p.x, p.z));
      else lead.hide();
    },
    dispose() {
      run++;
      ui.close();
      lead.hide();
      mark.dispose();
      airi.dispose();
    },
  };
}
