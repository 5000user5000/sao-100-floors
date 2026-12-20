// Floor 068 · MIT · AI-assisted · @5000user5000
import * as T from '../floor-041/three.module.min.js';
import { areas, paths, sites, ground, elevation, initial, readProgress, both, prompts, objective, inscriptions, en, t } from './routes.js';
import { buildWorld } from './world.js';
import { traveler } from './traveler.js';
import { soundscape } from './sound.js';
import { encounter, actions } from './encounter.js';
import { ashHound } from './hound.js';
import { bladeEffects } from './blade-effects.js';
import { conversation } from './story.js';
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
const fight = encounter({
  hero, hound: ashHound(scene), fx: bladeEffects(scene), state, audio, save, notice, stopMoving,
});
const events = new AbortController();
const on = (target, name, handler) => target.addEventListener(name, handler, { signal: events.signal });
const keys = new Set();
const stick = new T.Vector2();
const touch = matchMedia('(any-pointer: coarse)').matches;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let yaw, pitch, distance;
let current = 'square', near = '', time = 0, messageUntil = 0;
let travel, reveal, swing;
let glassUntil = 0;
let ladderStart = -1;
let bridgeProgress = both(state) ? 1 : 0;
let footstep = 0;
let story;
let combatFocus = 0;
let locked = false;
let inCombat = false;
let cameraYaw = 0;
let explorationYaw = 0;

function targetYaw() {
  return Math.atan2(pos.x - fight.enemy.x, pos.z - fight.enemy.z);
}

function followTarget(dt) {
  if (fight.status.active !== inCombat) {
    inCombat = fight.status.active;
    locked = inCombat && !touch;
    // South enters the yard, but S backs out once locked. Require a fresh press.
    if (!touch) {
      if (inCombat) explorationYaw = yaw;
      else yaw = explorationYaw;
      stopMoving();
    }
  }
  const delta = (locked ? targetYaw() : yaw) - cameraYaw;
  const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
  cameraYaw += T.MathUtils.damp(0, turn, 8, dt);
}

function releaseMouse() {
  if (document.pointerLockElement === canvas) document.exitPointerLock();
}

document.documentElement.lang = en ? 'en' : 'zh-Hant';
document.title = t('第 68 層・鐸瓦倫 | 雙鐘開橋機制原型', 'Dolvarren 068 | Twin Bells Mechanism Prototype');
$('floor').textContent = t('鐸瓦倫　/　機制原型', 'DOLVARREN / PROTOTYPE');
$('birth').textContent = t('初誕之鐘', 'Birth');
$('rest').textContent = t('長眠之鐘', 'Rest');
$('audio').textContent = t('音效 開', 'Sound on');
$('map').textContent = t('地圖', 'Map');
$('menu').ariaLabel = t('操作與設定', 'Help and options');
$('close').ariaLabel = t('關閉', 'Close');
$('controls').textContent = t('WASD 移動　點擊跟隨滑鼠　Esc 釋放　E 互動　M 地圖', 'WASD Move　Click to look　Esc Release　E Use　M Map');
$('home').textContent = t('返回廣場', 'Return to plaza');
$('reset').textContent = t('重置進度', 'Reset progress');
$('opponent').textContent = t('灰燼獵犬', 'Ash Hound');
$('cut').textContent = (touch ? '' : 'J　') + t('揮劍', 'Strike');
$('evade').textContent = (touch ? '' : 'Space　') + t('閃避', 'Dodge');

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.25 : 1.55));
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  if (dialog.open && story) frameStory();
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
    // 任務與戰鬥提示會輪替，存檔警告保留到下次寫入成功。
    $('saveWarning').textContent = t('進度未儲存，僅限本次遊玩。', 'Not saved. Progress is limited to this session.');
    return;
  }
  $('saveWarning').textContent = '';
}
function resetView() {
  yaw = 0;
  explorationYaw = 0;
  pitch = 0.26;
  distance = 10.4;
}
function arrive() {
  fight.reset();
  combatFocus = 0;
  inCombat = locked = false;
  cameraYaw = 0;
  stopMoving();
  $('notice').classList.remove('visible');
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
  if (!near || travel || reveal || dialog.open || fight.status.active || time < glassUntil) return;
  audio.start();
  if (near === 'tracks') {
    if (fight.canReplay) fight.rematch();
    return;
  }
  if (near === 'oven' || near === 'desk' || (near === 'mason' && !state.f068_rubbing)) {
    showStory(near);
    return;
  }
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
    notice(t('北往名冊庫。井南有石階通往聖堂，再往南是獵犬出沒的糧院。', 'North to the registry. South to the nave steps, then the hound’s yard.'));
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
  const size = Math.max(1, Math.hypot(x, z));
  const heading = locked ? targetYaw() : yaw;
  const ux = (x * Math.cos(heading) + z * Math.sin(heading)) / size;
  const uz = (z * Math.cos(heading) - x * Math.sin(heading)) / size;
  if (fight.status.active) {
    fight.advance(dt, ux, uz, move);
    return;
  }
  const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 8 : 5.3) * dt;
  const dx = ux * speed;
  const dz = uz * speed;
  if (dx || dz) {
    glassUntil = 0;
    hero.body.rotation.y = Math.atan2(-dx, -dz);
    move(dx, 0);
    move(0, dz);
  }
}

function frameStory() {
  const [x, y, z] = sites[story.id];
  const narrow = camera.aspect < 1.12;
  const tablet = story.id === 'mason';
  const side = Math.sign(x);
  hero.body.visible = false;
  world.animate(time, 0, pos, state, current, true);
  if (story.flag === 'f068_lorn' && state.f068_lorn) {
    camera.position.set(x + 0.3, y + 0.72, z - (narrow ? 5.5 : 3.9));
    camera.lookAt(x + 0.3 - (narrow ? 0 : 1.15), y + (narrow ? -0.19 : 0.57), z - 1.3);
  } else if (tablet) {
    camera.position.set(x + 0.24, y + 1.13, z + (narrow ? 2.72 : 2.16));
    camera.lookAt(x + (narrow ? 0 : 0.85), y + (narrow ? 0.47 : 1), z);
  } else {
    camera.position.set(x - side * 1.24, y + 1.62, z - 2.41);
    camera.lookAt(x - (narrow ? 0 : 1.16), y + (narrow ? 0.91 : 1.24), z);
  }
  renderer.render(scene, camera);
}
function showStory(id) {
  stopMoving();
  story = { ...conversation(id, state), id };
  dialog.classList.add('conversation');
  frameStory();
  $('notice').classList.remove('visible');
  $('plan').hidden = true;
  $('options').style.display = 'none';
  $('choices').hidden = false;
  $('accept').hidden = !story.flag;
  $('accept').textContent = story.choice ?? '';
  $('later').textContent = story.flag ? t('稍後再來', 'Maybe later') : t('告別', 'Leave');
  $('heading').textContent = story.title;
  $('help').textContent = story.text;
  releaseMouse();
  dialog.showModal();
}
on($('accept'), 'click', () => {
  if (!story?.flag) return;
  state[story.flag] = true;
  audio.rustle(1600, 0.09, 0.46);
  save();
  if (story.flag === 'f068_lorn') {
    audio.tone(293.66, 0.07, 1.4);
    audio.tone(440, 0.06, 1.6, 0.34);
    $('accept').hidden = true;
    $('later').textContent = t('離開爐邊', 'Leave the oven');
    $('later').focus();
    $('heading').textContent = t('爐邊的倒字　·　完成', 'Upside Down · Complete');
    $('help').textContent = story.result;
    frameStory();
    return;
  }
  notice(story.result, 6);
  dialog.close();
});
on($('later'), 'click', () => dialog.close());
on(dialog, 'close', () => {
  story = null;
  dialog.classList.remove('conversation');
});

function showPanel(map) {
  if (dialog.open) { dialog.close(); return; }
  stopMoving();
  $('choices').hidden = true;
  $('heading').textContent = map ? t('鐸瓦倫・路線圖', 'Dolvarren · Routes') : t('鐘聲相應之地', 'Where Bells Answer');
  $('plan').hidden = !map;
  $('options').style.display = map ? 'none' : 'flex';
  $('help').textContent = map ? t('金色圓點是你的位置。藍色虛線通往井下聖堂。舊井街向南走到底可挑戰獵犬。', 'Gold marks your position. The blue trail leads to the nave. South of the well lies the hound’s yard.')
    : t('WASD 或方向鍵移動，Shift 奔跑。點擊場景後移動滑鼠轉向，Esc 釋放，也可拖曳轉向。滾輪縮放，R 回正。E 互動，M 地圖。手機用左下搖桿移動，點選畫面按鍵。\n\n桌機進院自動鎖敵（◎），中鍵切換。鎖定時 W 接近、S 後退、A/D 環繞。J 或輕點畫面揮劍，搭配方向按空白鍵閃避。綠條是體力，停手就會恢復。向北越過石檻可撤退。\n\n沿廣場東西石階找鐘，向南回聚落。進度自動儲存在此瀏覽器。', 'Move with WASD, arrows or the touch stick. Shift runs. Click to enable mouse look, Esc to release, or drag to look. Scroll to zoom, R to face north. E to interact, M for map.\n\nDesktop auto-locks (◎). Middle-click to toggle. W approaches, S backs away, A/D circle. J or tap to strike. Space plus a direction to dodge. Rest to refill the green stamina bar. Retreat over the north sill.\n\nEast and west to the bells, south to the settlement. Progress saves in this browser.');
  if (map) {
    drawMap();
    const rubbing = state.f068_lorn ? t('孩子已寫下洛恩的名字', 'The child wrote Lorn’s name')
      : state.f068_rubbing ? t('帶拓片回聚落找米拉', 'Bring the rubbing to Mira')
      : state.f068_paper ? t('去舊井街拓碑', 'Copy the well tablet') : t('向南找米拉或奧倫', 'Find Mira or Oren in the south');
    $('help').textContent += '\n' + t('爐邊的倒字　·　', 'Upside Down · ') + rubbing;
    if (state.f068_hound_cleared) $('help').textContent += '\n' + t('獵犬已擊退　·　院口石檻可再戰', 'Hound defeated · Rematch at the yard entrance');
  }
  releaseMouse();
  dialog.showModal();
}
function drawMap() {
  const g = $('plan').getContext('2d');
  g.clearRect(0, 0, 620, 550);
  g.save();
  g.translate(310, 322);
  g.scale(8, 8);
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
  for (const [id, x, z] of [['square',0,1],['hearth',0,21],['tower',17,-13],['archive',-17,-13],['vault',-23,-31],['court',23,5],['well',-23,5],['nave',-9,13],['hall',0,-21],['yard',-24,18]]) {
    g.fillStyle = id === 'yard' && !state.f068_hound_cleared ? '#ff997b' : '#f9edda';
    g.fillText(areas[id], 310 + x * 8, 322 + z * 8, 151);
  }
  g.fillStyle = '#ffcf68';
  for (const id of ['birth', 'rest', 'pin', 'ladder', 'lift']) {
    const [x, , z] = sites[id];
    if (id === 'pin' && state.f068_pin !== '門栓') continue;
    g.fillText('◆', 310 + x * 8, 322 + (z - 1.7) * 8);
  }
  g.beginPath();
  g.arc(310 + pos.x * 8, 322 + pos.z * 8, 8, 0, Math.PI * 2);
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
function isEditing(target) {
  return target instanceof HTMLElement &&
    (target.isContentEditable || target.matches('input, textarea, select'));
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
on(document, 'pointerlockchange', () => {
  if (document.pointerLockElement !== canvas) stopMoving();
});
on(document, 'visibilitychange', stopMoving);
on(document, 'focusin', e => {
  if (e.composedPath().some(isEditing)) stopMoving();
});
on(window, 'keydown', e => {
  if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey ||
      isEditing(document.activeElement) || e.composedPath().some(isEditing) ||
      document.querySelector('.sao-ls-overlay')) return;
  if (e.code === 'KeyM' && !e.repeat) {
    showPanel(true);
    return;
  }
  if (dialog.open) return;
  if (fight.status.active && e.code === 'Space') {
    if (document.activeElement?.matches('button:focus-visible, a:focus-visible')) return;
    e.preventDefault();
  }
  if (e.repeat) return;
  audio.start();
  keys.add(e.code);
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyJ') fight.request('cut');
  if (e.code === 'Space') fight.request('evade');
  if (e.code === 'KeyR') resetView();
});
on(window, 'keyup', e => keys.delete(e.code));
on($('action'), 'click', interact);
for (const id of ['cut', 'evade']) {
  const button = $(id);
  const act = () => {
    audio.start();
    fight.request(id);
  };
  // A second finger on a combat button may never produce a click.
  on(button, 'pointerdown', e => {
    if (e.button === 0 && !button.disabled) act();
  });
  on(button, 'click', e => {
    if (e.detail === 0) act(); // Keyboard and assistive activation.
  });
}
on($('map'), 'click', () => showPanel(true));
on($('menu'), 'click', () => showPanel(false));
on($('close'), 'click', () => dialog.close());
on($('audio'), 'click', () => {
  $('audio').textContent = audio.toggle() ? t('音效 關', 'Muted') : t('音效 開', 'Sound on');
});
on($('home'), 'click', () => { arrive(); dialog.close(); });
on($('reset'), 'click', () => {
  if (!confirm(t('清除雙鐘、捷徑、拓片與獵犬進度？', 'Reset bells, shortcuts, rubbing and hound progress?'))) return;
  Object.assign(state, initial());
  save();
  arrive();
  dialog.close();
  $('notice').classList.remove('visible');
});
const drag = new T.Vector2();
const press = new T.Vector2();
let tapped = false;
on(canvas, 'pointerdown', event => {
  if (event.button === 1 && fight.status.active && !touch) {
    event.preventDefault();
    if (locked) yaw = cameraYaw;
    locked = !locked;
    stopMoving();
    return;
  }
  if (event.button !== 0) return;
  audio.start();
  if (locked) {
    fight.request('cut');
    return;
  }
  if (document.pointerLockElement === canvas) {
    if (fight.status.active) fight.request('cut');
    return;
  }
  drag.set(event.clientX, event.clientY);
  press.copy(drag);
  tapped = fight.status.active && event.button === 0;
  canvas.setPointerCapture(event.pointerId);
});
on(canvas, 'pointerup', event => {
  if (event.button !== 0 || !canvas.hasPointerCapture(event.pointerId)) return;
  if (!touch && !dialog.open && !fight.status.active && press.distanceToSquared(drag) <= 36) {
    canvas.requestPointerLock?.()?.catch(() => {}); // Drag remains available if denied.
  }
  if (tapped) fight.request('cut');
  tapped = false;
});
function look(dx, dy) {
  if (locked || dialog.open) return;
  yaw -= dx * 0.006;
  cameraYaw -= dx * 0.006;
  pitch = T.MathUtils.clamp(pitch + dy * 0.005, 0.17, 1.32);
}
on(document, 'mousemove', event => {
  if (document.pointerLockElement === canvas) look(event.movementX, event.movementY);
});
on(canvas, 'pointermove', event => {
  if (!canvas.hasPointerCapture(event.pointerId) || document.pointerLockElement === canvas) return;
  look(event.clientX - drag.x, event.clientY - drag.y);
  drag.set(event.clientX, event.clientY);
  if (press.distanceToSquared(drag) > 36) tapped = false;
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
  const angle = travel ? 0 : cameraYaw;
  const depthTilt = below ? 0 : 0.21 * T.MathUtils.smoothstep(-pos.y, 0, 4);
  const hearthTilt = T.MathUtils.smoothstep(pos.z, 12, 19) * T.MathUtils.smoothstep(pos.y, -1, 0);
  const tilt = travel ? 1.43 : Math.min(1.36, pitch + depthTilt + combatFocus * 0.21 + hearthTilt * 0.23);
  const zoom = travel ? 8 : distance * (below ? 0.62 : camera.aspect < 0.8 ? 1.17 : 1) * (1 - combatFocus * 0.23);
  focus.copy(pos);
  focus.lerp(fight.enemy, combatFocus * 0.42);
  focus.y += 1.13 - combatFocus * 0.28;
  sight.origin.copy(focus);
  sight.direction.set(Math.sin(angle) * Math.cos(tilt), Math.sin(tilt), Math.cos(angle) * Math.cos(tilt));
  const separation = fight.status.active ? pos.distanceTo(fight.enemy) : 0;
  let reach = Math.max(zoom, combatFocus * (separation + 3) / Math.min(1, camera.aspect * 1.31));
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
  if (fight.status.flash && !reducedMotion.matches) {
    camera.position.x += Math.sin(time * 87) * fight.status.flash ** 2 * 0.57;
  }
  camera.lookAt(focus);
}
function label(id, text) {
  if ($(id).textContent !== text) $(id).textContent = text;
}
function updateHud() {
  label('zone', areas[current]);
  const duel = fight.status;
  $('duel').hidden = !duel.active;
  $('quest').hidden = $('controls').hidden = duel.active;
  $('wound').style.opacity = Math.min(1, duel.flash * 2.7);
  $('wound').classList.toggle('critical', duel.active && duel.hp < 20);
  if (duel.active) {
    label('hp-value', String(duel.hp));
    label('cue', fight.cue());
    if (!touch) label('opponent', t('灰燼獵犬', 'Ash Hound') + (locked ? ' ◎' : ''));
    $('cue').classList.toggle('danger', duel.phase === 'windup');
    for (const [id, value] of [['hp', duel.hp], ['stamina', duel.stamina], ['hound-hp', duel.enemy]]) {
      $(id).style.transform = 'scaleX(' + value / 100 + ')';
    }
    $('cut').disabled = duel.stamina < actions.cut.cost || !duel.hp;
    $('evade').disabled = duel.stamina < actions.evade.cost || !duel.hp;
    $('action').hidden = true;
    near = '';
    if (time > messageUntil) $('notice').classList.remove('visible');
    return;
  }
  label('objective', objective(current, state));
  $('birth').classList.toggle('rung', state.f068_birth_rung);
  $('rest').classList.toggle('rung', state.f068_rest_rung);
  near = '';
  let best = 2.7;
  const labels = prompts(state);
  for (const [id, [x, y, z]] of Object.entries(sites)) {
    if (id === 'tracks' && !fight.canReplay) continue;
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
  const elapsed = Math.min(timer.getDelta(), 0.05);
  if (document.hidden) return;
  if (dialog.open) {
    if (story) {
      time += elapsed;
      audio.update(time, pos.y, current, false);
      frameStory();
    }
    return;
  }
  const dt = fight.delta(elapsed);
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
  fight.animate(time, dt);
  followTarget(dt);
  combatFocus = T.MathUtils.damp(combatFocus, fight.status.active ? 1 : 0, 6, dt);
  const hideMarkers = time < glassUntil || !!travel || !!reveal || fight.status.active;
  world.animate(time, dt, pos, state, current, hideMarkers);
  audio.update(time, pos.y, current, fight.status.active && fight.status.hp < 20);
  mechanisms();
  view();
  updateHud();
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);

export function dispose() {
  releaseMouse();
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
