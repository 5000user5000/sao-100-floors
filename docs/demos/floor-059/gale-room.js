// The boss room of floor 59: draws the fight of gale-fight.js, takes the input and shows the state. Marks on the ground, shake,
// sword trail, status layer, joystick, sound and music are the shared modules.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { createGroundWarn } from '../../shared/ground-warn/ground-warn.js';
import { createFeel, browserVibrate, hitStop } from '../../shared/feel/feel.js';
import { createSwordTrail } from '../../shared/sword-trail/sword-trail.js';
import { createSeeThrough } from '../../shared/camera/see-through.js';
import { createStatusHud } from '../../shared/status-hud/status-hud.js';
import { joystick } from '../../shared/status-hud/frame.js';
import { createSharedSfx } from '../../shared/audio/sfx-player.js';
import { BgmCrossfader } from '../../shared/audio/bgm-player.js';
import { PBR_BASE, loadPbrSet, loadPlayer } from './danac-assets.js';
import { createDanacSky } from './danac-sky.js';
import { buildHorizon, SPIRE } from './danac-horizon.js';
import { ARENA, boundStair, buildArena, winchAt } from './gale-arena.js';
import { createGaleKnight } from './gale-knight.js';
import { createFight, RULES } from './gale-fight.js';

const MOVES = { cleave: '順風切斬', sweep: '鐵翼掃風', drop: '風壓墜擊', counter: '飛輪反震' };
const TIPS = { cleave: '往旁邊閃，別順著風直線逃', sweep: '繞到沒有下壓的那一側', drop: '離開地上的圓影', counter: '停手！飛輪反轉時砍它會被彈開' };
const SOUNDS = {
  swing: { file: 'combat-slash-steel.ogg', gain: 0.5 }, hit: { file: 'combat-impact-blunt.ogg', gain: 0.6 }, wheel: { file: 'combat-parry-clang.ogg', gain: 0.8 }, hurt: 'combat-hit.ogg', tell: { file: 'combat-attack-tell.ogg', gain: 0.8 },
  slam: { file: '../boss_slam.ogg', gain: 0.9 }, step: { file: '../boss_step.ogg', gain: 0.45 }, dodge: { file: 'combat-dodge.ogg', gain: 0.6 }, broken: 'combat-guard-break.ogg', gate: { file: '../boss_gate_open.ogg', gain: 0.7 }, heal: { file: 'gather-complete.ogg', gain: 0.6 }
};
const $ = (id) => document.getElementById(id), clamp = THREE.MathUtils.clamp;

export async function startGaleRoom(canvas) {
  const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, 0.2, 2600);
  scene.background = new THREE.Color(0x8794a1);
  scene.fog = new THREE.FogExp2(0x8794a1, 0.004);
  const hemi = new THREE.HemisphereLight(0xb7c6d6, 0x4a4f55, 1.2), sun = new THREE.DirectionalLight(0xe9eef5, 2.2);
  sun.position.set(-60, 42, 48);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 10, far: 420 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(hemi, sun);
  const pmrem = new THREE.PMREMGenerator(renderer);
  new RGBELoader().load(`${PBR_BASE}aincrad_sky_1k.hdr`, (hdr) => { scene.environment = pmrem.fromEquirectangular(hdr).texture; hdr.dispose(); pmrem.dispose(); }, undefined, () => pmrem.dispose());

  const textures = new THREE.TextureLoader(), set = (name) => loadPbrSet(textures, name);
  const arena = buildArena(scene, set);
  buildHorizon(scene, { y: -SPIRE.deck, centre: SPIRE, spire: false, eye: SPIRE.deck });
  // The ceiling keeps the sky's light off, so the work lamps light the ring from above
  const lamps = new THREE.SpotLight(0xffd9a8, 1500, 90, 1.05, 0.6, 1.7);
  lamps.position.set(0, ARENA.ceiling - 2, 0);
  scene.add(lamps, lamps.target);

  const knight = createGaleKnight(loadPbrSet(textures, 'dark_iron', 4, 4));
  scene.add(knight.root);
  const sight = createSeeThrough({ tubeBase: 0.35, tubeGrow: 0.75 }); // the knight opens where it hides the player
  for (const m of Object.values(knight.material)) sight.patch(m);

  let sky = null;
  createDanacSky({ renderer, scene, camera, sun, hemi, look: 'gust', quality: new URLSearchParams(location.search).get('sky') || 'auto' })
    .then((s) => { s.setLook('gust'); sky = s; scene.background = null; })
    .catch((error) => console.warn('共用天空未載入，沿用單色背景', error));

  // ── Rules, with the drawn feet and flywheel ─────────────────────────
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  const around = (px, pz, [ax, az, bx, bz, half]) => {
    const ux = bx - ax, uz = bz - az, q = clamp(((px - ax) * ux + (pz - az) * uz) / (ux * ux + uz * uz || 1), 0, 1), dx = px - ax - ux * q, dz = pz - az - uz * q, d = Math.hypot(dx, dz);
    return { dx, dz, d, gap: d - half };
  };
  const fight = createFight({
    winches: Array.from({ length: ARENA.gates }, (_, i) => winchAt(i)),
    hooks: {
      feet: () => [0, 1].map((i) => { knight.ankleAt(i, v); return [v.x, v.z]; }),
      gap: (i) => around(fight.p.x, fight.p.z, knight.foot(i)).gap,
      wheel: () => { knight.wheelAt(v); return [v.x, v.z]; },
      bound: (p, ring) => {
        if (mode === 'look' && arena.stairOpen) return boundStair(p, ring);
        const r = Math.hypot(p.x, p.z); p.y = 0; if (r > ring) { p.x *= ring / r; p.z *= ring / r; }
      },
      push: (p) => { // round the feet and the lowered blades
        if (p.y > 1) return;
        for (let pass = 0; pass < 2; pass++) for (const s of knight.solids()) { const o = around(p.x, p.z, s), room = s[4] + 0.35; if (o.d < room) { if (o.d > 1e-3) { p.x += o.dx / o.d * (room - o.d); p.z += o.dz / o.d * (room - o.d); } else p.z += room; } }
      }
    }
  });
  const { p, b } = fight, body = new THREE.Group();
  let rig = null, mode = 'menu', phase = 0, stride = 0; // mode: menu, fight, look, paused
  scene.add(body);
  loadPlayer().then((r) => { rig = r; if (r) { body.add(r.group); r.draw?.(mode === 'fight'); } }).catch((error) => console.warn('玩家模型未載入', error));

  const warn = createGroundWarn({ THREE, scene, calm: calmMotion }), feel = createFeel({ vibrate: browserVibrate(), reducedMotion: calmMotion });
  const trail = createSwordTrail({ THREE, scene, camera, colors: { player: { color: '#8fd0ff', inner: 0.35 }, blade: { color: '#dfe8f2', inner: 0.3 } }, level: touch ? 'phone' : 'full' });
  const hud = createStatusHud({ name: 'floor-059', labels: { level: '' }, colors: { foe: '#e8a24a', foeWeak: '#7deaff' }, foldAfter: 25 });

  // ── Sound ───────────────────────────────────────────────────────────
  let audio = null, sound = true;
  const sfx = createSharedSfx({ map: SOUNDS, getContext: () => audio, isEnabled: () => sound });
  const music = new BgmCrossfader({ tracks: { boss: '../floor-001/audio/floor-001-boss-illfang.ogg' }, baseVolumes: { boss: 0.42 } });
  function wake() { if (audio) return; try { audio = new AudioContext(); sfx.preload(); music.unlock(); } catch { audio = null; } }
  function setSound(on) { sound = on; music.setMuted(!on); $('sound').textContent = on ? '聲音：開' : '聲音：關'; $('sound').setAttribute('aria-pressed', on); }

  // ── Input ───────────────────────────────────────────────────────────
  const keys = {}, stick = { x: 0, y: 0 }, once = { attack: false, dodge: false, heal: false };
  let camYaw = 0.2, camPitch = -0.12, camDist = 8, drag = null, follow = true, idleLook = 9, holdF = false;
  const locked = () => document.pointerLockElement === canvas, playing = () => mode === 'fight' || mode === 'look';
  const look = (dx, dy) => { camYaw -= dx * 0.0042; camPitch = clamp(camPitch + dy * 0.0034, -0.75, 1.2); if (Math.abs(dx) > 1) idleLook = 0; };
  const drop = () => { for (const k in keys) keys[k] = false; stick.x = stick.y = 0; holdF = false; drag = null; };
  addEventListener('keydown', (e) => {
    if (!playing() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest?.('button, a, input') && ['Space', 'Enter'].includes(e.code)) return;
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    if (!e.repeat) { if (e.code === 'KeyJ') once.attack = true; if (e.code === 'Space') once.dodge = true; if (e.code === 'KeyR') once.heal = true; if (e.code === 'KeyQ') { follow = !follow; say(follow ? '鏡頭：跟隨 Boss' : '鏡頭：自由'); } if (e.code === 'KeyP' || (e.code === 'Escape' && !locked())) pause(); }
    keys[e.code] = true;
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', () => { drop(); if (mode === 'fight') pause(); });
  let held = false; // a late answer to an older request must not pause the fight
  document.addEventListener('pointerlockchange', () => { if (locked()) held = true; else if (held) { held = false; if (mode === 'fight') pause(); } });
  canvas.addEventListener('pointerdown', (e) => { if (!playing()) return; if (locked()) { if (e.button === 0) once.attack = true; return; } if (mode === 'fight' && e.pointerType === 'mouse') grab(); if (!drag) drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, at: performance.now(), mouse: e.pointerType === 'mouse' }; });
  addEventListener('pointermove', (e) => {
    if (locked()) { look(e.movementX, e.movementY); return; }
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far += Math.hypot(dx, dy); drag.x = e.clientX; drag.y = e.clientY; look(dx * 1.3, dy * 1.2);
  });
  const release = (e) => { if (drag?.id !== e.pointerId) return; if (drag.mouse && drag.far < 6 && performance.now() - drag.at < 300) once.attack = true; drag = null; };
  addEventListener('pointerup', release); addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (e) => { camDist = clamp(camDist + e.deltaY * 0.01, 3.5, 42); }, { passive: true });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
  joystick($('stick'), ({ id, phase: ph, value }) => { const n = ph === 'start' ? value : 0; if (id === 'move.right' && (n || stick.x > 0)) stick.x = n; if (id === 'move.left' && (n || stick.x < 0)) stick.x = -n; if (id === 'move.forward' && (n || stick.y > 0)) stick.y = n; if (id === 'move.back' && (n || stick.y < 0)) stick.y = -n; }, 36, playing);
  for (const node of document.querySelectorAll('[data-do]')) {
    node.addEventListener('pointerdown', (e) => { e.preventDefault(); if (node.dataset.do === 'hold') { holdF = true; node.setPointerCapture(e.pointerId); } else once[node.dataset.do] = true; });
    if (node.dataset.do === 'hold') for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) node.addEventListener(n, () => { holdF = false; });
  }

  // ── Pages ───────────────────────────────────────────────────────────
  const menu = $('menu');
  function show(title, text, primary) {
    drop(); $('menu-title').textContent = title; $('menu-text').textContent = text; $('go').textContent = primary;
    if (document.pointerLockElement) document.exitPointerLock();
    document.body.dataset.mode = mode; if (!menu.open) menu.showModal(); $('go').focus();
  }
  const grab = () => { if (!touch) try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* drag to look instead */ } };
  function pause() { if (mode !== 'fight') return; mode = 'paused'; music.setIntensity(0.4); show('暫停', '準備好再繼續。', '繼續戰鬥'); }
  let fought = false;
  function enter() { // the button of the page: begin, go on, or again
    wake(); held = false; if (menu.open) menu.close();
    if (mode === 'paused') { mode = 'fight'; music.setIntensity(1); }
    else {
      mode = 'fight'; fight.reset(fought); fought = true; knight.show({ wings: true, guard: true }); knight.root.position.set(0, 0, 0); knight.root.rotation.y = 0; knight.pose('statue'); knight.snap(); knight.spin = 0;
      camYaw = 0.2; camPitch = -0.12; camDist = 8; first = true; rig?.draw?.(true); numbers.length = 0; for (let i = 0; i < ARENA.gates; i++) arena.setGate(i, 0); setStair(false, true); music.play('boss');
    }
    document.body.dataset.mode = mode; canvas.focus(); grab();
  }
  menu.addEventListener('cancel', (e) => { e.preventDefault(); if (mode === 'paused') enter(); });
  $('go').addEventListener('click', enter);
  $('look').addEventListener('click', () => { wake(); if (menu.open) menu.close(); mode = 'look'; fight.b.state = 'sleep'; knight.root.position.set(0, 0, 0); knight.root.rotation.y = 0; p.x = 0; p.z = 23; p.hp = RULES.player.hp; warn.hide(); rig?.draw?.(false); music.stop(); first = true; document.body.dataset.mode = mode; pose('statue'); });
  function setStair(on, now) { arena.openStair(on, now); $('stair').textContent = on ? '關閉往第 60 層的樓梯' : '打開往第 60 層的樓梯'; $('stair').setAttribute('aria-pressed', on); if (!on) p.y = 0; }
  let stairOn = false;
  $('stair').addEventListener('click', () => { stairOn = !stairOn; setStair(stairOn, false); say(stairOn ? '柵門升起。樓梯在場地正北，沿外圍往上走。' : '柵門放下。', 4); });
  $('leave-look').addEventListener('click', () => { stairOn = false; setStair(false, true); mode = 'menu'; intro(); });
  $('sound').addEventListener('click', () => setSound(!sound));
  $('pause').addEventListener('click', pause);
  const intro = () => show('斷風鐵翼・風脊調律者', '砍斷腳踝關節讓它跪下，再打胸口的飛輪。關上兩扇迎風閘，它就借不到風。', '開始挑戰');

  // ── From the rules to the picture ───────────────────────────────────
  let t = 0, first = true, stop = 0, message = '', messageLeft = 0, spin = 0, pace = 2.6;
  const numbers = []; let numberId = 0;
  const say = (text, seconds = 3) => { message = text; messageLeft = seconds; };
  const float = (value, heavy, at) => { numbers.push({ id: ++numberId, value: String(value), heavy, at: at.clone(), age: 0 }); if (numbers.length > 8) numbers.shift(); };
  const SPIN = { stop: 0, on: 9, back: -34, slow: 2.5 };
  const chest = () => v.set(p.x, 1.2, p.z);
  const on = {
    enter() { say('南側鐵門落鎖，風閘正在拉開……', 4); sfx.play('gate'); },
    spread() { knight.pose('spread'); pace = 5; for (let i = 0; i < ARENA.gates; i++) arena.setGate(i, 1); feel.emit('slam'); sfx.play('slam'); },
    start() { say('先砍腳踝！琥珀色條是關節的耐久。', 5); },
    tell({ move }) {
      warn.show({ ...fight.area, color: move === 'counter' ? '#ffb020' : undefined }); say(`${MOVES[move]}：${TIPS[move]}`, 2.4); sfx.play('tell', { pitch: move === 'drop' ? 0.8 : 1 });
      pace = 5.5; knight.pose({ cleave: 'cleave', sweep: 'sweep', drop: 'aloft', counter: 'counter' }[move], { flip: move === 'sweep' && b.side < 0 });
    },
    act({ move }) { if (move === 'counter') return; warn.land(); pace = 14; knight.pose({ cleave: 'cleaved', sweep: 'swept', drop: 'landed' }[move], { flip: move === 'sweep' && b.side < 0 }); if (move === 'drop') { feel.emit('slam'); sfx.play('slam'); } else sfx.play('swing', { pitch: 0.6, gain: 1.6 }); },
    land({ move }) { if (move === 'counter') warn.cancel(); if (move === 'sweep') feel.emit('heavy'); },
    kneel() { warn.cancel(); pace = 4; knight.pose('kneel'); feel.emit('slam'); sfx.play('broken'); say('關節斷了！繞到正面打胸口的飛輪！', 4); },
    rise() { pace = 3; knight.pose('idle', { step: true }); say('它站起來了，退開！', 2); },
    hit({ at, heavy, value }) {
      if (at === 'wheel') knight.wheelAt(v); else { knight.ankleAt(at, v); v.lerp(chest().clone().setY(0.9), 0.45); }
      feel.landed({ heavy }); stop = calmMotion ? 0 : hitStop({ heavy }) / 60; sfx.play(at === 'wheel' ? 'wheel' : 'hit', { pitch: 0.92 + Math.random() * 0.16 });
      trail.mark(v, w.set(Math.cos(p.yaw), 0.3, -Math.sin(p.yaw)), heavy, 'player'); float(value, heavy, v);
    },
    bounced() { sfx.play('wheel', { pitch: 0.7 }); say('被飛輪反震彈開！看到火花就停手。', 3); },
    hurt({ amount }) { feel.emit('hurt'); sfx.play('hurt'); float(`-${amount}`, false, chest().setY(2)); $('flash').animate?.([{ opacity: 0.5 }, { opacity: 0 }], calmMotion ? 1 : 420); },
    swing() { sfx.play('swing', { pitch: 0.95 + Math.random() * 0.12 }); }, dodge() { sfx.play('dodge'); }, healing() { say('使用回復結晶……別被打中', 1.4); }, healed() { sfx.play('heal'); say('HP 回復', 1.5); },
    shut({ gate, calm }) { arena.setGate(gate, 0); sfx.play('gate'); say(calm ? '兩扇迎風閘都關了！它借不到風，趁現在！' : '關上一扇，還有另一扇迎風閘。', 4); },
    open({ gate }) { arena.setGate(gate, 1); sfx.play('gate', { gain: 0.6 }); say('棘輪滑脫，風閘又被吹開了。', 3); },
    fallen() { mode = 'over'; music.setIntensity(0.4); warn.cancel(); setTimeout(() => show('攻略失敗', `撐了 ${Math.round(fight.time)} 秒。Boss 剩 ${Math.ceil(b.hp)} 條血。`, '再挑戰一次'), 1100); },
    cleared({ time }) { mode = 'over'; music.setIntensity(0.4); warn.cancel(); pace = 3; knight.pose('kneel'); feel.emit('burst'); sfx.play('broken'); say('第 5 條血歸零！', 3); setTimeout(() => show('第一階段突破', `用時 ${Math.round(time)} 秒。第二階段「亂流鎖閘」還在製作，目前先到這裡。`, '再打一次第一階段'), 2200); }
  };
  function pose(name) { // the look-around page
    knight.pose(name); knight.show({ wings: name !== 'bare', guard: name !== 'bare' }); pace = 2.6;
    spin = name === 'statue' ? 0 : name === 'bare' ? 26 : name === 'counter' ? -34 : 9;
    arena.setWind(RULES.wind.angle, name === 'statue' ? 0.25 : 1);
    for (let i = 0; i < ARENA.gates; i++) arena.setGate(i, name === 'statue' ? 0 : 1);
  }

  const screen = (at) => { w.copy(at).project(camera); return w.z < 1 && Math.abs(w.x) < 1.1 && Math.abs(w.y) < 1.1 ? { x: (w.x + 1) / 2, y: (1 - w.y) / 2 } : null; };
  let shown = '';
  function paint(dt) {
    messageLeft = Math.max(0, messageLeft - dt);
    for (const n of numbers) { n.age += dt; n.at.y += dt * 1.1; } while (numbers.length && numbers[0].age > 0.9) numbers.shift();
    const foes = [], tag = (id, name, share, at, weak) => { const s = screen(at); if (s) foes.push({ id, name, level: '', share, named: true, weak, ...s }); };
    const wheelUp = b.state === 'kneel';
    if (mode === 'fight') {
      if (wheelUp) tag('wheel', '飛輪', 1 - b.t / (fight.calm() ? RULES.kneel.calmHold : RULES.kneel.hold), knight.wheelAt(v).setY(v.y + 1.6), true);
      else if (b.y < 0.6 && b.state !== 'enter' && b.state !== 'rise') for (const i of [0, 1]) tag(`ankle${i}`, i ? '右踝' : '左踝', b.joints[i] / RULES.joint, knight.ankleAt(i, v).setY(v.y + 2.2));
      RULES.wind.gates.forEach((g, i) => { const at = winchAt(g); tag(`winch${i}`, fight.wind.shut[i] ? '迎風閘已關' : '迎風閘絞盤', fight.wind.shut[i] ? fight.wind.shut[i] / RULES.wind.shut : fight.wind.turned[i] / RULES.wind.winch, v.set(at.x, 2.6, at.z), true); });
    }
    const shut = fight.wind.shut.filter((x) => x > 0).length, close = mode === 'fight' && RULES.wind.gates.some((g, i) => !fight.wind.shut[i] && Math.hypot(p.x - winchAt(g).x, p.z - winchAt(g).z) < RULES.wind.winchReach);
    hud.render({
      hp: mode === 'fight' || mode === 'over' || mode === 'paused' ? { now: Math.ceil(p.hp), max: RULES.player.hp, value: Math.ceil(p.hp), left: Math.ceil(p.hp) } : undefined,
      place: '第 59 層・環形風洞平台', message: messageLeft > 0 ? message : '',
      objective: mode === 'fight' ? (wheelUp ? '目標：打飛輪！' : '目標：砍斷任一腳踝，讓它跪下') : '',
      hints: mode === 'fight' && !touch ? ['WASD 移動　Shift 奔跑　Space 閃避', '左鍵／J 攻擊　長按 F 轉絞盤　R 回復結晶', 'Q 切換鏡頭跟隨　P 暫停'] : [], ready: true, status: '',
      combat: { foes, numbers: numbers.map((n) => ({ ...n, ...(screen(n.at) ?? { x: -1, y: -1 }) })), count: 0 }
    });
    hud.tick(dt);
    const key = [b.hp.toFixed(3), shut, p.crystals, close, p.winch, mode].join();
    if (key !== shown) {
      shown = key;
      $('bars').querySelectorAll('i').forEach((node, i) => node.style.setProperty('--left', clamp(b.hp - (RULES.bars - 1 - i), 0, 1)));
      $('wind-text').textContent = shut === 2 ? '風停了' : `迎風閘 ${shut}／2 已關`; $('crystals').textContent = `回復結晶 ×${p.crystals}`;
      $('prompt').hidden = !close; $('winch').disabled = !close;
    }
    $('prompt').style.setProperty('--left', Math.max(...fight.wind.turned) / RULES.wind.winch);
    camera.getWorldDirection(w); $('wind').style.transform = `rotate(${Math.atan2(w.x * fight.wind.z - w.z * fight.wind.x, w.x * fight.wind.x + w.z * fight.wind.z)}rad)`; // up = the way you look
  }

  const clock = new THREE.Clock(), want = new THREE.Vector3(), aim = new THREE.Vector3(0, 2, 0), probe = new THREE.Vector3();
  const inside = (q) => Math.hypot(q.x, q.z) < 32.9 || q.y > 13.5; // the gates and the door stand on the rim
  function step(real) {
    const dt = stop > 0 && mode === 'fight' ? 0 : real; stop = Math.max(0, stop - real);
    if (mode === 'paused') return;
    t += dt;
    const x0 = p.x, z0 = p.z;
    if (playing() && dt) {
      const r = clamp((keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x, -1, 1), f = clamp((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + stick.y, -1, 1), s = Math.sin(camYaw), c = Math.cos(camYaw);
      const input = { x: -s * f + c * r, z: -c * f - s * r, run: keys.ShiftLeft || keys.ShiftRight || Math.hypot(stick.x, stick.y) > 0.8, hold: keys.KeyF || holdF, ...once };
      once.attack = once.dodge = once.heal = false;
      if (mode === 'fight') fight.step(dt, input); else fight.roam(dt, input);
      for (const e of fight.events.splice(0)) on[e.id]?.(e);
    } else if (mode === 'over' && dt) fight.step(0);
    if (b.state !== 'sleep') {
      const still = ['stalk', 'recover', 'rise'].includes(b.state);
      if (b.state === 'stalk' && fight.was !== 'stalk') { pace = 3; knight.pose('idle', { step: true }); } fight.was = b.state;
      knight.root.position.set(b.x, b.y, b.z); knight.root.rotation.y = b.yaw; spin = SPIN[b.wheel]; if (still && b.state === 'recover') pace = 6;
      arena.setWind(fight.wind.angle, fight.wind.power);
    }
    if (fight.area) { if (b.state === 'windup') { warn.follow(fight.area); warn.progress(b.move === 'counter' ? 1 : fight.progress); } }
    warn.update(dt);
    knight.spin += (spin - knight.spin) * Math.min(1, dt * (spin < 0 ? 8 : 1.6));
    knight.update(dt, t, pace, (x, z) => { const near = clamp(1 - Math.hypot(x - p.x, z - p.z) / 22, 0, 1); if (near) { feel.shake.add(near * 0.32); sfx.play('step', { gain: 0.35 + near * 0.65 }); } });
    knight.root.updateMatrixWorld(true); // the way round the feet is read from the bones
    if (b.wheel === 'back' && dt && Math.random() < dt * 14) trail.mark(knight.wheelAt(v), w.set(Math.random() - 0.5, 1, 0), true, 'blade');
    arena.update(dt, t);
    // The player's figure
    const speed = Math.hypot(p.x - x0, p.z - z0) / Math.max(dt, 1e-3), S = RULES.player;
    if (dt) { stride += ((p.dodge ? 1 : clamp(Math.hypot(p.vx, p.vz) / 8.2, 0, 1)) - stride) * Math.min(1, dt * 12); phase += Math.min(speed, 14) * dt / THREE.MathUtils.lerp(2.05, 3.1, clamp((speed - 4.2) / 4.2, 0, 1)) * Math.PI * 2; }
    rig?.updatePose?.({ speed: stride, walkPhase: phase, time: t, combatReady: mode === 'fight', turnBank: 0, attackType: p.swing ? 'attack' : 'none', attackProg: p.swing ? 1 - p.swing / S.swing : 0 });
    body.position.set(p.x, p.y, p.z); body.rotation.set(p.dodge ? 0.35 : p.stagger ? -0.25 : 0, p.yaw + (p.swing && p.combo % 2 ? 0.25 : 0), 0, 'YXZ');
    if (p.hp <= 0 && b.state !== 'sleep') { body.rotation.x = -1.45; body.position.y = 0.15; }
    if (rig?.grip && p.swing > 0) { rig.grip.updateWorldMatrix(true, false); trail.sample(v.set(0, 0.08, 0).applyMatrix4(rig.grip.matrixWorld), w.set(0, 1.05, 0).applyMatrix4(rig.grip.matrixWorld), 'player', { hand: 0 }); swinging = true; } else if (swinging) { trail.end(0); swinging = false; }
    trail.update(dt); sight.update(body.position, real, mode !== 'menu');
    // Camera: turns towards the knight unless the player turns it
    idleLook += real;
    const away = Math.hypot(p.x - b.x, p.z - b.z);
    if (mode === 'fight' && follow && idleLook > 1.4 && away > 4 && !drag) { const d = Math.atan2(p.x - b.x, p.z - b.z) - camYaw; camYaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, real * 2.4 * clamp((away - 4) / 6, 0, 1)); }
    const c = Math.cos(camPitch) * camDist;
    want.set(p.x + Math.sin(camYaw) * c, Math.max(p.y + 0.35, p.y + 1.75 + Math.sin(camPitch) * camDist), p.z + Math.cos(camYaw) * c);
    aim.set(p.x, p.y + 1.6 + camDist * 0.05, p.z);
    if (!inside(want) && Math.hypot(p.x, p.z) < 32.9) for (let i = 15; i > 0; i--) if (inside(probe.lerpVectors(aim, want, i / 16))) { want.copy(probe); break; }
    camera.position.lerp(want, first ? 1 : Math.min(1, real * 10)); first = false;
    aim.y += Math.tan(Math.max(0, -camPitch) * 1.45) * Math.hypot(camera.position.x - aim.x, camera.position.z - aim.z); // below level the view turns up, to the Boss
    camera.lookAt(aim);
    const q = feel.step(real); camera.position.x += q.x * 2; camera.position.y += q.y * 2; camera.rotateZ(q.roll); if (camera.fov !== 56 - q.fov) { camera.fov = 56 - q.fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(); paint(real);
  }
  let swinging = false;
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    step(dt);
    sky?.update(dt);
    renderer.render(scene, camera);
  }

  const room = { renderer, scene, camera, knight, arena, fight, player: p, step, pose, enter, keys, get mode() { return mode; }, get sky() { return sky; } };
  room.pose('statue'); knight.snap(); intro();
  frame();
  return room;
}
