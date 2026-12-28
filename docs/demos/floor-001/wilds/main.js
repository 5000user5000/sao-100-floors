// 把地、天、動物、聲音和玩家接在一起。這裡只管開場與每一格的順序。
// 是哪一段路、那裡有什麼，全部來自 legs/<哪一段>/scene.js。
import { clamp, lerp, smoothstep, wrapAngle, distance } from './lib/math.js';
import { LEG_ID, MAP, isOpen } from './legs/current.js';
import { ROAD_LENGTH, groundHeight, pointOnRoad, waterDepth, woodAt } from './terrain/land.js';
import { isInWalls, isOnDeck } from './places/floors.js';
import { fireNear } from './terrain/campfires.js';
import { trunksNear } from './terrain/planting.js';
import { withRoamers } from './beasts/roam.js';
import { createPace } from './lib/frame-pace.js';
import { deviceProfile } from '../../../shared/sky/sky-render.js';
import { goTo, readAddress, rememberMute, rememberPlace, writeAddress } from './play/place-in-address.js';
import { explain, startWalking } from './play/trouble.js';
import { chooseQuality, forOldWood, forStreets, forThickWood } from './view/quality.js';
import { FarFigures } from './view/far-figures.js';
import { createRenderer, createStage } from './view/stage.js';
import { WildSound } from './sound/sound.js';
import { Controls } from './play/controls.js';
import { usesFingers } from './play/fingers.js';
import { openPeople } from './people/person.js';
import { createOwnSeats } from './places/own-seats.js';
import { openSurfaces } from './places/materials.js';
import { Townsfolk } from './people/townsfolk.js';
import { Player, isWater, WALK_SPEED } from './play/player.js';
import { FollowCamera } from './play/follow-camera.js';
import { FightWatch } from './play/fight-watch.js';
import { Hud, createTimePanel } from './play/hud.js';
import { Passers, passerInfos } from './people/passers.js';
import { WayFinder } from './play/way.js';
import { BELL_STAGE, chimesOn, seasonAt } from './play/season.js';
import { Wayside } from './play/wayside.js';
import { Learned } from './play/learned.js';
import { Lessons } from './play/lessons.js';
import { EdgeArrow } from './play/edge-arrow.js';
import { FALL, FIRES, TOGETHER, sendsBack } from './play/life-table.js';
import { lifeInAddress, takeLife } from './play/carry-life.js';
import { LifeButtons } from './play/life-buttons.js';
import { nearActions, offerFor } from './play/near-actions.js';
import { LowLife } from './play/low-life.js';
import { Potion } from './play/potion.js';
import { Openings } from './fight/opening.js';
import { Fireside } from './play/fireside.js';
import { FALLS, isInnkeeper, sittingUp, wakeLine } from './play/rest-words.js';
import { fireGlow } from './places/flame.js';
import { OwnBag } from './play/own-bag.js';
import { SITE } from './site.js';
import { IS_AFTER, residentsIn } from './play/era.js';
import { FrameMeter } from './play/frame-meter.js';
import { Fight } from './fight/fight.js';
import { Effects } from './fight/effects.js';
import { SkillRow, touchButtons } from './fight/buttons.js';
import { createPerfPanel, handleTooSlow, isReading, introduce, openDoor, setUpAbout, showProgress } from './play/front-desk.js';

const CLOCK_SCALE = 6; // 遊戲時鐘比真的快六倍：12 分鐘的路走掉一個多小時
// 這一段路沒有特別的一刻時用的空殼
const NO_MOMENTS = { hush: 0, isDone: true, update() {}, reset() {} };
const SMOKE_SEEN_WITHIN = 700;
// 畫面真的左右各看得到多寬（弧度）：手機直拿只有寬螢幕的四成
const halfView = () => Math.atan(Math.tan((stage.camera.fov * Math.PI) / 360) * stage.camera.aspect);
const FIRE_SMOKE_WITHIN = { desktop: 420, laptop: 300, phone: 180 };
const STILL_THERE = 34; // 坐起來時，怪在這麼近就算「還在看你」
const LOW_AROUND_FIRE = 7; // 火堆四周量出來的都是圓木、矮石牆、木桶：擋人，不擋鏡頭
const FIRELIGHT_WITHIN = 46;
const CRACKLES = { within: 16, every: 0.5 }; // 走近火堆，平均幾秒劈啪一次
const IN_VIEW = 0.95; // 鏡頭左右各看得到這麼寬（弧度），寬螢幕也夠
const STANDING = { forward: 0, right: 0, runs: false };
const CHIME_HOURS = [6, 21]; // 早上六點到晚上九點，整點都響；深夜不響
const CHIMES_HEARD_WITHIN = 2600;
const MOMENTS = [
  ['清晨', 6.1],
  ['白天', 11],
  ['傍晚', 17],
  ['夜晚', 22],
];

const { params, closed } = readAddress(location.search, isOpen);
const CLOSED = closed && `${closed === 'outer-town' ? '外城' : '那段路'}還沒開放，先從西北門走。`;
const { host } = SITE; // 放在別人的網站裡時才有，見 site.js
// 今天是一年裡的哪一天；網址加 ?bloom、?fine 可以提早看到開花的那一夜、好天氣的那一天
const season = seasonAt(new Date());
if (params.has('bloom')) Object.assign(season, { isRumour: true, isBloomDay: true });
if (params.has('fine')) season.isFine = true;
const { SCENE } = await import(`./legs/${LEG_ID}/scene.js`);
const { BUMPS } = await import(`./legs/${LEG_ID}/bumps.js`);
// 頭目倒下以後，每一段路有一點不一樣
const LATER = IS_AFTER ? (await import(`./legs/${LEG_ID}/later.js`)).LATER : null;
const laterThings = LATER?.hasThings ? await import(`./legs/${LEG_ID}/later-things.js`) : null;
const RESIDENTS = [...(LATER ? residentsIn(SCENE.residents, LATER) : SCENE.residents), ...(MAP.passers ? passerInfos() : [])];
// 網址裡的數字：看不懂或超出範圍就用預設值
function numberFrom(name, fallback, low, high) {
  const value = Number.parseFloat(params.get(name));
  return Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback;
}
// 共用天空把名字裡有 Intel 的都當內顯；Intel 的獨立顯示卡 Arc 其實夠快
const skyTierOf = target => {
  const { tier, gpu } = deviceProfile(target);
  return tier === 'medium' && /\bArc\b/.test(gpu) ? 'high' : tier;
};
const isTouch = usesFingers();
const renderer = createRenderer(document.querySelector('#view'));
// 網址加 ?quality=desktop、laptop 或 phone 可以指定；?low 等於 phone；?perf 顯示效能數字
const wantedQuality = params.has('low') ? 'phone' : params.get('quality');
const chosen = chooseQuality(isTouch ? 'mobile' : skyTierOf(renderer), isTouch ? null : wantedQuality);
const quality = {
  ...(MAP.isOldWood ? forOldWood(chosen) : MAP.isThickWood ? forThickWood(chosen) : MAP.hasStreets ? forStreets(chosen) : chosen),
  usesFinish: !params.has('plain'),
};
document.body.classList.toggle('touch', isTouch);
document.documentElement.dataset.quality = quality.name; // boot.js 出錯時要知道是哪一檔
setUpAbout();
introduce(SCENE, CLOSED);

const startedAt = performance.now();
// 牆面和人物先開始下載，跟下面的計算同時進行。沒載到的話，等到要用的那一行才說
const arriving = [openPeople(quality.name), openSurfaces(quality)];
const thumbsArriving = isTouch ? import('./play/thumbs.js') : null;
thumbsArriving?.catch(() => {});
for (const thing of arriving) thing.catch(() => {});
await showProgress('鋪地');
const sound = new WildSound();
sound.doublePaws = true; // 北狼撐住不出聲，只聽兩腳先後踩進草裡
const hud = new Hud(LATER ? { ...SCENE.story, lines: { ...SCENE.story.lines, ...LATER.lines } } : SCENE.story);
const stage = await createStage(renderer, quality, {
  startHour: SCENE.startHour,
  buildPlaces: tools => {
    const built = SCENE.buildPlaces(tools);
    const later = laterThings ? [laterThings.build(tools)] : [];
    return { ...built, parts: [...built.parts, createOwnSeats(RESIDENTS, tools.materials), ...later] };
  },
  onTooSlow: () =>
    handleTooSlow(quality, {
      isWaiting: () => game.isWaiting,
      getPlace: () => getPlace(),
    }),
});

stage.compileEarly();
await showProgress('叫醒牠們');
await arriving[0];
const speak = (name, text, seconds, holds) => host?.hushes(name) || hud.murmur(name ? `${name}：「${text}」`.replace(/：「（(.*)）」$/, '$1') : text, seconds, holds);
const townsfolk = new Townsfolk({ scene: stage.scene, quality, residents: RESIDENTS, say: speak, season });
// 從另一段路、或重新整理之前帶過來的
const namesIn = name => (params.get(name) ?? '').split('.').filter(Boolean);
for (const deed of namesIn('did')) townsfolk.deeds.add(deed);
townsfolk.recall(namesIn('met'));
townsfolk.prepare();
stage.compileEarly();
townsfolk.findSeats();
townsfolk.leanOn(stage.places.meshes);
// 擋路的東西：各個地方自己報的，加上從畫面量出來漏報的
const solids = [...stage.places.solids, ...BUMPS.map(([x, y, radius]) => ({ x, y, radius, ...(fireNear({ x, y }, LOW_AROUND_FIRE) && { lens: 0 }) }))];
const player = new Player({
  scene: stage.scene,
  quality,
  solids,
  walls: stage.places.walls,
  footingSound: stage.footingSound,
  stoneTop: stage.stoneTop,
  people: townsfolk,
  bridge: stage.places.bridge,
  sound,
  whyBlocked: SCENE.whyBlocked,
  isDangerous: SCENE.isDangerous,
  onBlocked: text => hud.isBusy() || hud.sayIfIdle(text),
  isFighting: () => fight.isBusy,
  hasCompany: () => host?.hasCompany(TOGETHER.within) ?? false,
  fallsHard: () => sendsBack(LEG_ID, stage.atmosphere.light.night),
  sees: at => forBeasts.isSeen(at),
  onHurt: () => hud.flashHurt(),
  onFall: stop => {
    host?.fell();
    getsUp(stop);
  },
});
// 倒下以後：在原地坐起來，或在那個停點醒來。躺著的時候換了一頁，走進來也從這裡接著做，不再跟外殼說一次
async function getsUp(stop) {
  fireside.hasGrass = true;
  deeds.later(FALL.dims, () => hud.dim(true));
  if (!stop) {
    deeds.later(FALL.lies, () => {
      hud.dim(false);
      fight.sinceBlow = Infinity; // 這一場結束了，才坐得下
      player.sitUp();
      deeds.sit();
      const watched = fight.foes.some(foe => !foe.isGone && distance(foe, player) < STILL_THERE);
      hud.say(sittingUp(watched, learned), 4.5);
    });
    return;
  }
  await new Promise(resolve => deeds.later(FALL.taken, resolve)); // 先看到自己倒下，再轉黑
  await hud.fadeThrough(() => {
    effects.clearNumbers();
    player.wakeUp(stop);
    view.face(player.heading);
    game.snap = game.hasJumped = true;
  }, { seconds: 0.8 });
  townsfolk.silence = 5; // 先讓人看完這一句，旁邊的人再打招呼
  hud.say(player.fallsHard() === stop.id ? FALLS.byTower : FALLS.isTaken(stop.name), 5);
}
const isTrunk = (x, y) => trunksNear(x, y).some(trunk => Math.hypot(trunk.x - x, trunk.y - y) < trunk.radius + 0.3);
// 房子照屋身的方框擋，不用玩家那兩個圓：門口才走得到，屋角也不會切過去
townsfolk.goAround({ solids: solids.filter(({ x, y }) => !isInWalls(x, y, 0)), walls: stage.places.walls, isBlocked: (x, y) => isInWalls(x, y) || isWater(x, y) || isTrunk(x, y) });
const passers = new Passers({
  townsfolk,
  quality,
  most: MAP.passers,
  isFootpath: MAP.isFootpath,
  isOpen: point => townsfolk.obstacles.isOpen(point),
  room: () => (quality.trianglesUpTo ?? Infinity) - stage.stats().triangles,
});
const forBeasts = {
  scene: stage.scene,
  quality,
  puffs: stage.puffs,
  sound,
  stones: solids.filter(({ isStone }) => isStone), // 野豬撞上去會露出破綻的
  stoneWalls: stage.places.walls.filter(({ isStone }) => isStone),
  shakeTree: stage.shakeTree,
  hurtPlayer: (damage, from, attacker) => !host?.isTalking && !deeds.cart?.isRiding && fight.takes(damage, from, attacker),
  canStandAt: (x, y) => player.canStandAt(x, y),
  isSafeAt: at => player.isSafeAt(at),
  isSeen: at => Math.abs(wrapAngle(Math.atan2(at.y - player.y, at.x - player.x) - view.yaw - view.glance.yaw)) < IN_VIEW,
  onDistantCall: at => {
    if (innerWidth >= innerHeight || forBeasts.isShown(at) || hud.messageSeconds > 0 || hud.isBusy() || fight.isLearning || deeds.offer?.canLook) return false; // 短哼照響，已出鈕就等下一聲再配字
    hud.sayIfIdle('坡上傳來一聲短哼。隔了一下，長長一聲。', 4);
    return true;
  },
  isShown: at => Math.abs(wrapAngle(Math.atan2(at.y - player.y, at.x - player.x) - view.yaw - view.glance.yaw)) < halfView(),
  halfView,
  // 剛出現的那一刻：地上一圈微光
  appears: ({ x, y, height }) => {
    for (let i = 0; i < 9; i++) {
      const [angle, away] = [Math.random() * 6.3, 0.3 + Math.random() * 0.8];
      stage.puffs.emit({ x: x + Math.cos(angle) * away, y: height + 0.2 + Math.random() * 0.7, z: -y + Math.sin(angle) * away }, { vy: 0.5, radius: 0.12, grow: 0.12, opacity: 0.75, color: [0.45, 0.85, 1], life: 1.6 });
    }
  },
  isNearPeople: (at, within) => townsfolk.people.some(person => !person.isHome && distance(person, at) < within),
};
const fauna = withRoamers(await SCENE.createFauna(forBeasts), forBeasts); // 四處走動的，多密見 beasts/roam-table.js

player.figure.getReady(['sword']);
const effects = new Effects({ phone: quality.name === 'phone', scene: stage.scene, layer: document.querySelector('#blows'), words: document.querySelector('#tell'), isTouch });
const farFigures = quality.people.simpleBeyond ? new FarFigures(stage.scene, quality.people.simpleBeyond) : null;
const view = new FollowCamera(stage.camera, { distance: innerWidth < innerHeight ? 5.2 : 4.6 });
view.clearance.screens = stage.places.screens;
view.prepareFade(player);
stage.compileEarly();
const moments = SCENE.createMoments?.({ fauna, sound, camera: view }) ?? NO_MOMENTS;
const learned = new Learned(host);
// 暗下去，換個地方，再亮起來。holds：暗著幾秒
async function jumpTo(change, holds) {
  game.isLeaving = true;
  controls.letGo();
  await hud.fadeThrough(() => {
    effects.clearNumbers();
    change();
    view.yaw = player.seat?.looks ?? player.heading;
    Object.assign(game, { snap: true, hasJumped: true });
  }, { holds });
  game.isLeaving = false;
}
const bag = host ? null : new OwnBag(townsfolk.deeds); // 沒有外殼的時候：皮和劍記在這一頁
const exits = SCENE.exits.map(exit => {
  if (exit.href || isOpen(exit.leg)) return { ...exit, go: () => leaveFor(exit) };
  return { ...exit, text: `${exit.text}（還沒開）`, isClosed: true, go: () => hud.say('這條路還沒開。', 3) };
});
const deeds = SCENE.createDeeds({
  scene: stage.scene,
  quality,
  places: stage.places,
  townsfolk,
  fauna,
  say: speak,
  sound,
  hud,
  camera: view,
  carries: params.get('carries'),
  jumpTo,
  canShow: id => (bag ? id === 'rolf' && bag.hasHide : Boolean(host.loop?.canShow?.includes(id))),
  seesGoods: id => (bag ? bag.hasShown(id) : Boolean(host.isShowing(id))),
  bag,
  isFighting: () => fight.isBusy,
  learned,
  solids,
  exits,
});
deeds.wayside = new Wayside(stage.places.wayside);
const canPlay = () => !game.isWaiting && !game.isLeaving && !player.isDown && !host?.holdsPlayer;
const isOnDryGround = () => !player.isOnBridge && !isOnDeck(player.x, player.y) && waterDepth(player.x, player.y) < 0.05;
const fight = new Fight({
  player,
  fauna,
  effects,
  sound,
  view,
  canAct: () => canPlay() && !player.seat && !deeds.busy && !isReading(),
  hasSword: () => deeds.hasSword,
  noSword: () => hud.say('你身上沒有劍。', 2.5),
});
fight.openings = new Openings({
  player,
  sound,
  puffs: stage.puffs,
  learned,
  isPhone: quality.name === 'phone',
  night: () => stage.atmosphere.light.night,
  say: text => !(hud.messageSeconds > 0) && !hud.teach(text, 4), // 別的話先說完
});
// 換了一把劍：等話說完、選單關了，鏡頭繞到腰邊讓他看一眼（買到青銅劍的那一刻）
let hasNewSword = false;
deeds.onNewSword = () => (hasNewSword = true);
function showNewSword() {
  if (!hasNewSword || !canPlay() || player.isHidden || player.seat || fight.isBusy) return;
  hasNewSword = false;
  fight.sheathe();
  view.showHip();
}
const lessons = SCENE.lessons && new Lessons({ ...SCENE.lessons, tusk: fauna.tusk, herds: fauna.herds, roam: fauna.roam, fight, hud, learned, isTouch, keepsLoot: () => Boolean(bag || host.loop?.potion) }); // 外殼替他記著瓶數，就是有背包的人
if (bag)
  fight.onBeaten = foe => {
    if (bag.beaten(foe) && learned.hasLesson('swing')) hud.say('皮留著，霍倫卡有人要看。', 4); // 第一課做到了的那一句已經說了
  };
hud.isBusy = () => fight.isBusy || fauna.tusk?.fall > 0 || Boolean(lessons?.near);
hud.isHolding = () => hud.isBusy() || fight.isEngaged; // 風景的話、地名等打完再說
const edgeArrow = new EdgeArrow();
const potion = new Potion({
  player,
  fight,
  sound,
  canAct: () => canPlay() && !isReading() && (!deeds.busy || deeds.isResting),
  onDone: isGone => (isGone ? lowLife.drank() : hud.sayIfIdle('沒喝到。')),
});
takeLife(params, player, potion, { hasHost: Boolean(host) }); // 從別段路走過來、重新整理：血照舊
const swallows = SCENE.swallows?.({ scene: stage.scene, quietSlope: stage.quietSlope, sound, fauna, fight, hud });
deeds.glance = SCENE.glanceAt?.(deeds.wayside.spots, { fight, fauna, isTouch, say: speak, hud, view });
deeds.canSit = () => canPlay() && !fight.isBusy && isOnDryGround();
deeds.onSit = () => fight.sheathe();
deeds.hasFoeNear = () => fight.isOn;
// 坐到火堆旁：自己的瓶子補滿，附近打倒過的怪回來，顧火的人（沒有人就是旁白）說一句
const fireside = new Fireside({ learned });
const lowLife = new LowLife({
  player,
  potion,
  learned,
  key: isTouch ? '藥水' : '4',
  canKeep: () => !host || Boolean(host.loop),
  isTalking: () => hud.messageSeconds > 0,
  say: text => {
    hud.say(text, 5);
    lifeButtons.call();
  },
});
const keeper = townsfolk.people.find(({ info }) => info.keepsFire); // 顧火的人；只有草原那一堆有
const isKept = fire => Boolean(keeper) && !keeper.isHome && distance(keeper, fire) < FIRES.sits;
const bySomeone = (line, fire) => line && (isKept(fire) ? speak(keeper.info.name, line, 5) : hud.say(line, 5));
deeds.onFire = fire => {
  const wasFull = player.life >= 99.5;
  potion.refill();
  fauna.roam?.callBack(fire, FIRES.calls);
  deeds.later(Math.max(1.4, Math.min(4, townsfolk.silence)), () => { // 第一次走近的那句先說完
    if (deeds.fire !== fire || host?.isTalking) return;
    const { night } = stage.atmosphere.light;
    bySomeone(fireside.sits({ hasTusk: fauna.tusk?.isGone === false, hasHost: isKept(fire), isFull: wasFull, isRaining: game.isRaining, isEvening: game.hour > 16.5 && game.hour < 19 && night < 0.6, isNight: night > 0.6, hasCompany: Boolean(player.hasCompany()) }), fire);
    townsfolk.silence = Math.max(townsfolk.silence, 5);
  });
};
deeds.onLeaveFire = fire => {
  if (isKept(fire) && !fight.isBusy && !host?.isTalking && !player.isDown) bySomeone(fireside.leaves(), fire);
};
// 現在可以順手做的事。正在打的時候不聊天，但門照樣走得進去。畫面上寫的、按下去做的都問這裡，才不會寫一套做一套
const offerNow = () => offerFor({ offer: deeds.offer, isRiding: deeds.cart?.isRiding, isDown: player.isDown, isLeaving: game.isLeaving, isBusy: hud.isBusy(), isDrawn: fight.isDrawn });
const showsFight = () => !player.inTown && canPlay() && !deeds.cart?.isRiding && (fight.isDrawn || !player.isSafe); // 城裡、村子裡不擺出來，拔著劍也一樣
const controls = new Controls({
  canvas: document.querySelector('#view'),
  actButton: document.querySelector('#act'),
  onFirstInput: () => {
    sound.start();
    document.querySelector('#help').style.opacity = 0;
  },
  onAct: () => (offerNow() ? deeds.act() : fight.press(1)), // 旁邊沒有事可做，E 就是第二招，和第 28 層一樣
  onMute: () => muteByHand(),
  onWake: () => sound.wake(),
  isBlocked: () => isReading(),
});

// 換畫質重開時會帶著時刻和「還在第一趟」；自己指定時刻的人就不算第一趟
const journey = SCENE.createJourney?.() ?? { startHour: SCENE.startHour, isOver: true, restart() {}, end() {}, adjust: hour => hour };
if (params.has('hour') && !params.has('journey')) journey.end();

const game = {
  hour: numberFrom('hour', SCENE.startHour, 0, 23.99),
  isRaining: params.has('rain'),
  isFrozen: false, // 時鐘停住
  isWaiting: true, // 還沒按「走進去」：畫面在動，時間和玩家不動
  isLeaving: false, // 正在走去另一段路：畫面暗下去的時候人不再往前
  isHeld: false, // 整個畫面停住，檢查時一格一格走
  snap: true, // 剛換時刻或地點：全部直接就位，不要漸變
  hasJumped: false, // 玩家瞬間換了地方：原本坐著的船或車就不算了
  autoWalk: null, // { to, runs }，檢查用
  smokeIn: 0,
  lastChime: null,
  lastHomeBell: null,
  day: Math.floor(numberFrom('day', 0, 0, 9999)),
  frame,
};

let thumbs = null;
if (isTouch) {
  const { Thumbs } = await thumbsArriving;
  thumbs = new Thumbs({
    controls,
    buttons: touchButtons(fight),
    canPlay,
    shows: showsFight,
    knowsSkills: () => fight.knowsSkills,
    safe: () => (host ? (host.hudTold?.safe ?? {}) : null),
  });
  controls.thumbs = thumbs;
}
// 平板也可能接著鍵盤：按鍵都聽，只是用手指玩時不擺那一排
const lifeButtons = new LifeButtons({ potion, deeds, thumbs, canPlay: () => canPlay() && !isReading() });
const skillRow = new SkillRow({ fight, canvas: document.querySelector('#view'), isBlocked: () => isReading() || !canPlay() });
function swapSides(isSwapped) {
  thumbs.isSwapped = isSwapped;
  timePanel.showSwapped(isSwapped);
}

const fightWatch = new FightWatch({ eye: view.eye, player, fight, canvas: document.querySelector('#view'), isTouch, canPlay: () => canPlay() && !isReading(), say: text => hud.sayIfIdle(text, 4), isLearning: () => fight.isLearning, sight: () => fauna.pond?.sight });
const timePanel = createTimePanel({
  moments: MOMENTS,
  isRaining: game.isRaining,
  onMoment: hour => {
    journey.end();
    game.hour = hour;
    game.snap = true;
    moments.reset();
  },
  onRain: () => {
    game.isRaining = !game.isRaining;
    game.snap = true;
    return game.isRaining;
  },
  onOpen: () => {
    controls.letGo();
    fight.forget(); // 早按、還沒出的那一下也不要了
  },
  onMute: () => muteByHand(),
  watch: fightWatch,
  sides: thumbs && {
    isSwapped: thumbs.isSwapped,
    onSwap: () => {
      swapSides(!thumbs.isSwapped);
      host?.keepSides(thumbs.isSwapped);
    },
  },
  quality: isTouch ? null : quality.name, // 手機和平板只有輕的那一檔
  onQuality: name => goTo({ ...getPlace(), quality: name, low: null, plain: null, enter: '' }), // low 不拿掉的話，選什麼都還是簡易
});
function toggleMute() {
  timePanel.showMuted(sound.toggleMute());
}
// 玩家按的：馬上寫進網址，立刻重新整理也還是關著
function muteByHand() {
  toggleMute();
  if (!game.isWaiting) rememberPlace(getPlace());
  rememberMute(sound.muted);
}
if (params.has('muted')) toggleMute();

// 重開時要接得回來的地方。放在網址裡，不存在裝置上
function getPlace() {
  return {
    leg: LEG_ID,
    did: [...townsfolk.deeds].join('.') || null,
    met: [...townsfolk.known].join('.') || null,
    carries: deeds.burden?.id ?? null,
    at: Math.round(player.along),
    spot: [player.x.toFixed(2), player.y.toFixed(2), player.heading.toFixed(2)].join('_'), // 離開路的時候，光有「第幾公尺」不夠
    day: game.day || null,
    hour: game.hour.toFixed(2),
    rain: game.isRaining ? '' : null,
    muted: sound.muted ? '' : null,
    journey: journey.isOver ? null : '',
    way: host?.goingTo ?? null, // 正往哪一頭走
    ...lifeInAddress(player, potion),
  };
}

// 走到另一段路：暗下去，換一頁。時刻、天氣、做過的事都帶著走
function leaveFor({ leg, at, href }) {
  if (host && !host.mayLeave()) return;
  game.isLeaving = true;
  controls.letGo();
  if (href) {
    // 同一層別人做的頁：帶不過去，只把現在的位置留在網址上，按上一頁就回到原地
    writeAddress({ ...getPlace(), enter: '' });
    hud.fadeThrough(() => location.assign(new URL(href, import.meta.url)), { staysDark: true });
    return;
  }
  hud.fadeThrough(() => goTo({ ...getPlace(), leg, at, spot: null, carries: null, way: null, enter: '' }), { staysDark: true });
}

// 自動行走：眼睛看著前面七公尺的路
function followRoad(dt) {
  const { to, runs } = game.autoWalk;
  if (player.along >= to) {
    game.autoWalk = null;
    return { forward: 0, right: 0, runs: false };
  }
  const ahead = pointOnRoad(Math.min(ROAD_LENGTH, player.along + 7));
  const heading = Math.atan2(ahead.y - player.y, ahead.x - player.x);
  view.yaw += wrapAngle(heading - view.yaw) * Math.min(1, dt * 2.4);
  return { forward: 1, right: 0, runs };
}

// 附近最值得點起來的火：玩家手上的燈優先，再來看這一段路自己的安排
function nearestBlaze() {
  const { light } = stage.atmosphere;
  const fire = fireNear(player, FIRELIGHT_WITHIN);
  if (fire && !fire.isBuilt) return { x: fire.x, y: fire.y, height: groundHeight(fire.x, fire.y) + 0.9, intensity: 3.5 + 6 * light.night };
  const lamp = deeds.lampAt;
  if (lamp && Math.hypot(lamp.x - player.x, -lamp.z - player.y) < 30) {
    return { x: lamp.x, y: -lamp.z, height: lamp.y + 0.1, intensity: 0.7 + 13.3 * light.night };
  }
  return SCENE.blazeNear(player, light);
}

const places = {
  ...stage.places,
  smokeFromChimney(puffs) {
    const chimneys = stage.places.chimneys.filter(chimney => distance(chimney, player) < SMOKE_SEEN_WITHIN);
    const chimney = chimneys[Math.floor(Math.random() * chimneys.length)];
    if (!chimney) return;
    const at = { x: chimney.x, y: chimney.height, z: -chimney.y };
    puffs.emit(at, { vx: 0.35, vy: 0.8, radius: 0.25, grow: 0.4, opacity: 0.28, color: [0.66, 0.66, 0.68], life: 5 });
  },
};
function emitSmoke(dt) {
  game.smokeIn -= dt;
  if (game.smokeIn > 0) return;
  game.smokeIn = quality.name === 'phone' ? 0.5 : 0.24;
  SCENE.emitSmoke?.({ player, puffs: stage.puffs, places, fauna });
  const fire = fireNear(player, FIRE_SMOKE_WITHIN[quality.name]);
  if (fire && !fire.isBuilt)
    stage.puffs.emit({ x: fire.x, y: groundHeight(fire.x, fire.y) + 0.9, z: -fire.y }, { vx: 0.28, vy: 0.95, radius: 0.13, grow: 0.36, opacity: 0.17, color: [0.62, 0.62, 0.63], life: 6 });
}

// 整點的報時曲：聽得到的每一座同時敲，走在中間聽得到一先一後。有些地方天黑時另外用手敲鐘
function ringBells() {
  const hour = Math.floor(game.hour);
  const isOnTheHour = game.hour % 1 < 0.05;
  if (!isOnTheHour) game.lastChime = null;
  else if (game.lastChime !== hour) {
    game.lastChime = hour;
    if (hour >= CHIME_HOURS[0] && hour <= CHIME_HOURS[1]) {
      for (const [town, spot] of chimesOn(BELL_STAGE, SCENE.chimes)) {
        if (distance(player, spot) < CHIMES_HEARD_WITHIN) sound.at('hour', spot, town);
      }
    }
  }
  const bell = SCENE.handBell;
  if (!bell) return;
  const isTime = game.hour > bell.at && game.hour < bell.at + 0.1;
  if (!isTime) game.lastHomeBell = null;
  else if (game.lastHomeBell === null) {
    game.lastHomeBell = hour;
    if (distance(player, bell.spot) < bell.within) sound.at('bell', bell.spot, bell.strokes);
  }
}

function updateWindAndSound(dt, isThreatened) {
  const quietness = 1 - smoothstep(90, 170, distance(player, stage.quietSlope));
  const near = SCENE.soundsNear(player, fauna);
  const fire = fireNear(player);
  const toFire = fire ? distance(player, fire) : Infinity;
  if (toFire < CRACKLES.within && Math.random() < dt / CRACKLES.every) sound.at('crackle', fire);
  const { hush } = moments;
  const clock = stage.clock.value;
  stage.wind.value = lerp(season.isFine ? 0.34 : 0.75 + 0.5 * quietness, 0.06, hush);
  sound.update(dt, {
    foes: fight.foes, footingSound: stage.footingSound,
    leg: LEG_ID,
    ear: { x: player.x, y: player.y, heading: view.yaw },
    gust: (season.isFine ? 0.3 : 1) * (0.5 + 0.5 * Math.sin(clock * 0.31) * Math.sin(clock * 0.17 + 1)),
    quietness,
    hush,
    rain: stage.atmosphere.wetness,
    wood: clamp(woodAt(player.x, player.y), 0, 1),
    night: stage.atmosphere.light.night,
    ...near,
    toFire: Math.min(near.toFire, toFire),
    isThreatened,
  });
}

function frame(dt) {
  host?.beforeFrame(dt);
  player.isAway = game.isWaiting; // 還沒走進去：打不到、誰都不過來
  if (!game.isFrozen && !game.isWaiting) {
    const later = game.hour + (dt / 3600) * CLOCK_SCALE;
    if (later >= 24) game.day++;
    game.hour = later % 24;
    game.hour = journey.adjust(game.hour, player.along, SCENE.hasMetTheMoment?.(player, moments) ?? true);
  }
  view.turn(controls.takeTurn(dt));
  const intent = game.isWaiting || game.isLeaving || host?.holdsPlayer ? STANDING : game.autoWalk ? followRoad(dt) : controls.read();
  const beat = fight.timeFor(dt);
  const steering = view.steer(dt, intent, player); // 打鬥時鏡頭會自己轉，按著的方向不跟著變
  if (beat > 0) {
    fight.update(beat, intent, steering);
    potion.update(beat);
    if (view.hip !== null || view.presenting) view.presentBlade(player);
    player.isHunted = fight.isBusy || fauna.isThreatening;
    player.update(beat, intent, steering);
    fauna.update(beat, player, {
      hour: game.hour,
      rain: game.isRaining,
      clockScale: CLOCK_SCALE,
      snap: game.snap,
      night: stage.atmosphere.light.night,
    });
  } else fight.beat = 0;
  const now = {
    hour: game.hour,
    day: game.day,
    isRaining: game.isRaining,
    night: stage.atmosphere.light.night,
    snap: game.snap,
    hasJumped: game.hasJumped,
    season,
    yaw: view.fixed ? null : view.yaw + view.glance.yaw,
  };
  passers.update(dt, player, now);
  townsfolk.update(dt, player, now);
  if (fight.isBusy) deeds.stand();
  if (!game.isWaiting) {
    deeds.update(dt, player, now);
    deeds.wield(host ? host.sword : bag.sword);
    if (bag) fight.power = bag.power;
    showNewSword();
    lessons?.update(player, !canPlay() || Boolean(player.seat));
    if (!lessons && fauna.roam && learned.isKnown) learned.addLesson('skills'); // 在別段路上打過了：回草原也不收走
  }
  if (player.inTown) potion.refill();
  fireGlow.night.value = stage.atmosphere.light.night;
  player.pose = fight.pose ?? potion.pose ?? host?.pose ?? deeds.pose;
  const free = canPlay() && !deeds.cart?.isRiding;
  const offer = game.isWaiting ? null : host ? host.offerText(offerNow()) : offerNow()?.text;
  hud.showOffer(offer);
  thumbs?.update(beat, canPlay() && view.hip === null // 正在看腰上的新劍：右手的鈕讓開
    ? nearActions({ hail: free && host?.hail, deed: offer && { key: offer, text: offer, go: () => deeds.act() }, watch: free && fightWatch.pill, isGlance: Boolean(deeds.offer?.canLook) })
    : []);
  fightWatch.update();
  skillRow.update(!isTouch && !player.inTown && free && (fight.isOn || Boolean(lessons?.isTeachingSkills)));
  if (canPlay()) lowLife.update();
  lifeButtons.update({ showsBottle: free && !player.fire && !player.inTown && (player.life < 100 || (isTouch ? showsFight() : fight.isOn)), showsChair: free && !hud.isBusy() });
  moments.update(dt, {
    player,
    wolves: fauna.groups.wolves,
    isRaining: game.isRaining,
    night: stage.atmosphere.light.night,
    onEnd: () => hud.forgetPlace(),
  });
  if (!game.isWaiting)
    hud.update(dt, {
      player,
      groups: fauna.groups,
      hour: game.hour,
      isSilent: stop => (stop.isOnce && townsfolk.deeds.has(`saw-${stop.id}`)) || (SCENE.isSilent?.(stop, { fauna, moments }) ?? false),
      onShown: (stop, isThere) => stop.isOnce && isThere && townsfolk.deeds.add(`saw-${stop.id}`),
    });
  const unoccupied = free && !hud.isBusy();
  if (unoccupied) way.update(dt, player, view.yaw);
  ringBells();
  SCENE.onFrame?.({ game, places, dt, player, sound, townsfolk });
  emitSmoke(dt);
  const threatened = fauna.isThreatening;
  updateWindAndSound(dt, threatened);
  view.isWaiting = game.isWaiting;
  view.isHeld = controls.isHoldingView && !fight.held; // 按著攻擊不放、邊打邊轉的，放開鏡頭就算放開
  view.battle = { foes: fight.foes, fight, mayPlay: canPlay() && !player.seat };
  view.update(dt, player, controls.secondsSinceTurn, threatened || game.hasJumped);
  host?.afterCamera(dt);
  fight.show(dt, stage.camera, !game.isWaiting);
  edgeArrow.update(stage.camera, lessons?.targets ?? []);
  farFigures?.update(stage.camera, game.snap || game.hasJumped);
  const walker = view.fixed ? { x: view.fixed.target.x, y: -view.fixed.target.z } : player;
  stage.render({
    dt,
    hour: game.hour,
    raining: game.isRaining,
    snap: game.snap,
    walker,
    feet: player,
    guest: swallows?.(dt, player, intent.runs && player.speed > WALK_SPEED, !unoccupied || offer || deeds.busy || moments.hush > .1 || threatened, game.hasJumped),
    blaze: nearestBlaze(),
    mist: SCENE.mist?.(player, game) ?? 0,
  });
  game.snap = game.hasJumped = false;
}

// at=end：從這一段的尾端走進來，面向來路
const comesFromEnd = params.get('at') === 'end';
player.placeOnRoad(comesFromEnd ? ROAD_LENGTH - 9 : numberFrom('at', SCENE.startAt, 0, ROAD_LENGTH - 5), 0, comesFromEnd);
// 不在路上的入口（從對岸的村子走進來）
const arrival = SCENE.arrivals?.[params.get('at')];
if (arrival) Object.assign(player, { x: arrival.x, y: arrival.y, heading: arrival.heading });
// 重新整理的人回到原地；那裡站不住就找最近站得住的，最壞也站在這一段的起點
const wantedSpot = params.has('spot') ? params.get('spot').split('_').map(Number) : [];
if (!player.settleAt(...wantedSpot) && !player.settleAt(player.x, player.y)) player.placeOnRoad(SCENE.startAt);
const isNew = !comesFromEnd && !arrival && !params.has('spot');
if (isNew) {
  // 從頭開始走的人：先看向前面的路，不是看著牆
  const ahead = pointOnRoad(Math.min(ROAD_LENGTH, player.along + (SCENE.looksAhead ?? 45)));
  player.heading = Math.atan2(ahead.y - player.y, ahead.x - player.x);
}
view.face(player.heading);
view.height = player.height;
// 從頭開始、會先看到說明的人：說明後面是這一段路的遠景
if (isNew && !params.has('at') && !params.has('enter') && SCENE.opening) view.openWith(SCENE.opening, player);
const way = new WayFinder({ waits: () => Boolean(lessons) && !learned.hasLesson('swing'), hud, exits: exits.filter(({ isClosed }) => !isClosed), done: townsfolk.deeds, isNew: isNew && !params.has('did') });
stage.budget.resize(innerWidth, innerHeight);
addEventListener('resize', () => stage.budget.resize(innerWidth, innerHeight));

// 上次在旅店下線：在那個人的門口醒來。網址上已經有位置的（重新整理、從別處走來）不搬
function wakeBeside(id) {
  const place = !params.has('spot') && !params.has('at') && townsfolk.people.find(({ info }) => info.id === id)?.info.plan.find(({ at }) => at)?.at;
  if (!place || !player.settleAt(place.x + 1.8 * Math.cos(place.heading), place.y + 1.8 * Math.sin(place.heading), place.heading + Math.PI)) return; // 面向那個人和旅店
  view.face(player.heading);
  Object.assign(view, { height: player.height, opening: null });
  game.snap = game.hasJumped = true;
  const { name } = townsfolk.people.find(({ info }) => info.id === id).info;
  if (isInnkeeper(id)) deeds.later(.65, () => sound.porch());
  deeds.later(2, () => {
    const line = wakeLine(id, game.hour, stage.atmosphere.light.night > 0.6); // 開口的時候才看幾點：剛進來那一刻，還沒對上世界的時刻
    if (line) speak(name, line, 5);
  });
}
// 會遇到的幾種光和天氣，開場前各畫一次
const LIGHTS_AHEAD = [
  ['點燈', SCENE.startHour, false],
  ['等天黑', 22, false],
  ['下一場雨', 11, true],
  ['放晴', 17.3, false],
];
if (host) await host.begin({ game, player, fauna, townsfolk, deeds, stage, view, hud, sound, controls, journey, fight, exits: SCENE.exits, heads: params.get('way'), entry: arrival?.heads ?? (comesFromEnd ? 'start' : 'end'), isReading, swapSides, getPlace, potion, wakeBeside });
await showProgress('點燈');
farFigures?.prepare();
frame(0.016);
await stage.warmUp(async () => {
  const { hour, isRaining } = game;
  for (const [text, nextHour, rains] of LIGHTS_AHEAD) {
    await showProgress(text);
    Object.assign(game, { hour: nextHour, isRaining: rains, snap: true });
    frame(0.016);
  }
  Object.assign(game, { hour, isRaining, snap: true });
  frame(0.016);
});
game.snap = true;
frame(0.016);
const readyMs = Math.round(performance.now() - startedAt);
const programsAtStart = new Set(stage.programs().map(program => program.id));
const latePrograms = () =>
  stage
    .programs()
    .filter(program => !programsAtStart.has(program.id))
    .map(program => program.name);
const meter = new FrameMeter();
const readNumbers = () => ({
  quality: quality.name,
  ...stage.stats(),
  ...meter.report(),
  latePrograms: latePrograms().length,
  ready: readyMs,
});
if (params.has('perf')) createPerfPanel(readNumbers);
const enter = openDoor(() => {
  game.isWaiting = false;
  startWalking();
  if (player.isDown) getsUp(player.wakesAt);
  writeAddress({ ...(closed && getPlace()), enter: null }); // 把網址分享給別人時，對方才看得到說明
  if (CLOSED) hud.say(CLOSED, 6);
  sound.start();
  meter.reset();
  stage.budget.rest();
  if (!isTouch)
    setTimeout(() => {
      document.querySelector('#help').style.opacity = 0;
    }, 14000);
});
if (params.has('enter') && !host) enter(); // 從另一段路走過來，不必再看一次說明
if (SITE.hasInspector) {
  const expose = parts => import('./play/inspect.js').then(({ exposeInspector }) => exposeInspector(parts)).catch(() => {}); // 不等它：沒有這一支、還沒載到，都照常開場
  expose({
    game,
    stage,
    fauna,
    player,
    view,
    sound,
    moments,
    journey,
    meter,
    enter,
    readNumbers,
    latePrograms,
    townsfolk,
    deeds,
    fight,
    potion,
  });
}

const BAD_FRAMES_IN_A_ROW = 5;
let badFrames = 0;
const REMEMBER_EVERY = 3000; // 毫秒。畫面中斷、重新整理時最多退回這麼久
let rememberedAt = 0;
let rememberedLife = ''; // 喝掉一瓶、倒下、起來：馬上記，不等那三秒
let previous = performance.now();
const isDue = createPace(); // 每秒約 60 張就好，不跟著 360 Hz 的螢幕跑
const isLost = () => 'lost' in document.documentElement.dataset; // 顯示卡把畫布收走了：說明已經蓋上（boot.js），重新載入以前不必再算
function loop(now) {
  if (isLost()) {
    controls.letGo();
    return;
  }
  requestAnimationFrame(loop);
  if (document.hidden) {
    previous = now;
    return;
  }
  if (!isDue(now)) return;
  const elapsed = now - previous;
  previous = now;
  meter.add(now, `第 ${Math.round(player.along)} 公尺`);
  if (game.isHeld || isReading()) return; // 看作者頁的時候，外面的一切先停住
  stage.budget.sample(now);
  try {
    frame(clamp(elapsed / 1000, 0, 0.05));
    badFrames = 0;
    const turn = [player.isDown, potion.left, potion.owed].join();
    if (now - rememberedAt > REMEMBER_EVERY || turn !== rememberedLife) {
      rememberedAt = now;
      rememberedLife = turn;
      rememberPlace(getPlace());
      savePlace(); // 按重新整理時，離開的那一刻才寫就來不及了
    }
  } catch (error) {
    badFrames++;
    if (badFrames < BAD_FRAMES_IN_A_ROW) return;
    game.isHeld = true;
    explain(error);
  }
}
// 切出去、關掉、重新整理之前，把現在的位置寫進網址。手機常常切走一會兒就把分頁收掉
function savePlace() {
  if (!game.isWaiting) writeAddress(getPlace());
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    controls.letGo();
    sound.pause();
    savePlace();
  } else {
    stage.budget.rest();
    previous = performance.now();
    sound.wake();
    learned.refresh(); // 另一個分頁剛學會的
  }
});
addEventListener('pagehide', savePlace);
addEventListener('pageshow', event => event.persisted && game.isLeaving && location.reload()); // 從主城按上一頁回來：畫面還是暗的，重新開
requestAnimationFrame(loop);
