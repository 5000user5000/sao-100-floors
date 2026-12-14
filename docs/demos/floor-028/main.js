// 第 028 層「狼之原」機制原型：主程式（渲染、第三人稱操作、嗅跡／風向／暴風雨循環、HUD、聲景）。
// AI-assisted（Claude），human_curator: @clktease。
// 共用模組一律以相對路徑 import，不複製進本樓層資料夾（CONTRIBUTING.md 3D Demo 紅線第 4 條）。
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { createAincradCinemaPipeline } from '../floor-001/aincrad-lighting.js';
import { loadSmartGlb } from '../floor-001/glb-rig-loader.js';
import {
  DESIGN, CHOSEN, DIR_ZH, scentRate, stepScent, scentLevel, windFromVector, bearingOf,
  buildStormSchedule, stormPhaseAt, windAt, windForSlot, isUpwind
} from './scent-rules.js';
import { buildWorld, heightAt, surfaceAt, waterLevelAt, MAP_HALF, CAMP, GOAL, ROAD, STREAM, MARKERS, OUTCROPS } from './world.js';
import { createPacks } from './wolves.js';

const SHARED = {
  linkStartLogin: '../../shared/link-start-login.js',
  pbrBase: '../floor-001/textures/pbr/',
  skyHdr: '../floor-001/textures/pbr/aincrad_sky_1k.hdr'
};
const QS = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);

// ---------------- 渲染器、場景、相機 ----------------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const CLEAR_FOG = new THREE.Color(0xaeb9bd), STORM_FOG = new THREE.Color(0x4f5960);
scene.fog = new THREE.Fog(CLEAR_FOG.clone(), 80, 380);
scene.background = CLEAR_FOG.clone();

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 900);
const pipeline = createAincradCinemaPipeline(renderer, camera); // 不支援 WebGL2 時回傳 null → 直接 renderer.render

const NOON = new THREE.Color(0xffecd8), STORM_LIGHT = new THREE.Color(0xd9e0ff); // 5400K / 7200K
const sun = new THREE.DirectionalLight(NOON.clone(), 2.3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xc4d4e2, 0x4a4a30, 0.72);
scene.add(hemi);

let skyTex = null;
new RGBELoader().load(SHARED.skyHdr, (hdr) => {
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  skyTex = hdr;
  scene.environment = hdr;
  scene.environmentIntensity = 0.4;
});

const world = buildWorld(scene, { pbrBase: SHARED.pbrBase, maxAniso: renderer.capabilities.getMaxAnisotropy() });
const packs = createPacks(scene, { heightAt });

// ---------------- 玩家（共用 player_swordsman.glb ＋ 11 骨程序化綁骨） ----------------
const player = {
  x: CAMP[0] + 1, z: CAMP[1] - 3, heading: Math.PI, speed: 0, walkPhase: 0, turnBank: 0,
  group: new THREE.Group(), rig: null, stun: 0, active: false
};
scene.add(player.group);
loadSmartGlb('player_swordsman.glb', { targetHeight: 1.74, role: 'player' }).then(async (res) => {
  if (!res) { toast('角色模型未載入（manifest 未啟用或網路失敗）', 'warn'); return; }
  player.rig = res;
  res.group.traverse((n) => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  player.group.add(res.group);
  const sword = await loadSmartGlb('weapon_straight_sword.glb', { targetHeight: 1.18, role: 'weapon_sword' });
  if (sword) {
    const holder = new THREE.Group();
    holder.add(sword.group);
    holder.position.set(-0.2, 0.34, -0.055);
    holder.rotation.set(0.06, 0.08, -2.62);
    (res.backSocket || res.group).add(holder);
  }
  $('loading').classList.add('hide');
});

// ---------------- 遊戲狀態 ----------------
const storms = buildStormSchedule(28);
const S = {
  weatherT: Math.max(0, +QS.get('t') || 0),
  speed: CHOSEN.speedOptions.includes(+QS.get('speed')) ? +QS.get('speed') : CHOSEN.defaultSpeed,
  scent: 0, idleTime: 0, trail: [], lastTrailX: 0, lastTrailZ: 0,
  surface: 'grass', moving: false, running: false, rate: 0,
  stormPhase: 'clear', stormAmt: 0, surgeT: 0, windSlot: -1, wind: DESIGN.dominantWind, windSpeed: 6,
  nextStrike: 3, strike: null, flash: 0, shake: 0,
  markers: new Set(), markerHold: 0, maxScent: 0, caught: 0, runTime: 0, won: false, level: 0,
  tracking: false
};

// ---------------- 輸入（WASD＋滑鼠拖曳環視＋滾輪縮放；觸控：左半拖曳移動、右半拖曳環視） ----------------
const keys = new Set();
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyM') toggleMute();
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const cam = { yaw: 0, pitch: 0.32, dist: 7.5 };
let dragId = null, lastX = 0, lastY = 0;
const touchMove = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
const canvas = renderer.domElement;
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch' && e.clientX < innerWidth / 2) {
    Object.assign(touchMove, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
  } else { dragId = e.pointerId; lastX = e.clientX; lastY = e.clientY; }
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId === touchMove.id) {
    touchMove.x = Math.max(-1, Math.min(1, (e.clientX - touchMove.ox) / 60));
    touchMove.y = Math.max(-1, Math.min(1, (e.clientY - touchMove.oy) / 60));
  } else if (e.pointerId === dragId) {
    cam.yaw -= (e.clientX - lastX) * 0.006;
    cam.pitch = Math.max(0.05, Math.min(1.2, cam.pitch + (e.clientY - lastY) * 0.004));
    lastX = e.clientX; lastY = e.clientY;
  }
});
const endPointer = (e) => { if (e.pointerId === touchMove.id) Object.assign(touchMove, { id: null, x: 0, y: 0 }); if (e.pointerId === dragId) dragId = null; };
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('wheel', (e) => { cam.dist = Math.max(3.5, Math.min(16, cam.dist + e.deltaY * 0.01)); e.preventDefault(); }, { passive: false });

// ---------------- 聲景（WebAudio 程序合成，無音檔） ----------------
const audio = { ctx: null, muted: false };
function initAudio() {
  if (audio.ctx) return;
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  audio.ctx = ctx;
  audio.master = ctx.createGain(); audio.master.gain.value = 0.8; audio.master.connect(ctx.destination);
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  audio.noise = buf;
  const mkLoop = (type, freq, q) => {
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0;
    src.connect(f).connect(g).connect(audio.master); src.start();
    return { f, g };
  };
  audio.wind = mkLoop('bandpass', 380, 0.6);   // 冷風穿過山口的低鳴
  audio.rain = mkLoop('highpass', 2200, 0.3);  // 雨聲
}
function toggleMute() {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.8;
  $('mute').textContent = audio.muted ? '🔇 聲音：關' : '🔊 聲音：開';
}
function tone({ freq, type = 'sine', dur = 1, gain = 0.2, delay = 0, glide = null, filter = null, pan = 0 }) {
  if (!audio.ctx) return;
  const ctx = audio.ctx, t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (glide) glide.forEach(([f, at]) => o.frequency.linearRampToValueAtTime(f, t0 + at));
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.08, dur * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  p.pan.value = pan;
  let node = o;
  if (filter) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; node.connect(f); node = f; }
  node.connect(g).connect(p).connect(audio.master);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
/** 狼嚎：上風處傳來的清亮、下風處的悶（environment.yaml soundscape_layers）。 */
function howl(pack, delay = 0) {
  if (!audio.ctx) return;
  const c = packs.centroid(pack);
  const packUpwind = isUpwind(c, [player.x, player.z], S.wind); // 狼群在玩家上風 → 聲音順風傳來
  const ang = Math.atan2(c[0] - player.x, c[1] - player.z) - (cam.yaw + Math.PI);
  const pan = Math.max(-1, Math.min(1, Math.sin(ang) * -1));
  const base = pack.wolves[0].leader ? 330 : 420;
  tone({ freq: base, type: 'sawtooth', dur: 2.6, gain: 0.07, delay, pan, filter: packUpwind ? 2600 : 650,
    glide: [[base * 1.55, 0.6], [base * 1.45, 1.6], [base * 1.05, 2.5]] });
  tone({ freq: base * 2, type: 'sine', dur: 2.4, gain: 0.03, delay: delay + 0.05, pan, filter: packUpwind ? 3000 : 700,
    glide: [[base * 3.1, 0.6], [base * 2.9, 1.6], [base * 2.1, 2.3]] });
}
function bells() { [0, 1.1, 2.2].forEach((dl) => { tone({ freq: 523, dur: 2.2, gain: 0.16, delay: dl }); tone({ freq: 1310, dur: 1.4, gain: 0.05, delay: dl }); tone({ freq: 784, dur: 1.8, gain: 0.05, delay: dl }); }); }
function thunder(dist) {
  if (!audio.ctx) return;
  const ctx = audio.ctx, t0 = ctx.currentTime + Math.min(1.5, dist / 340);
  const src = ctx.createBufferSource(); src.buffer = audio.noise;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.9, t0 + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.8);
  src.connect(f).connect(g).connect(audio.master); src.start(t0); src.stop(t0 + 3);
}
function footstep(surface) {
  if (!audio.ctx || audio.muted) return;
  const ctx = audio.ctx, t0 = ctx.currentTime;
  const src = ctx.createBufferSource(); src.buffer = audio.noise;
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  const cfg = { gravel: ['highpass', 1800, 0.09, 0.07], grass: ['bandpass', 900, 0.025, 0.12], water: ['bandpass', 600, 0.08, 0.22] }[surface];
  f.type = cfg[0]; f.frequency.value = cfg[1];
  g.gain.setValueAtTime(cfg[2], t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + cfg[3]);
  src.connect(f).connect(g).connect(audio.master);
  src.start(t0, Math.random()); src.stop(t0 + cfg[3] + 0.02);
}

// ---------------- HUD ----------------
let toastTimer = 0;
function toast(text, kind = '') {
  const el = $('toast'); el.textContent = text; el.className = `show ${kind}`; toastTimer = 4.5;
}
const SURF_ZH = { grass: '草地', gravel: '碎石路', water: '溪水' };
const fmtClock = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(ss).padStart(2, '0'); };

document.querySelectorAll('[data-speed]').forEach((b) => {
  b.classList.toggle('active', +b.dataset.speed === S.speed);
  b.onclick = () => { S.speed = +b.dataset.speed; document.querySelectorAll('[data-speed]').forEach((x) => x.classList.toggle('active', x === b)); };
});
$('skipStorm').onclick = () => {
  const next = storms.find((s) => s.start > S.weatherT + 1);
  if (next && S.stormPhase === 'clear') { S.weatherT = next.start - DESIGN.stormWarningLeadS - 1; toast('天氣時鐘跳到雨前 90 秒前一刻'); }
};
$('mute').onclick = toggleMute;
$('restart').onclick = () => respawn(false, true);
$('infoToggle').onclick = () => $('info').classList.toggle('open');
$('again').onclick = () => { $('result').classList.remove('show'); respawn(false, true); };

// ---------------- 小地圖（含「上風 100 m 嗅得到」扇區：教學輔助） ----------------
const mm = $('minimap'), mctx = mm.getContext('2d');
const MM = 180, mmScale = MM / (MAP_HALF * 2 + 10);
const toMM = (x, z) => [MM / 2 + x * mmScale, MM / 2 + z * mmScale];
function drawMinimap() {
  const dpr = Math.min(2, devicePixelRatio);
  if (mm.width !== MM * dpr) { mm.width = mm.height = MM * dpr; }
  mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  mctx.clearRect(0, 0, MM, MM);
  mctx.fillStyle = 'rgba(52,66,42,0.92)'; mctx.fillRect(0, 0, MM, MM);
  const line = (pts, color, w) => { mctx.strokeStyle = color; mctx.lineWidth = w; mctx.beginPath(); pts.forEach(([x, z], i) => { const [a, b] = toMM(x, z); i ? mctx.lineTo(a, b) : mctx.moveTo(a, b); }); mctx.stroke(); };
  line(STREAM, '#5fa9c4', WATER_W_MM); line(ROAD, '#b9b2a2', ROAD_W_MM);
  OUTCROPS.forEach((o) => { const [a, b] = toMM(...o.pos); mctx.fillStyle = '#222'; mctx.beginPath(); mctx.arc(a, b, 3.4, 0, 7); mctx.fill(); });
  // 嗅得到的扇區（狼巢在下風、玩家在扇區內＝在上風且距離內）
  const level = scentLevel(S.scent);
  const range = level === 2 ? DESIGN.huntRangeM : DESIGN.trackRangeM;
  const [fx, fz] = windFromVector(S.wind);
  const windAng = Math.atan2(fz, fx), cone = CHOSEN.upwindConeDeg * Math.PI / 180;
  packs.packs.forEach((p) => {
    const c = packs.centroid(p); const [a, b] = toMM(...c);
    const chasing = p.mode === 'track' || p.mode === 'hunt';
    mctx.fillStyle = chasing ? (p.mode === 'hunt' ? 'rgba(170,20,20,0.32)' : 'rgba(230,150,40,0.28)') : 'rgba(255,255,255,0.10)';
    mctx.beginPath(); mctx.moveTo(a, b); mctx.arc(a, b, range * mmScale, windAng - cone, windAng + cone); mctx.closePath(); mctx.fill();
    p.wolves.forEach((w) => { if (!w.active) return; const [wa, wb] = toMM(w.x, w.z); mctx.fillStyle = w.leader ? '#ff5533' : (chasing ? '#ffb347' : '#d9cfc4'); mctx.fillRect(wa - 1.6, wb - 1.6, 3.2, 3.2); });
  });
  world.markers.forEach((m) => { const [a, b] = toMM(...m.pos); mctx.strokeStyle = m.done ? '#557788' : '#9fe6ff'; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(a, b, 4, 0, 7); mctx.stroke(); });
  { const [a, b] = toMM(...GOAL); mctx.fillStyle = S.markers.size === 3 ? '#ffd27a' : '#8b8b8b'; mctx.fillRect(a - 4, b - 2, 8, 4); }
  { const [a, b] = toMM(...CAMP); mctx.strokeStyle = '#c99a5b'; mctx.lineWidth = 1.5; mctx.beginPath(); mctx.arc(a, b, 10 * mmScale + 1, 0, 7); mctx.stroke(); }
  const [pa, pb] = toMM(player.x, player.z);
  mctx.save(); mctx.translate(pa, pb); mctx.rotate(-player.heading + Math.PI);
  mctx.fillStyle = '#fff'; mctx.beginPath(); mctx.moveTo(0, -5); mctx.lineTo(3.5, 4); mctx.lineTo(-3.5, 4); mctx.closePath(); mctx.fill(); mctx.restore();
  // 風向箭頭（從來向吹往去向）
  mctx.save(); mctx.translate(MM - 18, 18); mctx.rotate(windAng + Math.PI / 2); // 箭頭指向下風
  mctx.strokeStyle = '#fff'; mctx.lineWidth = 2; mctx.beginPath(); mctx.moveTo(0, -9); mctx.lineTo(0, 9); mctx.lineTo(-4, 4); mctx.moveTo(0, 9); mctx.lineTo(4, 4); mctx.stroke(); mctx.restore();
  mctx.fillStyle = '#fff'; mctx.font = '10px system-ui'; mctx.fillText('N', MM / 2 - 3, 10);
}
const ROAD_W_MM = 2.5, WATER_W_MM = 3.5;

// ---------------- 遊戲邏輯 ----------------
function respawn(caught, full = false) {
  player.x = CAMP[0] + 1; player.z = CAMP[1] - 3; player.heading = Math.PI; player.speed = 0; player.stun = 0;
  S.scent = 0; S.trail.length = 0; S.idleTime = 0; S.level = 0;
  packs.resetAll();
  if (full) { S.markers.clear(); world.markers.forEach((m) => { m.done = false; }); S.runTime = 0; S.maxScent = 0; S.caught = 0; S.won = false; }
  if (caught) S.caught++;
  cam.yaw = 0;
}

function updateWeather(dt) {
  S.weatherT += dt * S.speed;
  // 風向：每 15 分鐘（天氣時鐘）更新一次預報
  const slot = Math.floor(S.weatherT / DESIGN.forecastIntervalS);
  if (slot !== S.windSlot) {
    const prev = S.wind;
    S.windSlot = slot; S.wind = windForSlot(slot);
    if (prev !== S.wind && S.runTime > 1) toast(`風旗塔更新風向預報：轉為${DIR_ZH[S.wind]}風（從${DIR_ZH[S.wind]}方吹來）`);
  }
  const gustBase = (DESIGN.windSpeedRange[0] + DESIGN.windSpeedRange[1]) / 2;
  const gust = gustBase + Math.sin(S.weatherT * 0.013) * 1.8 + Math.sin(performance.now() * 0.0007) * 0.7;
  S.windSpeed = Math.min(14, Math.max(DESIGN.windSpeedRange[0], gust) + S.stormAmt * 5);
  // 暴風雨相位
  const ph = stormPhaseAt(S.weatherT, storms);
  if (ph.phase !== S.stormPhase) {
    const prev = S.stormPhase;
    S.stormPhase = ph.phase;
    if (ph.phase === 'warning') { bells(); toast('🔔🔔🔔 風旗塔連敲三聲鐘、升起黑旗：90 秒後暴風雨', 'warn'); }
    if (ph.phase === 'storm') {
      S.scent = 0; S.trail.length = 0; S.nextStrike = 2;
      toast('⛈ 暴風雨：所有人嗅跡歸零、雨中不累積；能見度 20 m、氣溫 −4°C；小心黑岩高點落雷', 'storm');
    }
    if (prev === 'storm' && ph.phase === 'clear') {
      S.surgeT = DESIGN.postStormSurgeS;
      toast('雨停了——60 秒內狼群全面出巢（血狼數量 +50%）', 'danger');
      packs.packs.forEach((p, i) => howl(p, i * 0.4));
    }
  }
  S.stormUntil = ph.until; S.nextStorm = ph.next;
  const targetAmt = ph.phase === 'storm' ? 1 : 0;
  S.stormAmt += (targetAmt - S.stormAmt) * Math.min(1, dt * 0.6);
  if (S.surgeT > 0) S.surgeT = Math.max(0, S.surgeT - dt);
}

function updateLightning(dt) {
  if (S.stormPhase !== 'storm') { S.strike = null; world.showStrikeWarning(0, 0, 0); return; }
  S.nextStrike -= dt;
  if (!S.strike && S.nextStrike <= 0) {
    const pts = world.strikePoints;
    const near = pts.slice().sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z));
    const p = Math.random() < 0.6 ? near[0] : pts[Math.floor(Math.random() * pts.length)];
    S.strike = { x: p.x + (Math.random() - 0.5) * 6, z: p.z + (Math.random() - 0.5) * 6, warn: DESIGN.lightningWarnS, bolt: 0 };
    const [a, b] = CHOSEN.lightningIntervalS; S.nextStrike = a + Math.random() * (b - a);
  }
  if (S.strike) {
    const st = S.strike;
    if (st.warn > 0) {
      st.warn -= dt;
      world.showStrikeWarning(st.x, st.z, Math.max(0.001, st.warn));
      if (st.warn <= 0) {
        st.bolt = 0.35; S.flash = 1;
        world.showStrikeWarning(0, 0, 0);
        const d = Math.hypot(st.x - player.x, st.z - player.z);
        thunder(d);
        if (d < CHOSEN.lightningRadiusM && player.active) { player.stun = CHOSEN.lightningStunS; S.shake = 0.6; toast('⚡ 被落雷震倒！黑岩高點在雷雨中很危險', 'danger'); }
      }
    } else {
      st.bolt -= dt;
      world.showBolt(st.x, st.z, Math.max(0, st.bolt / 0.35));
      if (st.bolt <= 0) { world.showBolt(st.x, st.z, 0); S.strike = null; }
    }
  }
}

function updatePlayer(dt) {
  let ix = 0, iz = 0;
  if (player.active && player.stun <= 0 && !S.won) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    if (touchMove.id !== null) { ix += touchMove.x; iz -= touchMove.y; }
  }
  const len = Math.hypot(ix, iz);
  S.surface = surfaceAt(player.x, player.z);
  const inWater = S.surface === 'water';
  const wantRun = (keys.has('ShiftLeft') || keys.has('ShiftRight') || (touchMove.id !== null && len > 0.95)) && !inWater;
  let target = 0, mx = 0, mz = 0;
  if (len > 0.05) {
    const n = Math.min(1, len);
    const fX = -Math.sin(cam.yaw), fZ = -Math.cos(cam.yaw);   // 相機前方
    const rX = -fZ, rZ = fX;                                     // 相機右方
    mx = (fX * iz + rX * ix) / len; mz = (fZ * iz + rZ * ix) / len;
    target = (wantRun ? CHOSEN.runSpeed : CHOSEN.walkSpeed) * n * (inWater ? CHOSEN.waterSpeedMult : 1);
    const want = Math.atan2(mx, mz);
    let diff = want - player.heading; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    player.heading += diff * Math.min(1, dt * 10);
    player.turnBank += (Math.max(-1, Math.min(1, diff * 2)) - player.turnBank) * Math.min(1, dt * 6);
  } else player.turnBank *= 1 - Math.min(1, dt * 6);
  player.speed += (target - player.speed) * Math.min(1, dt * (target > player.speed ? 7 : 10));
  if (player.stun > 0) { player.stun -= dt; player.speed *= 0.8; }
  const vx = Math.sin(player.heading) * player.speed, vz = Math.cos(player.heading) * player.speed;
  player.x += vx * dt; player.z += vz * dt;
  for (const c of world.colliders) {
    const dx = player.x - c.x, dz = player.z - c.z, d = Math.hypot(dx, dz);
    if (d < c.r && d > 1e-4) { player.x = c.x + dx / d * c.r; player.z = c.z + dz / d * c.r; }
  }
  const lim = MAP_HALF - 4;
  player.x = Math.max(-lim, Math.min(lim, player.x)); player.z = Math.max(-lim, Math.min(lim, player.z));
  S.moving = player.speed > 0.4;
  S.running = S.moving && wantRun && player.speed > CHOSEN.walkSpeed + 0.4;
  S.idleTime = S.moving ? 0 : S.idleTime + dt;

  // 步伐
  const prevPhase = player.walkPhase;
  player.walkPhase += dt * player.speed * 2.05;
  if (Math.floor(prevPhase / Math.PI) !== Math.floor(player.walkPhase / Math.PI) && S.moving) footstep(S.surface);

  const ground = heightAt(player.x, player.z);
  player.group.position.set(player.x, ground, player.z);
  player.group.rotation.y = player.heading;
  if (player.rig?.updatePose) {
    player.rig.updatePose({ speed: Math.min(1, player.speed / 6.4), walkPhase: player.walkPhase, time: performance.now() / 1000, combatReady: false, turnBank: player.turnBank * 0.5 });
  }
  if (player.stun > 0) player.group.rotation.z = Math.sin(player.stun * 20) * 0.08; else player.group.rotation.z = 0;
}

function updateScent(dt) {
  const inStorm = S.stormPhase === 'storm';
  S.rate = player.active ? scentRate({ surface: S.surface, moving: S.moving, running: S.running, idleTime: S.idleTime, inStorm }) : 0;
  S.scent = stepScent(S.scent, S.rate, dt);
  if (inStorm) S.scent = 0;
  S.maxScent = Math.max(S.maxScent, S.scent);
  // 嗅跡點：只在草地上留下（碎石不吸氣味、溪水沖掉），雨中不留
  if (!inStorm && S.moving && S.surface === 'grass' && S.scent > 0 && Math.hypot(player.x - S.lastTrailX, player.z - S.lastTrailZ) >= CHOSEN.trailSpacingM) {
    S.trail.push({ x: player.x, z: player.z, t: S.runTime });
    S.lastTrailX = player.x; S.lastTrailZ = player.z;
  }
  while (S.trail.length && S.runTime - S.trail[0].t > CHOSEN.trailLifeS) S.trail.shift();
  if (S.trail.length > 400) S.trail.splice(0, S.trail.length - 400);
  const lv = scentLevel(S.scent);
  if (lv !== S.level) {
    if (lv > S.level && lv === 1) toast('嗅跡 ≥ 40：在狼群上風 100 m 內就會被循跡', 'warn');
    if (lv > S.level && lv === 2) toast('嗅跡 ≥ 70：追蹤範圍擴為 200 m，首領會召集合流', 'danger');
    S.level = lv;
  }
}

function updateObjectives(dt) {
  if (!player.active || S.won) return;
  let near = null;
  for (const m of world.markers) if (!m.done && Math.hypot(player.x - m.pos[0], player.z - m.pos[1]) < 2.8) near = m;
  if (near) {
    S.markerHold += dt;
    if (S.markerHold >= 2) {
      near.done = true; S.markers.add(near.id); S.markerHold = 0;
      tone({ freq: 880, dur: 0.5, gain: 0.12 }); tone({ freq: 1320, dur: 0.6, gain: 0.08, delay: 0.12 });
      toast(`拓下「${near.name}」的舊路標（${S.markers.size}/3）`);
    }
  } else S.markerHold = 0;
  $('hold').style.display = near ? 'block' : 'none';
  $('holdFill').style.width = `${Math.min(100, S.markerHold / 2 * 100)}%`;
  if (Math.hypot(player.x - GOAL[0], player.z - GOAL[1]) < 5) {
    if (S.markers.size === 3) win();
    else if (toastTimer <= 0) toast(`北側石拱門：還差 ${3 - S.markers.size} 枚舊路標`);
  }
}

function win() {
  S.won = true;
  $('rTime').textContent = fmtClock(S.runTime);
  $('rMax').textContent = Math.round(S.maxScent);
  $('rCaught').textContent = S.caught;
  const title = S.maxScent < 40 ? '無味行者（全程未觸發循跡門檻）' : S.caught === 0 ? '讀風者' : '狼之原生還者';
  $('rTitle').textContent = title;
  $('result').classList.add('show');
  [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, dur: 1.2, gain: 0.1, delay: i * 0.18 }));
}

function handlePackEvents(events) {
  for (const ev of events) {
    if (ev.type === 'track') { toast(`⚠ ${ev.pack.name}聞到你了——從下風處循跡包抄（遠方一聲狼嚎）`, 'warn'); howl(ev.pack); }
    if (ev.type === 'hunt') { toast('⚠ 血狼首領召集嚎叫：200 m 內狼群合流（兩聲連續狼嚎）', 'danger'); const p = packs.packs.find((x) => x.leader) || ev.pack || packs.packs[0]; howl(p); howl(p, 1.9); }
    if (ev.type === 'lost') toast(`${ev.pack.name}失去你的氣味，回巢了`);
    if (ev.type === 'surge-spot') { toast(`⚠ 出巢潮中的${ev.pack.name}看見你了！`, 'danger'); howl(ev.pack); }
    if (ev.type === 'caught' && player.active) {
      player.active = false;
      $('caught').classList.add('show');
      setTimeout(() => { $('caught').classList.remove('show'); respawn(true); player.active = true; }, 2200);
      break;
    }
  }
}

// ---------------- HUD 更新 ----------------
function updateHUD() {
  const sc = Math.round(S.scent);
  $('scentNum').textContent = sc;
  $('scentFill').style.width = `${S.scent}%`;
  const r = S.rate;
  $('scentRate').textContent = (r > 0 ? '+' : r < 0 ? '−' : '±') + Math.abs(r).toFixed(1) + '/s';
  $('scentRate').className = r > 0 ? 'up' : r < 0 ? 'down' : '';
  const why = S.stormPhase === 'storm' ? '雨中不累積'
    : S.surface === 'water' ? '站在溪水裡 −4/s'
    : S.surface === 'gravel' ? (S.running ? '碎石路奔跑 +2−1' : S.moving ? '碎石路 −1/s' : (S.idleTime >= 10 ? '靜止 10 秒 −1/s' : `靜止 ${Math.floor(S.idleTime)}/10 秒`))
    : S.running ? '奔跑 +2/s' : S.moving ? '走草地 +1/s' : (S.idleTime >= 10 ? '靜止 10 秒 −1/s' : `靜止 ${Math.floor(S.idleTime)}/10 秒`);
  $('surface').textContent = `${SURF_ZH[S.surface]}・${why}`;
  const lv = scentLevel(S.scent);
  $('scentState').textContent = lv === 2 ? '≥70 合流獵殺範圍 200 m' : lv === 1 ? '≥40 上風 100 m 內會被循跡' : '低於 40：不會被循跡';
  $('scentState').className = ['ok', 'warn', 'danger'][lv];
  // 風
  const b = bearingOf(S.wind);
  $('windArrow').style.transform = `rotate(${b}deg)`; // 箭頭指向下風（風吹去的方向）
  $('windText').textContent = `${DIR_ZH[S.wind]}風 ${S.windSpeed.toFixed(1)} m/s`;
  const nextSlotAt = (S.windSlot + 1) * DESIGN.forecastIntervalS;
  $('forecast').textContent = `下次預報 ${DIR_ZH[windForSlot(S.windSlot + 1)]}風・${fmtClock((nextSlotAt - S.weatherT) / S.speed)} 後（天氣時鐘 ${fmtClock(nextSlotAt - S.weatherT)}）`;
  // 暴風雨
  let st;
  if (S.stormPhase === 'storm') st = `⛈ 暴風雨中・剩 ${fmtClock(S.stormUntil / S.speed)}（天氣時鐘 ${fmtClock(S.stormUntil)}）`;
  else if (S.stormPhase === 'warning') st = `🔔 雨前預警・${Math.ceil(S.stormUntil / S.speed)} 秒後下雨（黑旗已升）`;
  else if (S.surgeT > 0) st = `🐺 雨停出巢潮・剩 ${Math.ceil(S.surgeT)} 秒`;
  else st = `下一場暴風雨：${fmtClock(S.stormUntil / S.speed)} 後預警（天氣時鐘 ${fmtClock(S.stormUntil)}）`;
  $('storm').textContent = st;
  $('storm').className = S.stormPhase === 'clear' ? (S.surgeT > 0 ? 'danger' : '') : S.stormPhase === 'warning' ? 'warn' : 'storm';
  $('clock').textContent = `天氣時鐘 ${fmtClock(S.weatherT)}・${S.speed}×`;
  $('temp').textContent = `${(DESIGN.baseTempDayC - S.stormAmt * DESIGN.stormTempDropC).toFixed(1)}°C`;
  // 狼群
  $('packs').innerHTML = packs.packs.map((p) => {
    const c = packs.centroid(p), d = Math.hypot(c[0] - player.x, c[1] - player.z);
    const up = isUpwind([player.x, player.z], c, S.wind);
    const mode = { rest: '休息', track: '循跡中', hunt: '合流獵殺', return: '回巢', surge: '出巢巡獵' }[p.mode];
    const cls = p.mode === 'hunt' ? 'danger' : p.mode === 'track' || p.mode === 'surge' ? 'warn' : '';
    const lose = (p.mode === 'track' || p.mode === 'hunt') && p.lowTimer > 0 ? `・失跡 ${Math.ceil(DESIGN.loseTrackS - p.lowTimer)}s` : '';
    return `<div class="${cls}">${p.name}${p.leader ? '（含首領）' : ''}：${mode}${lose}・${Math.round(d)} m・你在${up ? '<b>上風</b>' : '下風／側風'}</div>`;
  }).join('');
  $('objective').innerHTML = `舊路標 ${S.markers.size}/3 ${MARKERS.map((m) => (S.markers.has(m.id) ? '◆' : '◇')).join('')}・${S.markers.size === 3 ? '前往北側石拱門！' : '拓下三根石柱上的舊路標'}・${fmtClock(S.runTime)}`;
  // 邊緣氣味霧
  const fog = $('scentfog');
  const anyHunt = packs.packs.some((p) => p.mode === 'hunt'), anyTrack = packs.packs.some((p) => p.mode === 'track');
  fog.className = anyHunt ? 'hunt' : anyTrack ? 'track' : '';
  $('lightning').style.opacity = S.flash;
}

// ---------------- 相機與光影 ----------------
const tmpV = new THREE.Vector3();
const bgColor = new THREE.Color();
function updateCamera(dt) {
  const py = heightAt(player.x, player.z) + 1.5;
  const cx = player.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist;
  const cz = player.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist;
  let cy = py + Math.sin(cam.pitch) * cam.dist;
  cy = Math.max(cy, heightAt(cx, cz) + 0.6);
  if (S.surface === 'water') cy = Math.max(cy, waterLevelAt(cx, cz) + 0.5);
  tmpV.set(cx, cy, cz);
  camera.position.lerp(tmpV, Math.min(1, dt * 10));
  if (S.shake > 0) { S.shake -= dt; camera.position.x += (Math.random() - 0.5) * S.shake; camera.position.y += (Math.random() - 0.5) * S.shake; }
  camera.lookAt(player.x, py, player.z);
}
function updateLighting(dt) {
  const k = S.stormAmt;
  scene.fog.color.copy(CLEAR_FOG).lerp(STORM_FOG, k);
  scene.fog.near = THREE.MathUtils.lerp(80, 2, k);
  scene.fog.far = THREE.MathUtils.lerp(380, DESIGN.stormVisibilityM, k);
  if (skyTex && k < 0.5) { scene.background = skyTex; scene.backgroundIntensity = 1 - k * 1.4; }
  else { bgColor.copy(scene.fog.color); scene.background = bgColor; }
  sun.color.copy(NOON).lerp(STORM_LIGHT, k);
  sun.intensity = THREE.MathUtils.lerp(2.3, 0.3, k);
  hemi.intensity = THREE.MathUtils.lerp(0.72, 0.5, k) + S.flash * 4;
  scene.environmentIntensity = THREE.MathUtils.lerp(0.4, 0.15, k);
  sun.position.set(player.x + 60, heightAt(player.x, player.z) + 90, player.z + 35);
  sun.target.position.set(player.x, heightAt(player.x, player.z), player.z);
  if (S.flash > 0) S.flash = Math.max(0, S.flash - dt * 3.2);
  if (audio.ctx) {
    const now = audio.ctx.currentTime;
    audio.wind.g.gain.setTargetAtTime(0.05 + S.windSpeed / 14 * 0.12, now, 0.4);
    audio.wind.f.frequency.setTargetAtTime(260 + S.windSpeed * 30, now, 0.4);
    audio.rain.g.gain.setTargetAtTime(k * 0.16, now, 0.6);
  }
}

// ---------------- 主迴圈 ----------------
const clock = new THREE.Clock();
let fpsAcc = 0, fpsN = 0;
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;
  if (player.active && !S.won) S.runTime += dt;
  updateWeather(dt);
  updatePlayer(dt);
  updateScent(dt);
  updateLightning(dt);
  const events = packs.update({
    dt, t, player: [player.x, player.z], scent: S.scent, wind: S.wind, trail: S.trail,
    stormPhase: S.stormPhase, surge: S.surgeT > 0, playerActive: player.active && !S.won
  });
  handlePackEvents(events);
  updateObjectives(dt);
  world.update(t, { dt, windFrom: windFromVector(S.wind), windSpeed: S.windSpeed, stormAmt: S.stormAmt, stormPhase: S.stormPhase, camPos: camera.position });
  updateCamera(dt);
  updateLighting(dt);
  if (pipeline) pipeline.render(scene, camera); else renderer.render(scene, camera);
  updateHUD();
  drawMinimap();
  if (toastTimer > 0) { toastTimer -= dt; if (toastTimer <= 0) $('toast').className = ''; }
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 1) { $('fps').textContent = `${Math.round(fpsN / fpsAcc)} fps`; fpsAcc = 0; fpsN = 0; }
  requestAnimationFrame(frame);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// 測試／除錯掛鉤（只讀狀態，不改玩法）
window.__f028 = { S, player, packs, storms, scene, get stormPhase() { return S.stormPhase; } };

// ---------------- 進場：LINK START → 說明卡 → 出發 ----------------
function showBriefing() { $('brief').classList.add('show'); }
$('go').onclick = () => {
  $('brief').classList.remove('show');
  initAudio();
  audio.ctx?.resume();
  player.active = true;
  toast('從遺跡哨出發：讀風、管好自己的氣味');
};
updateCamera(1); camera.position.set(player.x, heightAt(player.x, player.z) + 4, player.z + 9);
requestAnimationFrame(frame);
if (QS.has('nologin')) showBriefing();
else {
  import(SHARED.linkStartLogin)
    .then((m) => m.launchLinkStartLogin({
      floorNumber: 28,
      floorTitle: '狼之原・嗅跡與風向（機制原型）',
      floorSubtitle: 'FLOOR 028 // WOLF PLAINS — SCENT & WIND PROTOTYPE',
      allowCustomId: true,
      onComplete: () => showBriefing()
    }))
    .catch((err) => { console.warn('LINK START 模組未載入，直接進入說明卡：', err); showBriefing(); });
}
