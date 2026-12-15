/**
 * 第 90 層《蒼穹迴廊（Floor 090: Celestial Corridor）》— 3D 實機大世界主啟動器
 *
 * Milestone 1：霜雪冷鋼世界空間三平面 PBR ＆ HDRI 環境反射 × 硬表面冷白鋼巨鐘精雕 × 正南外懸 45m 白大理石燈火觀景長廊
 *
 * 嚴格複用共用模組（零複製）：
 * - ../../shared/link-start-login.js（五感校準潛行開場）
 * - ../floor-001/aincrad-lighting.js（4× MSAA Depth-Aware Contact AO + Quarter-Res Bloom + Filmic）
 * - ../floor-001/textures/pbr/（CC0 1K WebP PBR 貼圖套組與 HDRI）
 */

import * as THREE from 'three';
import { launchLinkStartLogin } from '../../shared/link-start-login.js';
import { createAincradCinemaPipeline } from '../floor-001/aincrad-lighting.js?v=2';
import { FLOOR_META } from './config/world-data.js';
import { createAssetSlotRegistry } from './engine/asset-slots.js';
import { createFloor090PbrMaterials, setupSharedHdriEnvironment } from './engine/pbr-materials.js';
import { buildTerrainAndSlabGroup, createBVHCollisionWorld } from './engine/terrain-collision.js';
import { createAtmosphereSystem } from './engine/atmosphere.js';
import { buildCeilingAndMegaclock } from './world/ceiling-megaclock.js';
import { buildTownAndCorridors } from './world/town-and-corridors.js';
import { buildHeroSouthOverlook } from './world/hero-south-overlook.js';
import { buildOutskirtsAndBoss } from './world/outskirts-and-boss.js';
import { createPlayerAndCameraController } from './gameplay/player-controller.js';
import { createFloor090Hud } from './ui/hud.js';

/** 零侵權 WebAudio：每 12.0s 觸發一次 38 Hz 低通（LPF 88 Hz）非樂音巨鐘結構心跳 */
function createPendulumHeartbeatAudio() {
  let ctx = null;
  const state = { muted: false, ambientVol: 0.8 };

  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });

  function trigger38HzBeat() {
    if (state.muted || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const vol = Math.max(0, Math.min(1, state.ambientVol)) * 0.24;
    if (vol <= 0.005) return;

    const osc = ctx.createOscillator();
    const subOsc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    // 38 Hz 鈍擊起振 + 微弱非諧波泛音經 88 Hz 低通壓制為無音高感純物理結構脈動
    osc.type = 'sine';
    osc.frequency.setValueAtTime(42.0, now);
    osc.frequency.exponentialRampToValueAtTime(FLOOR_META.pendulumFreqHz, now + 0.16);

    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(67.2, now); // 非整數比消除明確樂音音高
    subOsc.frequency.exponentialRampToValueAtTime(36.5, now + 0.35);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(88.0, now);
    filter.Q.setValueAtTime(1.1, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.35);

    osc.connect(filter);
    subOsc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    subOsc.start(now);
    osc.stop(now + 2.4);
    subOsc.stop(now + 2.4);
  }

  return { state, unlock, trigger38HzBeat };
}

function initFloor090World() {
  const canvas = document.getElementById('world-canvas');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });

  // 嚴格遵守引擎手冊高分屏頻寬護欄（上限 1.55）
  function applyQualityTier(tier) {
    const cap = tier === 'smooth' ? 1.0 : tier === 'detail' ? 1.55 : 1.35;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = tier !== 'smooth';
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // 關閉 autoReset 以便跨多通後處理統計整幀真實 3D Draw Calls 與三角面數
  renderer.info.autoReset = false;
  applyQualityTier('auto');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    54,
    window.innerWidth / window.innerHeight,
    0.25,
    4600
  );

  // 接入共用 4× MSAA Contact AO + Quarter-Res Bloom + Filmic 管線（注意正確簽章）
  let cinemaPipeline = createAincradCinemaPipeline(renderer, camera);
  let useCinemaPipeline = Boolean(cinemaPipeline);

  // 1. 建立可單鍵匯出為 .glb 的純淨世界結構根節點 WorldRoot
  const worldRoot = new THREE.Group();
  worldRoot.name = 'Floor090_CelestialCorridor_WorldRoot';
  scene.add(worldRoot);

  const pbrMats = createFloor090PbrMaterials();
  setupSharedHdriEnvironment(scene, renderer);
  const slotRegistry = createAssetSlotRegistry(pbrMats);

  // 2. 建立平流層天穹、翻湧雲海與向外凸 4 層次萬家燈海
  const atmosphere = createAtmosphereSystem(scene, renderer);

  // 3. 建立全區 PBR 巨構／地標與三級「門口 -> 小路 -> 支巷 -> 主幹道」拓撲，再一次性烘焙進 Ø1,550m 高懸崖地形遮罩！
  const megaclock = buildCeilingAndMegaclock(worldRoot, slotRegistry);
  const town = buildTownAndCorridors(worldRoot, slotRegistry);
  const southOverlook = buildHeroSouthOverlook(worldRoot, slotRegistry);
  const outskirts = buildOutskirtsAndBoss(worldRoot, slotRegistry);

  const { group: terrainGroup, topMesh: terrainTopMesh } = buildTerrainAndSlabGroup([
    ...town.roadPaintData,
    ...outskirts.roadPaintData
  ]);
  worldRoot.add(terrainGroup);

  // 4. 烘焙全層地形與所有可碰撞建築／高架橋／天橋／劍塚環牆進入 MeshBVH 空間加速樹
  const collisionWorld = createBVHCollisionWorld();
  const bvhStats = collisionWorld.rebuildBVH(scene, [
    terrainTopMesh,
    ...slotRegistry.getColliderMeshes()
  ]);

  // 5. 建立 46 骨真人比例主角控制器、心跳聲學與 SAO 光學 HUD
  const controller = createPlayerAndCameraController(scene, camera, canvas, collisionWorld);
  const heartbeatAudio = createPendulumHeartbeatAudio();

  const hud = createFloor090Hud({
    renderer,
    controller,
    atmosphere,
    slotRegistry,
    worldRoot,
    cinemaPipeline,
    audioState: heartbeatAudio.state,
    onQualityChange: (q) => {
      applyQualityTier(q);
      useCinemaPipeline = Boolean(cinemaPipeline) && q !== 'smooth';
    }
  });

  applyQualityTier(hud.prefs.quality);
  useCinemaPipeline = Boolean(cinemaPipeline) && hud.prefs.quality !== 'smooth';
  atmosphere.setTimePhase(atmosphere.getCurrentPhase().id, cinemaPipeline);

  window.addEventListener(
    'resize',
    () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    },
    { passive: true }
  );

  // 6. 啟動 LINK START 原著五感校準潛行開場（支援 ?skipLogin=1 開發期秒開重整）
  const urlParams = new URLSearchParams(window.location.search);
  const skipLogin = urlParams.get('skipLogin') === '1' || hud.prefs.skip;

  if (urlParams.get('nolabels') === '1') {
    slotRegistry.setLabelsVisible(false);
  } else if (urlParams.get('labels') === '1') {
    slotRegistry.setLabelsVisible(true);
  }
  if (urlParams.get('wire') === '1') {
    slotRegistry.setWireframeVisible(true);
  }
  const urlPhase = urlParams.get('phase');
  if (urlPhase) {
    atmosphere.setTimePhase(urlPhase, cinemaPipeline);
  }
  const urlCam = urlParams.get('cam');
  const urlTarget = urlParams.get('target');
  if (urlCam && urlTarget) {
    const pos = urlCam.split(',').map(Number);
    const target = urlTarget.split(',').map(Number);
    const fov = Number(urlParams.get('fov')) || 54;
    if (pos.length === 3 && target.length === 3 && pos.every(Number.isFinite) && target.every(Number.isFinite)) {
      controller.applyConceptView({ id: 'url-inspect', label: '巡檢', titleZh: '空間結構巡檢視角', pos, target, fov });
    }
  }

  try {
    const savedId = localStorage.getItem('sao.linkstart.playerId');
    if (savedId) document.getElementById('hud-player-id').textContent = savedId.toUpperCase();
  } catch {}

  if (!skipLogin) {
    launchLinkStartLogin({
      floorNumber: 90,
      floorTitle: '蒼穹迴廊 · CELESTIAL CORRIDOR',
      floorSubtitle: FLOOR_META.subtitleZh,
      allowCustomId: true,
      onComplete: (info) => {
        heartbeatAudio.unlock();
        if (info?.playerId) {
          document.getElementById('hud-player-id').textContent = String(info.playerId).toUpperCase();
        }
        hud.vfx.showSaoToast('WELCOME TO FLOOR 090 // 蒼穹迴廊');
      }
    });
  }

  // 7. 主渲染迴圈（嚴守 dt <= 0.05s 硬上限防切分頁物理穿模！）
  let lastTime = performance.now();
  let elapsed = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const rawDt = (now - lastTime) * 0.001;
    lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.0005), 0.05);
    elapsed += dt;

    const playerState = controller.update(dt, elapsed);
    const clockState = megaclock.update(elapsed, () => heartbeatAudio.trigger38HzBeat());
    southOverlook.update(elapsed);
    outskirts.update(elapsed);
    atmosphere.update(dt, elapsed, playerState.focusPos, playerState.zone.windFactor);

    renderer.info.reset();
    if (useCinemaPipeline && cinemaPipeline) {
      cinemaPipeline.render(scene);
    } else {
      renderer.render(scene, camera);
    }

    hud.update(dt, playerState, clockState, bvhStats);
  }

  requestAnimationFrame(animate);
}

initFloor090World();
