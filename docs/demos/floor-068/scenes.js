// Staged moments: arriving, two bells, a bridge, a crack in the world, and the end of a very long night · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { both, knowsWhy } from './progress.js';
import { city, moon } from './level/index.js';
import { t } from './words.js';

const { smoothstep, lerp } = T.MathUtils;
const wait = seconds => new Promise(r => setTimeout(r, seconds * 1000));

export function createScenes(game) {
  const { state, eye, hud, audio, pos, hero, mech, stage, fx, save, record, fight } = game;

  async function play(shots, { passing = false, music } = {}) {
    game.stop(); hud.scene(true); if (music !== undefined) audio.music(music, 1.5);
    const skipped = await eye.play(shots, { passing }); hud.scene(false); if (skipped) hud.say(''); stage.touchShadows(); game.place(); return skipped;
  }

  // ── Arriving ───────────────────────────────────────────────────────────────
  function arrival() {
    return play([
      { at: [-58, 52, 64], to: [-30, 34, 40], look: [30, 40, -120], lookTo: [0, 42, -120], seconds: 8.5, fov: 48, run: () => hud.say(t('第六十八層的天，一直沒有亮。', 'On the sixty-eighth floor it has not been morning for a long time.'), 5) },
      { at: [-9.4, 1.15, 13.6], to: [-7.2, 1.5, 9], look: [1, 3.2, -30], lookTo: [0, 5.4, -40], seconds: 6.5, fov: 46, run: () => hud.say(t('他們說，天亮的時候，橋就會放下來。', 'They were told that the bridge would be lowered at daybreak.'), 5) },
      { at: [7.6, 7.5, 53.4], to: [5.4, 7.7, 54.2], look: [-3, 6.9, 45], lookTo: [-3.4, 7, 45.4], seconds: 5, fov: 44, run: () => hud.say(t('只有這裡，還天天有人生火。', 'Only here does somebody still light a fire every day.'), 4) },
    ]);
  }

  // ── Bells ──────────────────────────────────────────────────────────────────
  let ringing = false;
  async function ring(id) {
    if (ringing) return;
    ringing = true;
    try { await strikeBell(id); } finally { ringing = false; }
  }

  async function strikeBell(id) {
    const flag = 'f068_bell_' + id, first = !state[flag], p = mech.bells[id].at;
    hero.play('SwitchCall', { duration: 1.4, fadeIn: 0.12 }); await wait(0.42); mech.ring(id); stage.shake(first ? 1 : 0.4); game.feel.emit('slam');
    if (!first) { hud.say(t('餘音傳得很遠，很久才停。', 'The sound goes a long way, and takes a long time to stop.'), 3); return; }
    state[flag] = true; save(); record(); game.foes?.rung?.(id); game.folk?.rung?.(id);
    const opening = both(state), birth = id === 'birth';
    await wait(1.5);
    const shots = [
      birth ? { at: [p[0] - 9, p[1] + 1.5, p[2] + 9], to: [p[0] - 15, p[1] + 6, p[2] + 17], look: [p[0], p[1] + 1, p[2]], lookTo: [p[0], p[1], p[2]], seconds: 4.4, fov: 46, run: () => hud.say(t('初誕之鐘。每個孩子落地的時候，敲一下。', 'The bell of Birth. One stroke for each child, on the day it was born.'), 4) }
        : { at: [p[0] + 6.4, p[1] - 1.8, p[2] + 3.4], to: [p[0] + 8, p[1] - 1.4, p[2] + 4.2], look: p, seconds: 4.4, fov: 46, run: () => hud.say(t('長眠之鐘。最後一次叫名字的時候，敲一下。', 'The bell of Rest. One stroke, the last time a name is called.'), 4) },
      { at: [birth ? 8 : -8, 1.35, 12.5], to: [birth ? 6 : -6, 1.55, 8.5], look: [0, 1.1, -4], lookTo: [0, 1.6, -14], seconds: 4.6, fov: 44, run: () => { audio.hush?.(0.3); hud.say(birth ? t('東邊的鎖銷退了。人群裡，有個人不見了。', 'The eastern bolt draws back. One of the kneeling is gone.') : t('西邊的鎖銷退了。人群裡，有個人不見了。', 'The western bolt draws back. One of the kneeling is gone.'), 4.2); } },
    ];
    if (opening) shots.push(
      { at: [-15, 3.2, -14], to: [-13, 4.6, -16], look: [0, 8, -50], lookTo: [0, 3, -56], seconds: 5.4, fov: 52, run: () => mech.lower() },
      { at: [3.2, 1.7, -20], to: [1.2, 2.6, -24], look: [0, 6, -80], lookTo: [0, 14, -120], seconds: 5.2, fov: 46, run: () => hud.say(t('雙鐘相應。年祭橋落下來了。\n沒有一個人站起來。', 'The two bells answer one another, and the Procession Bridge comes down.\nNobody gets up.'), 5) });
    if (!mech.bridge.down && await play(shots) && opening) mech.lower();
    hud.banner('lit', birth ? t('初誕之鐘', 'The Bell of Birth') : t('長眠之鐘', 'The Bell of Rest'), opening ? (mech.bridge.down ? t('年祭橋已放下', 'The Procession Bridge is down') : t('年祭橋正在落下', 'The Procession Bridge is lowering')) + '\n' + t('在火旁，可以沿著火走到別的火', 'From a fire you may now walk to any other fire') : t('橋鎖　一', 'One lock remains'), 5);
    audio.chime?.();
  }

  // ── Looking through things ─────────────────────────────────────────────────
  // The moon, seen close: a riveted lamp, and somebody small in front of the flame.
  async function spyglass() {
    const [mx, my, mz] = moon.at; hud.scene(true); game.folk?.shadow?.(true);
    const view = state.f068_morning ? t('燈熄了。欄杆旁邊，有人低頭望著城裡。', 'The lamp is out. Someone at the rail is looking down at the city.')
      : state.f068_mourner_defeated ? t('鉚釘之間，還有一點火光。\n一個人影從前面走過去。', 'A little flame still burns between the rivets.\nA figure crosses in front of it.')
      : t('月亮上有鉚釘。\n有一個很小的人影，提著桶，從光的前面走過去。', 'There are rivets in the moon.\nSomebody very small walks across the light, carrying a pail.');
    // Frame the lens beyond the belfry and the spires that hide it from the platform.
    await play([{ at: [16, 65, -124], to: [16.1, 65.4, -124.5], look: [mx + 1, my, mz], lookTo: [mx, my - 0.6, mz], fov: 65, seconds: 8, run: () => { audio.creak?.(1.4); hud.say(view, 7); } }]);
    game.folk?.shadow?.(false);
  }
  // What the head warden saw every night: the plaza, from the corner of the terrace.
  function lookout() {
    const at = [33.6, 16, -117], up = state.f068_mourner_defeated;
    return play([
      { at, to: [33.5, 16.1, -116.6], look: [2, 3, -24], lookTo: [1, 2, -20], seconds: 3.2, fov: 30, run: () => { audio.breeze?.(); hud.say(t('從這裡看得見廣場。', 'You can see the plaza from here.'), 3); } },
      { at: [33.5, 16.1, -116.6], look: [-5, 1, -14], lookTo: [4.5, 1, -17], seconds: 8, fov: 8, run: () => hud.say(up ? t('只剩最前面那個人還跪著。', 'Only the man in front is still kneeling.') : t('跪著的人一排一排，數得很清楚。', 'The kneeling are in rows. It would be easy to count them.'), 7) },
    ]);
  }
  async function crack() {
    if (!state.f068_edge) { state.f068_edge = true; audio.note?.(1); save(); record(); }
    const [x, y, z] = city.sites.edge;
    await play([
      { at: [98, -33, 2], to: [86, -36, 8], look: [54, -40, 24], lookTo: [x, y + 2, z], seconds: 5, fov: 52, hero: true, run: () => audio.breeze?.() },
      { at: [x - 2, y + 1.7, z + 1.3], to: [x + 5, y + 2.8, z - 1], look: [x + 80, y + 3, z - 10], lookTo: [x + 90, y + 9, z - 40], seconds: 8.5, fov: 54, run: () => hud.say(state.f068_mourner_defeated ? t('雲海從腳下一直鋪到天邊。', 'The clouds stretch from your feet to the horizon.')
        : t('雲從腳下掠過。\n城裡那輪月亮，卻一寸也沒挪過。', 'Clouds drift past underfoot.\nThe moon over the city hasn’t moved an inch.'), 7.5) },
    ], { music: null });
  }
  // The clock is given back the piece it was missing.
  async function pin() {
    hero.play('KneelInspect', { duration: 2.6, fadeIn: 0.2 }); audio.ratchet?.(2); await wait(1.7);
    state.f068_pin_back = true; save(); record(); audio.thud?.(1); game.feel.emit('slam');
    await play([
      { at: [6.4, 34.6, -115.6], to: [5.6, 36.6, -116.4], look: [-1, 38.4, -122], lookTo: [0, 40, -122], seconds: 5.4, fov: 54, run: () => { audio.clock?.(); hud.say(t('大鐘抖了一下，然後，走了。', 'The great clock shudders. And then it goes.'), 5); } },
      { at: [-24, 30, -4], to: [-20, 33, -6], look: [0, 92, -90], lookTo: [0, 90, -110], seconds: 6, fov: 50, run: () => { mech.ring('hour'); stage.shake(1.4); } },
    ]);
    hud.notice(state.f068_mourner_defeated
      ? t('天閘的鋼索早已鬆了。這回，分針也動了。', 'The shutter cable has long hung slack. Now the minute hand moves too.')
      : t('報時聲傳進了安息廳。通往廳裡的那條鋼索，還繃得很緊。', 'The hour sounds in the Hall of Rest. The steel cable leading there is still taut.'), 6);
  }

  // ── The veil of ash ────────────────────────────────────────────────────────
  let met = false;
  async function through() {
    if (!state.reached) { state.reached = true; save(); record(); }
    hero.form('combat'); const { boss } = game, from = pos.clone(), to = new T.Vector3(0, 0, -140.6), walkIn = 2.1;
    const shots = [{ at: [2.6, 1.05, -143.4], to: [1.5, 1.5, -145], look: [0, 1.3, -136], lookTo: [0, 1.5, -139], seconds: walkIn, fov: 50, hero: true,
      run: () => { audio.breeze?.(); hero.body.rotation.y = Math.atan2(from.x - to.x, from.z - to.z); game.quarter = 'rest'; }, each: (dt, age) => { pos.lerpVectors(from, to, smoothstep(age, 0, walkIn)); game.gait = age < walkIn - 0.1 ? 3 : 0; } }];
    const waiting = state.f068_waiting; if (!met && !waiting) shots.push(
      { at: [-6.4, 0.7, -152.6], to: [-3.6, 0.62, -158.4], look: [1.4, 5.2, -178], lookTo: [0.5, 3.1, -175], seconds: 5.2, fov: 46, run: () => { game.gait = 0; audio.plates?.(3); hud.say(t('「四一四。在。四一五。在。四一六。在。」', '“Four-fourteen. Present. Four-fifteen. Present. Four-sixteen. Present.”'), 4.4); } },
      { at: [2.7, 0.75, -168.4], to: [3.3, 1.2, -167], look: [-0.2, 2.4, -174.6], lookTo: [-0.2, 3.3, -174.6], seconds: 4.2, fov: 46, run: () => boss?.wake() });
    eye.yaw = 0; eye.pitch = 0.03; game.busy = true;
    await play(shots, { passing: true, music: null });
    pos.copy(to); hero.mass.air = false; game.gait = null; game.busy = false; game.place(); eye.reset();
    if (waiting) return; if (!met) hud.banner('', t('最後的送葬者', 'The Last Mourner'), '', 2.6);
    met = true; boss.wake(); fight.target = boss;
  }

  // ── Morning ────────────────────────────────────────────────────────────────
  async function handover(kind) {
    const { boss } = game, peaceful = kind !== 'cut', heart = new T.Vector3(boss.pos.x, 1.9, boss.pos.z), side = Math.sign(pos.x - boss.pos.x) || 1;
    fight.target = null; game.busy = true;
    const face = new T.Vector3(boss.pos.x + side * 3.4, 1.7, boss.pos.z + 4.6), last = kind === 'morning';
    let started = false;
    function sunrise() {
      if (started) return;
      started = true;
      stage.relieve(false, 24, last);
      audio.music('dawn', 3);
    }
    const skipped = await play([
      { at: face, to: face.clone().add(new T.Vector3(-side * 0.5, 0.35, -0.5)), look: heart, lookTo: heart.clone().setY(peaceful ? 3.1 : 1.5), seconds: peaceful ? 5.6 : 2.4, hero: true,
        run: () => { if (!peaceful) return; audio.plates?.(1); hud.say(last ? t('很遠的地方，有人喊：\n「在──！我在這裡！我來了！」', 'From very far away, somebody shouts:\n“Present! I’m here! I’m coming!”') : t('「伊芙。」\n「在。」', '“Ive.”\n“Present.”'), 5); } },
      { at: [boss.pos.x + side * 4.2, 1.6, boss.pos.z + 6], to: [boss.pos.x + side * 4, 1.9, boss.pos.z + 5.4], look: heart, lookTo: heart.clone().setY(1.2), seconds: 4, hero: true, run: () => {
        if (peaceful) hud.say(t('「名冊點畢。」', '“The roll is answered.”'), 3); boss.depart(kind); audio.shatter?.();
        for (let i = 0; i < 4; i++) fx.shatter({ x: heart.x, y: 0.7 + i * 0.9, z: heart.z }, peaceful ? 'dawn' : 'ash', 70, 1.3);
      } },
      ...last ? [{ at: [3.3, 73.2, -159], to: [3.1, 73, -158], look: [0, 72.6, -152], seconds: 6, fov: 58, run: () => { game.folk?.out?.(); audio.snuff?.(); hud.say(t('月亮熄了。', 'The moon goes out.'), 4); } }] : [],
      // The watch releases the shutter cable, even if the clock was never repaired.
      { at: [1.2, 1.7, -151], to: [0, 3.2, -157], look: [0, 6, -184], lookTo: [0, 15, -184], seconds: 5.8, fov: 49,
        run: () => {
          if (state.f068_pin_back) audio.clock?.();
          audio.ratchet?.(2);
          hud.say(peaceful ? t('一聲輕響。繃緊的鋼索鬆了。', 'A click. The taut cable goes slack.') : t('鋼索斷了。', 'The cable snaps.'), 3);
        }, each: (_, age) => { if (age >= 1.8) sunrise(); } },
      { at: [-56, 39, 40], to: [-46, 34, 32], look: [34, 56, -96], lookTo: [32, 38, -96], seconds: 12, fov: 52,
        run: () => { stage.frame = { at: new T.Vector3(0, 20, -60), reach: 100 }; audio.shutters?.(); } },
      { at: [-8, 1.3, 10], to: [-6.8, 1.85, 7], look: [0.6, 3, -45], lookTo: [0, 6, -60], seconds: 8, fov: 46,
        run: () => { stage.frame = { at: new T.Vector3(0, 1, 0), reach: 32 }; game.folk.rise(); hud.say(t('天亮了。', 'It was morning.'), 5); },
        each: (_, age) => { stage.fade = smoothstep(age, 6.8, 7.9); } },
    ]);
    stage.frame = null;
    if (skipped) {
      // Skipping the first shot also skips the cue that closes the last conversation.
      if (boss.waiting) boss.depart(kind);
      boss.gone = true; boss.body.visible = false;
      game.folk.rise(); stage.fade = 1;
      if (!started) audio.music('dawn', 3);
    }
    game.quarter = 'rest'; stage.relieve(true, 24, last); game.busy = false;
    hud.banner('done', 'CONGRATULATIONS', t('LA　空白銘牌', 'LA · Blank Nameplate') + '\n' + (last ? t('天亮之前，有人來接她了。', 'Before morning, somebody came for her.') : peaceful ? t('交班　完成', 'The watch is relieved') : t('四一七，沒有人應。', 'Four hundred and seventeen: no answer.')), 8);
    audio.victory?.(); fight.reset();
  }
  void lerp; void knowsWhy;
  return { play, arrival, ring, spyglass, lookout, crack, pin, through, handover, get met() { return met; }, set met(v) { met = v; } };
}
