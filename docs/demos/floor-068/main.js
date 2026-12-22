// Floor 068 · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { areas, sites, fires, ground, elevation, initial, readProgress, both, knowsIve, prompts, objective, inscriptions, en, t } from './routes.js';
import { buildWorld } from './world.js';
import { createStage } from './stage.js';
import { skyline } from './skyline.js';
import { traveler } from './traveler.js';
import { residents } from './residents.js';
import { kneelerMaker, kneelerPose, mournerPose, mourner as mournerFigure, actor } from './figures.js';
import { ashHound } from './hound.js';
import { combat } from './combat.js';
import { hound } from './encounter.js';
import { kneeler, mourner } from './foes.js';
import { effects } from './fx.js';
import { soundscape } from './sound.js';
import { hud as createHud } from './hud.js';
import { systemMenu, loadPrefs } from './panel.js';
import { questLog } from './quests.js';
import { touchControls } from './touch.js';
import { conversation } from './story.js';
import { launchLinkStartLogin } from '../../shared/link-start-login.js';
import { createFollowCamera } from '../../shared/camera/follow-camera.js';
import { createFeel, browserVibrate } from '../../shared/feel/feel.js';
import { createInteractTargets } from '../../shared/interact/target.js';
import { createDynres, enabled } from '../../shared/dynres/dynres.js';
import { createFpsMeter } from '../../shared/fps-meter/fps-meter.js';
import { openSave } from '../../shared/aincrad-save/save.js';

const { smoothstep, smootherstep, damp, lerp, clamp } = T.MathUtils;
const params = new URLSearchParams(location.search);
const canvas = document.getElementById('view');
const talk = document.getElementById('talk');
const storageKey = 'dolvarren-068-v02';
const touch = matchMedia('(any-pointer: coarse)').matches;
const dev = params.get('dev') === '1';
const hud = createHud({ send: e => { if (e.id === 'item.use') act('eat'); } }), $ = hud.$;
const state = readProgress(storageKey);
const prefs = loadPrefs();

hud.loading(t('灰還在落', 'The ash is still falling'));
// The tower's shared sign-in opens the floor, and the city is built behind it. Test pages skip it.
const signIn = prefs.skip || ['nologin', 'dev', 'cut'].some(name => params.has(name)) ? null
  : launchLinkStartLogin({ floorNumber: 68, allowCustomId: true, floorTitle: t('灰燼聖都・鐸瓦倫', 'Dolvarren, the Ashen Sanctuary'),
    floorSubtitle: t('不得留一人未應', 'Leave no one unanswered') });
const scene = new T.Scene();
const FOV = 50;
const camera = new T.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.1, 950);
const stage = await createStage({ canvas, scene, camera, touch, still: prefs.quiet, relieved: state.f068_mourner_defeated });
const { renderer } = stage;
const world = buildWorld(scene);
const horizon = skyline(scene);
const hero = await traveler(scene);
const pos = hero.body.position;
const solid = (x, y, z, w, h, d) => world.obstacles.push(new T.Box3().setFromCenterAndSize(new T.Vector3(x, y + h / 2, z), new T.Vector3(w, h, d)));
const people = residents(scene, solid);
for (const rack of world.church.racks) world.obstacles.push(rack.box);
const audio = soundscape();
audio.levels(prefs);
const fx = effects(scene, camera, touch);
const feel = createFeel({ vibrate: browserVibrate(), reducedMotion: prefs.quiet });

const events = new AbortController();
const on = (target, name, handler, options) => target.addEventListener(name, handler, { signal: events.signal, ...options });
const keys = new Set();
let yaw = 0, pitch = 0.08, reach = 4.7;
let current = 'hearth', time = 0, footstep = 0, story = null;
let travel = null, reveal = null, swing = null, film = null, busy = true;
let glassUntil = 0, ladderStart = -1, bridgeProgress = both(state) ? 1 : 0;
let lastFire = state.f068_fire_hall ? 'hall' : state.f068_fire_registry ? 'registry' : 'hearth';
let openGate = state.f068_mourner_defeated ? 1 : 0, dawnShow = openGate, clockTurn = openGate, fallenFor = 0, drawn = 0, finalFor = 0, metBoss = false;

// ── Shared record of the tower ───────────────────────────────────────────────
let shared = null, sharedReady = false;
try {
  shared = openSave({ floor: 68, onStorageIssue: ({ notice }) => hud.warn(notice[en ? 'en' : 'zh'] ?? notice.zh) });
  const { status } = await shared.load();
  sharedReady = status === 'ok' || status === 'empty';
} catch (error) { console.warn('Floor 068: shared save unavailable', error); }
function record(extra) {
  if (!sharedReady) return;
  shared.patch(w => {
    w.enterFloor();
    for (const [name, value] of Object.entries(state)) if (name.startsWith('f068_') && typeof value === 'boolean') w.setFlag('flag_' + name, value);
    extra?.(w);
  }).then(r => { if (!r.ok) console.warn('Floor 068: shared save refused', r.status, r.reason); });
}
const log = questLog({ readOnly: dev });
function save() {
  log.follow(state);
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    hud.warn('');
  } catch {
    hud.warn(t('進度未儲存，僅限本次遊玩。', 'Not saved. Progress is limited to this session.'));
  }
}

// ── Walking ──────────────────────────────────────────────────────────────────
const inBossRoom = () => current === 'sanctum' && !state.f068_mourner_defeated;
function footing(x, z, y, own) {
  const surface = ground(x, z, y, bridgeProgress === 1);
  if (!surface) return null;
  const height = elevation(surface, x, z);
  for (const box of world.obstacles) {
    const { min, max } = box;
    if (max.y <= height + 0.2 || min.y > height + 1.75 || box === own) continue;
    if (x > min.x - 0.26 && x < max.x + 0.26 && z > min.z - 0.26 && z < max.z + 0.26) return null;
  }
  return { height, area: surface.area };
}
function move(dx, dz) {
  const z = pos.z + dz;
  // Ash hangs in the doorway until the watch is relieved. It lets you through once, one way.
  if (!state.f068_mourner_defeated && !film?.passing && ((pos.z > -43.6 && z < -43.1 && pos.z > z) || (current === 'sanctum' && z > -46.2 && dz > 0))) return;
  const step = footing(pos.x + dx, z, pos.y);
  if (!step) return;
  pos.x += dx;
  pos.z = z;
  pos.y = step.height;
  current = step.area;
}
function drift(foe, dx, dz) {
  for (const [x, z] of [[dx, 0], [0, dz]]) {
    const step = footing(foe.pos.x + x, foe.pos.z + z, foe.pos.y);
    if (step) { foe.pos.x += x; foe.pos.z += z; foe.pos.y = step.height; }
  }
}

const skills = { heavy: t('垂直斬', 'Vertical'), riposte: t('突刺', 'Thrust') };

// ── The fight ────────────────────────────────────────────────────────────────
const rules = await (await fetch(new URL('../../shared/stats/stats-rules.json', import.meta.url))).json();
const fight = combat({ rules, hero, audio, fx, feel, walk: move, onFall: fell, onHit: hud.struck,
  onMove: name => { if (skills[name]) hud.skill(skills[name]); } });
const { player } = fight;
const you = { pos };
const common = { strike: fight.strike, player: you, audio, fx, feel, step: drift };
const dog = hound({ ...common, figure: ashHound(scene), state, save, notice: hud.notice });
const boss = mourner({ ...common, figure: actor(mournerFigure(scene), mournerPose, { stride: 0.5, knee: 0.8, mournful: true }), racks: world.church.racks, onPhase: turned, onLast: ending });
const lantern = new T.PointLight(0xffa35c, 0, 11, 1.5);
scene.add(lantern);
const maker = kneelerMaker();
const kneeling = [
  { id: 1, home: [-18.4, -8, -12.35], yaw: 0, wake: far => far < 2.9 },
  { id: 2, home: [-21.4, -12, -30.3], yaw: 0.9, pose: 'clasped', wake: far => far < 3.6 },
  { id: 3, home: [-26.6, -12, -32.4], yaw: -0.9, wake: far => (far < 9 && state.f068_rest_rung && !reveal) || far < 2.4 },
  { id: 4, home: [25.7, 4, 4.9], yaw: 0.2, wake: far => far < 2.5 },
  { id: 5, home: [21.6, 8, -13.2], yaw: 1.4, pose: 'clasped', wake: far => far < 2.3 || (far < 9 && state.f068_birth_rung && !reveal) },
  // The two who left the plaza when the bells rang. They got as far as this door.
  { id: 6, home: [2.2, 0, -36.6], yaw: 0.05, wake: far => far < 4.4, there: () => state.f068_birth_rung },
  { id: 7, home: [-2.6, 0, -33.4], yaw: -0.1, pose: 'clasped', wake: far => far < 3.2, there: () => state.f068_rest_rung },
].map(spec => {
  const figure = actor(maker.foe(), kneelerPose);
  scene.add(figure.root);
  const there = () => !state.f068_mourner_defeated && (spec.there?.() ?? true); // Nobody is still waiting once it is morning.
  const foe = kneeler({ ...common, ...spec, wake: far => !film && !busy && there() && spec.wake(far), figure });
  foe.there = there;
  return foe;
});
Object.assign(dog, { id: 'hound', level: 85, tall: 1.5 });
kneeling.forEach((foe, i) => Object.assign(foe, { id: 'kneeler-' + i, level: 86, tall: 2.05 }));
Object.assign(boss, { id: 'mourner', level: 89 });
fight.foes.push(dog, boss, ...kneeling);
if (state.f068_mourner_defeated) boss.body.visible = false;
const follow = createFollowCamera({ distance: reach, height: 1.55, minDistance: 0.7, probeRadius: 0.17, easeOut: 3.2, follow: 14,
  boxes: world.obstacles.filter(b => {
    const w = b.max.x - b.min.x, d = b.max.z - b.min.z, h = b.max.y - b.min.y;
    return h > 1.6 && !(Math.max(w, d) < 0.75);
  }) });
const bossShape = { a: new T.Vector3(), b: new T.Vector3(), radius: 0.7 };
follow.addBody({ capsules: [bossShape] });

function fell() {
  fallenFor = 0.001;
  stopMoving();
  audio.music(null, 1.2);
  setTimeout(() => hud.banner('fell', t('火還沒熄', 'The fire still burns'), '', 3.2), 900);
}
async function rest(id, { fallen = false, first = false } = {}) {
  busy = true;
  stopMoving();
  if (!fallen) {
    hero.play('SitGround', { duration: 2.2, fadeIn: 0.3 });
    if (first) { audio.ignite(); hud.banner('lit', t('火　點起來了', 'Fire kindled'), '', 3); await wait(2.4); }
  }
  await hud.veil(true);
  lastFire = id;
  player.maxLoaves = state.f068_lorn ? 4 : 3;
  fight.reset();
  for (const foe of fight.foes) foe.reset();
  fx.clear();
  fallenFor = finalFor = 0;
  metBoss = metBoss || fallen;
  const { stand: [x, y, z], turn } = fires[id];
  pos.set(x, y, z);
  hero.body.rotation.y = yaw = turn;
  pitch = 0.08;
  hero.avatar.setEmote(null);
  current = ground(x, z, y, bridgeProgress === 1)?.area ?? 'hearth';
  travel = reveal = swing = null;
  if (both(state)) bridgeProgress = 1;
  follow.reset();
  stage.touchShadows();
  await wait(0.25);
  busy = false;
  hud.enter(current, !state.f068_mourner_defeated);
  await hud.veil(false);
}
const wait = seconds => new Promise(r => setTimeout(r, seconds * 1000));

function turned(phase) {
  audio.music('mourner-' + phase, phase === 1 ? 0.4 : 1.6);
  hud.say([t('「……各位，慢走。」', '“…Go gently, all of you.”'), t('「歸位。」', '“Back to your places.”'), t('「點名。」', '“I will call the roll.”')][phase - 1], 3.6);
}
function ending(kind) {
  if (kind === 'final') {
    finalFor = 0.001;
    audio.music(null, 2.5);
    hud.say(t('「四一七。」', '“Four hundred and seventeen.”'), 4);
    setTimeout(() => boss.phase === 'final' && hud.say(t('「……四一七？」', '“…Four hundred and seventeen?”'), 6), 5200);
    return;
  }
  state.reached = state.f068_mourner_defeated = true;
  state.f068_relieved = kind === 'relieved';
  save();
  record(w => {
    w.clearBoss();
    w.addLastAttackBonus('item-f068-blank-nameplate');
    if (!w.count('item-f068-blank-nameplate')) w.addItem('item-f068-blank-nameplate', 1, { category: 'material', name_zh: '空白銘牌', name_en: 'Blank Nameplate' });
  });
  handover(kind === 'relieved');
}

// ── Set pieces ───────────────────────────────────────────────────────────────
// A shot is { at, to, look, lookTo, seconds, run }. Positions ease from one to the other.
const V = a => a.isVector3 ? a : new T.Vector3(...a);
function play(shots, { passing = false, keep = false } = {}) {
  return new Promise(resolve => {
    stopMoving();
    if (!passing || shots.length > 1) hud.scene(true);
    film = { shots: shots.map(s => ({ ...s, at: s.at && V(s.at), to: V(s.to ?? s.at ?? [0, 0, 0]), look: s.look && V(s.look), lookTo: V(s.lookTo ?? s.look ?? [0, 0, 0]) })), i: 0, age: 0, passing,
      done(skipped) { film = null; if (skipped) hud.say(''); if (!keep) hud.scene(false); follow.reset(); stage.touchShadows(); resolve(skipped); } };
    film.shots[0].run?.();
  });
}
function rolling(dt) {
  film.age += dt;
  const shot = film.shots[film.i];
  shot.each?.(dt, film.age);
  if (film.age < shot.seconds) return;
  film.i++;
  film.age = 0;
  if (film.i >= film.shots.length) film.done(false);
  else film.shots[film.i].run?.();
}
function arrival() {
  return play([
    { at: [-31, 25, 31], to: [-17, 16.5, 13], look: [30, 44, -45], lookTo: [0, 21, -60], seconds: 8, run: () => hud.say(t('第六十八層的天，一直沒有亮。', 'On the sixty-eighth floor it has not been morning for a long time.'), 5) },
    { at: [-5.6, 1.25, 1.4], to: [-3.4, 1.05, -1.2], look: [2.4, 1.1, -8], lookTo: [2.8, 1.5, -10], seconds: 6, run: () => hud.say(t('他們說，罪贖完了，橋就會落下來。', 'They were told the bridge would fall when their guilt was spent.'), 5) },
    { at: [3.1, 2.3, 17.6], to: [1.4, 2.5, 18.6], look: [-0.8, 2.1, 22.4], lookTo: [-0.6, 2, 22.4], seconds: 4.6, run: () => hud.say(t('只有這裡的爐子，還天天有人生火。', 'Only here does someone still light the oven every day.'), 4) },
  ]);
}
function through() {
  if (!state.reached) { state.reached = true; save(); }
  hero.form('combat');
  const from = pos.clone();
  const steps = [{ at: [1.9, 1.5, -41.4], to: [1.2, 1.7, -42.6], look: [0, 1.3, -46], lookTo: [0, 1.6, -52], seconds: 1.7,
    run: () => { audio.breeze(); hero.body.rotation.y = 0; },
    each: (dt, age) => { pos.lerpVectors(from, new T.Vector3(0, 0, -49.6), smoothstep(age, 0, 1.7)); current = pos.z < -45 ? 'sanctum' : 'hall'; hero.gait = 2.6; } }];
  if (!metBoss) steps.push(
    { at: [0, 1.1, -61.5], to: [0.9, 1.5, -62.6], look: [0, 1.6, -68], lookTo: [0, 1.9, -68], seconds: 4, run: () => { hero.gait = 0; audio.plates(3); hud.say(t('「四一四。在。四一五。在。四一六。在。」', '“Four-fourteen. Present. Four-fifteen. Present. Four-sixteen. Present.”'), 3.8); } },
    { at: [-3.4, 0.7, -60.6], to: [-3.9, 1.1, -59.8], look: [0, 2.2, -68], lookTo: [0, 3.9, -68], seconds: 3.6, run: () => boss.wake() });
  yaw = 0;
  pitch = 0.02;
  return play(steps, { passing: true }).then(() => {
    pos.set(0, 0, -49.6);
    current = 'sanctum';
    hero.gait = null;
    if (!metBoss) hud.banner('', t('最後的送葬者', 'The Last Mourner'), '', 2.6);
    metBoss = true;
    boss.wake();
    fight.target = boss;
  });
}
async function handover(peaceful) {
  const heart = new T.Vector3(boss.pos.x, 1.9, boss.pos.z);
  const side = Math.sign(pos.x - boss.pos.x) || 1;
  fight.target = null;
  const face = V([boss.pos.x + side * 3.4, 1.7, boss.pos.z + 4.6]);
  await play([
    { at: face, to: face.clone().add(new T.Vector3(-side * 0.5, 0.35, -0.5)), look: heart, lookTo: heart.clone().setY(peaceful ? 3.1 : 1.5), seconds: peaceful ? 5.4 : 2.2,
      run: () => { if (peaceful) { audio.plates(1); hud.say(t('「伊芙。」\n「在。」', '“Ive.”\n“Present.”'), 4.6); } } },
    { at: V([boss.pos.x + side * 4.2, 1.6, boss.pos.z + 6]), look: heart, seconds: 3, run: () => {
      if (peaceful) hud.say(t('「名冊點畢。」', '“The roll is answered.”'), 3);
      for (let i = 0; i < 4; i++) fx.shatter({ x: heart.x, y: 0.7 + i * 0.9, z: heart.z }, peaceful ? 'dawn' : 'ash', 70, 1.4);
      audio.shatter();
      boss.body.visible = false;
    }, each: (dt, age) => { if (age > 0.05) boss.body.visible = false; } },
    { at: [0.8, 2.3, -62], to: [0.3, 3.4, -66], look: [0, 12.6, -83], lookTo: [0, 14.2, -83], seconds: 7.5, run: () => {
      clockTurn = 0.001;
      audio.clock();
      setTimeout(() => { stage.relieve(); audio.music('dawn', 3); }, 2600);
    } },
    { at: [-26, 30, -16], to: [-21, 26.5, -9], look: [44, 31, 100], lookTo: [48, 34, 100], seconds: 9.5, run: () => { current = 'square'; dawnShow = 0.001; audio.shutters(); } },
    { at: [2.4, 1.25, 0.6], to: [0.6, 1.15, -0.4], look: [-8, 1.5, -5], lookTo: [-9, 2.9, -6.5], seconds: 6, run: () => hud.say(t('天亮了。', 'It was morning.'), 4.5) },
  ], {});
  current = 'sanctum';
  dawnShow = 1;
  stage.settle();
  hud.banner('done', 'CONGRATULATIONS', t('LA　空白銘牌', 'LA · Blank Nameplate') + '\n' + (peaceful ? t('交班　完成', 'The watch is relieved') : t('四一七，沒有人應。', 'Four hundred and seventeen: no answer.')), 7);
  audio.victory();
  heal();
}
const heal = () => { fight.reset(); };

// ── Things to touch ──────────────────────────────────────────────────────────
function ring(id) {
  const flag = id === 'birth' ? 'f068_birth_rung' : 'f068_rest_rung';
  audio.bell(id === 'birth');
  swing = { id, start: time };
  if (state[flag]) { hud.notice(t('餘音穿過斷拱，鎖銷已退出。', 'The bell echoes. Its bolt is already free.')); return; }
  state[flag] = true;
  reveal = { start: time, opening: both(state) };
  setTimeout(() => hud.say(both(state) ? t('雙鐘相應。年祭橋落下來了。', 'The bells answer. The bridge comes down.')
    : id === 'birth' ? t('東邊的鎖銷退了。人群裡，有個人不見了。', 'The east bolt slides back. One of the kneeling is gone.')
      : t('西邊的鎖銷退了。人群裡，有個人不見了。', 'The west bolt slides back. One of the kneeling is gone.'), 4), 900);
  record();
}
function ride(id) {
  const lift = id === 'lift' || id === 'descend';
  const end = { lift: 'descend', descend: 'lift', climb: 'ladder', ladder: 'climb' }[id];
  travel = { start: time, from: pos.clone(), to: new T.Vector3(...sites[end]), lift, step: -1 };
  if (!lift) ladderStart = -1;
  hero.body.rotation.y = id === 'lift' || id === 'ladder' ? Math.PI : 0;
  if (lift) hud.say(t('井壁上也有字。', 'There is writing on the shaft wall.'), 3);
}
const speakers = { oven: 1, desk: 1, dagan: 1 };
function use(id) {
  audio.start();
  if (id.startsWith('fire:')) {
    const name = id.slice(5), { flag } = fires[name], first = flag && !state[flag];
    if (first) { state[flag] = true; save(); record(); }
    rest(name, { first });
    return;
  }
  if (id === 'answer') { boss.answer(); return; }
  if (id === 'tracks') { if (dog.canReplay) dog.rematch(); return; }
  if (speakers[id] || (id === 'mason' && !state.f068_rubbing)) { showStory(id); return; }
  if (inscriptions[id]) {
    const { title, lines, note: before, answered, morning } = inscriptions[id];
    const note = (state.f068_relieved && answered) || (state.f068_mourner_defeated && morning) || before;
    hud.notice(title + '\n' + (note ?? lines.join(en ? ' ' : '')), 8);
    if (id === 'heights' && !state.f068_heights) { state.f068_heights = true; audio.rustle(1600, 0.06, 0.4); save(); }
    return;
  }
  if (id !== 'birth' && id !== 'rest') audio.tone(370, 0.04, 0.35);
  switch (id) {
    case 'glass':
      glassUntil = time + 4.5;
      hud.say(t('玻璃底下，長椅一排排朝著講壇。\n你站在聖堂的屋頂上。', 'Pews face the pulpit below the glass.\nYou are standing on the roof.'), 4);
      break;
    case 'lookUp':
      glassUntil = time + 6;
      hud.say(t('鉛條旁有一道裂痕。你剛才踩過它。', 'There is a crack by the lead seam. You walked across it.'), 5);
      break;
    case 'bridge':
      hud.notice(both(state) ? t('橋已落座，沿橋北行。', 'The bridge is down. Cross north.')
        : t('鎖銷的把手朝著對岸。這座橋，是從那一邊收起來的。', 'The bolt handles face the far side. It was raised from over there.'), 6);
      break;
    case 'birth':
      if (state.f068_birth_free) ring('birth');
      else {
        state.f068_birth_free = true;
        audio.crack();
        fx.spark({ x: 16.05, y: 9.2, z: -13.4 }, 'shard', 40);
        hud.notice(t('冰殼碎了。再拉一次繩。', 'The ice breaks. Pull the rope again.'));
      }
      break;
    case 'door':
      audio.thud(0.4);
      hud.notice(t('推不動。門從裡面閂著。\n門縫的那一邊，沒有腳印出來。', 'It will not move. It is barred from the inside.\nNo footprints lead out.'), 6);
      break;
    case 'pin':
      if (state.f068_pin === '門栓') {
        state.f068_pin = '已取出';
        audio.ratchet(2);
        hud.notice(t('門栓缺了一角，像是從別的東西上拆下來的。\n門開了。裡面沒有別人。', 'The bolt has a notch, as if it once belonged to something else.\nThe door swings open. There was no one else in here.'), 7);
      } else {
        state.f068_registry = true;
        audio.rustle(1600, 0.09, 0.46);
        hud.notice(t('名冊翻到最後一頁，最後一行：\n「四一七。女，約四歲。在糧院找到。沒有人來認。」\n另一個人的字：「不能寫『約』。問到為止。」',
          'The last line on the last page:\n“417. Girl, about four. Found in the granary. Unclaimed.”\nIn another hand: “Do not write *about*. Keep asking.”'), 10);
      }
      break;
    case 'rest':
      if (state.f068_pin === '門栓') hud.notice(t('鐘架上少了一根銷。缺口的形狀很特別。', 'The bell frame is missing a pin with an odd notch.'));
      else if (state.f068_pin === '已取出') {
        state.f068_pin = '已裝回';
        audio.ratchet(2);
        hud.notice(t('銷軸扣緊了。再拉一次繩。', 'The pin locks. Pull the rope again.'));
      } else ring('rest');
      break;
    case 'ladder':
      if (state.f068_ladder_down) ride(id);
      else {
        state.f068_ladder_down = true;
        ladderStart = time;
        audio.ratchet(5);
        hud.notice(t('垂梯落到廣場。', 'The ladder drops to the plaza.'));
      }
      break;
    case 'lift':
      if (state.f068_lift_ready) ride(id);
      else {
        state.f068_lift_ready = true;
        audio.ratchet(3);
        hud.notice(t('配重咬合。升降梯能往返廣場了。', 'Counterweight engaged. The lift is ready.'));
      }
      break;
    case 'climb': case 'descend': ride(id); break;
    case 'slit':
      play([{ at: [27.2, 9.55, -12], look: [366, 35, -204], lookTo: [366, 46, -200], fov: 13, seconds: 6.5, run: () => hud.say(state.f068_mourner_defeated
        ? t('天閘收下去了。\n外面的雲亮著，一直亮到看不見的地方。', 'The shutters are down.\nThe clouds are bright all the way to where they cannot be seen.')
        : t('天閘裂了一道縫。外面有風，有雲在動。\n是傍晚。', 'The shutters have split. Out there the wind blows and clouds are moving.\nIt is evening.'), 6) }]);
      break;
    case 'line': through(); return;
    case 'page':
      hud.notice(state.f068_relieved ? t('「四一七。伊芙。四歲。」\n最後一欄簽了字：「點畢。」', '“417. Ive. Aged four.”\nThe last column is signed: “Complete.”')
        : t('「四一七。」後面還是空的。', '“417.” The rest is still blank.'), 7);
      break;
    case 'stair':
      hud.notice(t('往上的樓梯是乾的，有光。\n第 69 層。', 'The stair is dry, and there is light at the top.\nFloor 69.'), 6);
      break;
  }
  stage.touchShadows();
  save();
}
const pick = createInteractTargets({ margin: 0.35, range: 2.6,
  blocked: () => busy || talk.open || menu.open || !!film || !!travel || !!reveal || time < glassUntil || player.hp <= 0 || !!player.action });
function nearby() {
  if (boss.roll) {
    const d = fight.gap(boss);
    return knowsIve(state) && finalFor > 1.4 ? [{ id: 'answer', distance: Math.max(0, d - 2), range: 6, prompt: t('替她應聲：「伊芙」', 'Answer for her: “Ive”'), use: () => use('answer') }] : [];
  }
  if (fight.engaged()) return [];
  const labels = prompts(state), list = [];
  for (const [id, [x, y, z]] of Object.entries(sites)) {
    if (!labels[id] || (id === 'tracks' && !dog.canReplay)) continue;
    const distance = Math.hypot(x - pos.x, (y - pos.y) * 1.4, z - pos.z);
    if (distance < 3) list.push({ id, distance, range: id === 'line' ? 1.6 : id === 'page' || id === 'stair' ? 2.9 : 2.3, prompt: labels[id], use: () => use(id) });
  }
  for (const [name, { at: [x, y, z], flag }] of Object.entries(fires)) {
    const distance = Math.hypot(x - pos.x, (y - pos.y) * 1.4, z - pos.z);
    if (distance < 3) list.push({ id: 'fire:' + name, distance, range: 2.2, prompt: !flag || state[flag] ? t('在火旁歇一會', 'Rest by the fire') : t('把火點起來', 'Kindle the fire'), use: () => use('fire:' + name) });
  }
  return list;
}
const interact = () => pick.dispatch({ id: 'world.interact', target: pick.getInteractTarget() });

// ── Talking, and paper things ────────────────────────────────────────────────
function frameStory() {
  const [x, y, z] = sites[story.id], narrow = camera.aspect < 1.12, side = Math.sign(x);
  hero.body.visible = false;
  if (story.flag === 'f068_lorn' && state.f068_lorn) {
    camera.position.set(x + 0.3, y + 0.72, z - (narrow ? 5.5 : 3.9));
    camera.lookAt(x + 0.3 - (narrow ? 0 : 1.15), y + (narrow ? -0.19 : 0.57), z - 1.3);
  } else if (story.id === 'mason') {
    camera.position.set(x + 0.24, y + 1.13, z + (narrow ? 2.72 : 2.16));
    camera.lookAt(x + (narrow ? 0 : 0.85), y + (narrow ? 0.47 : 1), z);
  } else if (story.id === 'dagan') {
    camera.position.set(x + 1.5, y + 1.55, z - 1.7);
    camera.lookAt(x - (narrow ? 0 : 1.35), y + (narrow ? 0.95 : 1.38), z + (narrow ? 0 : 0.35));
  } else {
    camera.position.set(x - side * 0.95, y + 1.52, z - 2.05);
    camera.lookAt(x - (narrow ? 0 : 0.85), y + (narrow ? 0.91 : 1.28), z);
  }
}
function showStory(id) {
  stopMoving();
  story = { ...conversation(id, state), id };
  hud.notice('');
  $('accept').hidden = !story.flag;
  $('accept').textContent = story.choice ?? '';
  $('later').textContent = story.flag ? t('稍後再來', 'Maybe later') : t('告別', 'Leave');
  $('talk-title').textContent = story.title;
  $('talk-text').textContent = story.text;
  releaseMouse();
  talk.showModal();
}
on($('accept'), 'click', () => {
  if (!story?.flag) return;
  state[story.flag] = true;
  audio.rustle(1600, 0.09, 0.46);
  save();
  if (story.flag === 'f068_lorn') {
    player.maxLoaves = 4;
    player.loaves++;
    audio.chime();
    $('accept').hidden = true;
    $('later').textContent = t('離開爐邊', 'Leave the oven');
    $('later').focus();
    $('talk-title').textContent = t('爐邊的倒字　·　完成', 'Upside Down · Complete');
    $('talk-text').textContent = story.result + '\n\n' + t('得到「特別小的餅」。能多帶一個熱餅。', 'Received a very small loaf. You can carry one more.');
    record();
    return;
  }
  hud.notice(story.result, 6);
  talk.close();
});
on($('later'), 'click', () => talk.close());
on(talk, 'close', () => {
  story = null;
  hero.body.visible = true;
  follow.reset();
});
// ── The system menu ──────────────────────────────────────────────────────────
const menu = systemMenu({ sheet: $('window'), prefs, changed: settle,
  look: () => ({ player, state, area: current, pos, log, name: playerName() }),
  act(action) {
    if (action === 'fire') { menu.close(); rest(lastFire, { fallen: true }); }
    if (action === 'layout') { menu.close(); fingers?.pad.editLayout(true); }
    if (action === 'reset') startOver();
  } });
// The tower's shared sign-in keeps one name for every floor.
function playerName() { try { return localStorage.getItem('sao_player_id') || 'KIRITO'; } catch { return 'KIRITO'; } }
function settle(name) {
  if (name === 'quality') resize();
  else if (name === 'quiet') feel.setReducedMotion(prefs.quiet);
  else if (name !== 'skip') audio.levels(prefs);
}
function showPanel(id) {
  if (menu.open) { menu.close(); return; }
  if (busy || film || talk.open) return;
  stopMoving();
  releaseMouse();
  menu.show(id);
}
on($('window'), 'close', () => canvas.focus({ preventScroll: true }));
function startOver() {
  if (!confirm(t('清除本層的全部進度，從頭開始？', 'Clear all progress on this floor and start over?'))) return;
  Object.assign(state, initial());
  save();
  record();
  releaseMouse();
  location.reload();
}

// ── Input ────────────────────────────────────────────────────────────────────
let fingers = null, clearing = false, charge = 0;
function stopMoving() {
  keys.clear();
  clearTimeout(charge);
  charge = 0;
  if (clearing) return;
  clearing = true; // Letting go of the touch HUD calls back here.
  fingers?.reset();
  clearing = false;
}
function releaseMouse() { if (document.pointerLockElement === canvas) document.exitPointerLock(); }
const isEditing = target => target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select'));
const free = () => !busy && !talk.open && !menu.open && !film && !travel && !reveal && time >= glassUntil && player.hp > 0;
function act(name) {
  audio.start();
  if (!free()) return false;
  if (name === 'lock') { lockOn(); return true; }
  if (name === 'eat' && player.loaves < 1) { hud.notice(t('餅吃完了。回火旁再拿。', 'No loaves left. Rest at a fire.'), 2); return false; }
  drawn = 8;
  hero.form('combat');
  fight.request(name);
  return true;
}
function lockOn() {
  if (fight.target) { fight.target = null; freed = true; return; }
  const found = fight.nearest(boss.awake ? 40 : 14);
  if (found) fight.target = found;
  else { yaw = hero.body.rotation.y; pitch = 0.08; }
}
const skip = () => { if (film && !film.passing && !state.f068_mourner_defeated) { film.done(true); return true; } return false; };
on(window, 'blur', stopMoving);
on(document, 'pointerlockchange', () => { if (document.pointerLockElement !== canvas) stopMoving(); });
on(document, 'visibilitychange', stopMoving);
on(document, 'focusin', e => { if (e.composedPath().some(isEditing)) stopMoving(); });
const bindings = { KeyJ: 'cut', KeyK: 'heavy', Space: 'evade', KeyL: 'parry', KeyF: 'eat', KeyR: 'eat', Tab: 'lock' };
on(window, 'keydown', e => {
  if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey ||
      isEditing(document.activeElement) || e.composedPath().some(isEditing) || document.querySelector('.sao-ls-overlay')) return;
  if (skip()) return;
  if (talk.open) return;
  const page = { KeyM: 'map', KeyI: 'storage' }[e.code];
  if (page && !e.repeat) { showPanel(page); return; }
  if (menu.open) return; // Escape closes it by itself.
  if (e.code === 'Escape') { e.preventDefault(); showPanel(); return; } // Or the same press closes it again.
  if (e.code === 'Space' || e.code === 'Tab') {
    if (document.activeElement?.matches('button:focus-visible, a:focus-visible')) return;
    e.preventDefault();
  }
  if (e.code.startsWith('Arrow')) e.preventDefault();
  if (e.repeat) return;
  audio.start();
  keys.add(e.code);
  if (e.code === 'KeyE') interact();
  if (bindings[e.code]) act(bindings[e.code]);
});
on(window, 'keyup', e => keys.delete(e.code));
on($('action'), 'click', interact);
on($('map'), 'click', () => showPanel('map'));
on($('bag'), 'click', () => showPanel('storage'));
on($('menu'), 'click', () => showPanel());
const drag = new T.Vector2(), press = new T.Vector2();
on(canvas, 'contextmenu', e => e.preventDefault());
on(canvas, 'pointerdown', e => {
  audio.start();
  if (skip()) return;
  if (e.button === 1) { e.preventDefault(); act('lock'); return; }
  if (e.button === 2) { act('parry'); return; }
  if (e.button !== 0) return;
  if (document.pointerLockElement === canvas) { strikeOrCharge(); return; }
  drag.set(e.clientX, e.clientY);
  press.copy(drag);
  canvas.setPointerCapture(e.pointerId);
});
// Let go early for a cut. Keep holding and it becomes the heavy blow.
function strikeOrCharge() {
  clearTimeout(charge);
  charge = setTimeout(() => { charge = 0; act('heavy'); }, 200);
}
on(window, 'pointerup', e => {
  if (e.button !== 0 || !charge) return;
  clearTimeout(charge);
  charge = 0;
  act('cut');
});
on(canvas, 'pointerup', e => {
  if (e.button !== 0 || !canvas.hasPointerCapture(e.pointerId)) return;
  if (press.distanceToSquared(drag) > 36 || talk.open || menu.open || e.pointerType === 'touch') return;
  if (fight.engaged()) act('cut');
  canvas.requestPointerLock?.()?.catch?.(() => {}); // Dragging still works if this is refused.
});
function look(dx, dy) {
  if (talk.open || menu.open || film) return;
  yaw -= dx * 0.0042;
  pitch = clamp(pitch + dy * 0.0034, -0.36, 1.15);
}
on(document, 'mousemove', e => { if (document.pointerLockElement === canvas) look(e.movementX, e.movementY); });
on(canvas, 'pointermove', e => {
  if (!canvas.hasPointerCapture(e.pointerId) || document.pointerLockElement === canvas) return;
  look((e.clientX - drag.x) * 1.4, (e.clientY - drag.y) * 1.4);
  drag.set(e.clientX, e.clientY);
});
on(canvas, 'wheel', e => { reach = clamp(reach + e.deltaY * 0.004, 3, 8.5); }, { passive: true });
// The shared touch HUD covers the whole view, so it is only there while fingers are what you play with.
function useTouch(wanted) {
  if (wanted && !fingers) fingers = touchControls({ keys, pick, act, look, show: showPanel, stop: stopMoving, storage: dev ? null : undefined });
  if (wanted) document.documentElement.dataset.hud = 'shared';
  else delete document.documentElement.dataset.hud;
  if (fingers) fingers.pad.el.hidden = !wanted;
  (wanted ? fingers.pad.el : document.body).append($('breath')); // Under whichever health bar is showing.
}
useTouch(matchMedia('(pointer: coarse)').matches);
on(window, 'pointerdown', e => {
  if (e.pointerType === 'touch' ? !fingers || fingers.pad.el.hidden : e.pointerType === 'mouse' && fingers && !fingers.pad.el.hidden && !fingers.pad.editing) useTouch(e.pointerType === 'touch');
  if (e.pointerType === 'touch') audio.start();
}, { capture: true });

// ── One step of the world ────────────────────────────────────────────────────
function riding() {
  const { start, from, to, lift } = travel, elapsed = time - start;
  const progress = Math.min(1, elapsed / (lift ? 6.6 : 2.8));
  // Ease past the three inscribed landings, with a brief stop at the middle one.
  const f = lift ? (smootherstep(elapsed, 1.82, 3.06) + smootherstep(elapsed, 3.57, 4.8)) / 2 : smootherstep(progress, 0.14, 0.86);
  pos.set(lift ? -8.5 : 8.5, from.y + (to.y - from.y) * f, lift ? -8.5 : (from.y > 0 ? -10 + f * 3 : -7 - f * 3));
  pos.lerpVectors(from, pos, smoothstep(progress, 0, 0.14)).lerp(to, smoothstep(progress, 0.86, 1));
  if (lift) {
    world.lift.position.y = pos.y;
    if (progress >= 0.86) current = to.y === 0 ? 'square' : 'archive';
    const step = Math.floor(f * 15);
    if (step !== travel.step) { audio.ratchet(1); travel.step = step; }
  }
  if (progress === 1) {
    travel = null;
    yaw = hero.body.rotation.y = to.y === 0 ? Math.PI : to.y > 0 ? 0 : Math.PI;
    follow.reset();
    move(0, 0);
    stage.touchShadows();
  }
}
function revealing() {
  const elapsed = time - reveal.start;
  if (elapsed >= 0.95 && !reveal.released) { reveal.released = true; audio.ratchet(reveal.opening ? 16 : 4); }
  if (reveal.opening) {
    const previous = bridgeProgress;
    bridgeProgress = smootherstep(elapsed, 1.55, 4.6);
    if (previous < 1 && bridgeProgress === 1) { audio.thud(1); feel.emit('slam'); stage.touchShadows(); }
  }
  if (elapsed > (reveal.opening ? 6.2 : 3.6)) { reveal = null; follow.reset(); }
}
function advance(dt) {
  if (travel) { riding(); return 0; }
  if (reveal) { revealing(); return 0; }
  if (film) return hero.gait ?? 0;
  if (busy || time < glassUntil) return 0;
  const x = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
  const z = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp'));
  const size = Math.max(1, Math.hypot(x, z)), sin = Math.sin(yaw), cos = Math.cos(yaw);
  const ux = player.hp ? (x * cos + z * sin) / size : 0, uz = player.hp ? (z * cos - x * sin) / size : 0;
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight');
  const speed = fight.advance(dt, ux, uz, run);
  if (!player.action) {
    const target = fight.target && !run ? Math.atan2(pos.x - fight.target.pos.x, pos.z - fight.target.pos.z) : ux || uz ? Math.atan2(-ux, -uz) : null;
    if (target !== null) {
      const turn = Math.atan2(Math.sin(target - hero.body.rotation.y), Math.cos(target - hero.body.rotation.y));
      hero.body.rotation.y += turn * (1 - Math.exp(-dt * 13));
    }
  }
  return player.action ? 0 : speed;
}
function mechanisms(dt) {
  world.bridge.rotation.x = (1 - bridgeProgress) * Math.PI / 2;
  world.ladder.visible = state.f068_ladder_down;
  const fall = state.f068_ladder_down ? smoothstep(time - ladderStart, 0, 0.9) : 0;
  world.ladder.scale.set(1, Math.max(0.01, fall), Math.max(0.01, fall));
  world.gears.ladder.rotation.z = fall * 4.6;
  world.frost.visible = !state.f068_birth_free;
  world.pin.visible = state.f068_pin !== '已取出';
  if (state.f068_pin === '已裝回') world.pin.position.set(sites.rest[0], sites.rest[1] + 0.67, sites.rest[2] + 0.74);
  else world.pin.position.set(-17, -6.72, -14.02);
  if (!travel) world.lift.position.y = state.f068_lift_ready && pos.y > -4 ? 0 : -8;
  world.gears.lift.rotation.z = (world.lift.position.y + 8) / 0.72;
  const amount = reveal ? smoothstep(time - reveal.start, 0.95, 1.55) : 1;
  for (const [index, id] of ['rest', 'birth'].entries()) {
    const active = index ? state.f068_birth_rung : state.f068_rest_rung;
    const movement = active ? (swing?.id === id ? amount : 1) : 0;
    world.bolts[index].position.x = (index ? 1 : -1) * (2.2 + 1.6 * movement);
    (index ? world.gears.east : world.gears.west).rotation.z = (index ? -1 : 1) * (movement * 1.43 + bridgeProgress * 4.9);
    const age = swing ? time - swing.start : 0, energy = swing?.id === id ? Math.exp(-age * 0.65) : 0;
    const angle = Math.sin(age * 5) * energy;
    world.bells[id].rotation.x = angle * 0.48;
    world.gears[id].rotation.z = -angle * 0.77;
    const repaired = index ? state.f068_birth_free : state.f068_pin === '已裝回';
    world.bells[id].clapper.rotation.x = repaired ? Math.sin(age * 5 + 1.5) * energy * 0.34 : 0.59;
  }
  // The great clock has stood at twelve. Relieved, it catches up: an hour and a half in one breath, then in step.
  const { hands, gate } = world.church;
  if (clockTurn > 0 && clockTurn < 1) clockTurn = Math.min(1, clockTurn + dt / 9);
  const hour = clockTurn >= 1 ? 6.2 + (time / 3600) % 5 : smootherstep(clockTurn, 0, 1) * 6.2;
  hands[0].rotation.z = -hour * Math.PI * 2;
  hands[1].rotation.z = -hour * Math.PI / 6;
  if (dawnShow > 0) openGate = Math.min(1, openGate + dt / 6);
  gate.forEach((leaf, i) => { leaf.position.x = (i ? 1 : -1) * (1.04 + 1.9 * smoothstep(state.f068_mourner_defeated && !film ? 1 : 0, 0, 1)); });
}

// ── Eyes ─────────────────────────────────────────────────────────────────────
const eye = new T.Vector3(), aim = new T.Vector3(), spot = new T.Vector3(), foeAt = new T.Vector3();
let lean = 0, photo = null;
function view(dt) {
  if (photo) { camera.position.set(...photo.at); camera.lookAt(...photo.look); hero.body.visible = !photo.alone; return; }
  const inspecting = time < glassUntil, below = current === 'nave';
  const inShaft = travel?.lift && time - travel.start > 0.93 && time - travel.start < 5.66;
  hero.body.visible = !inShaft && !(film && !film.passing) && !(reveal && time - reveal.start > 0.8) && !(inspecting && below);
  world.skylight.material.opacity = inspecting && !below ? 0.13 : 1;
  if (film) {
    const s = film.shots[film.i], f = smoothstep(film.age / s.seconds, -0.15, 1.15);
    camera.position.lerpVectors(s.at, s.to, f);
    camera.lookAt(aim.lerpVectors(s.look, s.lookTo, f));
    if (camera.fov !== (s.fov ?? FOV)) { camera.fov = s.fov ?? FOV; camera.updateProjectionMatrix(); }
    return;
  }
  if (inShaft) { camera.position.set(-9.44, pos.y + 1.1, -8.5); camera.lookAt(-7.38, pos.y + 1.1, -8.5); return; }
  if (travel?.lift && travel.to.y === 0 && time - travel.start >= 5.66) { camera.position.set(-8.22, 3.4, -7.3); camera.lookAt(0, 0, 2); return; }
  if (inspecting) {
    camera.position.set(0, below ? -8.38 : 5.2, below ? 5.3 : 3.6);
    camera.lookAt(0, below ? 0 : -8, 2);
    return;
  }
  if (reveal && time - reveal.start > 0.8) {
    const f = (time - reveal.start) / 6;
    camera.position.set(4.6 - f, 1.5 + f * 1.2, 1.6);
    camera.lookAt(0, 2.4 + (1 - bridgeProgress) * 1.6, -11);
    return;
  }
  const target = fight.target;
  if (target) {
    const want = Math.atan2(pos.x - target.pos.x, pos.z - target.pos.z);
    yaw += Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)) * (1 - Math.exp(-dt * 6.5));
    pitch = damp(pitch, target.boss ? 0.06 : 0.17, 4, dt);
  }
  const inside = current === 'nave' || current === 'archive' || current === 'vault';
  const arm = target?.boss ? Math.max(reach, 5.9) : inside ? Math.min(reach, 4.1) : reach;
  follow.setOptions({ minDistance: current === 'sanctum' ? 2.1 : 0.7, distance: damp(follow.options.distance, arm * (camera.aspect < 0.8 ? 1.25 : 1), 3, dt), height: target?.boss ? 1.75 : 1.55 });
  bossShape.a.set(boss.pos.x, boss.body.visible ? 0.4 : -99, boss.pos.z);
  bossShape.b.set(boss.pos.x, boss.body.visible ? 3.4 : -98, boss.pos.z);
  const angle = travel ? 0 : yaw;
  follow.update(pos, angle, travel ? 0.5 : pitch, dt);
  follow.apply(camera, hero.body);
  lean = damp(lean, target ? 1 : 0, 5, dt);
  if (lean > 0.01) {
    const { lookAt } = follow.state;
    if (target) foeAt.set(target.pos.x, target.pos.y + (target.boss ? 2.4 : 1), target.pos.z); // Kept while the gaze eases back.
    aim.set(lookAt.x, lookAt.y, lookAt.z).lerp(foeAt, lean * (target?.boss ? 0.36 : 0.28));
    camera.lookAt(aim);
  }
  const v = feel.step(dt, false);
  // Over the right shoulder in a duel, so the blow you are reading is never behind your own head.
  const shoulder = lean * (target?.boss ? 0.85 : 0.5) * Math.min(1, follow.state.arm / 4);
  camera.position.x += v.x + Math.cos(yaw) * shoulder;
  camera.position.y += v.y;
  camera.position.z += v.z - Math.sin(yaw) * shoulder;
  camera.rotateZ(v.roll);
  const fov = FOV - v.fov;
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
}
// Where something stands in the picture, from 0 to 1. Nothing for what is behind you.
function project(at, up = 0) {
  spot.set(at.x, at.y + up, at.z).project(camera);
  return spot.z < 1 ? { x: (spot.x + 1) / 2, y: (1 - spot.y) / 2 } : null;
}
function interfaceStep(dt) {
  const engaged = fight.engaged(), shown = pick.update(nearby());
  hud.prompt(shown?.prompt);
  const target = fight.target;
  const great = boss.awake && boss.hp > 0 && boss.phase !== 'rest';
  hud.boss(great && boss.phase !== 'final' ? boss : null, dt);
  const foe = great ? boss : target ?? fight.foes.find(f => f.engaged && f.hp > 0);
  hud.cue(foe && !film && (!foe.boss || foe.roll) ? foe.cue?.() ?? '' : '');
  hud.render(dt, { player, area: current, state, project, hero: pos, quest: engaged ? null : objective(current, state),
    foes: fight.foes.filter(f => !f.boss && f.awake && f.hp > 0 && f.body.visible && fight.gap(f) < 18).map(f => ({ id: f.id, name: f.name, level: f.level, hp: f.hp, max: f.max, pos: f.pos, tall: f.tall, broken: f.broken, named: f === target || f.engaged })) });
  hud.lock(target && !film ? project(target.pos, target.boss ? 2.35 : 1.05) : null);
  fingers?.render(player, project(pos, 1));
  if (!film && !busy && !travel) hud.enter(current, !state.f068_mourner_defeated);
}

const dynres = createDynres({ on: enabled(params.get('dynres')), apply: () => prefs.quality === 'auto' && resize() });
const meter = createFpsMeter({ getScale: () => dynres.scale });
function resize() {
  const most = prefs.quality === 'smooth' ? 1 : touch ? 1.2 : 1.5;
  renderer.setPixelRatio(Math.min(devicePixelRatio, most) * (prefs.quality === 'auto' ? dynres.scale : 1));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
resize();
on(window, 'resize', resize);

let previous, wasEngaged = false, locked = false, freed = false, tint = new T.Color();
function frame(now) {
  const elapsed = previous === undefined ? 0 : (now - previous) / 1000;
  previous = now;
  if (document.hidden) return;
  dynres.sample(now, elapsed * 1000);
  meter?.tick(now);
  tick(Math.min(elapsed, 0.05));
}
function tick(elapsed) {
  const paused = menu.open || !!fingers?.pad.editing;
  const dt = paused ? 0 : fight.delta(elapsed);
  time += dt;
  if (film) rolling(dt);
  const speed = paused || story ? 0 : advance(dt);
  footstep += speed * dt;
  if (footstep > (speed > 5 ? 1.5 : 1.05)) { audio.step(current, pos.y); footstep = 0; }
  if (!paused && !story) {
    for (const foe of fight.foes) {
      if (!film && !busy || foe === boss) foe.update(dt);
      foe.animate(time, dt);
      if (foe.there && !foe.there()) foe.body.visible = false;
    }
  }
  if (boss.phase === 'final') finalFor += dt;
  if (!film && !busy) boss.body.visible = !state.f068_mourner_defeated && pos.z < -20;
  const engaged = fight.engaged();
  drawn = engaged ? 8 : drawn - dt;
  hero.form(engaged || drawn > 0 || !['hearth'].includes(current) ? 'combat' : 'relaxed');
  hero.walk(dt, speed);
  if (!paused) fight.contact();
  if (engaged && !wasEngaged && !touch && !fight.target) fight.target = fight.nearest(boss.awake ? 40 : 12);
  if (!engaged || (fight.target && !fight.target.boss && fight.gap(fight.target) > 15)) fight.target = null;
  else if (locked && !freed && !fight.target) fight.target = fight.nearest(boss.awake ? 40 : 9); // On to the next one.
  locked = engaged && (!!fight.target || (locked && !freed));
  freed = false;
  wasEngaged = engaged;
  if (fallenFor > 0) {
    fallenFor += dt;
    if (fallenFor > 3.9) { fallenFor = 0; rest(lastFire, { fallen: true }); }
  }
  fx.update(dt, Math.max(-12, pos.y));
  people.update(time, dt, pos);
  // The bell on its staff is a lantern. It burns up before a blow, and goes out for good when the watch ends.
  // Drawn towards the eye a little, so the side of it you are reading is the lit side.
  boss.bell.getWorldPosition(lantern.position).lerp(eye.set(camera.position.x, lantern.position.y, camera.position.z), 0.17);
  lantern.intensity = damp(lantern.intensity, boss.body.visible && pos.z < -36 && boss.phase !== 'rest' ? 19 * boss.lit : 0, 7, dt);
  if (dawnShow > 0 && dawnShow < 1) dawnShow = Math.min(1, dawnShow + dt / 8);
  mechanisms(dt);
  if (story) { frameStory(); hero.body.visible = false; } else view(dt || elapsed);
  const eyes = film && !film.passing ? eye.copy(camera.position).setY(film.shots[film.i].at.y > 8 ? 0 : camera.position.y - 1.5) : pos;
  const where = film && !film.passing ? (camera.position.z < -44 ? 'sanctum' : 'square') : current;
  world.animate(time, dt, eyes, state, where, !!film || !!travel || !!reveal || engaged || time < glassUntil, stage.dawn);
  world.veil(!state.f068_mourner_defeated && !(current === 'sanctum' && camera.position.z > -43.4 && !film), time);
  stage.update(dt, eyes, where, engaged || speed > 0 || !!film);
  horizon.update(smoothstep(dawnShow, 0, 1), tint.copy(scene.fog.color));
  audio.update(time, { height: pos.y, area: current, danger: player.hp > 0 && player.hp <= 28, engaged: engaged && !boss.awake, boss: boss.awake, dawn: state.f068_mourner_defeated, talking: !!story });
  interfaceStep(dt || elapsed);
  stage.render();
}

export function dispose() {
  releaseMouse();
  renderer.setAnimationLoop(null);
  events.abort();
  audio.dispose();
  fx.dispose();
  hero.dispose();
  meter?.dispose?.();
  fingers?.destroy();
  hud.dispose();
  shared?.close();
  const resources = new Set();
  scene.traverse(obj => {
    if (obj.isInstancedMesh) obj.dispose();
    if (obj.geometry) resources.add(obj.geometry);
    for (const material of [obj.material].flat()) if (material) {
      resources.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
    }
  });
  for (const item of resources) item.dispose?.();
  stage.dispose();
}
on(window, 'pagehide', e => { if (!e.persisted) dispose(); });

// ── Begin ────────────────────────────────────────────────────────────────────
{
  const { stand: [x, y, z], turn } = fires[lastFire];
  pos.set(x, y, z);
  hero.body.rotation.y = yaw = turn;
  current = ground(x, z, y, true)?.area ?? 'hearth';
  if (state.f068_lorn) player.maxLoaves = player.loaves = 4;
}
if (dev) {
  // Test bench only: teleports and forced states are never balance evidence.
  globalThis.__f068 = { T, state, pos, player, fight, boss, dog, kneeling, menu, log, prefs, get fingers() { return fingers; }, stage, world, scene, camera, renderer, hero, hud, use, act, tick, rest, handover,
    get film() { return film; }, get current() { return current; }, get target() { return fight.target; },
    look(y, p = 0.08) { yaw = y; pitch = p; follow.reset(); },
    warp(px, py, pz, y = 0, p = 0.08) { pos.set(px, py, pz); hero.body.rotation.y = yaw = y; pitch = p; current = ground(px, pz, py, true)?.area ?? current; follow.reset(); stage.touchShadows(); },
    photo(at, look, alone = true) { photo = at && { at, look, alone }; document.body.classList.toggle('scene', !!at); },
    open() { bridgeProgress = 1; }, skip: () => film?.done(true) };
}
// Shaders compile behind the title. The veil lifts once frames come steadily, so no first key press is lost.
await Promise.race([people.ready, wait(8)]);
for (let i = 0; i < 90 && !scene.environment; i++) { // The sky's own light changes every surface shader, so let it arrive first.
  stage.update(0.016, pos, current, false);
  await wait(0.02);
}
{
  // Surfaces are drawn into the camera pipeline's buffer, not straight to the page.
  const buffer = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType });
  renderer.setRenderTarget(buffer);
  const compiled = renderer.compileAsync(scene, camera).catch(() => {});
  renderer.setRenderTarget(null);
  await Promise.race([compiled, wait(10)]);
  buffer.dispose();
}
renderer.setAnimationLoop(frame);
for (let calm = 0, last = performance.now(), end = last + 12000; calm < 12 && last < end;) {
  await new Promise(r => document.hidden ? setTimeout(r, 100) : requestAnimationFrame(r));
  const now = performance.now();
  calm = now - last < 70 ? calm + 1 : 0;
  last = now;
}
if (signIn) {
  renderer.setAnimationLoop(null); // Warm and waiting. Nothing is drawn behind the white room.
  await signIn;
  audio.start(); // Pressing LINK START or SKIP is the gesture sound needs, so the opening is heard.
  renderer.setAnimationLoop(frame);
  while (document.querySelector('.sao-ls-overlay')) await wait(0.05);
  canvas.focus({ preventScroll: true });
}
log.follow(state);
busy = false;
hud.veil(false, false);
const fresh = JSON.stringify(state) === JSON.stringify(initial());
if (fresh && params.get('cut') !== '1' && !prefs.quiet) await arrival();
hud.enter(current, !state.f068_mourner_defeated);
void areas; void lerp;
