// Floor 068: opens the floor, keeps its clock, and lets every other part speak in turn · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { launchLinkStartLogin } from '../../shared/link-start-login.js';
import { createFeel, browserVibrate } from '../../shared/feel/feel.js';
import { createInteractTargets } from '../../shared/interact/target.js';
import { enabled } from '../../shared/dynres/dynres.js';
import { createFrameClock } from './frames.js';
import { createFpsMeter } from '../../shared/fps-meter/fps-meter.js';
import { createExploration } from '../../shared/exploration/exploration.js';
import { openSave } from '../../shared/aincrad-save/save.js';
import { city } from './level/index.js';
import { fogGate } from './level/nave.js';
import { quarterAt, lookAt, stepAt, fires } from './areas.js';
import { createStage } from './stage.js';
import { raiseCity, views } from './quarry.js';
import { openPictures, closePictures } from './pictures.js';
import { whenQueued, closeLoans, degraded, minutesToWait } from './files.js';
import { createWalk } from './walk.js';
import { createMechanisms } from './mechanisms.js';
import { traveler } from './traveler.js';
import { createEye, FOV } from './eye.js';
import { createControl } from './control.js';
import { combat, moves } from './combat.js';
import { effects } from './fx.js';
import { flames, ashVeil } from './fire.js';
import { soundscape } from './sound.js';
import { hud as createHud } from './hud.js';
import { createTalk } from './talk.js';
import { createThings } from './things.js';
import { createScenes } from './scenes.js';
import { createCast } from './cast.js';
import { createFolk } from './folk.js';
import { createTrade } from './trade.js';
import { createFoes } from './foes.js';
import { createMourner } from './mourner.js';
import { createShades } from './shades.js';
import { createSmall } from './small.js';
import { systemMenu, loadPrefs } from './panel.js';
import { questLog } from './quests.js';
import { openRun, restoreProgress, fresh, writeProgress } from './progress.js';
import { areas, objective, goods } from './lore.js';
import { arm } from './arms.js';
import { air } from './surface.js';
import { t } from './words.js';

const { damp, smoothstep } = T.MathUtils, { sin, cos, atan2, hypot, min, max, exp, abs } = Math;
const wrap = a => atan2(sin(a), cos(a)), wait = seconds => new Promise(r => setTimeout(r, seconds * 1000));
const params = new URLSearchParams(location.search), dev = params.get('dev') === '1', touch = matchMedia('(pointer: coarse)').matches;
const calm = dev && params.get('calm') === '1'; // ?dev=1&calm=1: for looking round. No foe wakes, the Mourner included.
const canvas = document.getElementById('view');
document.querySelector('#veil strong').textContent = t('灰燼聖都', 'The Ashen Sanctuary');
document.getElementById('sao-seo-backlink').textContent = t('🏰 SAO 100 Floors 觀測塔 ↗', '🏰 SAO 100 Floors Observatory ↗');
const hud = createHud({ send: e => { if (e.id === 'item.use') act(e.item === 'loaf' ? 'eat' : 'item'); } });
const prefs = loadPrefs();

function loading(fraction) {
  const percent = Math.floor(fraction * 100);
  hud.loading(percent < 100 ? t('載入中　', 'Loading  ') + percent + '%' : t('準備進入聖都…', 'Preparing the city…'));
}
loading(0);
// The tower's shared sign-in opens the floor, and the city is built behind it. Test pages skip it.
const signIn = prefs.skip || ['nologin', 'dev', 'cut'].some(name => params.has(name)) ? null
  : launchLinkStartLogin({ floorNumber: 68, allowCustomId: true, floorTitle: t('灰燼聖都・鐸瓦倫', 'Dolvarren, the Ashen Sanctuary'), floorSubtitle: t('不得留一人未應', 'Leave no one unanswered') });

let playerName = t('旅人', 'Traveller'), state;
function warnShared() {
  if (dev) return;
  hud.warnShared(state?.pendingClear
    ? t('通關尚未寫入共用存檔。請確認瀏覽器可儲存，重新進入本層再試。', 'Clear not synced. Check browser storage and reopen Floor 68 to retry.')
    : t('共用存檔目前無法寫入。', 'Shared save unavailable.'));
}
async function openShared() {
  if (dev) return {};
  // load() may commit a legacy migration. Keep even that behind sign-in.
  if (signIn) await signIn;
  let s;
  try {
    s = openSave({ floor: 68, onStorageIssue: warnShared });
    const { status, doc } = await s.load();
    if (doc?.player?.handle) playerName = doc.player.handle;
    const ready = status === 'ok' || status === 'empty';
    if (!ready) warnShared();
    return { s, ready, doc: ready ? doc : null };
  } catch (error) {
    console.warn('Floor 068: shared save unavailable', error);
    warnShared();
    return { s, ready: false };
  }
}
const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.1, 1200); camera.userData.eye = true; scene.add(camera);
const stage = createStage({ canvas, scene, camera, touch, still: prefs.quiet }), { renderer } = stage;
whenQueued(seconds => hud.loading(t(`下載人數較多，約 ${seconds} 秒後繼續`, `Many visitors. Continuing in about ${seconds} s`)));
// Most of what is borrowed comes down before there is anything else to clean up, so leaving has to be heard from here on. A page the browser only sets aside goes on loading.
addEventListener('pagehide', e => { if (!e.persisted) closeLoans(); });
openPictures(renderer); // Before anything is borrowed: some floors pack their pictures for the graphics card.
const [built, hero, rules, shared] = await Promise.all([
  raiseCity(scene, { size: touch ? 512 : 1024, report: loading }),
  traveler(scene),
  fetch(new URL('../../shared/stats/stats-rules.json', import.meta.url)).then(r => r.json()),
  openShared(),
]).catch(error => {
  hud.loading(t('載入失敗。請檢查網路後重新整理，進度不受影響。', 'Loading failed. Check the connection and reload. Your progress is safe.'));
  throw error;
});

// ── What everybody shares ────────────────────────────────────────────────────
const localRun = openRun();
state = restoreProgress(localRun.state, shared.doc);
const events = new AbortController(), on = (target, name, handler, options) => target.addEventListener(name, handler, { signal: events.signal, ...options });
const { mass } = hero, pos = mass.pos, walk = createWalk(city), audio = soundscape({ sampled: !dev || params.get('foley') !== '0' }), fx = effects(scene, camera, touch), feel = createFeel({ vibrate: browserVibrate(), reducedMotion: prefs.quiet });
let control, seat = null, gone = 0, using = null, drawn = 0, footstep = 0, dropped = null, quick = Object.keys(goods).find(id => goods[id].use && state.bag[id]) ?? null;
const game = { T, state, prefs, dev, calm, touch, signal: events.signal, scene, camera, stage, renderer, city, built, hero, pos, walk, audio, fx, feel, hud, time: 0, quarter: 'hearth', busy: true, gait: null, safe: pos.clone(), save, record, stop, give, rest, lamp, place };
Object.defineProperty(game, 'quick', { get: () => quick, set: v => { quick = v; } });
audio.levels(prefs);
async function record(options) {
  if (dev) return;
  if (!shared.ready) { warnShared(); return; }
  const snapshot = { ...state };
  try {
    const result = await shared.s.patch(w => writeProgress(w, snapshot, options));
    if (!result.ok || !result.persistent) {
      console.warn('Floor 068: shared save not persisted', result.reason ?? result.backend ?? result.status);
      warnShared(); return;
    }
    hud.warnShared('');
    if (snapshot.pendingClear) {
      delete state.pendingClear;
      localRun.acknowledge();
    }
  } catch (error) {
    console.warn('Floor 068: shared save unavailable', error);
    warnShared();
  }
}
const log = questLog({ readOnly: dev }), seen = game.seen = createExploration({ readOnly: dev, ...(dev ? { storage: null } : {}) });
function save() {
  if (!localRun.save(state)) {
    hud.warn(t('無法儲存本機進度。請檢查儲存空間或其他分頁。', 'Local progress not saved. Check storage or other tabs.'));
    return false;
  }
  log.follow(state); hud.warn(seen.warning); return true;
}
function give(item, n = 1) { state.bag[item] = min(99, (state.bag[item] ?? 0) + n); if (goods[item].use && !quick) quick = item; hud.notice(goods[item].name + ' × ' + n, 3); save(); }

const skills = { heavy: t('垂直斬', 'Vertical'), riposte: t('重創・突刺', 'Riposte'), backstab: t('背刺', 'Backstab'), dash: t('音速突刺', 'Sonic Leap'), rise: t('水平斬', 'Horizontal'), plunge: t('下劈', 'Plunge') };
const fight = game.fight = combat({ rules, hero, audio, fx, feel, walk, onFall: fell, onHit: hud.struck, power: () => game.trade?.power ?? 1, incoming: () => game.trade?.incoming ?? 1, pace: () => game.trade?.pace ?? 1,
  onMove: name => { if (skills[name]) hud.skill(skills[name]); stand(); },
  onAct: (kind, foe) => { if (kind === 'use') useNow(); else if (kind === 'cut') game.foes.cut?.(); else if (kind === 'struck') game.trade.struck?.(foe); } });
const { player } = fight; game.player = player;
const mech = game.mech = createMechanisms({ swings: built.swings, walk, state, save, audio, fx, feel, onCar: () => record({ carMoved: true }), say: (line, seconds) => hud.say(line, seconds), onBridge: () => stage.shake(1.2),
  onJolt: loud => { if (loud > 0.3) feel.emit('hurt'); }, onRing: id => { if (id === 'hour') game.foes?.toll?.(); } });
const eye = game.eye = createEye({ camera, hero, walk, feel }), talk = game.talk = createTalk({ eye, audio, stop: beforeDialog, walk });
game.cast = createCast({ touch });
const trade = game.trade = createTrade(game), folk = game.folk = createFolk(game), foes = game.foes = createFoes(game), scenes = game.scenes = createScenes(game), things = game.things = createThings(game), boss = game.boss = createMourner(game), shades = createShades(game), little = game.small = createSmall(game);

// ── Fires ────────────────────────────────────────────────────────────────────
const spots = city.parts.filter(p => p.k === 'fire').map(p => ({ x: p.at[0], y: p.at[1], z: p.at[2], size: p.size ?? 1, flag: p.flag, wick: p.wick }));
const hearths = Object.entries(fires).map(([id, f]) => ({ x: f.at[0], y: f.at[1] + 0.16, z: f.at[2], size: 1.25, flag: f.flag, id })); spots.push(...hearths);
for (const f of foes.all) if (f.l.style === 'fire') spots.push({ x: f.l.at[0], y: f.l.at[1] + 0.16, z: f.l.at[2], size: 1.25, f });
game.spots = spots;
const blaze = game.blaze = flames(scene, spots), veil = ashVeil(scene, [0, 0, fogGate.z], fogGate.w, fogGate.h);
spots.forEach((s, i) => { if (s.flag && !state[s.flag]) blaze.size(i, 0); }); const open = () => state.f068_mourner_defeated || state.f068_waiting; walk.gate('fog', open());
function kindle(id) { const { flag } = fires[id]; spots.forEach((s, i) => { if (s.flag === flag) blaze.size(i, s.size); }); }
const lantern = arm('lamp'); lantern.scale.setScalar(0.82); lantern.position.set(0.29, 0.86, 0.02); hero.body.add(lantern); lantern.visible = false;
const carry = { lamp: 0, wanted: false, edge: 0 };
function lamp(lit = !carry.wanted) { if (!state.f068_lamp) return false; carry.wanted = lit; lit ? audio.lampOn?.() : audio.snuff?.(); return true; }
// Three lights that move: the lamp at your side, the edge of a sword skill, and the nearest fire.
function burn(dt) {
  const at = air.uCarry.value, tone = air.uCarryColor.value, { time } = game, a = hero.body.rotation.y, s = sin(a), c = cos(a);
  carry.lamp = damp(carry.lamp, carry.wanted ? 1 : 0, 6, dt); lantern.visible = state.f068_lamp && hero.avatar.group.visible; lantern.rotation.x = sin(time * 5) * 0.05 * (mass.air ? 3 : 1);
  at[0].set(pos.x + (c - s) * 0.3, pos.y + 1, pos.z - (c + s) * 0.3, 14 * carry.lamp * (0.96 + 0.04 * sin(time * 11)));
  const { move, elapsed } = player, k = move?.skill || move?.sure ? smoothstep(elapsed, 0.05, move.from) * (1 - smoothstep(elapsed, move.to, move.to + 0.2)) : 0, b = hero.blade;
  carry.edge = damp(carry.edge, k, 18, dt); at[1].set((b.start.x + b.end.x) / 2, (b.start.y + b.end.y) / 2, (b.start.z + b.end.z) / 2, 7 * carry.edge); tone[1].setRGB(1, 0.62, 0.3);
  const other = foes.light?.(); if (other) { at[2].set(other.x, other.y, other.z, other.power); tone[2].copy(other.color); return; }
  let best = null, near = 26; for (const h of hearths) if (!h.flag || state[h.flag]) { const d = hypot(h.x - pos.x, h.y - pos.y, h.z - pos.z); if (d < near) { near = d; best = h; } }
  if (best) { at[2].set(best.x, best.y + 0.85, best.z, 17 * (0.9 + 0.06 * sin(time * 9.1) + 0.04 * sin(time * 17.7)) * (1 - smoothstep(near, 18, 26))); tone[2].setRGB(1, 0.56, 0.24); } else at[2].w = 0;
}

// ── Falling, and getting up again ────────────────────────────────────────────
function stop() { control?.stop(); }
function place() { game.quarter = quarterAt(pos, game.quarter); }
function stand() { if (!seat) return; seat = null; hero.calm(); }
function fell() {
  gone = 0.001; stop(); audio.music(null, 1.2); state.falls++;
  if (state.plates) { state.lost = { at: game.safe.toArray(), n: state.plates }; state.plates = 0; things.glint(); }
  save(); setTimeout(() => hud.banner('fell', t('你倒下了', 'You fell'), '', 3.2), 900);
}
async function rest(id, { fallen = false, warp = false } = {}) {
  const f = fires[id], first = f.flag && !state[f.flag], away = fallen || warp; game.busy = true; stop(); talk.close();
  if (first) {
    hero.body.rotation.y = atan2(pos.x - f.at[0], pos.z - f.at[2]); hero.play('KneelInspect', { duration: 1.9, fadeIn: 0.2 }); await wait(0.85); audio.ignite(); kindle(id); state[f.flag] = true;
    hud.banner('lit', t('火　點起來了', 'Fire kindled'), '', 3); await wait(1.2);
  }
  if (away) {
    await hud.veil(true); eye.photo = null; dropped = null; pos.fromArray(f.stand); mass.air = false; mass.vy = 0; mass.peak = pos.y; hero.body.rotation.y = f.turn; eye.face(f.turn, 0.08); mech.reset();
  }
  state.fire = id; gone = 0; player.maxLoaves = state.f068_lorn ? 4 : 3; fight.reset(); foes.reset(); trade.reset(); fx.clear(); walk.settle(mass, 0); game.safe.copy(pos); place(); save(); record();
  if (fallen) hero.play('KnockdownGetup', { duration: 1.7, fadeIn: 0 });
  else { if (!warp) hero.body.rotation.y = atan2(pos.x - f.at[0], pos.z - f.at[2]); seat = { id, age: 0 }; hero.play('SitGround', { loop: true, fadeIn: 0.45 }); }
  stage.touchShadows(); if (away) { await wait(0.3); await hud.veil(false); }
  game.busy = false;
}
// Along the fires. The list is short enough to read aloud.
function journey() {
  const list = things.open().filter(id => id !== seat?.id), names = { tower: t('白塔下', 'Foot of the White Tower'), watch: t('聖堂前廳', 'Sanctuary Vestibule') };
  if (list.length) talk.say({ title: t('沿著火走', 'Along the fires'), text: t('伸手擋一下風，火就往那邊偏。', 'Shelter it with your hand, and the flame leans the way you mean to go.'), long: true, leave: t('留在這裡', 'Stay here'),
    choices: list.map(id => ({ label: names[id] ?? areas[id], run: () => { rest(id, { warp: true }); } })) });
}

// ── Hands ────────────────────────────────────────────────────────────────────
const free = () => !game.busy && !eye.film && !talk.open && !menu.open && player.hp > 0;
const held = { locked: false, free: false };
function act(name) {
  if (name === 'lock') { fight.target = fight.target ? null : pickFoe(); held.free = !fight.target; return true; }
  if (name === 'next' || name === 'last') { const other = fight.target && pickFoe(name === 'next' ? 1 : -1); if (other) fight.target = other; return !!other; }
  if (!free() || mech.riding) return false;
  if (mech.climb) { if (name === 'evade') mech.letGo(mass); return true; }
  stand();
  if (name === 'lamp') return lamp();
  if (name === 'bell') return ringHand();
  if (name === 'item') { if (!quick || !state.bag[quick]) return false; using = quick; name = 'use'; }
  fight.request(name); return true;
}
function useNow() {
  const id = using; using = null; if (!id || !state.bag[id] || trade.use(id) === false) return;
  if (!--state.bag[id]) { delete state.bag[id]; if (quick === id) quick = Object.keys(goods).find(k => goods[k].use && state.bag[k]) ?? null; } save();
}
let rung = -9;
function ringHand() {
  if (!state.f068_handbell || game.time - rung < 1.6 || player.action) return false;
  rung = game.time; audio.handbell(); hero.play('HandoverItem', { duration: 0.9, fadeIn: 0.12 }); foes.call?.(pos); folk.call?.(pos); return true;
}
// Nearest to the middle of the picture. `way` looks only to one side of the one you have.
function pickFoe(way = 0) {
  let best = null, least = Infinity; const now = fight.target && eye.project(fight.target.pos, 1);
  for (const f of fight.foes) {
    if (!fight.live(f) || f.there?.() === false || way && f === fight.target || fight.gap(f) > 18 || !walk.sees(pos, f.pos, 1.5, (f.tall ?? 1.7) * 0.6)) continue;
    const p = eye.project(f.pos, 1); if (way && (!p || !now || Math.sign(p.x - now.x) !== way)) continue;
    const score = way ? abs(p.x - now.x) : fight.gap(f) * (p ? 0.4 + abs(p.x - 0.5) * 2.4 : 3); if (score < least) { least = score; best = f; }
  }
  return best;
}
const quiet = new Set(['door', 'foot', 'head', 'call', 'car', 'lost', 'find', 'answer']); // What a hand still does in a fight.
const pick = createInteractTargets({ margin: 0.35, range: 2.6, blocked: () => !free() || !!mech.climb || !!mech.riding || !!player.action || mass.air });
function reachable() {
  if (seat) return things.open().length > 1 ? [{ id: 'journey', distance: 0, range: 3, prompt: t('沿著火走', 'Travel along the fires'), use: journey }] : [];
  const list = [...things.near(), ...folk.near(), ...(foes.near?.() ?? [])]; return fight.engaged() ? list.filter(q => quiet.has(q.id.split(':')[0])) : list;
}
function interact() { if (things.reading && !pick.current) things.close(); else pick.dispatch({ id: 'world.interact', target: pick.getInteractTarget() }); }
const menu = game.menu = systemMenu({ sheet: document.getElementById('window'), prefs,
  beforeReload: game.cast.waitForModels,
  look: () => ({ player, state, bridgeDown: mech.bridge.down, area: game.quarter, pos, yaw: hero.body.rotation.y, log, name: playerName, level: zone => seen.level(68, zone), edge: trade.edge, power: trade.power, quick }),
  changed(name) { if (name === 'quality') resize(); if (name === 'quiet') feel.setReducedMotion(prefs.quiet); audio.levels(prefs); },
  act(kind, name) {
    if (kind === 'language') {
      if (!save()) return false;
      // Rebuild all translated data together at the saved fire. Keep the same run and URL options.
      const url = new URL(location.href);
      url.searchParams.set('lang', name);
      location.replace(url.href);
      return true;
    }
    if (kind === 'fire') { menu.close(); if (free()) rest(state.fire, { warp: true }); }
    else if (kind === 'layout') { menu.close(); control.fingers?.pad.edit?.(true); }
    else if (kind === 'reset') {
      if (!confirm(t('從頭開始？清空本機這一輪的進度，保留全塔通關紀錄。', 'Restart this local run? Tower clear records will be kept.'))) return;
      try { localRun.restart(); }
      catch { hud.warn(t('無法重置本機進度。', 'Could not reset local progress.')); return; }
      state.seconds = -1; location.reload();
    }
    else if (kind === 'quick') quick = name;
    else if (kind === 'use') { menu.close(); if (name === 'loaf') act('eat'); else if (free()) { stand(); using = name; fight.request('use'); } }
  } });
function focusGame() {
  if (!document.querySelector('dialog[open], .sao-ls-overlay')) canvas.focus({ preventScroll: true });
}
function beforeDialog() {
  stop(); control.release();
  // showModal remembers the focused element. Restore the canvas on close, before the next key.
  focusGame();
}
function page(id) {
  if (menu.open) { menu.close(); return; }
  if (game.busy || talk.open || eye.film) return;
  beforeDialog(); menu.show(id);
}
let layoutStorage = null;
try { if (!dev) layoutStorage = localStorage; } catch { /* Use the default touch layout when storage is blocked. */ }
control = game.control = createControl({ canvas, signal: events.signal, pick, act, page, interact, storage: layoutStorage, isPage: () => menu.open, talking: () => talk.open, held: () => !!mech.climb || !!mech.riding, inFight: () => fight.engaged() || !!fight.target,
  look: (dx, dy) => { if (!talk.open && !menu.open) eye.turn(dx, dy); }, zoom: d => eye.zoom(d), wake: () => audio.start(), skip: () => { if (!eye.film || eye.film.passing) return false; eye.film.done(true); return true; } });
for (const [id, tab] of [['bag', 'storage'], ['map', 'map'], ['menu', undefined]]) on(document.getElementById(id), 'click', () => page(tab));
on(document.getElementById('action'), 'click', interact);

// ── Every frame ──────────────────────────────────────────────────────────────
const clock = createFrameClock({ on: enabled(params.get('dynres')), apply: () => prefs.quality === 'auto' && resize() });
const meter = createFpsMeter({ getScale: () => prefs.quality === 'auto' ? clock.scale : 1 });
on(document, 'visibilitychange', () => clock.reset());
function resize() {
  const detail = prefs.quality === 'detail', most = touch ? 1.1e6 : prefs.quality === 'smooth' ? 1.2e6 : detail ? 3.8e6 : 2.3e6;
  const limit = touch ? 1.25 : detail ? 1.55 : 1.5;
  const ratio = min(devicePixelRatio, limit, Math.sqrt(most / (innerWidth * innerHeight)));
  renderer.setPixelRatio(ratio * (prefs.quality === 'auto' ? clock.scale : 1)); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); talk.reframe();
}
resize(); on(window, 'resize', resize);
// What still water does not bother to show: trim, the far town, and whatever is lower than a knee.
const small = new Set(['bench', 'barrel', 'barrel_stack', 'barrel_rack', 'crate_stack', 'crate_open', 'sacks', 'sacks_b', 'firewood', 'anvil', 'cart_crates', 'cart_sacks', 'oven', 'forge']);
const fine = [...built.props.children.filter(m => small.has(m.userData.name))], focus = new T.Vector3(); let entered = '', climbing = null;

function moveOn(dt) {
  climbing = null;
  const { x, z } = control.readLean();
  if (mech.climb) { // Turn to the rungs, whichever way you came, and stay turned.
    const { yaw } = mech.climb.l, { rotation } = hero.body; rotation.y += wrap(yaw - rotation.y) * (1 - exp(-14 * dt));
    climbing = mech.climbing(dt, mass, -z, control.run); return 0;
  }
  if (mech.riding) return 0;
  if (eye.film || game.busy || talk.open || player.hp <= 0) { if (!eye.film) fight.advance(dt, 0, 0, false); return game.gait ?? 0; }
  const size = max(1, hypot(x, z)), s = sin(eye.yaw), c = cos(eye.yaw), ux = (x * c + z * s) / size, uz = (z * c - x * s) / size;
  if (seat) { seat.age += dt; if (seat.age > 0.8 && (x || z)) stand(); return 0; }
  const speed = fight.advance(dt, ux, uz, control.run); if (player.action || mass.air) return 0;
  const { target } = fight, to = target && !fight.running ? atan2(pos.x - target.pos.x, pos.z - target.pos.z) : null, way = ux || uz ? atan2(-ux, -uz) : null, lead = to == null || way == null ? 0 : wrap(way - to);
  // Locked on, the body keeps to the foe and the feet lead it a little.
  const want = to == null ? way : to + (abs(lead) > 2 ? 0 : max(-0.7, min(0.7, lead)) * 0.6);
  if (want != null) hero.body.rotation.y += wrap(want - hero.body.rotation.y) * (1 - exp(-dt * 13));
  return speed;
}
function lockOn() {
  const engaged = fight.engaged(), great = foes.great?.();
  if (fight.target && !fight.target.boss && fight.gap(fight.target) > 20) fight.target = null;
  if (great && great.there?.() !== false && !held.free && !fight.target) fight.target = great; // Only for the ones with a name.
  else if (held.locked && !held.free && !fight.target && engaged) fight.target = pickFoe(); // On to the next one.
  if (!engaged && !fight.target) held.free = false; held.locked = !!fight.target; return engaged;
}
function tick(elapsed) {
  const paused = menu.open || !!control.fingers?.pad.editing, dt = paused ? 0 : fight.delta(elapsed); game.time += dt; state.seconds += dt; let speed = 0;
  if (dt) {
    if (eye.film) eye.roll(dt);
    speed = moveOn(dt); mech.keep(mass); if (mech.update(dt, mass, pos) === 'landed') eye.reset(); // Whatever carries you moves first.
    if (!mech.climb && !mech.riding && !eye.film?.passing) { const fall = walk.settle(mass, dt); if (fall) fight.land(fall); }
    if (pos.y < -62 && player.hp > 0) fight.suffer(9999);
    if (!mass.air && !mass.mover && !mech.climb && !mech.riding && player.hp > 0) game.safe.copy(pos);
    if (!eye.film?.passing) place();
    footstep += speed * dt;
    if (footstep > (speed > 5 ? 1.5 : 1.05)) { footstep = 0; audio.step(stepAt(game.quarter, pos, mass.on), speed > 5); }
    if (!eye.film) foes.update(dt); else boss.act(dt); trade.update(dt);
  }
  const engaged = lockOn(); drawn = engaged ? 8 : drawn - dt; if (!mech.climb) hero.form(engaged || drawn > 0 || !lookAt(game.quarter, pos).haven ? 'combat' : 'relaxed');
  hero.walk(dt, speed, { falling: mass.air && mass.peak - pos.y > 0.5, climbing: mech.climb ? climbing ?? 0 : null, held: !!seat || !!mech.riding }); if (dt) fight.contact();
  if (gone > 0 && (gone += elapsed) > 3.9) { gone = 0; rest(state.fire, { fallen: true }); }
  fx.update(dt); folk.update(dt); burn(dt);
  // Going over an edge that has no bottom, the eye stays where it was.
  if (dropped && !mass.air && player.hp > 0) { dropped = eye.photo = null; eye.reset(); }
  if (mass.air && mass.peak - pos.y > 15) dropped ??= { at: camera.position.toArray(), look: null, fov: FOV }; if (dropped) { dropped.look = [pos.x, max(pos.y, dropped.at[1] - 60), pos.z]; eye.photo = dropped; }
  // Ease the camera sideways only when the body is between the eye and the embers.
  const hearth = !engaged && !mass.air && !mech.climb && !mech.riding && hearths.find(h =>
    abs(h.y - pos.y) < 0.9 && hypot(h.x - pos.x, h.z - pos.z) < 3.2);
  eye.update(dt || elapsed, { hearth, target: player.hp > 0 ? fight.target : null, riding: !!mech.riding, climbing: !!mech.climb, sitting: !!seat });

  const apart = eye.film && !eye.film.passing || eye.photo && !talk.open && !dropped, from = apart ? focus.copy(camera.position).setY(camera.position.y - 1.5) : pos, where = apart ? quarterAt(from, 'square') : game.quarter, look = lookAt(where, from);
  built.swings.ascentVeil.visible = !state.f068_mourner_defeated;
  built.swings.journalPin.visible = !state.f068_pin;
  built.show(views[look.show]); stage.enter(look.air); stage.mirror.height = look.mirror; built.cull(camera.position, stage.frame?.at ?? from); folk.cull?.(camera.position, look.show); little.update(dt, look.show === 'open'); veil(!open(), game.time);
  const hideWounds = player.hp > 0 && !!(eye.film || talk.open);
  const { uHurt } = stage.lens.finish; uHurt.value = damp(uHurt.value, player.hp <= 0 ? 0.8 : hideWounds ? 0 : max(player.flash * 1.15, player.hp < player.max * 0.28 ? 0.3 : 0), 8, elapsed);
  shades.update(); stage.update(dt, from, true);
  spots.forEach((s, i) => {
    if (s.wick) blaze.size(i, s.size * stage.flame);
    else if (s.f) blaze.size(i, s.f.phase === 'hidden' ? s.size : 0);
  });
  blaze.update(game.time);
  const fire = hearths.reduce((d, h) => !h.flag || state[h.flag] ? min(d, hypot(h.x - pos.x, h.y - pos.y, h.z - pos.z)) : d, 99), great = foes.great?.();
  audio.update(game.time, { pos, yaw: eye.yaw, quarter: where, air: look.air, echo: look.echo, danger: player.hp > 0 && player.hp <= player.max * 0.28, engaged: engaged && !great, boss: !!great, dawn: state.f068_mourner_defeated, talking: talk.open, fire, height: pos.y });
  write(dt || elapsed, engaged, great, hideWounds); stage.render(fine);
}
// What is written over the picture.
function write(dt, engaged, great, hideWounds) {
  const shown = pick.update(reachable()), { target } = fight, f = great ?? target ?? fight.foes.find(q => q.engaged && q.hp > 0); hud.prompt(shown?.prompt); things.update();
  hud.boss(great && great.phase !== 'final' ? great : null, dt); hud.cue(!free() ? '' : f?.cue?.() || mech.liftCue(mass));
  hud.render(dt, { player, hideWounds, area: game.quarter, state, hero: pos, project: eye.project, quest: engaged ? null : objective(game.quarter, state, pos), effects: trade.view(), item: quick && state.bag[quick] ? quick : null,
    foes: fight.foes.filter(q => q !== great && fight.live(q) && q.body.visible && fight.gap(q) < 18 && (q === target || q.hp < q.max)).map(q => ({ id: q.id, name: q.name, level: q.level, hp: q.hp, max: q.max, pos: q.pos, tall: q.tall, broken: q.broken, named: q === target })) });
  hud.lock(target && !eye.film ? eye.project(target.pos, target.boss ? 2.35 : (target.tall ?? 1.7) * 0.6) : null); control.fingers?.render(player, eye.project(pos, 1));
  if (!eye.film && !game.busy && game.quarter !== entered) { entered = game.quarter; seen.visit(68, entered); hud.enter(entered, state); if (['watch', 'rest', 'names', 'edge', 'chapel'].includes(entered)) stage.prepare(); }
}
function frame(now) {
  // Don't spend the short pre-reload window drawing the paused scene behind the dialog.
  if (document.hidden || menu.switchingLanguage) return;
  const elapsed = clock.step(now);
  meter?.tick(now); tick(elapsed);
}

export function dispose() {
  if (events.signal.aborted) return;
  control.dispose(); renderer.setAnimationLoop(null); events.abort(); audio.dispose(); meter?.dispose?.(); hud.dispose(); shared.s?.close();
  // Collect before the avatar and effect helpers detach their meshes. The stone
  // atlas and light volumes are bound by onBeforeCompile, outside material.map.
  const all = new Set([built.atlas.colour, built.atlas.relief, air.uGlow.value, air.uAim.value]);
  scene.traverse(o => {
    if (o.isInstancedMesh || o.isBatchedMesh) all.add(o);
    if (o.skeleton) all.add(o.skeleton);
    if (o.geometry) all.add(o.geometry);
    for (const m of [o.material].flat()) if (m) {
      all.add(m);
      for (const v of Object.values(m)) if (v?.isTexture) all.add(v);
      for (const u of Object.values(m.uniforms ?? {})) if (u.value?.isTexture && !u.value.isRenderTargetTexture) all.add(u.value);
    }
  });
  fx.dispose(); hero.dispose(); closePictures(); closeLoans();
  for (const x of all) x.dispose();
  stage.dispose();
}
on(window, 'pagehide', e => { if (e.persisted) return; if (state.seconds >= 0) save(); dispose(); });

// ── Begin ────────────────────────────────────────────────────────────────────
{
  const { stand: at, turn } = fires[state.fire]; pos.fromArray(at); mass.peak = pos.y; hero.body.rotation.y = turn; eye.face(turn, 0.08); place(); walk.settle(mass, 0);
  player.maxLoaves = state.f068_lorn ? 4 : 3; fight.tune(trade.body); fight.reset(); game.safe.copy(pos);
  if (state.f068_mourner_defeated) { await stage.prepare(); stage.relieve(true, 24, state.f068_morning); }
}
if (dev) {
  // Test bench only: teleports and forced states are never balance evidence.
  Object.assign(game, { menu, log, control, act, tick, moves, pick, skip: () => eye.film?.done(true), run: on => renderer.setAnimationLoop(on ? frame : null),
    warp(x, y, z, yaw = 0, pitch = 0.08) { pos.set(x, y, z); mass.air = false; mass.vy = 0; mass.peak = y; hero.body.rotation.y = yaw; stand(); walk.settle(mass, 0); eye.face(yaw, pitch); place(); stage.touchShadows(); return [pos.toArray().map(v => +v.toFixed(2)), game.quarter]; },
    photo(at, look, { alone = true, fov = FOV } = {}) { eye.photo = at ? { at, look, alone, fov } : null; document.body.classList.toggle('scene', !!at); } });
  Object.defineProperties(game, { film: { get: () => eye.film }, seat: { get: () => seat }, gone: { get: () => gone } });
  globalThis.__f068 = game;
}
// Shaders compile behind the title. The veil lifts once frames come steadily, so no first key press is lost.
await Promise.race([Promise.all([folk.ready, foes.ready]), wait(9)]);
{
  // Surfaces are drawn into the lens's buffer, not straight to the page.
  const buffer = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: touch ? 0 : 4 }); renderer.setRenderTarget(buffer);
  const compiled = renderer.compileAsync(scene, camera).catch(() => {}); renderer.setRenderTarget(null); await Promise.race([compiled, wait(10)]); buffer.dispose();
}
renderer.setAnimationLoop(frame);
for (let calm = 0, last = performance.now(), end = last + 12000; calm < 12 && last < end;) {
  await new Promise(r => document.hidden ? setTimeout(r, 100) : requestAnimationFrame(r)); const now = performance.now(); calm = now - last < 70 ? calm + 1 : 0; last = now;
}
if (signIn) {
  renderer.setAnimationLoop(null); // Warm and waiting. Nothing is drawn behind the white room.
  playerName = (await signIn).playerId; audio.start(); // Pressing LINK START or SKIP is the gesture sound needs, so the opening is heard.
  clock.reset(); renderer.setAnimationLoop(frame); while (document.querySelector('.sao-ls-overlay')) await wait(0.05);
}
focusGame();
seen.enterFloor(68, 'hearth');
if (state.pendingClear) record();
log.follow(state); game.busy = false; hud.veil(false, false);
if (fresh(state) && params.get('cut') !== '1' && !prefs.quiet) await scenes.arrival();
if (degraded()) {
  const minutes = minutesToWait();
  hud.notice(minutes ? t(`下載人數過多，部分場景以簡化外觀代替。約 ${minutes} 分鐘後重新整理可再試。`, `Too many downloads right now. Some scenery is shown in a simpler form. Reload in about ${minutes} min to try again.`)
    : t('部分場景素材未能載入，以簡化外觀代替。重新整理可再試。', 'Some scenery could not be loaded and is shown in a simpler form. Reload to try again.'), 8);
}
