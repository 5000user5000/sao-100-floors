// 第 33 層《鏽風荒漠與沉沙廢都》主程式。層主：@isc777。ai_assisted: true，human_reviewed: false。
// 共用模組：Link Start（S01）、主角 Avatar（S03）、天空（S04）、共用存檔（S06）、觸控 HUD（S08）、HP 公式（S16），一律引用不複製。
import { createVfx, createPost } from './vfx.js';
import * as THREE from 'three';
import { AincradClock } from '../../shared/sky/sky-core.js';
import { AincradSky, loadSkyData, loadPreset } from '../../shared/sky/sky-render.js';
import { loadKiritoAvatar } from '../../shared/avatar/kirito-rig.js';
import { launchLinkStartLogin } from '../../shared/link-start-login.js';
import { createActionBridge } from '../../shared/aincrad-hud/action-bridge.js';
import { createTouchHud } from '../../shared/aincrad-hud/hud.js';
import { openSave } from '../../shared/aincrad-save/save.js';
import { hpMax } from '../../shared/stats/stats-core.js';
import { buildWorld, height } from './world.js';
import { createWasp, createCrawler, createScorpion, createTownsfolk } from './creatures.js';
import { setDetail } from './sculpted.js';
import { createSound } from './sound.js';
import { LANG, tr, ZONES, SPAWN, TOWN, ARENA, NPCS, LINES, QUEST, MOBS, MOB_DEF, BOSS, inTown } from './data.js';

const $ = id => document.getElementById(id), L = (zh, en) => (LANG === 'en' ? en : zh), Q = new URLSearchParams(location.search);
const DEV = Q.get('dev') === '1', clamp = THREE.MathUtils.clamp, KEY = 'sao_floor033_save', PREF = 'sao_floor033_prefs';
document.documentElement.lang = LANG === 'en' ? 'en' : 'zh-Hant';
const read = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch { return { ...d }; } };
const write = (k, v) => { if (!DEV) try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 私密瀏覽：只留在記憶體 */ } };
const prefs = read(PREF, { quality: 'auto', volume: .6, reduce: false, hour: document.documentElement.dataset.hour || 'live' });
const save = DEV ? { step: 0, wasp: 0, crawler: 0, bells: [], antidote: 0, cleared: false } : read(KEY, { step: 0, wasp: 0, crawler: 0, bells: [], antidote: 0, cleared: false });
const persist = () => write(KEY, save);

// ── 渲染 ──
const touch = matchMedia('(pointer:coarse)').matches; if (touch) document.body.classList.add('touch');
const canvas = $('scene'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, .1, 1400);
const sun = new THREE.DirectionalLight(0xfff0d8, 3), hemi = new THREE.HemisphereLight(0xd8e4f0, 0xb98a5a, 1);
sun.castShadow = true; sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 1, far: 260 });
scene.add(sun, sun.target, hemi); scene.fog = new THREE.FogExp2(0xe0bd8c, .0032);
const TIERS = { high: [1.55, 2048, 'high'], medium: [1.25, 2048, 'medium'], low: [.85, 1024, 'mobile'] };
let sky = null; let autoTier = touch ? 'low' : 'medium', slowT = 0; const tier = () => (TIERS[prefs.quality] ? prefs.quality : autoTier);
/** 自動畫質：連續約 5 秒低於 30 幀就降為低畫質（關後製、減草與粒子） */
function watchSpeed(raw) { if (DEV || autoTier === 'low' || TIERS[prefs.quality] || document.hidden || raw > .5) return; slowT = raw > .034 ? slowT + raw : Math.max(0, slowT - raw * 2); if (slowT > 5) { autoTier = 'low'; applyQuality(); } }
function applyQuality() { vfx.setQuality(tier()); world.setQuality(tier()); const [dpr, sh, sq] = TIERS[tier()]; renderer.setPixelRatio(Math.min(devicePixelRatio, dpr)); if (sun.shadow.mapSize.x !== sh) { sun.shadow.mapSize.set(sh, sh); sun.shadow.map?.dispose(); sun.shadow.map = null; } sky?.setQuality(sq); resize(); }
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);

// ── 狀態 ──
const HP = hpMax(48), sound = createSound(), clock = new AincradClock(), world = buildWorld(scene);
const P = { pos: new THREE.Vector3(SPAWN.x, 0, SPAWN.z), yaw: Math.PI, hp: HP, speed: 0, phase: 0, air: 0, vy: 0, act: 0, busy: '', combo: 0, comboT: 0, inv: 0, parry: 0, dodge: 0, dir: new THREE.Vector3(), poison: 0, crystals: 3, dead: false, combat: 0, sprint: false };
const cam = { yaw: Math.PI, pitch: .2, dist: touch ? 7.2 : 6.2, shake: 0 }; cam.yaw = 0;
const input = { f: 0, b: 0, l: 0, r: 0, charge: 0 };
let running = false, paused = true, talking = null, T = 0, zone = null, lock = null, avatar = null, playerId = 'KIRITO', target = null, ended = false;
const mobs = [], npcs = [], fx = [];

const toast = (() => { let h; return s => { const e = $('toast'); e.textContent = s; e.classList.add('on'); clearTimeout(h); h = setTimeout(() => e.classList.remove('on'), 2600); }; })();
function label(cls = '') { const e = document.createElement('div'); e.className = cls; $('labels').append(e); return e; }
const proj = new THREE.Vector3();
function place(e, x, y, z, max = 60) { proj.set(x, y, z); const d = proj.distanceTo(camera.position); proj.project(camera); const on = proj.z < 1 && d < max && Math.abs(proj.x) < 1.1 && Math.abs(proj.y) < 1.1; e.style.display = on ? '' : 'none'; if (on) e.style.transform = `translate(${((proj.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - proj.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; return on; }
function damageText(x, y, z, text, cls = '') { const e = label('dmg ' + cls); e.textContent = text; fx.push({ t: 0, life: .9, step(k) { place(e, x, y + k * 1.3, z); e.style.opacity = 1 - k * k; }, end: () => e.remove() }); }
const vfx = createVfx(scene, { reduce: () => prefs.reduce }), post = createPost(renderer, { warm: [1.05, 1.01, .95], shade: [.97, .98, 1.05], bloom: .42 });
/** 沙塵；n 與 size 沿用舊呼叫的大小感 */
function puff(x, y, z, n = 8, size = .5, color) { vfx.dust(x, Math.max(y, height(x, z)), z, clamp(size * (.8 + n * .045), .2, 2.6), color ?? 0xe2b77c); }
/** 劍技弧光 */
function slashArc(heavy) { vfx.arc(P.pos, P.yaw, { heavy, combo: P.combo }); if (heavy) for (const a of [-.9, 0, .9]) { const x = P.pos.x + Math.sin(P.yaw + a) * 2.3, z = P.pos.z + Math.cos(P.yaw + a) * 2.3; vfx.dust(x, height(x, z), z, .4, 0xe2b77c); } }
/** 命中頓幀：整個戰場一起慢下來，不影響判定順序 */
let stopT = 0; const freeze = s => { stopT = Math.max(stopT, s); };
const from3 = (x, z) => { const d = Math.hypot(x - P.pos.x, z - P.pos.z) || 1; return { x: (x - P.pos.x) / d, y: .15, z: (z - P.pos.z) / d }; };
/** 地面預警圈：從外緣向內填滿，填滿時判定 */
function marker(x, z, r, sec, arc = Math.PI * 2, yaw = 0) { const o = vfx.marker(r, arc), u = o.material.uniforms, put = (x, z) => o.position.set(x, height(x, z) + .13, z); put(x, z); o.rotation.y = yaw; const f = { t: 0, life: sec, step(k) { u.uK.value = k; u.uTime.value = T; }, end() { scene.remove(o); o.geometry.dispose(); o.material.dispose(); }, aim(y) { o.rotation.y = y; }, move: put }; fx.push(f); return f; }

// ── 對話、任務 ──
const goals = [() => npcs[0].pos, () => nearestMob()?.pos, () => npcs[1].pos, () => world.bells.find(b => !b.rung), () => ARENA, () => npcs[0].pos, () => null];
function nearestMob() { const need = k => save[k] < 3; return mobs.filter(m => !m.dead && need(m.kind)).sort((a, b) => a.pos.distanceTo(P.pos) - b.pos.distanceTo(P.pos))[0]; }
function drawQuest() {
  $('q-title').textContent = L('主線《沉鐘與鏽尾》', 'Main: Bells and Rusttail');
  $('q-text').textContent = tr(QUEST[save.step]) + (save.step === 1 ? L(`：巨蜂 ${save.wasp}/3、巨蜈 ${save.crawler}/3`, `: wasps ${save.wasp}/3, crawlers ${save.crawler}/3`) : save.step === 3 ? ` ${save.bells.length}/3` : '');
  $('i-crystal').textContent = L('回復結晶 ', 'Crystal ') + P.crystals + (touch ? '' : ' [F]'); $('i-antidote').textContent = L('解毒劑 ', 'Antidote ') + save.antidote + (touch ? '' : ' [G]');
}
function advance(n) { save.step = n; persist(); drawQuest(); toast(L('任務更新：', 'Quest: ') + tr(QUEST[n])); sound.play('ui'); }
function talk(n) {
  let i = 0; const s = save.step;
  if (n.id === 'maren') { i = [0, 1, 2, 3, 4, 5, 5][s]; if (s === 0) advance(1); else if (s === 5) { advance(6); sound.play('win'); } }
  if (n.id === 'eli') { if (s < 2) i = 0; else if (s === 2) { i = 1; save.antidote = 3; advance(3); } else { i = 2; save.antidote = 3; P.crystals = 3; persist(); drawQuest(); } }
  talking = n; stopInput(); $('talk-name').textContent = `${tr(n.name)}・${tr(n.role)}`; $('talk-line').textContent = tr(LINES[n.id][i]); $('talk-ok').textContent = L('知道了', 'Got it'); $('talk').hidden = false; $('talk-ok').focus({ preventScroll: true }); n.turn = Math.atan2(P.pos.x - n.pos.x, P.pos.z - n.pos.z);
}
$('talk-ok').onclick = () => { talking = null; $('talk').hidden = true; canvas.focus({ preventScroll: true }); };
function interact() {
  if (talking || P.dead || !target) return false;
  if (target.kind === 'npc') talk(target.o);
  else { const b = target.o; b.ring(); sound.play('bell'); cam.shake = .25; if (!save.bells.includes(b.id)) { save.bells.push(b.id); persist(); } drawQuest(); if (save.bells.length === 3 && save.step === 3) advance(4); else toast(L(`${b.name.zh}的震動沿著沙地傳向北方`, `The ${b.name.en} shakes the sand to the north`)); }
  return true;
}
function findTarget() {
  target = null; let best = 3.4;
  for (const n of npcs) { const d = n.pos.distanceTo(P.pos); if (d < best) { best = d; target = { kind: 'npc', o: n, text: L('和 ', 'Talk to ') + tr(n.name) + L(' 交談', '') }; } }
  for (const b of world.bells) { const d = Math.hypot(b.x - P.pos.x, b.z - P.pos.z); if (d < best + .4 && !b.rung) { if (save.step !== 3) continue; best = d; target = { kind: 'bell', o: b, text: L('敲響', 'Ring the ') + tr(b.name) }; } }
  const on = !!target && !talking; $('prompt').hidden = !on || touch; if (on) $('prompt').textContent = `[E] ${target.text}`;
}

// ── 玩家動作 ──
const face = (x, z) => { P.yaw = Math.atan2(x - P.pos.x, z - P.pos.z); };
const foes = () => [...mobs.filter(m => !m.dead).map(m => ({ x: m.pos.x, z: m.pos.z, y: m.pos.y + 1.4, r: m.def.r, hit: m.hit, m })), ...(boss.active && !boss.under && !boss.dead ? [{ x: boss.pos.x, z: boss.pos.z, y: 3, r: 3.1, hit: boss.hit, m: boss }] : [])];
function autoAim() { const c = foes().filter(f => !lock || f.m === lock).map(f => ({ f, d: Math.hypot(f.x - P.pos.x, f.z - P.pos.z) - f.r })).sort((a, b) => a.d - b.d)[0]; if (c && c.d < 5.5) face(c.f.x, c.f.z); }
function canAct() { return running && !paused && !talking && !P.dead && P.act <= 0; }
function attack(heavy) {
  if (!canAct()) return false; if (inTown(P.pos.x, P.pos.z)) { toast(L('圈內不能傷人，也沒東西可砍', 'You are inside the safe zone')); return false; }
  autoAim(); if (!heavy) P.combo = P.comboT > 0 ? (P.combo + 1) % 3 : 0; const dur = heavy ? .95 : [.42, .42, .55][P.combo]; P.act = dur; P.busy = heavy ? 'skill' : 'slash'; P.comboT = dur + .4; P.combat = 5;
  avatar?.setForm('combat', { animate: false }); avatar?.playAction(heavy ? 'SkillHorizontal' : ['Slash1', 'Slash2', 'Slash3'][P.combo], { duration: dur, fadeIn: .05 });
  sound.play('swing'); const combo = P.combo;
  after(heavy ? .3 : .16, () => { if (P.dead) return; slashArc(heavy); const reach = heavy ? 4 : 3; let any = false; for (const f of foes()) { const dx = f.x - P.pos.x, dz = f.z - P.pos.z, d = Math.hypot(dx, dz), a = Math.abs(((Math.atan2(dx, dz) - P.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (d - f.r > reach || (a > (heavy ? 1.7 : 1.15) && d > f.r)) continue; any = true; const crit = Math.random() < .12, dmg = Math.round((heavy ? 1080 : [380, 400, 520][combo]) * (.92 + Math.random() * .16) * (crit ? 1.5 : 1)); f.hit(dmg, heavy || crit); } if (any) { sound.play(heavy ? 'heavy' : 'hit'); cam.shake = heavy ? .22 : .08; avatar?.triggerHitstop(heavy ? .11 : .05); freeze(heavy ? .085 : .045); } });
  return true;
}
/** 收招前 0.18 秒內的輸入先記著，一能動就出手 */
let buffered = null;
function press(f, a) { if (f(a)) return true; if (running && !paused && !talking && !P.dead && P.act > 0) buffered = { f, a, t: .18 }; return false; }
function parry() { if (!canAct()) return false; P.act = .55; P.busy = 'parry'; P.parry = .34; P.combat = 5; autoAim(); avatar?.setForm('combat', { animate: false }); avatar?.playAction('Parry', { duration: .5, loop: false }); return true; }
function jump() { if (!running || paused || talking || P.dead || P.air > 0 || P.act > 0 || P.dodge > 0) return false; P.vy = 6.4; P.air = .01; return true; }
function dodge() { if (!running || paused || talking || P.dead || P.busy === 'dodge' || (P.act > .2 && P.busy === 'skill')) return false; const m = moveDir(); P.dir.copy(m.lengthSq() ? m : new THREE.Vector3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw))); const back = !m.lengthSq(); if (!back) P.yaw = Math.atan2(P.dir.x, P.dir.z); P.act = .46; P.busy = 'dodge'; P.dodge = .36; P.inv = .32; avatar?.playAction(back ? 'DodgeBackstep' : 'DodgeRoll', { duration: .46, fadeIn: .04 }); puff(P.pos.x, P.pos.y + .1, P.pos.z, 5, .22); return true; }
function crystal() { if (!canAct() || P.crystals < 1 || P.hp >= HP) return false; P.crystals--; P.act = .7; P.busy = 'item'; avatar?.playAction('UseCrystal', { duration: .7 }); after(.45, () => { if (P.dead) return; P.hp = Math.min(HP, P.hp + HP * .5); sound.play('heal'); drawQuest(); }); drawQuest(); return true; }
function antidote() { if (!canAct() || save.antidote < 1 || P.poison <= 0) return false; save.antidote--; persist(); P.act = .7; P.busy = 'item'; avatar?.playAction('DrinkPotion', { duration: .7 }); after(.5, () => { P.poison = 0; sound.play('heal'); }); drawQuest(); return true; }
function toggleLock() { if (lock) { lock = null; return; } const c = foes().map(f => ({ f, d: Math.hypot(f.x - P.pos.x, f.z - P.pos.z) })).sort((a, b) => a.d - b.d)[0]; lock = c && c.d < 34 ? c.f.m : null; }
function after(sec, fn) { fx.push({ t: 0, life: sec, step() {}, end: fn }); }
/** 回傳 'parry' | 'dodge' | 'hit' */
function hurt(dmg, { from, canParry = true, poison = 0 } = {}) {
  if (P.dead || ended) return 'dodge'; if (P.inv > 0) return 'dodge';
  if (canParry && P.parry > 0) { sound.play('parry'); avatar?.playAction('ParryDeflect', { duration: .35 }); P.act = .1; P.inv = .5; cam.shake = .3; vfx.parry(P.pos.x + Math.sin(P.yaw), P.pos.y + 1.3, P.pos.z + Math.cos(P.yaw)); freeze(.12); damageText(P.pos.x, P.pos.y + 2.2, P.pos.z, L('彈反', 'PARRY'), 'big'); return 'parry'; }
  P.hp -= dmg; P.inv = .55; P.combat = 5; if (poison) P.poison = Math.max(P.poison, poison); sound.play('hurt'); cam.shake = .35; freeze(.05); vfx.hit(P.pos.x, P.pos.y + 1.2, P.pos.z, { dir: from ? from3(2 * P.pos.x - from.pos.x, 2 * P.pos.z - from.pos.z) : null }); $('hurt').style.opacity = .9; damageText(P.pos.x, P.pos.y + 2, P.pos.z, dmg, 'me'); if (from && P.busy !== 'skill') { P.act = .3; P.busy = 'stagger'; avatar?.playAction('HitStagger', { duration: .4 }); }
  if (P.hp <= 0) die(); return 'hit';
}
function die() { P.hp = 0; P.dead = true; lock = null; stopInput(); avatar?.playAction('LowHpKneel', { loop: true }); showOver(L('你倒下了', 'You have fallen'), L('試玩版會送你回轉移門，任務進度保留，Boss 會重新開始。', 'This demo returns you to the gate. Quest progress is kept; the boss resets.'), L('回到鏽風鎮', 'Return to Rustwind'), respawn); }
function respawn() { P.dead = false; P.air = 0; P.hp = HP; P.poison = 0; P.crystals = 3; P.act = 0; P.busy = ''; P.pos.set(SPAWN.x, 0, SPAWN.z); P.yaw = Math.PI; cam.yaw = 0; cam.pitch = .2; avatar?.setForm('relaxed', { animate: false }); avatar?.playAction('Idle', { duration: .1, loop: false }); boss.reset(); drawQuest(); }
function showOver(h, p, b, fn) { $('over-title').textContent = h; $('over-text').textContent = p; $('over-ok').textContent = b; $('over').hidden = false; $('over-ok').onclick = () => { $('over').hidden = true; fn?.(); canvas.focus({ preventScroll: true }); }; setTimeout(() => $('over-ok').focus({ preventScroll: true }), 60); }

// ── 野怪 ──
function spawnMob(s) {
  const def = MOB_DEF[s.kind], c = s.kind === 'wasp' ? createWasp() : createCrawler(), e = label(); e.innerHTML = '<span></span><div class="hpb"><i></i></div>'; e.firstChild.textContent = `${tr(def.name)} Lv.${def.lv}`; scene.add(c.group);
  const m = { kind: s.kind, def, c, e, home: s, pos: new THREE.Vector3(s.x, 0, s.z), yaw: Math.random() * 6, hp: def.hp, state: 'idle', t: Math.random() * 3, clock: Math.random() * 9, tell: 0, strike: 0, dead: false, fall: 0, speed: 0, aggro: false,
    hit(d, big) { if (m.dead) return; m.hp -= d; m.aggro = true; damageText(m.pos.x, m.pos.y + 2.2, m.pos.z, d, big ? 'big' : ''); { const q = from3(m.pos.x, m.pos.z); vfx.hit(m.pos.x - q.x * m.def.r * .6, m.pos.y + 1.2, m.pos.z - q.z * m.def.r * .6, { heavy: big, dir: q, blood: 0x8a6a1e }); } if (big && m.state === 'tell') { m.state = 'rest'; m.t = .9; } if (m.hp <= 0) kill(m); } };
  mobs.push(m); return m;
}
function kill(m) { m.dead = true; m.t = 0; if (lock === m) lock = null; if (save.step === 1) { save[m.kind] = Math.min(3, save[m.kind] + 1); persist(); drawQuest(); if (save.wasp >= 3 && save.crawler >= 3) advance(2); } }
function updateMob(m, dt) {
  m.clock += dt; m.t -= dt; const { def } = m, dx = P.pos.x - m.pos.x, dz = P.pos.z - m.pos.z, d = Math.hypot(dx, dz), far = d > 95;
  setDetail(m.c, d > (tier() === 'low' ? 8 : 18) + (m.c.far ? -1.5 : 0));   m.c.group.visible = !far; if (far && !m.dead) { m.e.style.display = 'none'; return; }
  if (m.dead) { m.fall = Math.min(1, m.fall + dt * 2.6); m.c.pose(m.clock, { dead: m.fall }); m.e.style.display = 'none'; if (m.t < -1.4) m.c.group.scale.multiplyScalar(Math.max(0, 1 - dt * 4)); if (m.t < -2.4) { m.c.group.visible = false; if (m.t < -38 && d > 30) { m.dead = false; m.fall = 0; m.hp = def.hp; m.aggro = false; m.state = 'idle'; m.c.group.scale.setScalar(m.kind === 'wasp' ? 1.25 : 1.2); m.pos.set(m.home.x, 0, m.home.z); } } return; }
  const safe = P.dead || inTown(P.pos.x, P.pos.z) || Math.hypot(m.pos.x - m.home.x, m.pos.z - m.home.z) > 42 || boss.active; if (safe) m.aggro = false; else if (d < 15) m.aggro = true;
  const turn = (a, k) => { m.yaw += (((a - m.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * k); }; let go = 0;
  if (m.state === 'idle') { if (m.aggro) { turn(Math.atan2(dx, dz), 6); if (d > def.range * .8) go = def.speed; else if (m.t <= 0) { m.state = 'tell'; m.t = def.tell; } } else { const hx = m.home.x + Math.sin(m.clock * .21) * 7 - m.pos.x, hz = m.home.z + Math.cos(m.clock * .17) * 7 - m.pos.z; if (Math.hypot(hx, hz) > 1) { turn(Math.atan2(hx, hz), 2); go = def.speed * .35; } } }
  else if (m.state === 'tell') { m.tell = 1 - Math.max(0, m.t) / def.tell; if (m.tell < .75) turn(Math.atan2(dx, dz), 5); if (m.t <= 0) { m.state = 'strike'; m.t = .32; m.did = false; sound.play('swing'); } }
  else if (m.state === 'strike') { m.tell = 0; m.strike = Math.sin((1 - Math.max(0, m.t) / .32) * Math.PI); go = m.kind === 'wasp' ? 17 : 7; if (!m.did && d < def.hitR) { m.did = true; const r = hurt(def.dmg, { from: m }); if (r === 'parry') { m.state = 'rest'; m.t = 2; m.hit(420, true); } } if (m.t <= 0 && m.state === 'strike') { m.state = 'rest'; m.t = 1.1 + Math.random() * .7; } }
  else { m.tell *= .85; m.strike *= .8; if (m.t <= 0) { m.state = 'idle'; m.t = .3; } }
  m.pos.x += Math.sin(m.yaw) * go * dt; m.pos.z += Math.cos(m.yaw) * go * dt; world.collide(m.pos, def.r * .8); m.pos.y = height(m.pos.x, m.pos.z); m.speed += (go / def.speed - m.speed) * Math.min(1, dt * 6);
  m.c.group.position.copy(m.pos); m.c.group.rotation.y = m.yaw; m.c.pose(m.clock, { tell: m.tell, strike: m.strike, speed: m.speed }); m.e.lastChild.firstChild.style.width = m.hp / def.hp * 100 + '%'; place(m.e, m.pos.x, m.pos.y + m.c.height + .5, m.pos.z, 30);
}

// ── 守層 Boss：鏽尾毒蠍 ──
const boss = (() => {
  const c = createScorpion(); scene.add(c.group); const s = c.state, home = new THREE.Vector3(ARENA.x, 0, ARENA.z - 8);
  const b = { c, pos: home.clone(), yaw: 0, hp: BOSS.hp, active: false, dead: false, under: false, sink: 0, mode: 'sleep', t: 0, phase: 1, fall: 0, last: '', moving: 0, aim: new THREE.Vector3(), mark: null };
  const setMode = (m, t = 0) => { b.mode = m; b.t = t; };
  b.hit = (d, big) => { if (b.dead || !b.active) return; const stuck = b.mode === 'stuck'; d = Math.round(d * (stuck ? 1.8 : 1)); b.hp = Math.max(0, b.hp - d); const a = Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z); damageText(b.pos.x + Math.sin(a) * 2.6, 2.8, b.pos.z + Math.cos(a) * 2.6, d, big || stuck ? 'big' : ''); vfx.hit(b.pos.x + Math.sin(a) * 2.6, 1.7, b.pos.z + Math.cos(a) * 2.6, { heavy: big, dir: { x: -Math.sin(a), y: .15, z: -Math.cos(a) }, blood: 0x4a3a1a, spark: 0xffd9a0 }); bars(); const ph = b.hp / BOSS.hp <= .25 ? 3 : b.hp / BOSS.hp <= .6 ? 2 : 1; if (ph > b.phase) { b.phase = ph; b.queue = ph === 2 ? 'burrow' : 'rage'; world.storm.target = ph === 3 ? 1 : .35; toast(ph === 2 ? L('牠鑽進沙裡了。看隆起的沙線，別站在原地', 'It dives under. Watch the moving mound') : L('沙暴起來了，看尾尖的黃光', 'Sandstorm. Follow the glow of its tail')); bars(); } if (b.hp <= 0) win(); };
  function bars() { const per = BOSS.hp / BOSS.bars; [...$('boss-bars').children].forEach((e, i) => { e.firstChild.style.width = clamp((b.hp - per * i) / per, 0, 1) * 100 + '%'; }); $('boss-phase').textContent = L(`第 ${b.phase} 階段`, `Phase ${b.phase}`); }
  $('boss-bars').innerHTML = '<div><i></i></div>'.repeat(BOSS.bars); $('boss-name').textContent = tr(BOSS.name);
  b.reset = () => { b.mark && (b.mark.t = b.mark.life); b.mark = null; Object.assign(b, { hp: BOSS.hp, active: false, dead: false, under: false, sink: 0, phase: 1, fall: 0, queue: null, yaw: 0 }); setMode('sleep'); b.pos.copy(home); Object.assign(s, { sweep: 0, slam: 0, strike: 0, coil: 0, tailTo: null, mode: '' }); c.resetFeet(); $('boss').hidden = true; world.storm.target = 0; bars(); };
  function win() { freeze(.16); b.dead = true; ended = true; lock = null; b.mark && (b.mark.t = b.mark.life); s.tailTo = null; s.strike = s.coil = 0; world.storm.target = 0; sound.play('win'); cam.shake = .6; save.cleared = true; if (save.step === 4) save.step = 5; persist(); drawQuest(); recordClear();
    after(3.4, () => { $('boss').hidden = true; showOver('Congratulations!!', L(`鏽尾毒蠍倒下，沙暴停了。Last Attack 獎勵：${BOSS.la.zh}。回鏽風鎮向瑪倫回報吧。`, `The Rusttail has fallen. Last Attack bonus: ${BOSS.la.en}. Report back to Maren.`), L('繼續', 'Continue'), () => { ended = false; b.active = false; }); }); }
  const local = (r, a = 0) => [b.pos.x + Math.sin(b.yaw + a) * r, b.pos.z + Math.cos(b.yaw + a) * r];
  const inCircle = (x, z, r) => Math.hypot(P.pos.x - x, P.pos.z - z) < r + .35;
  function choose(d) { const pool = b.phase >= 2 ? ['sweep', 'slam', 'sting', 'sting', 'burrow'] : ['sweep', 'slam', 'sting']; if (b.phase === 3) pool.push('rain', 'rain'); if (d > 9) pool.push('sting', 'sting'); if (b.queue) { const q = b.queue; b.queue = null; return q === 'burrow' ? 'burrow' : 'rain'; } let a; do a = pool[Math.floor(Math.random() * pool.length)]; while (a === b.last && Math.random() < .75); return a; }
  function begin(a) { const k = b.phase === 3 ? .82 : 1; b.last = a; s.mode = a; s.coil = 0; s.clawSide = Math.random() < .5 ? -1 : 1; if (a === 'sweep') { b.mark = marker(b.pos.x, b.pos.z, 8.6, .95 * k, 2.3, b.yaw); setMode('tell', .95 * k); } if (a === 'slam') { b.aim.set(...((q) => [q[0], 0, q[1]])(local(6.3, s.clawSide * .12))); b.mark = marker(b.aim.x, b.aim.z, 3.3, 1 * k); setMode('tell', 1 * k); } if (a === 'sting') { b.aim.copy(P.pos); b.mark = marker(b.aim.x, b.aim.z, 2.1, 1.2 * k); setMode('tell', 1.2 * k); } if (a === 'rain') { setMode('tell', .7); } if (a === 'burrow') { setMode('dive', 1.1); sound.play('rumble'); cam.shake = .3; } b.dur = b.t; }
  function strike() { const a = s.mode; setMode('strike', a === 'sweep' ? .38 : .26); b.dur = b.t; sound.play('swing');
    if (a === 'sweep') { for (let i = 0; i < 9; i++) after(i * .028, () => { if (b.dead) return; const [x, z] = local(6.4 + Math.random() * 1.6, s.clawSide * (i / 8 - .5) * 2.2); vfx.dust(x, .1, z, .75); }); const dx = P.pos.x - b.pos.x, dz = P.pos.z - b.pos.z, off = Math.abs(((Math.atan2(dx, dz) - b.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (Math.hypot(dx, dz) < 8.8 && off < 1.2 && hurt(1050, { from: b }) === 'parry') { setMode('stuck', 1.4); } }
    if (a === 'slam') after(.12, () => { if (b.dead || !b.active) return; vfx.dust(b.aim.x, .1, b.aim.z, 1.7); vfx.slam(b.aim.x, height(b.aim.x, b.aim.z), b.aim.z, 5); vfx.chips(b.aim.x, .3, b.aim.z, 24, 0x9a7048, 1.4); freeze(.05); sound.play('heavy'); cam.shake = .4; if (inCircle(b.aim.x, b.aim.z, 3.3)) hurt(1400, { from: b, canParry: false }); });
    if (a === 'sting') { s.tailTo = b.aim.clone(); s.tailTo.y = height(b.aim.x, b.aim.z); after(.13, () => { if (b.dead || !b.active) return; vfx.dust(b.aim.x, .1, b.aim.z, 1.1, 0xe2b77c, 1.6); vfx.chips(b.aim.x, .3, b.aim.z, 22, 0x9a7048, 1.2); vfx.slam(b.aim.x, height(b.aim.x, b.aim.z), b.aim.z, 3); sound.play('heavy'); cam.shake = .3; let r = 'dodge'; if (inCircle(b.aim.x, b.aim.z, 2)) r = hurt(1500, { from: b, poison: 12 }); setMode('stuck', r === 'parry' ? 4.2 : r === 'hit' ? .7 : 2.2); if (r !== 'hit') toast(r === 'parry' ? L('尾巴卡死了，全力輸出', 'The tail is jammed. Go all in') : L('尾巴扎進地裡了，趁現在', 'Its tail is stuck. Now')); }); }
    if (a === 'rain') { for (let i = 0; i < 5; i++) after(i * .22, () => { if (b.dead || !b.active) return; const l = i ? 2 + Math.random() * 4 : 0, q = Math.random() * 6.28, x = P.pos.x + Math.cos(q) * l, z = P.pos.z + Math.sin(q) * l; marker(x, z, 2, .95); after(.95, () => { if (b.dead || !b.active) return; venom(x, z); if (inCircle(x, z, 2)) hurt(620, { canParry: false, poison: 8 }); }); }); } }
  b.update = (dt, t) => {
    const dx = P.pos.x - b.pos.x, dz = P.pos.z - b.pos.z, d = Math.hypot(dx, dz), near = Math.hypot(P.pos.x - ARENA.x, P.pos.z - ARENA.z); c.group.visible = near < 150 && (!save.cleared || b.active || b.dead);
    if (!c.group.visible) return; const want = Math.atan2(dx, dz), turn = k => { const o = ((want - b.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; b.yaw += clamp(o, -k * dt, k * dt); return Math.abs(o); }; let go = 0;
    if (!b.active && !b.dead && b.mode === 'sleep') { b.sink = 1; if (near < 26 && save.step >= 4 && !save.cleared && !P.dead) { b.active = true; lock = b; $('boss').hidden = false; bars(); setMode('rise', 2); sound.play('rumble'); cam.shake = .7; for (let i = 0; i < 4; i++) after(i * .25, () => puff(b.pos.x + (Math.random() - .5) * 5, .3, b.pos.z + (Math.random() - .5) * 5, 12, 1.1)); } }
    b.t -= dt; const k = 1 - Math.max(0, b.t) / (b.dur || 1);
    if (b.dead) { b.fall = Math.min(1, b.fall + dt * .8); }
    else if (b.active) switch (b.mode) {
      case 'rise': b.sink = Math.max(0, b.t / 2); turn(1.5); if (b.t <= 0) setMode('walk', .4); break;
      case 'walk': { const off = turn(b.phase === 3 ? 2.1 : 1.6); if (d > 7.2 && off < 1) go = b.phase === 3 ? 6.2 : 4.6; if (b.t <= 0 && off < .5 && (d < 9.5 || b.t < -2.2)) begin(choose(d)); break; }
      case 'tell': s.coil = Math.min(1, k * 1.5); if (s.mode === 'sting' && k < .68) { turn(1.8); b.aim.copy(P.pos); const ad = Math.hypot(b.aim.x - b.pos.x, b.aim.z - b.pos.z), m = clamp(ad, 3.4, 12.5) / (ad || 1); b.aim.set(b.pos.x + (b.aim.x - b.pos.x) * m, 0, b.pos.z + (b.aim.z - b.pos.z) * m); b.mark?.move(b.aim.x, b.aim.z); } if (b.t <= 0) strike(); break;
      case 'strike': s.coil *= .8; if (s.mode === 'sweep') s.sweep = Math.min(1, k * 1.2); if (s.mode === 'slam') s.slam = Math.min(1, k * 1.6); if (s.mode === 'sting') s.strike = Math.min(1, k * 2.4); if (b.t <= 0 && s.mode !== 'sting') setMode('rest', s.mode === 'rain' ? 1.6 : 1.15); break;
      case 'stuck': s.coil = 0; if (s.mode === 'sting') s.strike = 1; else s.sweep *= .9; if (b.t <= 0) setMode('rest', .5); break;
      case 'rest': s.sweep *= .86; s.slam *= .86; s.strike *= .84; s.coil *= .8; if (s.strike < .05) s.tailTo = null; if (b.t <= 0) { s.sweep = s.slam = s.strike = 0; s.tailTo = null; s.mode = ''; setMode('walk', b.phase === 3 ? .25 : .6); } break;
      case 'dive': b.sink = k; b.under = k > .5; if (Math.random() < dt * 9) puff(b.pos.x + (Math.random() - .5) * 5, .2, b.pos.z + (Math.random() - .5) * 5, 8, 1); if (b.t <= 0) { setMode('tunnel', 2.8); b.dur = 2.8; } break;
      case 'tunnel': b.sink = 1; turn(6); if (d > .6) { b.pos.x += dx / d * 7.4 * dt; b.pos.z += dz / d * 7.4 * dt; } if (Math.random() < dt * 9) { puff(b.pos.x, .1, b.pos.z, 7, .85); vfx.chips(b.pos.x, .3, b.pos.z, 8, 0xa87c50, 1); } cam.shake = Math.max(cam.shake, .07); if (b.t <= 0) { b.mark = marker(b.pos.x, b.pos.z, 5, .95); setMode('burst', .95); b.dur = .95; sound.play('rumble'); } break;
      case 'burst': if (b.t <= 0) { b.under = false; if (inCircle(b.pos.x, b.pos.z, 5)) hurt(1700, { from: b, canParry: false }); vfx.dust(b.pos.x, .2, b.pos.z, 3.2, 0xe2b77c, 2.2); for (let i = 0; i < 6; i++) vfx.dust(b.pos.x + Math.sin(i * 1.05) * 3.6, .1, b.pos.z + Math.cos(i * 1.05) * 3.6, 1.3, 0xc99a5e, 1.3); vfx.chips(b.pos.x, .5, b.pos.z, 60, 0x8a6442, 2.2); vfx.slam(b.pos.x, height(b.pos.x, b.pos.z), b.pos.z, 8); freeze(.05); sound.play('heavy'); cam.shake = .8; c.resetFeet(); setMode('emerge', .5); b.dur = .5; } break;
      case 'emerge': b.sink = Math.max(0, 1 - k * 1.3); if (b.t <= 0) { b.sink = 0; s.mode = ''; setMode('rest', 1.5); } break;
    }
    b.pos.x += Math.sin(b.yaw) * go * dt; b.pos.z += Math.cos(b.yaw) * go * dt; const ax = b.pos.x - ARENA.x, az = b.pos.z - ARENA.z, ad = Math.hypot(ax, az), lim = ARENA.r - 7; if (ad > lim) { b.pos.x = ARENA.x + ax / ad * lim; b.pos.z = ARENA.z + az / ad * lim; }
    c.group.position.set(b.pos.x, height(b.pos.x, b.pos.z) - b.sink * 9.6, b.pos.z); c.group.rotation.y = b.yaw; c.pose(dt, t, height, { dead: b.fall, sink: b.sink, moving: go });
    if (!b.dead && b.active && !b.under && b.sink < .3) { const m = 2.5; const ex = P.pos.x - b.pos.x, ez = P.pos.z - b.pos.z, e = Math.hypot(ex, ez); if (e < m && e > .01) { P.pos.x = b.pos.x + ex / e * m; P.pos.z = b.pos.z + ez / e * m; } }
    if (b.active && !b.dead && (P.dead ? false : near > ARENA.r + 9)) { b.reset(); toast(L('你離開鬥場，毒蠍鑽回沙裡', 'You left the arena. The scorpion sinks back into the sand')); }
  };
  b.bars = bars; bars(); return b;
})();

// 正常擊破才寫入共用存檔；?dev=1 或存檔狀態不明時只留在本層。
async function recordClear() {
  if (DEV) return;
  try { const store = openSave({ floor: 33 }), st = await store.load(); if (st.status === 'ok' || st.status === 'empty') await store.patch(w => { w.enterFloor(); w.setFlag('flag_f033_rusttail_defeated', true); w.clearBoss(); w.addLastAttackBonus(BOSS.la.id); if (!w.count(BOSS.la.id)) w.addItem(BOSS.la.id, 1, { category: 'material', name_zh: BOSS.la.zh, name_en: BOSS.la.en }); }); store.close(); } catch (e) { console.warn('[floor-033] 共用存檔未寫入', e); }
}

// ── 輸入 ──
function moveDir() { const x = input.r - input.l, z = input.b - input.f, v = new THREE.Vector3(); if (!x && !z) return v; const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw); return v.set(x * c + z * s, 0, -x * s + z * c).normalize(); }
function stopInput() { input.f = input.b = input.l = input.r = 0; input.charge = 0; P.sprint = false; }
const typing = e => e.isComposing || e.target.closest?.('input,select,textarea,[contenteditable]');
const DIR = { KeyW: 'f', KeyS: 'b', KeyA: 'l', KeyD: 'r' };
addEventListener('keydown', e => {
  if (!running || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape') { if ($('menu').open) return; e.preventDefault(); openMenu(); return; }
  if (paused || talking) return; if (e.target.closest?.('button') && ['Space', 'Enter', 'Tab'].includes(e.code)) return;
  if (DIR[e.code]) { input[DIR[e.code]] = 1; e.preventDefault(); return; }
  if (e.code === 'ShiftLeft') { P.sprint = true; return; } if (e.repeat) return;
  const f = { Space: dodge, KeyE: interact, KeyF: crystal, KeyG: antidote, KeyC: jump, Tab: toggleLock }[e.code]; if (f) { e.preventDefault(); press(f); }
});
addEventListener('keyup', e => { if (DIR[e.code]) input[DIR[e.code]] = 0; if (e.code === 'ShiftLeft') P.sprint = false; });
addEventListener('blur', stopInput); document.addEventListener('visibilitychange', () => document.hidden && stopInput());
let drag = null; const look = (dx, dy) => { cam.yaw -= dx * .0052; cam.pitch = clamp(cam.pitch + dy * .0036, -.25, 1.1); };
canvas.addEventListener('contextmenu', e => e.preventDefault());
if (!touch) {
  canvas.addEventListener('pointerdown', e => { canvas.focus({ preventScroll: true }); if (e.button === 2) { press(parry); return; } if (e.button) return; drag = { x: e.clientX, y: e.clientY, moved: 0, t: performance.now() }; input.charge = 1; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag || paused) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.hypot(dx, dy); drag.x = e.clientX; drag.y = e.clientY; if (drag.moved > 7) { input.charge = 0; look(dx, dy); } });
  canvas.addEventListener('pointerup', e => { if (!drag || e.button) return; const d = drag; drag = null; input.charge = 0; if (d.moved <= 7) press(attack, performance.now() - d.t > 380); }); canvas.addEventListener('pointercancel', () => { drag = null; input.charge = 0; });
  canvas.addEventListener('wheel', e => { cam.dist = clamp(cam.dist + e.deltaY * .006, 3.2, 13); e.preventDefault(); }, { passive: false });
}
let hud = null;
function mountTouch() {
  if (!touch) return; const mv = { 'move.forward': 'f', 'move.back': 'b', 'move.left': 'l', 'move.right': 'r' }, ok = v => (v ? 'accepted' : 'rejected');
  const bridge = createActionBridge({ dispatch(e) {
    if (e.id === 'ui.back') { openMenu(); return 'accepted'; } if (mv[e.id]) { if (e.phase === 'start' && (paused || talking)) return 'rejected'; input[mv[e.id]] = e.phase === 'start' ? 1 : 0; return 'accepted'; }
    if (paused || talking) return 'rejected'; if (e.id === 'camera.look') { look(e.dx * 1.3, e.dy * 1.3); return 'accepted'; } if (e.id === 'world.interact') return ok(interact());
    if (e.id === 'move.jump') return e.phase === 'start' ? ok(jump()) : 'accepted'; if (e.id === 'move.sprint') { if (e.phase === 'tap') return ok(dodge()); P.sprint = e.phase === 'hold'; return 'accepted'; } if (e.id === 'combat.attack') return ok(attack(false)); if (e.id === 'combat.skill') return ok(attack(true)); if (e.id === 'combat.burst') return ok(parry());
    if (e.id === 'item.crystal') return ok(crystal()); if (e.id === 'item.antidote') return ok(antidote()); return 'unsupported'; }, reset: stopInput });
  hud = createTouchHud({ bridge }); hud.setSkills([{ id: 'horizontal', label: ['劍技', 'Skill'] }, { id: 'parry', label: ['彈反', 'Parry'] }]); hud.setWheel([{ dir: 'up', id: 'item.crystal', label: ['結晶', 'Crystal'] }, { dir: 'right', id: 'item.antidote', label: ['解毒', 'Antidote'] }]);
}

// ── 選單 ──
$('menu-btn').textContent = L('選單', 'Menu'); $('menu-btn').onclick = () => openMenu();
function applyHour() { if (prefs.hour === 'live') clock.sync(); else clock.setHours(+prefs.hour); }
function openMenu() {
  if ($('menu').open) return; paused = true; stopInput(); const m = $('menu'), opt = (v, l, c) => `<option value="${v}" ${String(c) === v ? 'selected' : ''}>${l}</option>`;
  m.innerHTML = `<h2>${L('選單', 'Menu')}</h2>
<label>${L('畫質', 'Quality')}<select data-k="quality">${opt('auto', L('自動', 'Auto'), prefs.quality)}${opt('high', L('精細', 'High'), prefs.quality)}${opt('medium', L('均衡', 'Balanced'), prefs.quality)}${opt('low', L('流暢', 'Fast'), prefs.quality)}</select></label>
<label>${L('音量', 'Volume')}<input data-k="volume" type="range" min="0" max="1" step=".05" value="${prefs.volume}"></label>
<label>${L('塔鐘', 'Tower clock')}<select data-k="hour">${opt('live', L('與現實同步', 'Real time (JST)'), prefs.hour)}${opt('9.5', L('上午', 'Morning'), prefs.hour)}${opt('12.5', L('正午', 'Noon'), prefs.hour)}${opt('16', L('傍晚', 'Dusk'), prefs.hour)}${opt('21', L('夜晚', 'Night'), prefs.hour)}</select></label>
<label>${L('減少閃爍與鏡頭震動', 'Reduce flicker and camera shake')}<input data-k="reduce" type="checkbox" ${prefs.reduce ? 'checked' : ''}></label>
<dl>${(touch ? [[L('左側拖曳', 'Left side'), L('移動', 'Move')], [L('右側拖曳', 'Right side'), L('視角', 'Look')], [L('輪盤', 'Wheel'), L('上：回復結晶，右：解毒劑', 'Up: crystal, right: antidote')]] : [['WASD／Shift', L('移動／疾跑', 'Move / sprint')], [L('滑鼠拖曳／滾輪', 'Drag / wheel'), L('視角／遠近', 'Look / zoom')], [L('左鍵', 'Left click'), L('斬擊，按住 0.4 秒放開是劍技', 'Slash. Hold 0.4 s and release for a sword skill')], [L('右鍵', 'Right click'), L('彈反', 'Parry')], ['Space／C', L('閃避／跳躍', 'Dodge / jump')], ['Tab', L('鎖定', 'Lock on')], ['E／F／G', L('互動／回復結晶／解毒劑', 'Interact / crystal / antidote')]]).map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}</dl>
<div class="row"><button data-a="close" type="button">${L('繼續遊玩', 'Resume')}</button><button data-a="gate" type="button">${L('回轉移門', 'Return to gate')}</button><button data-a="reset" type="button">${L('重來本層', 'Restart floor')}</button><a href="../../">${L('觀測塔首頁', 'Tower home')}</a></div>`;
  m.showModal();
}
$('menu').addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; prefs[k] = k === 'reduce' ? e.target.checked : k === 'volume' ? +e.target.value : e.target.value; write(PREF, prefs); if (k === 'quality') applyQuality(); if (k === 'volume') sound.setVolume(prefs.volume); if (k === 'hour') applyHour(); if (k === 'reduce') sky?.setReduceFlicker(prefs.reduce ? true : 'auto'); });
$('menu').addEventListener('click', e => { const a = e.target.dataset.a; if (!a) return; if (a === 'gate') respawn(); if (a === 'reset') { if (e.target.dataset.sure !== '1') { e.target.dataset.sure = '1'; e.target.textContent = L('再按一次，清除本層任務', 'Press again to clear this floor'); return; } Object.assign(save, { step: 0, wasp: 0, crawler: 0, bells: [], antidote: 0, cleared: false }); persist(); world.bells.forEach(b => b.reset()); respawn(); } $('menu').close(); });
$('menu').addEventListener('close', () => { paused = false; canvas.focus({ preventScroll: true }); });

// ── 小地圖 ──
const mapBase = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), k = 512 / 560, X = v => (v + 280) * k; g.fillStyle = '#d9b27a'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#c69a66'; g.fillRect(X(-92), X(-172), 184 * k, 112 * k); g.fillStyle = '#eeddb8'; g.beginPath(); g.ellipse(X(TOWN.x), X(TOWN.z), TOWN.rx * k, TOWN.rz * k, 0, 0, 7); g.fill(); g.strokeStyle = '#7d4a2c'; g.lineWidth = 4; g.beginPath(); g.arc(X(ARENA.x), X(ARENA.z), ARENA.r * k, 0, 7); g.stroke(); g.fillStyle = '#8a5a3a'; for (const s of world.solids) { g.beginPath(); if (s.r) { if (s.r > 1.5) g.arc(X(s.x), X(s.z), s.r * k, 0, 7); } else g.rect(X(s.x - s.hx), X(s.z - s.hz), s.hx * 2 * k, s.hz * 2 * k); g.fill(); } return c; })();
let mapT = 0;
function drawMap(dt) { if ((mapT -= dt) > 0) return; mapT = .1; const c = $('map'), g = c.getContext('2d'), W = c.width, k = 512 / 560, z = 2.3; g.save(); g.clearRect(0, 0, W, W); g.fillStyle = '#c39a68'; g.fillRect(0, 0, W, W); g.translate(W / 2, W / 2); g.scale(z, z); g.drawImage(mapBase, -(P.pos.x + 280) * k, -(P.pos.z + 280) * k); const dot = (x, y, col, r, clampR) => { let dx = (x - P.pos.x) * k, dy = (y - P.pos.z) * k; const d = Math.hypot(dx, dy), m = W / 2 / z - 5; if (d > m) { if (!clampR) return; dx *= m / d; dy *= m / d; } g.fillStyle = col; g.beginPath(); g.arc(dx, dy, r, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = .8; g.stroke(); };
  for (const m of mobs) if (!m.dead) dot(m.pos.x, m.pos.z, '#c0301c', 2); for (const n of npcs) dot(n.pos.x, n.pos.z, '#2f7a55', 2.2); const q = goals[save.step]?.(); if (q) dot(q.x, q.z, '#ffce3a', 3.6, true); g.rotate(-P.yaw + Math.PI); g.fillStyle = '#1d5f9c'; g.beginPath(); g.moveTo(0, -5.5); g.lineTo(3.8, 4.5); g.lineTo(-3.8, 4.5); g.fill(); g.restore(); }

// ── 主迴圈 ──
const v = new THREE.Vector3(), look3 = new THREE.Vector3(); let bannerT = 0, night = 0;
function updatePlayer(dt) {
  for (const k of ['act', 'inv', 'parry', 'comboT', 'combat', 'dodge']) P[k] = Math.max(0, P[k] - dt); if (P.act <= 0) P.busy = ''; if (buffered && (buffered.t -= dt) < 0) buffered = null; if (buffered && P.act <= 0) { const q = buffered; buffered = null; q.f(q.a); }
  const m = P.dead || talking ? v.set(0, 0, 0) : moveDir(), moving = m.lengthSq() > 0, sp = P.dodge > 0 ? 11 : P.act > 0 ? (P.busy === 'slash' ? 1.6 : 0) : moving ? (P.sprint ? 9.4 : 5.2) : 0;
  if (P.dodge > 0) P.pos.addScaledVector(P.dir, sp * dt); else if (moving && sp) { const a = Math.atan2(m.x, m.z); if (P.act <= 0) P.yaw += (((a - P.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 13); P.pos.addScaledVector(m, sp * dt); }
  world.collide(P.pos, .42); P.pos.y = height(P.pos.x, P.pos.z) + (Math.abs(P.pos.x) > 10.5 && Math.abs(P.pos.x) < 13.6 && P.pos.z > 47 && P.pos.z < 111 ? .32 : 0);
  if (P.air > 0) { P.vy -= 17 * dt; P.air = Math.max(0, P.air + P.vy * dt); P.pos.y += P.air; }
  P.speed += ((P.dodge > 0 || P.act > 0 ? 0 : sp) - P.speed) * Math.min(1, dt * 11); P.phase += P.speed * dt * 1.55;
  if (P.poison > 0) { P.poison -= dt; P.hp -= dt * HP * .012; if (P.hp <= 0 && !P.dead) die(); } else if (P.combat <= 0 && !P.dead) P.hp = Math.min(HP, P.hp + HP * dt * (inTown(P.pos.x, P.pos.z) ? .12 : .025));
  if (avatar) { avatar.group.position.copy(P.pos); avatar.group.rotation.y = P.yaw; if (P.combat <= 0 && P.act <= 0 && avatar.getState().form === 'combat' && !P.dead) avatar.setForm('relaxed'); avatar.update(dt, { speed: P.speed, walkPhase: P.phase, grounded: P.air <= 0, time: T }); }
}
function updateCamera(dt) {
  if (lock && (lock.dead || (lock === boss && !boss.active))) lock = null;
  if (lock && !lock.under && !drag) { const a = Math.atan2(P.pos.x - lock.pos.x, P.pos.z - lock.pos.z); cam.yaw += (((a - cam.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 3.2); }
  const big = lock === boss ? 2.6 : 0, d = cam.dist + big, tx = P.pos.x, ty = P.pos.y + 1.55 + big * .35, tz = P.pos.z; let k = 1;
  for (; k > .25; k -= .12) { const x = tx + Math.sin(cam.yaw) * Math.cos(cam.pitch) * d * k, z = tz + Math.cos(cam.yaw) * Math.cos(cam.pitch) * d * k, y = ty + Math.sin(cam.pitch) * d * k; if (!world.solids.some(s => (s.r ? s.r > 1.5 && Math.hypot(x - s.x, z - s.z) < s.r + .3 : Math.abs(x - s.x) < s.hx + .25 && Math.abs(z - s.z) < s.hz + .25) && y < 9)) break; }
  v.set(tx + Math.sin(cam.yaw) * Math.cos(cam.pitch) * d * k, ty + Math.sin(cam.pitch) * d * k, tz + Math.cos(cam.yaw) * Math.cos(cam.pitch) * d * k); v.y = Math.max(v.y, height(v.x, v.z) + .45);
  camera.position.lerp(v, 1 - Math.exp(-dt * 14)); look3.lerp(v.set(tx, ty, tz), 1 - Math.exp(-dt * 18)); cam.shake = Math.max(0, cam.shake - dt * 1.6); const s = prefs.reduce ? 0 : cam.shake * .16; camera.lookAt(look3.x + (Math.random() - .5) * s, look3.y + (Math.random() - .5) * s, look3.z);
}
function step(dt) {
  T += dt; updatePlayer(dt); for (const m of mobs) updateMob(m, dt); boss.update(dt, T);
  for (const n of npcs) { const f = talking === n ? n.turn : n.face; n.g.rotation.y += (((f - n.g.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 5); n.pose(T, talking === n ? 1 : 0); }
  for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t += dt; const k = Math.min(1, f.t / f.life); f.step(k); if (k >= 1) { fx.splice(fx.indexOf(f), 1); f.end?.(); } }
  updateCamera(dt); findTarget();
}
/** 毒液落地：黏液飛濺與毒霧（生物毒腺，不是法術） */
function venom(x, z) { const y = height(x, z); vfx.add(vfx.K.crown, x, y, z, { life: .5, size: 2.2, color: 0xb6cf3a, aux: .8, alpha: .95, in: .01, hold: .8 }); vfx.add(vfx.K.ring, x, y + .06, z, { life: 1.6, size: 2.1, grow: 1.7, color: 0x9db62e, alpha: .85, hold: .4 }); for (let i = 3; i--;) vfx.add(vfx.K.smoke, x, y + .4, z, { vx: (Math.random() - .5) * 2, vz: (Math.random() - .5) * 2, vy: .7, drag: 2, life: 1.1, size: 1, grow: 1.8, color: 0xa9bd4a, alpha: .4, ground: y - .1, rot: Math.random() * 6, hold: .2 }); }
/** 常駐氣氛：貼地流沙，沙暴時整片捲過來 */
let mistT = 0;
function ambience(dt) {
  if ((mistT -= dt) > 0) return; const g = world.storm.v, low = tier() === 'low', C = camera.position; mistT = (low ? .5 : .2) / (1 + g * 3); const a = cam.yaw + Math.PI + (Math.random() - .5) * 2.1, d = 6 + Math.random() * 34, x = C.x + Math.sin(a) * d - 3 - g * 6, z = C.z + Math.cos(a) * d, y = height(x, z), s = 4 + Math.random() * 5 + g * 5;
  vfx.drift(x, y + .5 + Math.random() * (.6 + g * 2.6), z, s, 0xdcb27a, { alpha: .13 + g * .22, life: 3.4 - g, wind: [2.6 + g * 12, .6 + g * 2.6], ground: y - .2, rise: .1 });
}
function hudFrame(dt) {
  for (const n of npcs) place(n.e, n.pos.x, n.pos.y + (n.short ? 1.95 : 2.25), n.pos.z, 26);
  $('hp').style.width = P.hp / HP * 100 + '%'; $('hp').style.background = P.hp / HP < .25 ? '#c8321e' : P.hp / HP < .5 ? '#d9a21e' : ''; $('hpn').textContent = `${Math.ceil(P.hp)} / ${HP}`; $('poison').hidden = P.poison <= 0; $('poison').textContent = L(`中毒 ${Math.ceil(P.poison)}`, `Poison ${Math.ceil(P.poison)}`);
  const h = $('hurt'); h.style.opacity = Math.max(0, (+h.style.opacity || 0) - dt * 2.2);
  const z = ZONES.find(q => q.test(P.pos.x, P.pos.z)); if (z !== zone) { zone = z; $('zone').children[0].textContent = tr(z.name); $('zone').children[1].textContent = tr(z.sub); $('zone').classList.add('on'); bannerT = 2.6; } if (bannerT > 0 && (bannerT -= dt) <= 0) $('zone').classList.remove('on');
  sound.setMood(boss.active && !boss.dead ? 'boss' : zone.id === 'town' ? 'town' : zone.id === 'ruins' || zone.id === 'arena' ? 'ruins' : 'waste');
  if (hud) { hud.setHp(Math.ceil(P.hp), HP); v.copy(P.pos).y += 1.4; v.project(camera); hud.setAnchor((v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight); const id = target && !talking ? target.o.id : null; if (id !== hud._f033) { if (hud._f033) hud.unregisterInteract?.(hud._f033); if (id) hud.registerInteract({ id, label: [target.text, target.text], icon: target.kind === 'npc' ? 'read' : 'hand' }); hud._f033 = id; } }
  drawMap(dt);
}
let last = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000 || 0, dt = Math.min(.05, raw); last = now; if (running && !paused) watchSpeed(raw);
  if (running && !paused) { if (stopT > 0) { stopT -= dt; step(dt * .06); } else step(dt); vfx.update(stopT > 0 ? dt * .35 : dt, camera.position); ambience(dt); } else if (!running) { T += dt; updateCamera(dt); avatar?.update(dt, { speed: 0 }); npcs.forEach(n => n.pose(T, 0)); }
  if (sky) { sky.update(clock.tick(dt), dt); sky.applyLighting({ sun, hemi, fog: scene.fog, scene, distance: 120, target: P.pos }); night = clamp((1.1 - sun.intensity) / 1.1, 0, 1); scene.environmentIntensity = 1.5 + night * .8; hemi.intensity *= 1.6; }
  sun.target.position.copy(P.pos); sun.target.updateMatrixWorld();
  if (scene.fog?.density !== undefined) scene.fog.density = Math.max(scene.fog.density, .0024) + world.storm.v * .02;
  world.update(paused ? 0 : dt, T, camera.position, night, P.pos); sound.update(T, world.storm.v); if (running) hudFrame(dt);
  vfx.light(sun, hemi, 0, scene.fog); if (tier() === 'low') renderer.render(scene, camera); else post.render(scene, camera, vfx.waves);
}

// ── 啟動 ──
async function boot() {
  $('load-text').textContent = L('踏出轉移門之前，先繫好領巾', 'Tie your scarf before you step through the gate'); if (LANG === 'en') $('loading').querySelector('h1').textContent = 'Rustwind Wastes';
  for (const d of NPCS) { const n = createTownsfolk(d), pos = new THREE.Vector3(d.x, height(d.x, d.z), d.z), e = label(); e.textContent = `${tr(d.name)}・${tr(d.role)}`; n.group.position.copy(pos); n.group.rotation.y = d.face; scene.add(n.group); npcs.push({ ...d, g: n.group, pose: n.pose, pos, e }); world.solids.push({ x: d.x, z: d.z, r: .45 }); }
  MOBS.forEach(spawnMob); for (const id of save.bells) world.bells.find(b => b.id === id)?.ring(); world.bells.forEach(b => { b.swing = 0; });
  applyQuality(); applyHour(); sound.setVolume(prefs.volume); drawQuest();
  const data = loadSkyData(); sky = new AincradSky({ renderer, scene, camera, preset: await loadPreset(new URL('./sky.json', import.meta.url).href), quality: TIERS[tier()][2], reduceFlicker: prefs.reduce ? true : 'auto' }); data.catch?.(() => {});
  try { avatar = await loadKiritoAvatar({ form: 'relaxed', weaponPreset: 'elucidator' }); } catch (e) { console.warn('[floor-033] 共用主角載入失敗，改用替身', e); }
  if (!avatar) { const f = createTownsfolk({ coat: 0x1d2430, hat: 0x20242c, scarf: 0x9c2f22 }); avatar = { group: f.group, update: (dt, o) => f.pose(T + (o.walkPhase || 0), 0), playAction() {}, setForm() {}, triggerHitstop() {}, getState: () => ({ form: '' }) }; }
  avatar.group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); scene.add(avatar.group);
  P.pos.y = height(P.pos.x, P.pos.z); avatar.group.position.copy(P.pos); avatar.group.rotation.y = P.yaw; camera.position.set(P.pos.x, P.pos.y + 3, P.pos.z + 7); look3.copy(P.pos).y += 1.5; last = performance.now(); requestAnimationFrame(frame);
  if (!(DEV && Q.get('skip') === '1')) { const login = launchLinkStartLogin({ floorNumber: 33, floorTitle: L('鏽風荒漠與沉沙廢都', 'Rustwind Wastes'), allowCustomId: true, muted: true }); $('loading').style.opacity = 0; setTimeout(() => $('loading').remove(), 800); playerId = (await login).playerId || playerId; } else $('loading').remove();
  $('pid').textContent = playerId; $('hud').hidden = false; mountTouch(); running = true; paused = false; canvas.focus({ preventScroll: true }); sound.start(); addEventListener('pointerdown', () => sound.start(), { once: true });
  if (DEV) window.__f033 = { vfx, post, freeze, ambience, camera, P, cam, save, mobs, boss, world, prefs, clock, renderer, scene, sun, npcs, step, attack, parry, dodge, jump, interact, advance, drawQuest, get lock() { return lock; }, set lock(x) { lock = x; }, get target() { return target; }, set paused(x) { paused = x; } };
}
boot().catch(e => { console.error(e); $('load-text').textContent = L('載入失敗，請重新整理再試一次：', 'Loading failed. Please reload: ') + e.message; });
