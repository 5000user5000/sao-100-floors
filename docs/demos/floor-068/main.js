// Floor 068 · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { areas, paths, sites, ground, elevation, initial, readProgress, both, prompts, objective, inscriptions, en, t } from './routes.js';
import { buildWorld } from './world.js';
import { traveler } from './traveler.js';
import { soundscape } from './sound.js';
import { launchLinkStartLogin } from '../../shared/link-start-login.js';

const $ = id => document.getElementById(id);
const canvas = $('view');
const dialog = document.querySelector('dialog');
const storageKey = 'dolvarren-068-v02';
const state = readProgress(storageKey);
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(53, 1, 0.07, 255);
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.94;
const world = buildWorld(scene);
const hero = traveler(scene);
const pos = hero.body.position;
const audio = soundscape();
const events = new AbortController();
const on = (target, name, handler) => target.addEventListener(name, handler, { signal: events.signal });
const keys = new Set();
const stick = new T.Vector2();
const touch = matchMedia('(any-pointer: coarse)').matches;
let yaw, pitch, distance;
let current = 'square', near = '', time = 0, messageUntil = 0;
let travel, reveal, swing;
let glassUntil = 0;
let ladderStart = -1;
let bridgeProgress = both(state) ? 1 : 0;
let footstep = 0;

document.documentElement.lang = en ? 'en' : 'zh-Hant';
document.title = t('第 68 層・鐸瓦倫 | 雙鐘開橋機制原型', 'Dolvarren 068 | Twin Bells Mechanism Prototype');
$('floor').textContent = t('鐸瓦倫　/　機制原型', 'DOLVARREN / PROTOTYPE');
$('birth').textContent = t('初誕之鐘', 'Birth');
$('rest').textContent = t('長眠之鐘', 'Rest');
$('audio').textContent = t('音效 開', 'Sound on');
$('map').textContent = t('地圖', 'Map');
$('menu').ariaLabel = t('操作與設定', 'Help and options');
$('close').ariaLabel = t('關閉', 'Close');
$('controls').textContent = t('WASD 移動　拖曳轉向　E 互動　M 地圖', 'WASD Move　Drag Look　E Use　M Map');
$('home').textContent = t('返回廣場', 'Return to plaza');
$('reset').textContent = t('重置進度', 'Reset progress');

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.25 : 1.55));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
resize();
on(window, 'resize', resize);

function notice(text, duration = 4) {
  $('notice').textContent = text;
  $('notice').classList.add('visible');
  messageUntil = time + duration;
}
function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    notice(t('此瀏覽器只能暫存本次進度。', 'Progress is limited to this session.'));
  }
}
function resetView() {
  yaw = 0;
  pitch = 0.26;
  distance = 10.4;
}
function arrive() {
  pos.set(0, 0, 9);
  hero.body.rotation.y = 0;
  current = 'square';
  near = '';
  travel = reveal = swing = null;
  glassUntil = 0;
  ladderStart = -1;
  bridgeProgress = both(state) ? 1 : 0;
  resetView();
  renderer.shadowMap.needsUpdate = true;
}
arrive();

function ring(id) {
  const flag = id === 'birth' ? 'f068_birth_rung' : 'f068_rest_rung';
  audio.bell(id === 'birth');
  swing = { id, start: time };
  if (state[flag]) {
    notice(t('餘音穿過斷拱，鎖銷已退出。', 'The bell echoes. Its bolt is already free.'));
    return;
  }
  state[flag] = true;
  reveal = { start: time, opening: both(state) };
  if (both(state)) {
    notice(t('雙鐘相應。年祭橋正緩緩落下。', 'The bells answer. The bridge is lowering.'), 4.5);
  } else {
    notice(id === 'birth'
      ? t('東銷已退。西側的鏈條仍繃得筆直。', 'East bolt released. The west chain is taut.')
      : t('西銷已退。東側的鏈條仍繃得筆直。', 'West bolt released. The east chain is taut.'));
  }
}
function ride(id) {
  const lift = id === 'lift' || id === 'descend';
  const end = { lift: 'descend', descend: 'lift', climb: 'ladder', ladder: 'climb' }[id];
  travel = { start: time, from: pos.clone(), to: new T.Vector3(...sites[end]), lift, step: -1 };
  if (!lift) ladderStart = -1;
  resetView();
  hero.body.rotation.y = id === 'lift' || id === 'ladder' ? Math.PI : 0;
  notice(lift ? t('井壁上也有字。', 'There is writing on the shaft wall.')
    : t('銅梯輕輕晃動。', 'The brass ladder sways.'), 1.05);
}

function interact() {
  if (!near || travel || reveal || dialog.open) return;
  audio.start();
  if (inscriptions[near]) {
    const { title, lines, note } = inscriptions[near];
    notice(title + '　·　' + (note ?? lines.join(en ? ' ' : '')), 7);
    return;
  }
  if (near !== 'birth' && near !== 'rest') audio.tone(370, 0.055, 0.35);
  switch (near) {
    case 'glass':
      glassUntil = time + 4;
      notice(t('藍玻璃下方，長椅一排排朝著講壇。你站在聖堂屋頂。', 'Pews face the pulpit below the glass. You are standing on the roof.'));
      break;
    case 'lookUp':
      glassUntil = time + 6;
      notice(t('鉛條旁的那道裂痕。你剛才踩過它。', 'That crack by the lead seam. You walked across it.'), 4);
      break;
    case 'bridge':
      notice(both(state) ? t('橋已落座，沿橋北行。', 'The bridge is down. Cross north.')
        : t('東鏈通往白塔，西鏈沿著舊井街沉入灰裡。', 'The east chain leads up the tower, the west down Old Well Street.'));
      break;
    case 'birth':
      if (state.f068_birth_free) ring('birth');
      else {
        state.f068_birth_free = true;
        audio.tone(870, 0.07, 0.35);
        notice(t('冰殼碎裂。再拉一次繩，讓鐘舌撞上鐘壁。', 'Ice cracks. Pull again to ring the bell.'));
      }
      break;
    case 'pin':
      if (state.f068_pin === '門栓') {
        state.f068_pin = '已取出';
        notice(t('門栓缺了一角。北邊墓廊的鐘架上有同樣的凹口。', 'The notched pin fits the bell in the gallery to the north.'));
      } else notice(t('第一頁記著石匠偷泡井水的事。末頁只寫了「四一七」。', 'The first page tells of a mason cooling his feet in the well. The last reads “417”.'));
      break;
    case 'rest':
      if (state.f068_pin === '門栓') notice(t('鐘架空著。回名冊庫找帶有缺角的門栓。', 'An empty socket. Look for a notched door pin in the registry.'));
      else if (state.f068_pin === '已取出') {
        state.f068_pin = '已裝回';
        audio.tone(175, 0.09, 0.6);
        notice(t('銷軸扣緊。再拉一次繩，敲響長眠之鐘。', 'The pin locks. Pull again to ring the bell.'));
      } else ring('rest');
      break;
    case 'ladder':
      if (state.f068_ladder_down) ride(near);
      else {
        state.f068_ladder_down = true;
        ladderStart = time;
        audio.ratchet(5);
        notice(t('梯尾抵住廣場石沿，現在可以攀下。', 'The ladder is down. Use it to descend.'));
      }
      break;
    case 'lift':
      if (state.f068_lift_ready) ride(near);
      else {
        state.f068_lift_ready = true;
        audio.ratchet(3);
        notice(t('配重咬合，升降梯已能往返廣場。', 'Counterweight engaged. The lift is ready.'));
      }
      break;
    case 'climb':
    case 'descend':
      ride(near);
      break;
    case 'line':
      state.reached = true;
      notice(t('「願世間無人孤獨地離去。」白線的另一端，傳來名牌輕碰的聲音。雙鐘試玩完成。',
        '“May no one depart alone.” Nameplates clink beyond the line. Twin Bells complete.'), 8);
      break;
  }
  renderer.shadowMap.needsUpdate = true;
  save();
}

function move(dx, dz) {
  const surface = ground(pos.x + dx, pos.z + dz, pos.y, bridgeProgress === 1);
  if (!surface) return;
  if (surface.area === 'hall' && pos.z + dz < -24.7) return;
  const height = elevation(surface, pos.x + dx, pos.z + dz);
  for (const { min, max } of world.obstacles) {
    if (max.y <= height + 0.2 || min.y > height + 1.75) continue;
    if (pos.x + dx > min.x - 0.26 && pos.x + dx < max.x + 0.26 &&
        pos.z + dz > min.z - 0.26 && pos.z + dz < max.z + 0.26) return;
  }
  if (surface.area === 'well' && pos.x > -20 && pos.x + dx <= -20 && pos.z > 0) {
    notice(t('井南的石階通進聖堂。北邊，門栓碰著石牆。', 'The south steps reach the nave. A loose bolt rattles to the north.'));
  }
  pos.x += dx;
  pos.z += dz;
  pos.y = height;
  current = surface.area;
}
function advance(dt) {
  if (travel) {
    const { start, from, to, lift } = travel;
    const elapsed = time - start;
    const progress = Math.min(1, elapsed / (lift ? 6.6 : 2.8));
    // Ease past the three inscribed landings, with a brief stop at the middle one.
    const f = lift
      ? (T.MathUtils.smootherstep(elapsed, 1.82, 3.06) + T.MathUtils.smootherstep(elapsed, 3.57, 4.8)) / 2
      : T.MathUtils.smootherstep(progress, 0.14, 0.86);
    const center = lift ? -8.5 : 8.5;
    const z = lift ? -8.5 : (from.y > 0 ? -10 + f * 3 : -7 - f * 3);
    const fromEdge = T.MathUtils.smoothstep(progress, 0, 0.14);
    const toEdge = T.MathUtils.smoothstep(progress, 0.86, 1);
    pos.set(center, from.y + (to.y - from.y) * f, z);
    pos.lerpVectors(from, pos, fromEdge).lerp(to, toEdge);
    if (lift) {
      world.lift.position.y = pos.y;
      if (progress >= 0.86) current = to.y === 0 ? 'square' : 'archive';
      const step = Math.floor(f * 15);
      if (step !== travel.step) {
        audio.ratchet(1);
        travel.step = step;
      }
    }
    if (progress === 1) {
      travel = null;
      move(0, 0);
      renderer.shadowMap.needsUpdate = true;
    }
    return;
  }
  if (reveal) {
    const elapsed = time - reveal.start;
    if (elapsed >= 0.95 && !reveal.released) {
      reveal.released = true;
      audio.ratchet(reveal.opening ? 16 : 4);
    }
    if (reveal.opening) {
      if (elapsed > 1 && !reveal.chimed) {
        reveal.chimed = true;
        audio.tone(293.66, 0.09, 1.3);
        audio.tone(440, 0.09, 1.4, 0.46);
      }
      const previous = bridgeProgress;
      bridgeProgress = T.MathUtils.smootherstep(elapsed, 1.55, 4.25);
      if (previous < 1 && bridgeProgress === 1) {
        audio.tone(329.63, 0.13, 2.6);
        renderer.shadowMap.needsUpdate = true;
      }
    }
    if (elapsed > (reveal.opening ? 4.85 : 2.6)) reveal = null;
    return;
  }
  const x = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')) + stick.x;
  const z = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp')) + stick.y;
  const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 8 : 5.3) * dt / Math.max(1, Math.hypot(x, z));
  const dx = (x * Math.cos(yaw) + z * Math.sin(yaw)) * speed;
  const dz = (z * Math.cos(yaw) - x * Math.sin(yaw)) * speed;
  if (dx || dz) {
    glassUntil = 0;
    hero.body.rotation.y = Math.atan2(-dx, -dz);
    move(dx, 0);
    move(0, dz);
  }
}

function showPanel(map) {
  if (dialog.open) { dialog.close(); return; }
  stopMoving();
  document.querySelector('h2').textContent = map ? t('鐸瓦倫・路線圖', 'Dolvarren · Routes') : t('鐘聲相應之地', 'Where Bells Answer');
  $('plan').hidden = !map;
  $('options').style.display = map ? 'none' : 'flex';
  $('help').textContent = map ? t('金色圓點是你的位置。藍色虛線通往廣場下方的聖堂。', 'The gold dot marks your position. The dashed blue route leads under the plaza.')
    : t('WASD 或方向鍵移動，Shift 奔跑。拖曳轉動鏡頭，滾輪縮放，R 回正。靠近後按 E 或點選提示。手機用左下搖桿移動。\n\n沿廣場東西兩側的石階找鐘。進度自動儲存在此瀏覽器。', 'Move with WASD, arrows or the touch stick. Shift runs. Drag to look, scroll to zoom, R to face north. Press E or tap the prompt.\n\nTake the east and west stairs to the bells. Progress saves in this browser.');
  if (map) drawMap();
  dialog.showModal();
}
function drawMap() {
  const g = $('plan').getContext('2d');
  g.clearRect(0, 0, 620, 550);
  g.save();
  g.translate(310, 365);
  g.scale(9, 9);
  for (const p of paths) {
    if (p.area === 'nave') continue;
    g.fillStyle = p.height > 0 ? '#977e5a' : p.height < 0 ? '#3d5871' : '#585a64';
    if (p.area === 'bridge' && !both(state)) g.fillStyle = '#54363a';
    g.fillRect(p.left, p.north, p.right - p.left, p.south - p.north);
  }
  g.strokeStyle = '#93c5d2';
  g.setLineDash([0.65, 0.4]);
  g.lineWidth = 0.4;
  g.beginPath();
  g.moveTo(-24, 9);
  g.lineTo(0, 9);
  g.lineTo(0, 3.5);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = '#eecc81';
  if (state.f068_ladder_down) g.fillRect(8, -10, 1, 3);
  if (state.f068_lift_ready) g.fillRect(-9, -10, 1, 3);
  g.restore();
  g.fillStyle = '#f9edda';
  g.font = '19px system-ui';
  g.textAlign = 'center';
  for (const [id, x, z] of [['square',0,1],['hearth',0,16],['tower',17,-13],['archive',-17,-13],['vault',-23,-31],['court',23,5],['well',-23,5],['nave',-11,12],['hall',0,-21]]) {
    g.fillText(areas[id], 310 + x * 9, 365 + z * 9, 175);
  }
  g.fillStyle = '#ffcf68';
  for (const id of ['birth', 'rest', 'pin', 'ladder', 'lift']) {
    const [x, , z] = sites[id];
    if (id === 'pin' && state.f068_pin !== '門栓') continue;
    g.fillText('◆', 310 + x * 9, 365 + (z - 1.7) * 9);
  }
  g.beginPath();
  g.arc(310 + pos.x * 9, 365 + pos.z * 9, 8, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#201d19';
  g.lineWidth = 2;
  g.stroke();
}

function stopMoving() {
  keys.clear();
  stick.set(0, 0);
  $('stick').firstElementChild.style.transform = '';
}
if (new URLSearchParams(location.search).get('intro') === '1') {
  await launchLinkStartLogin({
    floorNumber: 68,
    playerId: 'TRAVELER',
    floorTitle: t('灰燼聖都・鐸瓦倫', 'Dolvarren, the Ashen Sanctuary'),
    floorSubtitle: t('鐘聲相應之地　·　機制原型', 'Twin Bells · Mechanism Prototype'),
    muted: true,
  });
}
on(window, 'blur', stopMoving);
on(document, 'visibilitychange', stopMoving);
on(window, 'keydown', e => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.code === 'KeyM') showPanel(true);
  if (dialog.open) return;
  audio.start();
  keys.add(e.code);
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyR') resetView();
});
on(window, 'keyup', e => keys.delete(e.code));
on($('action'), 'click', interact);
on($('map'), 'click', () => showPanel(true));
on($('menu'), 'click', () => showPanel(false));
on($('close'), 'click', () => dialog.close());
on($('audio'), 'click', () => {
  $('audio').textContent = audio.toggle() ? t('音效 關', 'Muted') : t('音效 開', 'Sound on');
});
on($('home'), 'click', () => { arrive(); dialog.close(); });
on($('reset'), 'click', () => {
  if (!confirm(t('清除本次雙鐘與捷徑進度？', 'Reset both bells and shortcuts?'))) return;
  Object.assign(state, initial());
  save();
  arrive();
  dialog.close();
  $('notice').classList.remove('visible');
});
const drag = new T.Vector2();
on(canvas, 'pointerdown', event => {
  audio.start();
  drag.set(event.clientX, event.clientY);
  canvas.setPointerCapture(event.pointerId);
});
on(canvas, 'pointermove', event => {
  if (!canvas.hasPointerCapture(event.pointerId)) return;
  yaw -= (event.clientX - drag.x) * 0.006;
  pitch = T.MathUtils.clamp(pitch + (event.clientY - drag.y) * 0.005, 0.17, 1.32);
  drag.set(event.clientX, event.clientY);
});
on(canvas, 'wheel', event => { distance = T.MathUtils.clamp(distance + event.deltaY * 0.009, 5.5, 17); });
function steer(event) {
  const rect = $('stick').getBoundingClientRect();
  stick.set(event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2);
  stick.divideScalar(33).clampLength(0, 1);
  $('stick').firstElementChild.style.transform = 'translate(' + stick.x * 33 + 'px,' + stick.y * 33 + 'px)';
}
on($('stick'), 'pointerdown', event => {
  audio.start();
  $('stick').setPointerCapture(event.pointerId);
  steer(event);
});
on($('stick'), 'pointermove', event => {
  if ($('stick').hasPointerCapture(event.pointerId)) steer(event);
});
on($('stick'), 'lostpointercapture', stopMoving);

const focus = new T.Vector3();
const sight = new T.Ray();
const hit = new T.Vector3();
const gateBounds = new T.Box3(new T.Vector3(-2.5, 0, -7.1), new T.Vector3(2.5, 10, -6.6));
function view() {
  const inspecting = time < glassUntil;
  const below = current === 'nave';
  const inShaft = travel?.lift && time - travel.start > 0.93 && time - travel.start < 5.66;
  hero.body.visible = !inShaft;
  const cameraZoom = inShaft || inspecting ? Math.min(1, camera.aspect) : 1;
  if (camera.zoom !== cameraZoom) {
    camera.zoom = cameraZoom;
    camera.updateProjectionMatrix();
  }
  world.skylight.material.opacity = inspecting && !below ? 0.13 : 1;
  if (inShaft) {
    const eye = pos.y + 1.1;
    camera.position.set(-9.44, eye, -8.5);
    camera.lookAt(-7.38, eye, -8.5);
    return;
  }
  if (travel?.lift && travel.to.y === 0 && time - travel.start >= 5.66) {
    camera.position.set(-8.22, 3.4, -7.3);
    camera.lookAt(0, 0, 2);
    return;
  }
  if (inspecting && below) {
    camera.position.set(0, -8.38, 5.3);
    camera.lookAt(0, 0, 2);
    return;
  }
  if (inspecting) {
    camera.position.set(0, 6.5, 2.4);
    camera.lookAt(0, -8, 2);
    return;
  }
  if (reveal && time - reveal.start > 0.8) {
    camera.position.set(4.8, 5.7, camera.aspect < 0.9 ? 6 : 2);
    camera.lookAt(0, 2, -9.3);
    return;
  }
  const angle = travel ? 0 : yaw;
  const depthTilt = below ? 0 : 0.21 * T.MathUtils.smoothstep(-pos.y, 0, 4);
  const tilt = travel ? 1.43 : Math.min(1.36, pitch + depthTilt);
  const zoom = travel ? 8 : distance * (below ? 0.62 : camera.aspect < 0.8 ? 1.17 : 1);
  focus.copy(pos);
  focus.y += 1.13;
  sight.origin.copy(focus);
  sight.direction.set(Math.sin(angle) * Math.cos(tilt), Math.sin(tilt), Math.cos(angle) * Math.cos(tilt));
  let reach = zoom;
  for (const bounds of world.obstacles) {
    if (sight.intersectBox(bounds, hit)) reach = Math.min(reach, focus.distanceTo(hit) - 0.28);
  }
  if (!bridgeProgress && sight.intersectBox(gateBounds, hit)) reach = Math.min(reach, focus.distanceTo(hit) - 0.28);
  if (reach < 2.5) {
    // At a wall the line of sight pivots up above the avatar.
    sight.direction.y += (2.5 - reach) * 2;
    sight.direction.normalize();
    reach = 3.4;
  }
  sight.at(reach, camera.position);
  camera.lookAt(focus);
}
function label(id, text) {
  if ($(id).textContent !== text) $(id).textContent = text;
}
function updateHud() {
  label('zone', areas[current]);
  label('objective', objective(current, state));
  $('birth').classList.toggle('rung', state.f068_birth_rung);
  $('rest').classList.toggle('rung', state.f068_rest_rung);
  near = '';
  let best = 2.7;
  const labels = prompts(state);
  for (const [id, [x, y, z]] of Object.entries(sites)) {
    const d = Math.hypot(x - pos.x, y - pos.y, z - pos.z);
    if (d < best && labels[id]) {
      best = d;
      near = id;
    }
  }
  $('action').hidden = !near || !!travel || !!reveal || time < glassUntil;
  if (near) label('action', (touch ? '' : 'E　') + labels[near]);
  if (time > messageUntil) $('notice').classList.remove('visible');
}

function mechanisms() {
  world.bridge.rotation.x = (1 - bridgeProgress) * Math.PI / 2;
  world.ladder.visible = state.f068_ladder_down;
  const fall = state.f068_ladder_down ? T.MathUtils.smoothstep(time - ladderStart, 0, 0.9) : 0;
  world.ladder.scale.set(1, Math.max(0.01, fall), Math.max(0.01, fall));
  world.gears.ladder.rotation.z = fall * 4.6;
  world.frost.visible = !state.f068_birth_free;
  world.pin.visible = state.f068_pin !== '已取出';
  if (state.f068_pin === '已裝回') {
    const [x, y, z] = sites.rest;
    world.pin.position.set(x, y + 0.67, z + 0.74);
  } else {
    world.pin.position.set(-17, -6.72, -13.8);
  }
  if (!travel && state.f068_lift_ready) world.lift.position.y = pos.y < -4 ? -8 : 0;
  if (!state.f068_lift_ready) world.lift.position.y = -8;
  world.gears.lift.rotation.z = (world.lift.position.y + 8) / 0.72;
  const amount = reveal ? T.MathUtils.smoothstep(time - reveal.start, 0.95, 1.55) : 1;
  for (const [index, id] of ['rest','birth'].entries()) {
    const active = index ? state.f068_birth_rung : state.f068_rest_rung;
    const movement = active ? (swing?.id === id ? amount : 1) : 0;
    world.bolts[index].position.x = (index ? 1 : -1) * (2.2 + 1.6 * movement);
    const gear = index ? world.gears.east : world.gears.west;
    gear.rotation.z = (index ? -1 : 1) * (movement * 1.43 + bridgeProgress * 4.9);
    const age = swing ? time - swing.start : 0;
    const energy = swing?.id === id ? Math.exp(-age * 0.65) : 0;
    const angle = Math.sin(age * 5) * energy;
    world.bells[id].rotation.x = angle * 0.48;
    world.gears[id].rotation.z = -angle * 0.77;
    const repaired = index ? state.f068_birth_free : state.f068_pin === '已裝回';
    world.bells[id].clapper.rotation.x = repaired ? Math.sin(age * 5 + 1.5) * energy * 0.34 : 0.59;
  }
}

// The repository's offline r170 build predates core Timer. Keep identical
// timestamps and the same delta cap when using its WebGL renderer.
class FrameTimer {
  update(timestamp) {
    this.delta = (timestamp - (this.previous ?? timestamp)) / 1000;
    this.previous = timestamp;
  }
  getDelta() { return this.delta; }
}
const timer = T.Timer ? new T.Timer() : new FrameTimer();
function frame(timestamp) {
  timer.update(timestamp);
  const dt = Math.min(timer.getDelta(), 0.05);
  if (dialog.open || document.hidden) return;
  time += dt;
  const oldX = pos.x, oldZ = pos.z;
  advance(dt);
  const moved = Math.hypot(pos.x - oldX, pos.z - oldZ);
  footstep += moved;
  if (footstep > 0.93) {
    audio.tone(pos.y < 0 ? 90 : 130, 0.035, 0.12);
    footstep = 0;
  }
  hero.walk(time, moved, moved > 0.001);
  const hideMarkers = time < glassUntil || !!travel || !!reveal;
  world.animate(time, dt, pos, state, current, hideMarkers);
  audio.update(time, pos.y, current);
  mechanisms();
  view();
  updateHud();
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);

export function dispose() {
  renderer.setAnimationLoop(null);
  events.abort();
  audio.dispose();
  const resources = new Set();
  scene.traverse(obj => {
    if (obj.isInstancedMesh) obj.dispose();
    if (obj.geometry) resources.add(obj.geometry);
    if (obj.material) {
      resources.add(obj.material);
      for (const value of Object.values(obj.material)) if (value?.isTexture) resources.add(value);
    }
  });
  for (const item of resources) item.dispose();
  world.sun.shadow.dispose();
  timer.dispose?.();
  renderer.dispose();
}
on(window, 'pagehide', event => { if (!event.persisted) dispose(); });
