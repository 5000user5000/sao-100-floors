// 第 87 層第一人稱展示：啟動、主迴圈與鏡頭。
// MIT. ai_assisted: true, human_reviewed: false
import * as THREE from 'three';
import { createDynres } from '../../../shared/dynres/dynres.js';
import { createFpsMeter } from '../../../shared/fps-meter/fps-meter.js';
import { createInteractTargets } from '../../../shared/interact/target.js';
import { launchLinkStartLogin } from '../../../shared/link-start-login.js';
import { createWorld, TIERS } from './world.js';
import { installToneMapping, Post } from './post.js';
import { BODY, World, Walker } from './physics.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createFolk, loadBoard, loadGate } from './folk.js';
import { BLOB } from './blob.js';
import { createUi, loadPrefs } from './ui.js';
import { PLACES, THINGS, VIEWS, ZONES, zoneAt } from './places.js';
import { createProgress } from './progress.js';

const params = new URLSearchParams(location.search);
const coarse = matchMedia('(pointer: coarse)').matches;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const prefs = loadPrefs(params);
const life = new AbortController(), { signal } = life;
const canvas = document.getElementById('view');
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const calm = () => still.matches || prefs.quiet;
/** 目前接手操作的戰鬥場地：聖殿內部，或無垢之庭的守層戰；都不是時為 null */
/** 守層者登場的過場進行中 */
const film = () => (room ? null : court?.film ?? null);
const duel = () => (room ? maze : court?.on ? court : null);

let playing = false, framed = null, qa = false, busy = false, third = false, avatar = null, yaw = 0, pitch = 0;
let lines = null, falling = false, seen = false;
let court = null, courtJob = null, courtFail = false, courtBy = 0;
let maze = null, mazeJob = null, room = false, trip = 0;           // room：玩家在聖殿內。trip：最後一次換場要求的編號，較舊的要求作廢
const progress = createProgress(params);

const ui = createUi({
  prefs, coarse, signal, progress,
  onPlace: (p) => goTo(p),
  onView: (v) => frameView(v),
  onBag: (box, again) => maze?.loot.bag(box, again),
  onChange: (k, v) => {
    if (k === 'third') return setThird(v);
    if (k === 'reset') { progress.reset(); maze?.reset(); court?.reset(); if (room) enterMaze('fore'); return undefined; }
    if (k === 'lang') { talkLine(); maze?.combat.relabel(); court?.relabel(); if (framed) ui.zone(framed.name); return undefined; }
    if (k === 'quality') { const u = new URL(location.href); u.searchParams.delete('quality'); location.replace(u); return undefined; }
    if (k === 'fov') resize();
    if (k === 'fps') showFps();
    if (k === 'quiet') document.body.classList.toggle('still', calm());
    if (k === 'sfx' || k === 'music') audio.setVolumes({ sfx: prefs.sfx / 100, music: prefs.music / 100 });
    if (k === 'mute') audio.setMuted(prefs.mute);
    return undefined;
  },
  onOpen: () => { input?.clear(); if (document.pointerLockElement) document.exitPointerLock(); ui.resume(false); },
  onClose: () => { canvas.focus({ preventScroll: true }); dynres.reset(performance.now()); if (framed) viewButton(); else if (playing) relock(); }
});
document.body.classList.toggle('still', calm());
const audio = createAudio();
audio.setVolumes({ sfx: prefs.sfx / 100, music: prefs.music / 100 });
audio.setMuted(prefs.mute);

/** 沒有顯示卡加速、由處理器繪圖。這時每個像素都很貴：降解析度、不抗鋸齒、不畫即時陰影、改用簡化材質 */
let soft = params.has('soft');
function pickTier() {
  if (soft) return 'low';
  const q = params.get('quality') ?? prefs.quality;
  const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' }), x = gl?.getExtension('WEBGL_debug_renderer_info');
  if (!gl) return q in TIERS ? q : 'low';
  const name = String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  if (/swiftshader|llvmpipe|softpipe|basic render/i.test(name)) { soft = true; return 'low'; }
  if (q in TIERS) return q;
  if (coarse) return 'low';
  if (/hd graphics/i.test(name)) return 'low';                       // Intel HD／UHD 內顯
  return /intel|iris|radeon\(tm\) graphics|vega \d|adreno|mali|powervr/i.test(name) && !/arc/i.test(name) ? 'medium' : 'high';
}

let renderer;
const tier = pickTier(), cfg = TIERS[tier];
try {
  // 低畫質不經後製，直接用畫布的多重取樣去鋸齒（手機晶片成本低）
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !cfg.post && !soft, powerPreference: 'high-performance', stencil: false, alpha: false });
} catch { ui.error('fail'); throw new Error('WebGL2 unavailable'); }
renderer.toneMapping = installToneMapping();
renderer.shadowMap.enabled = !soft;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.info.autoReset = false;
const scene = new THREE.Scene(), outside = new THREE.Group();        // outside：進場後才載入的室外物件
scene.add(outside);
progress.onChange(() => ui.places());
const camera = new THREE.PerspectiveCamera(prefs.fov, 1, .15, 3200);
camera.rotation.order = 'YXZ';
scene.add(camera);
const post = cfg.post ? new Post(renderer, { msaa: cfg.msaa }) : null;
if (!post) BLOB.strength = .72;
const dynres = createDynres({ on: params.get('dynres') !== '0', apply: () => rescale() });
let meter = null;
/** 影格率：網址 ?fps=1 或設定裡開啟 */
function showFps() {
  meter?.dispose();
  meter = createFpsMeter({ position: 'bottom', search: prefs.fps ? '?fps=1' : location.search, getScale: () => dynres.on ? dynres.scale : null });
}
showFps();

/** 只換解析度，不動視野角度：疾跑時自動降解析度才不會讓畫面突然縮放。 */
function rescale() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio((soft ? Math.min(1, 420 / w) : Math.min(devicePixelRatio, coarse ? 1.25 : cfg.dpr)) * dynres.scale);
  renderer.setSize(w, h, false);
  const s = renderer.getDrawingBufferSize(new THREE.Vector2());
  post?.setSize(s.x, s.y);
}
function resize() {
  const w = innerWidth, h = innerHeight;
  rescale();
  camera.aspect = w / h;
  const vfov = framed ? 2 * Math.atan(Math.tan(framed.hfov * Math.PI / 360) / Math.max(camera.aspect, .8)) * 180 / Math.PI : prefs.fov;
  camera.fov = framed ? vfov : clamp(camera.aspect < 1 ? vfov * 1.12 : vfov, 40, 100);
  if (framed?.shift) camera.setViewOffset(w, h, 0, -framed.shift * w, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize, { signal });
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); playing = false; renderer.setAnimationLoop(null); if (document.pointerLockElement) document.exitPointerLock(); audio?.dispose(); ui.error('lost'); }, { signal });

const touch = coarse ? { base: document.getElementById('stick'), nub: document.querySelector('#stick i') } : null;
document.getElementById('touch').hidden = !coarse;
const enabled = () => playing && !framed && !ui.modal;
const input = createInput({
  canvas, touch, enabled, signal,
  onLook(dx, dy, kind) {
    if (film()) return;
    const k = (kind === 'touch' ? .0046 : .0021) * prefs.look / 100;
    yaw -= dx * k;
    pitch = clamp(pitch - dy * k * (prefs.invert ? -1 : 1), -1.5, 1.5);
  },
  onAction: act,
  onHold: (k, on) => { const c = duel()?.combat; if (!c) return; if (!falling && !lines) c.press(k, on); else if (!on) c.calm(); },
  onCancel: () => duel()?.combat.calm(),
  onLockChange(on) { if (!coarse && playing && !framed && !ui.modal) ui.resume(!on); if (on) ui.resume(false); }
});
/** 玩家按了「繼續」：再試著鎖定滑鼠，瀏覽器不肯就改用拖曳，不會一直卡在提示 */
function resume() { if (framed) return leaveView(); ui.resume(false); canvas.focus({ preventScroll: true }); relock(true); return undefined; }
document.getElementById('resume').addEventListener('click', resume, { signal });
document.getElementById('use').addEventListener('click', () => act('interact'), { signal });
document.getElementById('talk').addEventListener('click', () => { if (lines) act('interact'); else ui.talk(''); }, { signal });      // 沒有下一句時只收起訊息，不能誤觸機關
const tap = (id, fn) => document.getElementById(id).addEventListener('pointerdown', (e) => { e.preventDefault(); if (enabled()) fn(e.currentTarget); }, { signal });
tap('t-jump', () => act('jump'));
for (const [id, k] of [['t-attack', 'attack'], ['t-guard', 'guard']]) {          // 按住有意義的按鈕：放開、滑出都算放開
  tap(id, (b) => { input.hold(k, true); const off = () => input.hold(k, false); b.addEventListener('pointerup', off, { once: true }); b.addEventListener('pointercancel', off, { once: true }); });
}
tap('t-run', (b) => b.setAttribute('aria-pressed', String(input.toggleSprint())));

/** 重新鎖定滑鼠；瀏覽器拒絕時（剛按過 Esc 約一秒內）顯示「點擊畫面繼續」。 */
function relock(asked = false) {
  if (coarse) return;
  input.lock();
  setTimeout(() => { if (playing && !framed && !ui.modal && !document.pointerLockElement && !input.blocked) { if (asked && input.drag()) ui.note('dragLook', 5200); else ui.resume(true); } }, 400);
}
const viewButton = () => { if (!qa) ui.resume(true, playing ? 'leaveView' : 'enter'); };

const picks = createInteractTargets({ range: 3, margin: .6, blocked: () => !enabled() });
let world, body, walker, folk, board, last = 0, eye = BODY.eye, lift = 0, dip = 0, dipV = 0, bob = 0, stride = 0, wind = 6, gust = 0, zone = null, clock = 0;
const fwd = new THREE.Vector3(), wish = new THREE.Vector3(), lookAt = new THREE.Vector3();

function act(a) {
  if (a === 'close') { if (ui.modal) ui.close(); else if (framed && !qa) leaveView(); else if (film()) court.skip(); return; }
  if (a === 'places' || a === 'settings') { ui.open(a); return; }
  if (ui.waiting && enabled() && (a === 'resume' || a === 'jump')) { resume(); return; }      // Enter、空白鍵與點擊都能繼續
  if (!enabled() || falling || film()) return;
  if (a === 'bag') { if (room) ui.open('bag'); return; }
  const c = duel()?.combat;
  if (a === 'heal' && !c) a = 'interact';                          // F 在室外沿用查看
  if (c && (a === 'heal' || a === 'lock')) { c.press(a, true); return; }
  if (a === 'jump') { if (c?.fighting) c.dodge(wish.x, wish.z); else walker.jump(); }
  if (a === 'view') setThird(!third);
  if (a === 'respawn' && !(maze?.riding || c?.down)) teleport(walker.safePoint(), yaw);
  if (a === 'interact') {
    if (lines) { nextLine(); return; }
    const id = picks.getInteractTarget();
    if (id) picks.dispatch({ id: 'world.interact', target: id });
  }
}
/** 進出戰鬥場地：第三人稱角色拿劍或收劍，操作提示與觸控按鈕跟著換 */
let dressed = false;
function dress() {
  const d = duel();
  dressed = !!d;
  ui.inside(!!d, room);
  if (!avatar) return;
  avatar.arm(!!d);
  for (const x of [maze, court]) if (x) x.combat.avatar = third && x === d ? avatar : null;
}
function speak(o, id) { lines = { o, i: 0, at: walker.pos.clone() }; talkLine(); if (id) folk?.talk(id); }
function talkLine() { if (lines) ui.talk(ui.L(lines.o.name), ui.L(lines.o.text)[lines.i]); }
function nextLine() { if (++lines.i < ui.L(lines.o.text).length) talkLine(); else { lines = null; ui.talk(''); } }

async function setThird(v) {
  if (busy || v === third) return;
  if (v && !avatar) {
    busy = true;
    if (!lines) ui.note('avatarLoading', 60000);
    let failed = false;
    // 不用 walker.world：升降途中它是台面的小籠子，鏡頭會穿出井道
    try { const m = await import('./avatar.js'); const solid = () => (room ? maze.body : body), here = { cast: (...a) => solid().cast(...a), floor: (...a) => solid().floor(...a) }; avatar = await m.createAvatar(scene, here, tier === 'high'); }
    catch (e) { console.warn('third person unavailable', e); failed = true; }
    busy = false;
    if (!lines) { if (failed) ui.note('avatar'); else ui.talk(''); }
    if (!avatar) return;
  }
  third = v;
  if (avatar) { avatar.show(v); avatar.reset(yaw); world.shadow(); }
  dress();
  camera.rotation.order = 'YXZ';
  ui.third(v);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/**
 * 先在背景編好著色器，開始畫才不會卡住。必須指定真正要畫的緩衝：畫到緩衝和畫到螢幕用的是不同的程式，編錯等於沒編。
 * inside：以聖殿內的光照（沒有陽光）來編
 */
async function precompile(root, inside = room) {
  const rt = renderer.getRenderTarget(), sun = world.sun.visible;
  world.sun.visible = !inside;
  renderer.setRenderTarget(post?.main ?? null);
  try { renderer.compile(root, camera, scene); } catch (e) { console.warn('compile', e); }
  renderer.setRenderTarget(rt);
  world.sun.visible = sun;
  const end = performance.now() + 20000;                             // 同一個材質有好幾支程式，要全部問過，不能只看最後一支
  while (performance.now() < end && !renderer.info.programs.every((q) => q.isReady())) await wait(16);
}
/** 換場：室內外只畫其中一個，陽光與反射環境一起換。framed 時可以人在室內、畫面看室外。 */
function stage(inside) {
  outside.visible = world.root.visible = world.sun.visible = !inside;
  if (maze) maze.group.visible = inside;
  scene.environment = inside ? maze.env : world.env;
  renderer.toneMappingExposure = inside ? maze.exposure : 1;
}
/** 使用者要求的換場：等目前的淡出淡入結束；期間若又選了別處，只去最後選的地方。 */
async function travel(at, y, p, to) {
  const my = ++trip;
  while (falling) await wait(40);
  if (my === trip) await teleport(at, y, p, to);
}
/** dark：畫面全黑時要先做的事（換樓層、守衛歸位） */
async function teleport(at, y, p = 0, to = room, dark = null) {
  if (falling) return;
  falling = true;
  ui.fade(true);
  await wait(calm() ? 60 : 300);
  const [ax, ay, az] = Array.isArray(at) ? at : [at.x, at.y, at.z];
  dark?.();
  walker.bodies.length = 0;
  if (to !== room) {
    room = to;
    if (!room) maze.leave(); else court?.update(0, walker, walker.pos, camera, { away: true });      // 進聖殿時守層者回到高空
    stage(room && !framed);
    dress();
    picks.update([]);
    for (const o of room ? [maze.group] : [world.root, outside]) await precompile(o);
  }
  walker.world = room ? maze.body : body;                          // 要在升降台收起之後才換，否則會被換回聖殿的碰撞
  walker.place(ax, ay, az);
  yaw = y; pitch = p; lift = dip = dipV = 0;
  lines = null; ui.talk('');
  avatar?.reset(yaw);
  forward();
  if (!room) world.refresh(walker.pos, fwd);
  dynres.reset(performance.now());
  ui.fade(false);
  falling = false;
}
function goTo(p) {
  if (framed) leaveView();
  if (p.room) enterMaze(p.room); else (p.id === 'court' ? toCourt : travel)(p.at, p.yaw, p.pitch, false);
}
/** 進聖殿；第一次會先載入內部。id 為 labyrinth.js 的 spots。 */
async function enterMaze(id) {
  const my = ++trip;
  if (!maze) {
    lines = null;
    ui.note('mazeLoading', 60000);
    try { await (mazeJob ??= loadMaze().finally(() => { mazeJob = null; })); }
    catch (e) { console.warn('labyrinth', e); if (my === trip) ui.note('mazeFail'); return; }
    if (my !== trip) return;                                        // 載入途中改去別處或打開概念構圖
    ui.talk('');
  }
  while (falling) await wait(40);
  if (my !== trip) return;
  const s = maze.spots[id];
  await teleport(s.at, s.yaw, s.pitch, true, () => maze.enter(id));
}
async function loadMaze() {
  audio.maze();
  const m = await import('./labyrinth.js');
  maze = await m.createLabyrinth({
    renderer, scene, world, audio, progress, calm, lite: tier === 'low', coarse, L: ui.L, enabled, onNote: (k, ms = 5200) => { if (!lines) ui.note(k, ms); }, onGain: ui.gain, onExit: leaveMaze,
    warm: (g) => precompile(g, true),
    onSpawn: (s, note, dark) => fallTo(s, note, dark, 700)
  });
}
/** 失足或倒下：淡出、擺好場地、回到落點，再說明發生了什麼 */
async function fallTo(s, note, dark, delay = 0) {
  if (delay) await wait(calm() ? 0 : delay);
  if (falling || !room || (dark && !maze.combat.down)) return;      // 倒下後已從選單換了地方，不再送回
  await teleport(s.at, s.yaw, s.pitch, true, dark);
  if (note) ui.note(note, 5200);
}
/** 守層者：走進雙脊試煉室、靠近無垢之庭或從地點選單前往時才下載 */
const needCourt = () => (courtJob ??= loadCourt().then(() => { courtFail = false; }, (e) => { console.warn('guardian', e); courtFail = true; setTimeout(() => { courtJob = null; }, 8000); }));      // 失敗時隔 8 秒才能再試
async function loadCourt() {
  audio.maze(); audio.boss();
  const m = await import('./court.js');
  const c = await m.createCourt({
    world, scene: outside, body, audio, progress, calm, lite: tier === 'low', coarse, L: ui.L, enabled, onNote: (k, ms = 5200) => { if (!lines) ui.note(k, ms); }, onGain: ui.gain,
    async onDown() { await wait(calm() ? 0 : 900); if (falling || room || !c.combat.down) return; await teleport(c.ENTRY.at, c.ENTRY.yaw, c.ENTRY.pitch, false, c.reset); ui.note('whaleLost', 6500); }
  });
  c.warm(true);
  await precompile(c.group, false);
  c.warm(false);
  court = c;
  if (!room) world.refresh(walker.pos, fwd);
}
/** 前往無垢之庭：最多等 5 秒讓守層者就位，下載太慢就先出發 */
async function toCourt(...to) {
  const my = ++trip, now = performance.now();
  if (!court) {
    if (now > courtBy) courtBy = now + 5000;                         // 重複按不會重新等 5 秒
    ui.note('courtLoading', 6000);
    await Promise.race([needCourt(), wait(courtBy - now)]);
  }
  if (my !== trip) return;
  await travel(...to);
  if (courtFail && !court && !room) ui.note('courtFail', 6500);
}
function leaveMaze(side) { if (side === 'north') toCourt([0, 2.2, -399], 0, .02, false); else travel([0, 8, -40], Math.PI, .02, false); }
function frameView(v) {
  framed = v;
  trip++;
  if (room) stage(false);
  lines = null; ui.talk('');
  walker?.vel.set(0, 0, 0);
  document.body.classList.add('framed');
  if (document.pointerLockElement) document.exitPointerLock();
  camera.position.set(...v.pos);
  camera.up.set(0, 1, 0);
  camera.lookAt(...v.target);
  resize();
  camera.getWorldDirection(fwd);
  world.refresh(camera.position, fwd);
  zone = null;
  ui.zone(v.name);
  viewButton();
}
function leaveView() {
  framed = null;
  if (room) stage(true);
  document.body.classList.remove('framed');
  ui.resume(false);
  resize();
  forward();
  if (!room) world.refresh(walker.pos, fwd);
  canvas.focus({ preventScroll: true });
  if (!playing) { audio.start().catch((e) => console.warn('audio', e)); play(); }      // 由 ?view= 連結直接進來的訪客，從這裡開始走
  relock();
}
addEventListener('keydown', (e) => {
  if (!framed || qa || ui.modal || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Space' && e.target.closest?.('button,a')) return;
  if (['Escape', 'KeyE', 'Space', 'KeyW'].includes(e.code)) { e.preventDefault(); leaveView(); }
  if (e.code === 'KeyM') ui.open('places');
  if (e.code === 'KeyP') ui.open('settings');
}, { signal });
const forward = () => fwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));

function simulate(dt) {
  const cut = film(), inp = input.read(dt);
  if (cut) { inp.x = inp.y = 0; yaw = cut.yaw ?? yaw; pitch = cut.pitch ?? pitch; }
  const s = Math.sin(yaw), c = Math.cos(yaw);
  wish.set(-s * inp.y + c * inp.x, 0, -c * inp.y - s * inp.x);
  walker.friction = zone?.friction ?? .55;
  const d = duel();
  if (!!d !== dressed) dress();
  if (d) [yaw, pitch] = d.look(dt, yaw, pitch, coarse);
  const mode = room ? maze.combat.move(dt, wish, inp.mode, walker) : d ? d.move(dt, wish, inp.mode, walker) : inp.mode;
  walker.bodies.length = 0;
  if (!room) court?.solids(walker.bodies);
  const fell = room ? maze.move(dt, walker, () => walker.update(dt, wish, mode)) : walker.update(dt, wish, mode);
  const back = room && !falling ? maze.fallen(walker.pos) : null;
  if (back) fallTo(back, back.note);
  else if (fell && !falling && !d?.combat.down) teleport(walker.safePoint(), yaw);
  const speed = Math.hypot(walker.vel.x, walker.vel.z);
  // 腳步：步幅隨速度拉長
  if (walker.grounded && speed > .6) {
    stride += walker.moved;
    const len = speed < 2.6 ? .78 : speed < 5.4 ? 1.30 : 1.65;
    bob += walker.moved / len * Math.PI;
    if (stride > len) { stride = 0; audio.step(zone?.surface ?? 'stone', mode, (zone?.shelter ?? 0) > .5); }
  }
  // 鏡頭：台階抬升平滑、落地下沉、行走晃動
  lift = clamp(lift - walker.stepRise, -.6, .6) * Math.exp(-dt * 13);
  dipV += (-dip * 190 - dipV * 22) * dt;
  dip += dipV * dt;
  const sway = prefs.bob && !calm() && walker.grounded ? clamp(speed / 6.5, 0, 1) * .030 : 0;
  forward();
  if (third && avatar) avatar.update(dt, walker, yaw, pitch, camera, room ? maze.env : null, d?.combat.target);
  else {
    camera.position.set(walker.pos.x + c * Math.cos(bob * .5) * sway * .5, walker.pos.y + eye + lift + dip + Math.abs(Math.sin(bob * .5)) * sway - sway * .5, walker.pos.z - s * Math.cos(bob * .5) * sway * .5);
    camera.rotation.set(pitch, yaw, 0);
  }
  const want = clamp((camera.aspect < 1 ? prefs.fov * 1.12 : prefs.fov) + (speed > 5.2 && !calm() ? 5 : 0), 40, 100);
  if (Math.abs(camera.fov - want) > .02) { camera.fov += (want - camera.fov) * Math.min(1, dt * 6); camera.updateProjectionMatrix(); }

  const z = ZONES[room ? maze.zone(walker.pos) : zoneAt(walker.pos.x, walker.pos.y, walker.pos.z)];
  if (z !== zone) { zone = z; ui.zone(z); if (z === ZONES.trial) needCourt(); }
  audio.music((room ? null : court?.music) ?? z.music);
  if (lines && lines.at.distanceToSquared(walker.pos) > 30) { lines = null; ui.talk(''); }
  // 站在兩支桿子中間時，選面對的那一支：偏離視線的東西當作遠一點（最多多算 .9 公尺）
  const near = (o, d) => ({ id: o.id, available: d <= o.range, distance: d + (room ? .45 * (1 - (lookAt.x * fwd.x + lookAt.z * fwd.z) / Math.max(d, .01)) : 0), range: o.range + 1, prompt: o.id, use: () => (o.use ? o.use() : o.to ? enterMaze(o.to) : speak(o)) });
  const flat = (o) => lookAt.set(...o.at).sub(walker.pos).setY(0).length();
  picks.update((room ? maze.things.filter((o) => maze.reach(o, walker.pos)).map((o) => near(o, flat(o))) : [
    ...[...THINGS.filter((o) => !o.needs || board), ...(court?.things ?? [])].map((o) => near(o, flat(o))),
    ...(folk?.list ?? []).filter((n) => n.text).map((n) => ({ id: n.id, distance: n.o.position.distanceTo(walker.pos), range: 2.6, prompt: n.id, use: () => speak(n, n.id) }))
  ]));
  const cur = lines ? null : picks.current, o = cur && ((room ? maze.things : [...THINGS, ...(court?.things ?? [])]).find((x) => x.id === cur.id) ?? folk?.list.find((x) => x.id === cur.id));
  ui.prompt(o ? { verb: cur.id, verbs: o.act ?? { zh: '交談', en: 'Talk to' }, names: o.name } : null);
}

function frame(now) {
  meter?.tick(now);
  const raw = last ? now - last : 16;
  last = now;
  if (document.hidden) return;
  const dt = Math.min(raw / 1000, .05);
  if (playing) dynres.sample(now, raw);
  clock += dt;
  gust += (Math.sin(clock * .37) * .5 + Math.sin(clock * .91 + 1.7) * .3 + Math.sin(clock * 2.3) * .2 - gust) * Math.min(1, dt * 2);
  wind = 6.5 + 2.5 * gust;                                          // environment.yaml：4–9 m/s
  const d = duel(), paused = !!(d || film()) && input.lost;                     // 有敵人時：滑鼠被放開、出現「點擊畫面繼續」時要真的停下來
  if (playing && !framed && !ui.modal && !falling && !paused) {
    simulate(dt);
    // 每秒不到 20 格時把差的時間補算回來，走路才不會變成慢動作；戰鬥中不補，讓玩家來得及反應
    if (!d && !film()) for (let more = Math.min(raw / 1000, .4) - dt; more > .004 && !falling && !ui.modal; more -= .05) simulate(Math.min(more, .05));
  } else input.idle();
  const at = framed || qa || !walker ? camera.position : walker.pos;
  if (framed || qa) camera.getWorldDirection(fwd);
  if (room && !framed && !qa) {
    world.uniforms.uTime.value += calm() ? dt * .35 : dt;
    if (!falling && !ui.modal && !paused) maze.update(dt, walker, camera, { on: true, third, yaw, pitch });
  } else {
    folk?.update(dt, at);
    board?.update(at);
    if (court) { const look = framed || qa || !playing; if (look || !(d || film()) || !(falling || ui.modal || paused)) court.update(dt, walker, at, camera, { live: !look && !room && !falling && !ui.modal, third, yaw, pitch, away: room }); } else if (seen && Math.hypot(at.x, at.z + 490) < 230) needCourt();
    const cut = film();
    if (cut) { camera.getWorldDirection(fwd); if (court.intro.cut) world.refresh(camera.position, fwd); }      // 過場換鏡頭：陰影與遠近層級跟著鏡頭，不跟著玩家
    world.update(calm() ? dt * .35 : dt, cut ? camera.position : at, fwd, wind / 6.5, third && playing && !framed && tier === 'high');
  }
  audio.wind(wind, zone?.shelter ?? 0, zone?.edge ?? .5);
  draw();
}
function draw() {
  renderer.info.reset();
  if (post) { post.zoom = room ? 0 : court?.zoom ?? 0; post.render(scene, camera); } else renderer.render(scene, camera);
}
function start() { last = 0; renderer.setAnimationLoop(frame); }

async function enter() {
  audio.start().catch((e) => console.warn('audio', e));
  let login = !calm() && !params.has('nologin');
  try { if (sessionStorage.getItem('floor-087:login')) login = false; sessionStorage.setItem('floor-087:login', '1'); } catch { /* 無法記錄時照常播放 */ }
  if (login) {
    try { await launchLinkStartLogin({ floorNumber: 87, floorTitle: ui.L({ zh: '銀蝕大地與摺鋼聖殿', en: 'Silver Erosion & The Folded Sanctum' }), floorSubtitle: ui.L({ zh: '第 87 層・場景展示（機制原型）', en: 'Floor 87 · Scene showcase (Prototype)' }), muted: prefs.mute }); } catch (e) { console.warn('login', e); }      // 登入動畫失敗不能擋住進場
  }
  ui.hideStart();
  start();
  play();
  setTimeout(() => { canvas.focus({ preventScroll: true }); if (!document.pointerLockElement) relock(); }, login ? 460 : 0);
}
function play() {
  if (playing) return;
  playing = true;
  dynres.reset(performance.now());
  setTimeout(() => ui.keysOff(), 16000);
  if (soft && !seen) setTimeout(() => ui.note('soft', 12000), 1500);
  if (!seen) { seen = true; loadLate(); }
}
async function loadLate() {
  // 進場後才下載的共用模型：轉移門、鎮民與佈告欄；失敗不影響場景本身
  try { await loadGate(outside, world.info.gate); if (!room) world.refresh(walker.pos, fwd); } catch (e) { console.warn('teleport gate', e); }
  const fine = !coarse && tier !== 'low';                           // 佈告欄與鐵匠面數高，手機與低畫質不下載
  folk = createFolk(outside, body, coarse, fine);
  try { await folk.load(); } catch (e) { console.warn('townsfolk', e); }
  if (!fine) return;
  const b = THINGS.find((o) => o.id === 'board');
  try { board = await loadBoard(outside, body, b.at, b.ry); if (!room) world.refresh(walker.pos, fwd); } catch (e) { console.warn('quest board', e); }
}

try {
  if (!renderer.capabilities.isWebGL2) throw new Error('WebGL2');
  const rules = fetch('../../shared/stats/stats-rules.json').then((r) => { if (!r.ok) throw new Error(`stats-rules ${r.status}`); return r.json(); });
  ui.progress(0);
  world = await createWorld({ renderer, scene, camera, tier, soft, mobile: coarse, onProgress: (p) => ui.progress(p * .92) });
  body = new World(world.colliderGeometry);
  world.walls.forEach((g) => body.add(g));
  walker = new Walker(body, await rules);
  walker.onJump = () => audio.jump(zone?.surface ?? 'stone');
  walker.onLand = (v) => { if (v > 1.8) { audio.land(zone?.surface ?? 'stone', v); if (!calm()) dipV -= Math.min(2.6, v * .22); } };
  const want = PLACES.find((p) => p.id === params.get('at')) ?? PLACES[0];
  const at = want.room || !progress.open(want.lock) ? PLACES.find((p) => p.id === 'door') : want;      // 迷宮內與還沒開放的地點，從門前開始
  walker.place(...at.at);
  yaw = at.yaw; pitch = at.pitch;
  resize();
  forward();
  camera.position.copy(walker.pos).y += eye;
  camera.rotation.set(pitch, yaw, 0);
  world.refresh(walker.pos, fwd);
  await precompile(scene);
  draw();
  ui.progress(1);                                                  // 開始畫面期間只畫這一格：畫布隱藏時瀏覽器不會等顯示卡，持續繪圖會塞爆內顯
  ui.ready(enter);
  // 供 scripts/demo_acceptance.py 固定視角截圖；進入此模式後鏡頭不再跟隨玩家
  window.__demo = {
    renderer, scene, camera, tier, walker, world, progress, enterMaze, get maze() { return maze; }, get court() { return court; }, get yaw() { return yaw; }, get pitch() { return pitch; }, input,
    look(y, p = 0) { yaw = y; pitch = p; },
    setView(v) {
      qa = true; playing = false;
      start();
      document.getElementById('start').hidden = true;
      document.body.classList.remove('loading');
      document.body.classList.add('framed');
      camera.position.set(...v.camera.position);
      if (v.camera.fov) camera.fov = v.camera.fov;
      camera.lookAt(...v.camera.target);
      camera.updateProjectionMatrix();
      camera.getWorldDirection(fwd);
      world.refresh(camera.position, fwd);
    },
  };
  const view = VIEWS.find((v) => v.id === params.get('view'));
  if (view) { ui.hideStart(); start(); frameView(view); }
} catch (e) {
  console.error(e);
  ui.error('fail');
}

addEventListener('pagehide', (e) => {
  if (e.persisted) return;
  renderer.setAnimationLoop(null);
  life.abort();
  meter?.dispose();
  folk?.dispose();
  avatar?.dispose();
  court?.dispose();
  audio.dispose();
  post?.dispose();
  maze?.dispose();
  world?.dispose();
  renderer.dispose();
}, { signal });
document.addEventListener('visibilitychange', () => { audio.suspend(document.hidden); last = 0; dynres.reset(performance.now()); }, { signal });
