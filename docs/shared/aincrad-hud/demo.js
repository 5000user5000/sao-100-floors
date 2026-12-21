// 觸控 HUD 試驗場：扮演「一個樓層」。
// 樓層只畫 3D 場景、登記互動內容、接收動作並決定成敗；所有按鈕由共用 HUD 畫。
import * as THREE from 'three';
import { createTouchHud } from './hud.js';
import { createActionBridge, bindKeyboard } from './action-bridge.js';

const q = new URLSearchParams(location.search);
const DEBUG = q.get('debug') === '1';
const REPORT = q.get('report');           // ?report=裝置名稱 → 可把結果 POST 回試驗伺服器
const LOW = q.get('q') === 'low';
const $ = s => document.querySelector(s);

// ---------- 3D 場景（樓層自己的事） ----------
const canvas = $('#view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias:!LOW, powerPreference:'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, LOW ? 1 : 1.5));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9cc3e4);
scene.fog = new THREE.Fog(0x9cc3e4, 30, 80);
const camera = new THREE.PerspectiveCamera(60, 1, .1, 200);
scene.add(new THREE.HemisphereLight(0xe8f3ff, 0x4b5a3a, 1.1));
const sun = new THREE.DirectionalLight(0xfff1d6, 1.6); sun.position.set(8, 14, 6); scene.add(sun);
const mat = c => new THREE.MeshLambertMaterial({ color:c });

const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), mat(0x6f8f55));
ground.rotation.x = -Math.PI / 2; scene.add(ground);
const grid = new THREE.GridHelper(60, 30, 0x3b4f2e, 0x56703f); grid.position.y = .01; scene.add(grid);

// 高台 + 梯子
const PLAT = { x:6, z:-6, w:4, d:4, h:3 };
const plat = new THREE.Mesh(new THREE.BoxGeometry(PLAT.w, PLAT.h, PLAT.d), mat(0x8a8f99));
plat.position.set(PLAT.x, PLAT.h / 2, PLAT.z); scene.add(plat);
const ladder = new THREE.Group();
for (const sx of [-.35, .35]) { const r = new THREE.Mesh(new THREE.BoxGeometry(.08, 3.3, .08), mat(0x8b5a2b)); r.position.set(sx, 1.65, 0); ladder.add(r); }
for (let i = 0; i < 8; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(.7, .06, .06), mat(0xa0703a)); r.position.set(0, .35 + i * .38, 0); ladder.add(r); }
ladder.position.set(PLAT.x, 0, PLAT.z + PLAT.d / 2 + .08); scene.add(ladder);
const LADDER_BASE = new THREE.Vector3(PLAT.x, 0, PLAT.z + PLAT.d / 2 + .7);
const LADDER_TOP = new THREE.Vector3(PLAT.x, PLAT.h, PLAT.z + PLAT.d / 2 - .6);

// 寶箱（放在梯子旁，讓兩個互動提示同時出現）
const chest = new THREE.Group();
const chestBody = new THREE.Mesh(new THREE.BoxGeometry(.9, .55, .6), mat(0x7a4a1e)); chestBody.position.y = .28; chest.add(chestBody);
const lid = new THREE.Mesh(new THREE.BoxGeometry(.92, .18, .62), mat(0xc8a040)); lid.position.set(0, .6, 0); chest.add(lid);
chest.position.set(PLAT.x + 1.7, 0, PLAT.z + PLAT.d / 2 + 1.1); scene.add(chest);
let chestOpen = false;

// 告示牌
const sign = new THREE.Group();
const post = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.4, .12), mat(0x6b4a2b)); post.position.y = .7; sign.add(post);
const board = new THREE.Mesh(new THREE.BoxGeometry(1.2, .7, .08), mat(0xd9c08a)); board.position.y = 1.35; sign.add(board);
sign.position.set(-5, 0, -4); scene.add(sign);

// 練習木樁（只為了讓攻擊有個方向感）
const dummy = new THREE.Mesh(new THREE.CylinderGeometry(.35, .4, 1.7, 12), mat(0xb08a5a));
dummy.position.set(-2, .85, -8); scene.add(dummy);

// 角色：膠囊 + 劍
const player = new THREE.Group();
const body = new THREE.Mesh(new THREE.CapsuleGeometry(.35, .9, 4, 10), mat(0x2f4f86)); body.position.y = .8; player.add(body);
const nose = new THREE.Mesh(new THREE.BoxGeometry(.18, .12, .25), mat(0xf5ab32)); nose.position.set(0, 1.2, .35); player.add(nose);
const swordPivot = new THREE.Group(); swordPivot.position.set(.42, .95, 0); player.add(swordPivot);
const sword = new THREE.Mesh(new THREE.BoxGeometry(.07, .07, 1.0), mat(0xdfe6ee)); sword.position.z = .5; swordPivot.add(sword);
scene.add(player);

const P = { pos:new THREE.Vector3(0, 0, 2), vy:0, face:Math.PI, sprint:false, dodge:0, dodgeDir:new THREE.Vector3(), swing:0, climb:null };
const cam = { yaw:0, pitch:.32, dist:7 };

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 72 : 60;             // 直向時視角放寬一點
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- 樓層 adapter：只收動作，同步回 accepted／rejected／unsupported ----------
const moves = new Set();                 // 已受理 start、尚未 stop 的方向
const busy = () => !!P.climb;
const PLACEHOLDER = new Set(['combat.parry', 'item.potion', 'combat.lock', 'item.crystal']);
function floorDispatch(e) {
  switch (e.id) {
    case 'move.forward': case 'move.left': case 'move.back': case 'move.right':
      if (e.phase === 'start') { moves.add(e.id); return 'accepted'; }
      if (e.phase === 'stop') { moves.delete(e.id); return 'accepted'; }
      return 'unsupported';
    case 'camera.look':
      // CSS px，右正下正；靈敏度由鏡頭端決定。
      cam.yaw -= e.dx * .0065;
      cam.pitch = Math.max(-.2, Math.min(1.1, cam.pitch + e.dy * .005));
      return 'accepted';
    case 'world.interact': return interact(e.target);
    case 'move.sprint':
      if (e.phase === 'tap') {
        // 閃避中或攀爬中不能再閃；B 方案同次按壓的 hold 也會跟著被拒。
        P.tapRejected = busy() || P.dodge > 0;
        if (P.tapRejected) return 'rejected';
        startDodge(); return 'accepted';
      }
      if (e.phase === 'hold') {
        if (busy() || (bridge.scheme === 'b' && P.tapRejected)) return 'rejected';
        P.sprint = true; toast('疾跑 Sprint'); return 'accepted';   // 翻滾結束後才真正起跑
      }
      if (e.phase === 'stop') { P.sprint = false; return 'accepted'; }
      return 'unsupported';
    case 'move.jump':
      // 試驗場只做單段跳：空中或攀爬中拒絕；stop 只結算（不支援按住上升）。
      if (e.phase === 'start') {
        if (busy() || P.pos.y > groundAt(P.pos.x, P.pos.z, P.pos.y) + .01 || P.vy > 0) return 'rejected';
        P.vy = 7.5; return 'accepted';
      }
      if (e.phase === 'stop') return 'accepted';
      return 'unsupported';
    case 'combat.attack':
      if (busy()) return 'rejected';
      P.swing = .28; return 'accepted';
    case 'combat.skill':
      if (busy()) return 'rejected';
      P.swing = .45; toast('劍技（佔位）Skill placeholder'); return 'accepted';
    case 'combat.burst':
      if (busy()) return 'rejected';
      P.swing = .6; toast('爆發（佔位）Burst placeholder'); return 'accepted';
    case 'skill.slot':
      if (busy()) return 'rejected';
      P.swing = .45; toast(`快捷欄第 ${e.slot} 格（佔位）Quick slot ${e.slot} placeholder`); return 'accepted';
    case 'ui.wheel':
      // 輪盤由 HUD 畫、HUD 判定方向；試驗場只受理開關，選到的動作另外以 fire 送來。
      return e.phase === 'start' || e.phase === 'stop' ? 'accepted' : 'unsupported';
    case 'ui.back':
      // 試驗場把「測試清單」當主選單。系統返回時：清單關著＝打開；清單開著（沒有其他面板）＝回 rejected，讓瀏覽器離開頁面。
      // 畫面上的選單鍵與 Esc：開關清單。
      if (e.via === 'system-back' && testsOpen) return 'rejected';
      toggleTests(); return 'accepted';
    case 'party.select': {
      const m = PARTY.find(x => x.slot === e.slot);
      if (!m || m.active) return 'rejected';                // 沒有這位，或已經是目前角色
      for (const x of PARTY) x.active = x === m;
      hud.setParty(PARTY);
      toast(`切換到 ${m.label[0]}（佔位）Switch to ${m.label[1]}`); return 'accepted';
    }
  }
  if (PLACEHOLDER.has(e.id)) { toast(`${e.id}（佔位 placeholder，via ${e.via}）`); return 'accepted'; }
  return 'unsupported';
}
function floorReset(reason) {
  // 結算到重設當下：停止移動與疾跑，已發生的閃避照常結束。
  moves.clear(); P.sprint = false;
  toast(`輸入已重設 Input reset（${reason}）`);
}
const bridge = createActionBridge({ dispatch:floorDispatch, reset:floorReset }, { scheme:q.get('dodge') === 'a' ? 'a' : 'b' });

// ---------- 共用 HUD（所有按鈕由它畫） ----------
const hud = createTouchHud({ bridge, debug:DEBUG, trapBack:true });
// 編輯按鍵配置或測試清單（模態面板）開著時停用遊戲鍵與全域選單鍵；Esc 由面板自己處理。
const keyboard = bindKeyboard(bridge, { getInteractTarget:() => hud.firstInteract, isEnabled:() => !hud.editing && !testsOpen });
if (DEBUG) { window.__touchHud = hud; window.__bridge = bridge; }   // 方便在主控台檢查
const dispatchLog = [];
bridge.onDispatch((e, r) => { if (e.id !== 'camera.look' && e.id !== undefined) dispatchLog.push(`${Math.round(e.time)} ${e.id} ${e.phase}${r === 'accepted' ? '' : ' ' + r}`); else if (e.type === 'reset') dispatchLog.push(`${Math.round(e.time)} reset(${e.reason})`); if (dispatchLog.length > 200) dispatchLog.shift(); });
hud.setHp(420, 500);
hud.setSkills([
  { id:'slash', label:['劍技','Skill'] },     // combat.skill
  { id:'spin', label:['爆發','Burst'] },      // combat.burst
]);
// 隊伍：預設登記 4 人示範右側頭像列；?party=0 模擬單人樓層（頭像列不出現）。
const PARTY = q.get('party') === '0' ? [] : [
  { slot:1, id:'p1', label:['劍士','Fencer'], active:true },
  { slot:2, id:'p2', label:['槍兵','Lancer'] },
  { slot:3, id:'p3', label:['盾手','Guard'] },
  { slot:4, id:'p4', label:['弓手','Archer'] },
];
hud.setParty(PARTY);
// 假的圓形小地圖（示範 HUD 的小地圖槽；真正的小地圖由各樓層自己畫）。?radar=0 模擬設定頁關掉「顯示小地圖」。
const mm = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
mm.setAttribute('viewBox', '-50 -50 100 100');
mm.innerHTML = `<circle r="48" fill="#0b1a2acc" stroke="#ffffff88" stroke-width="2"/>
  <circle r="30" fill="none" stroke="#ffffff22"/><text y="-36" text-anchor="middle" font-size="10" fill="#fff9">N</text>
  <g class="mm-world"><rect x="-6" y="-20" width="14" height="10" fill="#8899aa"/><rect x="10" y="-8" width="5" height="4" fill="#c8963c"/></g>
  <path d="M0-6 4 5 0 2-4 5Z" fill="#7dff9a"/>`;
hud.setMinimap(mm);
hud.showMinimap(q.get('radar') !== '0');
const mmWorld = mm.querySelector('.mm-world');
setInterval(() => mmWorld.setAttribute('transform', `rotate(${(-cam.yaw * 180 / Math.PI).toFixed(1)}) translate(${(-P.pos.x * 4).toFixed(1)} ${(-P.pos.z * 4).toFixed(1)})`), 100);
hud.setWheel([
  { dir:'up', id:'combat.parry', label:['彈反','Parry'] },
  { dir:'left', id:'item.potion', label:['藥水','Potion'] },
  { dir:'right', id:'combat.lock', label:['鎖定','Lock'] },
  { dir:'down', id:'item.crystal', label:['結晶','Crystal'] },
]);

let toastTimer;
function toast(text) {
  const t = $('#toast'); t.textContent = text; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1400);
}

function interact(target) {
  // 以樓層當下的合法目標為準。
  if (busy()) return 'rejected';
  const it = INTERACTS.find(i => i.id === target);
  if (!it) return 'unsupported';
  if (!it.near()) return 'rejected';
  if (target === 'ladder-up') { P.climb = { from:P.pos.clone(), to:LADDER_TOP.clone(), t:0, dur:1.4 }; return 'accepted'; }
  if (target === 'ladder-down') { P.climb = { from:P.pos.clone(), to:LADDER_BASE.clone(), t:0, dur:1.2 }; return 'accepted'; }
  if (target === 'chest') {
    if (chestOpen) { toast('已經打開了 Already open'); return 'rejected'; }
    chestOpen = true; lid.rotation.x = -1.1; lid.position.set(0, .78, -.25); toast('打開寶箱：空的（測試用）Empty'); return 'accepted';
  }
  if (target === 'sign') { toast('「往北：高台」 North: platform'); return 'accepted'; }
  return 'unsupported';
}

// 八向移動：forward/left/back/right 合成後正規化，固定幅度。
function moveVector() {
  const x = (moves.has('move.right') ? 1 : 0) - (moves.has('move.left') ? 1 : 0);
  const y = (moves.has('move.forward') ? 1 : 0) - (moves.has('move.back') ? 1 : 0);
  const len = Math.hypot(x, y);
  return len ? { x:x / len, y:y / len } : { x:0, y:0 };
}

function startDodge() {
  const m = moveVector();
  const dir = camRelative(m.x, m.y);
  if (dir.lengthSq() < .01) dir.set(-Math.sin(P.face), 0, -Math.cos(P.face));   // 無方向：後跳
  P.dodgeDir.copy(dir.normalize());
  P.dodge = .26;
}

// ---------- 互動目標偵測 ----------
const INTERACTS = [
  { id:'ladder-up', label:['攀爬','Climb'], icon:'up', near:() => P.pos.y < .1 && P.pos.distanceTo(LADDER_BASE) < 1.8 },
  { id:'ladder-down', label:['爬下','Descend'], icon:'up', near:() => P.pos.y > PLAT.h - .1 && P.pos.distanceTo(LADDER_TOP) < 1.5 },
  { id:'chest', label:['打開','Open'], icon:'open', near:() => P.pos.y < .1 && P.pos.distanceTo(chest.position) < 2.0 },
  { id:'sign', label:['查看','Read'], icon:'read', near:() => P.pos.y < .1 && P.pos.distanceTo(sign.position) < 2.0 },
];
const shown = new Set();
function updateInteracts() {
  for (const it of INTERACTS) {
    const ok = !P.climb && it.near();
    if (ok && !shown.has(it.id)) { hud.registerInteract(it); shown.add(it.id); }
    if (!ok && shown.has(it.id)) { hud.unregisterInteract(it.id); shown.delete(it.id); }
  }
}

// ---------- 每幀更新 ----------
const tmp = new THREE.Vector3();
function camRelative(x, y) {
  // 搖桿 y 向上＝朝鏡頭前方。
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
  const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  return new THREE.Vector3(fx * y + rx * x, 0, fz * y + rz * x);
}
function groundAt(x, z, y) {
  const onPlat = Math.abs(x - PLAT.x) < PLAT.w / 2 && Math.abs(z - PLAT.z) < PLAT.d / 2;
  return onPlat && y > PLAT.h - .3 ? PLAT.h : 0;
}
let last = performance.now();
function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;

  if (P.climb) {
    const c = P.climb; c.t += dt / c.dur;
    const k = Math.min(1, c.t);
    P.pos.lerpVectors(c.from, c.to, k);
    P.pos.y = c.from.y + (c.to.y - c.from.y) * Math.min(1, k * 1.3);
    if (k >= 1) { P.climb = null; P.pos.copy(c.to); }
  } else {
    const m = moveVector();
    const dir = camRelative(m.x, m.y);
    const mag = Math.min(1, dir.length());
    const speed = (P.sprint ? 7.8 : 4.6) * mag;
    if (P.dodge > 0) { P.dodge -= dt; tmp.copy(P.dodgeDir).multiplyScalar(14 * dt); P.pos.add(tmp); }
    else if (mag > .01) {
      dir.normalize();
      P.pos.addScaledVector(dir, speed * dt);
      P.face = Math.atan2(dir.x, dir.z);
    }
    P.pos.x = Math.max(-40, Math.min(40, P.pos.x)); P.pos.z = Math.max(-40, Math.min(40, P.pos.z));
    // 不能穿過高台側面
    const onTop = P.pos.y > PLAT.h - .3;
    if (!onTop && Math.abs(P.pos.x - PLAT.x) < PLAT.w / 2 + .35 && Math.abs(P.pos.z - PLAT.z) < PLAT.d / 2 + .35) {
      const dx = P.pos.x - PLAT.x, dz = P.pos.z - PLAT.z;
      if (Math.abs(dx) / (PLAT.w / 2) > Math.abs(dz) / (PLAT.d / 2)) P.pos.x = PLAT.x + Math.sign(dx) * (PLAT.w / 2 + .35);
      else P.pos.z = PLAT.z + Math.sign(dz) * (PLAT.d / 2 + .35);
    }
    const g = groundAt(P.pos.x, P.pos.z, P.pos.y);
    if (P.pos.y > g || P.vy > 0) { P.vy -= 22 * dt; P.pos.y = Math.max(g, P.pos.y + P.vy * dt); } else { P.pos.y = g; P.vy = 0; }
  }

  player.position.copy(P.pos);
  player.rotation.y = P.face;
  body.scale.y = P.dodge > 0 ? .75 : 1;
  body.material.color.setHex(P.sprint ? 0x3d6fbf : 0x2f4f86);
  if (P.swing > 0) { P.swing -= dt; swordPivot.rotation.y = -Math.sin((1 - P.swing / .45) * Math.PI) * 1.6; } else swordPivot.rotation.y = 0;

  // 鏡頭繞角色
  const target = tmp.set(P.pos.x, P.pos.y + 1.2, P.pos.z);
  camera.position.set(
    target.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
    target.y + Math.sin(cam.pitch) * cam.dist,
    target.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist);
  camera.lookAt(target);

  updateInteracts();
  // 告訴 HUD 角色在畫面上的位置，互動提示貼在右側。
  const sp = new THREE.Vector3(P.pos.x, P.pos.y + 1, P.pos.z).project(camera);
  hud.setAnchor((sp.x + 1) / 2 * innerWidth, (1 - sp.y) / 2 * innerHeight);

  renderer.render(scene, camera);
  if (testsOpen && Math.floor(now / 500) !== lastAutoPaint) { lastAutoPaint = Math.floor(now / 500); paintAuto(); }
  requestAnimationFrame(tick);
}

// ---------- 測試清單與回報 ----------
const CHECKS = [
  ['multitouch', '左手按住移動時，右手轉鏡頭再放開，左手移動不中斷', 'Lifting the right finger never stops left-thumb movement'],
  ['rotate', '移動中旋轉螢幕（直↔橫）後放開，角色不會自己一直走', 'No stuck input after rotating the screen'],
  ['smooth', '低階手機上操作順暢（看上方 FPS 與輸入延遲）', 'Smooth on low-end phones (FPS / input latency)'],
  ['targets', '按鈕都好按（≥ 48 px），不被瀏海或底部手勢條擋住', 'Targets ≥ 48 px, clear of notch / gesture bar'],
  ['interact', '靠近梯子＋寶箱時提示疊成一欄，點了會攀爬／打開', 'Stacked prompts work (climb / open)'],
  ['dodge', '短按閃避、按住疾跑，兩者不會誤觸', 'Tap = dodge, hold = sprint, no mix-ups'],
];
const verdict = {};
$('#checks').innerHTML = CHECKS.map(([id, zh, en]) => `<li>${zh}<br><span class="en">${en}</span>
  <div class="opts" data-id="${id}"><button data-v="pass">通過 Pass</button><button data-v="fail" class="fail">失敗 Fail</button><button data-v="skip">未測 N/A</button></div></li>`).join('');
$('#checks').addEventListener('click', e => {
  const b = e.target.closest('button[data-v]'); if (!b) return;
  const box = b.parentElement; verdict[box.dataset.id] = b.dataset.v;
  for (const x of box.children) x.classList.toggle('on', x === b);
});
$('#dodge-mode').value = bridge.scheme;
$('#dodge-mode').addEventListener('change', e => { bridge.setScheme(e.target.value); toast(`閃避方案 Scheme ${bridge.scheme.toUpperCase()}`); });

let testsOpen = false, lastAutoPaint = 0;
function toggleTests(force) {
  testsOpen = force ?? !testsOpen;
  $('#tests').hidden = !testsOpen;
  if (testsOpen) { keyboard.release(); paintAuto(); }   // 面板開啟：立刻取消按著的鍵（含左 Shift 長按計時）
}
$('#tests-close').addEventListener('click', () => toggleTests(false));
// 測試清單是模態面板：Esc 由清單自己關閉（bindKeyboard 在面板開著時不送 ui.back）。
addEventListener('keydown', e => { if (testsOpen && e.code === 'Escape' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); toggleTests(false); } }, true);
// 玩家自訂版面：試驗頁的入口放在測試清單裡（各樓層可放在自己的設定頁，例如共用選單的設定分頁）。
$('#edit-layout').addEventListener('click', () => { toggleTests(false); hud.editLayout(true); });
$('#reset-layout').addEventListener('click', () => { hud.resetLayout(); toast('已恢復預設配置 Layout reset'); });
if (q.get('edit') === '1') hud.editLayout(true);

function webglInfo() {
  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
}
function autoData() {
  const s = hud.stats();
  const sizes = hud.targetSizes();
  const minSide = Math.min(...sizes.map(t => Math.min(t.w, t.h)));
  return { s, sizes, minSide };
}
function paintAuto() {
  const { s, minSide } = autoData();
  const sa = hud.safeArea;
  $('#auto').textContent =
    `FPS 現在 ${s.fps}｜平均 ${s.fpsAvg}｜最低 ${s.fpsMin}\n` +
    `輸入延遲 latency 平均 ${s.latAvg} ms｜p50 ${s.latP50}｜p95 ${s.latP95}｜最大 ${s.latMax}\n` +
    `右手放開檢查 right-lift ${s.rightLiftChecks - s.rightLiftFails}/${s.rightLiftChecks}（失敗 ${s.rightLiftFails}）\n` +
    `清除 resets ${JSON.stringify(s.resets)}｜殘留指標清除 stale ${s.staleCleared}\n` +
    `同時手指最多 max pointers ${s.maxPointers}｜目前 ${s.pointers}\n` +
    `最小按鈕 min target ${minSide} px｜安全區 safe-area ${sa.top}/${sa.right}/${sa.bottom}/${sa.left}\n` +
    `${innerWidth}×${innerHeight} @${devicePixelRatio}x｜${webglInfo()}`;
}

$('#send').hidden = !REPORT;
$('#send').addEventListener('click', async () => {
  const { s, sizes } = autoData();
  const payload = {
    label:REPORT, time:new Date().toISOString(), url:location.href, scheme:bridge.scheme, table:'v0.1', dispatchLog:dispatchLog.slice(-120),
    checks:verdict, notes:$('#notes').value, stats:s, sizes, safeArea:hud.safeArea,
    device:{ ua:navigator.userAgent, w:innerWidth, h:innerHeight, dpr:devicePixelRatio, screen:[screen.width, screen.height],
      cores:navigator.hardwareConcurrency, mem:navigator.deviceMemory, gpu:webglInfo(), orientation:screen.orientation?.type },
  };
  $('#send-state').textContent = '送出中… Sending…';
  try {
    const r = await fetch('/__report', { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(payload) });
    $('#send-state').textContent = r.ok ? '已送出，謝謝！Sent.' : `失敗 Failed: HTTP ${r.status}`;
  } catch (err) { $('#send-state').textContent = `失敗 Failed: ${err.message}`; }
});

async function fullscreen() {
  try { await document.documentElement.requestFullscreen({ navigationUI:'hide' }); } catch { toast('此瀏覽器不支援全螢幕 Fullscreen unavailable'); }
}
$('#fs').addEventListener('click', fullscreen);
function begin(full) { if (full) fullscreen(); $('#start').hidden = true; }
$('#go').addEventListener('click', () => begin(false));
$('#go-full').addEventListener('click', () => begin(true));
$('#load').textContent = '場景已就緒 Ready';

requestAnimationFrame(tick);
